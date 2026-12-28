
import { test, expect } from '@playwright/test';

// AAA - Arrange, Act, Assert

test('deve consultar um pedido aprovado', async ({ page }) => {
  const orderNumber = 'VLO-EH7Y1U';

  // Arrange
  await page.goto('http://localhost:5173/');
  await expect(page.getByTestId('hero-section').getByRole('heading')).toContainText('Velô Sprint');
  await page.getByRole('link', { name: 'Consultar Pedido' }).click();
  await expect(page.getByRole('heading')).toContainText('Consultar Pedido');

  // Act
  await page.getByRole('textbox', { name: 'Número do Pedido' }).fill(orderNumber);
  await page.getByRole('button', { name: 'Buscar Pedido' }).click();

  // Assert
  await expect(page.getByTestId(`order-result-${orderNumber}`)).toBeVisible();
  await expect(page.getByTestId(`order-result-${orderNumber}`)).toContainText(orderNumber);
  await expect(page.getByText('APROVADO')).toBeVisible();
  await expect(page.getByText('APROVADO')).toContainText('APROVADO');
});

test('deve consultar um pedido rejeitado', async ({ page }) => {
  const orderNumber = 'ABC-123';

  // Arrange
  await page.goto('http://localhost:5173/');
  await expect(page.getByTestId('hero-section').getByRole('heading')).toContainText('Velô Sprint');
  await page.getByRole('link', { name: 'Consultar Pedido' }).click();
  await expect(page.getByRole('heading')).toContainText('Consultar Pedido');

  // Act
  await page.getByRole('textbox', { name: 'Número do Pedido' }).fill(orderNumber);
  await page.getByRole('button', { name: 'Buscar Pedido' }).click();

  // Assert
  const title = page.getByRole('heading', { name: 'Pedido não encontrado' });
  await expect(title).toBeVisible();

  const message = page.locator('p', {
    hasText: 'Verifique o número do pedido e tente novamente',
  });
  await expect(message).toBeVisible();
});
