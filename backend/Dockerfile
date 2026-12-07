FROM node:20-alpine

WORKDIR /app

# Install dependencies
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy source code
COPY src ./src

# Environment file is mounted at runtime
ENV NODE_ENV=production

EXPOSE 5000

CMD ["node", "src/server.js"]
