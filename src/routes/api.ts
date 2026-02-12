import { Hono } from "hono";
import {
	createPost,
	deletePost,
	getHistory,
	getPost,
	getQueue,
	setSetting,
	updatePost,
} from "../db";

const api = new Hono();

// POST /ideas — create a new post from an idea
api.post("/ideas", async (c) => {
	const body = (await c.req.json().catch(() => ({}))) as {
		idea?: string;
	};
	if (!body.idea || !body.idea.trim()) {
		return c.json({ error: "idea is required" }, 400);
	}
	const post = createPost(body.idea.trim());
	return c.json(post, 201);
});

// GET /queue — list queue items
api.get("/queue", (c) => {
	return c.json(getQueue());
});

// POST /queue/:id/approve — approve a queued post
api.post("/queue/:id/approve", (c) => {
	const id = Number(c.req.param("id"));
	const post = getPost(id);
	if (!post) return c.json({ error: "post not found" }, 404);

	const updated = updatePost(id, { status: "approved" });
	return c.json(updated);
});

// POST /queue/:id/edit — edit caption of a queued post
api.post("/queue/:id/edit", async (c) => {
	const id = Number(c.req.param("id"));
	const post = getPost(id);
	if (!post) return c.json({ error: "post not found" }, 404);

	const body = (await c.req.json().catch(() => ({}))) as {
		caption?: string;
	};
	if (!body.caption || !body.caption.trim()) {
		return c.json({ error: "caption is required" }, 400);
	}

	const updated = updatePost(id, { edited_caption: body.caption.trim() });
	return c.json(updated);
});

// DELETE /queue/:id — delete a queued post
api.delete("/queue/:id", (c) => {
	const id = Number(c.req.param("id"));
	const post = getPost(id);
	if (!post) return c.json({ error: "post not found" }, 404);

	deletePost(id);
	return c.json({ ok: true });
});

// GET /history — list posted/failed items
api.get("/history", (c) => {
	return c.json(getHistory());
});

// POST /settings — update a setting
api.post("/settings", async (c) => {
	const body = (await c.req.json().catch(() => ({}))) as {
		key?: string;
		value?: string;
	};
	if (!body.key || body.value === undefined) {
		return c.json({ error: "key and value are required" }, 400);
	}

	setSetting(body.key, body.value);
	return c.json({ ok: true });
});

export { api };
