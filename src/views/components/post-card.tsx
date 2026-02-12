import type { FC } from "hono/jsx";
import type { Post } from "../../db";

export const PostCard: FC<{ post: Post; showActions?: boolean }> = ({
	post,
	showActions,
}) => {
	const caption = post.edited_caption || post.pomelli_caption || "";
	const statusClass = `status-badge status-${post.status}`;

	return (
		<div class="post-card" id={`post-${post.id}`}>
			<div style="display:flex;gap:1rem;align-items:flex-start">
				{post.pomelli_image_path && (
					<img src={`/assets/${post.pomelli_image_path}`} alt="Post preview" />
				)}
				<div style="flex:1">
					<p>
						<span class={statusClass}>{post.status}</span>
					</p>
					<p>
						<strong>Idea:</strong> {post.idea}
					</p>
					{caption && (
						<p>
							<strong>Caption:</strong> {caption}
						</p>
					)}
					{post.scheduled_at && (
						<p>
							<small>Scheduled: {post.scheduled_at}</small>
						</p>
					)}
					{post.x_post_url && (
						<p>
							<a href={post.x_post_url} target="_blank" rel="noreferrer">
								View on X
							</a>
						</p>
					)}
					{post.posted_at && (
						<p>
							<small>Posted: {post.posted_at}</small>
						</p>
					)}
					{showActions && (
						<div class="actions">
							<button
								type="button"
								hx-post={`/api/queue/${post.id}/approve`}
								hx-target={`#post-${post.id}`}
								hx-swap="outerHTML"
							>
								Approve
							</button>
							<button
								type="button"
								class="secondary"
								onclick={`this.closest('.post-card').querySelector('.edit-form').toggleAttribute('hidden')`}
							>
								Edit
							</button>
							<button
								type="button"
								class="secondary outline"
								hx-delete={`/api/queue/${post.id}`}
								hx-target={`#post-${post.id}`}
								hx-swap="outerHTML"
								hx-confirm="Delete this post?"
							>
								Delete
							</button>
						</div>
					)}
					{showActions && (
						<form
							class="edit-form"
							hidden
							hx-post={`/api/queue/${post.id}/edit`}
							hx-target={`#post-${post.id}`}
							hx-swap="outerHTML"
							hx-encoding="application/json"
							style="margin-top:0.5rem"
						>
							<textarea name="caption" rows={3}>
								{caption}
							</textarea>
							<button type="submit">Save</button>
						</form>
					)}
				</div>
			</div>
		</div>
	);
};
