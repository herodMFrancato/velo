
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
    const orderNumber = 'VLO-EH7Y1U';

    // Executar
    await page.getByRole('textbox', { name: 'Número do Pedido' }).fill(orderNumber);
    await page.getByRole('button', { name: 'Buscar Pedido' }).click();

    // Validar
    const orderResult = page.getByTestId(`order-result-${orderNumber}`);

    await expect(orderResult).toBeVisible();

    await expect(orderResult).toMatchAriaSnapshot(`
      - img
      - paragraph: Pedido
      - paragraph: ${orderNumber}
      - img
      - text: APROVADO
    `);

    await expect(orderResult).toMatchAriaSnapshot(`
      - img "Velô Sprint"
      - paragraph: Modelo
      - paragraph: Velô Sprint
      - paragraph: Cor
      - paragraph: Glacier Blue
      - paragraph: Interior
      - paragraph: cream
      - paragraph: Rodas
      - paragraph: aero Wheels
      - heading "Dados do Cliente" [level=4]
      - paragraph: Nome
      - paragraph: teste teste
      - paragraph: Email
      - paragraph: teste@teste.com.br
      - paragraph: Loja de Retirada
      - paragraph
      - paragraph: Data do Pedido
      - paragraph: /\\d+\\/\\d+\\/\\d+/
      - heading "Pagamento" [level=4]
      - paragraph: À Vista
      - paragraph: /R\\$ \\d+\\.\\d+,\\d+/
    `);
  });

  test('deve exibir mensagem ao consultar um pedido inexistente', async ({ page }) => {
    const orderNumber = generateOrderNumber();

    // Executar
    await page.getByRole('textbox', { name: 'Número do Pedido' }).fill(orderNumber);
    await page.getByRole('button', { name: 'Buscar Pedido' }).click();

    // Validar
    await expect(page.locator('#root')).toMatchAriaSnapshot(`
      - img
      - heading "Pedido não encontrado"
      - paragraph: Verifique o número do pedido e tente novamente
    `);
  });
});
