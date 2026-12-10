import { expect, test } from '@playwright/test';

test.describe('US1: Brand Showcase & BUM Kutija Configurator', () => {
  test('browses showcase, configures box with live RSD price (12/16), and routes custom dimensions to quote request', async ({
    page
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /KREATIVNA RADIONICA POKLONA/i })).toBeVisible();
    await expect(page.getByText(/Gender Reveal/i)).toBeVisible();

    await page.getByRole('link', { name: /Sklopi svoju BUM poklon kutiju/i }).click();
    await expect(page).toHaveURL(/\/konfigurator/);

    // Live RSD price should be visible on load (Standard 12/16 Kinder = 2.750 RSD)
    const priceValue = page.getByTestId('live-total-price');
    await expect(priceValue).toContainText('2.750 RSD');

    // Switch to Cosmetics Combo and verify price increases (2000 + 315 + 1900 = 4.200 RSD)
    await page.getByLabel(/Prirodna kozmetika kombo/i).check();
    await expect(priceValue).toContainText('4.200 RSD');

    // Switch to Custom dimensions and enter out-of-range dimension -> blocked
    await page.getByLabel(/Custom \(unesi D × Š × V\)/i).check();
    await expect(priceValue).toContainText(/CENA NA UPIT/i);
    await page.getByLabel(/Dužina \(D\)/i).fill('3');
    await page.getByRole('button', { name: /Pošalji zahtev za ponudu/i }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    // Fix custom dimensions and proceed to custom quote request
    await page.getByLabel(/Dužina \(D\)/i).fill('14');
    await page.getByLabel(/Širina \(Š\)/i).fill('14');
    await page.getByLabel(/Visina \(V\)/i).fill('12');
    await page.getByRole('button', { name: /Pošalji zahtev za ponudu/i }).click();
    await expect(page).toHaveURL(/\/ponuda\/zahtev/);
  });
});
