import { describe, it, expect, vi, beforeEach } from "vitest";
import { existsSync, statSync } from "node:fs";

vi.mock("node:fs", () => ({
	existsSync: vi.fn(),
	statSync: vi.fn(),
}));

vi.mock("twitter-api-v2", () => {
	const uploadMedia = vi.fn();
	const tweet = vi.fn();

	return {
		TwitterApi: vi.fn().mockImplementation(() => ({
			v1: { uploadMedia },
			v2: { tweet },
		})),
		__mocks: { uploadMedia, tweet },
	};
});

vi.mock("../config", () => ({
	config: {
		x: {
			apiKey: "test-key",
			apiSecret: "test-secret",
			accessToken: "test-token",
			accessTokenSecret: "test-token-secret",
		},
	},
}));

import { TwitterService } from "./twitter";

// Access the mock functions from the mocked module
const twitterApiV2 = await import("twitter-api-v2");
const { uploadMedia, tweet } = (twitterApiV2 as any).__mocks as {
	uploadMedia: ReturnType<typeof vi.fn>;
	tweet: ReturnType<typeof vi.fn>;
};

describe("TwitterService", () => {
	let service: TwitterService;

	beforeEach(() => {
		vi.clearAllMocks();
		service = new TwitterService();
	});

	describe("uploadMedia", () => {
		it("throws when image does not exist", async () => {
			vi.mocked(existsSync).mockReturnValue(false);

			await expect(service.uploadMedia("/missing.png")).rejects.toThrow(
				"Image not found: /missing.png",
			);
		});

		it("throws when image exceeds 5MB", async () => {
			vi.mocked(existsSync).mockReturnValue(true);
			vi.mocked(statSync).mockReturnValue({ size: 6 * 1024 * 1024 } as any);

			await expect(service.uploadMedia("/big.png")).rejects.toThrow(
				"Image too large",
			);
		});

		it("uploads valid image and returns media id", async () => {
			vi.mocked(existsSync).mockReturnValue(true);
			vi.mocked(statSync).mockReturnValue({ size: 1024 } as any);
			uploadMedia.mockResolvedValue("media-123");

			const result = await service.uploadMedia("/valid.png");
			expect(result).toBe("media-123");
			expect(uploadMedia).toHaveBeenCalledWith("/valid.png");
		});
	});

	describe("postTweet", () => {
		it("throws when caption exceeds 280 chars", async () => {
			const longCaption = "a".repeat(281);
			await expect(service.postTweet(longCaption, "media-1")).rejects.toThrow(
				"Caption too long",
			);
		});

		it("creates tweet and returns id and url", async () => {
			tweet.mockResolvedValue({ data: { id: "tweet-456" } });

			const result = await service.postTweet("Hello world", "media-1");
			expect(result).toEqual({
				id: "tweet-456",
				url: "https://x.com/i/status/tweet-456",
			});
			expect(tweet).toHaveBeenCalledWith({
				text: "Hello world",
				media: { media_ids: ["media-1"] },
			});
		});
	});

	describe("postWithImage", () => {
		it("uploads media then posts tweet", async () => {
			vi.mocked(existsSync).mockReturnValue(true);
			vi.mocked(statSync).mockReturnValue({ size: 1024 } as any);
			uploadMedia.mockResolvedValue("media-789");
			tweet.mockResolvedValue({ data: { id: "tweet-101" } });

			const result = await service.postWithImage("Test post", "/image.png");
			expect(uploadMedia).toHaveBeenCalledWith("/image.png");
			expect(tweet).toHaveBeenCalledWith({
				text: "Test post",
				media: { media_ids: ["media-789"] },
			});
			expect(result).toEqual({
				id: "tweet-101",
				url: "https://x.com/i/status/tweet-101",
			});
		});
	});
});
