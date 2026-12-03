import type { HondurasSupermarketId } from '../types/offers';
import { getSupermarketMeta } from '../utils/promotionsEngine';

interface SupermarketBadgeProps {
  supermarketId: HondurasSupermarketId;
  compact?: boolean;
}

export function SupermarketBadge({ supermarketId, compact = false }: SupermarketBadgeProps) {
  const store = getSupermarketMeta(supermarketId);

  return (
    <span className="inline-flex items-center gap-2 min-w-0">
      <span
        aria-hidden="true"
        className="w-6 h-6 rounded-lg text-[10px] font-bold tracking-tight text-white inline-flex items-center justify-center shrink-0"
        style={{ backgroundColor: store.brandColorHex }}
      >
        {store.monogram}
      </span>
      <span className="text-xs font-bold text-[#142018] truncate">
        {compact ? store.shortName : store.name}
      </span>
    </span>
  );
}
