import { expect, test } from '@playwright/test';

test.describe('US1: Brand Showcase & BUM Kutija Configurator', () => {
  test('browses showcase, configures box with live RSD price, and blocks invalid custom dimensions', async ({
    page
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /KREATIVNA RADIONICA POKLONA/i })).toBeVisible();
    await expect(page.getByText(/Gender Reveal/i)).toBeVisible();

    await page.getByRole('link', { name: /Sklopi svoju BUM poklon kutiju/i }).click();
    await expect(page).toHaveURL(/\/konfigurator/);

    // Live RSD price should be visible on load
    const priceValue = page.getByTestId('live-total-price');
    await expect(priceValue).toContainText('RSD');

    // Switch to Cosmetics Combo and verify price increases
    await page.getByLabel(/Prirodna kozmetika kombo/i).check();
    await expect(priceValue).toContainText('4.100 RSD');

    // Switch to Custom dimensions and enter out-of-range dimension
    await page.getByLabel(/Custom \(unesi D × Š × V\)/i).check();
    await page.getByLabel(/Dužina \(D\)/i).fill('3');
    await page.getByRole('button', { name: /Nastavi na plaćanje/i }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    // Fix custom dimensions and proceed to checkout
    await page.getByLabel(/Dužina \(D\)/i).fill('14');
    await page.getByLabel(/Širina \(Š\)/i).fill('14');
    await page.getByLabel(/Visina \(V\)/i).fill('12');
    await page.getByRole('button', { name: /Nastavi na plaćanje/i }).click();
    await expect(page).toHaveURL(/\/placanje/);
  });
});
