# Phase 0 sync prototype. Not a production image: no authentication.
FROM oven/bun:1.3-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN bun install --production --ignore-scripts
COPY src ./src
USER bun
ENV PORT=3000
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["bun", "src/http.ts"]
