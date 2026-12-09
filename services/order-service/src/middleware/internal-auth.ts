import type { NextFunction, Request, Response } from 'express';
import { AppError } from './error-handler.js';

export function requireInternalServiceKey(expectedKey: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const provided = req.header('x-internal-service-key');
    if (!provided || provided !== expectedKey) {
      next(new AppError(401, 'UNAUTHORIZED_SERVICE', 'Neovlašćen interni poziv servisa.'));
      return;
    }
    next();
  };
}
