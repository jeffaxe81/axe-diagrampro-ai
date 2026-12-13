FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build
RUN chown -R node:node /app
USER node
CMD ["npm","run","dev"]
