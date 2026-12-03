import type { ShoppingItem } from '../types/shopping.ts';
import type {
  HonduranCityId,
  ListAnalysisResponse,
  ListItemComparison,
  OfferItem,
  OfferSortMode,
  SourceStatusInfo,
  StoreBasketSummary,
  SupermarketId,
} from '../types/offers.ts';
import { roundCurrency } from './shoppingMath.ts';

export interface ProductPresentation {
  rawAmount: number;
  rawUnit: string;
  dimension: 'mass' | 'volume' | 'count';
  baseAmount: number;
  label: string;
  multipackCount: number;
}

const STOP_WORDS = new Set([
  'de',
  'del',
  'la',
  'las',
  'el',
  'los',
  'con',
  'sin',
  'para',
  'en',
  'y',
  'por',
  'marca',
  'super',
  'extra',
  'plus',
  'x',
  'un',
  'una',
]);

// Palabras que indican un derivado/preparación distinta cuando el usuario busca el ingrediente base
const DERIVATIVE_TRAP_TERMS: ReadonlyArray<{
  baseQuery: string;
  trapWords: string[];
}> = [
  {
    baseQuery: 'leche',
    trapWords: ['pastel', 'torta', 'dulce', 'tableta', 'galleta', 'helado', 'chocolate', 'cereal', 'tres leches'],
  },
  {
    baseQuery: 'arroz',
    trapWords: ['cereal', 'galleta', 'tostada', 'leche', 'harina', 'inflado', 'crisp'],
  },
  {
    baseQuery: 'cafe',
    trapWords: ['cremora', 'crema', 'azucar', 'galleta', 'filtro', 'cafetera', 'taza'],
  },
  {
    baseQuery: 'azucar',
    trapWords: ['galleta', 'cereal', 'bebida', 'jugo', 'refresco', 'leche'],
  },
  {
    baseQuery: 'frijoles',
    trapWords: ['salsa', 'tortilla', 'nachos', 'dip'],
  },
  {
    baseQuery: 'aceite',
    trapWords: ['atun', 'sardina', 'papa', 'galleta', 'motor'],
  },
  {
    baseQuery: 'pollo',
    trapWords: ['consome', 'cubito', 'sopa', 'fideo', 'caldo', 'sazonador'],
  },
  {
    baseQuery: 'manzanas',
    trapWords: ['vinagre', 'jugo', 'sidra', 'compota', 'cereal', 'te'],
  },
  {
    baseQuery: 'pan',
    trapWords: ['rallado', 'sartén', 'sarten', 'budin'],
  },
];

export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9.,/\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function calculateDiscountPercent(
  currentPrice: number,
  previousPrice: number | null | undefined
): number | null {
  if (
    previousPrice === null ||
    previousPrice === undefined ||
    !Number.isFinite(currentPrice) ||
    !Number.isFinite(previousPrice)
  ) {
    return null;
  }
  if (currentPrice <= 0 || previousPrice <= currentPrice) {
    return null;
  }
  const pct = Math.round(((previousPrice - currentPrice) / previousPrice) * 100);
  return pct > 0 ? pct : null;
}

export function extractProductPresentation(text: string): ProductPresentation | null {
  const normalized = normalizeSearchText(text);
  if (!normalized) return null;

  let multipackCount = 1;
  const packMatch = normalized.match(/\b(\d{1,2})\s*(?:pack|pk|paquete|unidades|uds|un)\b/);
  if (packMatch) {
    const count = Number(packMatch[1]);
    if (Number.isFinite(count) && count >= 2 && count <= 48) {
      multipackCount = count;
    }
  }

  const measureRegex =
    /(\d+(?:[.,]\d+)?)\s*(kg|kilo|kilos|g|gr|grs|gramos|lb|lbs|libra|libras|oz|onzas|l|lt|lts|litro|litros|ml|cc)\b/i;
  const match = normalized.match(measureRegex);
  if (match) {
    const amount = Number(match[1].replace(',', '.'));
    const unit = match[2].toLowerCase();
    if (!Number.isFinite(amount) || amount <= 0) return null;

    if (unit === 'kg' || unit === 'kilo' || unit === 'kilos') {
      return {
        rawAmount: amount,
        rawUnit: 'kg',
        dimension: 'mass',
        baseAmount: amount * 1000,
        label: `${amount} kg`,
        multipackCount,
      };
    }
    if (unit === 'g' || unit === 'gr' || unit === 'grs' || unit === 'gramos') {
      return {
        rawAmount: amount,
        rawUnit: 'g',
        dimension: 'mass',
        baseAmount: amount,
        label: `${amount} g`,
        multipackCount,
      };
    }
    if (unit === 'lb' || unit === 'lbs' || unit === 'libra' || unit === 'libras') {
      return {
        rawAmount: amount,
        rawUnit: 'lb',
        dimension: 'mass',
        baseAmount: amount * 453.592,
        label: `${amount} lb`,
        multipackCount,
      };
    }
    if (unit === 'oz' || unit === 'onzas') {
      return {
        rawAmount: amount,
        rawUnit: 'oz',
        dimension: 'mass',
        baseAmount: amount * 28.3495,
        label: `${amount} oz`,
        multipackCount,
      };
    }
    if (unit === 'l' || unit === 'lt' || unit === 'lts' || unit === 'litro' || unit === 'litros') {
      return {
        rawAmount: amount,
        rawUnit: 'L',
        dimension: 'volume',
        baseAmount: amount * 1000,
        label: `${amount} L`,
        multipackCount,
      };
    }
    if (unit === 'ml' || unit === 'cc') {
      return {
        rawAmount: amount,
        rawUnit: 'ml',
        dimension: 'volume',
        baseAmount: amount,
        label: `${amount} ml`,
        multipackCount,
      };
    }
  }

  const countOnly = normalized.match(/\b(\d{1,3})\s*(?:un|und|uds|unidades|rollos|piezas|pzas|huevos)\b/i);
  if (countOnly) {
    const count = Number(countOnly[1]);
    if (Number.isFinite(count) && count > 0) {
      return {
        rawAmount: count,
        rawUnit: 'un',
        dimension: 'count',
        baseAmount: count,
        label: `${count} un`,
        multipackCount: 1,
      };
    }
  }

  return null;
}

export function arePresentationsCompatible(
  target: ProductPresentation | null,
  candidate: ProductPresentation | null
): boolean {
  if (!target || !candidate) return true;
  if (target.dimension !== candidate.dimension) return false;
  if (target.multipackCount !== candidate.multipackCount) {
    // No comparar un multipack de 3 o 6 unidades como equivalente a una unidad individual
    if (Math.max(target.multipackCount, candidate.multipackCount) >= 2) {
      return false;
    }
  }
  const ratio = candidate.baseAmount / target.baseAmount;
  return ratio >= 0.72 && ratio <= 1.38;
}

export function tokenizeProductName(input: string): string[] {
  const normalized = normalizeSearchText(input)
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:kg|kilo|kilos|g|gr|grs|gramos|lb|lbs|libra|libras|oz|onzas|l|lt|lts|litro|litros|ml|cc|un|und|uds|unidades|pack|pk)\b/g, ' ')
    .replace(/\b\d+\b/g, ' ');

  return normalized
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

function singularizeSpanishToken(token: string): string {
  if (token.endsWith('es') && token.length > 4) {
    return token.slice(0, -2);
  }
  if (token.endsWith('s') && token.length > 3) {
    return token.slice(0, -1);
  }
  return token;
}

export function scoreOfferForQueryOrItem(
  itemOrQuery: string,
  offer: Pick<OfferItem, 'productName' | 'brand' | 'categoryName'>
): number {
  const rawTokens = tokenizeProductName(itemOrQuery);
  if (rawTokens.length === 0) return 0;

  const queryNormalized = normalizeSearchText(itemOrQuery);
  const titleNormalized = normalizeSearchText(offer.productName);
  const brandNormalized = normalizeSearchText(offer.brand);
  const fullNormalized = `${titleNormalized} ${brandNormalized}`;

  // Verificar palabras trampa (ej. buscar "leche" y evitar "pastel tres leches" o "dulce de leche")
  for (const trap of DERIVATIVE_TRAP_TERMS) {
    const queryHasBase = rawTokens.some(
      (t) => t === trap.baseQuery || singularizeSpanishToken(t) === singularizeSpanishToken(trap.baseQuery)
    );
    if (queryHasBase) {
      const userExplicitlyAskedForTrap = trap.trapWords.some((tw) => queryNormalized.includes(tw));
      if (!userExplicitlyAskedForTrap) {
        const offerHasTrap = trap.trapWords.some((tw) => titleNormalized.includes(tw));
        if (offerHasTrap) {
          return -100;
        }
      }
    }
  }

  let matchedTokens = 0;
  let primaryMatched = false;

  rawTokens.forEach((token, index) => {
    const singular = singularizeSpanishToken(token);
    const matchesExact =
      fullNormalized.includes(` ${token} `) ||
      fullNormalized.startsWith(`${token} `) ||
      fullNormalized.endsWith(` ${token}`) ||
      fullNormalized === token;
    const matchesSubstring =
      fullNormalized.includes(token) || (singular.length >= 3 && fullNormalized.includes(singular));

    if (matchesExact || matchesSubstring) {
      matchedTokens += matchesExact ? 1.2 : 1;
      if (index === 0) {
        primaryMatched = true;
      }
    }
  });

  if (!primaryMatched && matchedTokens < 1) {
    return -50;
  }

  const coverage = matchedTokens / rawTokens.length;
  if (rawTokens.length >= 2 && coverage < 0.45) {
    return -20;
  }

  let score = coverage * 60;

  if (titleNormalized.startsWith(rawTokens[0])) {
    score += 20;
  }
  if (primaryMatched) {
    score += 15;
  }

  // Verificar compatibilidad de presentación/cantidad si el usuario especificó medida
  const targetPresentation = extractProductPresentation(itemOrQuery);
  const candidatePresentation = extractProductPresentation(offer.productName);

  if (targetPresentation) {
    if (!candidatePresentation) {
      score -= 25;
    } else if (!arePresentationsCompatible(targetPresentation, candidatePresentation)) {
      return -80;
    } else {
      score += 30;
    }
  } else if (candidatePresentation && candidatePresentation.multipackCount >= 4) {
    // Sin medida explícita, evitar que multipacks enormes desplacen presentaciones regulares
    score -= 10;
  }

  return Math.round(score);
}

export function sortOffers(offers: readonly OfferItem[], sortMode: OfferSortMode): OfferItem[] {
  const copy = [...offers];
  if (sortMode === 'lowest-price') {
    return copy.sort((a, b) => a.currentPriceHnl - b.currentPriceHnl);
  }
  if (sortMode === 'highest-discount') {
    return copy.sort((a, b) => {
      const da = a.discountPercent ?? 0;
      const db = b.discountPercent ?? 0;
      if (db !== da) return db - da;
      return a.currentPriceHnl - b.currentPriceHnl;
    });
  }
  return copy;
}

export function buildListAnalysis(params: {
  listId: string;
  listName: string;
  city: HonduranCityId;
  cityName: string;
  fetchedAtIso: string;
  items: readonly ShoppingItem[];
  candidatesByItemId: Record<string, OfferItem[]>;
  sources: SourceStatusInfo[];
}): ListAnalysisResponse {
  const { listId, listName, city, cityName, fetchedAtIso, items, candidatesByItemId, sources } = params;

  const itemComparisons: ListItemComparison[] = [];
  const activeStoreIds: SupermarketId[] = sources
    .filter((s) => s.status === 'ok')
    .map((s) => s.supermarketId);

  const storeNameById = new Map<SupermarketId, string>();
  for (const s of sources) {
    storeNameById.set(s.supermarketId, s.name);
  }

  // Para calcular ahorro real solo sobre productos comparables en común entre >= 2 tiendas
  const commonComparablePricesByStore = new Map<SupermarketId, number>();
  const matchedCountsByStore = new Map<SupermarketId, number>();
  const matchedTotalsByStore = new Map<SupermarketId, number>();

  for (const storeId of activeStoreIds) {
    matchedCountsByStore.set(storeId, 0);
    matchedTotalsByStore.set(storeId, 0);
  }

  for (const item of items) {
    const rawCandidates = candidatesByItemId[item.id] ?? [];
    const scored = rawCandidates
      .map((offer) => ({
        offer,
        score: scoreOfferForQueryOrItem(item.name, offer),
      }))
      .filter((entry) => entry.score >= 30)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.offer.currentPriceHnl - b.offer.currentPriceHnl;
      });

    if (scored.length === 0) {
      itemComparisons.push({
        listItem: item,
        comparableOffers: [],
        cheapestOffer: null,
        hasDiscount: false,
        noComparableFound: true,
        matchNote: 'No se encontró una coincidencia comparable verificada en los catálogos en línea.',
      });
      continue;
    }

    // Fijar presentación de referencia si el producto de la lista no traía medida explícita
    const explicitPresentation = extractProductPresentation(item.name);
    const anchorPresentation =
      explicitPresentation ?? extractProductPresentation(scored[0].offer.productName);

    const bestPerStore = new Map<SupermarketId, { offer: OfferItem; score: number }>();

    for (const entry of scored) {
      const candidatePres = extractProductPresentation(entry.offer.productName);
      if (anchorPresentation && candidatePres) {
        if (!arePresentationsCompatible(anchorPresentation, candidatePres)) {
          continue;
        }
      }

      const existing = bestPerStore.get(entry.offer.supermarketId);
      if (
        !existing ||
        entry.score > existing.score + 10 ||
        (Math.abs(entry.score - existing.score) <= 10 &&
          entry.offer.currentPriceHnl < existing.offer.currentPriceHnl)
      ) {
        bestPerStore.set(entry.offer.supermarketId, entry);
      }
    }

    const comparableOffers = Array.from(bestPerStore.values())
      .map((e) => e.offer)
      .sort((a, b) => a.currentPriceHnl - b.currentPriceHnl);

    if (comparableOffers.length === 0) {
      itemComparisons.push({
        listItem: item,
        comparableOffers: [],
        cheapestOffer: null,
        hasDiscount: false,
        noComparableFound: true,
        matchNote: 'Las presentaciones disponibles no eran equivalentes para comparar de forma justa.',
      });
      continue;
    }

    const cheapestOffer = comparableOffers[0];
    const hasDiscount = comparableOffers.some((o) => (o.discountPercent ?? 0) > 0);
    const quantityMultiplier = item.quantity > 0 ? item.quantity : 1;

    for (const offer of comparableOffers) {
      const prevCount = matchedCountsByStore.get(offer.supermarketId) ?? 0;
      const prevTotal = matchedTotalsByStore.get(offer.supermarketId) ?? 0;
      matchedCountsByStore.set(offer.supermarketId, prevCount + 1);
      matchedTotalsByStore.set(
        offer.supermarketId,
        roundCurrency(prevTotal + offer.currentPriceHnl * quantityMultiplier)
      );
    }

    if (comparableOffers.length >= 2) {
      for (const offer of comparableOffers) {
        const prev = commonComparablePricesByStore.get(offer.supermarketId) ?? 0;
        commonComparablePricesByStore.set(
          offer.supermarketId,
          roundCurrency(prev + offer.currentPriceHnl * quantityMultiplier)
        );
      }
    }

    const matchNote =
      comparableOffers.length > 1
        ? `Comparando presentaciones equivalentes en ${comparableOffers.length} supermercados.`
        : `Disponible en ${comparableOffers[0].supermarketName}; sin equivalente exacto en otras cadenas.`;

    itemComparisons.push({
      listItem: item,
      comparableOffers,
      cheapestOffer,
      hasDiscount,
      noComparableFound: false,
      matchNote,
    });
  }

  const totalItemsCount = items.length;
  const minimumRequiredMatches = totalItemsCount <= 1 ? totalItemsCount : Math.max(2, Math.ceil(totalItemsCount * 0.5));

  const storeSummaries: StoreBasketSummary[] = activeStoreIds
    .map((storeId) => {
      const matchedItemsCount = matchedCountsByStore.get(storeId) ?? 0;
      const coverage =
        totalItemsCount > 0 ? Math.round((matchedItemsCount / totalItemsCount) * 100) : 0;
      const isCompleteCoverage = totalItemsCount > 0 && matchedItemsCount === totalItemsCount;
      const isSufficientForTotal =
        totalItemsCount > 0 && matchedItemsCount >= minimumRequiredMatches;
      const rawSubtotal = matchedTotalsByStore.get(storeId) ?? 0;

      return {
        supermarketId: storeId,
        supermarketName: storeNameById.get(storeId) ?? storeId,
        matchedItemsCount,
        totalItemsCount,
        isCompleteCoverage,
        isSufficientForTotal,
        basketSubtotalHnl: isSufficientForTotal ? roundCurrency(rawSubtotal) : null,
        comparableCoveragePercent: coverage,
      };
    })
    .sort((a, b) => {
      if (a.isSufficientForTotal !== b.isSufficientForTotal) {
        return a.isSufficientForTotal ? -1 : 1;
      }
      if (a.basketSubtotalHnl !== null && b.basketSubtotalHnl !== null) {
        if (b.matchedItemsCount !== a.matchedItemsCount) {
          return b.matchedItemsCount - a.matchedItemsCount;
        }
        return a.basketSubtotalHnl - b.basketSubtotalHnl;
      }
      return b.matchedItemsCount - a.matchedItemsCount;
    });

  // Elegir mejor supermercado únicamente si al menos una tienda tiene datos suficientes
  const sufficientStores = storeSummaries.filter(
    (s) => s.isSufficientForTotal && s.basketSubtotalHnl !== null
  );

  let bestStore: StoreBasketSummary | null = null;
  if (sufficientStores.length > 0) {
    const maxCoverage = Math.max(...sufficientStores.map((s) => s.matchedItemsCount));
    const topCoverageStores = sufficientStores.filter((s) => s.matchedItemsCount === maxCoverage);
    bestStore = [...topCoverageStores].sort(
      (a, b) => (a.basketSubtotalHnl ?? Infinity) - (b.basketSubtotalHnl ?? Infinity)
    )[0];
  }

  // Calcular ahorro estimado únicamente comparando los productos exactamente comunes entre la tienda más barata y la más cara
  let estimatedSavingsHnl: number | null = null;
  let savingsScopeLabel: string | null = null;

  const multiStoreItemsCount = itemComparisons.filter((c) => c.comparableOffers.length >= 2).length;
  if (multiStoreItemsCount > 0) {
    let minMixTotal = 0;
    let maxMixTotal = 0;
    for (const comp of itemComparisons) {
      if (comp.comparableOffers.length >= 2) {
        const qty = comp.listItem.quantity > 0 ? comp.listItem.quantity : 1;
        const lowest = comp.comparableOffers[0].currentPriceHnl;
        const highest = comp.comparableOffers[comp.comparableOffers.length - 1].currentPriceHnl;
        minMixTotal = roundCurrency(minMixTotal + lowest * qty);
        maxMixTotal = roundCurrency(maxMixTotal + highest * qty);
      }
    }
    const diff = roundCurrency(maxMixTotal - minMixTotal);
    if (diff > 0) {
      estimatedSavingsHnl = diff;
      savingsScopeLabel = `Calculado sobre ${multiStoreItemsCount} ${
        multiStoreItemsCount === 1 ? 'producto comparable' : 'productos comparables'
      } presentes en 2 o más supermercados.`;
    }
  }

  return {
    listId,
    listName,
    city,
    cityName,
    fetchedAtIso,
    itemComparisons,
    storeSummaries,
    bestStore,
    estimatedSavingsHnl,
    savingsScopeLabel,
    sources,
  };
}
