import type { FC } from "hono/jsx";
import type { Post } from "../../db";
import { PostCard } from "./post-card";

export const QueueList: FC<{ posts: Post[] }> = ({ posts }) => {
	if (posts.length === 0) {
		return <p>No posts in the queue. Create a new post to get started.</p>;
	}

	return (
		<div id="queue-list">
			{posts.map((post) => (
				<PostCard key={post.id} post={post} showActions={true} />
			))}
		</div>
	);
};
