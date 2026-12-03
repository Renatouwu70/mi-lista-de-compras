import type { ShoppingItem } from '../types/shopping.ts';
import {
  HONDURAS_CITIES,
  OFFER_CATEGORIES,
  type HonduranCityId,
  type ListAnalysisResponse,
  type OfferCategoryFilter,
  type OfferItem,
  type OfferSortMode,
  type OffersSearchResponse,
  type SourceStatusInfo,
  type SupermarketId,
} from '../types/offers.ts';
import {
  buildListAnalysis,
  calculateDiscountPercent,
  extractProductPresentation,
  scoreOfferForQueryOrItem,
  sortOffers,
} from '../utils/offerComparison.ts';

interface LiveVtexStoreConfig {
  id: 'la-colonia' | 'paiz' | 'walmart';
  name: string;
  baseUrl: string;
  verifiedCities: Partial<Record<HonduranCityId, { regionId: string; cityLabel: string }>>;
  unverifiedCityNotes: Partial<Record<HonduranCityId, string>>;
}

const LIVE_STORES: readonly LiveVtexStoreConfig[] = [
  {
    id: 'la-colonia',
    name: 'Supermercados La Colonia',
    baseUrl: 'https://www.lacolonia.com',
    verifiedCities: {
      tegucigalpa: {
        regionId: 'U1cjbGFjb2xvbmlhMDE=',
        cityLabel: 'Tegucigalpa',
      },
      'san-pedro-sula': {
        regionId: 'U1cjbGFjb2xvbmlhMjE=',
        cityLabel: 'San Pedro Sula',
      },
      todas: {
        regionId: 'U1cjbGFjb2xvbmlhMDE=',
        cityLabel: 'Tegucigalpa y San Pedro Sula (tiendas en línea)',
      },
    },
    unverifiedCityNotes: {
      'la-ceiba': 'La Colonia no expone inventario en línea verificado para La Ceiba; consulta su sitio web directamente.',
      choluteca: 'La Colonia no expone inventario en línea verificado para Choluteca; consulta su sitio web directamente.',
      comayagua: 'La Colonia no expone inventario en línea verificado para Comayagua; consulta su sitio web directamente.',
    },
  },
  {
    id: 'paiz',
    name: 'Supermercados Paiz',
    baseUrl: 'https://www.paiz.com.hn',
    verifiedCities: {
      tegucigalpa: {
        regionId: 'U1cjd2FsbWFydGhud200MDQx',
        cityLabel: 'Tegucigalpa',
      },
      'san-pedro-sula': {
        regionId: 'U1cjd2FsbWFydGhud205NDc=',
        cityLabel: 'San Pedro Sula',
      },
      'la-ceiba': {
        regionId: 'U1cjd2FsbWFydGhud200NDE1',
        cityLabel: 'La Ceiba',
      },
      todas: {
        regionId: 'U1cjd2FsbWFydGhud200MDQx',
        cityLabel: 'Tegucigalpa, San Pedro Sula y La Ceiba (catálogo en línea)',
      },
    },
    unverifiedCityNotes: {
      choluteca:
        'Paiz cuenta con tienda física en Choluteca, pero su catálogo en línea no publica disponibilidad ni precio local verificado para esa ciudad.',
      comayagua:
        'No se pudo comprobar disponibilidad en línea de Paiz para Comayagua; consulta su tienda en línea directamente.',
    },
  },
  {
    id: 'walmart',
    name: 'Walmart Honduras',
    baseUrl: 'https://www.walmart.com.hn',
    verifiedCities: {
      tegucigalpa: {
        regionId: 'U1cjd2FsbWFydGhud200MDQx',
        cityLabel: 'Tegucigalpa',
      },
      'san-pedro-sula': {
        regionId: 'U1cjd2FsbWFydGhud205NDc=',
        cityLabel: 'San Pedro Sula',
      },
      'la-ceiba': {
        regionId: 'U1cjd2FsbWFydGhud200NDE1',
        cityLabel: 'La Ceiba',
      },
      todas: {
        regionId: 'U1cjd2FsbWFydGhud200MDQx',
        cityLabel: 'Tegucigalpa, San Pedro Sula y La Ceiba (catálogo en línea)',
      },
    },
    unverifiedCityNotes: {
      choluteca:
        'Walmart Honduras no publica disponibilidad ni precio en línea verificado para Choluteca.',
      comayagua:
        'Walmart Honduras no publica disponibilidad ni precio en línea verificado para Comayagua.',
    },
  },
];

const REFERENCE_ONLY_SOURCES: readonly SourceStatusInfo[] = [
  {
    supermarketId: 'maxi-despensa',
    name: 'Maxi Despensa y Despensa Familiar',
    status: 'link_only',
    message:
      'Su portal oficial publica promociones visuales sin catálogo JSON/API abierto para consulta automática. Puedes revisar sus ofertas directamente en su sitio.',
    sourceUrl: 'https://maxidespensa.com.hn/precio-bajo-siempre-despensa-y-maxi-despensa-honduras',
    offersCount: 0,
  },
  {
    supermarketId: 'precioshn',
    name: 'Precios HN',
    status: 'restricted',
    message:
      'Precios HN requiere verificación interactiva en navegador (cookies y JavaScript), por lo que no permite consultas automáticas desde servidor.',
    sourceUrl: 'https://precioshn.com/',
    offersCount: 0,
  },
];

interface VtexProduct {
  productId?: string;
  productName?: string;
  brand?: string;
  link?: string;
  linkText?: string;
  categories?: string[];
  items?: Array<{
    itemId?: string;
    name?: string;
    measurementUnit?: string;
    images?: Array<{ imageUrl?: string }>;
    sellers?: Array<{
      sellerId?: string;
      commertialOffer?: {
        Price?: number;
        ListPrice?: number;
        AvailableQuantity?: number;
        IsAvailable?: boolean;
      };
    }>;
  }>;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const CACHE_TTL_MS = 3 * 60 * 1000;
const queryCache = new Map<string, CacheEntry<{ offers: OfferItem[]; error?: string }>>();

function buildVtexSegmentCookie(regionId: string): string {
  const payload = Buffer.from(JSON.stringify({ regionId }), 'utf8').toString('base64');
  return `vtex_segment=${payload}`;
}

function getCityOption(cityId: HonduranCityId) {
  return HONDURAS_CITIES.find((c) => c.id === cityId) ?? HONDURAS_CITIES[0];
}

function normalizeImageUrl(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
  return null;
}

function normalizeProductUrl(baseUrl: string, rawLink?: string, linkText?: string): string {
  if (rawLink && (rawLink.startsWith('http://') || rawLink.startsWith('https://'))) {
    return rawLink;
  }
  if (rawLink && rawLink.startsWith('/')) {
    return `${baseUrl}${rawLink}`;
  }
  if (linkText) {
    return `${baseUrl}/${linkText}/p`;
  }
  return baseUrl;
}

function mapVtexProductToOffer(
  product: VtexProduct,
  store: LiveVtexStoreConfig,
  city: HonduranCityId,
  cityLabel: string,
  fetchedAtIso: string
): OfferItem | null {
  const productName = (product.productName ?? '').trim();
  if (!productName) return null;

  const firstItem = product.items?.[0];
  if (!firstItem || !Array.isArray(firstItem.sellers) || firstItem.sellers.length === 0) {
    return null;
  }

  const availableSeller =
    firstItem.sellers.find(
      (s) =>
        typeof s.commertialOffer?.Price === 'number' &&
        s.commertialOffer.Price > 0 &&
        typeof s.commertialOffer?.AvailableQuantity === 'number' &&
        s.commertialOffer.AvailableQuantity > 0
    ) ?? null;

  if (!availableSeller?.commertialOffer) {
    return null;
  }

  const currentPriceHnl = Math.round(availableSeller.commertialOffer.Price! * 100) / 100;
  const rawListPrice = availableSeller.commertialOffer.ListPrice;
  const previousPriceHnl =
    typeof rawListPrice === 'number' && rawListPrice > currentPriceHnl
      ? Math.round(rawListPrice * 100) / 100
      : null;

  const discountPercent = calculateDiscountPercent(currentPriceHnl, previousPriceHnl);
  const imageUrl = normalizeImageUrl(firstItem.images?.[0]?.imageUrl);
  const productUrl = normalizeProductUrl(store.baseUrl, product.link, product.linkText);
  const presentation = extractProductPresentation(productName);
  const rawCat = product.categories?.[0] ?? '';
  const cleanCategory = rawCat
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(-1)[0] ?? 'Supermercado';

  const verifiedCities: HonduranCityId[] =
    city === 'todas'
      ? (Object.keys(store.verifiedCities).filter((c) => c !== 'todas') as HonduranCityId[])
      : [city];

  return {
    id: `${store.id}:${product.productId ?? firstItem.itemId ?? productName}`,
    productName,
    brand: (product.brand ?? '').trim() || store.name,
    supermarketId: store.id,
    supermarketName: store.name,
    currentPriceHnl,
    previousPriceHnl,
    discountPercent,
    imageUrl,
    productUrl,
    availableCities: verifiedCities,
    cityLabel,
    measurementUnit: firstItem.measurementUnit ?? 'un',
    unitLabel: presentation?.label ?? null,
    categoryName: cleanCategory,
    fetchedAtIso,
  };
}

async function fetchStoreOffers(params: {
  store: LiveVtexStoreConfig;
  query: string;
  city: HonduranCityId;
  onlyDiscounts?: boolean;
  count?: number;
}): Promise<{ offers: OfferItem[]; error?: string }> {
  const { store, query, city, onlyDiscounts = false, count = 18 } = params;
  const cityMeta = store.verifiedCities[city];
  if (!cityMeta) {
    return { offers: [] };
  }

  const normalizedQuery = query.trim();
  const cacheKey = `${store.id}|${city}|${normalizedQuery.toLowerCase()}|${onlyDiscounts ? 'disc' : 'rel'}|${count}`;
  const cached = queryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const url = new URL('/api/io/_v/api/intelligent-search/product_search/', store.baseUrl);
  if (normalizedQuery) {
    url.searchParams.set('query', normalizedQuery);
  }
  url.searchParams.set('count', String(count));
  if (onlyDiscounts || !normalizedQuery) {
    url.searchParams.set('sort', 'discount:desc');
  }

  const fetchedAtIso = new Date().toISOString();

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'MiListaDeCompras/1.0 (+https://milistadecompras.app)',
        Cookie: buildVtexSegmentCookie(cityMeta.regionId),
      },
      signal: AbortSignal.timeout(9500),
    });

    if (!response.ok) {
      const result = {
        offers: [],
        error: `${store.name} respondió con estado HTTP ${response.status}.`,
      };
      return result;
    }

    const payload = (await response.json()) as { products?: VtexProduct[] };
    const products = Array.isArray(payload.products) ? payload.products : [];
    const offers: OfferItem[] = [];

    for (const product of products) {
      const mapped = mapVtexProductToOffer(product, store, city, cityMeta.cityLabel, fetchedAtIso);
      if (mapped) {
        offers.push(mapped);
      }
    }

    const result = { offers };
    queryCache.set(cacheKey, { value: result, expiresAt: Date.now() + CACHE_TTL_MS });
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error de conexión';
    return {
      offers: [],
      error: `No se pudo consultar ${store.name} en este momento (${message}).`,
    };
  }
}

export async function searchHondurasOffers(input: {
  query?: string;
  city?: HonduranCityId;
  category?: OfferCategoryFilter;
  supermarket?: SupermarketId | 'todas';
  sort?: OfferSortMode;
  onlyDiscounts?: boolean;
}): Promise<OffersSearchResponse> {
  const city: HonduranCityId =
    input.city && HONDURAS_CITIES.some((c) => c.id === input.city) ? input.city : 'tegucigalpa';
  const category: OfferCategoryFilter =
    input.category && OFFER_CATEGORIES.some((c) => c.id === input.category) ? input.category : 'todas';
  const sortMode: OfferSortMode = input.sort ?? 'relevance';
  const selectedStore = input.supermarket ?? 'todas';

  const categoryDef = OFFER_CATEGORIES.find((c) => c.id === category);
  const trimmedQuery = (input.query ?? '').trim();
  const effectiveQuery =
    trimmedQuery || (category !== 'todas' ? categoryDef?.defaultQuery ?? '' : 'arroz leche frijoles aceite cafe');

  const fetchedAtIso = new Date().toISOString();
  const cityOption = getCityOption(city);

  const storesToQuery = LIVE_STORES.filter(
    (s) => selectedStore === 'todas' || selectedStore === s.id
  );

  const storeResults = await Promise.all(
    storesToQuery.map(async (store) => {
      const cityMeta = store.verifiedCities[city];
      if (!cityMeta) {
        const status: SourceStatusInfo = {
          supermarketId: store.id,
          name: store.name,
          status: 'unverified_city',
          message:
            store.unverifiedCityNotes[city] ??
            `${store.name} no publica disponibilidad en línea verificada para ${cityOption.name}.`,
          sourceUrl: store.baseUrl,
          offersCount: 0,
        };
        return { offers: [] as OfferItem[], status };
      }

      const res = await fetchStoreOffers({
        store,
        query: effectiveQuery,
        city,
        onlyDiscounts: input.onlyDiscounts || (!trimmedQuery && category === 'todas'),
        count: 16,
      });

      const filteredByQuery = trimmedQuery
        ? res.offers.filter((offer) => scoreOfferForQueryOrItem(trimmedQuery, offer) > -20)
        : res.offers;

      const filteredDiscounts = input.onlyDiscounts
        ? filteredByQuery.filter((o) => (o.discountPercent ?? 0) > 0)
        : filteredByQuery;

      const status: SourceStatusInfo = res.error
        ? {
            supermarketId: store.id,
            name: store.name,
            status: 'error',
            message: res.error,
            sourceUrl: store.baseUrl,
            offersCount: 0,
          }
        : {
            supermarketId: store.id,
            name: store.name,
            status: 'ok',
            message: `Catálogo en línea consultado para ${cityMeta.cityLabel}.`,
            sourceUrl: store.baseUrl,
            offersCount: filteredDiscounts.length,
          };

      return { offers: filteredDiscounts, status };
    })
  );

  const allOffers = storeResults.flatMap((r) => r.offers);
  const sortedOffers = sortOffers(allOffers, sortMode);

  const sources: SourceStatusInfo[] = [
    ...storeResults.map((r) => r.status),
    ...REFERENCE_ONLY_SOURCES,
  ];

  return {
    query: trimmedQuery,
    city,
    cityName: cityOption.name,
    category,
    fetchedAtIso,
    offers: sortedOffers,
    sources,
  };
}

export async function analyzeShoppingListInHonduras(input: {
  listId: string;
  listName: string;
  city?: HonduranCityId;
  items: ShoppingItem[];
}): Promise<ListAnalysisResponse> {
  const city: HonduranCityId =
    input.city && HONDURAS_CITIES.some((c) => c.id === input.city) ? input.city : 'tegucigalpa';
  const cityOption = getCityOption(city);
  const fetchedAtIso = new Date().toISOString();

  // Limitar a un máximo prudente por solicitud y quitar duplicados de consulta
  const itemsToAnalyze = input.items.slice(0, 25);

  const storeSourceStatuses = new Map<SupermarketId, SourceStatusInfo>();
  for (const store of LIVE_STORES) {
    const cityMeta = store.verifiedCities[city];
    if (!cityMeta) {
      storeSourceStatuses.set(store.id, {
        supermarketId: store.id,
        name: store.name,
        status: 'unverified_city',
        message:
          store.unverifiedCityNotes[city] ??
          `${store.name} no publica disponibilidad en línea verificada para ${cityOption.name}.`,
        sourceUrl: store.baseUrl,
        offersCount: 0,
      });
    } else {
      storeSourceStatuses.set(store.id, {
        supermarketId: store.id,
        name: store.name,
        status: 'ok',
        message: `Catálogo en línea consultado para ${cityMeta.cityLabel}.`,
        sourceUrl: store.baseUrl,
        offersCount: 0,
      });
    }
  }

  const candidatesByItemId: Record<string, OfferItem[]> = {};

  // Ejecutar búsquedas en lotes pequeños concurrentes para no saturar los servidores de origen
  const BATCH_SIZE = 4;
  for (let i = 0; i < itemsToAnalyze.length; i += BATCH_SIZE) {
    const batch = itemsToAnalyze.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (item) => {
        const storePromises = LIVE_STORES.map(async (store) => {
          if (!store.verifiedCities[city]) {
            return [] as OfferItem[];
          }
          const res = await fetchStoreOffers({
            store,
            query: item.name,
            city,
            count: 8,
          });
          if (res.error) {
            const existing = storeSourceStatuses.get(store.id);
            if (existing && existing.offersCount === 0) {
              storeSourceStatuses.set(store.id, {
                ...existing,
                status: 'error',
                message: res.error,
              });
            }
          } else {
            const existing = storeSourceStatuses.get(store.id);
            if (existing) {
              storeSourceStatuses.set(store.id, {
                ...existing,
                offersCount: existing.offersCount + res.offers.length,
              });
            }
          }
          return res.offers;
        });

        const perStore = await Promise.all(storePromises);
        candidatesByItemId[item.id] = perStore.flat();
      })
    );
  }

  const sources: SourceStatusInfo[] = [
    ...Array.from(storeSourceStatuses.values()),
    ...REFERENCE_ONLY_SOURCES,
  ];

  return buildListAnalysis({
    listId: input.listId,
    listName: input.listName,
    city,
    cityName: cityOption.name,
    fetchedAtIso,
    items: itemsToAnalyze,
    candidatesByItemId,
    sources,
  });
}
