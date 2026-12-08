import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiClient, ApiClientError } from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatRsd } from '../components/PriceSummaryCard';

export function SandboxPayPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const sessionId = params.get('session_id') ?? '';
  const trackingCode = params.get('tracking_code') ?? '';
  const amountRsd = Number(params.get('amount_rsd') ?? 0);

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOutcome = async (outcome: 'paid' | 'failed' | 'canceled') => {
    if (!sessionId) {
      setError('Nedostaje ID sesije plaćanja.');
      return;
    }
    setProcessing(true);
    setError(null);
    try {
      const result = await apiClient.confirmPayment(sessionId, outcome);
      navigate(
        `/potvrda?session_id=${encodeURIComponent(result.paymentSessionId)}&tracking_code=${encodeURIComponent(result.trackingCode)}&payment_status=${encodeURIComponent(result.paymentStatus)}`
      );
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Greška pri obradi plaćanja.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <section className="card" style={{ maxWidth: '580px', margin: '0 auto' }}>
      <span className="badge" style={{ marginBottom: '0.75rem' }}>
        SANDBOX / TEST MODE PLAĆANJE
      </span>
      <h1 className="heading-display" style={{ fontSize: '1.6rem' }}>
        Online kartično plaćanje
      </h1>
      <p className="text-muted">
        Porudžbina: <strong>{trackingCode}</strong>
      </p>
      <p style={{ fontSize: '1.45rem', color: 'var(--gold-light)', marginBottom: '1.5rem' }}>
        Iznos za naplatu: <strong>{formatRsd(amountRsd)}</strong>
      </p>

      <ErrorBanner message={error} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={processing}
          onClick={() => handleOutcome('paid')}
        >
          Potvrdi plaćanje karticom (Test uspeh)
        </button>
        <button
          type="button"
          className="btn btn-danger"
          disabled={processing}
          onClick={() => handleOutcome('failed')}
        >
          Simuliraj odbijenu karticu
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={processing}
          onClick={() => handleOutcome('canceled')}
        >
          Otkaži plaćanje
        </button>
      </div>
    </section>
  );
}
