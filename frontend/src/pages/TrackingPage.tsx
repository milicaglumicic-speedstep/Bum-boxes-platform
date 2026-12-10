import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiClient, ApiClientError, type TrackedOrder } from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatRsd } from '../components/PriceSummaryCard';
import { StatusStepper } from '../components/StatusStepper';

export function TrackingPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const initialCode = params.get('code') ?? '';

  const [code, setCode] = useState(initialCode);
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [paying, setPaying] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const performLookup = async (rawCode: string) => {
    const trimmed = rawCode.trim();
    if (!trimmed) {
      setOrder(null);
      setConfirmingCancel(false);
      setError('Unesite kod za praćenje porudžbine (npr. BUM-2026-AB12CD).');
      return;
    }
    setLoading(true);
    setError(null);
    setConfirmingCancel(false);
    try {
      const found = await apiClient.trackOrder(trimmed);
      setOrder(found);
    } catch (err) {
      setOrder(null);
      setError(err instanceof ApiClientError ? err.message : 'Porudžbina nije pronađena.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      void performLookup(initialCode);
    }
  }, [initialCode]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setParams(code.trim() ? { code: code.trim() } : {});
    void performLookup(code);
  };

  const handlePayOrder = async () => {
    if (!order) return;
    setPaying(true);
    setError(null);
    try {
      const session = await apiClient.createPaymentSession({ trackingCode: order.trackingCode });
      if (session.provider === 'mock') {
        const url = new URL(session.checkoutUrl);
        navigate(`${url.pathname}${url.search}`);
      } else {
        window.location.href = session.checkoutUrl;
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Nije moguće pokrenuti plaćanje.');
      setPaying(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!order) return;
    setCanceling(true);
    setError(null);
    try {
      const updated = await apiClient.cancelTrackedOrder(order.trackingCode);
      setOrder(updated);
      setConfirmingCancel(false);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Nije moguće otkazati porudžbinu.');
    } finally {
      setCanceling(false);
    }
  };

  return (
    <div style={{ maxWidth: '760px', margin: '0 auto' }}>
      <h1 className="heading-display" style={{ fontSize: '1.85rem' }}>
        Prati svoju porudžbinu
      </h1>
      <p className="text-muted" style={{ marginTop: 0, marginBottom: '1.5rem' }}>
        Unesi svoj jedinstveni kod za praćenje i proveri u kojoj fazi se nalazi tvoja BUM Kutija.
      </p>

      <form className="card" onSubmit={handleSubmit} style={{ marginBottom: '1.5rem' }} noValidate>
        <div className="form-group">
          <label className="form-label" htmlFor="tracking-input">
            Kod za praćenje
          </label>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <input
              id="tracking-input"
              className="input"
              style={{ flex: 1, minWidth: '220px' }}
              type="text"
              placeholder="BUM-2026-AB12CD"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Pretraga...' : 'Pronađi porudžbinu'}
            </button>
          </div>
        </div>
      </form>

      <ErrorBanner message={error} />

      {order && (
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h2 className="heading-serif" style={{ fontSize: '1.4rem' }}>
                Porudžbina {order.trackingCode}
              </h2>
              <p className="text-muted" style={{ margin: 0, fontSize: '0.85rem' }}>
                Poslednje ažuriranje: {new Date(order.updatedAt).toLocaleString('sr-RS')}
              </p>
            </div>
            <span className="badge" data-testid="tracked-status">
              Status: {order.status}
            </span>
          </div>

          <StatusStepper status={order.status} />

          {order.status === 'ordered' && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                padding: '0.9rem 1rem',
                marginBottom: '1rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--gold-dim)',
                background: 'rgba(223, 186, 104, 0.08)'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  gap: '0.75rem',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <span className="text-muted">Porudžbina čeka online plaćanje.</span>
                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handlePayOrder}
                    disabled={paying || canceling}
                  >
                    {paying ? 'Pokretanje plaćanja...' : 'Plati porudžbinu'}
                  </button>
                  {!confirmingCancel && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => setConfirmingCancel(true)}
                      disabled={paying || canceling}
                    >
                      Otkaži porudžbinu
                    </button>
                  )}
                </div>
              </div>
              {confirmingCancel && (
                <div
                  role="region"
                  aria-label="Potvrda otkazivanja porudžbine"
                  style={{
                    display: 'flex',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.75rem',
                    borderTop: '1px solid rgba(240, 106, 106, 0.35)'
                  }}
                >
                  <span>Da li ste sigurni da želite da otkažete ovu neplaćenu porudžbinu?</span>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={handleConfirmCancel}
                      disabled={canceling}
                    >
                      {canceling ? 'Otkazivanje...' : 'Potvrdi otkazivanje'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setConfirmingCancel(false)}
                      disabled={canceling}
                    >
                      Odustani
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid-2" style={{ marginTop: '1rem' }}>
            <div>
              <h3 className="heading-serif" style={{ fontSize: '1.05rem' }}>
                Specifikacija kutije
              </h3>
              <p className="text-muted" style={{ margin: '0.25rem 0' }}>
                Veličina: <strong>{order.boxConfig.sizePreset}</strong>
              </p>
              <p className="text-muted" style={{ margin: '0.25rem 0' }}>
                Boja:{' '}
                <strong>
                  {order.boxConfig.primaryColor}
                  {order.boxConfig.colorMode === 'two_tone' && order.boxConfig.secondaryColor
                    ? ` + ${order.boxConfig.secondaryColor}`
                    : ''}
                </strong>
              </p>
              <p className="text-muted" style={{ margin: '0.25rem 0' }}>
                Mehanizam: <strong>{order.boxConfig.mechanism}</strong>
              </p>
            </div>
            <div>
              <h3 className="heading-serif" style={{ fontSize: '1.05rem' }}>
                Iznos
              </h3>
              <p className="text-muted" style={{ margin: '0.25rem 0' }}>
                Količina: <strong>{order.quantity}</strong>
              </p>
              <p style={{ fontSize: '1.3rem', color: 'var(--gold-light)', margin: '0.25rem 0' }}>
                <strong>{formatRsd(order.totalPriceRsd)}</strong>
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
