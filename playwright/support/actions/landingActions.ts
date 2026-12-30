import { Page, expect } from '@playwright/test';

export function createLandingActions(page: Page) {
  return {
    async open() {
      await page.goto('/');
      await expect(
        page.getByRole('heading', { name: 'Velô Sprint', level: 1 })
      ).toBeVisible();
    },
    async navigateToConfigurator() {
      await page.getByRole('link', { name: 'Configure Agora' }).click();
      await expect(page).toHaveURL(/\/configure$/);
      await expect(
        page.getByRole('heading', { name: 'Velô Sprint', level: 1 })
      ).toBeVisible();
    },
    async returnToLanding() {
      await page.goBack();
      await expect(page).toHaveURL(/\/$/);
      await expect(
        page.getByRole('heading', { name: 'Velô Sprint', level: 1 })
      ).toBeVisible();
    },
    async openMobileMenu() {
      await page.getByTestId('header-menu-toggle').click();
    },
    async navigateToOrderLookup() {
      const lookupLink = page.getByRole('link', {
        name: 'Consultar Pedido',
      });
      await expect(lookupLink).toBeVisible();
      await lookupLink.click();
      await expect(page).toHaveURL(/\/lookup$/);
      await expect(
        page.getByRole('heading', { name: 'Consultar Pedido' })
      ).toBeVisible();
      await expect(
        page.getByRole('textbox', { name: 'Número do Pedido' })
      ).toBeVisible();
    },
  };
}