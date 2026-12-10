import type { OrderPaymentUpdateClient, OrderStatus } from '../clients/order.client.js';
import { AppError } from '../middleware/error-handler.js';
import type { PaymentRepository, PaymentStatus } from '../repositories/payment.repository.js';
import type { ConfirmPaymentInput, CreatePaymentSessionInput } from '../validation/payment.schema.js';
import type { PaymentProvider } from './providers/payment.provider.js';

export class PaymentService {
  constructor(
    private readonly paymentRepo: PaymentRepository,
    private readonly provider: PaymentProvider,
    private readonly orderClient: OrderPaymentUpdateClient,
    private readonly frontendUrl: string
  ) {}

  async createSession(input: CreatePaymentSessionInput): Promise<{
    paymentSessionId: string;
    checkoutUrl: string;
    status: PaymentStatus;
    provider: 'stripe' | 'mock';
    amountRsd: number;
    trackingCode: string;
  }> {
    const order =
      input.orderId !== undefined
        ? await this.orderClient.getOrderForPayment(input.orderId)
        : await this.orderClient.getOrderForPaymentByCode(input.trackingCode as string);
    if (order.status !== 'ordered') {
      throw new AppError(
        400,
        'INVALID_ORDER_STATE',
        `Plaćanje je moguće samo za porudžbine u statusu 'ordered' (trenutni status: '${order.status}').`
      );
    }

    const created = await this.provider.createCheckoutSession({
      orderId: order.id,
      trackingCode: order.trackingCode,
      amountRsd: order.totalPriceRsd,
      frontendUrl: this.frontendUrl
    });

    const now = new Date().toISOString();
    const row = this.paymentRepo.create({
      orderId: order.id,
      trackingCode: order.trackingCode,
      provider: created.provider,
      sessionId: created.sessionId,
      amountRsd: order.totalPriceRsd,
      now
    });

    return {
      paymentSessionId: row.session_id,
      checkoutUrl: created.checkoutUrl,
      status: row.status,
      provider: row.provider,
      amountRsd: row.amount_rsd,
      trackingCode: row.tracking_code
    };
  }

  async confirmPayment(input: ConfirmPaymentInput): Promise<{
    paymentSessionId: string;
    trackingCode: string;
    paymentStatus: PaymentStatus;
    orderStatus: OrderStatus;
  }> {
    const existing = this.paymentRepo.findBySessionId(input.paymentSessionId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Sesija plaćanja nije pronađena.');
    }

    // Idempotent if already paid
    if (existing.status === 'paid') {
      return {
        paymentSessionId: existing.session_id,
        trackingCode: existing.tracking_code,
        paymentStatus: 'paid',
        orderStatus: 'paid'
      };
    }

    const verified = await this.provider.verifySession(existing.session_id, input.outcome);
    const now = new Date().toISOString();

    if (verified.status === 'paid') {
      const ref = verified.providerReference ?? existing.session_id;
      const orderUpdate = await this.orderClient.markOrderPaid(existing.order_id, ref);
      this.paymentRepo.updateStatus(existing.session_id, 'paid', ref, now);
      return {
        paymentSessionId: existing.session_id,
        trackingCode: existing.tracking_code,
        paymentStatus: 'paid',
        orderStatus: orderUpdate.status
      };
    }

    this.paymentRepo.updateStatus(existing.session_id, verified.status, null, now);
    return {
      paymentSessionId: existing.session_id,
      trackingCode: existing.tracking_code,
      paymentStatus: verified.status,
      orderStatus: 'ordered'
    };
  }
}
