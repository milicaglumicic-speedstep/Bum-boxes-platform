import { describe, expect, it } from 'vitest';
import { boxConfigurationSchema } from '../../services/catalog-service/src/validation/box-config.schema.js';

describe('BoxConfiguration validation (unit)', () => {
  const validConfig = {
    sizePreset: 'standard',
    colorMode: 'single',
    primaryColor: 'Zlatna',
    mechanism: 'popup_cubes',
    sideFillingType: 'sweets',
    sideSweetId: 'kinder_chocolate',
    centerGiftType: 'sweets',
    centerSweetId: 'raffaello',
    quantity: 1
  };

  it('accepts a valid standard box configuration', () => {
    const result = boxConfigurationSchema.safeParse(validConfig);
    expect(result.success).toBe(true);
  });

  it('rejects custom dimensions outside 6-30 cm', () => {
    const result = boxConfigurationSchema.safeParse({
      ...validConfig,
      sizePreset: 'custom',
      customDimensions: { lengthCm: 5, widthCm: 12, heightCm: 31 }
    });
    expect(result.success).toBe(false);
  });

  it('requires secondaryColor when colorMode is two_tone', () => {
    const result = boxConfigurationSchema.safeParse({
      ...validConfig,
      colorMode: 'two_tone',
      secondaryColor: ''
    });
    expect(result.success).toBe(false);
  });

  it('requires sideDecorDescription when sideFillingType is decor_2d', () => {
    const result = boxConfigurationSchema.safeParse({
      ...validConfig,
      sideFillingType: 'decor_2d',
      sideSweetId: undefined,
      sideDecorDescription: ''
    });
    expect(result.success).toBe(false);
  });

  it('requires centerCustomDescription when centerGiftType is personalized', () => {
    const result = boxConfigurationSchema.safeParse({
      ...validConfig,
      centerGiftType: 'personalized',
      centerSweetId: undefined
    });
    expect(result.success).toBe(false);
  });
});
