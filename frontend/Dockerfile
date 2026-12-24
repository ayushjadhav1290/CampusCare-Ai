# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ARG VITE_API_URL=https://campuscare-ai-backend.onrender.com
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# Serve stage with nginx
FROM nginx:alpine

COPY --from=builder /app/public /usr/share/nginx/html

# Copy nginx config for API proxying
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
