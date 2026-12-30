# The Mimir server with the web app it serves. Build from the repository root:
#   docker build -f infrastructure/docker/Dockerfile -t mimir-server .
FROM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json tsconfig.json ./
COPY packages ./packages
COPY apps/web ./apps/web
COPY apps/server ./apps/server
COPY apps/mobile/package.json ./apps/mobile/
RUN npm ci --ignore-scripts && npm run build
# Only what the server needs to run.
RUN rm -rf node_modules && npm ci --ignore-scripts --omit=dev --workspace @mimir/server

FROM oven/bun:1.4.5-slim
WORKDIR /app
COPY --from=build /src/package.json ./
COPY --from=build /src/node_modules ./node_modules
COPY --from=build /src/packages/core ./packages/core
COPY --from=build /src/packages/database ./packages/database
COPY --from=build /src/packages/sync ./packages/sync
COPY --from=build /src/packages/protocol ./packages/protocol
COPY --from=build /src/apps/server ./apps/server
COPY --from=build /src/apps/web/dist ./web
# Not /data/heartbeat: the backup container owns that volume.
RUN mkdir -p /data/blobs /data/library && chown -R bun:bun /data
USER bun
ENV PORT=3000 METRICS_PORT=9100 WEB_DIR=/app/web BLOB_DIR=/data/blobs LIBRARY_DIR=/data/library
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s CMD bun -e "process.exit((await fetch('http://127.0.0.1:3000/health/ready')).ok ? 0 : 1)"
CMD ["bun", "apps/server/src/main.ts"]
