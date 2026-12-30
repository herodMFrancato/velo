import { expect, test } from '../support/fixtures';

test('CT02 - navegar da landing para configurador e consulta no mobile', async ({ app, page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await app.landing.open();

  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole('heading', { name: 'Velô Sprint', level: 1 })
  ).toBeVisible();

  await app.landing.navigateToConfigurator();

  await expect(page).toHaveURL(/\/configure$/);
  await expect(
    page.getByRole('heading', { name: 'Velô Sprint', level: 1 })
  ).toBeVisible();

  await app.landing.returnToLanding();

  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole('heading', { name: 'Velô Sprint', level: 1 })
  ).toBeVisible();

  await app.landing.openMobileMenu();

  await app.landing.navigateToOrderLookup();

  await expect(page).toHaveURL(/\/lookup$/);
  await expect(
    page.getByRole('heading', { name: 'Consultar Pedido' })
  ).toBeVisible();
  await expect(
    page.getByRole('textbox', { name: 'Número do Pedido' })
  ).toBeVisible();
});

test('CT30 - desmarcar opcionais mantém o preço base no checkout', async ({ app, page }) => {
  await app.configurator.open();

  const {
    precisionPark,
    fluxCapacitor,
    totalPrice,
    checkoutTotalPrice,
    precisionParkSummary,
    fluxCapacitorSummary,
  } = app.configurator.elements;

  await expect(totalPrice).toHaveText('R$ 40.000,00');
  await expect(precisionPark).not.toBeChecked();
  await expect(fluxCapacitor).not.toBeChecked();

  await app.configurator.selectPrecisionPark();
  await expect(precisionPark).toBeChecked();
  await expect(totalPrice).toHaveText('R$ 45.500,00');

  await app.configurator.selectFluxCapacitor();
  await expect(fluxCapacitor).toBeChecked();
  await expect(totalPrice).toHaveText('R$ 50.500,00');

  await app.configurator.removePrecisionPark();
  await expect(precisionPark).not.toBeChecked();
  await expect(totalPrice).toHaveText('R$ 45.000,00');

  await app.configurator.removeFluxCapacitor();
  await expect(fluxCapacitor).not.toBeChecked();
  await expect(totalPrice).toHaveText('R$ 40.000,00');

  await app.configurator.proceedToCheckout();

  await expect(page).toHaveURL(/\/order$/);
  await expect(checkoutTotalPrice).toHaveText('R$ 40.000,00');
  await expect(precisionParkSummary).toHaveCount(0);
  await expect(fluxCapacitorSummary).toHaveCount(0);
});