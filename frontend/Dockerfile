# Build with the Node version the challenge requires
FROM node:16-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY babel.config.json webpack.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

# Serve only the static build: no Node in the final image. The minor version
# is pinned, so a new nginx release only arrives through a reviewed change.
FROM nginx:1.31-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
