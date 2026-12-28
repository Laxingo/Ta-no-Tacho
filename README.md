# Tá no Tacho - Grupo 11

Aplicação de receitas, avaliações, planeamento semanal e lista de compras, desenvolvida em Vue, Node.js, Express, Sequelize/MySQL (`users-service`, `recipes-service`, `meal-plans-service`) e MongoDB (`reviews-service`). Cada microservico controla a sua base de dados.

## Arrancar com Docker Swarm

1. Abrir Docker Desktop e esperar que o motor Linux esteja ativo. Abrir PowerShell na raiz deste repositorio.
2. Executar:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-swarm.ps1
```

O script gera um ficheiro .env local com credenciais aleatórias caso não exista, valida a stack, constroi cinco imagens (quatro APIs e gateway com frontend), inicializa Swarm se estiver inativo e publica a stack tacho. Nunca fazer commit de .env. Se o Swarm exigir um endereço, repetir o comando com -AdvertiseAddr, indicando o endereço do próprio no Docker.

3. Aguardar os servicos estarem operacionais:

```powershell
docker stack services tacho
docker stack ps tacho
```

Abrir http://localhost:8080. O gateway e o único ponto de entrada publicado. As quatro APIs e as quatro bases de dados (três MySQL e uma MongoDB para avaliações) comunicam pela rede interna do Swarm. Os contentores auxiliares -ca copiam apenas os certificados CA públicos gerados pelo MySQL para volumes dedicados e terminam; 0/1 réplicas nesses auxiliares depois de concluirem é normal. As APIs reiniciam automaticamente se a base ou o certificado ainda não estiver pronto.

## Enderecos das APIs

| Servico | Prefixo no gateway | Swagger |
| --- | --- | --- |
| Utilizadores | /api/users | /api/users/api-docs/ |
| Receitas | /api/recipes | /api/recipes/api-docs/ |
| Avaliações | /api/reviews | /api/reviews/api-docs/ |
| Planos e compras | /api/meal-plans | /api/meal-plans/docs/ |

Todos os caminhos usam http://localhost:8080 como base. O gateway tambem serve a interface compilada. Os endpoints /health verificam o estado das APIs e a ligação a cada base de dados. GraphQL: POST /api/recipes/graphql.

## Logs centralizados (Loki + Promtail + Grafana)

O gateway e os quatro serviços backend emitem logs estruturados em JSON para `stdout`/`stderr` e propagam o cabeçalho `X-Request-Id`. O Promtail recolhe os logs dos contentores Docker/Swarm e envia-os para o Loki, consultável no Grafana Explore (datasource `Loki` pré-configurado) em http://localhost:3000/explore:

- Filtrar por serviço: `{service="users-service"}` ou `{service="gateway"}`
- Rastrear um pedido entre gateway e serviços por `requestId`: `{job="ta-no-tacho"} | json | requestId="<X-Request-Id>"`
- Filtrar erros (`5xx`): `{job="ta-no-tacho", level="error"} | json`

## Postman

Importar postman/Ta-no-Tacho.postman_collection.json. Executar a colecao por ordem no Collection Runner, com baseUrl = http://localhost:8080. Regista uma conta de teste única, guarda automaticamente o token JWT e os identificadores das entidades. Os pedidos de eliminação no final removem apenas as entidades criadas nessa execução. Não executar o bloco de limpeza com credenciais de uma conta real. O teste de compras verifica a soma de 150 g + 300 g de cenoura e a atualização para 150 g ao retirar a sopa.

## Desenvolvimento sem Swarm

Com .env ja criado:
```powershell
docker compose --env-file .env -f docker-stack.yml -f compose.local.yml up --build -d
```

Usar a mesma porta 8080. Não iniciar esta configuração ao mesmo tempo que a stack, pois ambas utilizam a mesma porta. Para parar o Compose, usar os mesmos ficheiros com down; não usar down -v se pretender conservar os dados.

## Escala e falhas

A stack configura duas réplicas de cada API e do gateway. A rede overlay e o routing mesh distribuem os pedidos por réplicas. Para mostrar escala e recuperar uma réplica:

```powershell
docker service scale tacho_recipes-service=3
docker service ps tacho_recipes-service
curl.exe http://localhost:8080/api/recipes/health
docker ps --filter label=com.docker.swarm.service.name=tacho_recipes-service
# Selecionar o ID de um dos contentores de receitas, não de uma base de dados:
# docker stop <ID>
docker service ps tacho_recipes-service
curl.exe http://localhost:8080/api/recipes/health
docker service scale tacho_recipes-service=2
```

Esta é uma demonstração Swarm de um so no. As bases de dados persistem em volumes locais e cada uma tem uma única instância, pelo que a perda do nó ou de uma base não esta coberta por alta disponibilidade. Para produção multi-nó, distribuir réplicas, publicar as imagens num registry acessivel a todos os nós, utilizar bases MySQL replicadas com failover e um balanceador externo redundante. Não confundir um teste de falha de uma API com tolerancia a falhas de toda a infraestrutura.

## Parar a stack

```powershell
docker stack rm tacho
```

Os volumes de dados sao preservados. Os quatro microservicos tambem mantem os seus ficheiros Docker individuais; a stack comum utiliza volumes próprios, sem apagar os dados antigos.

## Estado do frontend

A interface de receitas e contas usa as APIs reais. Avaliações, planeamento e compras ainda necessitam de concluir a integração no frontend; o teste da colecao Postman permite validar as APIs separadamente. O modo demonstração local não substitui a persistência remota.

## Validação (28/12/2026)

- Coleção Postman executada com Newman: 46 pedidos e 61 verificações, sem falhas, através do gateway e bases MySQL reais.
- Avaliações: 19 testes passaram. Planeamento: 11 testes passaram.
- Escala de receitas: duas para três réplicas; após parar uma, 12 de 12 pedidos de saúde responderam. Repostas duas réplicas.
- A lista de compras passou de 450 g para 750 g ao duplicar as porções da sopa e para 150 g ao removê-la.
- A demonstração tem um nó e quatro bases de dados individuais; a falha de uma API não prova alta disponibilidade das bases.
