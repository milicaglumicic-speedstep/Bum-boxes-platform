import { AppError } from '../middleware/error-handler.js';
import type { CatalogRepository, CatalogSweet } from '../repositories/catalog.repository.js';
import type { BoxConfigurationInput } from '../validation/box-config.schema.js';

export interface PriceQuoteResult {
  unitPriceRsd: number;
  totalPriceRsd: number;
  currency: 'RSD';
  breakdown: {
    baseBoxRsd: number;
    sideFillingRsd: number;
    centerGiftRsd: number;
    rawUnitRsd: number;
    quantity: number;
  };
}

export function calculateBoxQuote(
  config: BoxConfigurationInput,
  sweetsById: Map<string, CatalogSweet>,
  rules: Record<string, number>
): PriceQuoteResult {
  if (config.sizePreset === 'custom') {
    throw new AppError(
      400,
      'CUSTOM_QUOTE_REQUIRED',
      'Za prilagođene dimenzije (6–30 cm) cena se određuje putem zahteva za ponudu u radionici.'
    );
  }

  const baseBoxRsd = rules.base_box_rsd ?? 2000;
  const decor2dRsd = rules.decor_2d_rsd ?? 250;
  const cosmeticsComboRsd = rules.cosmetics_combo_rsd ?? 1900;
  const roundingStep = rules.rounding_step_rsd ?? 50;

  const isStandard = config.sizePreset === 'standard';
  const sideCount = isStandard ? (rules.standard_side_count ?? 12) : (rules.large_side_count ?? 16);
  const centerCount = isStandard
    ? (rules.standard_center_count ?? 16)
    : (rules.large_center_count ?? 25);

  let sideFillingRsd = 0;
  if (config.sideFillingType === 'sweets') {
    const sweet = config.sideSweetId ? sweetsById.get(config.sideSweetId) : undefined;
    if (!sweet) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Nepoznat slatkiš za stranice.');
    }
    sideFillingRsd = sideCount * (sweet.pricePerKgRsd / 1000) * sweet.weightGrams;
  } else {
    sideFillingRsd = decor2dRsd;
  }

  let centerGiftRsd = 0;
  if (config.centerGiftType === 'sweets') {
    const sweet = config.centerSweetId ? sweetsById.get(config.centerSweetId) : undefined;
    if (!sweet) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Nepoznat slatkiš ispod čepa.');
    }
    centerGiftRsd = centerCount * (sweet.pricePerKgRsd / 1000) * sweet.weightGrams;
  } else if (config.centerGiftType === 'cosmetics_combo') {
    centerGiftRsd = cosmeticsComboRsd;
  }

  const rawUnitRsd = baseBoxRsd + sideFillingRsd + centerGiftRsd;
  const unitPriceRsd = Math.round(rawUnitRsd / roundingStep) * roundingStep;
  const totalPriceRsd = unitPriceRsd * config.quantity;

  return {
    unitPriceRsd,
    totalPriceRsd,
    currency: 'RSD',
    breakdown: {
      baseBoxRsd,
      sideFillingRsd: Math.round(sideFillingRsd),
      centerGiftRsd: Math.round(centerGiftRsd),
      rawUnitRsd: Math.round(rawUnitRsd),
      quantity: config.quantity
    }
  };
}

export class PricingService {
  constructor(private readonly catalogRepo: CatalogRepository) {}

  quote(config: BoxConfigurationInput): PriceQuoteResult {
    const sweets = this.catalogRepo.listActiveSweets();
    const sweetsById = new Map(sweets.map((s) => [s.id, s]));
    const rules = this.catalogRepo.getPricingRules();
    return calculateBoxQuote(config, sweetsById, rules);
  }
}
