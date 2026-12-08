import { createContext, useContext, useState, type ReactNode } from 'react';
import type { BoxConfiguration, PriceQuoteResponse } from '../api/client';

export const DEFAULT_BOX_CONFIG: BoxConfiguration = {
  sizePreset: 'standard',
  customDimensions: { lengthCm: 12, widthCm: 12, heightCm: 10 },
  colorMode: 'single',
  primaryColor: 'Zlatna',
  secondaryColor: '',
  mechanism: 'popup_cubes',
  sideFillingType: 'sweets',
  sideSweetId: 'kinder_chocolate',
  sideDecorDescription: '',
  centerGiftType: 'sweets',
  centerSweetId: 'kinder_chocolate',
  centerCustomDescription: '',
  quantity: 1,
  note: ''
};

interface ConfiguratorContextValue {
  config: BoxConfiguration;
  setConfig: (next: BoxConfiguration) => void;
  quote: PriceQuoteResponse | null;
  setQuote: (next: PriceQuoteResponse | null) => void;
  resetConfig: () => void;
}

const ConfiguratorContext = createContext<ConfiguratorContextValue | null>(null);

export function ConfiguratorProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<BoxConfiguration>(DEFAULT_BOX_CONFIG);
  const [quote, setQuote] = useState<PriceQuoteResponse | null>(null);

  const resetConfig = () => {
    setConfig(DEFAULT_BOX_CONFIG);
    setQuote(null);
  };

  return (
    <ConfiguratorContext.Provider value={{ config, setConfig, quote, setQuote, resetConfig }}>
      {children}
    </ConfiguratorContext.Provider>
  );
}

export function useConfigurator(): ConfiguratorContextValue {
  const ctx = useContext(ConfiguratorContext);
  if (!ctx) {
    throw new Error('useConfigurator must be used within ConfiguratorProvider');
  }
  return ctx;
}
