# Tá no Tacho | Grupo 11

Projeto de Serviços e Interfaces para a Cloud, desenvolvido para facilitar a descoberta de receitas, o planeamento de refeições e a preparação de listas de compras.

## Arquitetura

A aplicação é composta por um frontend em Vue e quatro microserviços Node.js/Express. Os pedidos passam por um gateway Nginx. Cada microserviço tem a sua própria base de dados.

| Microserviço | Responsabilidade | Base de dados |
| --- | --- | --- |
| `users-service` | Registo, autenticação JWT e gestão de perfil | MySQL |
| `recipes-service` | Gestão e pesquisa de receitas (REST e GraphQL) | MySQL |
| `reviews-service` | Avaliações, comentários e classificação média | MongoDB |
| `meal-plans-service` | Planeamento semanal e lista de compras | MySQL |

Os serviços MySQL utilizam Sequelize. O serviço de avaliações utiliza o driver MongoDB. O serviço de avaliações e o de planeamento consultam o serviço de receitas para obter a informação necessária às suas operações.

## Execução

É necessário ter o Docker Desktop instalado com suporte para contentores Linux. Para executar todos os serviços num só computador, recomendamos disponibilizar 6 GB de RAM ao Docker.

No Windows, abrir o terminal na raiz do repositório e executar:

```powershell
.\start.cmd
```

O script abre o Docker Desktop, cria o ficheiro `.env` caso ainda não exista, constrói as imagens e instala a stack no Docker Swarm. As credenciais e os volumes existentes são preservados.

A aplicação fica disponível em http://localhost:8080. Para consultar o estado dos serviços:

```powershell
docker stack services tacho
docker stack ps tacho
```

Os serviços auxiliares de inicialização podem aparecer com 0/1 réplicas depois de terminarem. O ficheiro `.env` contém as credenciais locais e não deve ser enviado para o GitHub.

Para parar a stack sem eliminar os volumes:

```powershell
docker stack rm tacho
```

### Execução sem Swarm

Em alternativa, com o ficheiro `.env` já criado:

```powershell
docker compose --env-file .env -f docker-stack.yml -f compose.local.yml up --build -d
```

Esta configuração usa igualmente a porta 8080. Não deve ser executada em simultâneo com a stack Swarm. Para parar, utilizar os mesmos ficheiros com o comando `down`, sem a opção `-v`.

## APIs

Todos os endereços têm como base http://localhost:8080.

| Serviço | Prefixo | Swagger |
| --- | --- | --- |
| Utilizadores | `/api/users` | `/api/users/api-docs/` |
| Receitas | `/api/recipes` | `/api/recipes/api-docs/` |
| Avaliações | `/api/reviews` | `/api/reviews/api-docs/` |
| Planeamento | `/api/meal-plans` | `/api/meal-plans/docs/` |

Cada API disponibiliza também o endpoint `/health`. As operações GraphQL encontram-se em `POST /api/recipes/graphql`.

### Postman

Importar o ficheiro `postman/Ta-no-Tacho.postman_collection.json` no Postman e executar a coleção pela ordem apresentada, com `baseUrl` definido como `http://localhost:8080`.

A coleção cria uma conta temporária e guarda automaticamente o token JWT e os identificadores dos registos criados. Os últimos pedidos eliminam apenas esses registos. Não utilizar credenciais de uma conta real para executar a coleção.

## Logs

O gateway e os quatro microserviços registam as operações e propagam o identificador `X-Request-Id`. O Promtail recolhe os registos dos contentores e envia-os para Loki. A consulta é feita no Grafana Explore, em http://localhost:3000/explore.

Exemplos de filtros:

- Serviço: `{service="users-service"}`
- Pedido: `{job="ta-no-tacho"} | json | requestId="<X-Request-Id>"`
- Erros: `{job="ta-no-tacho", level="error"} | json`

## Escalabilidade e disponibilidade

Na configuração local, o gateway e cada API têm duas réplicas. O Swarm gere a distribuição dos pedidos, os reinícios e as atualizações dos serviços.

Para demonstrar a escala e a recuperação de uma réplica:

```powershell
docker service scale tacho_recipes-service=3
docker service ps tacho_recipes-service
curl.exe http://localhost:8080/api/recipes/health
docker ps --filter label=com.docker.swarm.service.name=tacho_recipes-service
# Selecionar o ID de um contentor da API de receitas.
# docker stop <ID>
docker service ps tacho_recipes-service
curl.exe http://localhost:8080/api/recipes/health
docker service scale tacho_recipes-service=2
```

### Bases de dados MySQL

Os três serviços MySQL utilizam uma base principal e uma réplica secundária. A replicação utiliza GTID e TLS. O script `scripts/init-mysql-replication.sh` copia o estado inicial da base principal e inicia a replicação.

Os volumes das réplicas foram substituídos por novos volumes com o sufixo `-v2`. Os volumes anteriores e os dados das bases principais foram preservados. Os novos volumes são sincronizados automaticamente a partir das bases principais.

Para consultar o estado de replicação de receitas, por exemplo:

```powershell
$rep = docker ps -qf "label=com.docker.swarm.service.name=tacho_recipes-db-replica"
docker exec $rep mysql -uroot -p"<RECIPES_DB_ROOT_PASSWORD>" -e "SHOW REPLICA STATUS\G"
```

Confirmar que `Replica_IO_Running` e `Replica_SQL_Running` apresentam `Yes` e que `Seconds_Behind_Source` é zero.

A promoção de uma réplica MySQL é manual. Deve ser efetuada apenas após confirmar que a base principal está indisponível e que a réplica está sincronizada. O serviço é posteriormente configurado para utilizar a nova base principal. A promoção não foi testada nesta demonstração.

### MongoDB

O serviço de avaliações utiliza um Replica Set com três membros (`reviews-db`, `reviews-db-2` e `reviews-db-3`). A configuração é efetuada automaticamente pelo serviço `reviews-rs-init`. O MongoDB pode eleger um novo membro principal quando mantém quórum.

Para consultar o estado:

```powershell
$cid = docker ps -qf "label=com.docker.swarm.service.name=tacho_reviews-db"
docker exec $cid mongosh --norc --quiet -u tacho_reviews -p "<REVIEWS_DB_PASSWORD>" --authenticationDatabase admin --eval "rs.status().members.map(m => ({name: m.name, state: m.stateStr}))"
```

### Cluster com vários nós

O ficheiro `docker-stack.multinode.yml` permite distribuir os serviços e as bases por três nós físicos ou máquinas virtuais. As imagens devem estar disponíveis em todos os nós. As portas 2377/TCP, 7946/TCP e UDP, e 4789/UDP devem estar acessíveis entre os nós do cluster.

```powershell
# No nó manager
docker swarm init --advertise-addr <IP_NO_1>
docker swarm join-token worker

# Nos restantes nós
docker swarm join --token <TOKEN> <IP_NO_1>:2377

# No manager
docker node ls
docker node update --label-add db_role=primary <HOSTNAME_NO_1>
docker node update --label-add db_role=replica1 <HOSTNAME_NO_2>
docker node update --label-add db_role=replica2 <HOSTNAME_NO_3>

docker stack deploy -c docker-stack.yml -c docker-stack.multinode.yml tacho
```

A demonstração realizada num único computador não garante disponibilidade perante uma falha física desse computador. Para tolerar a perda de um nó manager é necessário manter quórum (por exemplo, três managers). Em produção é também necessário um ponto de entrada externo redundante. As réplicas MySQL são assíncronas e requerem promoção controlada em caso de falha da base principal.

## Frontend

É possível registar utilizadores, consultar e publicar receitas, adicionar avaliações, criar planos e gerar listas de compras através das APIs. Os gostos, guardados, coleções e marcas de compra são armazenados localmente no navegador e não são sincronizados entre dispositivos.

O modo de demonstração utiliza dados locais caso o serviço de receitas esteja indisponível. Não substitui os dados da base de dados.

## Testes realizados (31/12/2026)

- Os 46 pedidos da coleção Postman e as 61 verificações foram executados através do gateway, com MySQL e MongoDB em funcionamento, sem falhas.
- Foi validado no navegador o registo de uma conta, a publicação de uma receita, a avaliação, a criação de um plano de refeições e a lista de compras. Os dados mantiveram-se disponíveis numa nova sessão. Os registos temporários foram removidos.
- A API de receitas passou de duas para três réplicas. Após a paragem de uma delas, os 12 pedidos de saúde efetuados responderam com HTTP 200. O Swarm criou uma nova réplica e a configuração foi reposta para duas.
- Os três MySQL secundários apresentaram os processos de replicação ativos, sem erros, com atraso de zero segundos e com os GTID dos respetivos principais aplicados.
- O Replica Set MongoDB apresentou um membro principal e dois secundários ativos.
- Os testes locais de frontend, receitas e planeamento passaram. Os testes locais de utilizadores e avaliações dependem da instalação das respetivas dependências; as suas APIs foram validadas em Docker.

A promoção de uma réplica MySQL e a falha física de um nó do cluster não foram testadas.
