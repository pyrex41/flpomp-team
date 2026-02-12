import type { FC } from "hono/jsx";
import type { Post } from "../../db";
import { PostCard } from "./post-card";

export const HistoryList: FC<{ posts: Post[] }> = ({ posts }) => {
	if (posts.length === 0) {
		return <p>No post history yet.</p>;
	}

	return (
		<div id="history-list">
			{posts.map((post) => (
				<PostCard key={post.id} post={post} showActions={false} />
			))}
		</div>
	);
};
