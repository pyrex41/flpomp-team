import { Hono } from "hono";
import { pomelliService } from "../services/pomelli";

const auth = new Hono();

auth.get("/status", async (c) => {
	try {
		const active = await pomelliService.isSessionActive();
		return c.json({ active, timestamp: new Date().toISOString() });
	} catch {
		return c.json({ active: false, timestamp: new Date().toISOString() });
	}
});

auth.post("/pomelli", async (c) => {
	try {
		const body = await c.req.json();
		if (!body.cookies || !Array.isArray(body.cookies)) {
			return c.json({ error: "Invalid body: cookies array required" }, 400);
		}

		for (const cookie of body.cookies) {
			if (!cookie.name || !cookie.value || !cookie.domain) {
				return c.json(
					{
						error: "Each cookie must have name, value, and domain",
					},
					400,
				);
			}
		}

		await pomelliService.importCookies(body.cookies);
		return c.json({ success: true });
	} catch {
		return c.json({ error: "Failed to import cookies" }, 500);
	}
});

export default auth;
