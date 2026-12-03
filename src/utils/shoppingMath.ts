import {
  PRODUCT_CATEGORIES,
  type BudgetStatus,
  type BudgetSummary,
  type CategoryBreakdownItem,
  type CategoryFilterValue,
  type DashboardSummary,
  type ItemFilterMode,
  type ListSummary,
  type ProductCategory,
  type ShoppingItem,
  type ShoppingList,
} from '../types/shopping.ts';

const LEGACY_CATEGORY_MAP: Record<string, ProductCategory> = {
  'lácteos y huevos': 'Lácteos',
  'lacteos y huevos': 'Lácteos',
  lacteos: 'Lácteos',
  lácteos: 'Lácteos',
  despensa: 'Abarrotes',
  abarrotes: 'Abarrotes',
  'limpieza y hogar': 'Limpieza del hogar',
  'limpieza del hogar': 'Limpieza del hogar',
  'cuidado personal': 'Higiene personal',
  'higiene personal': 'Higiene personal',
  'frutas y verduras': 'Frutas y verduras',
  'carnes y pescados': 'Carnes y pescados',
  panadería: 'Panadería',
  panaderia: 'Panadería',
  bebidas: 'Bebidas',
  otros: 'Otros',
};

export function normalizeProductCategory(rawCategory?: string | null): ProductCategory {
  const trimmed = (rawCategory ?? '').trim();
  if (!trimmed) return 'Otros';

  const exactMatch = PRODUCT_CATEGORIES.find((cat) => cat === trimmed);
  if (exactMatch) return exactMatch;

  const mapped = LEGACY_CATEGORY_MAP[trimmed.toLowerCase()];
  return mapped ?? 'Otros';
}

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateItemSubtotal(quantity: number, unitPrice: number): number {
  if (!Number.isFinite(quantity) || !Number.isFinite(unitPrice)) return 0;
  if (quantity <= 0 || unitPrice < 0) return 0;
  return roundCurrency(quantity * unitPrice);
}

export function calculateListSummary(items: readonly ShoppingItem[]): ListSummary {
  let itemCount = 0;
  let purchasedCount = 0;
  let estimatedTotal = 0;
  let purchasedTotal = 0;

  for (const item of items) {
    itemCount += 1;
    const subtotal = calculateItemSubtotal(item.quantity, item.unitPrice);
    estimatedTotal = roundCurrency(estimatedTotal + subtotal);
    if (item.purchased) {
      purchasedCount += 1;
      purchasedTotal = roundCurrency(purchasedTotal + subtotal);
    }
  }

  const pendingCount = itemCount - purchasedCount;
  const pendingTotal = roundCurrency(Math.max(0, estimatedTotal - purchasedTotal));
  const progressPercent = itemCount === 0 ? 0 : Math.round((purchasedCount / itemCount) * 100);

  return {
    itemCount,
    purchasedCount,
    pendingCount,
    estimatedTotal,
    purchasedTotal,
    pendingTotal,
    progressPercent,
  };
}

export const BUDGET_WARNING_RATIO = 0.8;

export function calculateBudgetSummary(
  budgetHnl: number | undefined | null,
  listSummary: ListSummary
): BudgetSummary {
  const safeBudget =
    typeof budgetHnl === 'number' && Number.isFinite(budgetHnl) && budgetHnl > 0
      ? roundCurrency(budgetHnl)
      : 0;
  const estimatedTotal = roundCurrency(listSummary.estimatedTotal);
  const purchasedTotal = roundCurrency(listSummary.purchasedTotal);
  const pendingTotal = roundCurrency(listSummary.pendingTotal);

  if (safeBudget <= 0) {
    return {
      hasBudget: false,
      budget: 0,
      estimatedTotal,
      remaining: 0,
      exceededBy: 0,
      purchasedTotal,
      pendingTotal,
      usagePercent: 0,
      progressBarPercent: 0,
      purchasedPercentOfBudget: 0,
      status: 'unset',
    };
  }

  const remaining = roundCurrency(safeBudget - estimatedTotal);
  const exceededBy = estimatedTotal > safeBudget ? roundCurrency(estimatedTotal - safeBudget) : 0;
  const rawRatio = estimatedTotal / safeBudget;
  const usagePercent = Math.round(rawRatio * 100);
  const progressBarPercent = Math.min(100, Math.max(0, Math.round(rawRatio * 1000) / 10));
  const purchasedPercentOfBudget = Math.min(
    100,
    Math.max(0, Math.round((purchasedTotal / safeBudget) * 100))
  );

  let status: BudgetStatus = 'ok';
  if (estimatedTotal > safeBudget) {
    status = 'exceeded';
  } else if (rawRatio >= BUDGET_WARNING_RATIO) {
    status = 'warning';
  }

  return {
    hasBudget: true,
    budget: safeBudget,
    estimatedTotal,
    remaining,
    exceededBy,
    purchasedTotal,
    pendingTotal,
    usagePercent,
    progressBarPercent,
    purchasedPercentOfBudget,
    status,
  };
}

export function calculateCategoryBreakdown(
  items: readonly ShoppingItem[]
): CategoryBreakdownItem[] {
  const buckets = new Map<
    string,
    { total: number; purchasedTotal: number; pendingTotal: number; itemCount: number }
  >();

  let grandTotal = 0;

  for (const item of items) {
    const rawCategory = item.category?.trim();
    const category = rawCategory ? normalizeProductCategory(rawCategory) : 'Sin categoría';
    const subtotal = calculateItemSubtotal(item.quantity, item.unitPrice);
    grandTotal = roundCurrency(grandTotal + subtotal);

    const existing = buckets.get(category) ?? {
      total: 0,
      purchasedTotal: 0,
      pendingTotal: 0,
      itemCount: 0,
    };

    existing.itemCount += 1;
    existing.total = roundCurrency(existing.total + subtotal);
    if (item.purchased) {
      existing.purchasedTotal = roundCurrency(existing.purchasedTotal + subtotal);
    } else {
      existing.pendingTotal = roundCurrency(existing.pendingTotal + subtotal);
    }
    buckets.set(category, existing);
  }

  const result: CategoryBreakdownItem[] = [];
  for (const [category, data] of buckets.entries()) {
    const percentage =
      grandTotal > 0 ? Math.round((data.total / grandTotal) * 1000) / 10 : 0;
    result.push({
      category,
      total: data.total,
      purchasedTotal: data.purchasedTotal,
      pendingTotal: data.pendingTotal,
      itemCount: data.itemCount,
      percentage,
    });
  }

  return result.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.itemCount !== a.itemCount) return b.itemCount - a.itemCount;
    return a.category.localeCompare(b.category, 'es');
  });
}

export function calculateDashboardSummary(lists: readonly ShoppingList[]): DashboardSummary {
  let totalProducts = 0;
  let totalPurchased = 0;
  let combinedEstimatedTotal = 0;

  for (const list of lists) {
    totalProducts += list.itemCount;
    totalPurchased += list.purchasedCount;
    combinedEstimatedTotal = roundCurrency(combinedEstimatedTotal + list.estimatedTotal);
  }

  return {
    totalLists: lists.length,
    totalProducts,
    totalPurchased,
    totalPending: Math.max(0, totalProducts - totalPurchased),
    combinedEstimatedTotal,
  };
}

export function filterAndSortItems(
  items: readonly ShoppingItem[],
  filterMode: ItemFilterMode,
  searchQuery = '',
  categoryFilter: CategoryFilterValue = 'all'
): ShoppingItem[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (filterMode === 'pending' && item.purchased) return false;
    if (filterMode === 'purchased' && !item.purchased) return false;
    if (categoryFilter !== 'all' && normalizeProductCategory(item.category) !== categoryFilter) {
      return false;
    }
    if (normalizedQuery.length > 0) {
      const normalizedCat = normalizeProductCategory(item.category).toLowerCase();
      const nameMatch = item.name.toLowerCase().includes(normalizedQuery);
      const categoryMatch =
        (item.category ?? '').toLowerCase().includes(normalizedQuery) ||
        normalizedCat.includes(normalizedQuery);
      if (!nameMatch && !categoryMatch) return false;
    }
    return true;
  });

  // Pendientes primero para facilitar la compra en el supermercado; luego por fecha de creación
  return [...filtered].sort((a, b) => {
    if (a.purchased !== b.purchased) {
      return a.purchased ? 1 : -1;
    }
    return a.createdAtMs - b.createdAtMs;
  });
}

export function convertAmountFromHnl(
  amountHnl: number,
  currency: 'HNL' | 'USD',
  rateHnlToUsd: number | null
): number {
  const safe = Number.isFinite(amountHnl) ? amountHnl : 0;
  if (currency === 'USD') {
    if (rateHnlToUsd !== null && Number.isFinite(rateHnlToUsd) && rateHnlToUsd > 0) {
      return roundCurrency(safe * rateHnlToUsd);
    }
  }
  return roundCurrency(safe);
}

export function formatCurrency(
  amountHnl: number,
  currency: 'HNL' | 'USD' = 'HNL',
  rateHnlToUsd: number | null = null
): string {
  const safe = Number.isFinite(amountHnl) ? amountHnl : 0;
  if (currency === 'USD' && rateHnlToUsd !== null && Number.isFinite(rateHnlToUsd) && rateHnlToUsd > 0) {
    const converted = roundCurrency(safe * rateHnlToUsd);
    return new Intl.NumberFormat('es-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(converted);
  }

  const rounded = roundCurrency(safe);
  const formattedNumber = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(rounded));
  return rounded < 0 ? `-L ${formattedNumber}` : `L ${formattedNumber}`;
}

export function formatExchangeRateDate(dateValue: string): string {
  if (!dateValue) return '';
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) {
    return dateValue;
  }
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatShoppingDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat('es-ES', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}
