import { expect, test } from '@playwright/test';

test.describe('US2: Checkout & Online Sandbox Payment', () => {
  test('completes checkout, approves sandbox payment, and displays tracking code', async ({
    page
  }) => {
    await page.goto('/konfigurator');
    await page.getByRole('button', { name: /Nastavi na plaćanje/i }).click();
    await expect(page).toHaveURL(/\/placanje/);

    // Invalid submission blocked
    await page.getByRole('button', { name: /Poruči i plati online/i }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    // Fill valid customer & delivery details
    await page.getByLabel(/Ime i prezime/i).fill('Milica Jovanović');
    await page.getByLabel(/Telefon/i).fill('+381641234567');
    await page.getByLabel(/Email/i).fill('milica@example.com');
    await page.getByLabel(/Adresa isporuke/i).fill('Bulevar oslobođenja 45');
    await page.getByLabel(/Grad/i).fill('Novi Sad');
    await page.getByLabel(/Poštanski broj/i).fill('21000');

    await page.getByRole('button', { name: /Poruči i plati online/i }).click();
    await expect(page).toHaveURL(/\/placanje\/sandbox/);

    await page.getByRole('button', { name: /Potvrdi plaćanje karticom/i }).click();
    await expect(page).toHaveURL(/\/potvrda/);
    await expect(page.getByTestId('tracking-code')).toContainText('BUM-');
    await expect(page.getByText(/Plaćeno/i)).toBeVisible();
  });

  test('handles declined payment without finalizing order as paid and allows retry', async ({
    page
  }) => {
    await page.goto('/konfigurator');
    await page.getByRole('button', { name: /Nastavi na plaćanje/i }).click();

    await page.getByLabel(/Ime i prezime/i).fill('Marko Marković');
    await page.getByLabel(/Telefon/i).fill('+381649998877');
    await page.getByLabel(/Email/i).fill('marko@example.com');
    await page.getByLabel(/Adresa isporuke/i).fill('Cara Dušana 12');
    await page.getByLabel(/Grad/i).fill('Beograd');
    await page.getByLabel(/Poštanski broj/i).fill('11000');

    await page.getByRole('button', { name: /Poruči i plati online/i }).click();
    await expect(page).toHaveURL(/\/placanje\/sandbox/);

    await page.getByRole('button', { name: /Simuliraj odbijenu karticu/i }).click();
    await expect(page).toHaveURL(/\/potvrda/);
    await expect(page.getByText(/Plaćanje nije uspelo/i)).toBeVisible();

    const originalCode = (await page.getByTestId('tracking-code').innerText()).trim();
    expect(originalCode).toMatch(/^BUM-\d{4}-[A-Z0-9]{6}$/);

    // Clicking "Pokušaj ponovo" resumes payment for the SAME existing order
    await page.getByRole('button', { name: /Pokušaj ponovo/i }).click();
    await expect(page).toHaveURL(/\/placanje\/sandbox/);
    expect(page.url()).toContain(`tracking_code=${originalCode}`);

    await page.getByRole('button', { name: /Potvrdi plaćanje karticom/i }).click();
    await expect(page).toHaveURL(/\/potvrda/);
    await expect(page.getByText(/Plaćeno/i)).toBeVisible();
    await expect(page.getByTestId('tracking-code')).toHaveText(originalCode);
  });
});
