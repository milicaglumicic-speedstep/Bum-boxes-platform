import Stripe from 'stripe';
import { AppError } from '../../middleware/error-handler.js';
import type {
  CreateCheckoutSessionParams,
  CreatedCheckoutSession,
  PaymentProvider,
  VerifiedSessionOutcome
} from './payment.provider.js';

export class StripePaymentProvider implements PaymentProvider {
  public readonly name = 'stripe' as const;
  private readonly stripe: Stripe;

  constructor(
    secretKey: string,
    private readonly webhookSecret: string
  ) {
    if (!secretKey) {
      throw new Error('STRIPE_SECRET_KEY is required when PAYMENT_PROVIDER=stripe');
    }
    this.stripe = new Stripe(secretKey);
  }

  async createCheckoutSession(
    params: CreateCheckoutSessionParams
  ): Promise<CreatedCheckoutSession> {
    const session = await this.stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'rsd',
            product_data: {
              name: `BUM Kutija (${params.trackingCode})`
            },
            unit_amount: params.amountRsd * 100
          },
          quantity: 1
        }
      ],
      metadata: {
        orderId: String(params.orderId),
        trackingCode: params.trackingCode
      },
      success_url: `${params.frontendUrl}/potvrda?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${params.frontendUrl}/potvrda?session_id={CHECKOUT_SESSION_ID}&outcome=canceled`
    });

    if (!session.url) {
      throw new AppError(502, 'STRIPE_ERROR', 'Stripe nije vratio URL za plaćanje.');
    }

    return {
      provider: 'stripe',
      sessionId: session.id,
      checkoutUrl: session.url
    };
  }

  async verifySession(sessionId: string): Promise<VerifiedSessionOutcome> {
    const session = await this.stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status === 'paid') {
      const ref =
        typeof session.payment_intent === 'string'
          ? session.payment_intent
          : session.payment_intent?.id ?? session.id;
      return { status: 'paid', providerReference: ref };
    }
    if (session.status === 'expired') {
      return { status: 'canceled', providerReference: null };
    }
    return { status: 'pending', providerReference: null };
  }

  constructWebhookEvent(rawBody: Buffer, signature: string): Stripe.Event {
    if (!this.webhookSecret) {
      throw new AppError(400, 'WEBHOOK_NOT_CONFIGURED', 'STRIPE_WEBHOOK_SECRET nije podešen.');
    }
    try {
      return this.stripe.webhooks.constructEvent(rawBody, signature, this.webhookSecret);
    } catch {
      throw new AppError(400, 'INVALID_WEBHOOK_SIGNATURE', 'Neispravan Stripe potpis.');
    }
  }
}
