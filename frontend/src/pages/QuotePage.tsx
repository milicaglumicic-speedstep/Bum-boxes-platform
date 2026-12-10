import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiClient, ApiClientError, type PublicCustomQuote } from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatRsd } from '../components/PriceSummaryCard';

export function QuotePage() {
  const { quoteCode = '' } = useParams();
  const navigate = useNavigate();

  const [quote, setQuote] = useState<PublicCustomQuote | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmingDecline, setConfirmingDecline] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!quoteCode) {
      setError('Nedostaje kod ponude.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setConfirmingDecline(false);
    apiClient
      .getPublicQuote(quoteCode)
      .then(setQuote)
      .catch((err) => {
        setError(err instanceof ApiClientError ? err.message : 'Ponuda nije pronađena.');
      })
      .finally(() => setLoading(false));
  }, [quoteCode]);

  const handleAcceptAndPay = async () => {
    if (!quote) return;
    setBusy(true);
    setError(null);
    try {
      const accepted = await apiClient.acceptQuote(quote.quoteCode);
      setQuote(accepted.quote);
      const session = await apiClient.createPaymentSession({ orderId: accepted.order.id });
      if (session.provider === 'mock') {
        const url = new URL(session.checkoutUrl);
        navigate(`${url.pathname}${url.search}`);
      } else {
        window.location.href = session.checkoutUrl;
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Nije moguće prihvatiti ponudu.');
    } finally {
      setBusy(false);
    }
  };

  const handleDecline = async () => {
    if (!quote) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await apiClient.declineQuote(quote.quoteCode);
      setQuote(updated);
      setConfirmingDecline(false);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Nije moguće odbiti ponudu.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <section className="card" style={{ maxWidth: '680px', margin: '0 auto' }}>
        <p className="text-muted">Učitavanje ponude...</p>
      </section>
    );
  }

  return (
    <section className="card" style={{ maxWidth: '680px', margin: '0 auto' }}>
      <ErrorBanner message={error} />

      {quote && (
        <>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.75rem',
              marginBottom: '1rem'
            }}
          >
            <h1 className="heading-display" style={{ fontSize: '1.6rem', margin: 0 }}>
              Ponuda {quote.quoteCode}
            </h1>
            <span className="badge" data-testid="quote-status">
              Status: {quote.status}
            </span>
          </div>

          <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
            <div>
              <h2 className="heading-serif" style={{ fontSize: '1.05rem' }}>
                Prilagođena kutija
              </h2>
              {quote.boxConfig.customDimensions && (
                <p className="text-muted" style={{ margin: '0.25rem 0' }}>
                  Dimenzije:{' '}
                  <strong>
                    {quote.boxConfig.customDimensions.lengthCm} ×{' '}
                    {quote.boxConfig.customDimensions.widthCm} ×{' '}
                    {quote.boxConfig.customDimensions.heightCm} cm
                  </strong>
                </p>
              )}
              <p className="text-muted" style={{ margin: '0.25rem 0' }}>
                Boja: <strong>{quote.boxConfig.primaryColor}</strong>
              </p>
              <p className="text-muted" style={{ margin: '0.25rem 0' }}>
                Količina: <strong>{quote.quantity}</strong>
              </p>
            </div>

            <div>
              <h2 className="heading-serif" style={{ fontSize: '1.05rem' }}>
                Cena radionice
              </h2>
              {quote.quotedTotalPriceRsd !== null ? (
                <>
                  <p
                    data-testid="quoted-total-price"
                    style={{ fontSize: '1.45rem', color: 'var(--gold-light)', margin: '0.25rem 0' }}
                  >
                    <strong>{formatRsd(quote.quotedTotalPriceRsd)}</strong>
                  </p>
                  {quote.quotedUnitPriceRsd !== null && (
                    <p className="text-muted" style={{ margin: 0, fontSize: '0.85rem' }}>
                      ({formatRsd(quote.quotedUnitPriceRsd)} po komadu)
                    </p>
                  )}
                </>
              ) : (
                <p className="text-muted">Čeka se procena radionice...</p>
              )}
            </div>
          </div>

          {quote.workshopNote && (
            <div
              style={{
                padding: '0.85rem 1rem',
                borderRadius: '10px',
                border: '1px solid var(--gold-dim)',
                background: 'rgba(223, 186, 104, 0.08)',
                marginBottom: '1.25rem'
              }}
            >
              <strong>Napomena radionice:</strong> {quote.workshopNote}
            </div>
          )}

          {quote.status === 'requested' && (
            <p className="text-muted">
              Vaš zahtev je u obradi. Osvežite ovu stranicu nakon što radionica potvrdi cenu.
            </p>
          )}

          {quote.status === 'quoted' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={handleAcceptAndPay}
                >
                  {busy ? 'Kreiranje porudžbine...' : 'Prihvati i plati →'}
                </button>
                {!confirmingDecline && (
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={busy}
                    onClick={() => setConfirmingDecline(true)}
                  >
                    Odbij ponudu
                  </button>
                )}
              </div>
              {confirmingDecline && (
                <div
                  role="region"
                  aria-label="Potvrda odbijanja ponude"
                  style={{
                    display: 'flex',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.75rem 1rem',
                    borderRadius: '10px',
                    border: '1px solid rgba(240, 106, 106, 0.45)',
                    background: 'rgba(240, 106, 106, 0.08)'
                  }}
                >
                  <span>Da li ste sigurni da želite da odbijete ovu ponudu?</span>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={busy}
                      onClick={handleDecline}
                    >
                      Potvrdi odbijanje
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busy}
                      onClick={() => setConfirmingDecline(false)}
                    >
                      Odustani
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {quote.status === 'accepted' && quote.orderTrackingCode && (
            <div className="success-banner">
              <strong>Ponuda je prihvaćena!</strong> Kreirana porudžbina:{' '}
              <Link to={`/prati?code=${encodeURIComponent(quote.orderTrackingCode)}`}>
                {quote.orderTrackingCode}
              </Link>
            </div>
          )}

          {quote.status === 'declined' && (
            <p className="text-muted">Ova ponuda je odbijena i više nije aktivna.</p>
          )}
        </>
      )}
    </section>
  );
}
