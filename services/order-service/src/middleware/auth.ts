import type { NextFunction, Request, Response } from 'express';
import type { AuthClient, VerifiedStaffUser } from '../clients/auth.client.js';
import { AppError } from './error-handler.js';

export const STAFF_SESSION_COOKIE = 'bum_staff_session';

export interface AuthenticatedRequest extends Request {
  staffUser?: VerifiedStaffUser;
}

export function requireStaffAuth(authClient: AuthClient) {
  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = req.cookies?.[STAFF_SESSION_COOKIE] as string | undefined;
      if (!token) {
        throw new AppError(401, 'UNAUTHORIZED', 'Potrebna je prijava osoblja radionice.');
      }
      req.staffUser = await authClient.verifySession(token);
      next();
    } catch (err) {
      next(err);
    }
  };
}
