import { expect, test } from '@playwright/test';
import { healthResponseSchema } from '@product-base/shared';

test('the landing page shows its title and call to action', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Get started' })).toBeVisible();
});

test('the API health check answers with the shared schema', async ({ request }) => {
  const response = await request.get('http://localhost:8787/health');
  expect(response.status()).toBe(200);
  expect(healthResponseSchema.safeParse(await response.json()).success).toBe(true);
});
