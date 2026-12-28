# Implementar a imagem do serviço; instalar dependências e arrancar main.js na porta 3003.
FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY . .
ENV NODE_ENV=production
ENV PORT=3003
EXPOSE 3003
USER node
CMD ["node", "main.js"]
