import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockPage, mockLocator, mockContext } = vi.hoisted(() => {
	const _mockLocator = {
		first: vi.fn(),
		isVisible: vi.fn().mockResolvedValue(true),
		click: vi.fn().mockResolvedValue(undefined),
		fill: vi.fn().mockResolvedValue(undefined),
		waitFor: vi.fn().mockResolvedValue(undefined),
		getAttribute: vi.fn().mockResolvedValue("https://example.com/image.png"),
		textContent: vi.fn().mockResolvedValue("Generated caption text"),
	};
	_mockLocator.first.mockReturnValue(_mockLocator);

	const _mockPage = {
		goto: vi.fn(),
		close: vi.fn(),
		locator: vi.fn().mockReturnValue(_mockLocator),
		screenshot: vi.fn().mockResolvedValue(Buffer.from("")),
		request: {
			get: vi.fn().mockResolvedValue({
				body: vi.fn().mockResolvedValue(Buffer.from("fake-image")),
			}),
		},
	};

	const _mockContext = {
		newPage: vi.fn().mockResolvedValue(_mockPage),
		close: vi.fn(),
		addCookies: vi.fn(),
		pages: vi.fn().mockReturnValue([_mockPage]),
	};

	return {
		mockPage: _mockPage,
		mockLocator: _mockLocator,
		mockContext: _mockContext,
	};
});

vi.mock("playwright", () => ({
	chromium: {
		launchPersistentContext: vi.fn().mockResolvedValue(mockContext),
	},
}));

vi.mock("node:fs", () => ({
	writeFileSync: vi.fn(),
	existsSync: vi.fn().mockReturnValue(true),
	mkdirSync: vi.fn(),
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

import { PomeliService } from "./pomelli";

describe("PomeliService", () => {
	let service: PomeliService;

	beforeEach(() => {
		vi.clearAllMocks();
		service = new PomeliService();
		// Stub delay methods to resolve immediately in tests
		vi.spyOn(service as any, "delay").mockResolvedValue(undefined);
		vi.spyOn(service as any, "randomDelay").mockResolvedValue(undefined);
		mockLocator.first.mockReturnValue(mockLocator);
		mockPage.locator.mockReturnValue(mockLocator);
		mockContext.newPage.mockResolvedValue(mockPage);
		mockContext.pages.mockReturnValue([mockPage]);
		mockLocator.isVisible.mockResolvedValue(true);
		mockLocator.getAttribute.mockResolvedValue(
			"https://example.com/image.png",
		);
		mockLocator.textContent.mockResolvedValue("Generated caption text");
		mockPage.request.get.mockResolvedValue({
			body: vi.fn().mockResolvedValue(Buffer.from("fake-image")),
		});
	});

	describe("concurrency lock", () => {
		it("should throw when a campaign is already in progress", async () => {
			let resolveFirst: () => void;
			mockPage.goto.mockImplementation(
				() =>
					new Promise<void>((resolve) => {
						resolveFirst = resolve;
					}),
			);

			const first = service.generateCampaign("idea 1");

			await expect(
				service.generateCampaign("idea 2"),
			).rejects.toThrow("A campaign generation is already in progress");

			resolveFirst!();
			await first.catch(() => {});
		});

		it("should release lock after successful generation", async () => {
			mockPage.goto.mockResolvedValue(undefined);
			mockLocator.isVisible.mockResolvedValue(false);

			await service.generateCampaign("test idea");

			mockLocator.isVisible.mockResolvedValue(false);
			await expect(
				service.generateCampaign("another idea"),
			).resolves.toBeDefined();
		});

		it("should release lock after failed generation", async () => {
			mockPage.goto.mockRejectedValue(new Error("Navigation failed"));

			await expect(
				service.generateCampaign("failing idea"),
			).rejects.toThrow("Navigation failed");

			mockPage.goto.mockResolvedValue(undefined);
			mockLocator.isVisible.mockResolvedValue(false);
			await expect(
				service.generateCampaign("retry idea"),
			).resolves.toBeDefined();
		});
	});

	describe("generateCampaign", () => {
		it("should return imagePath and caption", async () => {
			mockPage.goto.mockResolvedValue(undefined);
			mockLocator.isVisible.mockResolvedValue(false);

			const result = await service.generateCampaign("test idea");

			expect(result.imagePath).toMatch(/\/tmp\/test-assets\/\d+\.png$/);
			expect(result.caption).toBe("Generated caption text");
		});
	});

	describe("isSessionActive", () => {
		it("should return true when logged in", async () => {
			mockLocator.isVisible.mockResolvedValue(true);
			mockPage.goto.mockResolvedValue(undefined);

			const result = await service.isSessionActive();
			expect(result).toBe(true);
		});

		it("should return false when not logged in", async () => {
			mockLocator.isVisible.mockResolvedValue(false);
			mockPage.goto.mockResolvedValue(undefined);

			const result = await service.isSessionActive();
			expect(result).toBe(false);
		});
	});

	describe("importCookies", () => {
		it("should add cookies to browser context", async () => {
			await service.launch();
			await service.importCookies([
				{ name: "session", value: "abc123", domain: ".google.com" },
			]);

			expect(mockContext.addCookies).toHaveBeenCalledWith([
				{
					name: "session",
					value: "abc123",
					domain: ".google.com",
					path: "/",
				},
			]);
		});
	});
});
