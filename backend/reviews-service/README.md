# Reviews Service

Serviço de avaliações e comentários associados a receitas, persistidos em **MongoDB** (`mongo:7`) através do driver oficial `mongodb`. No arranque, o serviço valida a ligação e garante os índices da coleção `reviews` (`uniq_review_id`, `uniq_user_recipe` e `idx_recipe_created`), utilizando a coleção `counters` para geração atómica de identificadores inteiros sequenciais.

Cada utilizador pode ter uma avaliação por receita. A classificação é um inteiro entre 1 e 5 estrelas; o comentário é opcional, limitado a 2000 caracteres.

## API

- `GET /reviews?recipeId=:id` — lista avaliações, contagem e média; sem `recipeId`, lista todas.
- `GET /reviews/:id` — consultar uma avaliação.
- `POST /reviews` — criar avaliação; requer JWT e aceita `recipeId`, `rating` e `comment`.
- `PUT /reviews/:id` — editar classificação e/ou comentário; requer JWT e apenas o autor pode alterar.
- `DELETE /reviews/:id` — remover avaliação; requer JWT e apenas o autor pode remover.
- `GET /health` — verificar o estado do serviço e ligação ao MongoDB (`ping`).
- `GET /api-docs` — documentação OpenAPI interativa.

## Configuração local

1. Copiar `.env.example` para `.env` e definir `DB_PASSWORD` e `JWT_SECRET`.
2. Na pasta `reviews-service`, executar `docker compose up --build`.
3. Confirmar a ligação em `http://localhost:3003/health`.

O MongoDB fica disponível localmente em `localhost:27018` (porta interna `27017` na rede Docker). Para arrancar a aplicação fora do Docker, instalar dependências com `npm install` e executar `npm start` com `.env` a apontar para `DB_PORT=27018` (ou definir `MONGODB_URI`).

As rotas que alteram avaliações aplicam o middleware JWT (`HS256`); erros de validação e conflitos de índice único (`11000` -> `409`) são tratados pelo middleware central de erros.
