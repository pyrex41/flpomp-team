import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../db", () => {
	const posts = new Map<number, any>();
	let nextId = 1;

	return {
		createPost: vi.fn((idea: string) => {
			const post = {
				id: nextId++,
				idea,
				pomelli_caption: null,
				pomelli_image_path: null,
				edited_caption: null,
				status: "generating",
				x_post_id: null,
				x_post_url: null,
				scheduled_at: null,
				created_at: new Date().toISOString(),
				posted_at: null,
			};
			posts.set(post.id, post);
			return post;
		}),
		getPost: vi.fn((id: number) => posts.get(id) || null),
		getQueue: vi.fn(() => [...posts.values()].filter((p) => ["generating", "pending_review"].includes(p.status))),
		getHistory: vi.fn(() => [...posts.values()].filter((p) => ["posted", "failed"].includes(p.status))),
		updatePost: vi.fn((id: number, fields: Record<string, any>) => {
			const post = posts.get(id);
			if (!post) return null;
			Object.assign(post, fields);
			return { ...post };
		}),
		deletePost: vi.fn((id: number) => {
			const existed = posts.has(id);
			posts.delete(id);
			return existed;
		}),
		setSetting: vi.fn(),
		__posts: posts,
		__resetId: () => { nextId = 1; },
	};
});

import { api } from "./api";

const dbMock = await import("../db") as any;

function json(path: string, opts: { method?: string; body?: Record<string, any> } = {}) {
	const init: RequestInit = { method: opts.method || "GET" };
	if (opts.body) {
		init.method = opts.method || "POST";
		init.body = JSON.stringify(opts.body);
		init.headers = { "Content-Type": "application/json" };
	}
	return api.request(path, init);
}

describe("API routes", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		dbMock.__posts.clear();
		dbMock.__resetId();
	});

	describe("POST /ideas", () => {
		it("creates a post from an idea", async () => {
			const res = await json("/ideas", { body: { idea: "Test idea" } });
			expect(res.status).toBe(201);
			const data = await res.json();
			expect(data.idea).toBe("Test idea");
			expect(data.status).toBe("generating");
			expect(data.id).toBe(1);
		});

		it("returns 400 for missing idea", async () => {
			const res = await json("/ideas", { body: {} });
			expect(res.status).toBe(400);
			const data = await res.json();
			expect(data.error).toBe("idea is required");
		});

		it("returns 400 for empty idea", async () => {
			const res = await json("/ideas", { body: { idea: "   " } });
			expect(res.status).toBe(400);
		});

		it("returns 400 for invalid JSON", async () => {
			const res = await api.request("/ideas", {
				method: "POST",
				body: "not json",
				headers: { "Content-Type": "application/json" },
			});
			expect(res.status).toBe(400);
		});
	});

	describe("GET /queue", () => {
		it("returns empty queue", async () => {
			const res = await json("/queue");
			expect(res.status).toBe(200);
			const data = await res.json();
			expect(data).toEqual([]);
		});

		it("returns queue items after creating posts", async () => {
			await json("/ideas", { body: { idea: "Idea 1" } });
			await json("/ideas", { body: { idea: "Idea 2" } });
			const res = await json("/queue");
			const data = await res.json();
			expect(data).toHaveLength(2);
		});
	});

	describe("POST /queue/:id/approve", () => {
		it("approves a post", async () => {
			await json("/ideas", { body: { idea: "Approve me" } });
			const res = await json("/queue/1/approve", { method: "POST" });
			expect(res.status).toBe(200);
			const data = await res.json();
			expect(data.status).toBe("approved");
		});

		it("returns 404 for missing post", async () => {
			const res = await json("/queue/999/approve", { method: "POST" });
			expect(res.status).toBe(404);
		});
	});

	describe("POST /queue/:id/edit", () => {
		it("edits a post caption", async () => {
			await json("/ideas", { body: { idea: "Edit me" } });
			const res = await json("/queue/1/edit", { body: { caption: "New caption" } });
			expect(res.status).toBe(200);
			const data = await res.json();
			expect(data.edited_caption).toBe("New caption");
		});

		it("returns 404 for missing post", async () => {
			const res = await json("/queue/999/edit", { body: { caption: "test" } });
			expect(res.status).toBe(404);
		});

		it("returns 400 for missing caption", async () => {
			await json("/ideas", { body: { idea: "Edit me" } });
			const res = await json("/queue/1/edit", { body: {} });
			expect(res.status).toBe(400);
			const data = await res.json();
			expect(data.error).toBe("caption is required");
		});
	});

	describe("DELETE /queue/:id", () => {
		it("deletes a post", async () => {
			await json("/ideas", { body: { idea: "Delete me" } });
			const res = await json("/queue/1", { method: "DELETE" });
			expect(res.status).toBe(200);
			const data = await res.json();
			expect(data.ok).toBe(true);
		});

		it("returns 404 for missing post", async () => {
			const res = await json("/queue/999", { method: "DELETE" });
			expect(res.status).toBe(404);
		});
	});

	describe("GET /history", () => {
		it("returns empty history", async () => {
			const res = await json("/history");
			expect(res.status).toBe(200);
			const data = await res.json();
			expect(data).toEqual([]);
		});
	});

	describe("POST /settings", () => {
		it("saves a setting", async () => {
			const res = await json("/settings", { body: { key: "website_url", value: "https://example.com" } });
			expect(res.status).toBe(200);
			const data = await res.json();
			expect(data.ok).toBe(true);
			expect(dbMock.setSetting).toHaveBeenCalledWith("website_url", "https://example.com");
		});

		it("returns 400 for missing key", async () => {
			const res = await json("/settings", { body: { value: "test" } });
			expect(res.status).toBe(400);
		});

		it("returns 400 for missing value", async () => {
			const res = await json("/settings", { body: { key: "test" } });
			expect(res.status).toBe(400);
		});
	});
});
