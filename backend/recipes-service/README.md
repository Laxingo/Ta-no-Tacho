# recipes-service

Catálogo de receitas (RF03 e RF04). Node.js 22, Express, Sequelize, MySQL e GraphQL.

## Contrato

- GET /recipes?ingredient=cenoura&maxPrepTime=30&restriction=vegetariano
- GET /recipes/:id
- POST /recipes (JWT obrigatório)
- PATCH /recipes/:id (apenas autor autenticado)
- DELETE /recipes/:id (apenas autor autenticado)
- POST /graphql (consulta de catálogo)
- GET /health, /api-docs, /openapi.json

O JWT usa HS256 e a propriedade id, como no users-service. Configurar a mesma JWT_SECRET em ambos os serviços, sem a guardar no Git. A base de dados deve ser independente. As restrições são etiquetas declaradas pelo autor da receita.

Exemplo de POST /recipes:

```json
{
  "title": "Sopa de cenoura",
  "description": "Uma sopa simples.",
  "ingredients": [
    {
      "name": "Cenoura",
      "quantity": 300,
      "unit": "g"
    }
  ],
  "steps": [
    "Cozer e triturar os legumes"
  ],
  "prepTime": 30,
  "servings": 4,
  "categories": [
    "Sopas"
  ],
  "restrictions": [
    "vegetariano"
  ]
}
```

GraphQL (POST /graphql, Content-Type application/json):
```json
{"query":"{ recipes(ingredient: \"cenoura\", maxPrepTime: 30) { id title prepTime servings ingredients { name quantity unit } } }"}
```

## Desenvolvimento local

Copiar .env.example para .env, criar uma base MySQL exclusiva e configurar o respetivo utilizador, password e JWT_SECRET. Não guardar segredos no repositório. Executar npm install, npm test e npm start. O serviço escuta na porta 3002. O compose global deve ser integrado separadamente, com base de dados e volume próprios; não altera o users-service.

A pesquisa de ingredientes e restrições filtra os resultados do catálogo em memória; para catálogos grandes, migrar para índices/consultas no banco.

## Docker (desenvolvimento isolado)
O compose.yaml permite iniciar apenas este servico e a sua base de dados. Preencher .env incluindo DB_ROOT_PASSWORD, DB_PASSWORD e JWT_SECRET. Usar docker compose up --build. Swagger: http://localhost:3002/api-docs. Este compose nao substitui a configuracao final do grupo (Swarm).
