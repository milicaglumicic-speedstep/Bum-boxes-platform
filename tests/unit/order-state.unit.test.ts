import { describe, expect, it } from 'vitest';
import {
  canCancelOrder,
  canStaffTransitionOrderStatus,
  canTransitionOrderStatus,
  getNextOrderStatus,
  isValidOrderStatus
} from '../../services/order-service/src/domain/order-state.js';

describe('order-service sequential state machine (unit)', () => {
  it('validates canonical statuses only', () => {
    expect(isValidOrderStatus('ordered')).toBe(true);
    expect(isValidOrderStatus('paid')).toBe(true);
    expect(isValidOrderStatus('created')).toBe(true);
    expect(isValidOrderStatus('shipped')).toBe(true);
    expect(isValidOrderStatus('canceled')).toBe(true);
    expect(isValidOrderStatus('cancelled')).toBe(false);
    expect(isValidOrderStatus('pending')).toBe(false);
    expect(isValidOrderStatus('in_production')).toBe(false);
  });

  it('allows only strict sequential transitions plus ordered -> canceled', () => {
    expect(canTransitionOrderStatus('ordered', 'paid')).toBe(true);
    expect(canTransitionOrderStatus('ordered', 'canceled')).toBe(true);
    expect(canTransitionOrderStatus('paid', 'created')).toBe(true);
    expect(canTransitionOrderStatus('created', 'shipped')).toBe(true);
    expect(canCancelOrder('ordered')).toBe(true);
    expect(getNextOrderStatus('ordered')).toBe('paid');
    expect(getNextOrderStatus('paid')).toBe('created');
    expect(getNextOrderStatus('created')).toBe('shipped');
    expect(getNextOrderStatus('shipped')).toBeNull();
    expect(getNextOrderStatus('canceled')).toBeNull();
  });

  it('blocks staff ordered -> paid bypass while allowing ordered -> canceled and paid -> created -> shipped', () => {
    expect(canStaffTransitionOrderStatus('ordered', 'paid')).toBe(false);
    expect(canStaffTransitionOrderStatus('ordered', 'canceled')).toBe(true);
    expect(canStaffTransitionOrderStatus('paid', 'created')).toBe(true);
    expect(canStaffTransitionOrderStatus('created', 'shipped')).toBe(true);
  });

  it('rejects skipped, backward, non-ordered cancellation, or transitions out of terminal states', () => {
    expect(canTransitionOrderStatus('ordered', 'created')).toBe(false);
    expect(canTransitionOrderStatus('ordered', 'shipped')).toBe(false);
    expect(canTransitionOrderStatus('paid', 'shipped')).toBe(false);
    expect(canTransitionOrderStatus('shipped', 'created')).toBe(false);
    expect(canTransitionOrderStatus('created', 'paid')).toBe(false);
    expect(canTransitionOrderStatus('paid', 'ordered')).toBe(false);

    for (const status of ['paid', 'created', 'shipped', 'canceled'] as const) {
      expect(canCancelOrder(status)).toBe(false);
      expect(canTransitionOrderStatus(status, 'canceled')).toBe(false);
      expect(canStaffTransitionOrderStatus(status, 'canceled')).toBe(false);
    }

    for (const target of ['ordered', 'paid', 'created', 'shipped', 'canceled'] as const) {
      expect(canTransitionOrderStatus('canceled', target)).toBe(false);
      expect(canStaffTransitionOrderStatus('canceled', target)).toBe(false);
    }
  });
});
