export const QUOTE_STATUSES = ['requested', 'quoted', 'accepted', 'declined'] as const;

export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

const ALLOWED_TRANSITIONS: Record<QuoteStatus, readonly QuoteStatus[]> = {
  requested: ['quoted', 'declined'],
  quoted: ['accepted', 'declined'],
  accepted: [],
  declined: []
};

export function isValidQuoteStatus(value: string): value is QuoteStatus {
  return (QUOTE_STATUSES as readonly string[]).includes(value);
}

export function canTransitionQuoteStatus(current: QuoteStatus, target: QuoteStatus): boolean {
  return ALLOWED_TRANSITIONS[current].includes(target);
}
