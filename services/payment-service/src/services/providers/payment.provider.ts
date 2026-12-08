import type { PaymentProviderName, PaymentStatus } from '../../repositories/payment.repository.js';

export interface CreateCheckoutSessionParams {
  orderId: number;
  trackingCode: string;
  amountRsd: number;
  frontendUrl: string;
}

export interface CreatedCheckoutSession {
  provider: PaymentProviderName;
  sessionId: string;
  checkoutUrl: string;
}

export interface VerifiedSessionOutcome {
  status: PaymentStatus;
  providerReference: string | null;
}

export interface PaymentProvider {
  readonly name: PaymentProviderName;
  createCheckoutSession(params: CreateCheckoutSessionParams): Promise<CreatedCheckoutSession>;
  verifySession(
    sessionId: string,
    requestedOutcome?: 'paid' | 'failed' | 'canceled'
  ): Promise<VerifiedSessionOutcome>;
}
