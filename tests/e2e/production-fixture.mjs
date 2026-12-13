import { expect, test as playwright } from '@playwright/test';

export { expect };
export const test = playwright.extend({
  localRequests: [async ({ context, page, baseURL }, use) => {
    const unexpected = new Set();
    const local = new URL(baseURL);
    const permitted = (address) => {
      const url = new URL(address);
      return url.origin === local.origin && url.pathname.startsWith(local.pathname);
    };
    context.on('request', (request) => {
      if (!permitted(request.url())) unexpected.add(request.url());
    });
    page.on('pageerror', (error) => unexpected.add(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') unexpected.add(message.text());
    });
    await context.route('**/*', async (route) => {
      if (permitted(route.request().url())) await route.continue();
      else {
        unexpected.add(route.request().url());
        await route.abort();
      }
    });
    await use();
    expect([...unexpected]).toEqual([]);
  }, { auto: true }],
});
