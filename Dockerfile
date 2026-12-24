# Tech Station - Multi-Stage Production Dockerfile
FROM node:20-alpine AS builder

WORKDIR /app

# Copy root & client package files
COPY package*.json ./
COPY client/package*.json ./client/

# Install dependencies
RUN npm install
RUN npm --prefix client install

# Copy application source
COPY . .

# Build Vite frontend into client/dist
RUN npm --prefix client run build

# --- Production Image ---
FROM node:20-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5000

COPY package*.json ./
RUN npm install --omit=dev

COPY --from=builder /app/server ./server
COPY --from=builder /app/backend ./backend
COPY --from=builder /app/client/dist ./client/dist
COPY --from=builder /app/client/public ./client/public

# Create memos directory
RUN mkdir -p server/public/memos

EXPOSE 5000

CMD ["node", "server/index.js"]

