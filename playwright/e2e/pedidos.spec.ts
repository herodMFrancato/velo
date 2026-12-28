
import { test, expect, type Page } from '@playwright/test';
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

    await expect(
      page.getByRole('heading', { name: 'Consultar Pedido' })
    ).toBeVisible();
  });

  async function searchOrder(page: Page, orderNumber: string) {
    // Executar
    await page.getByRole('textbox', { name: 'Número do Pedido' }).fill(orderNumber);
    await page.getByRole('button', { name: 'Buscar Pedido' }).click();
  }

  async function validateOrderDetails(page: Page, orderResult: ReturnType<Page['getByTestId']>, order: {
    number: string;
    model: string;
    color: string;
    interior: string;
    wheels: string;
    customer: {
      name: string;
      email: string;
    };
    payment: string;
  }) {
    await expect(orderResult).toBeVisible();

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
  }

  async function validateOrderStatus(
    orderResult: ReturnType<Page['getByTestId']>,
    order: {
      status: string;
      background: string;
      textColor: string;
      icon: RegExp;
    }
  ) {
    const statusBadge = orderResult.getByRole('status');

    await expect(statusBadge).toBeVisible();
    await expect(statusBadge).toContainText(order.status);
    await expect(statusBadge).toHaveClass(new RegExp(order.background));
    await expect(statusBadge).toHaveClass(new RegExp(order.textColor));

    const statusIcon = statusBadge.locator('svg');

    await expect(statusIcon).toHaveClass(order.icon);
  }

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
      background: 'bg-green-100',
      textColor: 'text-green-700',
      icon: /lucide-circle-check-big/,
    };

    // Executar
    await searchOrder(page, order.number);

    // Validar
    const orderResult = page.getByTestId(`order-result-${order.number}`);

    await expect(orderResult).toBeVisible();

    await expect(orderResult).toContainText(order.number);

    await validateOrderDetails(page, orderResult, order);
    await validateOrderStatus(orderResult, order);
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
      background: 'bg-red-100',
      textColor: 'text-red-700',
      icon: /lucide-circle-x/,
    };

    // Executar
    await searchOrder(page, order.number);

    // Validar
    const orderResult = page.getByTestId(`order-result-${order.number}`);

    await expect(orderResult).toBeVisible();

    await expect(orderResult).toContainText(order.number);

    await validateOrderDetails(page, orderResult, order);
    await validateOrderStatus(orderResult, order);
  });

  test('deve consultar um pedido em análise', async ({ page }) => {
    const order = {
      number: 'VLO-4K1ZM3',
      status: 'EM_ANALISE',
      model: 'Velô Sprint',
      color: 'Lunar White',
      interior: 'cream',
      wheels: 'aero Wheels',
      customer: {
        name: 'Herod Teste',
        email: 'teste@teste.com.br',
      },
      payment: 'À Vista',
      background: 'bg-yellow-100',
      textColor: 'text-yellow-700',
      icon: /lucide-clock/,
    };

    // Executar
    await searchOrder(page, order.number);

    // Validar
    const orderResult = page.getByTestId(`order-result-${order.number}`);

    await expect(orderResult).toBeVisible();

    await expect(orderResult).toContainText(order.number);

    await validateOrderDetails(page, orderResult, order);
    await validateOrderStatus(orderResult, order);
  });

  test('deve exibir mensagem ao consultar um pedido inexistente', async ({ page }) => {
    const order = {
      number: generateOrderNumber(),
    };

    // Executar
    await searchOrder(page, order.number);

    // Validar
    await expect(
      page.getByRole('heading', { name: 'Pedido não encontrado' })
    ).toBeVisible();

    await expect(
      page.getByText('Verifique o número do pedido e tente novamente')
    ).toBeVisible();
  });
});
