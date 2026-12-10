import crypto from 'node:crypto';
import type { CatalogClient } from '../clients/catalog.client.js';
import {
  canCancelOrder,
  canStaffTransitionOrderStatus,
  canTransitionOrderStatus,
  type OrderStatus
} from '../domain/order-state.js';
import { AppError } from '../middleware/error-handler.js';
import type { OrderRepository, OrderRow } from '../repositories/order.repository.js';
import type { BoxConfigurationInput } from '../validation/box-config.schema.js';
import type { CreateOrderInput } from '../validation/order.schema.js';

export interface TrackedOrderDto {
  trackingCode: string;
  status: OrderStatus;
  boxConfig: BoxConfigurationInput;
  quantity: number;
  unitPriceRsd: number;
  totalPriceRsd: number;
  createdAt: string;
  updatedAt: string;
}

export interface StaffOrderDto extends TrackedOrderDto {
  id: number;
  customer: {
    name: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    postalCode: string;
  };
  paymentReference: string | null;
  note: string | null;
}

function generateTrackingCode(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
  return `BUM-${year}-${suffix}`;
}

export function toTrackedOrderDto(row: OrderRow): TrackedOrderDto {
  return {
    trackingCode: row.tracking_code,
    status: row.status,
    boxConfig: JSON.parse(row.box_config_json) as BoxConfigurationInput,
    quantity: row.quantity,
    unitPriceRsd: row.unit_price_rsd,
    totalPriceRsd: row.total_price_rsd,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function toStaffOrderDto(row: OrderRow): StaffOrderDto {
  return {
    ...toTrackedOrderDto(row),
    id: row.id,
    customer: {
      name: row.customer_name,
      phone: row.customer_phone,
      email: row.customer_email,
      address: row.delivery_address,
      city: row.delivery_city,
      postalCode: row.delivery_postal_code
    },
    paymentReference: row.payment_reference,
    note: row.note
  };
}

export class OrderService {
  constructor(
    private readonly orderRepo: OrderRepository,
    private readonly catalogClient: CatalogClient
  ) {}

  async createOrder(input: CreateOrderInput): Promise<{
    id: number;
    trackingCode: string;
    status: OrderStatus;
    unitPriceRsd: number;
    totalPriceRsd: number;
  }> {
    if (input.boxConfig.sizePreset === 'custom') {
      throw new AppError(
        400,
        'CUSTOM_QUOTE_REQUIRED',
        'Za prilagođene dimenzije (6–30 cm) prvo pošaljite zahtev za ponudu u radionici.'
      );
    }
    const quote = await this.catalogClient.getQuote(input.boxConfig);
    const now = new Date().toISOString();

    let trackingCode = generateTrackingCode();
    while (this.orderRepo.findByTrackingCode(trackingCode)) {
      trackingCode = generateTrackingCode();
    }

    const row = this.orderRepo.create({
      trackingCode,
      customerName: input.customer.name,
      customerPhone: input.customer.phone,
      customerEmail: input.customer.email,
      deliveryAddress: input.customer.address,
      deliveryCity: input.customer.city,
      deliveryPostalCode: input.customer.postalCode,
      boxConfigJson: JSON.stringify(input.boxConfig),
      quantity: input.boxConfig.quantity,
      unitPriceRsd: quote.unitPriceRsd,
      totalPriceRsd: quote.totalPriceRsd,
      note: input.boxConfig.note ?? null,
      now
    });

    return {
      id: row.id,
      trackingCode: row.tracking_code,
      status: row.status,
      unitPriceRsd: row.unit_price_rsd,
      totalPriceRsd: row.total_price_rsd
    };
  }

  trackOrder(trackingCode: string): TrackedOrderDto {
    const normalized = trackingCode.trim().toUpperCase();
    const row = this.orderRepo.findByTrackingCode(normalized);
    if (!row) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Porudžbina sa unetim kodom nije pronađena.');
    }
    return toTrackedOrderDto(row);
  }

  cancelTrackedOrder(trackingCode: string): TrackedOrderDto {
    const normalized = trackingCode.trim().toUpperCase();
    const existing = this.orderRepo.findByTrackingCode(normalized);
    if (!existing) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Porudžbina sa unetim kodom nije pronađena.');
    }
    if (!canCancelOrder(existing.status)) {
      throw new AppError(
        400,
        'INVALID_STATE_TRANSITION',
        `Porudžbinu u statusu '${existing.status}' nije moguće otkazati. Otkazivanje je dozvoljeno samo pre plaćanja ('ordered').`
      );
    }
    const updated = this.orderRepo.updateStatus(existing.id, 'canceled', new Date().toISOString());
    if (!updated) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Porudžbina sa unetim kodom nije pronađena.');
    }
    return toTrackedOrderDto(updated);
  }

  markOrderPaid(id: number, paymentReference: string): TrackedOrderDto {
    const existing = this.orderRepo.findById(id);
    if (!existing) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Porudžbina nije pronađena.');
    }
    // Idempotent if already paid
    if (existing.status === 'paid') {
      return toTrackedOrderDto(existing);
    }
    if (!canTransitionOrderStatus(existing.status, 'paid')) {
      throw new AppError(
        400,
        'INVALID_STATE_TRANSITION',
        `Nedozvoljen prelaz statusa iz '${existing.status}' u 'paid'.`
      );
    }
    const updated = this.orderRepo.markPaid(id, paymentReference, new Date().toISOString());
    if (!updated) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Porudžbina nije pronađena.');
    }
    return toTrackedOrderDto(updated);
  }

  listStaffOrders(statusFilter?: OrderStatus): StaffOrderDto[] {
    return this.orderRepo.listAll(statusFilter).map(toStaffOrderDto);
  }

  getStaffOrder(id: number): StaffOrderDto {
    const row = this.orderRepo.findById(id);
    if (!row) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Porudžbina nije pronađena.');
    }
    return toStaffOrderDto(row);
  }

  getInternalOrder(id: number): {
    id: number;
    trackingCode: string;
    status: OrderStatus;
    totalPriceRsd: number;
  } {
    const row = this.orderRepo.findById(id);
    if (!row) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Porudžbina nije pronađena.');
    }
    return {
      id: row.id,
      trackingCode: row.tracking_code,
      status: row.status,
      totalPriceRsd: row.total_price_rsd
    };
  }

  getInternalOrderByCode(trackingCode: string): {
    id: number;
    trackingCode: string;
    status: OrderStatus;
    totalPriceRsd: number;
  } {
    const normalized = trackingCode.trim().toUpperCase();
    const row = this.orderRepo.findByTrackingCode(normalized);
    if (!row) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Porudžbina sa unetim kodom nije pronađena.');
    }
    return {
      id: row.id,
      trackingCode: row.tracking_code,
      status: row.status,
      totalPriceRsd: row.total_price_rsd
    };
  }

  updateOrderStatus(id: number, targetStatus: OrderStatus): StaffOrderDto {
    const existing = this.orderRepo.findById(id);
    if (!existing) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Porudžbina nije pronađena.');
    }
    if (!canStaffTransitionOrderStatus(existing.status, targetStatus)) {
      throw new AppError(
        400,
        'INVALID_STATE_TRANSITION',
        `Nedozvoljen prelaz statusa radionice iz '${existing.status}' u '${targetStatus}'. Dozvoljeni prelazi: ordered → canceled, paid → created → shipped.`
      );
    }
    const updated = this.orderRepo.updateStatus(id, targetStatus, new Date().toISOString());
    if (!updated) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Porudžbina nije pronađena.');
    }
    return toStaffOrderDto(updated);
  }
}
