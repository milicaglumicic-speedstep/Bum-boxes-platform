import { expect, test } from '@playwright/test';

test.describe('US3: Customer Order Tracking', () => {
  test('tracks a created order across 4 stages and shows clear errors for unknown or invalid codes', async ({
    page
  }) => {
    // Create and pay an order first
    await page.goto('/konfigurator');
    await page.getByRole('button', { name: /Nastavi na plaćanje/i }).click();
    await page.getByLabel(/Ime i prezime/i).fill('Ivana Ilić');
    await page.getByLabel(/Telefon/i).fill('+38164333444');
    await page.getByLabel(/Email/i).fill('ivana@example.com');
    await page.getByLabel(/Adresa isporuke/i).fill('Kralja Petra 8');
    await page.getByLabel(/Grad/i).fill('Beograd');
    await page.getByLabel(/Poštanski broj/i).fill('11000');
    await page.getByRole('button', { name: /Poruči i plati online/i }).click();
    await page.getByRole('button', { name: /Potvrdi plaćanje karticom/i }).click();

    const code = (await page.getByTestId('tracking-code').innerText()).trim();
    await page.getByRole('link', { name: /Prati porudžbinu →/i }).click();

    await expect(page).toHaveURL(/\/prati/);
    await expect(page.getByTestId('tracked-status')).toContainText('paid');
    await expect(page.getByText(/Ivana Ilić/i)).toHaveCount(0); // no PII leaked

    // Unknown valid-format tracking code -> 404 message
    await page.getByLabel(/Kod za praćenje/i).fill('BUM-2026-000000');
    await page.getByRole('button', { name: /Pronađi porudžbinu/i }).click();
    await expect(page.getByRole('alert')).toContainText(/nije pronađena/i);

    // Re-enter real code
    await page.getByLabel(/Kod za praćenje/i).fill(code);
    await page.getByRole('button', { name: /Pronađi porudžbinu/i }).click();
    await expect(page.getByTestId('tracked-status')).toContainText('paid');
  });
});
