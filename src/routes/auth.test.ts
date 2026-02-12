import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockPomelliService } = vi.hoisted(() => {
	return {
		mockPomelliService: {
			isSessionActive: vi.fn(),
			importCookies: vi.fn(),
			launch: vi.fn(),
			close: vi.fn(),
			ensureBusinessDna: vi.fn(),
			generateCampaign: vi.fn(),
		},
	};
});

vi.mock("../services/pomelli", () => ({
	pomelliService: mockPomelliService,
}));

vi.mock("../config", () => ({
	config: {
		browserStatePath: "/tmp/test-browser-state",
		assetsDir: "/tmp/test-assets",
		debugDir: "/tmp/test-debug",
		websiteUrl: "https://example.com",
		dataDir: "/tmp/test-data",
		dbPath: "/tmp/test-data/db.sqlite",
	},
}));

import auth from "./auth";

function makeRequest(method: string, path: string, body?: unknown) {
	const init: RequestInit = { method };
	if (body) {
		init.headers = { "Content-Type": "application/json" };
		init.body = JSON.stringify(body);
	}
	return new Request(`http://localhost${path}`, init);
}

describe("Auth routes", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe("GET /status", () => {
		it("should return active: true when session is active", async () => {
			mockPomelliService.isSessionActive.mockResolvedValue(true);

			const res = await auth.fetch(makeRequest("GET", "/status"));
			const json = await res.json();

			expect(res.status).toBe(200);
			expect(json.active).toBe(true);
			expect(json.timestamp).toBeDefined();
		});

		it("should return active: false when session is inactive", async () => {
			mockPomelliService.isSessionActive.mockResolvedValue(false);

			const res = await auth.fetch(makeRequest("GET", "/status"));
			const json = await res.json();

			expect(res.status).toBe(200);
			expect(json.active).toBe(false);
			expect(json.timestamp).toBeDefined();
		});

		it("should return active: false on error", async () => {
			mockPomelliService.isSessionActive.mockRejectedValue(
				new Error("Browser crashed"),
			);

			const res = await auth.fetch(makeRequest("GET", "/status"));
			const json = await res.json();

			expect(res.status).toBe(200);
			expect(json.active).toBe(false);
		});
	});

	describe("POST /pomelli", () => {
		it("should import valid cookies", async () => {
			mockPomelliService.importCookies.mockResolvedValue(undefined);

			const res = await auth.fetch(
				makeRequest("POST", "/pomelli", {
					cookies: [
						{
							name: "SID",
							value: "abc123",
							domain: ".google.com",
						},
					],
				}),
			);
			const json = await res.json();

			expect(res.status).toBe(200);
			expect(json.success).toBe(true);
			expect(mockPomelliService.importCookies).toHaveBeenCalledWith([
				{ name: "SID", value: "abc123", domain: ".google.com" },
			]);
		});

		it("should return 400 when cookies array is missing", async () => {
			const res = await auth.fetch(
				makeRequest("POST", "/pomelli", { something: "else" }),
			);
			const json = await res.json();

			expect(res.status).toBe(400);
			expect(json.error).toContain("cookies array required");
		});

		it("should return 400 when cookies is not an array", async () => {
			const res = await auth.fetch(
				makeRequest("POST", "/pomelli", { cookies: "not-array" }),
			);
			const json = await res.json();

			expect(res.status).toBe(400);
			expect(json.error).toContain("cookies array required");
		});

		it("should return 400 when cookie is missing required fields", async () => {
			const res = await auth.fetch(
				makeRequest("POST", "/pomelli", {
					cookies: [{ name: "SID", value: "abc" }],
				}),
			);
			const json = await res.json();

			expect(res.status).toBe(400);
			expect(json.error).toContain("name, value, and domain");
		});

		it("should return 500 when importCookies fails", async () => {
			mockPomelliService.importCookies.mockRejectedValue(
				new Error("Browser error"),
			);

			const res = await auth.fetch(
				makeRequest("POST", "/pomelli", {
					cookies: [
						{
							name: "SID",
							value: "abc",
							domain: ".google.com",
						},
					],
				}),
			);
			const json = await res.json();

			expect(res.status).toBe(500);
			expect(json.error).toContain("Failed to import cookies");
		});
	});
});
