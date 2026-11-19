import { test, expect } from '@playwright/test';

test('login renders the Springs-ID form', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Springs Connect' })).toBeVisible();
  await expect(page.getByLabel('Springs ID')).toBeVisible();
  await expect(page.getByLabel('Password')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeDisabled();
});
