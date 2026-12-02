import { expect, test } from '@playwright/test';

test.describe('National Park Tracker smoke', () => {
  test('logs a together visit, toggles bucket list, and checks stats', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('National Park Tracker')).toBeVisible();

    // Navigate to Parks tab
    await page.getByTestId('nav-parks').click();
    await expect(page.getByTestId('parks-view')).toBeVisible();
    await expect(page.getByTestId('subtab-directory')).toContainText('112');

    // Search Yosemite and log a together trip
    await page.getByTestId('parks-search-input').fill('Yosemite');
    await page.getByTestId('log-visit-us-yose').click();
    await expect(page.getByTestId('visit-modal')).toBeVisible();
    await page.getByTestId('visit-favorite-spot').fill('Glacier Point');
    await page.getByTestId('rating-5').click();
    await page.getByTestId('visit-save-btn').click();
    await expect(page.getByTestId('visit-modal')).toBeHidden();

    // Toggle bucket list on Banff
    await page.getByTestId('parks-search-input').fill('Banff');
    await page.getByTestId('bucket-toggle-ca-banf').click();
    await expect(page.getByTestId('park-card-ca-banf')).toContainText('Bucket List');

    // Check stats tab
    await page.getByTestId('nav-stats').click();
    await expect(page.getByTestId('stat-us-together')).toContainText('1 / 64');
  });

  test('enforces read-only auth mode on protected instance', async ({ page }) => {
    await page.goto('http://127.0.0.1:3112/');
    await page.getByTestId('nav-parks').click();
    await expect(page.getByTestId('parks-view')).toBeVisible();
    await expect(page.getByTestId('log-visit-us-yose')).toHaveCount(0);

    await page.getByTestId('open-settings-btn').click();
    await page.getByTestId('settings-password-input').fill('e2e-test-password-only');
    await page.getByTestId('settings-login-btn').click();
    await expect(page.getByTestId('logout-btn')).toBeVisible();
  });
});
