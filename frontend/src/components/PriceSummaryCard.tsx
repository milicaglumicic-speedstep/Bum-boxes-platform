import type { PriceQuoteResponse } from '../api/client';

export function formatRsd(amount: number): string {
  return `${amount.toLocaleString('sr-RS')} RSD`;
}

interface PriceSummaryCardProps {
  quote: PriceQuoteResponse | null;
  loading: boolean;
  isCustom?: boolean;
}

export function PriceSummaryCard({ quote, loading, isCustom = false }: PriceSummaryCardProps) {
  return (
    <aside className="card" style={{ position: 'sticky', top: '5.5rem' }}>
      <h2 className="heading-serif" style={{ fontSize: '1.3rem', marginBottom: '1rem' }}>
        Pregled cene
      </h2>
      {isCustom ? (
        <div data-testid="live-total-price">
          <span className="badge" style={{ marginBottom: '0.6rem' }}>
            CENA NA UPIT
          </span>
          <p className="text-muted" style={{ margin: '0.25rem 0 0' }}>
            Za prilagođene dimenzije (6–30 cm), radionica određuje tačnu cenu u RSD nakon pregleda
            zahteva i šalje vam direktan link za plaćanje.
          </p>
        </div>
      ) : (
        <>
          {loading && <p className="text-muted">Računanje cene...</p>}
          {!loading && quote && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="text-muted">Osnovna BUM kutija</span>
                <span>{formatRsd(quote.breakdown.baseBoxRsd)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="text-muted">Punjenje stranica</span>
                <span>{formatRsd(quote.breakdown.sideFillingRsd)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="text-muted">Centralni poklon</span>
                <span>{formatRsd(quote.breakdown.centerGiftRsd)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="text-muted">Cena po komadu</span>
                <strong>{formatRsd(quote.unitPriceRsd)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="text-muted">Količina</span>
                <span>× {quote.breakdown.quantity}</span>
              </div>
              <hr
                style={{
                  border: 0,
                  borderTop: '1px solid rgba(223,186,104,0.28)',
                  margin: '0.5rem 0'
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontWeight: 600 }}>Ukupno</span>
                <strong
                  data-testid="live-total-price"
                  style={{ fontSize: '1.45rem', color: 'var(--gold-light)' }}
                >
                  {formatRsd(quote.totalPriceRsd)}
                </strong>
              </div>
              <p className="text-muted" style={{ fontSize: '0.8rem', margin: '0.35rem 0 0' }}>
                Cena po komadu se zaokružuje na najbližih 50 RSD i potvrđuje na serveru prilikom
                naručivanja.
              </p>
            </div>
          )}
          {!loading && !quote && (
            <p className="text-muted" data-testid="live-total-price">
              Popunite sva obavezna polja za obračun cene.
            </p>
          )}
        </>
      )}
    </aside>
  );
}
