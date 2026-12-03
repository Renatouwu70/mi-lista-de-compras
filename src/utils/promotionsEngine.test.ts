import assert from 'node:assert/strict';
import test from 'node:test';
import { createSeedIllustrativePromotions } from '../data/hondurasPromotions.ts';
import type { PromotionRecord } from '../types/offers.ts';
import {
  calculatePromotionsSavingsSummary,
  filterAndSortPromotions,
  findBestPromotionForShoppingItem,
  groupComparablePromotions,
  resolvePromotionStatus,
} from './promotionsEngine.ts';

function makePromo(overrides: Partial<PromotionRecord>): PromotionRecord {
  return {
    id: overrides.id ?? 'promo-1',
    productName: overrides.productName ?? 'Leche entera Sula',
    brand: overrides.brand ?? 'Sula',
    presentation: overrides.presentation ?? '1 litro',
    category: overrides.category ?? 'Lácteos',
    supermarketId: overrides.supermarketId ?? 'la-colonia',
    regularPriceHnl: overrides.regularPriceHnl ?? 34,
    offerPriceHnl: overrides.offerPriceHnl ?? 28.5,
    discountPercent: overrides.discountPercent ?? 16,
    startDate: overrides.startDate ?? '2026-11-20',
    endDate: overrides.endDate ?? '2026-12-01',
    conditions: overrides.conditions ?? 'Válido en tienda física y en línea',
    imageUrl: overrides.imageUrl ?? null,
    promotionUrl: overrides.promotionUrl ?? 'https://www.lacolonia.com/',
    sourceLabel: overrides.sourceLabel ?? 'Supermercados La Colonia',
    lastUpdatedDate: overrides.lastUpdatedDate ?? '2026-11-24',
    verificationStatus: overrides.verificationStatus ?? 'vigente',
    isDemoExample: overrides.isDemoExample ?? false,
  };
}

test('resolvePromotionStatus marks expired promotions as vencida and expiring-soon within 3 days', () => {
  const today = '2026-11-24';

  const expired = makePromo({ endDate: '2026-11-23', verificationStatus: 'vigente' });
  const soon = makePromo({ endDate: '2026-11-26', verificationStatus: 'vigente' });
  const active = makePromo({ endDate: '2026-12-05', verificationStatus: 'vigente' });
  const pending = makePromo({ endDate: '2026-12-05', verificationStatus: 'pendiente-verificar' });

  assert.equal(resolvePromotionStatus(expired, today), 'vencida');
  assert.equal(resolvePromotionStatus(soon, today), 'proxima-a-vencer');
  assert.equal(resolvePromotionStatus(active, today), 'vigente');
  assert.equal(resolvePromotionStatus(pending, today), 'pendiente-verificar');
});

test('filterAndSortPromotions excludes expired offers from vigentes while preserving historical records', () => {
  const today = '2026-11-24';
  const promos: PromotionRecord[] = [
    makePromo({ id: 'p-active', productName: 'Leche Sula', discountPercent: 16, endDate: '2026-12-05' }),
    makePromo({ id: 'p-soon', productName: 'Pan molde', discountPercent: 25, endDate: '2026-11-25' }),
    makePromo({ id: 'p-expired', productName: 'Café vencido', discountPercent: 30, endDate: '2026-11-20' }),
    makePromo({
      id: 'p-pending',
      productName: 'Aceite vegetal',
      discountPercent: 13,
      endDate: '2026-12-02',
      verificationStatus: 'pendiente-verificar',
    }),
  ];

  const vigentes = filterAndSortPromotions(promos, { statusFilter: 'vigentes' }, today);
  assert.deepEqual(
    vigentes.map((p) => p.id),
    ['p-soon', 'p-active']
  );

  const proximas = filterAndSortPromotions(promos, { statusFilter: 'proximas' }, today);
  assert.deepEqual(
    proximas.map((p) => p.id),
    ['p-soon']
  );

  const vencidas = filterAndSortPromotions(promos, { statusFilter: 'vencidas' }, today);
  assert.deepEqual(
    vencidas.map((p) => p.id),
    ['p-expired']
  );

  const todasActivas = filterAndSortPromotions(promos, { statusFilter: 'todas' }, today);
  assert.equal(
    todasActivas.some((p) => p.id === 'p-expired'),
    false
  );
});

test('groupComparablePromotions compares only equivalent brand/size products across supermarkets', () => {
  const today = '2026-11-24';
  const seed = createSeedIllustrativePromotions(today);
  // Agregar un Arroz de 1 libra que NO debe mezclarse con el Arroz de 5 libras
  const promos: PromotionRecord[] = [
    ...seed,
    makePromo({
      id: 'rice-1lb',
      productName: 'Arroz blanco de 1 libra',
      brand: 'Ejemplo comparativo',
      presentation: '1 libra',
      supermarketId: 'despensa-familiar',
      regularPriceHnl: 16,
      offerPriceHnl: 12,
      discountPercent: 25,
    }),
  ];

  const groups = groupComparablePromotions(promos, today);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].lowestOffer.supermarketId, 'paiz');
  assert.equal(groups[0].lowestOffer.offerPriceHnl, 62);
  assert.equal(groups[0].offers.length, 3);
  assert.equal(
    groups[0].offers.some((o) => o.id === 'rice-1lb'),
    false
  );
  assert.equal(groups[0].priceSpreadHnl, 6);
});

test('calculatePromotionsSavingsSummary computes savings = regular - offer and winner store', () => {
  const today = '2026-11-24';
  const promos = [
    makePromo({
      id: 'a1',
      productName: 'Arroz Progreso 5 lb',
      brand: 'Progreso',
      presentation: '5 libras',
      supermarketId: 'paiz',
      regularPriceHnl: 72,
      offerPriceHnl: 62,
      discountPercent: 14,
    }),
    makePromo({
      id: 'a2',
      productName: 'Arroz Progreso 5 lb',
      brand: 'Progreso',
      presentation: '5 libras',
      supermarketId: 'la-colonia',
      regularPriceHnl: 74,
      offerPriceHnl: 65,
      discountPercent: 12,
    }),
    makePromo({
      id: 'expired',
      productName: 'Café vencido',
      endDate: '2026-11-20',
      regularPriceHnl: 100,
      offerPriceHnl: 70,
    }),
  ];

  const summary = calculatePromotionsSavingsSummary(promos, today);
  assert.equal(summary.totalActiveOffers, 2);
  assert.equal(summary.totalPotentialSavingsHnl, 19); // (72-62) + (74-65)
  assert.equal(summary.averageSavingsPercent, Math.round((19 / 146) * 100));
  assert.equal(summary.cheapestStoreId, 'paiz');
  assert.equal(summary.expiredArchivedCount, 1);
});

test('findBestPromotionForShoppingItem matches active offer and ignores expired offers', () => {
  const today = '2026-11-24';
  const promos = [
    makePromo({
      id: 'expired-oil',
      productName: 'Aceite vegetal',
      presentation: '900 ml',
      supermarketId: 'walmart',
      regularPriceHnl: 80,
      offerPriceHnl: 55,
      endDate: '2026-11-20',
    }),
    makePromo({
      id: 'active-oil',
      productName: 'Aceite vegetal',
      presentation: '900 ml',
      supermarketId: 'paiz',
      regularPriceHnl: 75,
      offerPriceHnl: 65,
      discountPercent: 13,
      endDate: '2026-12-01',
    }),
  ];

  const match = findBestPromotionForShoppingItem(
    { name: 'Aceite vegetal', unit: '900 ml' },
    promos,
    today
  );
  assert.ok(match);
  assert.equal(match.id, 'active-oil');
});
