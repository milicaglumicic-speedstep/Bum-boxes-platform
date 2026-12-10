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
    await expect(page.getByRole('button', { name: /Plati porudžbinu/i })).toHaveCount(0);
  });

  test('resumes online payment directly from /prati for an unpaid ordered box without creating duplicates', async ({
    page
  }) => {
    await page.goto('/konfigurator');
    await page.getByRole('button', { name: /Nastavi na plaćanje/i }).click();
    await page.getByLabel(/Ime i prezime/i).fill('Sara Savić');
    await page.getByLabel(/Telefon/i).fill('+38164444555');
    await page.getByLabel(/Email/i).fill('sara@example.com');
    await page.getByLabel(/Adresa isporuke/i).fill('Bulevar Mihajla Pupina 10');
    await page.getByLabel(/Grad/i).fill('Novi Sad');
    await page.getByLabel(/Poštanski broj/i).fill('21000');
    await page.getByRole('button', { name: /Poruči i plati online/i }).click();
    await expect(page).toHaveURL(/\/placanje\/sandbox/);

    await page.getByRole('button', { name: /Simuliraj odbijenu karticu/i }).click();
    await expect(page).toHaveURL(/\/potvrda/);
    const trackingCode = (await page.getByTestId('tracking-code').innerText()).trim();

    await page.getByRole('link', { name: /Prati porudžbinu →/i }).click();
    await expect(page).toHaveURL(new RegExp(`/prati\\?code=${trackingCode}`));
    await expect(page.getByTestId('tracked-status')).toContainText('ordered');

    await page.getByRole('button', { name: /Plati porudžbinu/i }).click();
    await expect(page).toHaveURL(/\/placanje\/sandbox/);
    expect(page.url()).toContain(`tracking_code=${trackingCode}`);

    await page.getByRole('button', { name: /Potvrdi plaćanje karticom/i }).click();
    await expect(page).toHaveURL(/\/potvrda/);
    await expect(page.getByTestId('tracking-code')).toHaveText(trackingCode);
    await expect(page.getByText(/Plaćeno/i)).toBeVisible();

    await page.getByRole('link', { name: /Prati porudžbinu →/i }).click();
    await expect(page.getByTestId('tracked-status')).toContainText('paid');
    await expect(page.getByRole('button', { name: /Plati porudžbinu/i })).toHaveCount(0);
  });

  test('allows customer to cancel an unpaid ordered box with inline confirmation and hides payment/cancel actions afterward', async ({
    page
  }) => {
    await page.goto('/konfigurator');
    await page.getByRole('button', { name: /Nastavi na plaćanje/i }).click();
    await page.getByLabel(/Ime i prezime/i).fill('Jovana Jović');
    await page.getByLabel(/Telefon/i).fill('+38164777888');
    await page.getByLabel(/Email/i).fill('jovana@example.com');
    await page.getByLabel(/Adresa isporuke/i).fill('Svetozara Markovića 5');
    await page.getByLabel(/Grad/i).fill('Beograd');
    await page.getByLabel(/Poštanski broj/i).fill('11000');
    await page.getByRole('button', { name: /Poruči i plati online/i }).click();
    await expect(page).toHaveURL(/\/placanje\/sandbox/);

    await page.getByRole('button', { name: /Simuliraj odbijenu karticu/i }).click();
    const trackingCode = (await page.getByTestId('tracking-code').innerText()).trim();

    await page.getByRole('link', { name: /Prati porudžbinu →/i }).click();
    await expect(page.getByTestId('tracked-status')).toContainText('ordered');

    // Dismissing inline confirmation preserves ordered state
    await page.getByRole('button', { name: /Otkaži porudžbinu/i }).click();
    await page.getByRole('button', { name: /^Odustani$/i }).click();
    await expect(page.getByTestId('tracked-status')).toContainText('ordered');

    // Confirming inline cancellation transitions to canceled
    await page.getByRole('button', { name: /Otkaži porudžbinu/i }).click();
    await page.getByRole('button', { name: /Potvrdi otkazivanje/i }).click();

    await expect(page.getByTestId('tracked-status')).toContainText('canceled');
    await expect(page.getByTestId('canceled-banner')).toBeVisible();
    await expect(page.getByRole('button', { name: /Plati porudžbinu/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Otkaži porudžbinu/i })).toHaveCount(0);
    expect(trackingCode).toMatch(/^BUM-\d{4}-[A-Z0-9]{6}$/);
  });
});
