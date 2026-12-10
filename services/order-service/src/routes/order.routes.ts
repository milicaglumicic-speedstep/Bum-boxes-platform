import { Router } from 'express';
import { AppError } from '../middleware/error-handler.js';
import { requireInternalServiceKey } from '../middleware/internal-auth.js';
import { validateBody } from '../middleware/validate.js';
import type { OrderService } from '../services/order.service.js';
import {
  createOrderSchema,
  markOrderPaidSchema,
  orderIdParamSchema,
  trackingCodeSchema,
  type CreateOrderInput,
  type MarkOrderPaidInput
} from '../validation/order.schema.js';

export function createOrderRouter(orderService: OrderService, internalServiceKey: string): Router {
  const router = Router();

  router.post('/orders', validateBody(createOrderSchema), async (req, res, next) => {
    try {
      const created = await orderService.createOrder(req.body as CreateOrderInput);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.get('/orders/track/:trackingCode', (req, res, next) => {
    try {
      const parsed = trackingCodeSchema.safeParse(req.params.trackingCode);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Neispravan kod za praćenje.'
        );
      }
      const tracked = orderService.trackOrder(parsed.data);
      res.status(200).json(tracked);
    } catch (err) {
      next(err);
    }
  });

  router.post('/orders/track/:trackingCode/cancel', (req, res, next) => {
    try {
      const parsed = trackingCodeSchema.safeParse(req.params.trackingCode);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Neispravan kod za praćenje.'
        );
      }
      const canceled = orderService.cancelTrackedOrder(parsed.data);
      res.status(200).json(canceled);
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/orders/internal/by-code/:trackingCode',
    requireInternalServiceKey(internalServiceKey),
    (req, res, next) => {
      try {
        const parsed = trackingCodeSchema.safeParse(req.params.trackingCode);
        if (!parsed.success) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message ?? 'Neispravan kod za praćenje.'
          );
        }
        const order = orderService.getInternalOrderByCode(parsed.data);
        res.status(200).json(order);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/orders/internal/:id',
    requireInternalServiceKey(internalServiceKey),
    (req, res, next) => {
      try {
        const parsedId = orderIdParamSchema.safeParse(req.params.id);
        if (!parsedId.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Neispravan ID porudžbine.');
        }
        const order = orderService.getInternalOrder(parsedId.data);
        res.status(200).json(order);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/orders/:id/mark-paid',
    requireInternalServiceKey(internalServiceKey),
    validateBody(markOrderPaidSchema),
    (req, res, next) => {
      try {
        const parsedId = orderIdParamSchema.safeParse(req.params.id);
        if (!parsedId.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Neispravan ID porudžbine.');
        }
        const body = req.body as MarkOrderPaidInput;
        const updated = orderService.markOrderPaid(parsedId.data, body.paymentReference);
        res.status(200).json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
