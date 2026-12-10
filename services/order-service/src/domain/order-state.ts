export const ORDER_STATUSES = ['ordered', 'paid', 'created', 'shipped', 'canceled'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  ordered: 'paid',
  paid: 'created',
  created: 'shipped',
  shipped: null,
  canceled: null
};

export const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  ordered: ['paid', 'canceled'],
  paid: ['created'],
  created: ['shipped'],
  shipped: [],
  canceled: []
};

// Workshop staff cannot mark unpaid orders as paid; payment-service owns ordered -> paid.
export const STAFF_ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  ordered: ['canceled'],
  paid: ['created'],
  created: ['shipped'],
  shipped: [],
  canceled: []
};

export function isValidOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

export function getNextOrderStatus(current: OrderStatus): OrderStatus | null {
  return NEXT_STATUS[current];
}

export function canTransitionOrderStatus(current: OrderStatus, target: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[current].includes(target);
}

export function canStaffTransitionOrderStatus(current: OrderStatus, target: OrderStatus): boolean {
  return STAFF_ALLOWED_TRANSITIONS[current].includes(target);
}

export function canCancelOrder(current: OrderStatus): boolean {
  return current === 'ordered';
}
