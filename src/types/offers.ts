import type { ShoppingItem } from './shopping.ts';

export type HonduranCityId =
  | 'todas'
  | 'tegucigalpa'
  | 'san-pedro-sula'
  | 'la-ceiba'
  | 'choluteca'
  | 'comayagua';

export type SupermarketId =
  | 'la-colonia'
  | 'paiz'
  | 'walmart'
  | 'despensa-familiar'
  | 'maxi-despensa'
  | 'precioshn';

export type OfferCategoryFilter =
  | 'todas'
  | 'despensa'
  | 'lacteos'
  | 'bebidas'
  | 'limpieza'
  | 'carnes'
  | 'cuidado-personal';

export type OfferSortMode = 'relevance' | 'lowest-price' | 'highest-discount';

export interface HonduranCityOption {
  id: HonduranCityId;
  name: string;
  regionLabel: string;
}

export interface OfferItem {
  id: string;
  productName: string;
  brand: string;
  supermarketId: SupermarketId;
  supermarketName: string;
  currentPriceHnl: number;
  previousPriceHnl: number | null;
  discountPercent: number | null;
  imageUrl: string | null;
  productUrl: string;
  availableCities: HonduranCityId[];
  cityLabel: string;
  measurementUnit: string;
  unitLabel: string | null;
  categoryName: string;
  fetchedAtIso: string;
}

export interface SourceStatusInfo {
  supermarketId: SupermarketId;
  name: string;
  status: 'ok' | 'unverified_city' | 'link_only' | 'restricted' | 'error';
  message: string;
  sourceUrl: string;
  offersCount: number;
}

export interface OffersSearchResponse {
  query: string;
  city: HonduranCityId;
  cityName: string;
  category: OfferCategoryFilter;
  fetchedAtIso: string;
  offers: OfferItem[];
  sources: SourceStatusInfo[];
}

export interface ListItemComparison {
  listItem: ShoppingItem;
  comparableOffers: OfferItem[];
  cheapestOffer: OfferItem | null;
  hasDiscount: boolean;
  noComparableFound: boolean;
  matchNote: string;
}

export interface StoreBasketSummary {
  supermarketId: SupermarketId;
  supermarketName: string;
  matchedItemsCount: number;
  totalItemsCount: number;
  isCompleteCoverage: boolean;
  isSufficientForTotal: boolean;
  basketSubtotalHnl: number | null;
  comparableCoveragePercent: number;
}

export interface ListAnalysisResponse {
  listId: string;
  listName: string;
  city: HonduranCityId;
  cityName: string;
  fetchedAtIso: string;
  itemComparisons: ListItemComparison[];
  storeSummaries: StoreBasketSummary[];
  bestStore: StoreBasketSummary | null;
  estimatedSavingsHnl: number | null;
  savingsScopeLabel: string | null;
  sources: SourceStatusInfo[];
}

export const HONDURAS_CITIES: readonly HonduranCityOption[] = [
  {
    id: 'tegucigalpa',
    name: 'Tegucigalpa',
    regionLabel: 'Francisco Morazán',
  },
  {
    id: 'san-pedro-sula',
    name: 'San Pedro Sula',
    regionLabel: 'Cortés',
  },
  {
    id: 'la-ceiba',
    name: 'La Ceiba',
    regionLabel: 'Atlántida',
  },
  {
    id: 'choluteca',
    name: 'Choluteca',
    regionLabel: 'Choluteca',
  },
  {
    id: 'comayagua',
    name: 'Comayagua',
    regionLabel: 'Comayagua',
  },
  {
    id: 'todas',
    name: 'Todo Honduras (ciudades verificadas)',
    regionLabel: 'Cobertura nacional en línea',
  },
];

export const OFFER_CATEGORIES: ReadonlyArray<{
  id: OfferCategoryFilter;
  label: string;
  defaultQuery: string;
}> = [
  { id: 'todas', label: 'Todas las categorías', defaultQuery: '' },
  { id: 'despensa', label: 'Arroz, frijoles y despensa', defaultQuery: 'arroz frijoles aceite azucar' },
  { id: 'lacteos', label: 'Lácteos y huevos', defaultQuery: 'leche huevos queso' },
  { id: 'bebidas', label: 'Café y bebidas', defaultQuery: 'cafe jugo agua' },
  { id: 'limpieza', label: 'Limpieza y papel higiénico', defaultQuery: 'detergente papel higienico cloro' },
  { id: 'carnes', label: 'Carnes y pollo', defaultQuery: 'pollo carne' },
  { id: 'cuidado-personal', label: 'Cuidado personal', defaultQuery: 'jabon shampoo pasta dental' },
];

export const QUICK_OFFER_SEARCHES: readonly string[] = [
  'Arroz',
  'Frijoles',
  'Leche',
  'Huevos',
  'Aceite',
  'Azúcar',
  'Café',
  'Detergente',
  'Papel higiénico',
  'Limpieza',
];

// ============================================================================
// Módulo de Ofertas y Descuentos locales + Comparador de supermercados
// ============================================================================

export type HondurasSupermarketId =
  | 'la-colonia'
  | 'paiz'
  | 'walmart'
  | 'despensa-familiar'
  | 'maxi-despensa';

export interface HondurasSupermarketMeta {
  id: HondurasSupermarketId;
  name: string;
  shortName: string;
  monogram: string;
  brandColorHex: string;
  badgeBgClass: string;
  badgeTextClass: string;
  badgeBorderClass: string;
  officialUrl: string;
  supportsLiveApi: boolean;
}

export const HONDURAS_SUPERMARKETS: readonly HondurasSupermarketMeta[] = [
  {
    id: 'la-colonia',
    name: 'Supermercados La Colonia',
    shortName: 'La Colonia',
    monogram: 'LC',
    brandColorHex: '#007A33',
    badgeBgClass: 'bg-[#E9F6EE]',
    badgeTextClass: 'text-[#00662B]',
    badgeBorderClass: 'border-[#B6DFC5]',
    officialUrl: 'https://www.lacolonia.com/',
    supportsLiveApi: true,
  },
  {
    id: 'paiz',
    name: 'Supermercados Paiz',
    shortName: 'Paiz',
    monogram: 'PZ',
    brandColorHex: '#C8102E',
    badgeBgClass: 'bg-[#FDECEF]',
    badgeTextClass: 'text-[#A80D26]',
    badgeBorderClass: 'border-[#F5BFC8]',
    officialUrl: 'https://www.paiz.com.hn/',
    supportsLiveApi: true,
  },
  {
    id: 'walmart',
    name: 'Walmart Honduras',
    shortName: 'Walmart',
    monogram: 'WM',
    brandColorHex: '#0071CE',
    badgeBgClass: 'bg-[#EBF4FC]',
    badgeTextClass: 'text-[#005BA6]',
    badgeBorderClass: 'border-[#B9DAF7]',
    officialUrl: 'https://www.walmart.com.hn/',
    supportsLiveApi: true,
  },
  {
    id: 'despensa-familiar',
    name: 'Despensa Familiar',
    shortName: 'Despensa Familiar',
    monogram: 'DF',
    brandColorHex: '#D9531E',
    badgeBgClass: 'bg-[#FDF0EB]',
    badgeTextClass: 'text-[#B33D0E]',
    badgeBorderClass: 'border-[#F6C8B6]',
    officialUrl: 'https://www.despensafamiliar.com/',
    supportsLiveApi: false,
  },
  {
    id: 'maxi-despensa',
    name: 'Maxi Despensa',
    shortName: 'Maxi Despensa',
    monogram: 'MD',
    brandColorHex: '#004B93',
    badgeBgClass: 'bg-[#ECF2FA]',
    badgeTextClass: 'text-[#003D78]',
    badgeBorderClass: 'border-[#B8CCE6]',
    officialUrl: 'https://www.maxidespensa.com/',
    supportsLiveApi: false,
  },
];

export type PromotionVerificationStatus =
  | 'vigente'
  | 'proxima-a-vencer'
  | 'vencida'
  | 'pendiente-verificar';

export type PromotionStatusFilter =
  | 'vigentes'
  | 'proximas'
  | 'pendientes'
  | 'vencidas'
  | 'todas';

export type PromotionSortMode =
  | 'highest-discount'
  | 'lowest-price'
  | 'ending-soon'
  | 'recently-updated';

export interface PromotionRecord {
  id: string;
  productName: string;
  brand: string;
  presentation: string;
  category: string;
  supermarketId: HondurasSupermarketId;
  regularPriceHnl: number;
  offerPriceHnl: number;
  discountPercent: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  conditions: string;
  imageUrl: string | null;
  promotionUrl: string;
  sourceLabel: string;
  lastUpdatedDate: string; // YYYY-MM-DD
  verificationStatus: PromotionVerificationStatus;
  isDemoExample?: boolean;
  isLiveFetched?: boolean;
}

export interface PromotionComparableGroup {
  groupKey: string;
  displayTitle: string;
  presentationLabel: string;
  category: string;
  lowestOffer: PromotionRecord;
  highestOffer: PromotionRecord;
  priceSpreadHnl: number;
  offers: PromotionRecord[];
}

export interface PromotionsSavingsSummary {
  totalActiveOffers: number;
  totalPotentialSavingsHnl: number;
  averageSavingsPercent: number;
  cheapestStoreId: HondurasSupermarketId | null;
  cheapestStoreName: string | null;
  cheapestStoreWinsCount: number;
  expiredArchivedCount: number;
  demoCount: number;
}

