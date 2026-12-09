import { Router } from 'express';
import type { CatalogRepository } from '../repositories/catalog.repository.js';

export const SIZE_PRESETS = [
  {
    id: 'standard',
    label: 'Standardna — 11 × 8 × 10 cm',
    description: 'Kompaktna veličina za prirodnu kozmetiku, nakit, sat ili slatki paket.'
  },
  {
    id: 'large',
    label: 'Veća — 15 × 15 × 12 cm',
    description: 'Prostrana kutija za veće poklone, bogate slatke pakete i kombo setove.'
  },
  {
    id: 'custom',
    label: 'Custom (unesi D × Š × V)',
    description: 'Prilagođene dimenzije od 6 do 30 cm po stranici.'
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
