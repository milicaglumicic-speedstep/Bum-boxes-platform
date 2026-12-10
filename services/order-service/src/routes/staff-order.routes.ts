import { Router } from 'express';
import type { AuthClient } from '../clients/auth.client.js';
import { isValidOrderStatus, type OrderStatus } from '../domain/order-state.js';
import { requireStaffAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/error-handler.js';
import { validateBody } from '../middleware/validate.js';
import type { OrderService } from '../services/order.service.js';
import {
  orderIdParamSchema,
  updateOrderStatusSchema,
  type UpdateOrderStatusInput
} from '../validation/order.schema.js';

export function createStaffOrderRouter(
  orderService: OrderService,
  authClient: AuthClient
): Router {
  const router = Router();
  const guard = requireStaffAuth(authClient);

  router.get('/staff/orders', guard, (req, res, next) => {
    try {
      const rawStatus = req.query.status as string | undefined;
      let statusFilter: OrderStatus | undefined;
      if (rawStatus !== undefined && rawStatus !== '') {
        if (!isValidOrderStatus(rawStatus)) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Filter statusa mora biti jedan od: ordered, paid, created, shipped, canceled.'
          );
        }
        statusFilter = rawStatus;
      }
      const orders = orderService.listStaffOrders(statusFilter);
      res.status(200).json({ orders });
    } catch (err) {
      next(err);
    }
  });

  router.get('/staff/orders/:id', guard, (req, res, next) => {
    try {
      const parsedId = orderIdParamSchema.safeParse(req.params.id);
      if (!parsedId.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Neispravan ID porudžbine.');
      }
      const order = orderService.getStaffOrder(parsedId.data);
      res.status(200).json(order);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/staff/orders/:id/status',
    guard,
    validateBody(updateOrderStatusSchema),
    (req, res, next) => {
      try {
        const parsedId = orderIdParamSchema.safeParse(req.params.id);
        if (!parsedId.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Neispravan ID porudžbine.');
        }
        const { status } = req.body as UpdateOrderStatusInput;
        const updated = orderService.updateOrderStatus(parsedId.data, status);
        res.status(200).json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
