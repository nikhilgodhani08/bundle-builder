FROM node:26-alpine AS development
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node backend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY --chown=node:node backend/ ./
CMD ["npm", "run", "dev"]

FROM development AS build
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:26-alpine AS production
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/data ./data
USER node
CMD ["node", "dist/index.js"]
