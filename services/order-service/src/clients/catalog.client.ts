import { AppError } from '../middleware/error-handler.js';
import type { BoxConfigurationInput } from '../validation/box-config.schema.js';

export interface CatalogQuote {
  unitPriceRsd: number;
  totalPriceRsd: number;
  currency: 'RSD';
}

export interface CatalogClient {
  getQuote(boxConfig: BoxConfigurationInput): Promise<CatalogQuote>;
}

export class HttpCatalogClient implements CatalogClient {
  constructor(private readonly baseUrl: string) {}

  async getQuote(boxConfig: BoxConfigurationInput): Promise<CatalogQuote> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/api/pricing/quote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(boxConfig)
      });
    } catch {
      throw new AppError(503, 'CATALOG_UNAVAILABLE', 'Servis za obračun cene trenutno nije dostupan.');
    }

    const payload = (await response.json()) as CatalogQuote & {
      error?: { code: string; message: string; details?: Array<{ field: string; message: string }> };
    };

    if (!response.ok) {
      throw new AppError(
        response.status === 400 ? 400 : 502,
        payload.error?.code ?? 'CATALOG_ERROR',
        payload.error?.message ?? 'Greška pri obračunu cene.',
        payload.error?.details
      );
    }

    return payload;
  }
}
