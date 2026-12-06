FROM node:26-alpine AS development
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY --chown=node:node frontend/ ./
CMD ["npm", "run", "dev"]

FROM development AS build
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine AS production
USER 101
COPY --from=build /app/dist /usr/share/nginx/html
COPY frontend/nginx.conf.template /etc/nginx/templates/default.conf.template
ENV PORT=8080 API_PROXY_TARGET=http://backend:3000
ENV NGINX_ENVSUBST_FILTER="^(PORT|API_PROXY_TARGET)$"
