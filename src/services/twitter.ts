import { existsSync, statSync } from "node:fs";
import { TwitterApi } from "twitter-api-v2";
import { config } from "../config";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_CAPTION_LENGTH = 280;

export class TwitterService {
	private client: TwitterApi;

	constructor() {
		this.client = new TwitterApi({
			appKey: config.x.apiKey,
			appSecret: config.x.apiSecret,
			accessToken: config.x.accessToken,
			accessSecret: config.x.accessTokenSecret,
		});
	}

	async uploadMedia(imagePath: string): Promise<string> {
		if (!existsSync(imagePath)) {
			throw new Error(`Image not found: ${imagePath}`);
		}

		const stat = statSync(imagePath);
		if (stat.size > MAX_IMAGE_SIZE) {
			throw new Error(
				`Image too large: ${stat.size} bytes (max ${MAX_IMAGE_SIZE} bytes)`,
			);
		}

		const mediaId = await this.client.v1.uploadMedia(imagePath);
		return mediaId;
	}

	async postTweet(
		caption: string,
		mediaId: string,
	): Promise<{ id: string; url: string }> {
		if (caption.length > MAX_CAPTION_LENGTH) {
			throw new Error(
				`Caption too long: ${caption.length} chars (max ${MAX_CAPTION_LENGTH})`,
			);
		}

		const tweet = await this.client.v2.tweet({
			text: caption,
			media: { media_ids: [mediaId] },
		});

		const id = tweet.data.id;
		const url = `https://x.com/i/status/${id}`;
		return { id, url };
	}

	async postWithImage(
		caption: string,
		imagePath: string,
	): Promise<{ id: string; url: string }> {
		const mediaId = await this.uploadMedia(imagePath);
		return this.postTweet(caption, mediaId);
	}
}

export const twitterService = new TwitterService();
