import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  apiClient,
  ApiClientError,
  type ApiErrorDetail,
  type BoxConfiguration,
  type CustomerDetails,
  type PublicCustomQuote
} from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';
import { useConfigurator } from '../context/ConfiguratorContext';

function cleanCustomPayload(config: BoxConfiguration): BoxConfiguration {
  return {
    sizePreset: 'custom',
    customDimensions: config.customDimensions ?? { lengthCm: 12, widthCm: 12, heightCm: 10 },
    colorMode: config.colorMode,
    primaryColor: config.primaryColor,
    ...(config.colorMode === 'two_tone' ? { secondaryColor: config.secondaryColor } : {}),
    mechanism: config.mechanism,
    sideFillingType: config.sideFillingType,
    ...(config.sideFillingType === 'sweets'
      ? { sideSweetId: config.sideSweetId }
      : { sideDecorDescription: config.sideDecorDescription }),
    centerGiftType: config.centerGiftType,
    ...(config.centerGiftType === 'sweets'
      ? { centerSweetId: config.centerSweetId }
      : config.centerGiftType === 'personalized'
        ? { centerCustomDescription: config.centerCustomDescription }
        : {}),
    quantity: config.quantity,
    ...(config.note?.trim() ? { note: config.note.trim() } : {})
  };
}

export function CustomQuoteRequestPage() {
  const { config } = useConfigurator();
  const [customer, setCustomer] = useState<CustomerDetails>({
    name: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    postalCode: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [submittedQuote, setSubmittedQuote] = useState<PublicCustomQuote | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<ApiErrorDetail[] | undefined>(undefined);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setErrorDetails(undefined);
    try {
      const created = await apiClient.createQuote(cleanCustomPayload(config), customer);
      setSubmittedQuote(created);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
        setErrorDetails(err.details);
      } else {
        setErrorMessage('Nije moguće poslati zahtev za ponudu.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedQuote) {
    const quotePath = `/ponuda/${submittedQuote.quoteCode}`;
    return (
      <section className="card" style={{ maxWidth: '640px', margin: '0 auto', textAlign: 'center' }}>
        <div className="success-banner">
          <strong>Zahtev za prilagođenu ponudu je primljen!</strong>
        </div>
        <h1 className="heading-display" style={{ fontSize: '1.65rem' }}>
          Radionica pregleda vaš zahtev
        </h1>
        <p className="text-muted">
          Sačuvajte vaš kod ponude. Čim radionica unese cenu, na linku ispod možete prihvatiti i
          platiti porudžbinu jednim klikom:
        </p>
        <div
          data-testid="quote-code"
          style={{
            fontSize: '1.6rem',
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
          {submittedQuote.quoteCode}
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to={quotePath} className="btn btn-primary">
            Otvori status ponude →
          </Link>
          <Link to="/" className="btn btn-secondary">
            Nazad na početnu
          </Link>
        </div>
      </section>
    );
  }

  const dims = config.customDimensions;

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.85rem' }}>
        Zahtev za prilagođenu ponudu
      </h1>
      <p className="text-muted" style={{ marginTop: 0, marginBottom: '1.5rem' }}>
        Unesi podatke za kontakt i dostavu. Radionica će potvrditi tačnu cenu za tvoje prilagođene
        dimenzije i pripremiti direktan link za plaćanje.
      </p>

      <ErrorBanner message={errorMessage} details={errorDetails} />

      <div className="config-layout">
        <form className="card" onSubmit={handleSubmit} noValidate>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="q-name">
                Ime i prezime
              </label>
              <input
                id="q-name"
                className="input"
                type="text"
                value={customer.name}
                onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="q-phone">
                Telefon
              </label>
              <input
                id="q-phone"
                className="input"
                type="tel"
                placeholder="+38164..."
                value={customer.phone}
                onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="q-email">
              Email adresa
            </label>
            <input
              id="q-email"
              className="input"
              type="email"
              value={customer.email}
              onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="q-address">
              Adresa isporuke (ulica i broj)
            </label>
            <input
              id="q-address"
              className="input"
              type="text"
              value={customer.address}
              onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
            />
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="q-city">
                Grad
              </label>
              <input
                id="q-city"
                className="input"
                type="text"
                value={customer.city}
                onChange={(e) => setCustomer({ ...customer, city: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="q-postal">
                Poštanski broj
              </label>
              <input
                id="q-postal"
                className="input"
                type="text"
                value={customer.postalCode}
                onChange={(e) => setCustomer({ ...customer, postalCode: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link to="/konfigurator" className="btn btn-secondary">
              ← Izmeni dimenzije
            </Link>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ flex: 1 }}
            >
              {submitting ? 'Slanje zahteva...' : 'Pošalji zahtev za ponudu →'}
            </button>
          </div>
        </form>

        <aside className="card">
          <span className="badge" style={{ marginBottom: '0.6rem' }}>
            CUSTOM DIMENZIJE
          </span>
          <h2 className="heading-serif" style={{ fontSize: '1.25rem' }}>
            Specifikacija zahteva
          </h2>
          {dims && (
            <p className="text-muted" style={{ margin: '0.35rem 0' }}>
              Dimenzije:{' '}
              <strong>
                {dims.lengthCm} × {dims.widthCm} × {dims.heightCm} cm
              </strong>
            </p>
          )}
          <p className="text-muted" style={{ margin: '0.35rem 0' }}>
            Boja:{' '}
            <strong>
              {config.primaryColor}
              {config.colorMode === 'two_tone' && config.secondaryColor
                ? ` + ${config.secondaryColor}`
                : ''}
            </strong>
          </p>
          <p className="text-muted" style={{ margin: '0.35rem 0' }}>
            Količina: <strong>{config.quantity}</strong>
          </p>
        </aside>
      </div>
    </div>
  );
}
