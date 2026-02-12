import { Cron } from "croner";
import { getDuePosts, updatePost } from "../db";
import { twitterService } from "./twitter";

let job: Cron | null = null;

async function processDuePosts(): Promise<void> {
	const posts = getDuePosts();
	if (posts.length === 0) return;

	console.log(`[scheduler] Found ${posts.length} due post(s)`);

	for (const post of posts) {
		const caption = post.edited_caption ?? post.pomelli_caption;
		const imagePath = post.pomelli_image_path;

		if (!caption || !imagePath) {
			console.log(
				`[scheduler] Post ${post.id}: missing caption or image, marking failed`,
			);
			updatePost(post.id, { status: "failed" });
			continue;
		}

		try {
			console.log(`[scheduler] Posting ${post.id}...`);
			const result = await twitterService.postWithImage(caption, imagePath);
			updatePost(post.id, {
				status: "posted",
				x_post_id: result.id,
				x_post_url: result.url,
				posted_at: new Date().toISOString(),
			});
			console.log(`[scheduler] Post ${post.id} published: ${result.url}`);
		} catch (err) {
			console.log(
				`[scheduler] Post ${post.id} failed: ${err instanceof Error ? err.message : err}`,
			);
			updatePost(post.id, { status: "failed" });
		}
	}
}

export function startScheduler(): void {
	if (job) {
		console.log("[scheduler] Already running");
		return;
	}

	console.log("[scheduler] Starting (every minute)");
	job = new Cron("* * * * *", async () => {
		try {
			await processDuePosts();
		} catch (err) {
			console.log(
				`[scheduler] Tick error: ${err instanceof Error ? err.message : err}`,
			);
		}
	});
}

export function stopScheduler(): void {
	if (job) {
		job.stop();
		job = null;
		console.log("[scheduler] Stopped");
	}
}
