import express, { Router } from 'express';
import { AppError } from '../middleware/error-handler.js';
import { validateBody } from '../middleware/validate.js';
import type { PaymentService } from '../services/payment.service.js';
import type { PaymentProvider } from '../services/providers/payment.provider.js';
import { StripePaymentProvider } from '../services/providers/stripe.provider.js';
import {
  confirmPaymentSchema,
  createPaymentSessionSchema,
  type ConfirmPaymentInput,
  type CreatePaymentSessionInput
} from '../validation/payment.schema.js';

export function createPaymentRouter(
  paymentService: PaymentService,
  provider: PaymentProvider
): Router {
  const router = Router();

  router.post(
    '/payments/sessions',
    express.json({ limit: '100kb' }),
    validateBody(createPaymentSessionSchema),
    async (req, res, next) => {
      try {
        const result = await paymentService.createSession(req.body as CreatePaymentSessionInput);
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/payments/confirm',
    express.json({ limit: '100kb' }),
    validateBody(confirmPaymentSchema),
    async (req, res, next) => {
      try {
        const result = await paymentService.confirmPayment(req.body as ConfirmPaymentInput);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/payments/webhook',
    express.raw({ type: 'application/json' }),
    async (req, res, next) => {
      try {
        if (!(provider instanceof StripePaymentProvider)) {
          res.status(200).json({ received: true, mode: 'mock' });
          return;
        }
        const signature = req.header('stripe-signature');
        if (!signature || !Buffer.isBuffer(req.body)) {
          throw new AppError(400, 'INVALID_WEBHOOK', 'Nedostaje Stripe potpis ili telo zahteva.');
        }
        const event = provider.constructWebhookEvent(req.body, signature);
        if (event.type === 'checkout.session.completed') {
          const session = event.data.object as { id?: string };
          if (session.id) {
            await paymentService.confirmPayment({ paymentSessionId: session.id });
          }
        }
        res.status(200).json({ received: true });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
