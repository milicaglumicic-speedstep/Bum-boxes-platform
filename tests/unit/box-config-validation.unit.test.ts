import { describe, expect, it } from 'vitest';
import { boxConfigurationSchema as catalogBoxConfigurationSchema } from '../../services/catalog-service/src/validation/box-config.schema.js';
import { boxConfigurationSchema as orderBoxConfigurationSchema } from '../../services/order-service/src/validation/box-config.schema.js';

describe.each([
  ['catalog-service', catalogBoxConfigurationSchema],
  ['order-service', orderBoxConfigurationSchema]
])('BoxConfiguration validation (%s unit)', (_serviceName, boxConfigurationSchema) => {
  const validConfig = {
    sizePreset: 'standard' as const,
    colorMode: 'single' as const,
    primaryColor: 'Zlatna',
    mechanism: 'popup_cubes' as const,
    sideFillingType: 'sweets' as const,
    sideSweetId: 'kinder_chocolate' as const,
    centerGiftType: 'sweets' as const,
    centerSweetId: 'raffaello' as const,
    quantity: 1
  };

  it('accepts a valid standard box configuration', () => {
    const result = boxConfigurationSchema.safeParse(validConfig);
    expect(result.success).toBe(true);
  });

  it('accepts exact custom dimension boundaries (6x6x6 and 30x30x30) and rejects out-of-range or decimals', () => {
    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        sizePreset: 'custom',
        customDimensions: { lengthCm: 6, widthCm: 6, heightCm: 6 }
      }).success
    ).toBe(true);

    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        sizePreset: 'custom',
        customDimensions: { lengthCm: 30, widthCm: 30, heightCm: 30 }
      }).success
    ).toBe(true);

    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        sizePreset: 'custom',
        customDimensions: { lengthCm: 5, widthCm: 12, heightCm: 31 }
      }).success
    ).toBe(false);

    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        sizePreset: 'custom',
        customDimensions: { lengthCm: 12.5, widthCm: 12, heightCm: 10 }
      }).success
    ).toBe(false);
  });

  it('enforces quantity boundaries (1 and 50 valid; 0, -1, 51, 1.5 invalid)', () => {
    expect(boxConfigurationSchema.safeParse({ ...validConfig, quantity: 1 }).success).toBe(true);
    expect(boxConfigurationSchema.safeParse({ ...validConfig, quantity: 50 }).success).toBe(true);
    expect(boxConfigurationSchema.safeParse({ ...validConfig, quantity: 0 }).success).toBe(false);
    expect(boxConfigurationSchema.safeParse({ ...validConfig, quantity: -1 }).success).toBe(false);
    expect(boxConfigurationSchema.safeParse({ ...validConfig, quantity: 51 }).success).toBe(false);
    expect(boxConfigurationSchema.safeParse({ ...validConfig, quantity: 1.5 }).success).toBe(false);
  });

  it('enforces primaryColor and note string length & whitespace boundaries', () => {
    expect(boxConfigurationSchema.safeParse({ ...validConfig, primaryColor: '   ' }).success).toBe(false);
    expect(boxConfigurationSchema.safeParse({ ...validConfig, primaryColor: 'a'.repeat(60) }).success).toBe(true);
    expect(boxConfigurationSchema.safeParse({ ...validConfig, primaryColor: 'a'.repeat(61) }).success).toBe(false);
    expect(boxConfigurationSchema.safeParse({ ...validConfig, note: 'n'.repeat(500) }).success).toBe(true);
    expect(boxConfigurationSchema.safeParse({ ...validConfig, note: 'n'.repeat(501) }).success).toBe(false);
  });

  it('requires secondaryColor when colorMode is two_tone', () => {
    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        colorMode: 'two_tone',
        secondaryColor: ''
      }).success
    ).toBe(false);

    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        colorMode: 'two_tone',
        secondaryColor: 'Crna'
      }).success
    ).toBe(true);
  });

  it('enforces sideDecorDescription boundaries (2..300) when sideFillingType is decor_2d', () => {
    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        sideFillingType: 'decor_2d',
        sideSweetId: undefined,
        sideDecorDescription: ''
      }).success
    ).toBe(false);

    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        sideFillingType: 'decor_2d',
        sideSweetId: undefined,
        sideDecorDescription: 'x'
      }).success
    ).toBe(false);

    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        sideFillingType: 'decor_2d',
        sideSweetId: undefined,
        sideDecorDescription: 'ok'
      }).success
    ).toBe(true);

    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        sideFillingType: 'decor_2d',
        sideSweetId: undefined,
        sideDecorDescription: 'd'.repeat(300)
      }).success
    ).toBe(true);

    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        sideFillingType: 'decor_2d',
        sideSweetId: undefined,
        sideDecorDescription: 'd'.repeat(301)
      }).success
    ).toBe(false);
  });

  it('enforces centerCustomDescription boundaries (2..300) when centerGiftType is personalized', () => {
    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        centerGiftType: 'personalized',
        centerSweetId: undefined
      }).success
    ).toBe(false);

    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        centerGiftType: 'personalized',
        centerSweetId: undefined,
        centerCustomDescription: 'a'
      }).success
    ).toBe(false);

    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        centerGiftType: 'personalized',
        centerSweetId: undefined,
        centerCustomDescription: 'ab'
      }).success
    ).toBe(true);

    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        centerGiftType: 'personalized',
        centerSweetId: undefined,
        centerCustomDescription: 'c'.repeat(301)
      }).success
    ).toBe(false);
  });

  it('rejects missing conditional fields (customDimensions, sideSweetId, centerSweetId)', () => {
    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        sizePreset: 'custom'
      }).success
    ).toBe(false);

    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        sideFillingType: 'sweets',
        sideSweetId: undefined
      }).success
    ).toBe(false);

    expect(
      boxConfigurationSchema.safeParse({
        ...validConfig,
        centerGiftType: 'sweets',
        centerSweetId: undefined
      }).success
    ).toBe(false);
  });
});
