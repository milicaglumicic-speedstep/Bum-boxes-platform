import type { DatabaseSync } from 'node:sqlite';
import type { QuoteStatus } from '../domain/quote-state.js';
import type { OrderRow } from './order.repository.js';

export interface CustomQuoteRow {
  id: number;
  quote_code: string;
  status: QuoteStatus;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  delivery_address: string;
  delivery_city: string;
  delivery_postal_code: string;
  box_config_json: string;
  quantity: number;
  quoted_unit_price_rsd: number | null;
  quoted_total_price_rsd: number | null;
  workshop_note: string | null;
  order_id: number | null;
  order_tracking_code: string | null;
  created_at: string;
  updated_at: string;
}

export class QuoteRepository {
  constructor(private readonly db: DatabaseSync) {}

  create(params: {
    quoteCode: string;
    customerName: string;
    customerPhone: string;
    customerEmail: string;
    deliveryAddress: string;
    deliveryCity: string;
    deliveryPostalCode: string;
    boxConfigJson: string;
    quantity: number;
    now: string;
  }): CustomQuoteRow {
    const info = this.db
      .prepare(
        `INSERT INTO custom_quotes (
          quote_code, status, customer_name, customer_phone, customer_email,
          delivery_address, delivery_city, delivery_postal_code,
          box_config_json, quantity, created_at, updated_at
        )
        VALUES (?, 'requested', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        params.quoteCode,
        params.customerName,
        params.customerPhone,
        params.customerEmail,
        params.deliveryAddress,
        params.deliveryCity,
        params.deliveryPostalCode,
        params.boxConfigJson,
        params.quantity,
        params.now,
        params.now
      );

    const row = this.findById(Number(info.lastInsertRowid));
    if (!row) throw new Error('Failed to load newly inserted custom quote');
    return row;
  }

  findById(id: number): CustomQuoteRow | null {
    const row = this.db.prepare('SELECT * FROM custom_quotes WHERE id = ?').get(id) as
      | CustomQuoteRow
      | undefined;
    return row ?? null;
  }

  findByCode(quoteCode: string): CustomQuoteRow | null {
    const row = this.db
      .prepare('SELECT * FROM custom_quotes WHERE quote_code = ?')
      .get(quoteCode) as CustomQuoteRow | undefined;
    return row ?? null;
  }

  listAll(statusFilter?: QuoteStatus): CustomQuoteRow[] {
    if (statusFilter) {
      return this.db
        .prepare('SELECT * FROM custom_quotes WHERE status = ? ORDER BY created_at DESC, id DESC')
        .all(statusFilter) as unknown as CustomQuoteRow[];
    }
    return this.db
      .prepare('SELECT * FROM custom_quotes ORDER BY created_at DESC, id DESC')
      .all() as unknown as CustomQuoteRow[];
  }

  setQuotedPrice(
    id: number,
    unitPriceRsd: number,
    totalPriceRsd: number,
    workshopNote: string | null,
    now: string
  ): CustomQuoteRow | null {
    this.db
      .prepare(
        `UPDATE custom_quotes
         SET status = 'quoted',
             quoted_unit_price_rsd = ?,
             quoted_total_price_rsd = ?,
             workshop_note = COALESCE(?, workshop_note),
             updated_at = ?
         WHERE id = ?`
      )
      .run(unitPriceRsd, totalPriceRsd, workshopNote, now, id);
    return this.findById(id);
  }

  markDeclined(id: number, workshopNote: string | null, now: string): CustomQuoteRow | null {
    this.db
      .prepare(
        `UPDATE custom_quotes
         SET status = 'declined',
             workshop_note = COALESCE(?, workshop_note),
             updated_at = ?
         WHERE id = ?`
      )
      .run(workshopNote, now, id);
    return this.findById(id);
  }

  acceptAndCreateOrder(params: {
    quoteId: number;
    trackingCode: string;
    note: string | null;
    now: string;
  }): { quote: CustomQuoteRow; order: OrderRow } | null {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const current = this.findById(params.quoteId);
      if (
        !current ||
        current.status !== 'quoted' ||
        current.quoted_unit_price_rsd === null ||
        current.quoted_total_price_rsd === null
      ) {
        this.db.exec('ROLLBACK');
        return null;
      }

      const orderInfo = this.db
        .prepare(
          `INSERT INTO orders (
            tracking_code, status, customer_name, customer_phone, customer_email,
            delivery_address, delivery_city, delivery_postal_code,
            box_config_json, quantity, unit_price_rsd, total_price_rsd,
            payment_reference, note, created_at, updated_at
          )
          VALUES (?, 'ordered', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`
        )
        .run(
          params.trackingCode,
          current.customer_name,
          current.customer_phone,
          current.customer_email,
          current.delivery_address,
          current.delivery_city,
          current.delivery_postal_code,
          current.box_config_json,
          current.quantity,
          current.quoted_unit_price_rsd,
          current.quoted_total_price_rsd,
          params.note,
          params.now,
          params.now
        );

      const orderId = Number(orderInfo.lastInsertRowid);

      this.db
        .prepare(
          `UPDATE custom_quotes
           SET status = 'accepted',
               order_id = ?,
               order_tracking_code = ?,
               updated_at = ?
           WHERE id = ?`
        )
        .run(orderId, params.trackingCode, params.now, params.quoteId);

      this.db.exec('COMMIT');

      const updatedQuote = this.findById(params.quoteId);
      const createdOrder = this.db
        .prepare('SELECT * FROM orders WHERE id = ?')
        .get(orderId) as OrderRow | undefined;

      if (!updatedQuote || !createdOrder) {
        throw new Error('Failed to reload accepted custom quote and spawned order');
      }

      return { quote: updatedQuote, order: createdOrder };
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // ignore rollback error if already rolled back
      }
      throw err;
    }
  }
}
