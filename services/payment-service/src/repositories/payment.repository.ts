import type { DatabaseSync } from 'node:sqlite';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'canceled';
export type PaymentProviderName = 'stripe' | 'mock';

export interface PaymentRow {
  id: number;
  order_id: number;
  tracking_code: string;
  provider: PaymentProviderName;
  session_id: string;
  status: PaymentStatus;
  amount_rsd: number;
  provider_reference: string | null;
  created_at: string;
  updated_at: string;
}

export class PaymentRepository {
  constructor(private readonly db: DatabaseSync) {}

  create(params: {
    orderId: number;
    trackingCode: string;
    provider: PaymentProviderName;
    sessionId: string;
    amountRsd: number;
    now: string;
  }): PaymentRow {
    const info = this.db
      .prepare(
        `INSERT INTO payments (
          order_id, tracking_code, provider, session_id, status,
          amount_rsd, provider_reference, created_at, updated_at
        )
        VALUES (?, ?, ?, ?, 'pending', ?, NULL, ?, ?)`
      )
      .run(
        params.orderId,
        params.trackingCode,
        params.provider,
        params.sessionId,
        params.amountRsd,
        params.now,
        params.now
      );

    const created = this.db
      .prepare('SELECT * FROM payments WHERE id = ?')
      .get(Number(info.lastInsertRowid)) as PaymentRow | undefined;

    if (!created) {
      throw new Error('Failed to load newly inserted payment');
    }
    return created;
  }

  findBySessionId(sessionId: string): PaymentRow | null {
    const row = this.db
      .prepare('SELECT * FROM payments WHERE session_id = ?')
      .get(sessionId) as PaymentRow | undefined;
    return row ?? null;
  }

  updateStatus(
    sessionId: string,
    status: PaymentStatus,
    providerReference: string | null,
    now: string
  ): PaymentRow | null {
    this.db
      .prepare(
        `UPDATE payments
         SET status = ?, provider_reference = COALESCE(?, provider_reference), updated_at = ?
         WHERE session_id = ?`
      )
      .run(status, providerReference, now, sessionId);
    return this.findBySessionId(sessionId);
  }
}
