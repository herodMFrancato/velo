import { readFileSync } from 'node:fs';
import { expect, test } from '../support/fixtures';
import { generateOrderNumber } from '../support/helpers';
import { closeDatabase } from '../support/database/database';
import {
  deleteOrderByNumber,
  insertOrder,
} from '../support/database/orderRepository';
import type { SeedOrder } from '../support/database/orderRepository';

type OrderFixtures = {
  approved: SeedOrder;
  rejected: SeedOrder;
  underReview: SeedOrder;
};

const orders = JSON.parse(
  readFileSync(new URL('../support/fixtures/orders.json', import.meta.url), 'utf8')
) as OrderFixtures;

test.describe('Consultar Pedido', () => {
  test.describe.configure({ mode: 'serial' });

  let createdOrders: string[] = [];

  test.beforeEach(async ({ app }) => {
    await app.orderLookup.open();
  });

  test.afterEach(async () => {
    for (const orderNumber of createdOrders) {
      await deleteOrderByNumber(orderNumber);
    }
    createdOrders = [];
  });

  test.afterAll(async () => {
    await closeDatabase();
  });

  test('deve consultar um pedido aprovado', async ({ app }) => {
    const order = orders.approved;

    createdOrders.push(order.number);
    await deleteOrderByNumber(order.number);
    await insertOrder(order);

    await app.orderLookup.searchOrder(order.number);
    await app.orderLookup.validateOrderDetails(order);
    await app.orderLookup.validateStatusBadge(order.status);
  });

  test('deve consultar um pedido reprovado', async ({ app }) => {
    const order = orders.rejected;

    createdOrders.push(order.number);
    await deleteOrderByNumber(order.number);
    await insertOrder(order);

    await app.orderLookup.searchOrder(order.number);
    await app.orderLookup.validateOrderDetails(order);
    await app.orderLookup.validateStatusBadge(order.status);
  });

  test('deve consultar um pedido em análise', async ({ app }) => {
    const order = orders.underReview;

    createdOrders.push(order.number);
    await deleteOrderByNumber(order.number);
    await insertOrder(order);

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