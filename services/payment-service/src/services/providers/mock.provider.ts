import crypto from 'node:crypto';
import type {
  CreateCheckoutSessionParams,
  CreatedCheckoutSession,
  PaymentProvider,
  VerifiedSessionOutcome
} from './payment.provider.js';

export class MockPaymentProvider implements PaymentProvider {
  public readonly name = 'mock' as const;

  async createCheckoutSession(
    params: CreateCheckoutSessionParams
  ): Promise<CreatedCheckoutSession> {
    const sessionId = `mock_cs_${crypto.randomBytes(8).toString('hex')}`;
    const query = new URLSearchParams({
      session_id: sessionId,
      tracking_code: params.trackingCode,
      amount_rsd: String(params.amountRsd)
    });
    return {
      provider: 'mock',
      sessionId,
      checkoutUrl: `${params.frontendUrl}/placanje/sandbox?${query.toString()}`
    };
  }

  async verifySession(
    sessionId: string,
    requestedOutcome: 'paid' | 'failed' | 'canceled' = 'paid'
  ): Promise<VerifiedSessionOutcome> {
    return {
      status: requestedOutcome,
      providerReference: requestedOutcome === 'paid' ? `mock_pi_${sessionId.slice(-8)}` : null
    };
  }
}
