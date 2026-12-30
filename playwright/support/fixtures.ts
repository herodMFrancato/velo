import { test as base } from '@playwright/test';
import { createConfiguratorActions } from './actions/configuratorActions';
import { createCheckoutActions } from './actions/checkoutActions';
import { createLandingActions } from './actions/landingActions';
import { createOrderLookupActions } from './actions/orderLookupActions';

export type App = {
  checkout: ReturnType<typeof createCheckoutActions>;
  landing: ReturnType<typeof createLandingActions>;
  configurator: ReturnType<typeof createConfiguratorActions>;
  orderLookup: ReturnType<typeof createOrderLookupActions>;
};

export const test = base.extend<{ app: App }>({
  app: async ({ page }, use) => {
    const app: App = {
      checkout: createCheckoutActions(page),
      landing: createLandingActions(page),
      configurator: createConfiguratorActions(page),
      orderLookup: createOrderLookupActions(page),
    };
    // Playwright's fixture callback is not a React component or hook.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    await use(app);
  },
});

export { expect } from '@playwright/test';
