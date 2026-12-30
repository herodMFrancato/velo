import { Page, expect } from '@playwright/test';

type OrderStatus = 'APROVADO' | 'REPROVADO' | 'EM_ANALISE';

type OrderDetails = {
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
};

export function createOrderLookupActions(page: Page) {
  const orderInput = page.getByRole('textbox', {
    name: 'Número do Pedido',
  });
  const searchButton = page.getByRole('button', {
    name: 'Buscar Pedido',
  });

  return {
    elements: {
      orderInput,
      searchButton,
    },
    async open() {
      await page.goto('http://localhost:5173/');

      await expect(
        page.getByTestId('hero-section').getByRole('heading')
      ).toContainText('Velô Sprint');

      await page
        .getByRole('link', { name: 'Consultar Pedido' })
        .click();

      await expect(
        page.getByRole('heading', { name: 'Consultar Pedido' })
      ).toBeVisible();
    },
    async searchOrder(code: string) {
      await orderInput.fill(code);
      await searchButton.click();
    },
    async validateStatusBadge(status: OrderStatus) {
      const statusClasses = {
        APROVADO: {
          background: 'bg-green-100',
          text: 'text-green-700',
          icon: 'lucide-circle-check-big',
        },
        REPROVADO: {
          background: 'bg-red-100',
          text: 'text-red-700',
          icon: 'lucide-circle-x',
        },
        EM_ANALISE: {
          background: 'bg-yellow-100',
          text: 'text-yellow-700',
          icon: 'lucide-clock',
        },
      } as const;
      const classes = statusClasses[status];
      const statusBadge = page
        .getByRole('status')
        .filter({ hasText: status });
      await expect(statusBadge).toBeVisible();
      await expect(statusBadge).toHaveClass(
        new RegExp(classes.background)
      );
      await expect(statusBadge).toHaveClass(
        new RegExp(classes.text)
      );
      await expect(
        statusBadge.locator('svg')
      ).toHaveClass(new RegExp(classes.icon));
    },
    async validateOrderDetails(order: OrderDetails) {
      const orderResult = page.getByTestId(
        `order-result-${order.number}`
      );

      await expect(orderResult).toBeVisible();
      await expect(orderResult).toContainText(order.number);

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
    },

    async validateOrderNotFound() {
      await expect(page.locator('#root')).toMatchAriaSnapshot(`
        - img
        - heading "Pedido não encontrado" [level=3]
        - paragraph: Verifique o número do pedido e tente novamente
      `);
    },
  };
}
