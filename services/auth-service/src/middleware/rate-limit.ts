import type { NextFunction, Request, Response } from 'express';
import { AppError } from './error-handler.js';

interface Bucket {
  count: number;
  resetAt: number;
}

export function createLoginRateLimiter(maxAttempts: number, windowMs: number) {
  const buckets = new Map<string, Bucket>();

  return (req: Request, _res: Response, next: NextFunction): void => {
    const ip = req.ip || 'unknown';
    const email =
      typeof (req.body as { email?: unknown })?.email === 'string'
        ? (req.body as { email: string }).email.trim().toLowerCase()
        : '';
    const key = `${ip}:${email}`;
    const now = Date.now();

    const existing = buckets.get(key);
    if (!existing || now >= existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (existing.count >= maxAttempts) {
      next(
        new AppError(
          429,
          'RATE_LIMITED',
          'Previše pokušaja prijave. Pokušajte ponovo kasnije.'
        )
      );
      return;
    }

    existing.count += 1;
    next();
  };
}
