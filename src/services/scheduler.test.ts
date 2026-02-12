import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("croner", () => {
	let callback: (() => Promise<void>) | null = null;
	return {
		Cron: vi.fn().mockImplementation((_pattern: string, cb: () => Promise<void>) => {
			callback = cb;
			return { stop: vi.fn() };
		}),
		__trigger: async () => {
			if (callback) await callback();
		},
	};
});

vi.mock("../db", () => ({
	getDuePosts: vi.fn(),
	updatePost: vi.fn(),
}));

vi.mock("./twitter", () => ({
	twitterService: {
		postWithImage: vi.fn(),
	},
}));

import { startScheduler, stopScheduler } from "./scheduler";
import { getDuePosts, updatePost } from "../db";
import { twitterService } from "./twitter";
import type { Post } from "../db";

// Access the trigger function from the mocked module
const croner = await import("croner");
const trigger = (croner as any).__trigger as () => Promise<void>;

function makePost(overrides: Partial<Post> = {}): Post {
	return {
		id: 1,
		idea: "test idea",
		pomelli_caption: "Test caption",
		pomelli_image_path: "/img.png",
		edited_caption: null,
		status: "approved",
		x_post_id: null,
		x_post_url: null,
		scheduled_at: null,
		created_at: "2025-01-01T00:00:00Z",
		posted_at: null,
		...overrides,
	};
}

describe("scheduler", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	afterEach(() => {
		stopScheduler();
	});

	it("does nothing when no due posts", async () => {
		vi.mocked(getDuePosts).mockReturnValue([]);
		startScheduler();
		await trigger();
		expect(twitterService.postWithImage).not.toHaveBeenCalled();
	});

	it("posts due posts and updates status on success", async () => {
		const post = makePost();
		vi.mocked(getDuePosts).mockReturnValue([post]);
		vi.mocked(twitterService.postWithImage).mockResolvedValue({
			id: "tw-1",
			url: "https://x.com/i/status/tw-1",
		});

		startScheduler();
		await trigger();

		expect(twitterService.postWithImage).toHaveBeenCalledWith(
			"Test caption",
			"/img.png",
		);
		expect(updatePost).toHaveBeenCalledWith(1, {
			status: "posted",
			x_post_id: "tw-1",
			x_post_url: "https://x.com/i/status/tw-1",
			posted_at: expect.any(String),
		});
	});

	it("uses edited_caption when available", async () => {
		const post = makePost({ edited_caption: "Edited!" });
		vi.mocked(getDuePosts).mockReturnValue([post]);
		vi.mocked(twitterService.postWithImage).mockResolvedValue({
			id: "tw-2",
			url: "https://x.com/i/status/tw-2",
		});

		startScheduler();
		await trigger();

		expect(twitterService.postWithImage).toHaveBeenCalledWith(
			"Edited!",
			"/img.png",
		);
	});

	it("marks post as failed when twitter API throws", async () => {
		const post = makePost();
		vi.mocked(getDuePosts).mockReturnValue([post]);
		vi.mocked(twitterService.postWithImage).mockRejectedValue(
			new Error("API error"),
		);

		startScheduler();
		await trigger();

		expect(updatePost).toHaveBeenCalledWith(1, { status: "failed" });
	});

	it("marks post as failed when caption or image is missing", async () => {
		const post = makePost({ pomelli_caption: null, pomelli_image_path: null });
		vi.mocked(getDuePosts).mockReturnValue([post]);

		startScheduler();
		await trigger();

		expect(twitterService.postWithImage).not.toHaveBeenCalled();
		expect(updatePost).toHaveBeenCalledWith(1, { status: "failed" });
	});
});
