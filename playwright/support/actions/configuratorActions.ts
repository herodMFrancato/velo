import { Page, expect } from '@playwright/test';

export function createConfiguratorActions(page: Page) {
  const precisionPark = page.getByRole('checkbox', {
    name: /Precision Park/,
  });
  const fluxCapacitor = page.getByRole('checkbox', {
    name: /Flux Capacitor/,
  });

  return {
    elements: {
      precisionPark,
      fluxCapacitor,
      totalPrice: page.getByTestId('total-price'),
      checkoutTotalPrice: page.getByTestId('summary-total-price'),
      precisionParkSummary: page.getByText('Precision Park', { exact: true }),
      fluxCapacitorSummary: page.getByText('Flux Capacitor', { exact: true }),
    },
    async open() {
      await page.goto('/configure');
      await expect(
        page.getByRole('heading', { name: 'Velô Sprint', level: 1 })
      ).toBeVisible();
    },
    async selectPrecisionPark() {
      await precisionPark.check();
    },
    async removePrecisionPark() {
      await precisionPark.uncheck();
    },
    async selectFluxCapacitor() {
      await fluxCapacitor.check();
    },
    async removeFluxCapacitor() {
      await fluxCapacitor.uncheck();
    },
    async proceedToCheckout() {
      await page.getByRole('button', { name: 'Monte o Seu' }).click();
      await expect(page).toHaveURL(/\/order$/);
      await expect(
        page.getByRole('heading', { name: 'Finalizar Pedido' })
      ).toBeVisible();
    },
  };
}