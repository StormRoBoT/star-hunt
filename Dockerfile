FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
ENV DB_PATH=/data/stars.db
VOLUME /data
EXPOSE 3000
CMD ["node", "server.js"]
