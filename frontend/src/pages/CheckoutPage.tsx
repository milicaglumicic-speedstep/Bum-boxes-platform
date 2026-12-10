import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  apiClient,
  ApiClientError,
  type ApiErrorDetail,
  type BoxConfiguration,
  type CustomerDetails
} from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatRsd } from '../components/PriceSummaryCard';
import { useConfigurator } from '../context/ConfiguratorContext';

function cleanConfigPayload(config: BoxConfiguration): BoxConfiguration {
  return {
    sizePreset: config.sizePreset,
    ...(config.sizePreset === 'custom' ? { customDimensions: config.customDimensions } : {}),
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

export function CheckoutPage() {
  const navigate = useNavigate();
  const { config, quote } = useConfigurator();
  const [customer, setCustomer] = useState<CustomerDetails>({
    name: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    postalCode: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<ApiErrorDetail[] | undefined>(undefined);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setErrorDetails(undefined);

    try {
      const order = await apiClient.createOrder(cleanConfigPayload(config), customer);
      const session = await apiClient.createPaymentSession({
        orderId: order.id,
        trackingCode: order.trackingCode,
        amountRsd: order.totalPriceRsd
      });

      if (session.provider === 'mock') {
        const url = new URL(session.checkoutUrl);
        navigate(`${url.pathname}${url.search}`);
      } else {
        window.location.href = session.checkoutUrl;
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
        setErrorDetails(err.details);
      } else {
        setErrorMessage('Nije moguće kreirati porudžbinu. Pokušajte ponovo.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.85rem' }}>
        Podaci za isporuku i online plaćanje
      </h1>
      <p className="text-muted" style={{ marginTop: 0, marginBottom: '1.5rem' }}>
        Unesi podatke za dostavu. Nakon potvrde bićeš preusmeren na sigurno kartično plaćanje.
      </p>

      <ErrorBanner message={errorMessage} details={errorDetails} />

      <div className="config-layout">
        <form className="card" onSubmit={handleSubmit} noValidate>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="cust-name">
                Ime i prezime
              </label>
              <input
                id="cust-name"
                className="input"
                type="text"
                value={customer.name}
                onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="cust-phone">
                Telefon
              </label>
              <input
                id="cust-phone"
                className="input"
                type="tel"
                placeholder="+38164..."
                value={customer.phone}
                onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="cust-email">
              Email adresa
            </label>
            <input
              id="cust-email"
              className="input"
              type="email"
              value={customer.email}
              onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="cust-address">
              Adresa isporuke (ulica i broj)
            </label>
            <input
              id="cust-address"
              className="input"
              type="text"
              value={customer.address}
              onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
            />
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="cust-city">
                Grad
              </label>
              <input
                id="cust-city"
                className="input"
                type="text"
                value={customer.city}
                onChange={(e) => setCustomer({ ...customer, city: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="cust-postal">
                Poštanski broj
              </label>
              <input
                id="cust-postal"
                className="input"
                type="text"
                value={customer.postalCode}
                onChange={(e) => setCustomer({ ...customer, postalCode: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link to="/konfigurator" className="btn btn-secondary">
              ← Izmeni kutiju
            </Link>
            <button type="submit" className="btn btn-primary" disabled={submitting} style={{ flex: 1 }}>
              {submitting ? 'Kreiranje porudžbine...' : 'Poruči i plati online →'}
            </button>
          </div>
        </form>

        <aside className="card">
          <h2 className="heading-serif" style={{ fontSize: '1.25rem' }}>
            Rezime kutije
          </h2>
          <p className="text-muted" style={{ margin: '0.35rem 0' }}>
            Veličina: <strong>{config.sizePreset}</strong>
          </p>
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
          {quote && (
            <p style={{ fontSize: '1.35rem', color: 'var(--gold-light)', marginTop: '1rem' }}>
              <strong>{formatRsd(quote.totalPriceRsd)}</strong>
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
