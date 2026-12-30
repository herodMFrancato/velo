# Velô Sprint — Configurador de Veículo Elétrico

Aplicação web em React + TypeScript + Vite + Supabase para configuração e compra do veículo elétrico **Velô Sprint**, com pipeline CI/CD e **isolamento completo entre Preview e Production** (Vercel + dois projetos Supabase distintos).

**Especificações do Velô Sprint:** 450 km de autonomia | 0-100 km/h em 3.2s | 500 cv

---

## Arquitetura de Ambientes (Preview vs Production)

| Ambiente | Supabase Project Ref | Supabase URL | Uso |
| --- | --- | --- | --- |
| **Preview** | `wyepjxwuwyqazltrizpl` | `https://wyepjxwuwyqazltrizpl.supabase.co` | Deploys de preview na Vercel e testes E2E (Playwright) |
| **Production** | `nlfmrednhswfkjcaeepq` | `https://nlfmrednhswfkjcaeepq.supabase.co` | Aplicação real em produção (nunca atingida por testes E2E) |

### Por que Production precisa de um **novo build** (sem `vercel promote`)?

No Vite, variáveis com prefixo `VITE_*` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PROJECT_ID`, `VITE_SUPABASE_PUBLISHABLE_KEY`) são **substituídas por strings literais no JavaScript final em tempo de build**.

Se o pipeline usasse `vercel promote` no artefato compilado para Preview, a URL de produção passaria a servir um bundle ainda apontando para o Supabase de Preview.

Por isso, o workflow [`.github/workflows/cd.yml`](.github/workflows/cd.yml):
1. Executa `lint`, `typecheck` e testes unitários (`vitest`).
2. Baixa variáveis de **Preview** (`vercel pull --environment=preview`), valida o alvo, compila (`vercel build`), verifica que o bundle embutiu **somente** o ref de Preview e faz deploy de Preview.
3. Valida `PLAYWRIGHT_DATABASE_URL` (deve apontar **somente** para Preview) e roda a suíte **Playwright E2E** contra a URL de Preview publicada, salvando `playwright-report` como artifact.
4. **Somente após aprovação dos testes E2E** e mediante **disparo manual explicitamente autorizado** (`workflow_dispatch` na `main` com `deploy_production=true` e `confirm_production=DEPLOY_PRODUCTION`), baixa variáveis de **Production** (`vercel pull --environment=production`), valida o alvo, gera um **novo build** (`vercel build --prod`), verifica que o bundle embutiu **somente** o ref de Production e publica com `vercel deploy --prebuilt --prod`.

> Um simples `git push` na branch `main` **nunca** publica automaticamente em Production. Além disso, o job `production` usa o GitHub Environment `production`, permitindo exigir aprovadores obrigatórios nas configurações do repositório.

---

## Stack Tecnológica

| Categoria | Tecnologias |
| --- | --- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui |
| **Estado** | Zustand (global), React Hook Form (formulários) |
| **Validação** | Zod |
| **Data Fetching** | TanStack Query |
| **Backend** | Supabase (PostgreSQL + RLS + Edge Functions) |
| **Testes** | Vitest (unitários), Playwright (E2E), Kysely/pg (fixtures de banco) |
| **CI/CD** | GitHub Actions + Vercel CLI |

---

## Instalação e Desenvolvimento Local

```bash
# Instalar dependências
yarn install --frozen-lockfile

# Criar arquivo de ambiente local a partir do exemplo
cp .env.example .env

# Rodar em desenvolvimento
yarn dev
```

Acesse: `http://localhost:5173`

> Nunca versione `.env`, `.env.test.local` ou arquivos de senha (`docs/db-password.txt`). Todos os segredos estão listados no `.gitignore`.

---

## Variáveis e Secrets Necessários

### 1. Vercel (configuradas separadamente por ambiente)

| Variável | Preview | Production |
| --- | --- | --- |
| `VITE_SUPABASE_PROJECT_ID` | `wyepjxwuwyqazltrizpl` | `nlfmrednhswfkjcaeepq` |
| `VITE_SUPABASE_URL` | `https://wyepjxwuwyqazltrizpl.supabase.co` | `https://nlfmrednhswfkjcaeepq.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable key do projeto **Preview** | Publishable key do projeto **Production** |

> Nunca configure `SERVICE_ROLE`, `DATABASE_URL` ou senhas com prefixo `VITE_`. O script `scripts/assert-supabase-target.mjs` falha o pipeline automaticamente caso detecte vazamento.

### 2. GitHub Actions (`Settings → Secrets and variables → Actions`)

**Secrets:**
- `VERCEL_TOKEN`: token de acesso da Vercel.
- `VERCEL_ORG_ID`: ID da organização/conta na Vercel.
- `VERCEL_PROJECT_ID`: ID do projeto `velo` na Vercel.
- `VERCEL_SCOPE`: *(opcional)* slug da equipe/scope da Vercel.
- `PLAYWRIGHT_DATABASE_URL`: connection string PostgreSQL **do Supabase Preview** (`wyepjxwuwyqazltrizpl`), nunca de Produção.

**Variables (não sensíveis):**
- `SUPABASE_PREVIEW_PROJECT_REF`: `wyepjxwuwyqazltrizpl`
- `SUPABASE_PRODUCTION_PROJECT_REF`: `nlfmrednhswfkjcaeepq`
- `PLAYWRIGHT_DATABASE_SSL_REJECT_UNAUTHORIZED`: `true` *(padrão; use `false` apenas em projeto isolado com cadeia TLS self-signed)*.

### 3. Supabase Edge Functions (Secrets)

Configure via CLI (nunca no `.env` do frontend):
- `API_CREDIT_ANALYSIS_URL`: URL da API de análise de crédito usada por `supabase/functions/credit-analysis`.

> **Observação sobre falha pré-existente na Edge Function `credit-analysis`:** a função gera um token aleatório (`generateRandomToken()`) para enviar em `Authorization: Bearer` à URL padrão UAT da Serasa (`https://uat-api.serasaexperian.com.br/consultas/v1/relato`). Sem um endpoint/mock configurado em `API_CREDIT_ANALYSIS_URL`, chamadas reais de financiamento retornam erro `502` de autenticação. Isso é uma limitação pré-existente do projeto (nos testes E2E de checkout, a chamada é mockada via `page.route`).

---

## Provisionamento do Supabase Preview

Sempre passe `--project-ref` explicitamente e confira o projeto ativo antes de qualquer comando:

```bash
# 1. Autenticar e conferir projetos
yarn supabase login
yarn supabase projects list

# 2. Vincular ao projeto PREVIEW (nunca use o ref de produção aqui)
yarn supabase link --project-ref wyepjxwuwyqazltrizpl

# 3. Aplicar todas as migrations (tabelas, função, trigger e policies RLS)
yarn supabase db push

# 4. Publicar a Edge Function no projeto Preview
yarn supabase functions deploy credit-analysis --project-ref wyepjxwuwyqazltrizpl

# 5. (Opcional) Configurar o secret da Edge Function no Preview
yarn supabase secrets set API_CREDIT_ANALYSIS_URL="https://sua-api-ou-mock" --project-ref wyepjxwuwyqazltrizpl
```

### Conferência de schema e RLS (somente leitura)

Execute a consulta abaixo no **SQL Editor** de Preview e de Production para confirmar que as policies e o schema estão idênticos:

```sql
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'orders'
ORDER BY policyname;
```

Resultado esperado em ambos os projetos:
- RLS habilitado na tabela `public.orders`.
- Policy `Anyone can create orders` (`INSERT`, `WITH CHECK (true)`).
- Policy `Anyone can view orders by order number` (`SELECT`, `USING (true)`).

---

## Scripts e Testes

```bash
yarn dev                       # Desenvolvimento local (http://localhost:5173)
yarn build                     # Build de produção local
yarn lint                      # ESLint
yarn typecheck                 # TypeScript (tsc --noEmit)
yarn test:unit                 # Testes unitários (Vitest)
yarn test:e2e                  # Testes E2E (Playwright)
```

### Executando Playwright contra o ambiente Preview

1. Crie `.env.test.local` (ignorado pelo Git) com a connection string do banco **Preview** (`wyepjxwuwyqazltrizpl`):
   ```env
   PLAYWRIGHT_DATABASE_URL=postgresql://postgres:SENHA_URL_ENCODED@db.wyepjxwuwyqazltrizpl.supabase.co:5432/postgres?sslmode=require
   PLAYWRIGHT_DATABASE_SSL_REJECT_UNAUTHORIZED=true
   ```
2. Valide que o banco de testes não aponta para Produção:
   ```bash
   SUPABASE_PREVIEW_PROJECT_REF=wyepjxwuwyqazltrizpl \
   SUPABASE_PRODUCTION_PROJECT_REF=nlfmrednhswfkjcaeepq \
   yarn assert:db-preview
   ```
3. Execute os testes contra a URL de Preview:
   ```bash
   PLAYWRIGHT_BASE_URL=https://sua-preview.vercel.app yarn test:e2e
   ```

### Travas de segurança (`scripts/assert-supabase-target.mjs`)

| Comando | O que valida |
| --- | --- |
| `yarn assert:preview` | `.vercel/.env.preview.local` aponta só para Preview e não expõe `SERVICE_ROLE` / `DATABASE_URL` |
| `yarn assert:production` | `.vercel/.env.production.local` aponta só para Production e não expõe `SERVICE_ROLE` / `DATABASE_URL` |
| `yarn assert:db-preview` | `PLAYWRIGHT_DATABASE_URL` é válida, não tem placeholders, aponta para Preview e não contém o ref de Production |
| `yarn assert:bundle-preview` | Os JS em `.vercel/output/static/assets` contêm o ref de Preview e **não** contêm o ref de Production |
| `yarn assert:bundle-production` | Os JS em `.vercel/output/static/assets` contêm o ref de Production e **não** contêm o ref de Preview |

---

## Estrutura Principal

```
.github/workflows/
└── cd.yml           # Pipeline CI/CD (unit → preview → e2e → fresh production rebuild)
scripts/
└── assert-supabase-target.mjs  # Travas de isolamento e vazamento de secrets
supabase/
├── config.toml      # Identificador local (sem ref de produção fixado)
├── migrations/      # Schema, trigger e policies RLS da tabela orders
└── functions/       # Edge Function credit-analysis
playwright/
├── e2e/             # Testes E2E (online, configurator, checkout, pedidos)
└── support/         # Actions, fixtures e camada de banco (Kysely/pg)
src/
├── pages/           # Páginas da aplicação
├── components/      # Componentes React (configurator, landing, ui)
├── lib/             # Regras puras de financiamento + testes unitários
├── store/           # Estado global (Zustand)
├── hooks/           # Hooks customizados (useOrders)
└── integrations/    # Cliente Supabase
```

---

## Rotas e Regras de Negócio

| Rota | Descrição |
| --- | --- |
| `/` | Landing page |
| `/configure` | Configurador do veículo |
| `/order` | Checkout/Pedido |
| `/success` | Confirmação do pedido |
| `/lookup` | Consulta de pedidos |

- **Preço base:** R$ 40.000 | **Rodas Sport:** +R$ 2.000 | **Precision Park:** +R$ 5.500 | **Flux Capacitor:** +R$ 5.000
- **Financiamento:** 12x com juros compostos de 2% a.m. (Tabela Price)
- **Análise de crédito:** Score > 700 → `APROVADO`; 501–700 → `EM_ANALISE`; ≤ 500 → `REPROVADO` *(entrada ≥ 50% aprova independentemente do score)*

---

## Diagnóstico: GitHub Actions parado em `Waiting for a runner to pick up this job...`

Como até o workflow mínimo [`.github/workflows/runner-test.yml`](.github/workflows/runner-test.yml) (sem secrets, sem Vercel e sem Supabase) permaneceu em fila, a causa é **externa ao código do repositório**:

1. **Status oficial do GitHub Actions:** verifique [githubstatus.com](https://www.githubstatus.com/) (em **30/12/2026**, o GitHub registrou incidente de atrasos em atualizações de *runner groups* do Actions).
2. **Billing e limites de uso:** em **Settings → Billing and plans**, confirme se há minutos gratuitos disponíveis e se o *spending limit* não está travado em `$0` com cota esgotada.
3. **Permissões de Actions:** em **Settings → Actions → General**, confirme que *hosted runners* e actions estão habilitados.
4. **Aprovações de Environment / Concurrency:** verifique se existe algum banner de aprovação pendente na execução do workflow.

> O arquivo `.github/workflows/runner-test.yml` é temporário e pode ser removido assim que o GitHub Actions voltar a despachar runners normalmente.

---

## Notas de Segurança

- Arquivos `.env`, `.env.test.local`, `docs/db-password.txt`, `.vercel/` e `supabase/.temp/` não devem ser versionados.
- Caso `docs/db-password.txt` ou `.env` já tenham sido enviados ao repositório anteriormente, remova-os do índice (`git rm --cached`) e **rotacione a senha do banco no painel do Supabase**.
- A camada de banco do Playwright (`playwright/support/database/database.ts`) também possui uma trava em runtime que recusa conexões ao banco de produção (`nlfmrednhswfkjcaeepq`), mesmo em execuções locais.
- Consulte o documento completo de entrega em [`docs/entrega-desafio-preview-isolado.md`](docs/entrega-desafio-preview-isolado.md).
