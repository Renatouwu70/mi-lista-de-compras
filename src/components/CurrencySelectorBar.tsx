import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useCurrency } from '../context/CurrencyContext';
import { formatExchangeRateDate } from '../utils/shoppingMath';

export function CurrencySelectorBar() {
  const { currency, setCurrency, rateInfo, loadingRate, rateNotice, refreshRate } = useCurrency();

  const canUseUsd = Boolean(rateInfo && rateInfo.rateHnlToUsd > 0);
  const effectiveNotice =
    currency === 'USD' && !canUseUsd && !loadingRate
      ? rateNotice || 'No hay tasa de cambio disponible en este momento; mostrando montos en Lempiras (L).'
      : rateNotice;

  return (
    <section
      aria-label="Selector de moneda y tipo de cambio"
      data-testid="currency-selector-bar"
      className="bg-white border border-[#DCE4DA] rounded-2xl px-4 sm:px-5 py-3 space-y-2.5"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-[#55665B]">Moneda:</span>
          <div
            role="radiogroup"
            aria-label="Seleccionar moneda de visualización"
            className="inline-flex items-center gap-1 p-1 bg-[#F1F5EF] rounded-xl"
          >
            <button
              type="button"
              role="radio"
              aria-checked={currency === 'HNL'}
              onClick={() => setCurrency('HNL')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                currency === 'HNL'
                  ? 'bg-white text-[#142018] shadow-xs'
                  : 'text-[#55665B] hover:text-[#142018]'
              }`}
            >
              Lempiras (L)
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={currency === 'USD'}
              onClick={() => setCurrency('USD')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                currency === 'USD'
                  ? 'bg-white text-[#142018] shadow-xs'
                  : 'text-[#55665B] hover:text-[#142018]'
              }`}
            >
              Dólares ($)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#55665B]">
          {loadingRate && !rateInfo ? (
            <span>Consultando tasa de cambio actual...</span>
          ) : rateInfo ? (
            <>
              <span data-testid="exchange-rate-display" className="font-tabular">
                Tasa: 1 USD = L {rateInfo.rateUsdToHnl.toFixed(2)}
              </span>
              <span aria-hidden="true">·</span>
              <span data-testid="exchange-rate-date">
                Actualizada: {formatExchangeRateDate(rateInfo.updatedAt)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#6B7C71]">{rateInfo.source}</span>
            </>
          ) : (
            <span>Tasa de cambio no disponible</span>
          )}

          <button
            type="button"
            onClick={() => void refreshRate()}
            disabled={loadingRate}
            aria-label="Actualizar tasa de cambio"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B6B42] hover:text-[#145332] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loadingRate ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      {effectiveNotice && (
        <div
          role="status"
          data-testid="exchange-rate-notice"
          className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2"
        >
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{effectiveNotice}</span>
        </div>
      )}
    </section>
  );
}
