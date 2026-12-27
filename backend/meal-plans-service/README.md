# Meal Plans Service

Microserviço responsável pela gestão privada de planos de refeições (`MealPlan`) e respetivas refeições planeadas (`MealPlanItem`) no projeto **Tá no Tacho**.

## Funcionalidades principais
- Planos de refeições privados por utilizador autenticado via JWT (`HS256`).
- Validação de intervalos de datas (`endDate >= startDate`) e de refeições dentro de `[startDate, endDate]`.
- Tipos de refeição suportados: `breakfast`, `lunch`, `dinner` e `snack`, com unicidade por `(mealPlanId, date, mealType)`.
- Remoção em cascata (`ON DELETE CASCADE`) das refeições planeadas ao eliminar um plano.
- Documentação interativa OpenAPI 3.0.3 em `/docs` e endpoint de saúde em `/health`.

## Configuração local

1. Copiar `.env.example` para `.env` e definir `DB_PASSWORD`, `DB_ROOT_PASSWORD` e `JWT_SECRET` (partilhando o mesmo `JWT_SECRET` do `users-service`).
2. Na pasta `backend/meal-plans-service`, executar:
   ```bash
   docker compose up --build -d
   ```
3. Confirmar o estado do serviço em `http://localhost:3004/health` e a documentação em `http://localhost:3004/docs`.

O MySQL dedicado fica disponível localmente em `127.0.0.1:3310`. Para executar os testes unitários/integração HTTP sem MySQL ativo:
```bash
npm install
npm test
```
