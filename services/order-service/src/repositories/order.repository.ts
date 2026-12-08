import type { DatabaseSync } from 'node:sqlite';
import type { OrderStatus } from '../domain/order-state.js';

export interface OrderRow {
  id: number;
  tracking_code: string;
  status: OrderStatus;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  delivery_address: string;
  delivery_city: string;
  delivery_postal_code: string;
  box_config_json: string;
  quantity: number;
  unit_price_rsd: number;
  total_price_rsd: number;
  payment_reference: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface InsertOrderParams {
  trackingCode: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryPostalCode: string;
  boxConfigJson: string;
  quantity: number;
  unitPriceRsd: number;
  totalPriceRsd: number;
  note: string | null;
  now: string;
}

export class OrderRepository {
  constructor(private readonly db: DatabaseSync) {}

  create(params: InsertOrderParams): OrderRow {
    const stmt = this.db.prepare(`
      INSERT INTO orders (
        tracking_code, status, customer_name, customer_phone, customer_email,
        delivery_address, delivery_city, delivery_postal_code,
        box_config_json, quantity, unit_price_rsd, total_price_rsd,
        payment_reference, note, created_at, updated_at
      )
      VALUES (?, 'ordered', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)
    `);

    const info = stmt.run(
      params.trackingCode,
      params.customerName,
      params.customerPhone,
      params.customerEmail,
      params.deliveryAddress,
      params.deliveryCity,
      params.deliveryPostalCode,
      params.boxConfigJson,
      params.quantity,
      params.unitPriceRsd,
      params.totalPriceRsd,
      params.note,
      params.now,
      params.now
    );

    const created = this.findById(Number(info.lastInsertRowid));
    if (!created) {
      throw new Error('Failed to load newly inserted order');
    }
    return created;
  }

  findById(id: number): OrderRow | null {
    const row = this.db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as
      | OrderRow
      | undefined;
    return row ?? null;
  }

  findByTrackingCode(trackingCode: string): OrderRow | null {
    const row = this.db
      .prepare('SELECT * FROM orders WHERE tracking_code = ?')
      .get(trackingCode) as OrderRow | undefined;
    return row ?? null;
  }

  listAll(statusFilter?: OrderStatus): OrderRow[] {
    if (statusFilter) {
      return this.db
        .prepare('SELECT * FROM orders WHERE status = ? ORDER BY created_at DESC, id DESC')
        .all(statusFilter) as unknown as OrderRow[];
    }
    return this.db
      .prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC')
      .all() as unknown as OrderRow[];
  }

  markPaid(id: number, paymentReference: string, now: string): OrderRow | null {
    this.db
      .prepare(
        `UPDATE orders
         SET status = 'paid', payment_reference = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(paymentReference, now, id);
    return this.findById(id);
  }

  updateStatus(id: number, status: OrderStatus, now: string): OrderRow | null {
    this.db
      .prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?')
      .run(status, now, id);
    return this.findById(id);
  }
}
