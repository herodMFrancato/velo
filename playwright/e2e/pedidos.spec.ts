import { expect, test } from '../support/fixtures';
import { generateOrderNumber } from '../support/helpers.ts';

test.describe('Consultar Pedido', () => {
  test.beforeEach(async ({ app }) => {
    await app.orderLookup.open();
  });

  test('deve consultar um pedido aprovado', async ({ app }) => {
    const order = {
      number: 'VLO-EH7Y1U',
      status: 'APROVADO' as const,
      model: 'Velô Sprint',
      color: 'Glacier Blue',
      interior: 'cream',
      wheels: 'aero Wheels',
      customer: {
        name: 'teste teste',
        email: 'teste@teste.com.br',
      },
      payment: 'À Vista',
    };

    await app.orderLookup.searchOrder(order.number);
    await app.orderLookup.validateOrderDetails(order);
    await app.orderLookup.validateStatusBadge(order.status);
  });

  test('deve consultar um pedido reprovado', async ({ app }) => {
    const order = {
      number: 'VLO-ROHMAJ',
      status: 'REPROVADO' as const,
      model: 'Velô Sprint',
      color: 'Glacier Blue',
      interior: 'cream',
      wheels: 'aero Wheels',
      customer: {
        name: 'Luana Teste',
        email: 'teste@teste.com.br',
      },
      payment: 'À Vista',
    };

    await app.orderLookup.searchOrder(order.number);
    await app.orderLookup.validateOrderDetails(order);
    await app.orderLookup.validateStatusBadge(order.status);
  });

  test('deve consultar um pedido em análise', async ({ app }) => {
    const order = {
      number: 'VLO-4K1ZM3',
      status: 'EM_ANALISE' as const,
      model: 'Velô Sprint',
      color: 'Lunar White',
      interior: 'cream',
      wheels: 'aero Wheels',
      customer: {
        name: 'Herod Teste',
        email: 'teste@teste.com.br',
      },
      payment: 'À Vista',
    };

    await app.orderLookup.searchOrder(order.number);
    await app.orderLookup.validateOrderDetails(order);
    await app.orderLookup.validateStatusBadge(order.status);
  });

  test('deve exibir mensagem ao consultar um pedido inexistente', async ({ app }) => {
    const order = {
      number: generateOrderNumber(),
    };

    await app.orderLookup.searchOrder(order.number);
    await app.orderLookup.validateOrderNotFound();
  });

  test('deve manter o botão de busca desabilitado com campo vazio ou apenas espaços', async ({ app }) => {
    const { orderInput, searchButton } = app.orderLookup.elements;

    await expect(searchButton).toBeDisabled();

    await orderInput.fill('   ');

    await expect(searchButton).toBeDisabled();
  });

});