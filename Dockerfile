FROM node:22-bookworm-slim
WORKDIR /app
COPY server/package*.json ./server/
RUN npm ci --prefix server --registry=https://registry.npmjs.org --omit=dev --ignore-scripts --no-audit --no-fund && mkdir /data && chown node:node /data
COPY --chown=node:node . .
ENV RPG_DATA_DIR=/data PORT=8787
USER node
CMD ["node","server/server.js"]
