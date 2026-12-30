# Tá no tacho — Frontend

Interface móvel em Vue 3 + Vite, em português de Portugal, adaptada ao protótipo do Figma: creme, verde-escuro, verde-sálvia, tipografia Fraunces/Inter e ícones originais exportados do Figma. A aplicação utiliza as fotografias de receitas já existentes no repositório, e apresenta as fotografias associadas às receitas reais quando disponíveis.

## Executar no VS Code (Windows)

Para testar a stack completa, na raiz do repositório:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-swarm.ps1
docker stack services tacho
```
Abre http://localhost:8080. O gateway serve o frontend e encaminha os pedidos das quatro APIs. O script já existente prepara as imagens e as variáveis de ambiente; não alteres nem publiques os ficheiros .env.

Para desenvolver o frontend com atualização automática:
```powershell
cd frontend
npm ci
npm run dev
```
Abre http://127.0.0.1:5173. Mantém o Docker ligado; o proxy do Vite aponta para o gateway na porta 8080. Para testar com serviços individuais, usa as variáveis comentadas em `.env.example`.

Em telemóvel conectado à mesma rede Wi-Fi privada que o PC, podes aceder pelo endereço IPv4 deste PC na porta 8080, se a firewall e a rede permitirem. Não exponhas o gateway publicamente. A interface é móvel e executada no navegador; não é ainda um APK/IPA nativo.

## Funcionalidades

- Início, Explorar, Publicar, Guardados e Perfil; autenticação, perfil e definições.
- Pesquisa por ingredientes, categoria, restrição e tempo; receitas de um só tacho quando identificadas pela categoria.
- Detalhe, ajuste de porções, lista de ingredientes, preparação passo a passo e temporizador manual.
- Publicação e edição de receitas, incluindo escolha de fotografia; rascunho local.
- Avaliações e comentários: GET, POST, PUT, DELETE no reviews-service.
- Planos de refeições: GET, POST, PUT, DELETE e gestão dos itens, com lista de compras calculada pelo meal-plans-service.
- Guardados, gostos, coleções e marcas de compra: armazenamento local separado por conta e modo. Não sincronizam entre dispositivos.
- A recuperação de palavra-passe, seguir pessoas, notificações, momentos e receitas privadas na base de dados dependem de novas rotas no backend. Não estão implementadas como operações remotas. Filtros de custo, dificuldade e utensílio dedicado também dependem de campos que ainda não existem no modelo.
- No modo demonstração, o catálogo apresenta exemplos locais editáveis. Não é possível publicar avaliações ou planear receitas de demonstração na base de dados real.

## Organização

- `App.vue`: navegação móvel e páginas.
- `components/`: navegação, cartões, detalhe, editor, avaliações e planos.
- `composables/useRecipes.js`: catálogo, filtros e CRUD de receitas.
- `composables/useAccount.js`: registo, sessão e perfil.
- `composables/useLibrary.js`: gostos, guardados, coleções e rascunhos locais.
- `lib/api.js`: pedidos HTTP ao gateway.
- `lib/recipeFilters.js`: filtros por ingredientes e categoria.
- `lib/planner.js`: formatação, datas e funções de quantidades.
- `assets/figma/`: ícones exportados a partir do protótipo.
- `assets/receitas/`: fotografias existentes.

## Testes

```powershell
npm test
npm run build
```
Os testes validam os caminhos e métodos HTTP das novas integrações, os filtros e os cálculos de quantidades. O teste com o Docker e MySQL reais deve ser executado por todos os elementos após incorporar estas alterações, em conjunto com a coleção Postman que já existe.

## Fotografias

Abre uma receita e escolhe Editar; podes selecionar um ficheiro JPG, PNG, WebP ou GIF (até 10 MB) ou indicar um URL HTTP/HTTPS. O ficheiro é convertido num JPEG comprimido antes de guardar. Sem fotografia personalizada, usa a imagem de exemplo do projeto, se existir. No ambiente real, apenas o autor tem autorização para editar a receita.
