import { test } from '@playwright/test';
import { generateOrderNumber } from '../support/helpers.ts';
import { LandingPage } from '../support/pages/LandingPage.ts';
import { OrderLookupPage } from '../support/pages/OrderLookupPage.ts';

// AAA - Preparar, Executar e Validar

test.describe('Consultar Pedido', () => {
  let landingPage: LandingPage;
  let orderLookupPage: OrderLookupPage;

  test.beforeEach(async ({ page }) => {
    // Preparar
    landingPage = new LandingPage(page);
    orderLookupPage = new OrderLookupPage(page);

    await landingPage.navigate();
    await landingPage.validateLandingPage();
    await landingPage.navigateToOrderLookup();
  });

  test('deve consultar um pedido aprovado', async () => {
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

    // Executar
    await orderLookupPage.searchOrder(order.number);

    // Validar
    await orderLookupPage.validateOrderDetails(order);
    await orderLookupPage.validateStatusBadge(order.status);
  });

  test('deve consultar um pedido reprovado', async () => {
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

    // Executar
    await orderLookupPage.searchOrder(order.number);

    // Validar
    await orderLookupPage.validateOrderDetails(order);
    await orderLookupPage.validateStatusBadge(order.status);
  });

  test('deve consultar um pedido em análise', async () => {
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

    // Executar
    await orderLookupPage.searchOrder(order.number);

    // Validar
    await orderLookupPage.validateOrderDetails(order);
    await orderLookupPage.validateStatusBadge(order.status);
  });

  test('deve exibir mensagem ao consultar um pedido inexistente', async () => {
    const order = {
      number: generateOrderNumber(),
    };

    // Executar
    await orderLookupPage.searchOrder(order.number);

    // Validar
    await orderLookupPage.validateOrderNotFound();
  });
});