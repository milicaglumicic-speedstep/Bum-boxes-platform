import { AppError } from '../middleware/error-handler.js';

export type OrderStatus = 'ordered' | 'paid' | 'created' | 'shipped' | 'canceled';

export interface InternalOrderForPayment {
  id: number;
  trackingCode: string;
  status: OrderStatus;
  totalPriceRsd: number;
}

export interface OrderPaymentUpdateClient {
  getOrderForPayment(orderId: number): Promise<InternalOrderForPayment>;
  getOrderForPaymentByCode(trackingCode: string): Promise<InternalOrderForPayment>;
  markOrderPaid(orderId: number, paymentReference: string): Promise<{ status: OrderStatus }>;
}

export class HttpOrderClient implements OrderPaymentUpdateClient {
  constructor(
    private readonly orderServiceUrl: string,
    private readonly internalServiceKey: string
  ) {}

  private async fetchInternalOrder(path: string, fallbackOrderId?: number): Promise<InternalOrderForPayment> {
    let response: Response;
    try {
      response = await fetch(`${this.orderServiceUrl}${path}`, {
        method: 'GET',
        headers: {
          'x-internal-service-key': this.internalServiceKey
        }
      });
    } catch {
      throw new AppError(
        503,
        'ORDER_SERVICE_UNAVAILABLE',
        'Servis za porudžbine trenutno nije dostupan.'
      );
    }

    const payload = (await response.json()) as Partial<InternalOrderForPayment> & {
      error?: { code: string; message: string };
    };

    if (
      !response.ok ||
      typeof payload.totalPriceRsd !== 'number' ||
      !payload.trackingCode ||
      !payload.status ||
      typeof (payload.id ?? fallbackOrderId) !== 'number'
    ) {
      throw new AppError(
        response.status,
        payload.error?.code ?? 'ORDER_LOOKUP_FAILED',
        payload.error?.message ?? 'Nije moguće preuzeti podatke o porudžbini.'
      );
    }

    return {
      id: (payload.id ?? fallbackOrderId) as number,
      trackingCode: payload.trackingCode,
      status: payload.status,
      totalPriceRsd: payload.totalPriceRsd
    };
  }

  async getOrderForPayment(orderId: number): Promise<InternalOrderForPayment> {
    return this.fetchInternalOrder(`/api/orders/internal/${orderId}`, orderId);
  }

  async getOrderForPaymentByCode(trackingCode: string): Promise<InternalOrderForPayment> {
    const normalized = trackingCode.trim().toUpperCase();
    return this.fetchInternalOrder(`/api/orders/internal/by-code/${encodeURIComponent(normalized)}`);
  }

  async markOrderPaid(orderId: number, paymentReference: string): Promise<{ status: OrderStatus }> {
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
      status?: OrderStatus;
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
