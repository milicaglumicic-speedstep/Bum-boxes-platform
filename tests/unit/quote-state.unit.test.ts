import { describe, expect, it } from 'vitest';
import {
  canTransitionQuoteStatus,
  isValidQuoteStatus
} from '../../services/order-service/src/domain/quote-state.js';

describe('order-service custom quote state machine (unit)', () => {
  it('validates canonical quote statuses only', () => {
    expect(isValidQuoteStatus('requested')).toBe(true);
    expect(isValidQuoteStatus('quoted')).toBe(true);
    expect(isValidQuoteStatus('accepted')).toBe(true);
    expect(isValidQuoteStatus('declined')).toBe(true);
    expect(isValidQuoteStatus('ordered')).toBe(false);
    expect(isValidQuoteStatus('canceled')).toBe(false);
  });

  it('allows only requested->quoted/declined and quoted->accepted/declined', () => {
    expect(canTransitionQuoteStatus('requested', 'quoted')).toBe(true);
    expect(canTransitionQuoteStatus('requested', 'declined')).toBe(true);
    expect(canTransitionQuoteStatus('quoted', 'accepted')).toBe(true);
    expect(canTransitionQuoteStatus('quoted', 'declined')).toBe(true);
  });

  it('rejects skipping, reversing, or transitioning out of terminal states', () => {
    expect(canTransitionQuoteStatus('requested', 'accepted')).toBe(false);
    expect(canTransitionQuoteStatus('quoted', 'requested')).toBe(false);
    expect(canTransitionQuoteStatus('accepted', 'quoted')).toBe(false);
    expect(canTransitionQuoteStatus('accepted', 'declined')).toBe(false);
    expect(canTransitionQuoteStatus('declined', 'quoted')).toBe(false);
    expect(canTransitionQuoteStatus('declined', 'accepted')).toBe(false);
  });
});
