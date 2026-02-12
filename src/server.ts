import { Hono } from "hono";
import { basicAuth } from "hono/basic-auth";
import { serveStatic } from "hono/bun";
import { logger } from "hono/logger";
import { config } from "./config";
import { createPost, updatePost } from "./db";
import { api } from "./routes/api";
import auth from "./routes/auth";
import { pages } from "./routes/pages";
import { pomelliService } from "./services/pomelli";
import { startScheduler } from "./services/scheduler";

const app = new Hono();

// Basic auth middleware — protect everything if ADMIN_PASSWORD is set
if (config.adminPassword) {
	app.use("*", async (c, next) => {
		// Allow health check without auth
		if (c.req.path === "/health") return next();
		return basicAuth({
			username: "admin",
			password: config.adminPassword,
		})(c, next);
	});
}

// Middleware
app.use("*", logger());
app.use("/public/*", serveStatic({ root: "./" }));
app.use("/assets/*", serveStatic({ root: config.dataDir }));

// Health check
app.get("/health", (c) =>
	c.json({ status: "ok", timestamp: new Date().toISOString() }),
);

// Idea submission → Pomelli async pipeline (before mounting /api sub-routes)
app.post("/api/ideas", async (c) => {
	const body = (await c.req.json().catch(() => ({}))) as {
		idea?: string;
		scheduled_at?: string;
	};
	if (!body.idea?.trim()) {
		return c.json({ error: "idea is required" }, 400);
	}

	const post = createPost(body.idea.trim());
	if (body.scheduled_at) {
		updatePost(post.id, { scheduled_at: body.scheduled_at });
	}

	// Kick off Pomelli generation asynchronously
	generateAsync(post.id, body.idea.trim());

	return c.json(post, 201);
});

// Mount API + auth routes
app.route("/api", api);
app.route("/api/auth", auth);

// Mount page routes (must be last — catches /)
app.route("/", pages);

// Async Pomelli generation — fire and forget
async function generateAsync(postId: number, idea: string) {
	try {
		console.log(`[pomelli] Starting generation for post ${postId}`);
		const result = await pomelliService.generateCampaign(idea);
		updatePost(postId, {
			pomelli_caption: result.caption,
			pomelli_image_path: result.imagePath,
			status: "pending_review",
		});
		console.log(`[pomelli] Post ${postId} ready for review`);
	} catch (err) {
		console.error(
			`[pomelli] Post ${postId} generation failed:`,
			err instanceof Error ? err.message : err,
		);
		updatePost(postId, { status: "failed" });
	}
}

// Start scheduler
startScheduler();

export default {
	port: config.port,
	fetch: app.fetch,
};

export { app };
