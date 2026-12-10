import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PUBLIC_ROUTES = ['/', '/konfigurator', '/ponuda/zahtev', '/prati', '/radionica/prijava'] as const;

test.describe('QE Non-Functional: Accessibility (WCAG 2.1 A/AA) & Mobile Viewport (R-06)', () => {
  test('has zero critical or serious WCAG 2.1 A/AA violations on core public and staff-login pages', async ({
    page
  }) => {
    for (const route of PUBLIC_ROUTES) {
      await page.goto(route);
      await expect(page.locator('h1').first()).toBeVisible();

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();

      const severe = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );

      const summary = severe
        .map(
          (v) =>
            `${v.id} (${v.impact}): ${v.description} -> ${v.nodes.map((n) => n.target.join(',')).join(' | ')}`
        )
        .join('\n');

      expect(severe, `WCAG violations on ${route}:\n${summary}`).toEqual([]);
    }
  });

  test('renders in Serbian with zero horizontal overflow at 375x812 mobile viewport and updates live price', async ({
    page
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'sr');

    for (const route of PUBLIC_ROUTES) {
      await page.goto(route);
      await expect(page.locator('h1').first()).toBeVisible();

      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth
      }));

      expect(
        metrics.scrollWidth,
        `Horizontal overflow detected on ${route} (scrollWidth=${metrics.scrollWidth}, innerWidth=${metrics.innerWidth})`
      ).toBeLessThanOrEqual(metrics.innerWidth + 1);
    }

    // Verify mobile configurator interaction updates live RSD price
    await page.goto('/konfigurator');
    const priceEl = page.getByTestId('live-total-price');
    await expect(priceEl).toContainText('RSD');
    const initialPrice = await priceEl.textContent();

    await page.getByLabel(/Veća — 15/i).check();
    await expect(priceEl).not.toHaveText(initialPrice ?? '');
    await expect(priceEl).toContainText('RSD');
  });
});
