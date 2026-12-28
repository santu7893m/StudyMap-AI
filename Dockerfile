FROM node:26-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_SITE_URL
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ENV NITRO_PRESET=node-server
RUN npm run build
FROM node:26-bookworm-slim
WORKDIR /app
COPY --from=build /app/.output ./.output
USER node
ENV HOST=0.0.0.0 PORT=3000
EXPOSE 3000
CMD ["node",".output/server/index.mjs"]
