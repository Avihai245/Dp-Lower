import { expect, test } from './support/admin-fixtures';
import { signInWithCode } from './support/funnel';

/**
 * Signing in as staff through the real sign-in page. The other CRM specs sign in with session cookies so they do not
 * depend on that page; this one checks the whole way in: the form, the redirect to `next`, the CRM itself.
 */
test('staff sign in through the sign-in page and land on the CRM', async ({ browser, world }) => {
  const context = await browser.newContext({ baseURL: world.baseURL });
  const page = await context.newPage();
  await signInWithCode(page, world.admin.email, '/sign-in?next=%2Fadmin');
  await expect(page).toHaveURL(/\/admin$/, { timeout: 30_000 });
  await expect(page.locator('[data-stats]')).toBeVisible();
  await context.close();
});
