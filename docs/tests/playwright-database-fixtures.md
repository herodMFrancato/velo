# Fixtures de Pedidos Playwright

Os testes de consulta usam a massa estática em `playwright/support/fixtures/orders.json`, em vez de depender de registros existentes em `docs/database/orders_rows.sql`. A camada de banco está organizada em `database.ts` (cliente e conexão), `schema.ts` (tipos das tabelas) e `orderRepository.ts` (insert e delete de pedidos).

## Configuração

Defina `PLAYWRIGHT_DATABASE_URL` em `.env.test.local`. O Playwright carrega esse arquivo pelo `dotenv`. A URL deve apontar para um PostgreSQL descartável/de teste com as migrations do projeto aplicadas e acesso de escrita à tabela `public.orders`.

Substitua `YOUR_DATABASE_PASSWORD` pelo password do banco e faça URL-encode de caracteres especiais da senha. O arquivo `.env.test.local` é ignorado pelo Git. Não use a URL de produção e não inclua a URL, senha ou credenciais no repositório. As variáveis públicas `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` não são conexão SQL e não substituem `PLAYWRIGHT_DATABASE_URL`.

A verificação do certificado TLS permanece habilitada por padrão. Se o ambiente de teste apresentar uma cadeia self-signed, `PLAYWRIGHT_DATABASE_SSL_REJECT_UNAUTHORIZED=false` permite TLS sem validar o certificado do servidor. Use essa opção somente com um banco de teste dedicado; não a use em produção.

Depois de preencher `.env.test.local`, execute:

```sh
yarn playwright test playwright/e2e/pedidos.spec.ts
```

## Uso

Crie o pedido com `insertOrder`, registre seu número para cleanup e remova-o no `afterEach`:

```ts
const order: OrderDetails = {
  number: generateOrderNumber(),
  status: 'APROVADO',
  model: 'Velô Sprint',
  color: 'Glacier Blue',
  interior: 'cream',
  wheels: 'aero Wheels',
  customer: {
    name: 'Cliente de Teste',
    email: 'cliente@example.test',
  },
  payment: 'À Vista',
};

await insertOrder(order);
createdOrders.push(order.number);
```

Os três cenários de status usam códigos reservados no JSON e executam serialmente. Antes de inserir, removem qualquer registro com o mesmo número; no `afterEach`, percorrem `createdOrders`, chamam `deleteOrderByNumber` e reinicializam a lista. Use esses códigos apenas no banco de testes. A UI consulta o pedido pelo backend normal do app.

O banco atual não persiste interior, loja ou parcela; os valores que a UI reconstrói ao consultar seguem as limitações do schema existente.