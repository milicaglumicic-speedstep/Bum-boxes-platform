export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: ApiErrorDetail[];

  constructor(status: number, code: string, message: string, details?: ApiErrorDetail[]) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type OrderStatus = 'ordered' | 'paid' | 'created' | 'shipped' | 'canceled';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'canceled';

export interface BoxConfiguration {
  sizePreset: 'standard' | 'large' | 'custom';
  customDimensions?: {
    lengthCm: number;
    widthCm: number;
    heightCm: number;
  };
  colorMode: 'single' | 'two_tone';
  primaryColor: string;
  secondaryColor?: string;
  mechanism: 'popup_cubes' | 'flying_butterflies' | 'combo';
  sideFillingType: 'sweets' | 'decor_2d';
  sideSweetId?: string;
  sideDecorDescription?: string;
  centerGiftType: 'sweets' | 'cosmetics_combo' | 'personalized';
  centerSweetId?: string;
  centerCustomDescription?: string;
  quantity: number;
  note?: string;
}

export interface CustomerDetails {
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  postalCode: string;
}

export interface CatalogResponse {
  sweets: Array<{
    id: string;
    name: string;
    pricePerKgRsd: number;
    weightGrams: number;
  }>;
  sizePresets: Array<{
    id: 'standard' | 'large' | 'custom';
    label: string;
    description: string;
  }>;
  mechanisms: Array<{
    id: 'popup_cubes' | 'flying_butterflies' | 'combo';
    label: string;
  }>;
  colorPresets: string[];
  pricingRules: Record<string, number>;
}

export interface PriceQuoteResponse {
  unitPriceRsd: number;
  totalPriceRsd: number;
  currency: 'RSD';
  breakdown: {
    baseBoxRsd: number;
    sideFillingRsd: number;
    centerGiftRsd: number;
    rawUnitRsd: number;
    quantity: number;
  };
}

export interface CreatedOrderResponse {
  id: number;
  trackingCode: string;
  status: 'ordered';
  unitPriceRsd: number;
  totalPriceRsd: number;
}

export interface PaymentSessionResponse {
  paymentSessionId: string;
  checkoutUrl: string;
  status: PaymentStatus;
  provider: 'stripe' | 'mock';
}

export interface PaymentConfirmResponse {
  paymentSessionId: string;
  trackingCode: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
}

export interface TrackedOrder {
  trackingCode: string;
  status: OrderStatus;
  boxConfig: BoxConfiguration;
  quantity: number;
  unitPriceRsd: number;
  totalPriceRsd: number;
  createdAt: string;
  updatedAt: string;
}

export interface StaffOrder extends TrackedOrder {
  id: number;
  customer: CustomerDetails;
  paymentReference: string | null;
  note: string | null;
}

export interface StaffUser {
  id: number;
  email: string;
  displayName: string;
}

export type QuoteStatus = 'requested' | 'quoted' | 'accepted' | 'declined';

export interface PublicCustomQuote {
  quoteCode: string;
  status: QuoteStatus;
  boxConfig: BoxConfiguration;
  quantity: number;
  quotedUnitPriceRsd: number | null;
  quotedTotalPriceRsd: number | null;
  workshopNote: string | null;
  orderTrackingCode: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffCustomQuote extends PublicCustomQuote {
  id: number;
  orderId: number | null;
  customer: CustomerDetails;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {})
    },
    ...init
  });

  const text = await response.text();
  const data = text ? (JSON.parse(text) as unknown) : null;

  if (!response.ok) {
    const errPayload = data as ApiErrorPayload | null;
    throw new ApiClientError(
      response.status,
      errPayload?.error?.code ?? 'HTTP_ERROR',
      errPayload?.error?.message ?? 'Zahtev nije uspeo.',
      errPayload?.error?.details
    );
  }

  return data as T;
}

export const apiClient = {
  getCatalog: () => request<CatalogResponse>('/api/catalog'),
  getPriceQuote: (boxConfig: BoxConfiguration) =>
    request<PriceQuoteResponse>('/api/pricing/quote', {
      method: 'POST',
      body: JSON.stringify(boxConfig)
    }),
  createOrder: (boxConfig: BoxConfiguration, customer: CustomerDetails) =>
    request<CreatedOrderResponse>('/api/orders', {
      method: 'POST',
      body: JSON.stringify({ boxConfig, customer })
    }),
  createPaymentSession: (input: {
    orderId?: number;
    trackingCode?: string;
    amountRsd?: number;
  }) =>
    request<PaymentSessionResponse>('/api/payments/sessions', {
      method: 'POST',
      body: JSON.stringify({
        ...(input.orderId !== undefined ? { orderId: input.orderId } : {}),
        ...(input.trackingCode !== undefined ? { trackingCode: input.trackingCode } : {}),
        ...(input.amountRsd !== undefined ? { amountRsd: input.amountRsd } : {})
      })
    }),
  confirmPayment: (paymentSessionId: string, outcome?: 'paid' | 'failed' | 'canceled') =>
    request<PaymentConfirmResponse>('/api/payments/confirm', {
      method: 'POST',
      body: JSON.stringify({ paymentSessionId, ...(outcome ? { outcome } : {}) })
    }),
  trackOrder: (trackingCode: string) =>
    request<TrackedOrder>(`/api/orders/track/${encodeURIComponent(trackingCode.trim())}`),
  cancelTrackedOrder: (trackingCode: string) =>
    request<TrackedOrder>(`/api/orders/track/${encodeURIComponent(trackingCode.trim())}/cancel`, {
      method: 'POST'
    }),
  staffLogin: (email: string, password: string) =>
    request<{ user: StaffUser }>('/api/staff/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    }),
  staffLogout: () =>
    request<{ message: string }>('/api/staff/auth/logout', {
      method: 'POST'
    }),
  staffMe: () => request<{ user: StaffUser }>('/api/staff/auth/me'),
  listStaffOrders: (status?: OrderStatus) =>
    request<{ orders: StaffOrder[] }>(
      status ? `/api/staff/orders?status=${encodeURIComponent(status)}` : '/api/staff/orders'
    ),
  updateStaffOrderStatus: (id: number, status: OrderStatus) =>
    request<StaffOrder>(`/api/staff/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    }),
  createQuote: (boxConfig: BoxConfiguration, customer: CustomerDetails) =>
    request<PublicCustomQuote>('/api/quotes', {
      method: 'POST',
      body: JSON.stringify({ boxConfig, customer })
    }),
  getPublicQuote: (quoteCode: string) =>
    request<PublicCustomQuote>(`/api/quotes/${encodeURIComponent(quoteCode.trim())}`),
  acceptQuote: (quoteCode: string) =>
    request<{ quote: PublicCustomQuote; order: CreatedOrderResponse }>(
      `/api/quotes/${encodeURIComponent(quoteCode.trim())}/accept`,
      { method: 'POST' }
    ),
  declineQuote: (quoteCode: string) =>
    request<PublicCustomQuote>(`/api/quotes/${encodeURIComponent(quoteCode.trim())}/decline`, {
      method: 'POST'
    }),
  listStaffQuotes: (status?: QuoteStatus) =>
    request<{ quotes: StaffCustomQuote[] }>(
      status ? `/api/staff/quotes?status=${encodeURIComponent(status)}` : '/api/staff/quotes'
    ),
  staffPriceQuote: (id: number, unitPriceRsd: number, workshopNote?: string) =>
    request<StaffCustomQuote>(`/api/staff/quotes/${id}/quote`, {
      method: 'PATCH',
      body: JSON.stringify({ unitPriceRsd, ...(workshopNote?.trim() ? { workshopNote } : {}) })
    }),
  staffDeclineQuote: (id: number, workshopNote?: string) =>
    request<StaffCustomQuote>(`/api/staff/quotes/${id}/decline`, {
      method: 'PATCH',
      body: JSON.stringify(workshopNote?.trim() ? { workshopNote } : {})
    })
};
