import {
  Apple,
  Beef,
  Croissant,
  CupSoda,
  Droplets,
  Milk,
  Package,
  Sparkles,
  Tag,
  type LucideIcon,
} from 'lucide-react';
import type { ProductCategory } from '../types/shopping';
import { normalizeProductCategory } from '../utils/shoppingMath';

export interface CategoryVisualConfig {
  icon: LucideIcon;
  badgeClass: string;
}

export const CATEGORY_VISUALS: Record<ProductCategory, CategoryVisualConfig> = {
  'Frutas y verduras': {
    icon: Apple,
    badgeClass: 'bg-[#EBF4EE] text-[#145332] border-[#C6DFCD]',
  },
  Lácteos: {
    icon: Milk,
    badgeClass: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
  },
  'Carnes y pescados': {
    icon: Beef,
    badgeClass: 'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3]',
  },
  Panadería: {
    icon: Croissant,
    badgeClass: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  },
  Bebidas: {
    icon: CupSoda,
    badgeClass: 'bg-[#F0FDFA] text-[#115E59] border-[#99F6E4]',
  },
  Abarrotes: {
    icon: Package,
    badgeClass: 'bg-[#FFF7ED] text-[#9A3412] border-[#FED7AA]',
  },
  'Limpieza del hogar': {
    icon: Sparkles,
    badgeClass: 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]',
  },
  'Higiene personal': {
    icon: Droplets,
    badgeClass: 'bg-[#FAF5FF] text-[#6B21A8] border-[#E9D5FF]',
  },
  Otros: {
    icon: Tag,
    badgeClass: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
  },
};

interface CategoryBadgeProps {
  category?: string | null;
  muted?: boolean;
}

export function CategoryBadge({ category, muted = false }: CategoryBadgeProps) {
  const normalized = normalizeProductCategory(category);
  const visual = CATEGORY_VISUALS[normalized];
  const Icon = visual.icon;

  return (
    <span
      data-testid="product-category-badge"
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold leading-tight whitespace-nowrap ${
        muted ? 'bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]' : visual.badgeClass
      }`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{normalized}</span>
    </span>
  );
}
