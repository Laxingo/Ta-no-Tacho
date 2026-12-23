# Reviews Service

Serviço de avaliações e comentários associados a receitas. O serviço liga-se ao MySQL e cria a tabela `reviews` quando necessário.

Cada utilizador pode ter uma avaliação por receita. A classificação é um inteiro entre 1 e 5 estrelas; o comentário é opcional, limitado a 2000 caracteres.

## API

- `GET /reviews?recipeId=:id` — lista avaliações, contagem e média; sem `recipeId`, lista todas.
- `GET /reviews/:id` — consultar uma avaliação.
- `POST /reviews` — criar avaliação; requer JWT e aceita `recipeId`, `rating` e `comment`.
- `PUT /reviews/:id` — editar classificação e/ou comentário; requer JWT e apenas o autor pode alterar.
- `DELETE /reviews/:id` — remover avaliação; requer JWT e apenas o autor pode remover.
- `GET /health` — verificar o estado do serviço e ligação à base de dados.
- `GET /api-docs` — documentação OpenAPI interativa.

## Configuração local

1. Copiar `.env.example` para `.env` e definir `DB_PASSWORD`, `DB_ROOT_PASSWORD` e `JWT_SECRET`.
2. Na pasta `reviews-service`, executar `docker compose up --build`.
3. Confirmar a ligação em `http://localhost:3003/health`.

O MySQL fica disponível em `localhost:3309`. Para arrancar a aplicação fora do Docker, instalar dependências com `npm install` e executar `npm start`; nesse caso, o `.env` deve apontar para `localhost:3309`.

`DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true` destina-se apenas à base de dados local de desenvolvimento sem TLS. Para ligações remotas, configurar `DB_SSL_CA` e utilizar TLS.

As rotas que alteram avaliações aplicam o middleware JWT; erros de validação e de negócio são encaminhados para o middleware central de erros.
