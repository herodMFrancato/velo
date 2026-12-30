import { expect, test } from '../support/fixtures';
import type { App } from '../support/fixtures';
import type { CheckoutCustomer } from '../support/actions/checkoutActions';

const validCustomer: CheckoutCustomer = {
  name: 'Fernando',
  surname: 'Papito',
  email: 'fernando@example.test',
  document: '52998224725',
  phone: '11999999999',
};

type MockedCheckoutServices = Awaited<
  ReturnType<App['checkout']['mockBackend']>
>;

async function prepareValidCheckout(
  checkout: App['checkout'],
  customer: CheckoutCustomer = validCustomer
): Promise<void> {
  await checkout.fillCustomerData(customer);
  await checkout.selectStore('Paulista');
}

async function prepareMockedCheckout(
  checkout: App['checkout'],
  creditScore = 710,
  customer: CheckoutCustomer = validCustomer
): Promise<MockedCheckoutServices> {
  const mockedServices = await checkout.mockBackend(creditScore);
  await checkout.openCheckout();
  await prepareValidCheckout(checkout, customer);
  return mockedServices;
}

async function submitFinancing(
  checkout: App['checkout'],
  creditScore: number,
  downPayment?: string
): Promise<MockedCheckoutServices> {
  const mockedServices = await prepareMockedCheckout(checkout, creditScore);
  await checkout.selectPaymentMethod('Financiamento');
  if (downPayment !== undefined) {
    await checkout.fillDownPayment(downPayment);
  }
  await checkout.acceptTerms();
  await checkout.submit();
  return mockedServices;
}

test.describe('Checkout', () => {
  test.describe('Validações de campos obrigatórios', () => {
    test.beforeEach(async ({ app }) => {
      await app.checkout.openCheckout();
    });

    test('CT04 - deve validar todos os campos obrigatórios vazios', async ({ app, page }) => {
      const { fields, alerts } = app.checkout.elements;

      await expect(fields.name).toHaveValue('');
      await expect(fields.surname).toHaveValue('');
      await expect(fields.email).toHaveValue('');
      await expect(fields.phone).toHaveValue('');
      await expect(fields.document).toHaveValue('');
      await expect(fields.terms).not.toBeChecked();

      await app.checkout.submit();

      await expect(alerts.name).toHaveText('Nome deve ter pelo menos 2 caracteres');
      await expect(alerts.surname).toHaveText('Sobrenome deve ter pelo menos 2 caracteres');
      await expect(alerts.email).toHaveText('Email inválido');
      await expect(alerts.phone).toHaveText('Telefone inválido');
      await expect(alerts.document).toHaveText('CPF inválido');
      await expect(alerts.store).toHaveText('Selecione uma loja');
      await expect(alerts.terms).toHaveText('Aceite os termos');
      await expect(page).toHaveURL(/\/order$/);
    });

    test('deve validar o mínimo de caracteres para nome e sobrenome', async ({ app }) => {
      await prepareValidCheckout(app.checkout, {
        ...validCustomer,
        name: 'A',
        surname: 'B',
      });
      await app.checkout.acceptTerms();
      await app.checkout.submit();

      await expect(app.checkout.elements.alerts.name).toHaveText(
        'Nome deve ter pelo menos 2 caracteres'
      );
      await expect(app.checkout.elements.alerts.surname).toHaveText(
        'Sobrenome deve ter pelo menos 2 caracteres'
      );
    });

    test('deve exibir erro para e-mail com formato inválido', async ({ app }) => {
      await prepareValidCheckout(app.checkout, {
        ...validCustomer,
        email: 'papito@.com',
      });
      await app.checkout.acceptTerms();
      await app.checkout.submit();

      await expect(app.checkout.elements.alerts.email).toHaveText('Email inválido');
    });

    test('deve exibir erro para CPF com dígitos verificadores inválidos', async ({ app }) => {
      await prepareValidCheckout(app.checkout, {
        ...validCustomer,
        document: '00000014199',
      });
      await app.checkout.acceptTerms();
      await app.checkout.submit();

      await expect(app.checkout.elements.alerts.document).toHaveText('CPF inválido');
    });

    test('deve exigir o aceite dos termos com dados válidos', async ({ app }) => {
      await prepareValidCheckout(app.checkout);

      await expect(app.checkout.elements.fields.terms).not.toBeChecked();
      await app.checkout.submit();

      await expect(app.checkout.elements.alerts.terms).toHaveText('Aceite os termos');
    });
  });

  test.describe('Pagamento e Confirmação', () => {
    test('deve criar um pedido aprovado para pagamento à vista', async ({ app }) => {
      const mockedServices = await prepareMockedCheckout(app.checkout);

      await app.checkout.selectPaymentMethod('À Vista');
      await app.checkout.acceptTerms();
      await app.checkout.submit();

      await app.checkout.expectResult('Pedido Aprovado!');
      expect(mockedServices.creditRequests).toHaveLength(0);
      expect(mockedServices.submittedOrders).toHaveLength(1);
      expect(mockedServices.submittedOrders[0].payment_method).toBe('avista');
      expect(mockedServices.submittedOrders[0].status).toBe('APROVADO');
    });

    test('deve aprovar financiamento com score acima de 700', async ({ app }) => {
      const mockedServices = await submitFinancing(app.checkout, 710);

      await app.checkout.expectResult('Pedido Aprovado!');
      expect(mockedServices.creditRequests).toHaveLength(1);
      expect(mockedServices.submittedOrders[0].status).toBe('APROVADO');
    });

    test('deve calcular 12 parcelas com juros compostos de 2 por cento ao mês', async ({ app }) => {
      const mockedServices = await prepareMockedCheckout(app.checkout, 710);

      await app.checkout.selectPaymentMethod('Financiamento');
      await expect(app.checkout.elements.financingPayment).toContainText(
        '12x de R$ 3.782,38'
      );
      await expect(app.checkout.elements.summaryTotal).toHaveText(
        'R$ 45.388,56'
      );

      await app.checkout.acceptTerms();
      await app.checkout.submit();
      await app.checkout.expectResult('Pedido Aprovado!');
      expect(mockedServices.submittedOrders[0].total_price).toBe(45388.56);
    });

    test('deve encaminhar para análise score entre 501 e 700', async ({ app }) => {
      const mockedServices = await submitFinancing(app.checkout, 600);

      await app.checkout.expectResult('Pedido em Análise!');
      expect(mockedServices.creditRequests).toHaveLength(1);
      expect(mockedServices.submittedOrders[0].status).toBe('EM_ANALISE');
    });

    test('deve encaminhar score exatamente 501 para análise', async ({ app }) => {
      const mockedServices = await submitFinancing(app.checkout, 501);

      await app.checkout.expectResult('Pedido em Análise!');
      expect(mockedServices.submittedOrders[0].status).toBe('EM_ANALISE');
    });

    test('deve encaminhar score exatamente 700 para análise sem entrada', async ({ app }) => {
      const mockedServices = await submitFinancing(app.checkout, 700);

      await app.checkout.expectResult('Pedido em Análise!');
      expect(mockedServices.submittedOrders[0].status).toBe('EM_ANALISE');
    });

    test('deve reprovar score até 500 sem entrada', async ({ app }) => {
      const mockedServices = await submitFinancing(app.checkout, 500);

      await app.checkout.expectResult('Pedido Reprovado!');
      expect(mockedServices.submittedOrders[0].status).toBe('REPROVADO');
    });

    test('deve reprovar score até 500 com entrada menor que 50 por cento', async ({ app }) => {
      const mockedServices = await submitFinancing(app.checkout, 500, '10000');

      await app.checkout.expectResult('Pedido Reprovado!');
      expect(mockedServices.submittedOrders[0].status).toBe('REPROVADO');
    });

    test('deve aprovar score baixo com entrada igual a 50 por cento', async ({ app }) => {
      const mockedServices = await submitFinancing(app.checkout, 450, '20000');

      await app.checkout.expectResult('Pedido Aprovado!');
      expect(mockedServices.submittedOrders[0].status).toBe('APROVADO');
    });

    test('deve aprovar score 700 com entrada igual a 50 por cento', async ({ app }) => {
      const mockedServices = await submitFinancing(app.checkout, 700, '20000');

      await app.checkout.expectResult('Pedido Aprovado!');
      expect(mockedServices.submittedOrders[0].status).toBe('APROVADO');
    });

    test('deve aprovar score baixo com entrada maior que 50 por cento', async ({ app }) => {
      const mockedServices = await submitFinancing(app.checkout, 300, '30000');

      await app.checkout.expectResult('Pedido Aprovado!');
      expect(mockedServices.submittedOrders[0].status).toBe('APROVADO');
    });
  });
});
