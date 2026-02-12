FROM oven/bun:1 AS base
WORKDIR /app

# Install Playwright dependencies
RUN apt-get update && apt-get install -y \
  libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 \
  libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 \
  libxrandr2 libgbm1 libpango-1.0-0 libcairo2 libasound2 \
  libxshmfence1 && rm -rf /var/lib/apt/lists/*

COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile --production

COPY . .

RUN bunx playwright install chromium

EXPOSE 8080

CMD ["bun", "run", "src/server.ts"]
