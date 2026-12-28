# Imagem do serviço de planos de refeições; instala dependências de produção e arranca main.js na porta 3004.
FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY . .
ENV NODE_ENV=production
ENV PORT=3004
EXPOSE 3004
USER node
CMD ["node", "main.js"]
