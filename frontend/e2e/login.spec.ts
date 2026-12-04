import { test, expect } from '@playwright/test';

test('login renders the email and password form', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByLabel('Email address')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Password' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeDisabled();
});
