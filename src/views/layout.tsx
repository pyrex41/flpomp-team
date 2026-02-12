import type { FC, PropsWithChildren } from "hono/jsx";

export const Layout: FC<PropsWithChildren<{ title?: string }>> = ({
	children,
	title,
}) => (
	<html lang="en">
		<head>
			<meta charset="UTF-8" />
			<meta name="viewport" content="width=device-width, initial-scale=1.0" />
			<title>{title || "Pomelli Flywheel"}</title>
			<script src="https://unpkg.com/htmx.org@2.0.4" />
			<link
				rel="stylesheet"
				href="https://cdn.jsdelivr.net/npm/@picocss/pico@2/css/pico.min.css"
			/>
			<style>{`
				.post-card { border: 1px solid var(--pico-muted-border-color); border-radius: var(--pico-border-radius); padding: 1rem; margin-bottom: 1rem; }
				.post-card img { max-width: 200px; border-radius: var(--pico-border-radius); }
				.post-card .actions { display: flex; gap: 0.5rem; margin-top: 0.5rem; }
				.status-badge { display: inline-block; padding: 0.15rem 0.5rem; border-radius: 1rem; font-size: 0.8rem; font-weight: 600; }
				.status-generating { background: #fef3c7; color: #92400e; }
				.status-pending_review { background: #dbeafe; color: #1e40af; }
				.status-approved { background: #d1fae5; color: #065f46; }
				.status-posted { background: #d1fae5; color: #065f46; }
				.status-failed { background: #fee2e2; color: #991b1b; }
				.flash { padding: 0.75rem 1rem; border-radius: var(--pico-border-radius); margin-bottom: 1rem; }
				.flash-success { background: #d1fae5; color: #065f46; }
				.flash-error { background: #fee2e2; color: #991b1b; }
				.htmx-indicator { display: none; }
				.htmx-request .htmx-indicator { display: inline; }
			`}</style>
		</head>
		<body>
			<nav class="container">
				<ul>
					<li>
						<strong>Pomelli Flywheel</strong>
					</li>
				</ul>
				<ul>
					<li>
						<a href="/">New Post</a>
					</li>
					<li>
						<a href="/queue">Queue</a>
					</li>
					<li>
						<a href="/history">History</a>
					</li>
					<li>
						<a href="/settings">Settings</a>
					</li>
				</ul>
			</nav>
			<main class="container">{children}</main>
		</body>
	</html>
);
