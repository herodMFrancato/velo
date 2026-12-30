import { randomUUID } from 'node:crypto';
import { Page, expect } from '@playwright/test';

export type CheckoutCustomer = {
  name: string;
  surname: string;
  email: string;
  document: string;
  phone: string;
};

export type CheckoutPayment = 'À Vista' | 'Financiamento';

type SubmittedOrder = {
  order_number: string;
  status: string;
  payment_method: string;
  total_price: number;
  customer_email: string;
  customer_cpf: string;
};

type CreditRequest = {
  cpf: string;
};

type OrderInsert = {
  order_number: string;
  color: string;
  wheel_type: string;
  optionals: string[];
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_cpf: string;
  payment_method: string;
  total_price: number;
  status: string;
};

const fieldInput = (field: string) =>
  `//label[@for="${field}"]/following-sibling::input`;
const fieldAlert = (field: string) =>
  `//label[@for="${field}"]/following-sibling::p`;

const stores: Record<string, string> = {
  Paulista: 'Velô Paulista - Av. Paulista, 1000',
  'Faria Lima': 'Velô Faria Lima - Av. Faria Lima, 2500',
  Morumbi: 'Velô Morumbi - Av. Morumbi, 1500',
  Ibirapuera: 'Velô Ibirapuera - Av. Ibirapuera, 3000',
};

const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS,PATCH,DELETE',
};

export function createCheckoutActions(page: Page) {
  const fields = {
    name: page.locator(fieldInput('name')),
    surname: page.locator(fieldInput('surname')),
    email: page.locator(fieldInput('email')),
    phone: page.locator(fieldInput('phone')),
    document: page.locator(fieldInput('cpf')),
    store: page.locator(
      '//label[@for="store"]/following-sibling::button[@role="combobox"]'
    ),
    terms: page.locator('//button[@id="terms" and @role="checkbox"]'),
    submit: page.locator(
      '//button[@type="submit" and @data-testid="checkout-submit"]'
    ),
    downPayment: page.locator('//input[@id="entry-value"]'),
  };

  const alerts = {
    name: page.locator(fieldAlert('name')),
    surname: page.locator(fieldAlert('surname')),
    email: page.locator(fieldAlert('email')),
    phone: page.locator(fieldAlert('phone')),
    document: page.locator(fieldAlert('cpf')),
    store: page.locator(fieldAlert('store')),
    terms: page.locator('//label[@for="terms"]/following-sibling::p'),
  };

  return {
    elements: {
      fields,
      alerts,
      financingPayment: page.getByTestId('payment-financiamento'),
      summaryTotal: page.getByTestId('summary-total-price'),
    },

    async openCheckout() {
      await page.goto('/configure');
      await expect(
        page.getByRole('heading', { name: 'Velô Sprint', level: 1 })
      ).toBeVisible();
      await page.getByRole('button', { name: 'Monte o Seu' }).click();
      await expect(page).toHaveURL(/\/order$/);
      await expect(
        page.getByRole('heading', { name: 'Finalizar Pedido' })
      ).toBeVisible();
    },

    async fillCustomerData(customer: CheckoutCustomer) {
      await fields.name.fill(customer.name);
      await fields.surname.fill(customer.surname);
      await fields.email.fill(customer.email);
      await fields.phone.fill(customer.phone.replace(/\D/g, ''));
      await fields.document.fill(customer.document.replace(/\D/g, ''));
    },

    async selectStore(storeName: string) {
      await fields.store.click();
      const storeLabel = stores[storeName] ?? storeName;
      await page
        .locator(
          `//div[@role="option" and starts-with(normalize-space(.), "${storeLabel}")]`
        )
        .click();
    },

    async acceptTerms() {
      await fields.terms.check();
    },

    async selectPaymentMethod(paymentMethod: CheckoutPayment) {
      const paymentTestId =
        paymentMethod === 'À Vista' ? 'payment-avista' : 'payment-financiamento';
      await page.locator(`//button[@data-testid="${paymentTestId}"]`).click();
    },

    async fillDownPayment(value: string) {
      await fields.downPayment.fill(value);
    },

    async submit() {
      await fields.submit.click();
    },

    async expectResult(message: string) {
      await expect(page.getByTestId('success-status')).toHaveText(message);
    },

    async mockBackend(creditScore = 710) {
      const submittedOrders: SubmittedOrder[] = [];
      const creditRequests: CreditRequest[] = [];

      await page.route('**/functions/v1/credit-analysis**', async (route) => {
        if (route.request().method() === 'OPTIONS') {
          await route.fulfill({ status: 204, headers: corsHeaders });
          return;
        }

        const request = route.request().postDataJSON() as CreditRequest;
        creditRequests.push(request);
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: corsHeaders,
          body: JSON.stringify({ status: 'Done', score: creditScore }),
        });
      });

      await page.route('**/rest/v1/orders**', async (route) => {
        if (route.request().method() === 'OPTIONS') {
          await route.fulfill({ status: 204, headers: corsHeaders });
          return;
        }
        if (route.request().method() !== 'POST') {
          await route.continue();
          return;
        }

        const order = route.request().postDataJSON() as OrderInsert;
        submittedOrders.push({
          order_number: order.order_number,
          status: order.status,
          payment_method: order.payment_method,
          total_price: order.total_price,
          customer_email: order.customer_email,
          customer_cpf: order.customer_cpf,
        });

        await route.fulfill({
          status: 201,
          contentType: 'application/vnd.pgrst.object+json',
          headers: {
            ...corsHeaders,
            'content-range': '0-0/*',
          },
          body: JSON.stringify({
            id: randomUUID(),
            ...order,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }),
        });
      });

      return {
        submittedOrders,
        creditRequests,
      };
    },
  };
}