import { Router } from 'express';
import { requireInternalServiceKey } from '../middleware/internal-auth.js';
import { createLoginRateLimiter } from '../middleware/rate-limit.js';
import { validateBody } from '../middleware/validate.js';
import { AuthService, STAFF_SESSION_COOKIE } from '../services/auth.service.js';
import {
  staffLoginSchema,
  verifyTokenSchema,
  type StaffLoginInput,
  type VerifyTokenInput
} from '../validation/auth.schema.js';

export function createAuthRouter(
  authService: AuthService,
  internalServiceKey: string,
  rateLimit: { maxAttempts: number; windowMs: number } = { maxAttempts: 10, windowMs: 15 * 60 * 1000 }
): Router {
  const router = Router();
  const loginLimiter = createLoginRateLimiter(rateLimit.maxAttempts, rateLimit.windowMs);

  router.post(
    '/staff/auth/login',
    loginLimiter,
    validateBody(staffLoginSchema),
    (req, res, next) => {
    try {
      const { email, password } = req.body as StaffLoginInput;
      const result = authService.login(email, password);
      res.cookie(STAFF_SESSION_COOKIE, result.token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: result.maxAgeMs
      });
      res.status(200).json({ user: result.user });
    } catch (err) {
      next(err);
    }
  });

  router.post('/staff/auth/logout', (req, res) => {
    const token = req.cookies?.[STAFF_SESSION_COOKIE] as string | undefined;
    authService.logout(token);
    res.clearCookie(STAFF_SESSION_COOKIE, { path: '/' });
    res.status(200).json({ message: 'Uspešno ste se odjavili.' });
  });

  router.get('/staff/auth/me', (req, res, next) => {
    try {
      const token = req.cookies?.[STAFF_SESSION_COOKIE] as string | undefined;
      const user = authService.verifyToken(token);
      res.status(200).json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/staff/auth/verify',
    requireInternalServiceKey(internalServiceKey),
    validateBody(verifyTokenSchema),
    (req, res, next) => {
      try {
        const { token } = req.body as VerifyTokenInput;
        const user = authService.verifyToken(token);
        res.status(200).json({ user });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
