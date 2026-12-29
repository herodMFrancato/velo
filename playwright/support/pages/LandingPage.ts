import { Page, expect } from '@playwright/test';
import { Navbar } from '../components/NavBar';

export class LandingPage {
  private navbar: Navbar;

  constructor(private page: Page) {
    this.navbar = new Navbar(page);
  }

  async navigate() {
    await this.page.goto('http://localhost:5173/');
  }

  async validateLandingPage() {
    await expect(
      this.page.getByTestId('hero-section').getByRole('heading')
    ).toContainText('Velô Sprint');
  }

  async navigateToOrderLookup() {
    await this.navbar.orderLookupLink();

    await expect(
      this.page.getByRole('heading', {
        name: 'Consultar Pedido',
      })
    ).toBeVisible();
  }
}