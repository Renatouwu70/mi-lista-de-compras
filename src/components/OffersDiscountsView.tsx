import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgePercent,
  Calendar,
  ExternalLink,
  Info,
  Pencil,
  Plus,
  RefreshCw,
  Scale,
  Search,
  ShoppingBasket,
  Store,
  Tag,
} from 'lucide-react';
import {
  HONDURAS_SUPERMARKETS,
  type HondurasSupermarketId,
  type PromotionRecord,
  type PromotionSortMode,
  type PromotionStatusFilter,
} from '../types/offers';
import { PRODUCT_CATEGORIES, type ShoppingList } from '../types/shopping';
import {
  loadPromotionsStore,
  mergeLiveFetchedPromotions,
  upsertPromotionRecord,
} from '../data/hondurasPromotions';
import { fetchHondurasOffers } from '../services/offersService';
import {
  calculatePromotionsSavingsSummary,
  computePromotionSavingsAmount,
  filterAndSortPromotions,
  getSupermarketMeta,
  getVerificationStatusLabel,
  groupComparablePromotions,
  mapLiveOfferToPromotionRecord,
  resolvePromotionStatus,
} from '../utils/promotionsEngine';
import { formatExchangeRateDate } from '../utils/shoppingMath';
import { getTodayIsoDate } from '../utils/validation';
import { useCurrency } from '../context/CurrencyContext';
import { CategoryBadge } from './CategoryBadge';
import { SupermarketBadge } from './SupermarketBadge';
import { AddPromotionToListModal, PromotionFormModal } from './PromotionModals';

interface OffersDiscountsViewProps {
  lists: readonly ShoppingList[];
  defaultListId: string | null;
  onBack: () => void;
  onOpenAnalyzer: () => void;
  onOpenList: (listId: string) => void;
  onAddPromotionToList: (
    listId: string,
    payload: {
      name: string;
      quantity: number;
      unitPrice: number;
      category: string;
      unit: string;
    }
  ) => Promise<void>;
}

type OffersDiscountsTab = 'cards' | 'comparator';

function PromoThumbnail({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-20 h-20 rounded-xl bg-[#F4F8F3] border border-[#DCE4DA] flex items-center justify-center shrink-0 text-[#1B6B42]">
        <ShoppingBasket className="w-7 h-7" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-20 h-20 rounded-xl object-contain bg-white border border-[#DCE4DA] p-1.5 shrink-0"
    />
  );
}

export function OffersDiscountsView({
  lists,
  defaultListId,
  onBack,
  onOpenAnalyzer,
  onOpenList,
  onAddPromotionToList,
}: OffersDiscountsViewProps) {
  const { formatPrice } = useCurrency();
  const todayIso = getTodayIsoDate();

  const [promotions, setPromotions] = useState<PromotionRecord[]>(() =>
    loadPromotionsStore(todayIso)
  );
  const [activeTab, setActiveTab] = useState<OffersDiscountsTab>('cards');

  const [searchQuery, setSearchQuery] = useState('');
  const [storeFilter, setStoreFilter] = useState<HondurasSupermarketId | 'todas'>('todas');
  const [categoryFilter, setCategoryFilter] = useState<string>('todas');
  const [productFilter, setProductFilter] = useState<string>('todos');
  const [statusFilter, setStatusFilter] = useState<PromotionStatusFilter>('todas');
  const [sortMode, setSortMode] = useState<PromotionSortMode>('highest-discount');

  const [syncLoading, setSyncLoading] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingPromotion, setEditingPromotion] = useState<PromotionRecord | null>(null);
  const [addingPromotion, setAddingPromotion] = useState<PromotionRecord | null>(null);

  const productOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const promo of promotions) {
      if (resolvePromotionStatus(promo, todayIso) !== 'vencida') {
        unique.add(promo.productName);
      }
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'es'));
  }, [promotions, todayIso]);

  const filteredPromotions = useMemo(
    () =>
      filterAndSortPromotions(
        promotions,
        {
          searchQuery,
          supermarketId: storeFilter,
          category: categoryFilter,
          productFilter,
          statusFilter,
          sortMode,
        },
        todayIso
      ),
    [promotions, searchQuery, storeFilter, categoryFilter, productFilter, statusFilter, sortMode, todayIso]
  );

  const comparableGroups = useMemo(
    () => groupComparablePromotions(promotions, todayIso),
    [promotions, todayIso]
  );

  const savingsSummary = useMemo(
    () => calculatePromotionsSavingsSummary(promotions, todayIso),
    [promotions, todayIso]
  );

  const statusCounts = useMemo(() => {
    let vigentes = 0;
    let proximas = 0;
    let pendientes = 0;
    let vencidas = 0;

    for (const promo of promotions) {
      const effective = resolvePromotionStatus(promo, todayIso);
      if (effective === 'vigente') vigentes += 1;
      else if (effective === 'proxima-a-vencer') {
        vigentes += 1;
        proximas += 1;
      } else if (effective === 'pendiente-verificar') pendientes += 1;
      else if (effective === 'vencida') vencidas += 1;
    }

    return {
      todasActivas: vigentes + pendientes,
      vigentes,
      proximas,
      pendientes,
      vencidas,
    };
  }, [promotions, todayIso]);

  const handleSyncLiveOffers = async () => {
    setSyncLoading(true);
    setSyncFeedback(null);
    try {
      const res = await fetchHondurasOffers({
        query: searchQuery.trim(),
        city: 'tegucigalpa',
        category: 'todas',
        supermarket: 'todas',
        sort: 'highest-discount',
        onlyDiscounts: true,
      });

      const mapped = res.offers
        .map((offer) => mapLiveOfferToPromotionRecord(offer, todayIso))
        .filter((item): item is PromotionRecord => item !== null);

      if (mapped.length === 0) {
        setSyncFeedback(
          'Se consultaron los portales en línea disponibles, pero no devolvieron descuentos con precio anterior comprobado en este momento. Puedes registrar promociones manualmente con el botón «Registrar promoción».'
        );
      } else {
        const next = mergeLiveFetchedPromotions(mapped, promotions);
        setPromotions(next);
        setSyncFeedback(
          `Se actualizaron ${mapped.length} promociones verificadas en línea de La Colonia, Paiz y Walmart. Despensa Familiar y Maxi Despensa requieren consulta directa en su portal o registro manual.`
        );
      }
    } catch {
      setSyncFeedback(
        'La consulta automática en línea no está disponible desde este navegador/hosting estático. Conservamos tu base local sin conexión y puedes visitar los enlaces oficiales o registrar promociones manualmente.'
      );
    } finally {
      setSyncLoading(false);
    }
  };

  const handleSaveManualPromotion = (record: PromotionRecord) => {
    const next = upsertPromotionRecord(record, promotions);
    setPromotions(next);
  };

  return (
    <div data-testid="offers-discounts-view" className="space-y-6">
      {/* Encabezado principal */}
      <section className="bg-white border border-[#DCE4DA] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B6B42] hover:text-[#145332] cursor-pointer mb-1"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Volver a mis listas</span>
            </button>
            <h1 className="text-2xl sm:text-[28px] font-bold text-[#142018] tracking-tight">
              Ofertas y descuentos
            </h1>
            <p className="text-[15px] text-[#55665B] leading-relaxed max-w-3xl">
              Consulta promociones en supermercados de Honduras, compara precios equivalentes y
              agrega productos en oferta directamente a tu lista de compras.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenAnalyzer}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#CED9CC] bg-white text-xs sm:text-sm font-semibold text-[#142018] hover:bg-[#F6F8F5] whitespace-nowrap cursor-pointer"
            >
              <Search className="w-4 h-4 text-[#1B6B42]" aria-hidden="true" />
              <span>Comparador en vivo por ciudad</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSyncLiveOffers()}
              disabled={syncLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#B8D5C1] bg-[#EBF4EE] text-xs sm:text-sm font-semibold text-[#145332] hover:bg-[#DCECE1] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${syncLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{syncLoading ? 'Consultando...' : 'Actualizar desde tiendas'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingPromotion(null);
                setFormModalOpen(true);
              }}
              data-testid="open-register-promo-btn"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B6B42] text-white text-xs sm:text-sm font-semibold hover:bg-[#145332] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Registrar promoción</span>
            </button>
          </div>
        </div>

        {syncFeedback && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-[#F4F8F3] border border-[#C6DFCD] text-xs sm:text-sm text-[#145332] flex items-start gap-2.5"
          >
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#1B6B42]" aria-hidden="true" />
            <span>{syncFeedback}</span>
          </div>
        )}

        {/* Directorio de los 5 supermercados de Honduras */}
        <div className="pt-2 border-t border-[#EDF2EB] space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <h2 className="text-xs font-bold text-[#55665B]">
              Supermercados de Honduras (haz clic para filtrar o consulta su sitio oficial)
            </h2>
            {storeFilter !== 'todas' && (
              <button
                type="button"
                onClick={() => setStoreFilter('todas')}
                className="text-xs font-semibold text-[#1B6B42] hover:underline self-start sm:self-auto cursor-pointer"
              >
                Ver los 5 supermercados
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {HONDURAS_SUPERMARKETS.map((store) => {
              const isSelected = storeFilter === store.id;
              return (
                <div
                  key={store.id}
                  data-testid={`supermarket-card-${store.id}`}
                  className={`rounded-xl border p-3 flex flex-col justify-between gap-2 transition-colors ${
                    isSelected
                      ? 'border-[#1B6B42] bg-[#F4F8F3]'
                      : 'border-[#E2E8E1] bg-[#FAFBF9]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setStoreFilter((prev) => (prev === store.id ? 'todas' : store.id))
                    }
                    className="flex items-center gap-2 text-left cursor-pointer w-full"
                  >
                    <span
                      aria-hidden="true"
                      className="w-7 h-7 rounded-lg text-[11px] font-bold text-white flex items-center justify-center shrink-0"
                      style={{ backgroundColor: store.brandColorHex }}
                    >
                      {store.monogram}
                    </span>
                    <span className="text-xs font-bold text-[#142018] leading-tight">
                      {store.name}
                    </span>
                  </button>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#55665B]">
                    <span>{store.supportsLiveApi ? 'Consulta web / manual' : 'Catálogo visual / manual'}</span>
                    <a
                      href={store.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#1B6B42] hover:underline shrink-0"
                    >
                      <span>Sitio</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Apartado de Ahorro Estimado (separado del dinero realmente gastado) */}
      <section
        aria-labelledby="estimated-savings-heading"
        data-testid="estimated-savings-section"
        className="bg-white border border-[#DCE4DA] rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 id="estimated-savings-heading" className="text-lg font-bold text-[#142018]">
              Ahorro estimado con promociones
            </h2>
            <p className="text-xs text-[#55665B]">
              Cálculo referencial (Precio anterior − Precio de oferta). No se mezcla con el gasto
              real registrado en tus listas de compras.
            </p>
          </div>
          {savingsSummary.demoCount > 0 && (
            <span className="text-xs font-medium text-[#55665B]">
              Incluye {savingsSummary.demoCount} ejemplos ilustrativos marcados como demostración
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-[#F8FAF7] border border-[#E2E8E1] rounded-xl p-4">
            <p className="text-xs text-[#55665B] mb-1">Productos en oferta</p>
            <p
              data-testid="savings-total-offers"
              className="text-2xl font-bold text-[#142018] font-tabular"
            >
              {savingsSummary.totalActiveOffers}
            </p>
          </div>

          <div className="bg-[#EBF4EE]/60 border border-[#C6DFCD] rounded-xl p-4">
            <p className="text-xs text-[#145332] mb-1">Ahorro potencial</p>
            <p
              data-testid="savings-potential-amount"
              className="text-2xl font-bold text-[#1B6B42] font-tabular"
            >
              {formatPrice(savingsSummary.totalPotentialSavingsHnl)}
            </p>
          </div>

          <div className="bg-[#F8FAF7] border border-[#E2E8E1] rounded-xl p-4">
            <p className="text-xs text-[#55665B] mb-1">Porcentaje de ahorro</p>
            <p
              data-testid="savings-average-percent"
              className="text-2xl font-bold text-[#142018] font-tabular"
            >
              {savingsSummary.averageSavingsPercent}%
            </p>
          </div>

          <div className="bg-[#F8FAF7] border border-[#E2E8E1] rounded-xl p-4">
            <p className="text-xs text-[#55665B] mb-1">Menor precio registrado</p>
            {savingsSummary.cheapestStoreId ? (
              <div className="pt-0.5 space-y-0.5">
                <SupermarketBadge supermarketId={savingsSummary.cheapestStoreId} compact />
                <p className="text-[11px] text-[#55665B]">
                  {savingsSummary.cheapestStoreWinsCount}{' '}
                  {savingsSummary.cheapestStoreWinsCount === 1 ? 'mejor precio' : 'mejores precios'}
                </p>
              </div>
            ) : (
              <p className="text-sm font-semibold text-[#55665B]">Sin datos aún</p>
            )}
          </div>
        </div>
      </section>

      {/* Navegación de vista y Filtros */}
      <section className="bg-white border border-[#DCE4DA] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div
            role="tablist"
            aria-label="Vista de ofertas y descuentos"
            className="grid grid-cols-1 sm:inline-flex items-center gap-1 p-1 bg-[#F1F5EF] rounded-xl w-full sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'cards'}
              onClick={() => setActiveTab('cards')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
                activeTab === 'cards'
                  ? 'bg-white text-[#142018] shadow-xs'
                  : 'text-[#55665B] hover:text-[#142018]'
              }`}
            >
              <Tag className="w-4 h-4 text-[#1B6B42]" aria-hidden="true" />
              <span>Promociones ({filteredPromotions.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'comparator'}
              onClick={() => setActiveTab('comparator')}
              data-testid="tab-price-comparator"
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
                activeTab === 'comparator'
                  ? 'bg-white text-[#142018] shadow-xs'
                  : 'text-[#55665B] hover:text-[#142018]'
              }`}
            >
              <Scale className="w-4 h-4 text-[#1B6B42]" aria-hidden="true" />
              <span>Comparador de precios ({comparableGroups.length})</span>
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-[#6B7C71] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="discounts-search-input" className="sr-only">
              Buscar promociones por nombre de producto
            </label>
            <input
              id="discounts-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar producto en oferta..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] placeholder:text-[#89998E] focus:outline-none focus:border-[#1B6B42]"
            />
          </div>
        </div>

        {activeTab === 'cards' && (
          <>
            {/* Filtros por supermercado, categoría, producto y orden */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#EDF2EB]">
              <div>
                <label
                  htmlFor="discounts-store-filter"
                  className="block text-xs font-semibold text-[#55665B] mb-1"
                >
                  Supermercado
                </label>
                <select
                  id="discounts-store-filter"
                  value={storeFilter}
                  onChange={(e) =>
                    setStoreFilter(e.target.value as HondurasSupermarketId | 'todas')
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018]"
                >
                  <option value="todas">Todos los supermercados</option>
                  {HONDURAS_SUPERMARKETS.map((store) => (
                    <option key={store.id} value={store.id}>
                      {store.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="discounts-category-filter"
                  className="block text-xs font-semibold text-[#55665B] mb-1"
                >
                  Categoría
                </label>
                <select
                  id="discounts-category-filter"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018]"
                >
                  <option value="todas">Todas las categorías</option>
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="discounts-product-filter"
                  className="block text-xs font-semibold text-[#55665B] mb-1"
                >
                  Producto
                </label>
                <select
                  id="discounts-product-filter"
                  value={productFilter}
                  onChange={(e) => setProductFilter(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018]"
                >
                  <option value="todos">Todos los productos</option>
                  {productOptions.map((prod) => (
                    <option key={prod} value={prod}>
                      {prod}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="discounts-sort-select"
                  className="block text-xs font-semibold text-[#55665B] mb-1"
                >
                  Ordenar por
                </label>
                <select
                  id="discounts-sort-select"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as PromotionSortMode)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018]"
                >
                  <option value="highest-discount">Mayor porcentaje de descuento</option>
                  <option value="lowest-price">Menor precio de oferta</option>
                  <option value="ending-soon">Próximas a finalizar</option>
                  <option value="recently-updated">Actualizadas recientemente</option>
                </select>
              </div>
            </div>

            {/* Filtro por estado de verificación y vigencia */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {(
                [
                  { id: 'todas', label: `Activas y ejemplos (${statusCounts.todasActivas})` },
                  { id: 'vigentes', label: `Ofertas vigentes (${statusCounts.vigentes})` },
                  { id: 'proximas', label: `Próximas a vencer (${statusCounts.proximas})` },
                  {
                    id: 'pendientes',
                    label: `Pendientes de verificar (${statusCounts.pendientes})`,
                  },
                  { id: 'vencidas', label: `Vencidas histórico (${statusCounts.vencidas})` },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`status-filter-${tab.id}`}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#1B6B42] text-white border-[#1B6B42]'
                        : 'bg-[#F8FAF7] text-[#55665B] border-[#DCE4DA] hover:text-[#142018]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Contenido de pestaña activa */}
      {activeTab === 'cards' ? (
        filteredPromotions.length === 0 ? (
          <div className="bg-white border border-[#DCE4DA] rounded-2xl p-8 text-center space-y-3">
            <p className="text-base font-bold text-[#142018]">
              {statusFilter === 'vigentes'
                ? 'No hay ofertas verificadas como vigentes con estos filtros'
                : 'No encontramos promociones con los filtros actuales'}
            </p>
            <p className="text-sm text-[#55665B] max-w-xl mx-auto">
              {statusFilter === 'vigentes'
                ? 'Las demostraciones ilustrativas están en «Pendientes de verificar» para no mostrar ofertas ficticias como vigentes. Haz clic en «Actualizar desde tiendas» o registra una promoción verificada.'
                : 'Prueba limpiando los filtros o registra una nueva promoción consultada en supermercados.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStoreFilter('todas');
                  setCategoryFilter('todas');
                  setProductFilter('todos');
                  setStatusFilter('todas');
                }}
                className="px-4 py-2 rounded-xl border border-[#CED9CC] bg-white text-xs font-semibold text-[#142018] hover:bg-[#F6F8F5] cursor-pointer"
              >
                Restablecer filtros
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingPromotion(null);
                  setFormModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-[#1B6B42] text-white text-xs font-semibold hover:bg-[#145332] cursor-pointer"
              >
                Registrar promoción
              </button>
            </div>
          </div>
        ) : (
          <div
            data-testid="promotions-cards-grid"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {filteredPromotions.map((promo) => {
              const effectiveStatus = resolvePromotionStatus(promo, todayIso);
              const statusLabel = getVerificationStatusLabel(effectiveStatus);
              const savingsAmount = computePromotionSavingsAmount(promo);
              const store = getSupermarketMeta(promo.supermarketId);
              const isExpired = effectiveStatus === 'vencida';

              return (
                <article
                  key={promo.id}
                  data-testid={`promotion-card-${promo.id}`}
                  data-status={effectiveStatus}
                  className={`bg-white border rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                    isExpired
                      ? 'border-[#E2E8E1] opacity-85'
                      : 'border-[#DCE4DA] hover:border-[#B8CCB9]'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Cabecera de supermercado y estado */}
                    <div className="flex items-center justify-between gap-2">
                      <SupermarketBadge supermarketId={promo.supermarketId} />
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPromotion(promo);
                          setFormModalOpen(true);
                        }}
                        aria-label={`Editar promoción ${promo.productName}`}
                        className="p-1.5 rounded-lg text-[#55665B] hover:text-[#142018] hover:bg-[#F1F5EF] cursor-pointer shrink-0"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {/* Aviso obligatorio para ejemplos ilustrativos */}
                    {promo.isDemoExample && (
                      <p className="text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                        Ejemplo ilustrativo de demostración (no es promoción real)
                      </p>
                    )}

                    <div className="flex items-start gap-3.5">
                      <PromoThumbnail src={promo.imageUrl} alt={promo.productName} />

                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="text-base font-bold text-[#142018] leading-snug">
                          {promo.productName}
                        </h3>
                        <p className="text-xs text-[#55665B]">
                          {promo.brand} · {promo.presentation}
                        </p>
                        <div className="pt-0.5">
                          <CategoryBadge category={promo.category} />
                        </div>
                      </div>
                    </div>

                    {/* Precios y descuento */}
                    <div className="bg-[#FAFBF9] border border-[#EDF2EB] rounded-xl p-3.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#55665B] font-tabular">
                          Antes:{' '}
                          <span className="line-through">{formatPrice(promo.regularPriceHnl)}</span>
                        </p>
                        <p className="text-xl font-bold text-[#142018] font-tabular">
                          {formatPrice(promo.offerPriceHnl)}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-sm font-bold text-[#1B6B42] font-tabular">
                          -{promo.discountPercent}%
                        </p>
                        <p className="text-[11px] font-medium text-[#55665B] font-tabular">
                          Ahorras {formatPrice(savingsAmount)}
                        </p>
                      </div>
                    </div>

                    {/* Vigencia, condiciones y verificación */}
                    <div className="space-y-1.5 text-xs text-[#55665B]">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#1B6B42]" aria-hidden="true" />
                          <span>
                            {formatExchangeRateDate(promo.startDate)} al{' '}
                            {formatExchangeRateDate(promo.endDate)}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            effectiveStatus === 'vigente'
                              ? 'text-[#1B6B42]'
                              : effectiveStatus === 'proxima-a-vencer'
                                ? 'text-amber-800'
                                : effectiveStatus === 'vencida'
                                  ? 'text-red-700'
                                  : 'text-[#55665B]'
                          }`}
                        >
                          {statusLabel}
                        </span>
                      </div>

                      <p className="leading-relaxed text-[#55665B]">{promo.conditions}</p>

                      <p className="text-[11px] text-[#6B7C71]">
                        Fuente: {promo.sourceLabel} · Actualizado:{' '}
                        {formatExchangeRateDate(promo.lastUpdatedDate)}
                      </p>
                    </div>
                  </div>

                  {/* Acciones de tarjeta */}
                  <div className="pt-3 border-t border-[#EDF2EB] flex flex-wrap items-center justify-between gap-2">
                    <a
                      href={promo.promotionUrl || store.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#CED9CC] bg-white text-xs font-semibold text-[#142018] hover:bg-[#F6F8F5] whitespace-nowrap"
                    >
                      <span>Consultar promoción</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#1B6B42]" aria-hidden="true" />
                    </a>

                    <button
                      type="button"
                      disabled={isExpired}
                      onClick={() => setAddingPromotion(promo)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B6B42] text-white text-xs font-semibold hover:bg-[#145332] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isExpired ? 'Vencida' : 'Agregar a mi lista'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        /* Pestaña: Comparador de precios equivalentes entre supermercados */
        <section
          aria-label="Comparador de precios entre supermercados"
          data-testid="price-comparator-section"
          className="space-y-4"
        >
          {comparableGroups.length === 0 ? (
            <div className="bg-white border border-[#DCE4DA] rounded-2xl p-8 text-center space-y-2">
              <p className="text-base font-bold text-[#142018]">
                Aún no hay productos equivalentes en 2 o más supermercados
              </p>
              <p className="text-sm text-[#55665B] max-w-xl mx-auto">
                Registra promociones del mismo producto (con marca y presentación equivalente) en
                distintos supermercados para comparar automáticamente cuál ofrece el menor precio.
              </p>
            </div>
          ) : (
            comparableGroups.map((group) => (
              <article
                key={group.groupKey}
                data-testid={`comparator-group-${group.groupKey}`}
                className="bg-white border border-[#DCE4DA] rounded-2xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#EDF2EB] pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold text-[#142018]">{group.displayTitle}</h3>
                      <CategoryBadge category={group.category} />
                    </div>
                    <p className="text-xs text-[#55665B] mt-1">
                      Presentación comparable: <strong>{group.presentationLabel}</strong> ·{' '}
                      {group.offers.length} supermercados comparados
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-xs font-semibold text-[#1B6B42]">
                      Menor precio registrado: {getSupermarketMeta(group.lowestOffer.supermarketId).shortName}
                    </p>
                    <p className="text-sm font-bold text-[#142018] font-tabular">
                      Diferencia entre tiendas: {formatPrice(group.priceSpreadHnl)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {group.offers.map((offer, idx) => {
                    const isLowest = idx === 0;
                    const effectiveStatus = resolvePromotionStatus(offer, todayIso);
                    return (
                      <div
                        key={offer.id}
                        className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                          isLowest
                            ? 'border-[#1B6B42] bg-[#F4F8F3]'
                            : 'border-[#E2E8E1] bg-[#FAFBF9]'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <SupermarketBadge supermarketId={offer.supermarketId} compact />
                            {isLowest && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1B6B42]">
                                <BadgePercent className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Menor precio</span>
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-[#55665B]">
                            {offer.brand} · {offer.presentation}
                            {offer.isDemoExample ? ' · Demostración' : ''}
                          </p>
                          <p className="text-[11px] text-[#6B7C71]">
                            Estado: {getVerificationStatusLabel(effectiveStatus)}
                          </p>
                        </div>

                        <div className="flex items-end justify-between gap-2 pt-2 border-t border-[#E6ECE4]">
                          <div>
                            <p className="text-xl font-bold text-[#142018] font-tabular">
                              {formatPrice(offer.offerPriceHnl)}
                            </p>
                            <p className="text-xs text-[#55665B] font-tabular">
                              Antes{' '}
                              <span className="line-through">
                                {formatPrice(offer.regularPriceHnl)}
                              </span>{' '}
                              (-{offer.discountPercent}%)
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => setAddingPromotion(offer)}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#1B6B42] text-white text-xs font-semibold hover:bg-[#145332] whitespace-nowrap cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Agregar a mi lista</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* Nota informativa de fuentes oficiales */}
      <section className="bg-white border border-[#DCE4DA] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#55665B]">
        <div className="flex items-start gap-2.5">
          <Store className="w-4 h-4 text-[#1B6B42] shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            Fuentes preferentes en Honduras: La Colonia, Paiz, Walmart Honduras, Despensa Familiar y
            Maxi Despensa. Las promociones vencidas dejan de aparecer como vigentes pero permanecen en
            el historial para consulta.
          </p>
        </div>
      </section>

      <PromotionFormModal
        isOpen={formModalOpen}
        editingPromotion={editingPromotion}
        onClose={() => {
          setFormModalOpen(false);
          setEditingPromotion(null);
        }}
        onSave={handleSaveManualPromotion}
      />

      <AddPromotionToListModal
        promotion={addingPromotion}
        lists={lists}
        defaultListId={defaultListId}
        onClose={() => setAddingPromotion(null)}
        onConfirmAdd={onAddPromotionToList}
        onOpenList={onOpenList}
      />
    </div>
  );
}
