import type { DisplayCurrency, ExchangeRateInfo } from '../types/shopping';

const CURRENCY_PREF_KEY = 'mi_lista_currency_preference_v1';
const EXCHANGE_RATE_CACHE_KEY = 'mi_lista_exchange_rate_cache_v1';

const PRIMARY_RATE_URL = 'https://open.er-api.com/v6/latest/HNL';
const SECONDARY_RATE_URL =
  'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/hnl.json';

export function loadSavedCurrency(): DisplayCurrency {
  if (typeof window === 'undefined') return 'HNL';
  try {
    const saved = window.localStorage.getItem(CURRENCY_PREF_KEY);
    return saved === 'USD' ? 'USD' : 'HNL';
  } catch {
    return 'HNL';
  }
}

export function saveSelectedCurrency(currency: DisplayCurrency): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CURRENCY_PREF_KEY, currency);
  } catch {
    // Ignorar errores de almacenamiento local
  }
}

export function loadCachedExchangeRate(): ExchangeRateInfo | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(EXCHANGE_RATE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ExchangeRateInfo>;
    if (
      typeof parsed.rateHnlToUsd === 'number' &&
      Number.isFinite(parsed.rateHnlToUsd) &&
      parsed.rateHnlToUsd > 0 &&
      typeof parsed.updatedAt === 'string'
    ) {
      return {
        rateHnlToUsd: parsed.rateHnlToUsd,
        rateUsdToHnl:
          typeof parsed.rateUsdToHnl === 'number' && parsed.rateUsdToHnl > 0
            ? parsed.rateUsdToHnl
            : 1 / parsed.rateHnlToUsd,
        updatedAt: parsed.updatedAt,
        source: typeof parsed.source === 'string' ? parsed.source : 'Caché local',
        isCachedFallback: true,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveCachedExchangeRate(info: ExchangeRateInfo): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      EXCHANGE_RATE_CACHE_KEY,
      JSON.stringify({
        rateHnlToUsd: info.rateHnlToUsd,
        rateUsdToHnl: info.rateUsdToHnl,
        updatedAt: info.updatedAt,
        source: info.source,
      })
    );
  } catch {
    // Ignorar errores de almacenamiento local
  }
}

async function fetchFromPrimary(): Promise<ExchangeRateInfo> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(PRIMARY_RATE_URL, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = (await response.json()) as {
      result?: string;
      time_last_update_utc?: string;
      time_last_update_unix?: number;
      rates?: { USD?: number };
    };
    const usdRate = data?.rates?.USD;
    if (data?.result !== 'success' || typeof usdRate !== 'number' || !Number.isFinite(usdRate) || usdRate <= 0) {
      throw new Error('Respuesta de tasa inválida');
    }

    const updatedAt =
      typeof data.time_last_update_unix === 'number'
        ? new Date(data.time_last_update_unix * 1000).toISOString()
        : data.time_last_update_utc || new Date().toISOString();

    return {
      rateHnlToUsd: usdRate,
      rateUsdToHnl: 1 / usdRate,
      updatedAt,
      source: 'ExchangeRate-API',
      isCachedFallback: false,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchFromSecondary(): Promise<ExchangeRateInfo> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(SECONDARY_RATE_URL, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = (await response.json()) as {
      date?: string;
      hnl?: { usd?: number };
    };
    const usdRate = data?.hnl?.usd;
    if (typeof usdRate !== 'number' || !Number.isFinite(usdRate) || usdRate <= 0) {
      throw new Error('Respuesta secundaria de tasa inválida');
    }

    return {
      rateHnlToUsd: usdRate,
      rateUsdToHnl: 1 / usdRate,
      updatedAt: data.date ? `${data.date}T00:00:00Z` : new Date().toISOString(),
      source: 'Currency API',
      isCachedFallback: false,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export interface ExchangeRateFetchResult {
  rateInfo: ExchangeRateInfo | null;
  errorMessage: string | null;
}

export async function fetchLatestHnlToUsdRate(): Promise<ExchangeRateFetchResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const cached = loadCachedExchangeRate();
    return {
      rateInfo: cached,
      errorMessage: cached
        ? 'Sin conexión a internet. Se muestra la última tasa válida guardada.'
        : 'Sin conexión a internet. No hay una tasa de cambio guardada todavía.',
    };
  }

  try {
    const live = await fetchFromPrimary();
    saveCachedExchangeRate(live);
    return { rateInfo: live, errorMessage: null };
  } catch {
    try {
      const secondary = await fetchFromSecondary();
      saveCachedExchangeRate(secondary);
      return { rateInfo: secondary, errorMessage: null };
    } catch {
      const cached = loadCachedExchangeRate();
      return {
        rateInfo: cached,
        errorMessage: cached
          ? 'No se pudo actualizar la tasa en este momento. Se utiliza la última tasa válida disponible.'
          : 'No se pudo obtener la tasa de cambio actualizada. Verifica tu conexión e inténtalo de nuevo.',
      };
    }
  }
}
