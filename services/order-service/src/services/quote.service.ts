import crypto from 'node:crypto';
import { canTransitionQuoteStatus, type QuoteStatus } from '../domain/quote-state.js';
import { AppError } from '../middleware/error-handler.js';
import type { OrderRepository } from '../repositories/order.repository.js';
import type { CustomQuoteRow, QuoteRepository } from '../repositories/quote.repository.js';
import type { BoxConfigurationInput } from '../validation/box-config.schema.js';
import type { CreateQuoteInput } from '../validation/quote.schema.js';

export interface PublicCustomQuoteDto {
  quoteCode: string;
  status: QuoteStatus;
  boxConfig: BoxConfigurationInput;
  quantity: number;
  quotedUnitPriceRsd: number | null;
  quotedTotalPriceRsd: number | null;
  workshopNote: string | null;
  orderTrackingCode: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffCustomQuoteDto extends PublicCustomQuoteDto {
  id: number;
  orderId: number | null;
  customer: {
    name: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    postalCode: string;
  };
}

function generateQuoteCode(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
  return `QT-${year}-${suffix}`;
}

function generateTrackingCode(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
  return `BUM-${year}-${suffix}`;
}

export function toPublicCustomQuoteDto(row: CustomQuoteRow): PublicCustomQuoteDto {
  return {
    quoteCode: row.quote_code,
    status: row.status,
    boxConfig: JSON.parse(row.box_config_json) as BoxConfigurationInput,
    quantity: row.quantity,
    quotedUnitPriceRsd: row.quoted_unit_price_rsd,
    quotedTotalPriceRsd: row.quoted_total_price_rsd,
    workshopNote: row.workshop_note,
    orderTrackingCode: row.order_tracking_code,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function toStaffCustomQuoteDto(row: CustomQuoteRow): StaffCustomQuoteDto {
  return {
    ...toPublicCustomQuoteDto(row),
    id: row.id,
    orderId: row.order_id,
    customer: {
      name: row.customer_name,
      phone: row.customer_phone,
      email: row.customer_email,
      address: row.delivery_address,
      city: row.delivery_city,
      postalCode: row.delivery_postal_code
    }
  };
}

export class QuoteService {
  constructor(
    private readonly quoteRepo: QuoteRepository,
    private readonly orderRepo: OrderRepository
  ) {}

  createQuote(input: CreateQuoteInput): PublicCustomQuoteDto {
    const now = new Date().toISOString();
    let quoteCode = generateQuoteCode();
    while (this.quoteRepo.findByCode(quoteCode)) {
      quoteCode = generateQuoteCode();
    }

    const row = this.quoteRepo.create({
      quoteCode,
      customerName: input.customer.name,
      customerPhone: input.customer.phone,
      customerEmail: input.customer.email,
      deliveryAddress: input.customer.address,
      deliveryCity: input.customer.city,
      deliveryPostalCode: input.customer.postalCode,
      boxConfigJson: JSON.stringify(input.boxConfig),
      quantity: input.boxConfig.quantity,
      now
    });

    return toPublicCustomQuoteDto(row);
  }

  getPublicQuote(quoteCode: string): PublicCustomQuoteDto {
    const normalized = quoteCode.trim().toUpperCase();
    const row = this.quoteRepo.findByCode(normalized);
    if (!row) {
      throw new AppError(404, 'QUOTE_NOT_FOUND', 'Ponuda sa unetim kodom nije pronađena.');
    }
    return toPublicCustomQuoteDto(row);
  }

  listStaffQuotes(statusFilter?: QuoteStatus): StaffCustomQuoteDto[] {
    return this.quoteRepo.listAll(statusFilter).map(toStaffCustomQuoteDto);
  }

  staffQuotePrice(
    id: number,
    unitPriceRsd: number,
    workshopNote?: string
  ): StaffCustomQuoteDto {
    const existing = this.quoteRepo.findById(id);
    if (!existing) {
      throw new AppError(404, 'QUOTE_NOT_FOUND', 'Ponuda nije pronađena.');
    }
    if (!canTransitionQuoteStatus(existing.status, 'quoted')) {
      throw new AppError(
        400,
        'INVALID_QUOTE_TRANSITION',
        `Nije moguće odrediti cenu za ponudu u statusu '${existing.status}'.`
      );
    }

    const totalPriceRsd = unitPriceRsd * existing.quantity;
    const updated = this.quoteRepo.setQuotedPrice(
      id,
      unitPriceRsd,
      totalPriceRsd,
      workshopNote?.trim() || null,
      new Date().toISOString()
    );
    if (!updated) {
      throw new AppError(404, 'QUOTE_NOT_FOUND', 'Ponuda nije pronađena.');
    }
    return toStaffCustomQuoteDto(updated);
  }

  staffDeclineQuote(id: number, workshopNote?: string): StaffCustomQuoteDto {
    const existing = this.quoteRepo.findById(id);
    if (!existing) {
      throw new AppError(404, 'QUOTE_NOT_FOUND', 'Ponuda nije pronađena.');
    }
    if (!canTransitionQuoteStatus(existing.status, 'declined')) {
      throw new AppError(
        400,
        'INVALID_QUOTE_TRANSITION',
        `Nije moguće odbiti ponudu u statusu '${existing.status}'.`
      );
    }
    const updated = this.quoteRepo.markDeclined(
      id,
      workshopNote?.trim() || null,
      new Date().toISOString()
    );
    if (!updated) {
      throw new AppError(404, 'QUOTE_NOT_FOUND', 'Ponuda nije pronađena.');
    }
    return toStaffCustomQuoteDto(updated);
  }

  customerDeclineQuote(quoteCode: string): PublicCustomQuoteDto {
    const normalized = quoteCode.trim().toUpperCase();
    const existing = this.quoteRepo.findByCode(normalized);
    if (!existing) {
      throw new AppError(404, 'QUOTE_NOT_FOUND', 'Ponuda sa unetim kodom nije pronađena.');
    }
    if (existing.status !== 'quoted' || !canTransitionQuoteStatus(existing.status, 'declined')) {
      throw new AppError(
        400,
        'INVALID_QUOTE_TRANSITION',
        `Kupac može odbiti samo ponudu u statusu 'quoted' (trenutni status: '${existing.status}').`
      );
    }
    const updated = this.quoteRepo.markDeclined(existing.id, null, new Date().toISOString());
    if (!updated) {
      throw new AppError(404, 'QUOTE_NOT_FOUND', 'Ponuda nije pronađena.');
    }
    return toPublicCustomQuoteDto(updated);
  }

  customerAcceptQuote(quoteCode: string): {
    quote: PublicCustomQuoteDto;
    order: {
      id: number;
      trackingCode: string;
      status: 'ordered';
      unitPriceRsd: number;
      totalPriceRsd: number;
    };
  } {
    const normalized = quoteCode.trim().toUpperCase();
    const existing = this.quoteRepo.findByCode(normalized);
    if (!existing) {
      throw new AppError(404, 'QUOTE_NOT_FOUND', 'Ponuda sa unetim kodom nije pronađena.');
    }
    if (!canTransitionQuoteStatus(existing.status, 'accepted')) {
      throw new AppError(
        400,
        'INVALID_QUOTE_TRANSITION',
        `Ponudu u statusu '${existing.status}' nije moguće prihvatiti.`
      );
    }

    let trackingCode = generateTrackingCode();
    while (this.orderRepo.findByTrackingCode(trackingCode)) {
      trackingCode = generateTrackingCode();
    }

    const boxConfig = JSON.parse(existing.box_config_json) as BoxConfigurationInput;
    const result = this.quoteRepo.acceptAndCreateOrder({
      quoteId: existing.id,
      trackingCode,
      note: boxConfig.note ?? null,
      now: new Date().toISOString()
    });

    if (!result) {
      throw new AppError(
        400,
        'INVALID_QUOTE_TRANSITION',
        'Ponuda više nije dostupna za prihvatanje.'
      );
    }

    return {
      quote: toPublicCustomQuoteDto(result.quote),
      order: {
        id: result.order.id,
        trackingCode: result.order.tracking_code,
        status: 'ordered',
        unitPriceRsd: result.order.unit_price_rsd,
        totalPriceRsd: result.order.total_price_rsd
      }
    };
  }
}
