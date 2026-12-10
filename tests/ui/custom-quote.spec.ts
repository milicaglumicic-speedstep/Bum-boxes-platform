import { expect, test } from '@playwright/test';

test.describe('Feature 003: Custom Box Quote Request -> Workshop Approval -> 1-Click Pay', () => {
  test('customer submits custom quote, staff approves price in workshop, and customer pays via quote link', async ({
    page
  }) => {
    // 1. Configure custom 18x18x14 box
    await page.goto('/konfigurator');
    await page.getByLabel(/Custom \(unesi D × Š × V\)/i).check();
    await expect(page.getByTestId('live-total-price')).toContainText(/CENA NA UPIT/i);
    await page.getByLabel(/Dužina \(D\)/i).fill('18');
    await page.getByLabel(/Širina \(Š\)/i).fill('18');
    await page.getByLabel(/Visina \(V\)/i).fill('14');
    await page.getByRole('button', { name: /Pošalji zahtev za ponudu/i }).click();
    await expect(page).toHaveURL(/\/ponuda\/zahtev/);

    // 2. Submit quote request
    await page.getByLabel(/Ime i prezime/i).fill('Luka Custom');
    await page.getByLabel(/Telefon/i).fill('+38164123999');
    await page.getByLabel(/Email/i).fill('luka@example.com');
    await page.getByLabel(/Adresa isporuke/i).fill('Cara Lazara 5');
    await page.getByLabel(/Grad/i).fill('Beograd');
    await page.getByLabel(/Poštanski broj/i).fill('11000');
    await page.getByRole('button', { name: /Pošalji zahtev za ponudu/i }).click();

    const quoteCode = (await page.getByTestId('quote-code').innerText()).trim();
    expect(quoteCode).toMatch(/^QT-\d{4}-[A-Z0-9]{6}$/);

    // 3. Staff signs in and approves quote at 3800 RSD
    await page.goto('/radionica/prijava');
    await page.getByLabel(/Email/i).fill('radionica@bumkutije.rs');
    await page.getByLabel(/Lozinka/i).fill('ChangeMe123!');
    await page.getByRole('button', { name: /Prijavi se/i }).click();
    await expect(page).toHaveURL(/\/radionica\/porudzbine/);

    const quoteRow = page.getByTestId(`quote-row-${quoteCode}`);
    await expect(quoteRow).toBeVisible();
    await quoteRow.getByLabel(new RegExp(`Cena po komadu za ${quoteCode}`)).fill('3800');
    await quoteRow.getByLabel(new RegExp(`Napomena za ${quoteCode}`)).fill('Spremno za 3 dana');
    await quoteRow.getByRole('button', { name: /Odobri ponudu/i }).click();
    await expect(quoteRow).toContainText('quoted');

    // 4. Customer opens quote link and completes 1-click Accept & Pay
    await page.goto(`/ponuda/${quoteCode}`);
    await expect(page.getByTestId('quote-status')).toContainText('quoted');
    await expect(page.getByTestId('quoted-total-price')).toContainText('3.800 RSD');
    await page.getByRole('button', { name: /Prihvati i plati/i }).click();
    await expect(page).toHaveURL(/\/placanje\/sandbox/);

    await page.getByRole('button', { name: /Potvrdi plaćanje karticom/i }).click();
    await expect(page).toHaveURL(/\/potvrda/);
    await expect(page.getByTestId('tracking-code')).toContainText('BUM-');
    await expect(page.getByText(/Plaćeno/i)).toBeVisible();
  });

  test('requires inline confirmation before declining a quoted custom box offer', async ({
    page
  }) => {
    await page.goto('/konfigurator');
    await page.getByLabel(/Custom \(unesi D × Š × V\)/i).check();
    await page.getByLabel(/Dužina \(D\)/i).fill('20');
    await page.getByLabel(/Širina \(Š\)/i).fill('20');
    await page.getByLabel(/Visina \(V\)/i).fill('15');
    await page.getByRole('button', { name: /Pošalji zahtev za ponudu/i }).click();

    await page.getByLabel(/Ime i prezime/i).fill('Petar Odbij');
    await page.getByLabel(/Telefon/i).fill('+38164888777');
    await page.getByLabel(/Email/i).fill('petar.odbij@example.com');
    await page.getByLabel(/Adresa isporuke/i).fill('Kralja Petra 10');
    await page.getByLabel(/Grad/i).fill('Beograd');
    await page.getByLabel(/Poštanski broj/i).fill('11000');
    await page.getByRole('button', { name: /Pošalji zahtev za ponudu/i }).click();

    const quoteCode = (await page.getByTestId('quote-code').innerText()).trim();

    await page.goto('/radionica/prijava');
    await page.getByLabel(/Email/i).fill('radionica@bumkutije.rs');
    await page.getByLabel(/Lozinka/i).fill('ChangeMe123!');
    await page.getByRole('button', { name: /Prijavi se/i }).click();
    await expect(page).toHaveURL(/\/radionica\/porudzbine/);

    const quoteRow = page.getByTestId(`quote-row-${quoteCode}`);
    await quoteRow.getByLabel(new RegExp(`Cena po komadu za ${quoteCode}`)).fill('4200');
    await quoteRow.getByRole('button', { name: /Odobri ponudu/i }).click();
    await expect(quoteRow).toContainText('quoted');

    await page.goto(`/ponuda/${quoteCode}`);
    await expect(page.getByTestId('quote-status')).toContainText('quoted');

    // Dismissing inline confirmation preserves quoted state
    await page.getByRole('button', { name: /Odbij ponudu/i }).click();
    await page.getByRole('button', { name: /^Odustani$/i }).click();
    await expect(page.getByTestId('quote-status')).toContainText('quoted');

    // Confirming inline decline transitions to declined
    await page.getByRole('button', { name: /Odbij ponudu/i }).click();
    await page.getByRole('button', { name: /Potvrdi odbijanje/i }).click();
    await expect(page.getByTestId('quote-status')).toContainText('declined');
  });
});
