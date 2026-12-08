import { AppError } from '../middleware/error-handler.js';

export interface OrderPaymentUpdateClient {
  markOrderPaid(
    orderId: number,
    paymentReference: string
  ): Promise<{ status: 'ordered' | 'paid' | 'created' | 'shipped' }>;
}

export class HttpOrderClient implements OrderPaymentUpdateClient {
  constructor(
    private readonly orderServiceUrl: string,
    private readonly internalServiceKey: string
  ) {}

  async markOrderPaid(
    orderId: number,
    paymentReference: string
  ): Promise<{ status: 'ordered' | 'paid' | 'created' | 'shipped' }> {
    let response: Response;
    try {
      response = await fetch(`${this.orderServiceUrl}/api/orders/${orderId}/mark-paid`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-service-key': this.internalServiceKey
        },
        body: JSON.stringify({ paymentReference })
      });
    } catch {
      throw new AppError(
        503,
        'ORDER_SERVICE_UNAVAILABLE',
        'Servis za porudžbine trenutno nije dostupan.'
      );
    }

    const payload = (await response.json()) as {
      status?: 'ordered' | 'paid' | 'created' | 'shipped';
      error?: { code: string; message: string };
    };

    if (!response.ok || !payload.status) {
      throw new AppError(
        response.status,
        payload.error?.code ?? 'ORDER_UPDATE_FAILED',
        payload.error?.message ?? 'Nije moguće ažurirati status porudžbine na plaćeno.'
      );
    }

    return { status: payload.status };
  }
}
