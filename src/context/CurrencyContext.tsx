import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { DisplayCurrency, ExchangeRateInfo } from '../types/shopping';
import {
  fetchLatestHnlToUsdRate,
  loadCachedExchangeRate,
  loadSavedCurrency,
  saveSelectedCurrency,
} from '../services/currencyService';
import { formatCurrency } from '../utils/shoppingMath';

interface CurrencyContextValue {
  currency: DisplayCurrency;
  setCurrency: (next: DisplayCurrency) => void;
  rateInfo: ExchangeRateInfo | null;
  loadingRate: boolean;
  rateNotice: string | null;
  refreshRate: () => Promise<void>;
  formatPrice: (amountHnl: number) => string;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState<DisplayCurrency>(() => loadSavedCurrency());
  const [rateInfo, setRateInfo] = useState<ExchangeRateInfo | null>(() => loadCachedExchangeRate());
  const [loadingRate, setLoadingRate] = useState<boolean>(true);
  const [rateNotice, setRateNotice] = useState<string | null>(null);

  const refreshRate = useCallback(async () => {
    setLoadingRate(true);
    const result = await fetchLatestHnlToUsdRate();
    if (result.rateInfo) {
      setRateInfo(result.rateInfo);
    }
    setRateNotice(result.errorMessage);
    setLoadingRate(false);
  }, []);

  useEffect(() => {
    void refreshRate();
  }, [refreshRate]);

  // Si el usuario vuelve a estar en línea, intenta actualizar la tasa automáticamente
  useEffect(() => {
    const handleOnline = () => {
      void refreshRate();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [refreshRate]);

  const setCurrency = useCallback(
    (next: DisplayCurrency) => {
      setCurrencyState(next);
      saveSelectedCurrency(next);
      if (next === 'USD' && !rateInfo) {
        void refreshRate();
      }
    },
    [rateInfo, refreshRate]
  );

  const formatPrice = useCallback(
    (amountHnl: number) => {
      return formatCurrency(amountHnl, currency, rateInfo?.rateHnlToUsd ?? null);
    },
    [currency, rateInfo]
  );

  const value = useMemo<CurrencyContextValue>(
    () => ({
      currency,
      setCurrency,
      rateInfo,
      loadingRate,
      rateNotice,
      refreshRate,
      formatPrice,
    }),
    [currency, setCurrency, rateInfo, loadingRate, rateNotice, refreshRate, formatPrice]
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    throw new Error('useCurrency debe usarse dentro de CurrencyProvider');
  }
  return ctx;
}
