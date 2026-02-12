import { Database } from "bun:sqlite";
import { config } from "./config";

const db = new Database(config.dbPath, { create: true });

// Enable WAL mode for better concurrent read performance
db.exec("PRAGMA journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    idea TEXT NOT NULL,
    pomelli_caption TEXT,
    pomelli_image_path TEXT,
    edited_caption TEXT,
    status TEXT DEFAULT 'generating',
    x_post_id TEXT,
    x_post_url TEXT,
    scheduled_at TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    posted_at TEXT
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );
`);

// --- Post helpers ---

export interface Post {
	id: number;
	idea: string;
	pomelli_caption: string | null;
	pomelli_image_path: string | null;
	edited_caption: string | null;
	status: string;
	x_post_id: string | null;
	x_post_url: string | null;
	scheduled_at: string | null;
	created_at: string;
	posted_at: string | null;
}

export function createPost(idea: string): Post {
	const stmt = db.prepare("INSERT INTO posts (idea) VALUES (?) RETURNING *");
	return stmt.get(idea) as Post;
}

export function getPost(id: number): Post | null {
	return db.prepare("SELECT * FROM posts WHERE id = ?").get(id) as Post | null;
}

export function getPostsByStatus(status: string): Post[] {
	return db
		.prepare("SELECT * FROM posts WHERE status = ? ORDER BY created_at DESC")
		.all(status) as Post[];
}

export function getQueue(): Post[] {
	return db
		.prepare(
			"SELECT * FROM posts WHERE status IN ('generating', 'pending_review') ORDER BY created_at DESC",
		)
		.all() as Post[];
}

export function getHistory(): Post[] {
	return db
		.prepare(
			"SELECT * FROM posts WHERE status IN ('posted', 'failed') ORDER BY posted_at DESC",
		)
		.all() as Post[];
}

export function getDuePosts(): Post[] {
	return db
		.prepare(
			`SELECT * FROM posts
       WHERE status = 'approved'
       AND (scheduled_at IS NULL OR scheduled_at <= datetime('now'))`,
		)
		.all() as Post[];
}

export function updatePost(
	id: number,
	fields: Partial<Omit<Post, "id" | "created_at">>,
): Post | null {
	const keys = Object.keys(fields);
	if (keys.length === 0) return getPost(id);

	const sets = keys.map((k) => `${k} = ?`).join(", ");
	const values = keys.map(
		(k) => (fields[k as keyof typeof fields] as string | number | null) ?? null,
	);

	return db
		.prepare(`UPDATE posts SET ${sets} WHERE id = ? RETURNING *`)
		.get(...[...values, id]) as Post | null;
}

export function deletePost(id: number): boolean {
	const result = db.prepare("DELETE FROM posts WHERE id = ?").run(id);
	return result.changes > 0;
}

// --- Settings helpers ---

export function getSetting(key: string): string | null {
	const row = db
		.prepare("SELECT value FROM settings WHERE key = ?")
		.get(key) as { value: string } | null;
	return row?.value ?? null;
}

export function setSetting(key: string, value: string): void {
	db.prepare(
		"INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
	).run(key, value);
}

export { db };
