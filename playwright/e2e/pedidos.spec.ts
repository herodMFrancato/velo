import { test, expect } from '@playwright/test';

/// AAA - Arrange, Act, Assert

test('deve consultar um pedido aprovado', async ({ page }) => {

  // Teste data
  const orderNumber = 'VLO-EH7Y1U';
  // Arrange
  await page.goto('http://localhost:5173/');
  await expect(page.getByTestId('hero-section').getByRole('heading')).toContainText('Velô Sprint');
  await page.getByRole('link', { name: 'Consultar Pedido' }).click();
  await expect(page.getByRole('heading')).toContainText('Consultar Pedido');

  // Act
  await page.getByRole('textbox', { name: 'Número do Pedido' }).fill(orderNumber);
  //await page.getByTestId('search-order-button').click();
  await page.getByRole('button', {name: 'Buscar Pedido'}).click();

  // Assert
  {/* await expect(page.getByTestId('order-result-id')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('order-result-id')).toContainText(orderNumber);
  await expect(page.getByTestId('order-result-status')).toBeVisible
  await expect(page.getByTestId('order-result-status')).toContainText('APROVADO'); */}
  await expect(page.getByTestId(`order-result-${orderNumber}`)).toBeVisible();
  await expect(page.getByTestId(`order-result-${orderNumber}`)).toContainText(orderNumber);
  await expect(page.getByText('APROVADO')).toBeVisible();
  await expect(page.getByText('APROVADO')).toContainText('APROVADO');

});