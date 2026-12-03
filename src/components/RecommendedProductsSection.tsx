import { useMemo, useState } from 'react';
import { Check, Plus, RefreshCw, Sparkles, X } from 'lucide-react';
import type { CatalogProduct, ShoppingItem } from '../types/shopping';
import {
  findDuplicateShoppingItem,
  getRecommendedProductGroups,
} from '../utils/catalogSearch';
import { CATEGORY_VISUALS } from './CategoryBadge';
import { useCurrency } from '../context/CurrencyContext';

interface RecommendedProductsSectionProps {
  listId: string;
  catalog: readonly CatalogProduct[];
  items: readonly ShoppingItem[];
  addingId: string | null;
  canDismiss: boolean;
  onAddRecommended: (product: CatalogProduct) => Promise<void>;
  onDismiss: () => void;
}

export function RecommendedProductsSection({
  listId,
  catalog,
  items,
  addingId,
  canDismiss,
  onAddRecommended,
  onDismiss,
}: RecommendedProductsSectionProps) {
  const { formatPrice } = useCurrency();
  const [rotationOffset, setRotationOffset] = useState(0);

  const groups = useMemo(
    () => getRecommendedProductGroups(catalog, listId, rotationOffset, 2),
    [catalog, listId, rotationOffset]
  );

  if (groups.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="recommended-products-heading"
      data-testid="recommended-products-section"
      className="bg-white border border-[#DCE4DA] rounded-2xl p-6 sm:p-7 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EBF4EE] text-[#1B6B42] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="recommended-products-heading"
              className="text-lg font-bold text-[#142018]"
            >
              Productos que podrías necesitar
            </h2>
            <p className="text-sm text-[#55665B]">
              Sugerencias variadas de todas las categorías con precio de referencia en Lempiras.
              Toca + para agregarlas con un clic.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setRotationOffset((prev) => prev + 1)}
            data-testid="rotate-recommendations-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C6DFCD] bg-[#EBF4EE] text-xs font-semibold text-[#145332] hover:bg-[#DCECE1] whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ver otras sugerencias</span>
          </button>

          {canDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE4DA] bg-[#F8FAF7] text-xs font-semibold text-[#55665B] hover:text-[#142018] hover:bg-[#EDF2EB] whitespace-nowrap cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ocultar</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {groups.map((group) => {
          const CatIcon = CATEGORY_VISUALS[group.category].icon;
          return (
            <div
              key={group.section}
              className="space-y-2.5 bg-[#FAFBF9]/60 border border-[#EDF2EB] rounded-xl p-3.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#55665B]">
                <span className="inline-flex items-center gap-2">
                  <CatIcon className="w-3.5 h-3.5 text-[#1B6B42]" aria-hidden="true" />
                  <span>{group.section}</span>
                </span>
                {group.section !== group.category && (
                  <span className="text-[11px] font-normal text-[#6B7C71]">
                    {group.category}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {group.products.map((product) => {
                  const alreadyInList = Boolean(
                    findDuplicateShoppingItem(items, product.name)
                  );
                  const isAdding = addingId === product.id;

                  return (
                    <div
                      key={product.id}
                      data-testid={`recommended-card-${product.id}`}
                      className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border transition-colors ${
                        alreadyInList
                          ? 'bg-[#F4F8F3] border-[#C6DFCD]'
                          : 'bg-white border-[#E2E8E1] hover:border-[#B8CCB9]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="text-lg leading-none shrink-0 mt-0.5" aria-hidden="true">
                          {product.emoji}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#142018] leading-snug">
                            {product.name}
                          </p>
                          {alreadyInList ? (
                            <p className="text-[11px] font-semibold text-[#1B6B42] mt-0.5">
                              Ya en tu lista
                            </p>
                          ) : (
                            <div className="mt-0.5 space-y-0.5">
                              <p className="text-xs text-[#55665B] font-tabular leading-snug">
                                <span className="font-semibold text-[#142018]">
                                  {formatPrice(product.referencePriceHnl)}
                                </span>
                                {' · '}
                                <span>{product.unit}</span>
                              </p>
                              <p
                                className={`text-[10px] font-medium ${
                                  product.priceStatus === 'verified'
                                    ? 'text-[#1B6B42]'
                                    : 'text-[#6B7C71]'
                                }`}
                              >
                                {product.userModifiedPrice
                                  ? 'Precio editado'
                                  : product.priceStatus === 'verified'
                                    ? 'Canasta Básica'
                                    : 'Precio estimado'}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={alreadyInList || isAdding}
                        onClick={() => onAddRecommended(product)}
                        aria-label={
                          alreadyInList
                            ? `${product.name} ya está en la lista`
                            : `Agregar ${product.name} a la lista`
                        }
                        className={`w-10 h-10 min-w-10 min-h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B42] ${
                          alreadyInList
                            ? 'bg-[#EBF4EE] text-[#1B6B42] cursor-default'
                            : 'bg-[#1B6B42] text-white hover:bg-[#145332] cursor-pointer disabled:opacity-60'
                        }`}
                      >
                        {alreadyInList ? (
                          <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                        ) : (
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
