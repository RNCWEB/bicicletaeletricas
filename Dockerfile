FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && mkdir data && chown node:node data
COPY server.js ./
COPY public ./public
ENV NODE_ENV=production PORT=3000
USER node
VOLUME /app/data
EXPOSE 3000
CMD ["node", "server.js"]
