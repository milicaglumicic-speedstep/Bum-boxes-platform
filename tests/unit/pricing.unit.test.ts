import { describe, expect, it } from 'vitest';
import { calculateBoxQuote } from '../../services/catalog-service/src/services/pricing.service.js';

const SWEETS = new Map([
  ['kinder_chocolate', { id: 'kinder_chocolate', name: 'Kinder čokolada', pricePerKgRsd: 2100, weightGrams: 12.5 }],
  ['kinder_bueno', { id: 'kinder_bueno', name: 'Kinder Bueno', pricePerKgRsd: 2400, weightGrams: 20 }],
  ['ferrero_rocher', { id: 'ferrero_rocher', name: 'Ferrero Rocher', pricePerKgRsd: 3200, weightGrams: 12.5 }]
]);

const RULES = {
  base_box_rsd: 2000,
  decor_2d_rsd: 250,
  cosmetics_combo_rsd: 1900,
  rounding_step_rsd: 50,
  standard_side_count: 8,
  standard_center_count: 10,
  large_side_count: 16,
  large_center_count: 18
};

describe('catalog-service pricing engine (unit)', () => {
  it('calculates standard box with Kinder chocolate sweets rounded to nearest 50 RSD', () => {
    const quote = calculateBoxQuote(
      {
        sizePreset: 'standard',
        colorMode: 'single',
        primaryColor: 'Zlatna',
        mechanism: 'popup_cubes',
        sideFillingType: 'sweets',
        sideSweetId: 'kinder_chocolate',
        centerGiftType: 'sweets',
        centerSweetId: 'kinder_chocolate',
        quantity: 1
      },
      SWEETS,
      RULES
    );

    // unit sweet = 2100/1000 * 12.5 = 26.25 -> 8*26.25=210, 10*26.25=262.5 -> raw=2472.5 -> 2450
    expect(quote.currency).toBe('RSD');
    expect(quote.unitPriceRsd).toBe(2450);
    expect(quote.totalPriceRsd).toBe(2450);
  });

  it('adds 2D decor and cosmetics combo and multiplies by quantity', () => {
    const quote = calculateBoxQuote(
      {
        sizePreset: 'large',
        colorMode: 'two_tone',
        primaryColor: 'Crna',
        secondaryColor: 'Zlatna',
        mechanism: 'combo',
        sideFillingType: 'decor_2d',
        sideDecorDescription: '4 fotografije',
        centerGiftType: 'cosmetics_combo',
        quantity: 3
      },
      SWEETS,
      RULES
    );

    // 2000 + 250 + 1900 = 4150 * 3 = 12450
    expect(quote.unitPriceRsd).toBe(4150);
    expect(quote.totalPriceRsd).toBe(12450);
  });

  it('uses large sweet counts for custom dimensions', () => {
    const quote = calculateBoxQuote(
      {
        sizePreset: 'custom',
        customDimensions: { lengthCm: 14, widthCm: 14, heightCm: 12 },
        colorMode: 'single',
        primaryColor: 'Bela',
        mechanism: 'flying_butterflies',
        sideFillingType: 'sweets',
        sideSweetId: 'ferrero_rocher',
        centerGiftType: 'personalized',
        centerCustomDescription: 'Ručni sat',
        quantity: 2
      },
      SWEETS,
      RULES
    );

    // ferrero = 40 RSD/piece -> 16*40 = 640 -> raw = 2640 -> rounded 2650 -> *2 = 5300
    expect(quote.unitPriceRsd).toBe(2650);
    expect(quote.totalPriceRsd).toBe(5300);
  });

  it('rounds exact 50 RSD midpoint boundaries accurately (24 down, 25 up)', () => {
    const baseCfg = {
      sizePreset: 'standard' as const,
      colorMode: 'single' as const,
      primaryColor: 'Zlatna',
      mechanism: 'popup_cubes' as const,
      sideFillingType: 'decor_2d' as const,
      sideDecorDescription: 'Kartice',
      centerGiftType: 'personalized' as const,
      centerCustomDescription: 'Poruka',
      quantity: 1
    };

    // 2000 + 24 = 2024 -> rounds down to 2000
    const downQuote = calculateBoxQuote(baseCfg, SWEETS, { ...RULES, decor_2d_rsd: 24 });
    expect(downQuote.unitPriceRsd).toBe(2000);

    // 2000 + 25 = 2025 -> rounds up to 2050
    const upQuote = calculateBoxQuote(baseCfg, SWEETS, { ...RULES, decor_2d_rsd: 25 });
    expect(upQuote.unitPriceRsd).toBe(2050);
  });

  it('throws 400 AppError when an unknown sweet ID is referenced for sides or center', () => {
    expect(() =>
      calculateBoxQuote(
        {
          sizePreset: 'standard',
          colorMode: 'single',
          primaryColor: 'Zlatna',
          mechanism: 'popup_cubes',
          sideFillingType: 'sweets',
          sideSweetId: 'kinder_chocolate',
          centerGiftType: 'sweets',
          centerSweetId: 'kinder_chocolate',
          quantity: 1
        },
        new Map(),
        RULES
      )
    ).toThrow(/Nepoznat slatkiš/);

    expect(() =>
      calculateBoxQuote(
        {
          sizePreset: 'standard',
          colorMode: 'single',
          primaryColor: 'Zlatna',
          mechanism: 'popup_cubes',
          sideFillingType: 'decor_2d',
          sideDecorDescription: 'Foto',
          centerGiftType: 'sweets',
          centerSweetId: 'kinder_chocolate',
          quantity: 1
        },
        new Map(),
        RULES
      )
    ).toThrow(/Nepoznat slatkiš/);
  });

  it('uses built-in default pricing rules when rules map is empty for standard and large presets', () => {
    const standardDefault = calculateBoxQuote(
      {
        sizePreset: 'standard',
        colorMode: 'single',
        primaryColor: 'Zlatna',
        mechanism: 'popup_cubes',
        sideFillingType: 'decor_2d',
        sideDecorDescription: 'Foto',
        centerGiftType: 'cosmetics_combo',
        quantity: 1
      },
      SWEETS,
      {}
    );
    expect(standardDefault.unitPriceRsd).toBe(4150);

    const largeDefault = calculateBoxQuote(
      {
        sizePreset: 'large',
        colorMode: 'single',
        primaryColor: 'Zlatna',
        mechanism: 'popup_cubes',
        sideFillingType: 'sweets',
        sideSweetId: 'kinder_chocolate',
        centerGiftType: 'sweets',
        centerSweetId: 'kinder_chocolate',
        quantity: 1
      },
      SWEETS,
      {}
    );
    expect(largeDefault.unitPriceRsd).toBe(2900);
  });
});
