FROM node:20-alpine

WORKDIR /app

# Install dependencies (repo-root-relative context)
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

# Copy source code
COPY backend/src ./src

ENV NODE_ENV=production

EXPOSE 5000

CMD ["node", "src/server.js"]
