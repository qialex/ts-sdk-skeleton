FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
COPY packages/database/package*.json packages/database/
COPY apps/api/package*.json apps/api/
RUN npm ci
COPY packages/database/ packages/database/
COPY apps/api/ apps/api/
RUN npm run build -w packages/database && npm run build -w apps/api

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/apps/api/dist         ./dist
COPY --from=builder /app/apps/api/node_modules ./node_modules
EXPOSE 3000
CMD ["node", "dist/main"]
