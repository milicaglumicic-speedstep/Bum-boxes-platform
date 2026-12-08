import { expect, test } from '@playwright/test';

test.describe('US4: Staff Authentication & Sequential Workshop Order Management', () => {
  test('blocks unauthenticated access, allows staff login, advances paid -> created -> shipped, and updates customer tracking', async ({
    page
  }) => {
    // 1. Place & pay for an order as customer
    await page.goto('/konfigurator');
    await page.getByRole('button', { name: /Nastavi na plaćanje/i }).click();
    await page.getByLabel(/Ime i prezime/i).fill('Nikola Tesla');
    await page.getByLabel(/Telefon/i).fill('+38164555666');
    await page.getByLabel(/Email/i).fill('nikola@example.com');
    await page.getByLabel(/Adresa isporuke/i).fill('Krunska 51');
    await page.getByLabel(/Grad/i).fill('Beograd');
    await page.getByLabel(/Poštanski broj/i).fill('11000');
    await page.getByRole('button', { name: /Poruči i plati online/i }).click();
    await page.getByRole('button', { name: /Potvrdi plaćanje karticom/i }).click();

    const code = (await page.getByTestId('tracking-code').innerText()).trim();

    // 2. Unauthenticated visit to /radionica/porudzbine redirects to login
    await page.goto('/radionica/porudzbine');
    await expect(page).toHaveURL(/\/radionica\/prijava/);

    // 3. Sign in with seeded workshop staff credentials
    await page.getByLabel(/Email/i).fill('radionica@bumkutije.rs');
    await page.getByLabel(/Lozinka/i).fill('ChangeMe123!');
    await page.getByRole('button', { name: /Prijavi se/i }).click();
    await expect(page).toHaveURL(/\/radionica\/porudzbine/);

    const orderRow = page.locator('tr', { hasText: code });
    await expect(orderRow).toBeVisible();
    await expect(orderRow).toContainText('paid');

    // 4. Advance paid -> created -> shipped
    await orderRow.getByRole('button', { name: /Označi kao izrađeno/i }).click();
    await expect(orderRow).toContainText('created');

    await orderRow.getByRole('button', { name: /Označi kao poslato/i }).click();
    await expect(orderRow).toContainText('shipped');

    // 5. Sign out
    await page.getByRole('button', { name: /Odjavi se/i }).click();
    await expect(page).toHaveURL(/\/radionica\/prijava/);

    // 6. Verify customer tracking shows shipped
    await page.goto(`/prati?code=${encodeURIComponent(code)}`);
    await expect(page.getByTestId('tracked-status')).toContainText('shipped');
  });
});
