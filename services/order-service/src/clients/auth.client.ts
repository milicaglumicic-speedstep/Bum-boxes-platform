import { AppError } from '../middleware/error-handler.js';

export interface VerifiedStaffUser {
  id: number;
  email: string;
  displayName: string;
}

export interface AuthClient {
  verifySession(token: string): Promise<VerifiedStaffUser>;
}

export class HttpAuthClient implements AuthClient {
  constructor(
    private readonly authServiceUrl: string,
    private readonly internalServiceKey: string
  ) {}

  async verifySession(token: string): Promise<VerifiedStaffUser> {
    let response: Response;
    try {
      response = await fetch(`${this.authServiceUrl}/api/staff/auth/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-service-key': this.internalServiceKey
        },
        body: JSON.stringify({ token })
      });
    } catch {
      throw new AppError(503, 'AUTH_UNAVAILABLE', 'Servis za autentifikaciju nije dostupan.');
    }

    if (response.status === 401) {
      throw new AppError(401, 'UNAUTHORIZED', 'Potrebna je prijava osoblja radionice.');
    }

    const payload = (await response.json()) as {
      user?: VerifiedStaffUser;
      error?: { code: string; message: string };
    };

    if (!response.ok || !payload.user) {
      throw new AppError(
        response.status,
        payload.error?.code ?? 'AUTH_ERROR',
        payload.error?.message ?? 'Greška pri proveri sesije.'
      );
    }

    return payload.user;
  }
}
