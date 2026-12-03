import {
  HONDURAS_SUPERMARKETS,
  type HondurasSupermarketId,
  type OfferItem,
  type PromotionComparableGroup,
  type PromotionRecord,
  type PromotionSortMode,
  type PromotionStatusFilter,
  type PromotionVerificationStatus,
  type PromotionsSavingsSummary,
} from '../types/offers.ts';
import type { ProductCategory, ShoppingItem } from '../types/shopping.ts';
import {
  arePresentationsCompatible,
  calculateDiscountPercent,
  extractProductPresentation,
  normalizeSearchText,
  tokenizeProductName,
} from './offerComparison.ts';
import { normalizeProductCategory, roundCurrency } from './shoppingMath.ts';
import { DATE_PATTERN, getTodayIsoDate } from './validation.ts';

const GENERIC_BRANDS = new Set([
  '',
  'general',
  'generico',
  'supermercado',
  'sin marca',
  'marca libre',
  'varios',
]);

export function getSupermarketMeta(supermarketId: HondurasSupermarketId) {
  return (
    HONDURAS_SUPERMARKETS.find((store) => store.id === supermarketId) ?? HONDURAS_SUPERMARKETS[0]
  );
}

export function diffIsoCalendarDays(fromIso: string, toIso: string): number | null {
  if (!DATE_PATTERN.test(fromIso) || !DATE_PATTERN.test(toIso)) {
    return null;
  }
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return null;
  return Math.round((toMs - fromMs) / 86_400_000);
}

/**
 * Resuelve el estado real de verificación y vigencia de una promoción.
 * Regla estricta: si la fecha de vencimiento ya pasó respecto a todayIso,
 * SIEMPRE se clasifica como 'vencida' aunque su etiqueta previa fuera otra.
 */
export function resolvePromotionStatus(
  promotion: Pick<PromotionRecord, 'endDate' | 'verificationStatus'>,
  todayIso = getTodayIsoDate()
): PromotionVerificationStatus {
  const daysUntilEnd = diffIsoCalendarDays(todayIso, promotion.endDate);
  if (daysUntilEnd !== null && daysUntilEnd < 0) {
    return 'vencida';
  }
  if (promotion.verificationStatus === 'vencida') {
    return 'vencida';
  }
  if (promotion.verificationStatus === 'pendiente-verificar') {
    return 'pendiente-verificar';
  }
  if (daysUntilEnd !== null && daysUntilEnd >= 0 && daysUntilEnd <= 3) {
    return 'proxima-a-vencer';
  }
  return 'vigente';
}

export function getVerificationStatusLabel(status: PromotionVerificationStatus): string {
  switch (status) {
    case 'vigente':
      return 'Oferta vigente';
    case 'proxima-a-vencer':
      return 'Próxima a vencer';
    case 'vencida':
      return 'Oferta vencida';
    case 'pendiente-verificar':
      return 'Pendiente de verificar';
  }
}

export function computePromotionSavingsAmount(
  promotion: Pick<PromotionRecord, 'regularPriceHnl' | 'offerPriceHnl'>
): number {
  const diff = roundCurrency(promotion.regularPriceHnl - promotion.offerPriceHnl);
  return diff > 0 ? diff : 0;
}

export function filterAndSortPromotions(
  promotions: readonly PromotionRecord[],
  options: {
    searchQuery?: string;
    supermarketId?: HondurasSupermarketId | 'todas';
    category?: string;
    productFilter?: string;
    statusFilter?: PromotionStatusFilter;
    sortMode?: PromotionSortMode;
    minDiscountPercent?: number;
  },
  todayIso = getTodayIsoDate()
): PromotionRecord[] {
  const query = normalizeSearchText(options.searchQuery ?? '');
  const queryTokens = query ? query.split(' ').filter(Boolean) : [];
  const storeFilter = options.supermarketId ?? 'todas';
  const categoryFilter = options.category ?? 'todas';
  const productFilter = normalizeSearchText(options.productFilter ?? 'todos');
  const statusFilter = options.statusFilter ?? 'todas';
  const sortMode = options.sortMode ?? 'highest-discount';
  const minDiscount = options.minDiscountPercent ?? 0;

  const filtered = promotions.filter((promo) => {
    const effectiveStatus = resolvePromotionStatus(promo, todayIso);

    if (statusFilter === 'vigentes') {
      // Nunca incluir vencidas ni pendientes de verificar como vigentes
      if (effectiveStatus !== 'vigente' && effectiveStatus !== 'proxima-a-vencer') {
        return false;
      }
    } else if (statusFilter === 'proximas') {
      if (effectiveStatus !== 'proxima-a-vencer') {
        return false;
      }
    } else if (statusFilter === 'pendientes') {
      if (effectiveStatus !== 'pendiente-verificar') {
        return false;
      }
    } else if (statusFilter === 'vencidas') {
      if (effectiveStatus !== 'vencida') {
        return false;
      }
    } else {
      // En 'todas' (vista activa por defecto), excluir vencidas para no mezclar historial vencido con catálogo activo
      if (effectiveStatus === 'vencida') {
        return false;
      }
    }

    if (storeFilter !== 'todas' && promo.supermarketId !== storeFilter) {
      return false;
    }

    if (categoryFilter !== 'todas' && normalizeProductCategory(promo.category) !== categoryFilter) {
      return false;
    }

    if (productFilter && productFilter !== 'todos') {
      const normalizedName = normalizeSearchText(promo.productName);
      if (normalizedName !== productFilter && !normalizedName.includes(productFilter)) {
        return false;
      }
    }

    if (minDiscount > 0 && promo.discountPercent < minDiscount) {
      return false;
    }

    if (queryTokens.length > 0) {
      const storeName = getSupermarketMeta(promo.supermarketId).name;
      const haystack = normalizeSearchText(
        `${promo.productName} ${promo.brand} ${promo.presentation} ${promo.category} ${storeName} ${promo.conditions}`
      );
      if (!queryTokens.every((token) => haystack.includes(token))) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sortMode === 'lowest-price') {
      if (a.offerPriceHnl !== b.offerPriceHnl) return a.offerPriceHnl - b.offerPriceHnl;
      return b.discountPercent - a.discountPercent;
    }
    if (sortMode === 'ending-soon') {
      const dateCmp = a.endDate.localeCompare(b.endDate);
      if (dateCmp !== 0) return dateCmp;
      return b.discountPercent - a.discountPercent;
    }
    if (sortMode === 'recently-updated') {
      const updCmp = b.lastUpdatedDate.localeCompare(a.lastUpdatedDate);
      if (updCmp !== 0) return updCmp;
      return b.discountPercent - a.discountPercent;
    }
    // Por defecto: mayor porcentaje de descuento
    if (b.discountPercent !== a.discountPercent) {
      return b.discountPercent - a.discountPercent;
    }
    return a.offerPriceHnl - b.offerPriceHnl;
  });

  return sorted;
}

function areBrandsCompatibleForComparison(brandA: string, brandB: string): boolean {
  const normA = normalizeSearchText(brandA);
  const normB = normalizeSearchText(brandB);
  if (GENERIC_BRANDS.has(normA) || GENERIC_BRANDS.has(normB)) {
    return true;
  }
  return normA === normB || normA.includes(normB) || normB.includes(normA);
}

function areProductsEquivalent(a: PromotionRecord, b: PromotionRecord): boolean {
  if (!areBrandsCompatibleForComparison(a.brand, b.brand)) {
    return false;
  }

  const presA = extractProductPresentation(`${a.productName} ${a.presentation}`);
  const presB = extractProductPresentation(`${b.productName} ${b.presentation}`);
  if (presA && presB) {
    if (!arePresentationsCompatible(presA, presB)) {
      return false;
    }
  } else {
    const normPresA = normalizeSearchText(a.presentation);
    const normPresB = normalizeSearchText(b.presentation);
    if (normPresA && normPresB && normPresA !== normPresB) {
      return false;
    }
  }

  const tokensA = tokenizeProductName(a.productName);
  const tokensB = tokenizeProductName(b.productName);
  if (tokensA.length === 0 || tokensB.length === 0) {
    return normalizeSearchText(a.productName) === normalizeSearchText(b.productName);
  }

  const setB = new Set(tokensB);
  const shared = tokensA.filter((t) => setB.has(t));
  const minRequired = Math.min(tokensA.length, tokensB.length);
  return shared.length >= minRequired && shared[0] === tokensA[0];
}

/**
 * Agrupa promociones no vencidas entre 2 o más supermercados distintos únicamente
 * cuando el producto, marca y presentación/tamaño son equivalentes.
 */
export function groupComparablePromotions(
  promotions: readonly PromotionRecord[],
  todayIso = getTodayIsoDate()
): PromotionComparableGroup[] {
  const nonExpired = promotions.filter(
    (promo) => resolvePromotionStatus(promo, todayIso) !== 'vencida'
  );

  const buckets: PromotionRecord[][] = [];

  for (const promo of nonExpired) {
    const existingBucket = buckets.find((bucket) => areProductsEquivalent(bucket[0], promo));
    if (existingBucket) {
      existingBucket.push(promo);
    } else {
      buckets.push([promo]);
    }
  }

  const groups: PromotionComparableGroup[] = [];

  for (const bucket of buckets) {
    // Elegir la mejor oferta por supermercado para evitar duplicar tiendas dentro de un grupo
    const bestByStore = new Map<HondurasSupermarketId, PromotionRecord>();
    for (const offer of bucket) {
      const prev = bestByStore.get(offer.supermarketId);
      if (!prev || offer.offerPriceHnl < prev.offerPriceHnl) {
        bestByStore.set(offer.supermarketId, offer);
      }
    }

    const distinctOffers = Array.from(bestByStore.values()).sort(
      (a, b) => a.offerPriceHnl - b.offerPriceHnl
    );

    if (distinctOffers.length < 2) {
      continue;
    }

    const lowestOffer = distinctOffers[0];
    const highestOffer = distinctOffers[distinctOffers.length - 1];
    const priceSpreadHnl = roundCurrency(highestOffer.offerPriceHnl - lowestOffer.offerPriceHnl);

    groups.push({
      groupKey: `${normalizeSearchText(lowestOffer.productName)}::${normalizeSearchText(lowestOffer.presentation)}`,
      displayTitle: lowestOffer.productName,
      presentationLabel: lowestOffer.presentation,
      category: normalizeProductCategory(lowestOffer.category),
      lowestOffer,
      highestOffer,
      priceSpreadHnl,
      offers: distinctOffers,
    });
  }

  return groups.sort((a, b) => b.priceSpreadHnl - a.priceSpreadHnl);
}

export function calculatePromotionsSavingsSummary(
  promotions: readonly PromotionRecord[],
  todayIso = getTodayIsoDate()
): PromotionsSavingsSummary {
  let expiredArchivedCount = 0;
  let demoCount = 0;
  const nonExpired: PromotionRecord[] = [];

  for (const promo of promotions) {
    const status = resolvePromotionStatus(promo, todayIso);
    if (status === 'vencida') {
      expiredArchivedCount += 1;
      continue;
    }
    if (promo.isDemoExample) {
      demoCount += 1;
    }
    nonExpired.push(promo);
  }

  let totalRegular = 0;
  let totalOffer = 0;
  let totalPotentialSavingsHnl = 0;

  for (const promo of nonExpired) {
    const savings = computePromotionSavingsAmount(promo);
    if (savings > 0) {
      totalRegular = roundCurrency(totalRegular + promo.regularPriceHnl);
      totalOffer = roundCurrency(totalOffer + promo.offerPriceHnl);
      totalPotentialSavingsHnl = roundCurrency(totalPotentialSavingsHnl + savings);
    }
  }

  const averageSavingsPercent =
    totalRegular > 0 ? Math.round((totalPotentialSavingsHnl / totalRegular) * 100) : 0;

  const comparableGroups = groupComparablePromotions(nonExpired, todayIso);
  const storeWinCounts = new Map<HondurasSupermarketId, number>();

  for (const group of comparableGroups) {
    const winnerId = group.lowestOffer.supermarketId;
    storeWinCounts.set(winnerId, (storeWinCounts.get(winnerId) ?? 0) + 1);
  }

  let cheapestStoreId: HondurasSupermarketId | null = null;
  let cheapestStoreWinsCount = 0;

  if (storeWinCounts.size > 0) {
    for (const [storeId, wins] of storeWinCounts.entries()) {
      if (wins > cheapestStoreWinsCount) {
        cheapestStoreId = storeId;
        cheapestStoreWinsCount = wins;
      }
    }
  } else if (nonExpired.length > 0) {
    const cheapestSingle = [...nonExpired].sort((a, b) => a.offerPriceHnl - b.offerPriceHnl)[0];
    cheapestStoreId = cheapestSingle.supermarketId;
    cheapestStoreWinsCount = 1;
  }

  const cheapestStoreName = cheapestStoreId ? getSupermarketMeta(cheapestStoreId).shortName : null;

  return {
    totalActiveOffers: nonExpired.length,
    totalPotentialSavingsHnl,
    averageSavingsPercent,
    cheapestStoreId,
    cheapestStoreName,
    cheapestStoreWinsCount,
    expiredArchivedCount,
    demoCount,
  };
}

/**
 * Busca si un producto de la lista de compras tiene una promoción activa (no vencida)
 * compatible por nombre y presentación.
 */
export function findBestPromotionForShoppingItem(
  item: Pick<ShoppingItem, 'name' | 'unit'>,
  promotions: readonly PromotionRecord[],
  todayIso = getTodayIsoDate()
): PromotionRecord | null {
  const itemTokens = tokenizeProductName(item.name);
  if (itemTokens.length === 0) return null;

  const itemPres = extractProductPresentation(`${item.name} ${item.unit ?? ''}`);
  const candidates: Array<{ promo: PromotionRecord; score: number }> = [];

  for (const promo of promotions) {
    const status = resolvePromotionStatus(promo, todayIso);
    if (status === 'vencida') continue;

    const promoText = normalizeSearchText(`${promo.productName} ${promo.brand}`);
    const matchesPrimary = promoText.includes(itemTokens[0]);
    if (!matchesPrimary) continue;

    const promoTokens = tokenizeProductName(promo.productName);
    const matchedCount = itemTokens.filter((t) => promoText.includes(t)).length;
    if (matchedCount === 0) continue;

    if (itemPres) {
      const promoPres = extractProductPresentation(`${promo.productName} ${promo.presentation}`);
      if (promoPres && !arePresentationsCompatible(itemPres, promoPres)) {
        continue;
      }
    }

    const tokenOverlap = matchedCount / Math.max(itemTokens.length, promoTokens.length);
    const score = tokenOverlap * 100 + promo.discountPercent - (promo.isDemoExample ? 20 : 0);
    candidates.push({ promo, score });
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 10) return b.score - a.score;
    return a.promo.offerPriceHnl - b.promo.offerPriceHnl;
  });

  return candidates[0].promo;
}

export function mapOfferCategoryNameToProductCategory(rawCategoryName: string): ProductCategory {
  const normalized = normalizeSearchText(rawCategoryName);
  if (normalized.includes('lacteo') || normalized.includes('huevo') || normalized.includes('queso')) {
    return 'Lácteos';
  }
  if (normalized.includes('carne') || normalized.includes('pollo') || normalized.includes('pescado')) {
    return 'Carnes y pescados';
  }
  if (normalized.includes('fruta') || normalized.includes('verdura')) {
    return 'Frutas y verduras';
  }
  if (normalized.includes('pan')) {
    return 'Panadería';
  }
  if (normalized.includes('bebida') || normalized.includes('cafe') || normalized.includes('jugo')) {
    return 'Bebidas';
  }
  if (normalized.includes('limpieza') || normalized.includes('detergente')) {
    return 'Limpieza del hogar';
  }
  if (normalized.includes('higiene') || normalized.includes('cuidado') || normalized.includes('personal')) {
    return 'Higiene personal';
  }
  if (normalized.includes('abarrote') || normalized.includes('despensa') || normalized.includes('grano')) {
    return 'Abarrotes';
  }
  return normalizeProductCategory(rawCategoryName);
}

function addIsoDays(isoDate: string, daysToAdd: number): string {
  const parsed = Date.parse(`${isoDate}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return isoDate;
  const next = new Date(parsed + daysToAdd * 86_400_000);
  return next.toISOString().slice(0, 10);
}

export function mapLiveOfferToPromotionRecord(
  offer: OfferItem,
  todayIso = getTodayIsoDate()
): PromotionRecord | null {
  if (
    offer.supermarketId !== 'la-colonia' &&
    offer.supermarketId !== 'paiz' &&
    offer.supermarketId !== 'walmart' &&
    offer.supermarketId !== 'despensa-familiar' &&
    offer.supermarketId !== 'maxi-despensa'
  ) {
    return null;
  }

  const regularPriceHnl = offer.previousPriceHnl ?? offer.currentPriceHnl;
  const discountPercent =
    offer.discountPercent ?? calculateDiscountPercent(offer.currentPriceHnl, regularPriceHnl) ?? 0;

  if (discountPercent <= 0 || regularPriceHnl <= offer.currentPriceHnl) {
    return null;
  }

  const pres =
    offer.unitLabel ??
    extractProductPresentation(offer.productName)?.label ??
    offer.measurementUnit ??
    'unidad';

  return {
    id: `live-${offer.id}`,
    productName: offer.productName,
    brand: offer.brand,
    presentation: pres,
    category: mapOfferCategoryNameToProductCategory(offer.categoryName),
    supermarketId: offer.supermarketId,
    regularPriceHnl,
    offerPriceHnl: offer.currentPriceHnl,
    discountPercent,
    startDate: todayIso,
    endDate: addIsoDays(todayIso, 5),
    conditions: `Precio promocional consultado en línea (${offer.cityLabel}); vigencia final sujeta a tienda.`,
    imageUrl: offer.imageUrl,
    promotionUrl: offer.productUrl,
    sourceLabel: `Catálogo en línea · ${offer.supermarketName}`,
    lastUpdatedDate: offer.fetchedAtIso.slice(0, 10),
    verificationStatus: 'vigente',
    isDemoExample: false,
    isLiveFetched: true,
  };
}
