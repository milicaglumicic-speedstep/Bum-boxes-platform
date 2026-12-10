import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  apiClient,
  ApiClientError,
  type ApiErrorDetail,
  type BoxConfiguration,
  type CatalogResponse
} from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';
import { PriceSummaryCard } from '../components/PriceSummaryCard';
import { useConfigurator } from '../context/ConfiguratorContext';

function buildPayload(config: BoxConfiguration): BoxConfiguration {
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

export function ConfiguratorPage() {
  const navigate = useNavigate();
  const { config, setConfig, quote, setQuote } = useConfigurator();
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<ApiErrorDetail[] | undefined>(undefined);

  useEffect(() => {
    apiClient
      .getCatalog()
      .then(setCatalog)
      .catch(() => setErrorMessage('Nije moguće učitati katalog opcija.'));
  }, []);

  useEffect(() => {
    if (config.sizePreset === 'custom') {
      setQuote(null);
      setQuoteLoading(false);
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      setQuoteLoading(true);
      apiClient
        .getPriceQuote(buildPayload(config))
        .then((res) => {
          if (active) {
            setQuote(res);
          }
        })
        .catch(() => {
          if (active) {
            setQuote(null);
          }
        })
        .finally(() => {
          if (active) setQuoteLoading(false);
        });
    }, 120);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [config, setQuote]);

  const updateConfig = (patch: Partial<BoxConfiguration>) => {
    setErrorMessage(null);
    setErrorDetails(undefined);
    setConfig({ ...config, ...patch });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setErrorDetails(undefined);

    if (config.sizePreset === 'custom') {
      const dims = config.customDimensions;
      const errors: ApiErrorDetail[] = [];
      if (
        !dims ||
        !Number.isInteger(dims.lengthCm) ||
        dims.lengthCm < 6 ||
        dims.lengthCm > 30 ||
        !Number.isInteger(dims.widthCm) ||
        dims.widthCm < 6 ||
        dims.widthCm > 30 ||
        !Number.isInteger(dims.heightCm) ||
        dims.heightCm < 6 ||
        dims.heightCm > 30
      ) {
        errors.push({
          field: 'customDimensions',
          message: 'Sve prilagođene dimenzije (D, Š, V) moraju biti celi brojevi između 6 i 30 cm.'
        });
      }
      if (!config.primaryColor.trim()) {
        errors.push({ field: 'primaryColor', message: 'Unesite osnovnu boju kutije.' });
      }
      if (config.colorMode === 'two_tone' && !config.secondaryColor?.trim()) {
        errors.push({ field: 'secondaryColor', message: 'Unesite drugu boju kutije.' });
      }
      if (
        config.sideFillingType === 'decor_2d' &&
        (!config.sideDecorDescription || config.sideDecorDescription.trim().length < 2)
      ) {
        errors.push({ field: 'sideDecorDescription', message: 'Opišite 2D ukrase za stranice.' });
      }
      if (
        config.centerGiftType === 'personalized' &&
        (!config.centerCustomDescription || config.centerCustomDescription.trim().length < 2)
      ) {
        errors.push({
          field: 'centerCustomDescription',
          message: 'Opišite personalizovani poklon ispod čepa.'
        });
      }
      if (!Number.isInteger(config.quantity) || config.quantity < 1 || config.quantity > 50) {
        errors.push({ field: 'quantity', message: 'Količina mora biti između 1 i 50.' });
      }
      if (errors.length > 0) {
        setErrorMessage('Neispravni podaci u konfiguraciji.');
        setErrorDetails(errors);
        return;
      }
      navigate('/ponuda/zahtev');
      return;
    }

    try {
      const verifiedQuote = await apiClient.getPriceQuote(buildPayload(config));
      setQuote(verifiedQuote);
      navigate('/placanje');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
        setErrorDetails(err.details);
      } else {
        setErrorMessage('Proverite unete podatke pre nastavka.');
      }
    }
  };

  const sweets = catalog?.sweets ?? [];
  const colorPresets = catalog?.colorPresets ?? ['Zlatna', 'Bela', 'Crna', 'Crvena', 'Puder roza'];

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.85rem' }}>
        BUM KUTIJA — Konfigurator
      </h1>
      <p className="text-muted" style={{ marginTop: 0, marginBottom: '1.5rem' }}>
        Prilagodi svaki detalj svoje eksplodirajuće poklon kutije. Cena u RSD se ažurira uživo.
      </p>

      <ErrorBanner message={errorMessage} details={errorDetails} />

      <div className="config-layout">
        <form className="card" onSubmit={handleSubmit} noValidate>
          {/* Step 1: Size */}
          <div className="form-group">
            <span className="form-label">1. Veličina kutije</span>
            <div className="radio-grid">
              {(catalog?.sizePresets ?? [
                { id: 'standard', label: 'Standardna — 11 × 8 × 10 cm', description: '' },
                { id: 'large', label: 'Veća — 15 × 15 × 12 cm', description: '' },
                { id: 'custom', label: 'Custom (unesi D × Š × V)', description: '' }
              ]).map((preset) => (
                <label
                  key={preset.id}
                  className={`radio-card${config.sizePreset === preset.id ? ' selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="sizePreset"
                    checked={config.sizePreset === preset.id}
                    onChange={() => updateConfig({ sizePreset: preset.id })}
                  />
                  <div>
                    <strong>{preset.label}</strong>
                    {preset.description && (
                      <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                        {preset.description}
                      </div>
                    )}
                  </div>
                </label>
              ))}
            </div>
          </div>

          {config.sizePreset === 'custom' && (
            <div className="grid-3" style={{ marginBottom: '1.1rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="dim-length">
                  Dužina (D) cm (6–30)
                </label>
                <input
                  id="dim-length"
                  className="input"
                  type="number"
                  min={6}
                  max={30}
                  value={config.customDimensions?.lengthCm ?? 12}
                  onChange={(e) =>
                    updateConfig({
                      customDimensions: {
                        lengthCm: Number(e.target.value),
                        widthCm: config.customDimensions?.widthCm ?? 12,
                        heightCm: config.customDimensions?.heightCm ?? 10
                      }
                    })
                  }
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="dim-width">
                  Širina (Š) cm (6–30)
                </label>
                <input
                  id="dim-width"
                  className="input"
                  type="number"
                  min={6}
                  max={30}
                  value={config.customDimensions?.widthCm ?? 12}
                  onChange={(e) =>
                    updateConfig({
                      customDimensions: {
                        lengthCm: config.customDimensions?.lengthCm ?? 12,
                        widthCm: Number(e.target.value),
                        heightCm: config.customDimensions?.heightCm ?? 10
                      }
                    })
                  }
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="dim-height">
                  Visina (V) cm (6–30)
                </label>
                <input
                  id="dim-height"
                  className="input"
                  type="number"
                  min={6}
                  max={30}
                  value={config.customDimensions?.heightCm ?? 10}
                  onChange={(e) =>
                    updateConfig({
                      customDimensions: {
                        lengthCm: config.customDimensions?.lengthCm ?? 12,
                        widthCm: config.customDimensions?.widthCm ?? 12,
                        heightCm: Number(e.target.value)
                      }
                    })
                  }
                />
              </div>
            </div>
          )}

          {/* Step 2: Colors */}
          <div className="form-group">
            <span className="form-label">2. Broj boja kutije</span>
            <div className="radio-grid">
              <label className={`radio-card${config.colorMode === 'single' ? ' selected' : ''}`}>
                <input
                  type="radio"
                  name="colorMode"
                  checked={config.colorMode === 'single'}
                  onChange={() => updateConfig({ colorMode: 'single' })}
                />
                <span>Jedna boja (cela kutija u istoj boji)</span>
              </label>
              <label className={`radio-card${config.colorMode === 'two_tone' ? ' selected' : ''}`}>
                <input
                  type="radio"
                  name="colorMode"
                  checked={config.colorMode === 'two_tone'}
                  onChange={() => updateConfig({ colorMode: 'two_tone' })}
                />
                <span>Dve boje (osnovna + kontrastna)</span>
              </label>
            </div>
          </div>

          <div className={config.colorMode === 'two_tone' ? 'grid-2' : ''}>
            <div className="form-group">
              <label className="form-label" htmlFor="primary-color">
                {config.colorMode === 'single' ? 'Željena boja kutije' : 'Prva boja (spoljašnjost / baza)'}
              </label>
              <input
                id="primary-color"
                className="input"
                type="text"
                placeholder="npr. zlatna, bela, crna, crvena, puder roza..."
                value={config.primaryColor}
                onChange={(e) => updateConfig({ primaryColor: e.target.value })}
              />
              <div className="swatch-row">
                {colorPresets.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className="swatch-chip"
                    onClick={() => updateConfig({ primaryColor: color })}
                  >
                    {color}
                  </button>
                ))}
              </div>
            </div>

            {config.colorMode === 'two_tone' && (
              <div className="form-group">
                <label className="form-label" htmlFor="secondary-color">
                  Druga boja (čep i unutrašnji detalji)
                </label>
                <input
                  id="secondary-color"
                  className="input"
                  type="text"
                  placeholder="npr. crna, zlatna..."
                  value={config.secondaryColor ?? ''}
                  onChange={(e) => updateConfig({ secondaryColor: e.target.value })}
                />
              </div>
            )}
          </div>

          {/* Step 3: Mechanism */}
          <div className="form-group">
            <span className="form-label">3. Unutrašnji mehanizam iznenađenja</span>
            <div className="radio-grid">
              {(catalog?.mechanisms ?? [
                { id: 'popup_cubes', label: 'Iskačuće Pop-Up kocke' },
                { id: 'flying_butterflies', label: 'Iskačući leteći leptirovi' },
                { id: 'combo', label: 'Combo (Pop-Up kocke + Leptirovi)' }
              ]).map((mech) => (
                <label
                  key={mech.id}
                  className={`radio-card${config.mechanism === mech.id ? ' selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="mechanism"
                    checked={config.mechanism === mech.id}
                    onChange={() => updateConfig({ mechanism: mech.id })}
                  />
                  <span>{mech.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Step 4: Inner sides */}
          <div className="form-group">
            <span className="form-label">4. Punjenje unutrašnjih stranica kutije</span>
            <div className="radio-grid">
              <label className={`radio-card${config.sideFillingType === 'sweets' ? ' selected' : ''}`}>
                <input
                  type="radio"
                  name="sideFillingType"
                  checked={config.sideFillingType === 'sweets'}
                  onChange={() => updateConfig({ sideFillingType: 'sweets', sideSweetId: config.sideSweetId ?? 'kinder_chocolate' })}
                />
                <span>🍫 Slatkiši na stranicama</span>
              </label>
              <label className={`radio-card${config.sideFillingType === 'decor_2d' ? ' selected' : ''}`}>
                <input
                  type="radio"
                  name="sideFillingType"
                  checked={config.sideFillingType === 'decor_2d'}
                  onChange={() => updateConfig({ sideFillingType: 'decor_2d' })}
                />
                <span>🖼️ Ukrasi / 2D predmeti (+250 RSD)</span>
              </label>
            </div>
          </div>

          {config.sideFillingType === 'sweets' ? (
            <div className="form-group">
              <label className="form-label" htmlFor="side-sweet">
                Izaberi slatkiš za stranice
              </label>
              <select
                id="side-sweet"
                className="select"
                value={config.sideSweetId ?? 'kinder_chocolate'}
                onChange={(e) => updateConfig({ sideSweetId: e.target.value })}
              >
                {sweets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="form-group">
              <label className="form-label" htmlFor="side-decor">
                Opiši ukrase / 2D predmete za stranice
              </label>
              <input
                id="side-decor"
                className="input"
                type="text"
                placeholder="npr. 4 fotografije, kartice sa porukama, vaučer..."
                value={config.sideDecorDescription ?? ''}
                onChange={(e) => updateConfig({ sideDecorDescription: e.target.value })}
              />
            </div>
          )}

          {/* Step 5: Center gift */}
          <div className="form-group">
            <span className="form-label">5. Punjenje ispod čepa (centralni poklon)</span>
            <div className="radio-grid">
              <label className={`radio-card${config.centerGiftType === 'sweets' ? ' selected' : ''}`}>
                <input
                  type="radio"
                  name="centerGiftType"
                  checked={config.centerGiftType === 'sweets'}
                  onChange={() => updateConfig({ centerGiftType: 'sweets', centerSweetId: config.centerSweetId ?? 'kinder_chocolate' })}
                />
                <span>🍬 Slatkiši</span>
              </label>
              <label
                className={`radio-card${config.centerGiftType === 'cosmetics_combo' ? ' selected' : ''}`}
              >
                <input
                  type="radio"
                  name="centerGiftType"
                  checked={config.centerGiftType === 'cosmetics_combo'}
                  onChange={() => updateConfig({ centerGiftType: 'cosmetics_combo' })}
                />
                <span>🌿 Prirodna kozmetika kombo (+1.900 RSD)</span>
              </label>
              <label
                className={`radio-card${config.centerGiftType === 'personalized' ? ' selected' : ''}`}
              >
                <input
                  type="radio"
                  name="centerGiftType"
                  checked={config.centerGiftType === 'personalized'}
                  onChange={() => updateConfig({ centerGiftType: 'personalized' })}
                />
                <span>🎁 Personalizovani unos</span>
              </label>
            </div>
          </div>

          {config.centerGiftType === 'sweets' && (
            <div className="form-group">
              <label className="form-label" htmlFor="center-sweet">
                Izaberi slatkiš ispod čepa
              </label>
              <select
                id="center-sweet"
                className="select"
                value={config.centerSweetId ?? 'kinder_chocolate'}
                onChange={(e) => updateConfig({ centerSweetId: e.target.value })}
              >
                {sweets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {config.centerGiftType === 'personalized' && (
            <div className="form-group">
              <label className="form-label" htmlFor="center-custom">
                Opiši šta ide ispod čepa (dimenzije ili opis poklona)
              </label>
              <textarea
                id="center-custom"
                className="textarea"
                rows={3}
                value={config.centerCustomDescription ?? ''}
                onChange={(e) => updateConfig({ centerCustomDescription: e.target.value })}
              />
            </div>
          )}

          {/* Quantity & Note */}
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="quantity">
                Količina
              </label>
              <input
                id="quantity"
                className="input"
                type="number"
                min={1}
                max={50}
                value={config.quantity}
                onChange={(e) => updateConfig({ quantity: Number(e.target.value) })}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="note">
                Dodatna napomena ili posveta (opciono)
              </label>
              <input
                id="note"
                className="input"
                type="text"
                placeholder="Posveta, rok isporuke..."
                value={config.note ?? ''}
                onChange={(e) => updateConfig({ note: e.target.value })}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
            {config.sizePreset === 'custom'
              ? 'Pošalji zahtev za ponudu →'
              : 'Nastavi na plaćanje →'}
          </button>
        </form>

        <PriceSummaryCard
          quote={quote}
          loading={quoteLoading}
          isCustom={config.sizePreset === 'custom'}
        />
      </div>
    </div>
  );
}
