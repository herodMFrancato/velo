# Entrega Final — Desafio AutomatizAi 1.0: Ambiente de Preview com Banco Isolado

**Repositório:** `https://github.com/herodMFrancato/velo`  
**Data:** 2026-12-30  
**Projeto Vercel:** `velo`

---

## 1. Arquitetura e Separação dos Ambientes

| Ambiente | Supabase Project Ref | Supabase URL | Papel |
| --- | --- | --- | --- |
| **Preview** | `wyepjxwuwyqazltrizpl` | `https://wyepjxwuwyqazltrizpl.supabase.co` | Deploys de preview na Vercel e testes E2E (Playwright) |
| **Production** | `nlfmrednhswfkjcaeepq` | `https://nlfmrednhswfkjcaeepq.supabase.co` | Aplicação real em produção (nunca atingida por testes E2E) |

```mermaid
flowchart LR
  PR["PR ou Push na main"] --> U["unit-tests<br/>(lint + typecheck + vitest)"]
  U --> P["preview<br/>(vercel pull preview + guard + build + bundle-guard + deploy)"]
  P --> E["e2e<br/>(db-preview guard + Playwright contra URL Preview)"]
  M["workflow_dispatch manual na main<br/>(deploy_production=true + confirm_production=DEPLOY_PRODUCTION)"] --> PROD["production<br/>(vercel pull production + guard + FRESH build --prod + bundle-guard + deploy --prod)"]
  E -. "gates obrigatórios aprovados" .-> PROD
```

### Por que **não** utilizamos `vercel promote`?

No Vite, variáveis com prefixo `VITE_*` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PROJECT_ID`, `VITE_SUPABASE_PUBLISHABLE_KEY`) são **substituídas por strings literais no bundle JavaScript em tempo de build**.

Promover o artefato de Preview para Production com `vercel promote` faria o domínio de produção servir um JavaScript compilado ainda apontando para o Supabase de Preview.

Por isso, o job `production` em [`.github/workflows/cd.yml`](../.github/workflows/cd.yml):
1. Executa `vercel pull --yes --environment=production`
2. Valida com `node scripts/assert-supabase-target.mjs production`
3. Executa um **novo** `vercel build --prod`
4. Valida o JS compilado com `node scripts/assert-supabase-target.mjs bundle-production`
5. Publica com `vercel deploy --prebuilt --prod`

Além disso, um simples `git push` na branch `main` **não** publica em Production: o job `production` exige `workflow_dispatch` na `main`, `deploy_production == true`, `confirm_production == 'DEPLOY_PRODUCTION'` e o GitHub Environment `production`.

---

## 2. Auditoria de Banco, Migrations, Edge Functions e RLS

### Migrations (`supabase/migrations/`)
Foram auditadas as 4 migrations (todas consistentes com `src/integrations/supabase/types.ts` e `playwright/support/database/schema.ts`):
1. `20251221161820_...sql`: cria `public.orders`, habilita RLS, cria policies públicas de `SELECT` e `INSERT`, função `update_updated_at_column()` (`SET search_path = public`) e trigger `update_orders_updated_at`.
2. `20251221163213_...sql`: adiciona coluna `optionals TEXT[] DEFAULT '{}'`.
3. `20251221205335_...sql`: remove coluna `interior_color`.
4. `20251221205414_...sql`: renomeia `exterior_color` → `color`.

Não foi criado índice ou migration extra para manter **paridade exata** com Production sem tocar no banco de produção.

### Políticas RLS esperadas em Preview e Production
- RLS habilitado em `public.orders`.
- `Anyone can create orders` (`INSERT`, `WITH CHECK (true)`).
- `Anyone can view orders by order number` (`SELECT`, `USING (true)`).
- Sem policy de `UPDATE`/`DELETE` para `anon` (o cleanup dos testes E2E ocorre via conexão direta PostgreSQL com `PLAYWRIGHT_DATABASE_URL` no ambiente Preview).

> **Recomendação futura (fora do escopo deste desafio para não alterar Production):** a policy `SELECT` atual (`USING (true)`) permite leitura pública de linhas de `public.orders` via chave pública. Em evolução futura, recomenda-se restringir a consulta por RPC/Edge Function que exija `order_number` exato sem expor PII de outros clientes.

### Edge Functions (`supabase/functions/credit-analysis/index.ts`)
- Consome `API_CREDIT_ANALYSIS_URL` (secret configurável via `supabase secrets set`).
- **Limitação pré-existente identificada (não alterada):** `generateRandomToken()` gera um token aleatório para enviar em `Authorization: Bearer` à URL padrão UAT da Serasa (`https://uat-api.serasaexperian.com.br/consultas/v1/relato`). Sem um endpoint/mock válido configurado em `API_CREDIT_ANALYSIS_URL`, chamadas reais de financiamento retornam erro `502` de autenticação.

---

## 3. Segurança e Higiene de Segredos

1. **Remoção do rastreamento Git (`git rm --cached`):** `.env`, `docs/db-password.txt` e todo `supabase/.temp/*` foram removidos do índice (mantidos apenas localmente).
2. **`.gitignore`:** consolidado sem duplicatas, cobrindo `/.env`, `/.env.*`, `*.local`, `/docs/db-password.txt`, `/.vercel/` e `/supabase/.temp/`.
3. **`supabase/config.toml`:** `project_id` ajustado para `"velo"` (identificador local), removendo o ref de produção fixado.
4. **Trava de CI/CD (`scripts/assert-supabase-target.mjs`):**
   - Valida `.vercel/.env.preview.local` e `.vercel/.env.production.local`.
   - Bloqueia cruzamento de refs entre Preview e Production.
   - Bloqueia variáveis `VITE_*` contendo `SERVICE_ROLE`, `DATABASE_URL` ou `DB_PASSWORD`, e rejeita JWTs com `role: "service_role"` (sem imprimir segredos).
   - Valida `PLAYWRIGHT_DATABASE_URL` (protocolo `postgres://`/`postgresql://`, rejeita placeholders, exige ref de Preview no host/usuário e bloqueia ref de Production em host, usuário, path e query).
   - Varre os bundles JS gerados (`bundle-preview` / `bundle-production`) garantindo que apenas o `project_ref` do ambiente alvo está embutido e sem marcador `"role":"service_role"`.
5. **Trava em runtime nos testes E2E (`playwright/support/database/database.ts`):** recusa qualquer conexão PostgreSQL cujo alvo contenha o ref de Production (`nlfmrednhswfkjcaeepq`) ou que não corresponda a `SUPABASE_PREVIEW_PROJECT_REF` (quando definido).
6. **Ação de segurança obrigatória do usuário:** como `docs/db-password.txt` e `.env` existiram em commits anteriores ao `git rm --cached`, **rotacione a senha do banco de produção** no painel do Supabase.

---

## 4. Estratégia de Testes (Unitários, Guardas e E2E)

### Testes automatizados de código e guardas (Vitest)
- `src/lib/financing.test.ts`: 8 testes cobrindo cálculo de parcelas (Price, 12x a 2% a.m.) e regras de aprovação de crédito.
- `scripts/assert-supabase-target.test.ts`: 6 suítes cobrindo todos os modos e casos negativos de `assert-supabase-target.mjs` (refs ausentes/iguais, URL direta/pooler Preview vs Production, vazamento em query, placeholders, protocolo inválido, env Vercel cruzada, JWT `service_role`, variável `VITE_*SERVICE_ROLE*`, bundles mistos/vazados/vazios).

### Justificativa de mocks nos testes E2E (Playwright)
- `playwright/e2e/checkout.spec.ts`: utiliza `page.route` em `mockBackend()` para interceptar `**/functions/v1/credit-analysis**` e `POST **/rest/v1/orders**`.
  - **Motivo:** a Edge Function `credit-analysis` depende da API externa Serasa UAT e apresenta a falha pré-existente de token aleatório (`generateRandomToken()`). Mockar o backend nesse spec permite validar regras determinísticas de UI, validação de formulário, cálculo de parcelas e decisão de status por faixa de score (`500`, `501`, `700`, `710` e regra de entrada ≥ 50%).
- `playwright/e2e/pedidos.spec.ts`: **não utiliza mocks** — insere e remove pedidos diretamente no banco real via `PLAYWRIGHT_DATABASE_URL` e consulta pela UI/Supabase REST API (`VITE_SUPABASE_URL`). Por isso, só deve ser executado com ambos apontando para **Preview (`wyepjxwuwyqazltrizpl`)**.
- `playwright/e2e/online.spec.ts` e `playwright/e2e/configurator.spec.ts`: validam navegação, responsividade mobile e cálculo de opcionais sem gravar no banco.

---

## 5. Resultados Reais das Verificações Locais

Executado em 2026-12-30 no ambiente local (sem tocar no Supabase Production e sem deploy Production):

| Verificação | Comando | Resultado |
| --- | --- | --- |
| Validação YAML do workflow | `ruby -ryaml -e "YAML.load_file('.github/workflows/cd.yml')"` | **PASS** (`cd.yml YAML OK`) |
| Lint | `npm run lint` | **PASS** — 0 erros (7 warnings pré-existentes de `react-refresh` em `src/components/ui/*`) |
| Typecheck | `npm run typecheck` | **PASS** — 0 erros |
| Testes unitários e de guardas | `npm run test:unit` | **PASS** — 2/2 arquivos, **14/14 testes** |
| Build com variáveis Preview | `VITE_SUPABASE_*=preview npm run build` | **PASS** — `✓ built in 2.39s` |
| Verificação do bundle Preview | `npm run assert:bundle-preview -- dist/assets` | **PASS** — embute somente `wyepjxwuwyqazltrizpl` |
| Supabase CLI (`projects list`) | `./node_modules/.bin/supabase projects list` | **Bloqueado (externo)** — `Access token not provided` |
| Vercel CLI local | `which vercel` | **Não instalado/autenticado localmente** |
| Playwright E2E com banco real (`pedidos.spec.ts`) | — | **Não executado** — `.env.test.local` local ainda aponta para Production (`nlfmrednhswfkjcaeepq`) |
| GitHub Actions remoto | `cd.yml` e `runner-test.yml` | **Bloqueado (externo)** — `Waiting for a runner to pick up this job...` |

---

## 6. Investigação do Bloqueio no GitHub Actions

O workflow mínimo [`.github/workflows/runner-test.yml`](../.github/workflows/runner-test.yml) (apenas `workflow_dispatch`, `runs-on: ubuntu-latest` e `echo "GitHub Runner funcionando!"`, sem secrets, sem Vercel, sem Supabase e sem `concurrency`) também ficou preso em **`Waiting for a runner to pick up this job...`**.

Isso comprova que o travamento **não é causado pelo código nem pelo YAML do pipeline**, e sim por fator externo na infraestrutura ou conta do GitHub:
1. **Incidente oficial no GitHub Status em 30/12/2026:** o GitHub reportou incidente de *delays in Actions runner group updates* em [githubstatus.com](https://www.githubstatus.com/).
2. **Billing / cota de minutos:** conferir em **Settings → Billing and plans** se há minutos gratuitos disponíveis e se o *spending limit* não está zerado após esgotamento da cota.
3. **Configurações de Actions:** conferir em **Settings → Actions → General** se *hosted runners* estão habilitados.
4. **Aprovações / filas:** conferir se não há banner de aprovação pendente (Environment `production`) ou execução anterior travada em `concurrency`.

---

## 7. Pendências Externas para Conclusão Remota (dependem de credenciais/GitHub)

1. **Provisionar o Supabase Preview (`wyepjxwuwyqazltrizpl`)**:
   ```bash
   npx supabase login
   npx supabase projects list
   npx supabase link --project-ref wyepjxwuwyqazltrizpl
   npx supabase db push
   npx supabase functions deploy credit-analysis --project-ref wyepjxwuwyqazltrizpl
   # Opcional:
   npx supabase secrets set API_CREDIT_ANALYSIS_URL="https://sua-api-ou-mock" --project-ref wyepjxwuwyqazltrizpl
   ```
2. **Conferir paridade de RLS** executando em Preview e Production (somente leitura):
   ```sql
   SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
   FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'orders'
   ORDER BY policyname;
   ```
3. **Atualizar `.env.test.local`** para apontar exclusivamente para `wyepjxwuwyqazltrizpl` (nunca `nlfmrednhswfkjcaeepq`), validar com `npm run assert:db-preview` e executar `PLAYWRIGHT_BASE_URL=https://sua-preview.vercel.app npm run test:e2e`.
4. **Comprovar isolamento de dados:** confirmar que pedidos criados no Preview não aparecem em `nlfmrednhswfkjcaeepq`.
5. **Executar o pipeline quando o runner do GitHub normalizar:**
   - Primeiro testar `Runner Test` (`runner-test.yml`).
   - Depois rodar `CD — Preview & Production` (`push` ou `workflow_dispatch` com `deploy_production=false`).
   - Somente após aprovar todos os testes em Preview e com sua autorização expressa, disparar `workflow_dispatch` na `main` com `deploy_production=true` e `confirm_production=DEPLOY_PRODUCTION`.
6. **Remover `runner-test.yml`** depois de confirmar que o runner voltou a responder.
7. **Rotacionar a senha do banco de produção** no painel do Supabase (pois `docs/db-password.txt` esteve em commits anteriores).
