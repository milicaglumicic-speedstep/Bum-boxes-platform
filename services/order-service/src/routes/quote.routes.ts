import { Router } from 'express';
import type { AuthClient } from '../clients/auth.client.js';
import { isValidQuoteStatus, type QuoteStatus } from '../domain/quote-state.js';
import { requireStaffAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/error-handler.js';
import { validateBody } from '../middleware/validate.js';
import type { QuoteService } from '../services/quote.service.js';
import { orderIdParamSchema } from '../validation/order.schema.js';
import {
  createQuoteSchema,
  quoteCodeSchema,
  staffDeclineQuoteSchema,
  staffPriceQuoteSchema,
  type CreateQuoteInput,
  type StaffDeclineQuoteInput,
  type StaffPriceQuoteInput
} from '../validation/quote.schema.js';

export function createQuoteRouter(quoteService: QuoteService, authClient: AuthClient): Router {
  const router = Router();
  const guard = requireStaffAuth(authClient);

  router.post('/quotes', validateBody(createQuoteSchema), (req, res, next) => {
    try {
      const created = quoteService.createQuote(req.body as CreateQuoteInput);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.get('/quotes/:quoteCode', (req, res, next) => {
    try {
      const parsed = quoteCodeSchema.safeParse(req.params.quoteCode);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Neispravan kod ponude.'
        );
      }
      const quote = quoteService.getPublicQuote(parsed.data);
      res.status(200).json(quote);
    } catch (err) {
      next(err);
    }
  });

  router.post('/quotes/:quoteCode/accept', (req, res, next) => {
    try {
      const parsed = quoteCodeSchema.safeParse(req.params.quoteCode);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Neispravan kod ponude.'
        );
      }
      const result = quoteService.customerAcceptQuote(parsed.data);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/quotes/:quoteCode/decline', (req, res, next) => {
    try {
      const parsed = quoteCodeSchema.safeParse(req.params.quoteCode);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Neispravan kod ponude.'
        );
      }
      const result = quoteService.customerDeclineQuote(parsed.data);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/staff/quotes', guard, (req, res, next) => {
    try {
      const rawStatus = req.query.status as string | undefined;
      let statusFilter: QuoteStatus | undefined;
      if (rawStatus !== undefined && rawStatus !== '') {
        if (!isValidQuoteStatus(rawStatus)) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Filter statusa ponude mora biti: requested, quoted, accepted ili declined.'
          );
        }
        statusFilter = rawStatus;
      }
      const quotes = quoteService.listStaffQuotes(statusFilter);
      res.status(200).json({ quotes });
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/staff/quotes/:id/quote',
    guard,
    validateBody(staffPriceQuoteSchema),
    (req, res, next) => {
      try {
        const parsedId = orderIdParamSchema.safeParse(req.params.id);
        if (!parsedId.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Neispravan ID ponude.');
        }
        const { unitPriceRsd, workshopNote } = req.body as StaffPriceQuoteInput;
        const updated = quoteService.staffQuotePrice(parsedId.data, unitPriceRsd, workshopNote);
        res.status(200).json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/staff/quotes/:id/decline',
    guard,
    validateBody(staffDeclineQuoteSchema),
    (req, res, next) => {
      try {
        const parsedId = orderIdParamSchema.safeParse(req.params.id);
        if (!parsedId.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Neispravan ID ponude.');
        }
        const { workshopNote } = req.body as StaffDeclineQuoteInput;
        const updated = quoteService.staffDeclineQuote(parsedId.data, workshopNote);
        res.status(200).json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
