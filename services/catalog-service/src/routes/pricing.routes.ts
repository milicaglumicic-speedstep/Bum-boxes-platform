import { Router } from 'express';
import { validateBody } from '../middleware/validate.js';
import type { PricingService } from '../services/pricing.service.js';
import { boxConfigurationSchema, type BoxConfigurationInput } from '../validation/box-config.schema.js';

export function createPricingRouter(pricingService: PricingService): Router {
  const router = Router();
  router.post('/pricing/quote', validateBody(boxConfigurationSchema), (req, res, next) => {
    try {
      const quote = pricingService.quote(req.body as BoxConfigurationInput);
      res.status(200).json(quote);
    } catch (err) {
      next(err);
    }
  });
  return router;
}
