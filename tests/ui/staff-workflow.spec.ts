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

  test('allows workshop staff to cancel an unpaid ordered box with inline confirmation and filter canceled orders', async ({
    page
  }) => {
    // 1. Place an order without completing card payment
    await page.goto('/konfigurator');
    await page.getByRole('button', { name: /Nastavi na plaćanje/i }).click();
    await page.getByLabel(/Ime i prezime/i).fill('Luka Lukić');
    await page.getByLabel(/Telefon/i).fill('+38164222333');
    await page.getByLabel(/Email/i).fill('luka@example.com');
    await page.getByLabel(/Adresa isporuke/i).fill('Zmaj Jovina 14');
    await page.getByLabel(/Grad/i).fill('Novi Sad');
    await page.getByLabel(/Poštanski broj/i).fill('21000');
    await page.getByRole('button', { name: /Poruči i plati online/i }).click();
    await expect(page).toHaveURL(/\/placanje\/sandbox/);

    const trackingCode = new URL(page.url()).searchParams.get('tracking_code') ?? '';
    expect(trackingCode).toMatch(/^BUM-\d{4}-[A-Z0-9]{6}$/);

    // 2. Sign in as workshop staff
    await page.goto('/radionica/prijava');
    await page.getByLabel(/Email/i).fill('radionica@bumkutije.rs');
    await page.getByLabel(/Lozinka/i).fill('ChangeMe123!');
    await page.getByRole('button', { name: /Prijavi se/i }).click();
    await expect(page).toHaveURL(/\/radionica\/porudzbine/);

    const orderRow = page.locator('tr', { hasText: trackingCode });
    await expect(orderRow).toBeVisible();
    await expect(orderRow).toContainText('ordered');

    // 3. Dismiss inline cancellation -> remains ordered
    await orderRow.getByRole('button', { name: /Otkaži porudžbinu/i }).click();
    await orderRow.getByRole('button', { name: /^Odustani$/i }).click();
    await expect(orderRow).toContainText('ordered');

    // 4. Confirm inline cancellation -> transitions to canceled
    await orderRow.getByRole('button', { name: /Otkaži porudžbinu/i }).click();
    await orderRow.getByRole('button', { name: /Potvrdi otkazivanje/i }).click();
    await expect(orderRow).toContainText('canceled');
    await expect(orderRow).toContainText('Otkazano');

    // 5. Filter by canceled status
    await page.getByLabel('Filter statusa').selectOption('canceled');
    await expect(page.locator('tr', { hasText: trackingCode })).toBeVisible();
  });

  test('toggles staff login password visibility accessibly and allows sign-in', async ({
    page
  }) => {
    await page.goto('/radionica/prijava');

    const passwordInput = page.locator('#staff-password');
    const toggleBtn = page.getByRole('button', { name: /Prikaži šifru|Sakrij šifru/i });

    await expect(passwordInput).toHaveAttribute('type', 'password');
    await expect(toggleBtn).toHaveText('Prikaži šifru');
    await expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');

    await page.getByLabel(/Email/i).fill('radionica@bumkutije.rs');
    await passwordInput.fill('ChangeMe123!');

    await toggleBtn.click();
    await expect(passwordInput).toHaveAttribute('type', 'text');
    await expect(toggleBtn).toHaveText('Sakrij šifru');
    await expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');

    await toggleBtn.click();
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await expect(toggleBtn).toHaveText('Prikaži šifru');
    await expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');

    await page.getByRole('button', { name: /Prijavi se/i }).click();
    await expect(page).toHaveURL(/\/radionica\/porudzbine/);
  });
});
