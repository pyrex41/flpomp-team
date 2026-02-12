import { Hono } from "hono";
import { getHistory, getQueue } from "../db";
import { HistoryList } from "../views/components/history-list";
import { QueueList } from "../views/components/queue-list";
import { Layout } from "../views/layout";

const pages = new Hono();

// GET / — New Post page
pages.get("/", (c) => {
	return c.html(
		<Layout title="New Post">
			<h2>Create New Post</h2>
			<form
				hx-post="/api/ideas"
				hx-target="#result"
				hx-swap="innerHTML"
				hx-on--after-request="if(event.detail.successful) this.reset()"
			>
				<label>
					Idea
					<textarea
						name="idea"
						placeholder="Describe your post idea..."
						rows={4}
						required
					/>
				</label>
				<label>
					Schedule (optional)
					<input type="datetime-local" name="scheduled_at" />
				</label>
				<button type="submit">
					Generate Post <span class="htmx-indicator" aria-busy="true" />
				</button>
			</form>
			<div id="result" />
		</Layout>,
	);
});

// GET /queue — Queue page
pages.get("/queue", (c) => {
	const posts = getQueue();
	return c.html(
		<Layout title="Queue">
			<h2>Post Queue</h2>
			<div
				hx-get="/api/queue"
				hx-trigger="every 10s"
				hx-target="#queue-list"
				hx-swap="outerHTML"
			>
				<QueueList posts={posts} />
			</div>
		</Layout>,
	);
});

// GET /history — History page
pages.get("/history", (c) => {
	const posts = getHistory();
	return c.html(
		<Layout title="History">
			<h2>Post History</h2>
			<div
				hx-get="/api/history"
				hx-trigger="every 30s"
				hx-target="#history-list"
				hx-swap="outerHTML"
			>
				<HistoryList posts={posts} />
			</div>
		</Layout>,
	);
});

// GET /settings — Settings page
pages.get("/settings", (c) => {
	return c.html(
		<Layout title="Settings">
			<h2>Settings</h2>

			<article>
				<header>Website URL</header>
				<form
					hx-post="/api/settings"
					hx-target="#settings-result"
					hx-swap="innerHTML"
				>
					<input type="hidden" name="key" value="website_url" />
					<input type="url" name="value" placeholder="https://example.com" />
					<button type="submit">Save</button>
				</form>
			</article>

			<article>
				<header>Browser Session</header>
				<div hx-get="/api/auth/status" hx-trigger="load" hx-target="this">
					<span aria-busy="true">Checking session status...</span>
				</div>
			</article>

			<div id="settings-result" />
		</Layout>,
	);
});

export { pages };
