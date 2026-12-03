export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
}

export interface ShoppingList {
  id: string;
  ownerId: string;
  name: string;
  shoppingDate: string; // YYYY-MM-DD
  notes?: string;
  itemCount: number;
  purchasedCount: number;
  estimatedTotal: number;
  budget?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ShoppingItem {
  id: string;
  listId: string;
  ownerId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  purchased: boolean;
  category?: string;
  unit?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type ItemFilterMode = 'all' | 'pending' | 'purchased';

export interface ListSummary {
  itemCount: number;
  purchasedCount: number;
  pendingCount: number;
  estimatedTotal: number;
  purchasedTotal: number;
  pendingTotal: number;
  progressPercent: number;
}

export interface DashboardSummary {
  totalLists: number;
  totalProducts: number;
  totalPurchased: number;
  totalPending: number;
  combinedEstimatedTotal: number;
}

export interface CategoryBreakdownItem {
  category: string;
  total: number;
  purchasedTotal: number;
  pendingTotal: number;
  itemCount: number;
  percentage: number;
}

export type DisplayCurrency = 'HNL' | 'USD';

export interface ExchangeRateInfo {
  rateHnlToUsd: number;
  rateUsdToHnl: number;
  updatedAt: string;
  source: string;
  isCachedFallback?: boolean;
}

export const PRODUCT_CATEGORIES = [
  'Frutas y verduras',
  'Lácteos',
  'Carnes y pescados',
  'Panadería',
  'Bebidas',
  'Abarrotes',
  'Limpieza del hogar',
  'Higiene personal',
  'Otros',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export type CategoryFilterValue = 'all' | ProductCategory;

export type BudgetStatus = 'unset' | 'ok' | 'warning' | 'exceeded';

export interface BudgetSummary {
  hasBudget: boolean;
  budget: number;
  estimatedTotal: number;
  remaining: number;
  exceededBy: number;
  purchasedTotal: number;
  pendingTotal: number;
  usagePercent: number;
  progressBarPercent: number;
  purchasedPercentOfBudget: number;
  status: BudgetStatus;
}

export type PriceStatus = 'verified' | 'estimated';

export interface CatalogProduct {
  id: string;
  name: string;
  category: ProductCategory;
  catalogSection: string;
  referencePriceHnl: number;
  unit: string;
  priceReferenceDate: string;
  priceStatus: PriceStatus;
  isOfficialBasicBasket?: boolean;
  isCustom?: boolean;
  userModifiedPrice?: boolean;
  emoji: string;
  recommended?: boolean;
  keywords?: string[];
}
