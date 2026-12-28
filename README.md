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

## Escala, Replicação de BD, Failover e Cluster Multi-Nó

### 1. Serviços stateless e Gateway (rolling updates e rollback)

A stack configura duas réplicas (três no overlay multi-nó) para cada API e para o gateway, com `healthcheck`, limites de CPU/memória, `restart_policy`, `update_config` (`order: start-first`, `failure_action: rollback`) e anti-afinidade (`spread: node.id`). Para demonstrar escala e recuperação de uma réplica:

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

### 2. Replicação e Failover das Bases de Dados

Todas as bases de dados usam volumes persistentes dedicados e separados por instância:

- **MongoDB Replica Set (`rsReviews` — `reviews-service`):** 3 membros (`reviews-db`, `reviews-db-2`, `reviews-db-3`) autenticados com keyfile e inicializados automaticamente por `reviews-rs-init`, com failover e eleição automática de `PRIMARY`.
  ```powershell
  # Verificar estado do Replica Set (1 PRIMARY e 2 SECONDARY):
  $cid = docker ps -qf "label=com.docker.swarm.service.name=tacho_reviews-db"
  docker exec $cid mongosh --norc --quiet -u tacho_reviews -p "<REVIEWS_DB_PASSWORD>" --authenticationDatabase admin --eval "rs.status().members.map(m => ({name: m.name, state: m.stateStr}))"

  # Testar failover automático parando o PRIMARY atual:
  docker stop $cid
  # Em ~5-10s reviews-db-2 ou reviews-db-3 é eleito novo PRIMARY; a API mantém leituras e escritas:
  curl.exe http://localhost:8080/api/reviews/health
  # O Swarm reinicia reviews-db automaticamente e este reintegra o conjunto como SECONDARY.
  ```

- **MySQL 8.4 Primary–Replica GTID com TLS (`users`, `recipes`, `meal-plans`):** cada domínio possui um `*-db` (Primary com `--gtid-mode=ON` e binlog ativo) e um `*-db-replica` (Hot Standby com `read_only=ON` / `super_read_only=ON` e `SOURCE_AUTO_POSITION=1` sobre SSL, configurado por `*-db-repl-init`).
  ```powershell
  # Verificar replicação GTID ativa numa réplica (Replica_IO_Running: Yes, Replica_SQL_Running: Yes):
  $rep = docker ps -qf "label=com.docker.swarm.service.name=tacho_recipes-db-replica"
  docker exec $rep mysql -uroot -p"<RECIPES_DB_ROOT_PASSWORD>" -e "SHOW REPLICA STATUS\G"

  # Promoção controlada da réplica a Primary em caso de falha permanente do Primary:
  docker exec $rep mysql -uroot -p"<RECIPES_DB_ROOT_PASSWORD>" -e "STOP REPLICA; RESET REPLICA ALL; SET PERSIST super_read_only = OFF; SET PERSIST read_only = OFF;"
  docker service update --env-add DB_HOST=recipes-db-replica tacho_recipes-service
  curl.exe http://localhost:8080/api/recipes/health
  ```
  *(As APIs Sequelize também suportam `DB_REPLICA_HOST=<servico>-db-replica` para encaminhar leituras para a réplica quando desejado.)*

### 3. Configurar um Cluster Swarm Multi-Nó (`docker swarm join`)

Para distribuir contentores e réplicas por várias máquinas/VMs (garantindo as portas `2377/tcp`, `7946/tcp+udp` e `4789/udp` abertas entre os nós e imagens publicadas num registry acessível por todos os nós):

```powershell
# 1. No nó Manager principal (Nó 1):
docker swarm init --advertise-addr <IP_NO_1>
docker swarm join-token worker

# 2. Em cada nó Worker (Nó 2 e Nó 3), colar o comando devolvido:
docker swarm join --token <SWMTKN-1-...> <IP_NO_1>:2377

# 3. No Manager, etiquetar os nós para separar Primaries e Replicas em hosts físicos distintos:
docker node ls
docker node update --label-add db_role=primary  <HOSTNAME_NO_1>
docker node update --label-add db_role=replica1 <HOSTNAME_NO_2>
docker node update --label-add db_role=replica2 <HOSTNAME_NO_3>

# 4. Publicar a stack com o overlay multi-nó (3 réplicas por API/gateway, max 1 por nó):
docker stack deploy -c docker-stack.yml -c docker-stack.multinode.yml tacho
```

### 4. Limitações transparentes: Demonstração em 1 Nó vs. Cluster Multi-Nó

- **Em 1 único nó físico (`docker-stack.yml`):** tolera falhas/reinícios de contentores individuais de APIs, gateway, membros do MongoDB Replica Set (eleição automática entre contentores locais) e falha lógica do contentor MySQL Primary (dados replicados em volume dedicado `*-db-replica-data` prontos para promoção), bem como atualizações contínuas (`start-first` + `rollback`). **Não sobrevive** à falha física, corte de energia, falha de disco ou paragem do motor Docker desse único host.
- **Em cluster multi-nó (`docker-stack.multinode.yml`):** com pelo menos **3 nós físicos**, `max_replicas_per_node: 1` e labels `db_role` garantem que Primaries e Replicas nunca partilham o mesmo host. O MongoDB Replica Set mantém quórum (`2/3`) e elege novo Primary automaticamente se um host cair. Para tolerar também a perda do nó Manager sem perder o plano de controlo Raft do Swarm, o cluster de produção deve ter **3 nós Manager** (quórum `2/3`; 5 managers toleram 2 falhas) e um balanceador externo/VIP à frente dos nós do gateway. No MySQL Primary–Replica assíncrono, a promoção da réplica para escritas é controlada (manual ou via orquestrador externo).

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
