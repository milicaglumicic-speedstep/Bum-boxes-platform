import { Router } from 'express';
import type { CatalogRepository } from '../repositories/catalog.repository.js';

export const SIZE_PRESETS = [
  {
    id: 'standard',
    label: 'Standardna — 11 × 8 × 10 cm',
    description: '12 slatkiša na stranicama (3×4) + 16 slatkiša u sredini ili kozmetika/poklon.'
  },
  {
    id: 'large',
    label: 'Veća — 15 × 15 × 12 cm',
    description: '16 slatkiša na stranicama (4×4) + 25 slatkiša u sredini za bogate poklon setove.'
  },
  {
    id: 'custom',
    label: 'Custom (unesi D × Š × V)',
    description: 'Prilagođene dimenzije 6–30 cm po stranici — cena na upit preko radionice.'
  }
] as const;

export const MECHANISMS = [
  { id: 'popup_cubes', label: 'Iskačuće Pop-Up kocke' },
  { id: 'flying_butterflies', label: 'Iskačući leteći leptirovi' },
  { id: 'combo', label: 'Combo (Pop-Up kocke + Leptirovi)' }
] as const;

export const COLOR_PRESETS = ['Zlatna', 'Bela', 'Crna', 'Crvena', 'Puder roza', 'Kraljevsko plava'];

export function createCatalogRouter(catalogRepo: CatalogRepository): Router {
  const router = Router();
  router.get('/catalog', (_req, res) => {
    res.status(200).json({
      sweets: catalogRepo.listActiveSweets(),
      sizePresets: SIZE_PRESETS,
      mechanisms: MECHANISMS,
      colorPresets: COLOR_PRESETS,
      pricingRules: catalogRepo.getPricingRules()
    });
  });
  return router;
}
