import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiClient, ApiClientError, type PaymentStatus } from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';

export function ConfirmationPage() {
  const [params] = useSearchParams();
  const sessionId = params.get('session_id') ?? '';
  const initialTracking = params.get('tracking_code') ?? '';
  const initialPaymentStatus = (params.get('payment_status') as PaymentStatus | null) ?? null;
  const queryOutcome = params.get('outcome') as 'canceled' | null;

  const [trackingCode, setTrackingCode] = useState(initialTracking);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | null>(initialPaymentStatus);
  const [loading, setLoading] = useState(!initialPaymentStatus && Boolean(sessionId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialPaymentStatus || !sessionId) return;
    setLoading(true);
    apiClient
      .confirmPayment(sessionId, queryOutcome === 'canceled' ? 'canceled' : undefined)
      .then((res) => {
        setTrackingCode(res.trackingCode);
        setPaymentStatus(res.paymentStatus);
      })
      .catch((err) => {
        setError(err instanceof ApiClientError ? err.message : 'Nije moguće potvrditi plaćanje.');
      })
      .finally(() => setLoading(false));
  }, [initialPaymentStatus, queryOutcome, sessionId]);

  return (
    <section className="card" style={{ maxWidth: '640px', margin: '0 auto', textAlign: 'center' }}>
      {loading && <p className="text-muted">Provera statusa plaćanja...</p>}
      <ErrorBanner message={error} />

      {!loading && paymentStatus === 'paid' && (
        <>
          <div className="success-banner">
            <strong>Plaćeno! Vaša BUM Kutija je uspešno poručena.</strong>
          </div>
          <h1 className="heading-display" style={{ fontSize: '1.75rem' }}>
            Hvala na porudžbini
          </h1>
          <p className="text-muted">Sačuvajte ovaj kod za praćenje izrade i slanja vaše kutije:</p>
          <div
            data-testid="tracking-code"
            style={{
              fontSize: '1.7rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: 'var(--gold-light)',
              padding: '0.9rem',
              borderRadius: '12px',
              border: '1px solid var(--gold)',
              background: 'rgba(223, 186, 104, 0.12)',
              margin: '1rem 0 1.5rem'
            }}
          >
            {trackingCode}
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to={`/prati?code=${encodeURIComponent(trackingCode)}`} className="btn btn-primary">
              Prati porudžbinu →
            </Link>
            <Link to="/" className="btn btn-secondary">
              Nazad na početnu
            </Link>
          </div>
        </>
      )}

      {!loading && paymentStatus && paymentStatus !== 'paid' && (
        <>
          <div className="error-banner">
            <strong>
              {paymentStatus === 'canceled'
                ? 'Plaćanje je otkazano. Porudžbina nije plaćena.'
                : 'Plaćanje nije uspelo. Kartica je odbijena.'}
            </strong>
          </div>
          <p className="text-muted">
            Vaša konfiguracija kutije je sačuvana. Možete se vratiti i pokušati ponovo.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', marginTop: '1.25rem' }}>
            <Link to="/placanje" className="btn btn-primary">
              Pokušaj ponovo
            </Link>
            <Link to="/konfigurator" className="btn btn-secondary">
              Nazad na konfigurator
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
