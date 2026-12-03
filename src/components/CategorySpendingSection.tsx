import { useMemo, useState } from 'react';
import { BarChart3, PieChart } from 'lucide-react';
import type { ShoppingItem } from '../types/shopping';
import { calculateCategoryBreakdown } from '../utils/shoppingMath';
import { useCurrency } from '../context/CurrencyContext';

interface CategorySpendingSectionProps {
  items: readonly ShoppingItem[];
}

type ChartMode = 'bar' | 'pie';

const CATEGORY_COLORS = [
  '#1B6B42',
  '#2E8B57',
  '#D97706',
  '#2B6CB0',
  '#7C5CBF',
  '#B45309',
  '#0D9488',
  '#64748B',
  '#84A98C',
] as const;

export function CategorySpendingSection({ items }: CategorySpendingSectionProps) {
  const [chartMode, setChartMode] = useState<ChartMode>('bar');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const { formatPrice } = useCurrency();

  const breakdown = useMemo(() => calculateCategoryBreakdown(items), [items]);
  const totalAmount = useMemo(
    () => breakdown.reduce((sum, entry) => sum + entry.total, 0),
    [breakdown]
  );
  const maxCategoryTotal = useMemo(
    () => (breakdown.length > 0 ? Math.max(...breakdown.map((entry) => entry.total)) : 0),
    [breakdown]
  );

  const activeEntry = useMemo(
    () => breakdown.find((entry) => entry.category === activeCategory) ?? null,
    [breakdown, activeCategory]
  );

  // Precomputa segmentos para el gráfico circular SVG
  const donutSegments = useMemo(() => {
    if (totalAmount <= 0) return [];
    const radius = 76;
    const circumference = 2 * Math.PI * radius;
    let cumulativeFraction = 0;

    return breakdown
      .filter((entry) => entry.total > 0)
      .map((entry, idx) => {
        const fraction = entry.total / totalAmount;
        const dashLength = fraction * circumference;
        const dashOffset = -cumulativeFraction * circumference;
        cumulativeFraction += fraction;

        return {
          ...entry,
          color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
          radius,
          circumference,
          dashLength,
          dashOffset,
        };
      });
  }, [breakdown, totalAmount]);

  if (items.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="category-spending-heading"
      data-testid="category-spending-section"
      className="bg-white border border-[#DCE4DA] rounded-2xl p-5 sm:p-7"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h2 id="category-spending-heading" className="text-lg font-bold text-[#142018]">
            Desglose de gastos por categoría
          </h2>
          <p className="text-sm text-[#55665B]">
            Visualiza en qué categorías se concentra el presupuesto estimado de esta lista.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Tipo de gráfico de gastos"
          className="inline-flex items-center gap-1 p-1 bg-[#F1F5EF] rounded-xl w-fit shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={chartMode === 'bar'}
            onClick={() => setChartMode('bar')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
              chartMode === 'bar'
                ? 'bg-white text-[#142018] shadow-xs'
                : 'text-[#55665B] hover:text-[#142018]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Barras</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={chartMode === 'pie'}
            onClick={() => setChartMode('pie')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
              chartMode === 'pie'
                ? 'bg-white text-[#142018] shadow-xs'
                : 'text-[#55665B] hover:text-[#142018]'
            }`}
          >
            <PieChart className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Circular</span>
          </button>
        </div>
      </div>

      {totalAmount <= 0 ? (
        <div className="p-5 rounded-xl bg-[#F6F8F5] border border-[#E2E8E1] text-sm text-[#55665B]">
          Agrega precios unitarios mayores a {formatPrice(0)} a tus productos para visualizar el gráfico de
          gastos por categoría.
        </div>
      ) : chartMode === 'bar' ? (
        <div data-testid="category-bar-chart" className="space-y-4">
          {breakdown.map((entry, idx) => {
            const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
            const barWidthPercent =
              maxCategoryTotal > 0 ? Math.max((entry.total / maxCategoryTotal) * 100, entry.total > 0 ? 3 : 0) : 0;
            const isSelected = activeCategory === entry.category;

            return (
              <div
                key={entry.category}
                onMouseEnter={() => setActiveCategory(entry.category)}
                onMouseLeave={() => setActiveCategory(null)}
                className={`p-3 rounded-xl border transition-colors ${
                  isSelected
                    ? 'border-[#B8CCB9] bg-[#F8FAF7]'
                    : 'border-transparent hover:bg-[#FAFBF9]'
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-[#142018] truncate">
                      {entry.category}
                    </span>
                    <span className="text-xs text-[#6B7C71] whitespace-nowrap">
                      · {entry.itemCount} {entry.itemCount === 1 ? 'producto' : 'productos'}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-3 shrink-0 font-tabular">
                    <span className="text-xs font-medium text-[#55665B]">
                      {entry.percentage.toFixed(1)}%
                    </span>
                    <span className="text-sm font-bold text-[#142018]">
                      {formatPrice(entry.total)}
                    </span>
                  </div>
                </div>

                <div className="w-full h-3 bg-[#EDF2EB] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${barWidthPercent}%`,
                      backgroundColor: color,
                    }}
                  />
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#55665B] font-tabular">
                  <span>Comprado: {formatPrice(entry.purchasedTotal)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Pendiente: {formatPrice(entry.pendingTotal)}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div
          data-testid="category-pie-chart"
          className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
        >
          <div className="md:col-span-5 flex flex-col items-center justify-center">
            <div className="relative w-52 h-52">
              <svg
                viewBox="0 0 220 220"
                className="w-full h-full -rotate-90"
                role="img"
                aria-label="Gráfico circular de gastos por categoría"
              >
                <circle
                  cx="110"
                  cy="110"
                  r="76"
                  fill="none"
                  stroke="#EDF2EB"
                  strokeWidth="28"
                />
                {donutSegments.map((segment) => {
                  const isHighlighted = activeCategory === segment.category;
                  const isDimmed = activeCategory !== null && !isHighlighted;
                  return (
                    <circle
                      key={segment.category}
                      cx="110"
                      cy="110"
                      r={segment.radius}
                      fill="none"
                      stroke={segment.color}
                      strokeWidth={isHighlighted ? 32 : 28}
                      strokeDasharray={`${segment.dashLength} ${segment.circumference}`}
                      strokeDashoffset={segment.dashOffset}
                      opacity={isDimmed ? 0.45 : 1}
                      className="cursor-pointer transition-all"
                      onMouseEnter={() => setActiveCategory(segment.category)}
                      onMouseLeave={() => setActiveCategory(null)}
                      onClick={() =>
                        setActiveCategory((prev) =>
                          prev === segment.category ? null : segment.category
                        )
                      }
                    />
                  );
                })}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                <span className="text-[11px] font-medium text-[#55665B] line-clamp-1">
                  {activeEntry ? activeEntry.category : 'Total estimado'}
                </span>
                <span className="text-lg font-bold text-[#142018] font-tabular mt-0.5">
                  {formatPrice(activeEntry ? activeEntry.total : totalAmount)}
                </span>
                {activeEntry && (
                  <span className="text-xs font-semibold text-[#1B6B42] font-tabular">
                    {activeEntry.percentage.toFixed(1)}%
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="md:col-span-7 divide-y divide-[#EDF2EB]">
            {breakdown.map((entry, idx) => {
              const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
              const isHighlighted = activeCategory === entry.category;
              return (
                <button
                  key={entry.category}
                  type="button"
                  onMouseEnter={() => setActiveCategory(entry.category)}
                  onMouseLeave={() => setActiveCategory(null)}
                  onClick={() =>
                    setActiveCategory((prev) =>
                      prev === entry.category ? null : entry.category
                    )
                  }
                  className={`w-full py-3 px-3 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    isHighlighted ? 'bg-[#F5F8F4]' : 'hover:bg-[#FAFBF9]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-3 h-3 rounded-xs shrink-0"
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#142018] truncate">
                        {entry.category}
                      </p>
                      <p className="text-xs text-[#6B7C71]">
                        {entry.itemCount} {entry.itemCount === 1 ? 'producto' : 'productos'}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 font-tabular">
                    <p className="text-sm font-bold text-[#142018]">
                      {formatPrice(entry.total)}
                    </p>
                    <p className="text-xs text-[#55665B]">{entry.percentage.toFixed(1)}%</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
