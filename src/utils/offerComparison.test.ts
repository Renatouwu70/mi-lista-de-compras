import assert from 'node:assert/strict';
import test from 'node:test';
import {
  arePresentationsCompatible,
  buildListAnalysis,
  calculateDiscountPercent,
  extractProductPresentation,
  scoreOfferForQueryOrItem,
} from './offerComparison.ts';
import type { OfferItem, SourceStatusInfo } from '../types/offers.ts';
import type { ShoppingItem } from '../types/shopping.ts';

function makeOffer(overrides: Partial<OfferItem>): OfferItem {
  return {
    id: overrides.id ?? 'offer-1',
    productName: overrides.productName ?? 'Leche Entera Sula 946 ml',
    brand: overrides.brand ?? 'Sula',
    supermarketId: overrides.supermarketId ?? 'la-colonia',
    supermarketName: overrides.supermarketName ?? 'Supermercados La Colonia',
    currentPriceHnl: overrides.currentPriceHnl ?? 42,
    previousPriceHnl: overrides.previousPriceHnl ?? null,
    discountPercent: overrides.discountPercent ?? null,
    imageUrl: null,
    productUrl: 'https://www.lacolonia.com/ejemplo/p',
    availableCities: ['tegucigalpa'],
    cityLabel: 'Tegucigalpa',
    measurementUnit: 'un',
    unitLabel: '946 ml',
    categoryName: 'Lácteos',
    fetchedAtIso: '2026-11-20T12:00:00.000Z',
    ...overrides,
  };
}

test('calculateDiscountPercent solo calcula descuentos reales comprobados', () => {
  assert.equal(calculateDiscountPercent(130, 170), 24);
  assert.equal(calculateDiscountPercent(42, 42), null);
  assert.equal(calculateDiscountPercent(50, 40), null);
  assert.equal(calculateDiscountPercent(42, null), null);
  assert.equal(calculateDiscountPercent(0, 50), null);
});

test('extractProductPresentation y arePresentationsCompatible validan equivalencias reales', () => {
  const leche1L = extractProductPresentation('Leche entera 1 L');
  const leche946ml = extractProductPresentation('Leche Uht Sula Entera 0.946 Lt');
  const leche3Pack = extractProductPresentation('Leche Dos Pinos 3 Pack - 3000 ml');
  const arroz1Kg = extractProductPresentation('Arroz blanco 1 kg');
  const arroz20Lb = extractProductPresentation('Arroz Selecto 20 lb');

  assert.ok(leche1L && leche946ml && leche3Pack && arroz1Kg && arroz20Lb);
  assert.equal(arePresentationsCompatible(leche1L, leche946ml), true);
  assert.equal(arePresentationsCompatible(leche1L, leche3Pack), false);
  assert.equal(arePresentationsCompatible(arroz1Kg, arroz20Lb), false);
  assert.equal(arePresentationsCompatible(leche1L, arroz1Kg), false);
});

test('scoreOfferForQueryOrItem evita falsos positivos como pasteles o cereales', () => {
  const realMilk = makeOffer({ productName: 'Leche Descremada Sula 946 ml', brand: 'Sula' });
  const cakeTrap = makeOffer({ productName: 'Pastel Tres Leches Cuadrado Breadco', brand: 'Breadco' });
  const cerealTrap = makeOffer({ productName: 'Cereal de Arroz Inflado 340 g', brand: 'Nestle' });

  assert.ok(scoreOfferForQueryOrItem('Leche descremada', realMilk) >= 40);
  assert.ok(scoreOfferForQueryOrItem('Leche descremada', cakeTrap) < 0);
  assert.ok(scoreOfferForQueryOrItem('Arroz blanco 1 kg', cerealTrap) < 0);
});

test('buildListAnalysis no inventa totales cuando la cobertura por tienda es insuficiente', () => {
  const items: ShoppingItem[] = [
    {
      id: 'item-1',
      listId: 'l1',
      ownerId: 'u1',
      name: 'Leche descremada 1 L',
      quantity: 2,
      unitPrice: 45,
      purchased: false,
      category: 'Lácteos y huevos',
      createdAtMs: 1,
      updatedAtMs: 1,
    },
    {
      id: 'item-2',
      listId: 'l1',
      ownerId: 'u1',
      name: 'Arroz blanco 1 kg',
      quantity: 1,
      unitPrice: 35,
      purchased: false,
      category: 'Despensa',
      createdAtMs: 2,
      updatedAtMs: 2,
    },
    {
      id: 'item-3',
      listId: 'l1',
      ownerId: 'u1',
      name: 'Detergente líquido 1 L',
      quantity: 1,
      unitPrice: 110,
      purchased: false,
      category: 'Limpieza y hogar',
      createdAtMs: 3,
      updatedAtMs: 3,
    },
    {
      id: 'item-4',
      listId: 'l1',
      ownerId: 'u1',
      name: 'Café molido 400 g',
      quantity: 1,
      unitPrice: 95,
      purchased: false,
      category: 'Bebidas',
      createdAtMs: 4,
      updatedAtMs: 4,
    },
  ];

  const sources: SourceStatusInfo[] = [
    {
      supermarketId: 'la-colonia',
      name: 'Supermercados La Colonia',
      status: 'ok',
      message: 'Consultado en vivo',
      sourceUrl: 'https://www.lacolonia.com',
      offersCount: 4,
    },
    {
      supermarketId: 'paiz',
      name: 'Supermercados Paiz',
      status: 'ok',
      message: 'Consultado en vivo',
      sourceUrl: 'https://www.paiz.com.hn',
      offersCount: 1,
    },
  ];

  const analysis = buildListAnalysis({
    listId: 'l1',
    listName: 'Lista prueba',
    city: 'tegucigalpa',
    cityName: 'Tegucigalpa',
    fetchedAtIso: '2026-11-20T12:00:00.000Z',
    items,
    candidatesByItemId: {
      'item-1': [
        makeOffer({
          id: 'lc-leche',
          supermarketId: 'la-colonia',
          supermarketName: 'Supermercados La Colonia',
          productName: 'Leche Descremada Sula 0.946 Lt',
          currentPriceHnl: 43,
        }),
        makeOffer({
          id: 'paiz-leche',
          supermarketId: 'paiz',
          supermarketName: 'Supermercados Paiz',
          productName: 'Leche Descremada Sula 946 ml',
          currentPriceHnl: 39,
          previousPriceHnl: 45,
          discountPercent: 13,
        }),
      ],
      'item-2': [
        makeOffer({
          id: 'lc-arroz',
          supermarketId: 'la-colonia',
          supermarketName: 'Supermercados La Colonia',
          productName: 'Arroz Blanco Progreso 1 kg',
          currentPriceHnl: 34,
        }),
      ],
      'item-3': [
        makeOffer({
          id: 'lc-det',
          supermarketId: 'la-colonia',
          supermarketName: 'Supermercados La Colonia',
          productName: 'Detergente Liquido 1 L',
          currentPriceHnl: 98,
        }),
      ],
      'item-4': [],
    },
    sources,
  });

  const lcSummary = analysis.storeSummaries.find((s) => s.supermarketId === 'la-colonia');
  const paizSummary = analysis.storeSummaries.find((s) => s.supermarketId === 'paiz');

  assert.ok(lcSummary && paizSummary);
  assert.equal(lcSummary.matchedItemsCount, 3);
  assert.equal(lcSummary.isSufficientForTotal, true);
  // 2 * 43 + 1 * 34 + 1 * 98 = 218
  assert.equal(lcSummary.basketSubtotalHnl, 218);

  // Paiz solo coincidió 1 de 4 productos (25%): no debe inventar un total completo de lista
  assert.equal(paizSummary.matchedItemsCount, 1);
  assert.equal(paizSummary.isSufficientForTotal, false);
  assert.equal(paizSummary.basketSubtotalHnl, null);

  // Ahorro real solo sobre el único producto en común (2 * (43 - 39) = 8)
  assert.equal(analysis.estimatedSavingsHnl, 8);
  assert.equal(analysis.itemComparisons[3].noComparableFound, true);
});
