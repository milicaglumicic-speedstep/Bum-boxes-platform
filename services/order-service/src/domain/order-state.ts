export const ORDER_STATUSES = ['ordered', 'paid', 'created', 'shipped'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  ordered: 'paid',
  paid: 'created',
  created: 'shipped',
  shipped: null
};

export function isValidOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

export function getNextOrderStatus(current: OrderStatus): OrderStatus | null {
  return NEXT_STATUS[current];
}

export function canTransitionOrderStatus(current: OrderStatus, target: OrderStatus): boolean {
  return NEXT_STATUS[current] === target;
}
