import { describe, expect, it } from 'vitest';
import {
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
    expect(isValidOrderStatus('pending')).toBe(false);
    expect(isValidOrderStatus('in_production')).toBe(false);
  });

  it('allows only strict sequential transitions ordered -> paid -> created -> shipped', () => {
    expect(canTransitionOrderStatus('ordered', 'paid')).toBe(true);
    expect(canTransitionOrderStatus('paid', 'created')).toBe(true);
    expect(canTransitionOrderStatus('created', 'shipped')).toBe(true);
    expect(getNextOrderStatus('ordered')).toBe('paid');
    expect(getNextOrderStatus('paid')).toBe('created');
    expect(getNextOrderStatus('created')).toBe('shipped');
    expect(getNextOrderStatus('shipped')).toBeNull();
  });

  it('rejects skipped, backward, or terminal transitions', () => {
    expect(canTransitionOrderStatus('ordered', 'created')).toBe(false);
    expect(canTransitionOrderStatus('ordered', 'shipped')).toBe(false);
    expect(canTransitionOrderStatus('paid', 'shipped')).toBe(false);
    expect(canTransitionOrderStatus('shipped', 'created')).toBe(false);
    expect(canTransitionOrderStatus('created', 'paid')).toBe(false);
    expect(canTransitionOrderStatus('paid', 'ordered')).toBe(false);
  });
});
