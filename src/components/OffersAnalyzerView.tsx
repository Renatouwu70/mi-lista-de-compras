import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BadgePercent,
  CheckCircle2,
  ExternalLink,
  Info,
  ListChecks,
  MapPin,
  Search,
  ShoppingBasket,
  Store,
  Tag,
} from 'lucide-react';
import type { ShoppingItem, ShoppingList } from '../types/shopping';
import {
  HONDURAS_CITIES,
  OFFER_CATEGORIES,
  QUICK_OFFER_SEARCHES,
  type HonduranCityId,
  type ListAnalysisResponse,
  type OfferCategoryFilter,
  type OfferItem,
  type OfferSortMode,
  type OffersSearchResponse,
  type SourceStatusInfo,
  type SupermarketId,
} from '../types/offers';
import {
  analyzeListOffers,
  fetchHondurasOffers,
  formatOfferTimestamp,
} from '../services/offersService';
import { useCurrency } from '../context/CurrencyContext';

interface OffersAnalyzerViewProps {
  lists: ShoppingList[];
  onBack: () => void;
  onOpenDiscounts?: () => void;
  onLoadListItems: (listId: string) => Promise<ShoppingItem[]>;
}

type OffersTab = 'search' | 'analyze-list';

function OfferThumbnail({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-20 h-20 rounded-xl bg-[#F1F5EF] border border-[#DCE4DA] flex items-center justify-center shrink-0 text-[#55665B]">
        <ShoppingBasket className="w-7 h-7" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className="w-20 h-20 rounded-xl object-contain bg-white border border-[#DCE4DA] p-1.5 shrink-0"
    />
  );
}

function SourceStatusGrid({ sources }: { sources: readonly SourceStatusInfo[] }) {
  if (sources.length === 0) return null;

  return (
    <section
      aria-label="Fuentes y supermercados consultados"
      className="bg-white border border-[#DCE4DA] rounded-2xl p-5 space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h2 className="text-sm font-bold text-[#142018]">
          Estado de consulta en fuentes de Honduras
        </h2>
        <p className="text-xs text-[#55665B]">
          Solo mostramos precios y disponibilidad verificados en fuentes autorizadas.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {sources.map((src) => {
          const isOk = src.status === 'ok';
          const isWarn = src.status === 'unverified_city' || src.status === 'error';

          return (
            <div
              key={src.supermarketId}
              className="border border-[#E2E8E1] rounded-xl p-3.5 flex flex-col justify-between gap-2.5 bg-[#FAFBF9]"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#142018]">{src.name}</span>
                  <span
                    className={`text-[11px] font-semibold ${
                      isOk
                        ? 'text-[#1B6B42]'
                        : isWarn
                        ? 'text-amber-700'
                        : 'text-[#55665B]'
                    }`}
                  >
                    {isOk
                      ? `${src.offersCount} resultados`
                      : src.status === 'unverified_city'
                      ? 'Ciudad no verificada'
                      : src.status === 'link_only'
                      ? 'Solo consulta web'
                      : src.status === 'restricted'
                      ? 'Requiere navegador'
                      : 'Sin conexión'}
                  </span>
                </div>
                <p className="text-xs text-[#55665B] leading-relaxed">{src.message}</p>
              </div>

              <a
                href={src.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B6B42] hover:text-[#145332] self-start"
              >
                <span>Visitar sitio oficial</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function OffersAnalyzerView({
  lists,
  onBack,
  onOpenDiscounts,
  onLoadListItems,
}: OffersAnalyzerViewProps) {
  const { formatPrice } = useCurrency();

  const [activeTab, setActiveTab] = useState<OffersTab>('search');
  const [city, setCity] = useState<HonduranCityId>('tegucigalpa');

  // Estado de búsqueda general de ofertas
  const [queryInput, setQueryInput] = useState('');
  const [category, setCategory] = useState<OfferCategoryFilter>('todas');
  const [supermarket, setSupermarket] = useState<SupermarketId | 'todas'>('todas');
  const [sortMode, setSortMode] = useState<OfferSortMode>('relevance');
  const [onlyDiscounts, setOnlyDiscounts] = useState(false);

  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResult, setSearchResult] = useState<OffersSearchResponse | null>(null);

  // Estado de análisis de lista guardada
  const [selectedListId, setSelectedListId] = useState<string>(() => lists[0]?.id ?? '');
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<ListAnalysisResponse | null>(null);

  useEffect(() => {
    if (!selectedListId && lists.length > 0) {
      setSelectedListId(lists[0].id);
    } else if (selectedListId && !lists.some((l) => l.id === selectedListId)) {
      setSelectedListId(lists[0]?.id ?? '');
    }
  }, [lists, selectedListId]);

  const runSearch = useCallback(
    async (overrides?: {
      query?: string;
      city?: HonduranCityId;
      category?: OfferCategoryFilter;
      supermarket?: SupermarketId | 'todas';
      sort?: OfferSortMode;
      onlyDiscounts?: boolean;
    }) => {
      const nextQuery = overrides?.query ?? queryInput;
      const nextCity = overrides?.city ?? city;
      const nextCategory = overrides?.category ?? category;
      const nextStore = overrides?.supermarket ?? supermarket;
      const nextSort = overrides?.sort ?? sortMode;
      const nextOnlyDiscounts = overrides?.onlyDiscounts ?? onlyDiscounts;

      setSearchLoading(true);
      setSearchError(null);
      try {
        const res = await fetchHondurasOffers({
          query: nextQuery,
          city: nextCity,
          category: nextCategory,
          supermarket: nextStore,
          sort: nextSort,
          onlyDiscounts: nextOnlyDiscounts,
        });
        setSearchResult(res);
      } catch (err) {
        setSearchError(
          err instanceof Error ? err.message : 'No se pudieron consultar las ofertas en Honduras.'
        );
      } finally {
        setSearchLoading(false);
      }
    },
    [queryInput, city, category, supermarket, sortMode, onlyDiscounts]
  );

  useEffect(() => {
    void runSearch();
    // Carga inicial al abrir el analizador de ofertas
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch();
  };

  const handleCityChange = (nextCity: HonduranCityId) => {
    setCity(nextCity);
    if (activeTab === 'search') {
      void runSearch({ city: nextCity });
    }
  };

  const handleAnalyzeSelectedList = async () => {
    const targetList = lists.find((l) => l.id === selectedListId);
    if (!targetList) {
      setAnalysisError('Selecciona una lista de compras para analizar.');
      return;
    }

    setAnalysisLoading(true);
    setAnalysisError(null);
    try {
      const items = await onLoadListItems(targetList.id);
      if (items.length === 0) {
        setAnalysisResult(null);
        setAnalysisError(
          `La lista "${targetList.name}" no tiene productos todavía. Agrega productos antes de analizarla.`
        );
        return;
      }

      const result = await analyzeListOffers({
        listId: targetList.id,
        listName: targetList.name,
        city,
        items,
      });
      setAnalysisResult(result);
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Ocurrió un error al comparar los precios de tu lista.'
      );
    } finally {
      setAnalysisLoading(false);
    }
  };

  return (
    <div data-testid="offers-analyzer-view" className="space-y-6">
      {/* Encabezado de sección */}
      <section className="bg-white border border-[#DCE4DA] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-3 mb-1">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B6B42] hover:text-[#145332] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Volver a mis listas</span>
              </button>
              {onOpenDiscounts && (
                <button
                  type="button"
                  onClick={onOpenDiscounts}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#EBF4EE] border border-[#C6DFCD] text-xs font-semibold text-[#145332] hover:bg-[#DCECE1] cursor-pointer"
                >
                  <BadgePercent className="w-3.5 h-3.5 text-[#1B6B42]" aria-hidden="true" />
                  <span>Ver ofertas y descuentos</span>
                </button>
              )}
            </div>
            <h1 className="text-2xl sm:text-[28px] font-bold text-[#142018] tracking-tight">
              Analizar ofertas y comparar precios en Honduras
            </h1>
            <p className="text-[15px] text-[#55665B] leading-relaxed max-w-3xl">
              Consulta precios actuales, descuentos verificados y compara tus listas de compras en
              supermercados hondureños según tu ciudad.
            </p>
          </div>

          <div className="w-full sm:w-72 shrink-0">
            <label
              htmlFor="offers-city-select"
              className="block text-xs font-semibold text-[#142018] mb-1.5"
            >
              Ciudad o región de Honduras
            </label>
            <div className="relative">
              <MapPin
                className="w-4 h-4 text-[#1B6B42] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <select
                id="offers-city-select"
                value={city}
                onChange={(e) => handleCityChange(e.target.value as HonduranCityId)}
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
              >
                {HONDURAS_CITIES.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Pestañas de modo */}
        <div
          role="tablist"
          aria-label="Modos de análisis de ofertas"
          className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1 bg-[#F1F5EF] rounded-xl w-full sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'search'}
            onClick={() => setActiveTab('search')}
            className={`inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
              activeTab === 'search'
                ? 'bg-white text-[#142018] shadow-xs'
                : 'text-[#55665B] hover:text-[#142018]'
            }`}
          >
            <Tag className="w-4 h-4 text-[#1B6B42] shrink-0" aria-hidden="true" />
            <span>Buscar ofertas</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'analyze-list'}
            onClick={() => setActiveTab('analyze-list')}
            className={`inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
              activeTab === 'analyze-list'
                ? 'bg-white text-[#142018] shadow-xs'
                : 'text-[#55665B] hover:text-[#142018]'
            }`}
          >
            <ListChecks className="w-4 h-4 text-[#1B6B42] shrink-0" aria-hidden="true" />
            <span>Analizar mi lista</span>
          </button>
        </div>
      </section>

      {activeTab === 'search' ? (
        <div className="space-y-6">
          {/* Controles de búsqueda y filtros */}
          <section className="bg-white border border-[#DCE4DA] rounded-2xl p-5 sm:p-6 space-y-4">
            <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-[#6B7C71] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="offers-search-input" className="sr-only">
                  Buscar producto en supermercados de Honduras
                </label>
                <input
                  id="offers-search-input"
                  type="search"
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  placeholder="Buscar producto (ej. arroz, frijoles, leche, aceite, café, detergente...)"
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] placeholder:text-[#89998E] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
                />
              </div>

              <button
                type="submit"
                disabled={searchLoading}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#1B6B42] text-white text-sm font-semibold hover:bg-[#145332] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>{searchLoading ? 'Consultando...' : 'Buscar ofertas'}</span>
              </button>
            </form>

            {/* Búsquedas rápidas de canasta básica */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#55665B]">Búsquedas frecuentes:</span>
              {QUICK_OFFER_SEARCHES.map((term) => {
                const isActive = queryInput.trim().toLowerCase() === term.toLowerCase();
                return (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setQueryInput(term);
                      void runSearch({ query: term });
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-[#1B6B42] text-white border-[#1B6B42]'
                        : 'bg-[#F6F8F5] text-[#142018] border-[#DCE4DA] hover:bg-[#EBF4EE] hover:border-[#B8D5C1]'
                    }`}
                  >
                    {term}
                  </button>
                );
              })}
            </div>

            {/* Filtros adicionales */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#EDF2EB]">
              <div>
                <label
                  htmlFor="offers-category-select"
                  className="block text-xs font-semibold text-[#55665B] mb-1"
                >
                  Categoría
                </label>
                <select
                  id="offers-category-select"
                  value={category}
                  onChange={(e) => {
                    const nextCat = e.target.value as OfferCategoryFilter;
                    setCategory(nextCat);
                    void runSearch({ category: nextCat });
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
                >
                  {OFFER_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="offers-store-select"
                  className="block text-xs font-semibold text-[#55665B] mb-1"
                >
                  Supermercado
                </label>
                <select
                  id="offers-store-select"
                  value={supermarket}
                  onChange={(e) => {
                    const nextStore = e.target.value as SupermarketId | 'todas';
                    setSupermarket(nextStore);
                    void runSearch({ supermarket: nextStore });
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
                >
                  <option value="todas">Todos los consultables en línea</option>
                  <option value="la-colonia">Supermercados La Colonia</option>
                  <option value="paiz">Supermercados Paiz</option>
                  <option value="walmart">Walmart Honduras</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="offers-sort-select"
                  className="block text-xs font-semibold text-[#55665B] mb-1"
                >
                  Ordenar por
                </label>
                <select
                  id="offers-sort-select"
                  value={sortMode}
                  onChange={(e) => {
                    const nextSort = e.target.value as OfferSortMode;
                    setSortMode(nextSort);
                    void runSearch({ sort: nextSort });
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
                >
                  <option value="relevance">Relevancia</option>
                  <option value="lowest-price">Menor precio</option>
                  <option value="highest-discount">Mayor descuento comprobado</option>
                </select>
              </div>

              <div className="flex items-end pb-1">
                <label className="inline-flex items-center gap-2 text-sm text-[#142018] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={onlyDiscounts}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setOnlyDiscounts(next);
                      void runSearch({ onlyDiscounts: next });
                    }}
                    className="w-4 h-4 rounded border-[#CED9CC] text-[#1B6B42] focus:ring-[#1B6B42]"
                  />
                  <span className="font-medium">Solo con descuento</span>
                </label>
              </div>
            </div>
          </section>

          {searchError && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-2xl px-5 py-4 flex items-center gap-3 text-sm text-red-900"
            >
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" aria-hidden="true" />
              <span>{searchError}</span>
            </div>
          )}

          {/* Resultados de búsqueda */}
          {searchLoading ? (
            <div
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
              aria-busy="true"
              aria-label="Cargando ofertas de supermercados"
            >
              {[1, 2, 3, 4, 5, 6].map((idx) => (
                <div
                  key={idx}
                  className="bg-white border border-[#DCE4DA] rounded-2xl p-5 space-y-3 animate-pulse"
                >
                  <div className="flex gap-3">
                    <div className="w-20 h-20 rounded-xl bg-[#EEF2EC]" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-3/4 bg-[#E9EFE7] rounded" />
                      <div className="h-3 w-1/2 bg-[#F1F5EF] rounded" />
                      <div className="h-5 w-1/3 bg-[#E9EFE7] rounded" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : searchResult ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-1">
                <p className="text-sm font-semibold text-[#142018]">
                  {searchResult.offers.length}{' '}
                  {searchResult.offers.length === 1 ? 'resultado verificado' : 'resultados verificados'}{' '}
                  en {searchResult.cityName}
                </p>
                <p className="text-xs text-[#55665B]">
                  Última consulta: {formatOfferTimestamp(searchResult.fetchedAtIso)}
                </p>
              </div>

              {searchResult.offers.length === 0 ? (
                <div className="bg-white border border-[#DCE4DA] rounded-2xl p-8 text-center space-y-2">
                  <p className="text-base font-bold text-[#142018]">
                    No encontramos ofertas verificadas con esos filtros
                  </p>
                  <p className="text-sm text-[#55665B] max-w-xl mx-auto">
                    Es posible que la ciudad seleccionada no tenga disponibilidad en línea verificada o
                    que no haya descuentos activos para ese producto en este momento.
                  </p>
                </div>
              ) : (
                <div
                  data-testid="offers-results-grid"
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
                >
                  {searchResult.offers.map((offer) => (
                    <OfferCard key={offer.id} offer={offer} formatPrice={formatPrice} />
                  ))}
                </div>
              )}

              <SourceStatusGrid sources={searchResult.sources} />
            </>
          ) : null}
        </div>
      ) : (
        /* Pestaña: Analizar mi lista */
        <div className="space-y-6">
          <section className="bg-white border border-[#DCE4DA] rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#142018]">
                Compara una de tus listas en supermercados de Honduras
              </h2>
              <p className="text-sm text-[#55665B] mt-1">
                Buscaremos coincidencias comparables (mismo producto, marca y presentación) en{' '}
                <strong>{HONDURAS_CITIES.find((c) => c.id === city)?.name}</strong> para detectar el
                precio más bajo y posibles ahorros.
              </p>
            </div>

            {lists.length === 0 ? (
              <div className="bg-[#FAFBF9] border border-[#E2E8E1] rounded-xl p-5 text-sm text-[#55665B]">
                Todavía no tienes listas creadas. Crea una lista con productos para poder compararla
                aquí.
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                <div className="flex-1">
                  <label
                    htmlFor="analyze-list-select"
                    className="block text-xs font-semibold text-[#142018] mb-1.5"
                  >
                    Selecciona una lista guardada
                  </label>
                  <select
                    id="analyze-list-select"
                    value={selectedListId}
                    onChange={(e) => setSelectedListId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
                  >
                    {lists.map((list) => (
                      <option key={list.id} value={list.id}>
                        {list.name} ({list.itemCount}{' '}
                        {list.itemCount === 1 ? 'producto' : 'productos'})
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => void handleAnalyzeSelectedList()}
                  disabled={analysisLoading || !selectedListId}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#1B6B42] text-white text-sm font-semibold hover:bg-[#145332] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BadgePercent className="w-4 h-4" aria-hidden="true" />
                  <span>{analysisLoading ? 'Analizando lista...' : 'Analizar mi lista'}</span>
                </button>
              </div>
            )}
          </section>

          {analysisError && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-2xl px-5 py-4 flex items-center gap-3 text-sm text-red-900"
            >
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" aria-hidden="true" />
              <span>{analysisError}</span>
            </div>
          )}

          {analysisLoading && (
            <div
              className="bg-white border border-[#DCE4DA] rounded-2xl p-8 text-center space-y-2"
              aria-busy="true"
            >
              <p className="text-base font-bold text-[#142018]">
                Consultando precios en supermercados de Honduras...
              </p>
              <p className="text-sm text-[#55665B]">
                Estamos comparando cada producto de tu lista según disponibilidad real en{' '}
                {HONDURAS_CITIES.find((c) => c.id === city)?.name}.
              </p>
            </div>
          )}

          {analysisResult && !analysisLoading && (
            <div data-testid="list-analysis-results" className="space-y-6">
              {/* Resumen de ahorro y costo por supermercado */}
              <section className="bg-white border border-[#DCE4DA] rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-[#142018]">
                      Resumen comparativo: {analysisResult.listName}
                    </h3>
                    <p className="text-xs text-[#55665B]">
                      Ciudad: {analysisResult.cityName} · Consultado:{' '}
                      {formatOfferTimestamp(analysisResult.fetchedAtIso)}
                    </p>
                  </div>

                  {analysisResult.estimatedSavingsHnl !== null && (
                    <div className="bg-[#EBF4EE] border border-[#C6DFCD] rounded-xl px-4 py-2.5 text-left sm:text-right">
                      <p className="text-xs font-semibold text-[#145332]">
                        Ahorro potencial comprando al menor precio
                      </p>
                      <p className="text-xl font-bold text-[#1B6B42] font-tabular">
                        {formatPrice(analysisResult.estimatedSavingsHnl)}
                      </p>
                    </div>
                  )}
                </div>

                {analysisResult.savingsScopeLabel && (
                  <p className="text-xs text-[#55665B] flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-[#1B6B42] shrink-0" aria-hidden="true" />
                    <span>{analysisResult.savingsScopeLabel}</span>
                  </p>
                )}

                {analysisResult.storeSummaries.length === 0 ? (
                  <div className="bg-[#FAFBF9] border border-[#E2E8E1] rounded-xl p-4 text-sm text-[#55665B]">
                    Ningún supermercado expuso catálogo en línea verificado para{' '}
                    {analysisResult.cityName}. Selecciona Tegucigalpa, San Pedro Sula o La Ceiba
                    para comparar precios en tiempo real.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {analysisResult.storeSummaries.map((store) => {
                      const isBest =
                        analysisResult.bestStore?.supermarketId === store.supermarketId;

                      return (
                        <div
                          key={store.supermarketId}
                          className={`rounded-xl border p-4 space-y-2 ${
                            isBest
                              ? 'border-[#1B6B42] bg-[#F5FAF6]'
                              : 'border-[#E2E8E1] bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-[#142018] inline-flex items-center gap-1.5">
                              <Store className="w-4 h-4 text-[#1B6B42]" aria-hidden="true" />
                              <span>{store.supermarketName}</span>
                            </span>
                            {isBest && (
                              <span className="text-xs font-bold text-[#1B6B42]">
                                Opción más conveniente
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-[#55665B] font-tabular">
                            Coincidencias comparables: {store.matchedItemsCount} de{' '}
                            {store.totalItemsCount} ({store.comparableCoveragePercent}%)
                          </p>

                          {store.isSufficientForTotal && store.basketSubtotalHnl !== null ? (
                            <div>
                              <p className="text-xs text-[#55665B]">
                                {store.isCompleteCoverage
                                  ? 'Total estimado de la lista'
                                  : `Subtotal de ${store.matchedItemsCount} productos encontrados`}
                              </p>
                              <p className="text-xl font-bold text-[#142018] font-tabular">
                                {formatPrice(store.basketSubtotalHnl)}
                              </p>
                            </div>
                          ) : (
                            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                              Datos insuficientes para calcular total completo de lista en este
                              supermercado.
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Comparación producto por producto */}
              <section className="space-y-3" aria-label="Comparación por producto">
                <h3 className="text-lg font-bold text-[#142018] px-1">
                  Detalle por producto ({analysisResult.itemComparisons.length})
                </h3>

                {analysisResult.itemComparisons.map((comp) => (
                  <article
                    key={comp.listItem.id}
                    className="bg-white border border-[#DCE4DA] rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#EDF2EB] pb-3">
                      <div>
                        <h4 className="text-base font-bold text-[#142018]">
                          {comp.listItem.name}
                        </h4>
                        <p className="text-xs text-[#55665B] font-tabular">
                          Cantidad en lista: {comp.listItem.quantity} · Precio anotado:{' '}
                          {formatPrice(comp.listItem.unitPrice)}
                        </p>
                      </div>

                      {comp.cheapestOffer && (
                        <div className="text-left sm:text-right">
                          <span className="text-xs font-semibold text-[#1B6B42] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Más bajo en {comp.cheapestOffer.supermarketName}</span>
                          </span>
                          <p className="text-lg font-bold text-[#142018] font-tabular">
                            {formatPrice(comp.cheapestOffer.currentPriceHnl)}
                          </p>
                        </div>
                      )}
                    </div>

                    <p className="text-xs text-[#55665B]">{comp.matchNote}</p>

                    {!comp.noComparableFound && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {comp.comparableOffers.map((offer, idx) => {
                          const isCheapest = idx === 0 && comp.comparableOffers.length > 1;
                          return (
                            <div
                              key={offer.id}
                              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2 ${
                                isCheapest
                                  ? 'border-[#1B6B42] bg-[#F5FAF6]'
                                  : 'border-[#E2E8E1] bg-[#FAFBF9]'
                              }`}
                            >
                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-[#142018]">
                                    {offer.supermarketName}
                                  </span>
                                  {isCheapest && (
                                    <span className="text-[11px] font-bold text-[#1B6B42]">
                                      Menor precio
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[#55665B] line-clamp-2">
                                  {offer.productName}
                                </p>
                              </div>

                              <div className="flex items-end justify-between gap-2 pt-1">
                                <div>
                                  <p className="text-base font-bold text-[#142018] font-tabular">
                                    {formatPrice(offer.currentPriceHnl)}
                                  </p>
                                  {offer.previousPriceHnl && offer.discountPercent && (
                                    <p className="text-xs text-[#55665B] font-tabular">
                                      <span className="line-through">
                                        {formatPrice(offer.previousPriceHnl)}
                                      </span>{' '}
                                      <span className="font-semibold text-[#1B6B42]">
                                        (-{offer.discountPercent}%)
                                      </span>
                                    </p>
                                  )}
                                </div>

                                <a
                                  href={offer.productUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B6B42] hover:text-[#145332] whitespace-nowrap"
                                >
                                  <span>Ver oferta</span>
                                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                </a>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                ))}
              </section>

              <SourceStatusGrid sources={analysisResult.sources} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function OfferCard({
  offer,
  formatPrice,
}: {
  offer: OfferItem;
  formatPrice: (amountHnl: number) => string;
}) {
  return (
    <article className="bg-white border border-[#DCE4DA] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#B8CCB9] transition-colors">
      <div className="flex items-start gap-3.5">
        <OfferThumbnail src={offer.imageUrl} alt={offer.productName} />

        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-xs font-bold text-[#1B6B42]">{offer.supermarketName}</p>
          <h3 className="text-sm font-bold text-[#142018] leading-snug line-clamp-2">
            {offer.productName}
          </h3>
          <p className="text-xs text-[#55665B]">
            {offer.brand}
            {offer.unitLabel ? ` · ${offer.unitLabel}` : ''}
          </p>
        </div>
      </div>

      <div className="space-y-2 pt-3 border-t border-[#EDF2EB]">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <p className="text-xl font-bold text-[#142018] font-tabular">
              {formatPrice(offer.currentPriceHnl)}
            </p>
            {offer.previousPriceHnl && offer.discountPercent ? (
              <p className="text-xs text-[#55665B] font-tabular">
                Antes <span className="line-through">{formatPrice(offer.previousPriceHnl)}</span> ·{' '}
                <span className="font-bold text-[#1B6B42]">
                  {offer.discountPercent}% de descuento
                </span>
              </p>
            ) : (
              <p className="text-xs text-[#6B7C71]">Precio vigente verificado</p>
            )}
          </div>

          <a
            href={offer.productUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EBF4EE] text-[#145332] text-xs font-semibold hover:bg-[#DCECE1] whitespace-nowrap shrink-0"
          >
            <span>Verificar</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#55665B]">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3 h-3 text-[#1B6B42]" aria-hidden="true" />
            <span>{offer.cityLabel}</span>
          </span>
          <span>Consultado: {formatOfferTimestamp(offer.fetchedAtIso)}</span>
        </div>
      </div>
    </article>
  );
}
