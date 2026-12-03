import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBudgetSummary,
  calculateCategoryBreakdown,
  calculateDashboardSummary,
  calculateItemSubtotal,
  calculateListSummary,
  convertAmountFromHnl,
  filterAndSortItems,
  formatCurrency,
  normalizeProductCategory,
} from './shoppingMath';
import { validateBudgetInput, validateItemInput, validateListInput } from './validation';
import type { ShoppingItem, ShoppingList } from '../types/shopping';

test('calculateItemSubtotal handles decimal precision cleanly', () => {
  assert.equal(calculateItemSubtotal(3, 1.5), 4.5);
  assert.equal(calculateItemSubtotal(0.5, 4.99), 2.5);
  assert.equal(calculateItemSubtotal(2, 1.1), 2.2);
  assert.equal(calculateItemSubtotal(-1, 5), 0);
});

test('calculateListSummary computes counts, totals, and progress percentage', () => {
  const items: ShoppingItem[] = [
    {
      id: 'i1',
      listId: 'l1',
      ownerId: 'u1',
      name: 'Manzanas verdes',
      quantity: 3,
      unitPrice: 1.5,
      purchased: true,
      createdAtMs: 100,
      updatedAtMs: 100,
    },
    {
      id: 'i2',
      listId: 'l1',
      ownerId: 'u1',
      name: 'Leche entera',
      quantity: 2,
      unitPrice: 1.25,
      purchased: false,
      createdAtMs: 200,
      updatedAtMs: 200,
    },
    {
      id: 'i3',
      listId: 'l1',
      ownerId: 'u1',
      name: 'Pan integral',
      quantity: 1,
      unitPrice: 3,
      purchased: false,
      createdAtMs: 300,
      updatedAtMs: 300,
    },
  ];

  const summary = calculateListSummary(items);
  assert.equal(summary.itemCount, 3);
  assert.equal(summary.purchasedCount, 1);
  assert.equal(summary.pendingCount, 2);
  assert.equal(summary.estimatedTotal, 10);
  assert.equal(summary.purchasedTotal, 4.5);
  assert.equal(summary.pendingTotal, 5.5);
  assert.equal(summary.progressPercent, 33);
});

test('calculateCategoryBreakdown groups spending by category and sorts descending', () => {
  const items: ShoppingItem[] = [
    {
      id: 'i1',
      listId: 'l1',
      ownerId: 'u1',
      name: 'Manzanas',
      quantity: 2,
      unitPrice: 2,
      purchased: true,
      category: 'Frutas y verduras',
      createdAtMs: 1,
      updatedAtMs: 1,
    },
    {
      id: 'i2',
      listId: 'l1',
      ownerId: 'u1',
      name: 'Plátanos',
      quantity: 1,
      unitPrice: 1,
      purchased: false,
      category: 'Frutas y verduras',
      createdAtMs: 2,
      updatedAtMs: 2,
    },
    {
      id: 'i3',
      listId: 'l1',
      ownerId: 'u1',
      name: 'Pechuga de pollo',
      quantity: 3,
      unitPrice: 5,
      purchased: false,
      category: 'Carnes y pescados',
      createdAtMs: 3,
      updatedAtMs: 3,
    },
    {
      id: 'i4',
      listId: 'l1',
      ownerId: 'u1',
      name: 'Servilletas',
      quantity: 1,
      unitPrice: 0,
      purchased: false,
      category: '',
      createdAtMs: 4,
      updatedAtMs: 4,
    },
  ];

  const breakdown = calculateCategoryBreakdown(items);
  assert.equal(breakdown.length, 3);
  assert.equal(breakdown[0].category, 'Carnes y pescados');
  assert.equal(breakdown[0].total, 15);
  assert.equal(breakdown[0].percentage, 75);

  assert.equal(breakdown[1].category, 'Frutas y verduras');
  assert.equal(breakdown[1].total, 5);
  assert.equal(breakdown[1].purchasedTotal, 4);
  assert.equal(breakdown[1].pendingTotal, 1);
  assert.equal(breakdown[1].itemCount, 2);
  assert.equal(breakdown[1].percentage, 25);

  assert.equal(breakdown[2].category, 'Sin categoría');
  assert.equal(breakdown[2].total, 0);
  assert.equal(breakdown[2].percentage, 0);
});

test('calculateCategoryBreakdown handles empty and zero-total lists cleanly', () => {
  assert.deepEqual(calculateCategoryBreakdown([]), []);

  const zeroItems: ShoppingItem[] = [
    {
      id: 'i1',
      listId: 'l1',
      ownerId: 'u1',
      name: 'Sal',
      quantity: 1,
      unitPrice: 0,
      purchased: false,
      category: 'Despensa',
      createdAtMs: 1,
      updatedAtMs: 1,
    },
  ];
  const zeroBreakdown = calculateCategoryBreakdown(zeroItems);
  assert.equal(zeroBreakdown.length, 1);
  assert.equal(zeroBreakdown[0].percentage, 0);
});

test('calculateDashboardSummary aggregates across multiple shopping lists', () => {
  const lists: ShoppingList[] = [
    {
      id: 'l1',
      ownerId: 'u1',
      name: 'Mercado semanal',
      shoppingDate: '2026-11-21',
      itemCount: 5,
      purchasedCount: 2,
      estimatedTotal: 25.5,
      createdAtMs: 1,
      updatedAtMs: 1,
    },
    {
      id: 'l2',
      ownerId: 'u1',
      name: 'Farmacia',
      shoppingDate: '2026-11-22',
      itemCount: 2,
      purchasedCount: 2,
      estimatedTotal: 14.5,
      createdAtMs: 2,
      updatedAtMs: 2,
    },
  ];

  const dashboard = calculateDashboardSummary(lists);
  assert.equal(dashboard.totalLists, 2);
  assert.equal(dashboard.totalProducts, 7);
  assert.equal(dashboard.totalPurchased, 4);
  assert.equal(dashboard.totalPending, 3);
  assert.equal(dashboard.combinedEstimatedTotal, 40);
});

test('filterAndSortItems separates pending and purchased and supports search', () => {
  const items: ShoppingItem[] = [
    {
      id: 'i1',
      listId: 'l1',
      ownerId: 'u1',
      name: 'Tomates',
      quantity: 2,
      unitPrice: 1,
      purchased: true,
      category: 'Frutas y verduras',
      createdAtMs: 100,
      updatedAtMs: 100,
    },
    {
      id: 'i2',
      listId: 'l1',
      ownerId: 'u1',
      name: 'Arroz blanco',
      quantity: 1,
      unitPrice: 2.5,
      purchased: false,
      category: 'Despensa',
      createdAtMs: 200,
      updatedAtMs: 200,
    },
  ];

  const allSorted = filterAndSortItems(items, 'all');
  assert.equal(allSorted[0].id, 'i2');
  assert.equal(allSorted[1].id, 'i1');

  const pendingOnly = filterAndSortItems(items, 'pending');
  assert.equal(pendingOnly.length, 1);
  assert.equal(pendingOnly[0].id, 'i2');

  const purchasedOnly = filterAndSortItems(items, 'purchased');
  assert.equal(purchasedOnly.length, 1);
  assert.equal(purchasedOnly[0].id, 'i1');

  const searchMatch = filterAndSortItems(items, 'all', 'arroz');
  assert.equal(searchMatch.length, 1);
  assert.equal(searchMatch[0].name, 'Arroz blanco');

  const byAbarrotes = filterAndSortItems(items, 'all', '', 'Abarrotes');
  assert.equal(byAbarrotes.length, 1);
  assert.equal(byAbarrotes[0].id, 'i2');

  const byFrutasPending = filterAndSortItems(items, 'pending', '', 'Frutas y verduras');
  assert.equal(byFrutasPending.length, 0);
});

test('normalizeProductCategory maps legacy and empty categories cleanly', () => {
  assert.equal(normalizeProductCategory('Lácteos y huevos'), 'Lácteos');
  assert.equal(normalizeProductCategory('Despensa'), 'Abarrotes');
  assert.equal(normalizeProductCategory('Limpieza y hogar'), 'Limpieza del hogar');
  assert.equal(normalizeProductCategory('Cuidado personal'), 'Higiene personal');
  assert.equal(normalizeProductCategory('Bebidas'), 'Bebidas');
  assert.equal(normalizeProductCategory(''), 'Otros');
  assert.equal(normalizeProductCategory(undefined), 'Otros');
});

test('validateListInput and validateItemInput enforce required fields and bounds', () => {
  assert.equal(validateListInput({ name: '   ', shoppingDate: '2026-11-21' }).valid, false);
  assert.equal(validateListInput({ name: 'Mercado', shoppingDate: '21-11-2026' }).valid, false);
  assert.equal(validateListInput({ name: 'Mercado', shoppingDate: '2026-11-21' }).valid, true);

  assert.equal(
    validateItemInput({ name: 'Leche', quantity: 0, unitPrice: 2 }).valid,
    false
  );
  assert.equal(
    validateItemInput({ name: 'Leche', quantity: 2, unitPrice: -1 }).valid,
    false
  );
  assert.equal(
    validateItemInput({ name: 'Leche', quantity: 2, unitPrice: 1.75 }).valid,
    true
  );
});

test('formatCurrency displays Honduran Lempiras by default and converts cleanly to USD', () => {
  assert.equal(formatCurrency(125.5), 'L 125.50');
  assert.equal(formatCurrency(-7), '-L 7.00');
  assert.equal(formatCurrency(1250, 'HNL', 0.04), 'L 1,250.00');
  assert.equal(formatCurrency(100, 'USD', 0.04), '$4.00');
  assert.equal(convertAmountFromHnl(250, 'USD', 0.04), 10);
  // Si no hay tasa válida disponible, mantiene el valor en HNL sin inventar tasas
  assert.equal(formatCurrency(100, 'USD', null), 'L 100.00');
  assert.equal(convertAmountFromHnl(100, 'USD', null), 100);
});

test('calculateBudgetSummary handles unset, ok, warning, exact limit, exceeded, and purchased totals', () => {
  const baseSummary = {
    itemCount: 4,
    purchasedCount: 1,
    pendingCount: 3,
    estimatedTotal: 22,
    purchasedTotal: 4.8,
    pendingTotal: 17.2,
    progressPercent: 25,
  };

  // Presupuesto no establecido
  const unset = calculateBudgetSummary(0, baseSummary);
  assert.equal(unset.hasBudget, false);
  assert.equal(unset.status, 'unset');
  assert.equal(unset.estimatedTotal, 22);
  assert.equal(unset.purchasedTotal, 4.8);
  assert.equal(unset.pendingTotal, 17.2);

  // Dentro del presupuesto (< 80%): verde
  const ok = calculateBudgetSummary(100, baseSummary);
  assert.equal(ok.hasBudget, true);
  assert.equal(ok.status, 'ok');
  assert.equal(ok.remaining, 78);
  assert.equal(ok.exceededBy, 0);
  assert.equal(ok.usagePercent, 22);
  assert.equal(ok.progressBarPercent, 22);
  assert.equal(ok.purchasedPercentOfBudget, 5);

  // Cerca del límite (>= 80% y <= 100%): amarillo
  const warning = calculateBudgetSummary(25, baseSummary);
  assert.equal(warning.status, 'warning');
  assert.equal(warning.remaining, 3);
  assert.equal(warning.exceededBy, 0);
  assert.equal(warning.usagePercent, 88);
  assert.equal(warning.progressBarPercent, 88);

  // Exactamente en el 100%: amarillo (límite alcanzado sin superar)
  const exact = calculateBudgetSummary(22, baseSummary);
  assert.equal(exact.status, 'warning');
  assert.equal(exact.remaining, 0);
  assert.equal(exact.exceededBy, 0);
  assert.equal(exact.usagePercent, 100);

  // Presupuesto superado (> 100%): rojo
  const exceeded = calculateBudgetSummary(20, baseSummary);
  assert.equal(exceeded.status, 'exceeded');
  assert.equal(exceeded.remaining, -2);
  assert.equal(exceeded.exceededBy, 2);
  assert.equal(exceeded.usagePercent, 110);
  assert.equal(exceeded.progressBarPercent, 100);
});

test('validateBudgetInput enforces positive numeric bounds', () => {
  assert.equal(validateBudgetInput('').valid, false);
  assert.equal(validateBudgetInput('0').valid, false);
  assert.equal(validateBudgetInput('-15').valid, false);
  assert.equal(validateBudgetInput('abc').valid, false);
  const valid = validateBudgetInput('250.555');
  assert.equal(valid.valid, true);
  assert.equal(valid.value, 250.56);
});
