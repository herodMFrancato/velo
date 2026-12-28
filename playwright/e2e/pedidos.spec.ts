
import { test, expect } from '@playwright/test';
import { generateOrderNumber } from '../support/helpers.ts';

// AAA - Preparar, Executar e Validar

test.describe('Consultar Pedido', () => {
  test.beforeEach(async ({ page }) => {
    // Preparar
    await page.goto('http://localhost:5173/');

    await expect(
      page.getByTestId('hero-section').getByRole('heading')
    ).toContainText('Velô Sprint');

    await page.getByRole('link', { name: 'Consultar Pedido' }).click();

    await expect(page.getByRole('heading')).toContainText('Consultar Pedido');
  });

  test('deve consultar um pedido aprovado', async ({ page }) => {
    const order = {
      number: 'VLO-EH7Y1U',
      status: 'APROVADO',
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
    await page.getByRole('textbox', { name: 'Número do Pedido' }).fill(order.number);
    await page.getByRole('button', { name: 'Buscar Pedido' }).click();

    // Validar
    const orderResult = page.getByTestId(`order-result-${order.number}`);

    await expect(orderResult).toBeVisible();

    await expect(orderResult).toMatchAriaSnapshot(`
      - img
      - paragraph: Pedido
      - paragraph: ${order.number}
      - img
      - text: ${order.status}
    `);

    await expect(orderResult).toMatchAriaSnapshot(`
      - img "Velô Sprint"
      - paragraph: Modelo
      - paragraph: ${order.model}
      - paragraph: Cor
      - paragraph: ${order.color}
      - paragraph: Interior
      - paragraph: ${order.interior}
      - paragraph: Rodas
      - paragraph: ${order.wheels}
      - heading "Dados do Cliente" [level=4]
      - paragraph: Nome
      - paragraph: ${order.customer.name}
      - paragraph: Email
      - paragraph: ${order.customer.email}
      - paragraph: Loja de Retirada
      - paragraph
      - paragraph: Data do Pedido
      - paragraph: /\\d+\\/\\d+\\/\\d+/
      - heading "Pagamento" [level=4]
      - paragraph: ${order.payment}
      - paragraph: /R\\$ \\d+\\.\\d+,\\d+/
    `);
  });

  test('deve consultar um pedido reprovado', async ({ page }) => {
    const order = {
      number: 'VLO-ROHMAJ',
      status: 'REPROVADO',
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
    await page.getByRole('textbox', { name: 'Número do Pedido' }).fill(order.number);
    await page.getByRole('button', { name: 'Buscar Pedido' }).click();

    // Validar
    const orderResult = page.getByTestId(`order-result-${order.number}`);

    await expect(orderResult).toBeVisible();

    await expect(orderResult).toMatchAriaSnapshot(`
      - img
      - paragraph: Pedido
      - paragraph: ${order.number}
      - img
      - text: ${order.status}
    `);

    await expect(orderResult).toMatchAriaSnapshot(`
      - img "Velô Sprint"
      - paragraph: Modelo
      - paragraph: ${order.model}
      - paragraph: Cor
      - paragraph: ${order.color}
      - paragraph: Interior
      - paragraph: ${order.interior}
      - paragraph: Rodas
      - paragraph: ${order.wheels}
      - heading "Dados do Cliente" [level=4]
      - paragraph: Nome
      - paragraph: ${order.customer.name}
      - paragraph: Email
      - paragraph: ${order.customer.email}
      - paragraph: Loja de Retirada
      - paragraph
      - paragraph: Data do Pedido
      - paragraph: /\\d+\\/\\d+\\/\\d+/
      - heading "Pagamento" [level=4]
      - paragraph: ${order.payment}
      - paragraph: /R\\$ \\d+\\.\\d+,\\d+/
    `);
  });

  test('deve exibir mensagem ao consultar um pedido inexistente', async ({ page }) => {
    const order = {
      number: generateOrderNumber(),
    };

    // Executar
    await page.getByRole('textbox', { name: 'Número do Pedido' }).fill(order.number);
    await page.getByRole('button', { name: 'Buscar Pedido' }).click();

    // Validar
    await expect(page.locator('#root')).toMatchAriaSnapshot(`
      - img
      - heading "Pedido não encontrado"
      - paragraph: Verifique o número do pedido e tente novamente
    `);
  });
});
