import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export const config = {
	port: Number(process.env.PORT) || 8080,
	dataDir: process.env.DATA_DIR || "./data",
	websiteUrl: process.env.WEBSITE_URL || "",
	adminPassword: process.env.ADMIN_PASSWORD || "",

	x: {
		apiKey: process.env.X_API_KEY || "",
		apiSecret: process.env.X_API_SECRET || "",
		accessToken: process.env.X_ACCESS_TOKEN || "",
		accessTokenSecret: process.env.X_ACCESS_TOKEN_SECRET || "",
	},

	get dbPath() {
		return join(this.dataDir, "db.sqlite");
	},
	get assetsDir() {
		return join(this.dataDir, "assets");
	},
	get browserStatePath() {
		return join(this.dataDir, "browser-state");
	},
	get debugDir() {
		return join(this.dataDir, "debug");
	},
};

// Ensure data directories exist
for (const dir of [
	config.dataDir,
	config.assetsDir,
	config.browserStatePath,
	config.debugDir,
]) {
	if (!existsSync(dir)) {
		mkdirSync(dir, { recursive: true });
	}
}
