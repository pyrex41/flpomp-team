import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { type BrowserContext, chromium } from "playwright";
import { config } from "../config";

const SELECTORS = {
	loginCheck: '[data-logged-in], .user-avatar, [aria-label="Account"]',
	businessDnaInput: 'input[placeholder*="website"], input[type="url"]',
	businessDnaSubmit: 'button:has-text("Analyze"), button:has-text("Submit")',
	businessDnaLoading: '.loading, .spinner, [aria-busy="true"]',
	createCampaign: 'button:has-text("Create"), button:has-text("New campaign")',
	campaignPromptInput: 'textarea, input[type="text"]',
	campaignSubmit: 'button:has-text("Generate"), button:has-text("Create")',
	generationLoading: '.loading, .spinner, [aria-busy="true"]',
	generatedCard: '.card, .generated-content, [data-testid="result"]',
	generatedImage: ".card img, .generated-content img",
	generatedCaption: ".card .caption, .generated-content .text, .card p",
};

const POMELLI_URL = "https://labs.google.com/pomelli";

export class PomeliService {
	private browser: BrowserContext | null = null;
	private lock = false;

	private delay(ms: number): Promise<void> {
		return new Promise((resolve) => setTimeout(resolve, ms));
	}

	private randomDelay(): Promise<void> {
		return this.delay(2000 + Math.random() * 3000);
	}

	private get ctx(): BrowserContext {
		if (!this.browser) throw new Error("Browser not launched");
		return this.browser;
	}

	async launch(): Promise<void> {
		if (this.browser) return;
		this.browser = await chromium.launchPersistentContext(
			config.browserStatePath,
			{
				headless: true,
				args: ["--no-sandbox", "--disable-setuid-sandbox"],
			},
		);
	}

	async close(): Promise<void> {
		if (this.browser) {
			await this.browser.close();
			this.browser = null;
		}
	}

	async isSessionActive(): Promise<boolean> {
		await this.launch();
		const page = await this.ctx.newPage();
		try {
			await page.goto(POMELLI_URL, { waitUntil: "domcontentloaded" });
			const loggedIn = await page
				.locator(SELECTORS.loginCheck)
				.first()
				.isVisible({ timeout: 5000 })
				.catch(() => false);
			return loggedIn;
		} finally {
			await page.close();
		}
	}

	async importCookies(
		cookies: Array<{
			name: string;
			value: string;
			domain: string;
			path?: string;
		}>,
	): Promise<void> {
		await this.launch();
		await this.ctx.addCookies(
			cookies.map((c) => ({
				name: c.name,
				value: c.value,
				domain: c.domain,
				path: c.path || "/",
			})),
		);
	}

	async ensureBusinessDna(): Promise<void> {
		const page = this.ctx.pages()[0];
		const dnaInput = page.locator(SELECTORS.businessDnaInput).first();
		const isVisible = await dnaInput
			.isVisible({ timeout: 3000 })
			.catch(() => false);

		if (isVisible) {
			await dnaInput.fill(config.websiteUrl);
			await this.randomDelay();
			await page.locator(SELECTORS.businessDnaSubmit).first().click();
			await page
				.locator(SELECTORS.businessDnaLoading)
				.first()
				.waitFor({ state: "hidden", timeout: 60000 })
				.catch(() => {});
			await this.randomDelay();
		}
	}

	async generateCampaign(
		idea: string,
	): Promise<{ imagePath: string; caption: string }> {
		if (this.lock) {
			throw new Error("A campaign generation is already in progress");
		}
		this.lock = true;

		try {
			await this.launch();
			const page = await this.ctx.newPage();

			try {
				// Navigate to Pomelli
				await page.goto(POMELLI_URL, { waitUntil: "domcontentloaded" });
				await this.debugScreenshot(page, "01-navigate");
				await this.randomDelay();

				// Ensure Business DNA
				await this.ensureBusinessDna();
				await this.debugScreenshot(page, "02-business-dna");
				await this.randomDelay();

				// Click create campaign
				await page.locator(SELECTORS.createCampaign).first().click();
				await this.debugScreenshot(page, "03-create-campaign");
				await this.randomDelay();

				// Enter idea as prompt
				await page.locator(SELECTORS.campaignPromptInput).first().fill(idea);
				await this.debugScreenshot(page, "04-enter-prompt");
				await this.randomDelay();

				// Submit and wait for generation
				await page.locator(SELECTORS.campaignSubmit).first().click();
				await this.debugScreenshot(page, "05-submit");

				await page
					.locator(SELECTORS.generatedCard)
					.first()
					.waitFor({ state: "visible", timeout: 90000 });
				await this.debugScreenshot(page, "06-generated");
				await this.randomDelay();

				// Extract image
				const imgSrc = await page
					.locator(SELECTORS.generatedImage)
					.first()
					.getAttribute("src");

				if (!imgSrc) {
					throw new Error("No generated image found");
				}

				// Download image
				const timestamp = Date.now();
				const imagePath = join(config.assetsDir, `${timestamp}.png`);
				const response = await page.request.get(imgSrc);
				const buffer = await response.body();
				writeFileSync(imagePath, buffer);

				// Extract caption
				const caption =
					(await page
						.locator(SELECTORS.generatedCaption)
						.first()
						.textContent()) || "";

				await this.debugScreenshot(page, "07-extracted");
				await page.close();

				return { imagePath, caption: caption.trim() };
			} catch (error) {
				await this.debugScreenshot(page, "error").catch(() => {});
				await page.close();
				throw error;
			}
		} finally {
			this.lock = false;
		}
	}

	private async debugScreenshot(
		page: { screenshot: (opts: { path: string }) => Promise<Buffer> },
		step: string,
	): Promise<void> {
		const path = join(config.debugDir, `${step}-${Date.now()}.png`);
		await page.screenshot({ path }).catch(() => {});
	}
}

export const pomelliService = new PomeliService();
