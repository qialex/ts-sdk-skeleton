FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
COPY packages/database/package*.json packages/database/
COPY apps/next/package*.json apps/next/
RUN npm ci
COPY packages/database/ packages/database/
COPY apps/next/ apps/next/
RUN npm run build -w packages/database && npm run build -w apps/next

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/apps/next/.next/standalone ./
COPY --from=builder /app/apps/next/.next/static ./.next/static
EXPOSE 3001
ENV PORT=3001
CMD ["node", "server.js"]
