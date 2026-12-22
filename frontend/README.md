# Tá no Tacho — Frontend
Vue 3 + Vite. Interface responsiva em português de Portugal.

## Iniciar
```powershell
npm install
npm run dev
```
Abrir http://127.0.0.1:5173.

O proxy local liga as rotas do users-service (porta 3001) e recipes-service (3002). Os endereços podem ser definidos numa cópia de .env.example. As chamadas de produção devem ser encaminhadas pelo API Gateway; o proxy Vite é apenas para desenvolvimento.

Se o catálogo não estiver acessível, a interface sinaliza explicitamente o modo demonstração e disponibiliza exemplos editáveis guardados localmente. Login/registo e perfil utilizam exclusivamente a API real de utilizadores. O plano semanal e a lista de compras são um rascunho funcional local, até existir o mealplan-service. As avaliações estão identificadas como ainda por integrar; não há classificações inventadas.

```powershell
npm test
npm run build
```

As fotografias de exemplo ficam em src/assets/receitas. Consulta o README dessa pasta para os nomes dos ficheiros.

## Fotografias
Abre uma receita e escolhe Editar; podes selecionar um ficheiro JPG, PNG, WebP ou GIF (até 10 MB) ou indicar um URL HTTP/HTTPS. O ficheiro é convertido num JPEG comprimido antes de guardar. Sem fotografia personalizada, usa a imagem de exemplo do projeto, se existir. No modo demonstração, a fotografia fica no armazenamento local; com a API ligada, fica guardada na base de dados de receitas. Se o armazenamento local estiver cheio, usa um link ou elimina fotografias antigas. No ambiente real, apenas o autor pode editar.
## Organização do código

- `App.vue`: navegação e páginas de receitas, planeamento e compras.
- `components/`: cartões, ficha de receita, formulário e imagens.
- `composables/useRecipes.js`: pesquisa, filtros e operações sobre receitas.
- `composables/useAccount.js`: sessão, registo e perfil.
- `composables/useWeeklyPlan.js`: estado do plano e seleção de ingredientes comprados.
- `lib/api.js`: pedidos HTTP aos serviços.
- `lib/planner.js`: datas, conversão de unidades e cálculo das quantidades.

## Como funciona

O componente chama a função do composable, que usa a API quando o serviço está disponível. O serviço de receitas recebe o pedido na rota, valida os dados e verifica o autor nas alterações e eliminações. O modelo Sequelize trata da persistência no MySQL. A API REST permite criar e editar receitas; o GraphQL permite consultar as receitas e aplicar filtros.

Exemplo de lista de compras: uma receita para 2 pessoas usa 250 g de grão. Ao escolher 4 porções, são necessários 500 g. Se outra receita usar 0,5 kg de grão, a lista apresenta 1 kg no total.

O modo demonstração serve para testar a interface sem ligar o backend. Os exemplos e as alterações locais não representam dados reais partilhados. O plano e as compras também aguardam integração com o serviço de planeamento. Não se deve apresentar estas funcionalidades como sincronizadas entre dispositivos enquanto essa integração não estiver concluída.
