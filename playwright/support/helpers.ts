export function generateOrderNumber() {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

  const randomCode = Array.from({ length: 6 }, () =>
    characters[Math.floor(Math.random() * characters.length)]
  ).join('');

  return `VLO-${randomCode}`;
}

const orderNumber = generateOrderNumber();

import { Page } from '@playwright/test'

export async function searchOrder(page: Page, orderNumber: string) {
    await page.getByRole('textbox', { name: 'Código do Pedido' }).fill(orderNumber)
    await page.getByRole('button', { name: 'Buscar Pedido' }).click()
}