FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node package*.json ./
RUN npm ci --omit=dev && mkdir data && chown node:node data
COPY --chown=node:node server.js ./
COPY --chown=node:node public ./public
ENV NODE_ENV=production PORT=3000
USER node
VOLUME /app/data
EXPOSE 3000
CMD ["node", "server.js"]
