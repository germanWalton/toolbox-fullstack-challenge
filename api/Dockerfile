# Node 14 is end of life. It is used because the challenge requires it.
FROM node:14-alpine

WORKDIR /app
ENV NODE_ENV=production

# Dependencies first: this layer is reused while package*.json does not change
COPY package.json package-lock.json ./
# npm 6 syntax: Node 14 ships npm 6
RUN npm ci --only=production && npm cache clean --force

COPY src ./src

# Do not run as root
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
