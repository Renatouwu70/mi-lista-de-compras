import type { PromotionRecord } from '../types/offers.ts';
import { calculateDiscountPercent } from '../utils/offerComparison.ts';
import { normalizeProductCategory, roundCurrency } from '../utils/shoppingMath.ts';
import { getTodayIsoDate } from '../utils/validation.ts';

export const PROMOTIONS_STORAGE_KEY = 'mi_lista_ofertas_descuentos_v1';

function shiftIsoDate(baseIso: string, deltaDays: number): string {
  const ms = Date.parse(`${baseIso}T00:00:00Z`);
  if (!Number.isFinite(ms)) return baseIso;
  return new Date(ms + deltaDays * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Registros ilustrativos iniciales: todos están marcados explícitamente como
 * demostración (isDemoExample: true) y pendiente de verificar para no afirmar
 * promociones reales ni fechas de vigencia no comprobadas.
 */
export function createSeedIllustrativePromotions(todayIso = getTodayIsoDate()): PromotionRecord[] {
  return [
    {
      id: 'demo-paiz-aceite-vegetal',
      productName: 'Aceite vegetal',
      brand: 'Ejemplo demostrativo',
      presentation: '900 ml',
      category: 'Abarrotes',
      supermarketId: 'paiz',
      regularPriceHnl: 75.0,
      offerPriceHnl: 65.0,
      discountPercent: 13,
      startDate: shiftIsoDate(todayIso, -2),
      endDate: shiftIsoDate(todayIso, 5),
      conditions: 'Ejemplo ilustrativo de demostración (no es una promoción real vigente).',
      imageUrl: null,
      promotionUrl: 'https://www.paiz.com.hn/',
      sourceLabel: 'Ejemplo ilustrativo · Consultar sitio oficial de Paiz',
      lastUpdatedDate: todayIso,
      verificationStatus: 'pendiente-verificar',
      isDemoExample: true,
    },
    {
      id: 'demo-paiz-arroz-5lb',
      productName: 'Arroz blanco de 5 libras',
      brand: 'Ejemplo comparativo',
      presentation: '5 libras',
      category: 'Abarrotes',
      supermarketId: 'paiz',
      regularPriceHnl: 72.0,
      offerPriceHnl: 62.0,
      discountPercent: 14,
      startDate: shiftIsoDate(todayIso, -1),
      endDate: shiftIsoDate(todayIso, 6),
      conditions: 'Ejemplo ilustrativo para comparador de precios equivalentes (no es promoción real).',
      imageUrl: null,
      promotionUrl: 'https://www.paiz.com.hn/',
      sourceLabel: 'Ejemplo ilustrativo · Consultar sitio oficial de Paiz',
      lastUpdatedDate: todayIso,
      verificationStatus: 'pendiente-verificar',
      isDemoExample: true,
    },
    {
      id: 'demo-colonia-arroz-5lb',
      productName: 'Arroz blanco de 5 libras',
      brand: 'Ejemplo comparativo',
      presentation: '5 libras',
      category: 'Abarrotes',
      supermarketId: 'la-colonia',
      regularPriceHnl: 74.0,
      offerPriceHnl: 65.0,
      discountPercent: 12,
      startDate: shiftIsoDate(todayIso, -1),
      endDate: shiftIsoDate(todayIso, 6),
      conditions: 'Ejemplo ilustrativo para comparador de precios equivalentes (no es promoción real).',
      imageUrl: null,
      promotionUrl: 'https://www.lacolonia.com/',
      sourceLabel: 'Ejemplo ilustrativo · Consultar sitio oficial de La Colonia',
      lastUpdatedDate: todayIso,
      verificationStatus: 'pendiente-verificar',
      isDemoExample: true,
    },
    {
      id: 'demo-walmart-arroz-5lb',
      productName: 'Arroz blanco de 5 libras',
      brand: 'Ejemplo comparativo',
      presentation: '5 libras',
      category: 'Abarrotes',
      supermarketId: 'walmart',
      regularPriceHnl: 76.0,
      offerPriceHnl: 68.0,
      discountPercent: 11,
      startDate: shiftIsoDate(todayIso, -1),
      endDate: shiftIsoDate(todayIso, 6),
      conditions: 'Ejemplo ilustrativo para comparador de precios equivalentes (no es promoción real).',
      imageUrl: null,
      promotionUrl: 'https://www.walmart.com.hn/',
      sourceLabel: 'Ejemplo ilustrativo · Consultar sitio oficial de Walmart Honduras',
      lastUpdatedDate: todayIso,
      verificationStatus: 'pendiente-verificar',
      isDemoExample: true,
    },
    {
      id: 'demo-despensa-frijoles-2lb',
      productName: 'Frijoles rojos en bolsa',
      brand: 'Ejemplo demostrativo',
      presentation: '2 libras',
      category: 'Abarrotes',
      supermarketId: 'despensa-familiar',
      regularPriceHnl: 66.0,
      offerPriceHnl: 57.5,
      discountPercent: 13,
      startDate: shiftIsoDate(todayIso, -3),
      endDate: shiftIsoDate(todayIso, 4),
      conditions: 'Ejemplo ilustrativo de demostración. Revisa disponibilidad en Despensa Familiar.',
      imageUrl: null,
      promotionUrl: 'https://www.despensafamiliar.com/',
      sourceLabel: 'Ejemplo ilustrativo · Despensa Familiar',
      lastUpdatedDate: todayIso,
      verificationStatus: 'pendiente-verificar',
      isDemoExample: true,
    },
    {
      id: 'demo-maxi-detergente-1kg',
      productName: 'Detergente en polvo',
      brand: 'Ejemplo demostrativo',
      presentation: '1 kg',
      category: 'Limpieza del hogar',
      supermarketId: 'maxi-despensa',
      regularPriceHnl: 78.0,
      offerPriceHnl: 64.0,
      discountPercent: 18,
      startDate: shiftIsoDate(todayIso, -4),
      endDate: shiftIsoDate(todayIso, 2),
      conditions: 'Ejemplo ilustrativo de demostración. Verifica vigencia oficial en Maxi Despensa.',
      imageUrl: null,
      promotionUrl: 'https://www.maxidespensa.com/',
      sourceLabel: 'Ejemplo ilustrativo · Maxi Despensa',
      lastUpdatedDate: todayIso,
      verificationStatus: 'pendiente-verificar',
      isDemoExample: true,
    },
    {
      id: 'demo-historico-vencido-cafe',
      productName: 'Café molido tradicional (histórico vencido)',
      brand: 'Ejemplo histórico',
      presentation: '16 oz',
      category: 'Bebidas',
      supermarketId: 'la-colonia',
      regularPriceHnl: 88.0,
      offerPriceHnl: 74.0,
      discountPercent: 16,
      startDate: shiftIsoDate(todayIso, -14),
      endDate: shiftIsoDate(todayIso, -3),
      conditions: 'Registro histórico ilustrativo con fecha vencida (no aparece como oferta vigente).',
      imageUrl: null,
      promotionUrl: 'https://www.lacolonia.com/',
      sourceLabel: 'Registro histórico ilustrativo · La Colonia',
      lastUpdatedDate: shiftIsoDate(todayIso, -14),
      verificationStatus: 'vencida',
      isDemoExample: true,
    },
  ];
}

export function loadPromotionsStore(todayIso = getTodayIsoDate()): PromotionRecord[] {
  if (typeof window === 'undefined') {
    return createSeedIllustrativePromotions(todayIso);
  }
  try {
    const raw = window.localStorage.getItem(PROMOTIONS_STORAGE_KEY);
    if (!raw) {
      const seed = createSeedIllustrativePromotions(todayIso);
      savePromotionsStore(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const seed = createSeedIllustrativePromotions(todayIso);
      savePromotionsStore(seed);
      return seed;
    }
    return parsed
      .filter(
        (item): item is PromotionRecord =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.productName === 'string' &&
          typeof item.offerPriceHnl === 'number'
      )
      .map((item) => ({
        ...item,
        category: normalizeProductCategory(item.category),
        regularPriceHnl: roundCurrency(item.regularPriceHnl),
        offerPriceHnl: roundCurrency(item.offerPriceHnl),
        discountPercent:
          calculateDiscountPercent(item.offerPriceHnl, item.regularPriceHnl) ??
          item.discountPercent ??
          0,
      }));
  } catch {
    return createSeedIllustrativePromotions(todayIso);
  }
}

export function savePromotionsStore(promotions: readonly PromotionRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROMOTIONS_STORAGE_KEY, JSON.stringify(promotions));
  } catch {
    // Ignorar errores de almacenamiento local
  }
}

export function upsertPromotionRecord(
  record: PromotionRecord,
  current?: readonly PromotionRecord[]
): PromotionRecord[] {
  const list = [...(current ?? loadPromotionsStore())];
  const idx = list.findIndex((p) => p.id === record.id);
  const normalized: PromotionRecord = {
    ...record,
    category: normalizeProductCategory(record.category),
    regularPriceHnl: roundCurrency(record.regularPriceHnl),
    offerPriceHnl: roundCurrency(record.offerPriceHnl),
    discountPercent:
      calculateDiscountPercent(record.offerPriceHnl, record.regularPriceHnl) ?? 0,
  };

  if (idx >= 0) {
    list[idx] = normalized;
  } else {
    list.unshift(normalized);
  }
  savePromotionsStore(list);
  return list;
}

export function mergeLiveFetchedPromotions(
  liveRecords: readonly PromotionRecord[],
  current?: readonly PromotionRecord[]
): PromotionRecord[] {
  const base = [...(current ?? loadPromotionsStore())];
  const byId = new Map<string, PromotionRecord>();
  for (const existing of base) {
    byId.set(existing.id, existing);
  }
  for (const live of liveRecords) {
    byId.set(live.id, live);
  }
  const merged = Array.from(byId.values());
  savePromotionsStore(merged);
  return merged;
}

export function deletePromotionRecordById(
  id: string,
  current?: readonly PromotionRecord[]
): PromotionRecord[] {
  const list = (current ?? loadPromotionsStore()).filter((p) => p.id !== id);
  savePromotionsStore(list);
  return list;
}
