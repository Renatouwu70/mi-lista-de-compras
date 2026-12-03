import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Filter,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import {
  PRODUCT_CATEGORIES,
  type CatalogProduct,
  type CategoryFilterValue,
  type ItemFilterMode,
  type ShoppingItem,
  type ShoppingList,
} from '../types/shopping';
import {
  calculateItemSubtotal,
  calculateListSummary,
  filterAndSortItems,
  formatExchangeRateDate,
  formatShoppingDate,
  normalizeProductCategory,
} from '../utils/shoppingMath';
import {
  findDuplicateShoppingItem,
  normalizeCatalogText,
  searchCatalogProducts,
} from '../utils/catalogSearch';
import {
  loadHondurasCatalog,
  saveCustomCatalogProduct,
  updateCatalogProductPrice,
} from '../data/hondurasCatalog';
import { loadPromotionsStore } from '../data/hondurasPromotions';
import {
  findBestPromotionForShoppingItem,
  getSupermarketMeta,
} from '../utils/promotionsEngine';
import {
  MAX_ITEM_NAME_LENGTH,
  MAX_UNIT_LENGTH,
  validateItemInput,
} from '../utils/validation';
import { CategoryBadge } from './CategoryBadge';
import { CategorySpendingSection } from './CategorySpendingSection';
import { RecommendedProductsSection } from './RecommendedProductsSection';
import { ShoppingBudgetSection } from './ShoppingBudgetSection';
import { useCurrency } from '../context/CurrencyContext';

interface ListDetailViewProps {
  list: ShoppingList;
  items: ShoppingItem[];
  loading: boolean;
  onBack: () => void;
  onEditList: (list: ShoppingList) => void;
  onDeleteList: (list: ShoppingList) => void;
  onAddItem: (input: {
    name: string;
    quantity: number;
    unitPrice: number;
    category: string;
    unit?: string;
  }) => Promise<void>;
  onUpdateItem: (
    itemId: string,
    input: {
      name: string;
      quantity: number;
      unitPrice: number;
      category: string;
      unit?: string;
      purchased: boolean;
    }
  ) => Promise<void>;
  onTogglePurchased: (item: ShoppingItem) => Promise<void>;
  onDeleteItem: (item: ShoppingItem) => Promise<void>;
  onUpdateBudget: (listId: string, budget: number) => Promise<void>;
  onOpenDiscounts?: () => void;
}

export function ListDetailView({
  list,
  items,
  loading,
  onBack,
  onEditList,
  onDeleteList,
  onAddItem,
  onUpdateItem,
  onTogglePurchased,
  onDeleteItem,
  onUpdateBudget,
  onOpenDiscounts,
}: ListDetailViewProps) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('0');
  const [unit, setUnit] = useState('');
  const [category, setCategory] = useState<string>('Frutas y verduras');
  const [selectedCatalogProduct, setSelectedCatalogProduct] = useState<CatalogProduct | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [filterMode, setFilterMode] = useState<ItemFilterMode>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilterValue>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editQuantity, setEditQuantity] = useState('1');
  const [editPrice, setEditPrice] = useState('0');
  const [editUnit, setEditUnit] = useState('');
  const [editCategory, setEditCategory] = useState<string>('Otros');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [catalog, setCatalog] = useState<CatalogProduct[]>(() => loadHondurasCatalog());
  const promotions = useMemo(() => loadPromotionsStore(), []);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [duplicateConflict, setDuplicateConflict] = useState<{
    existingItem: ShoppingItem;
    addQuantity: number;
  } | null>(null);
  const [addingRecommendedId, setAddingRecommendedId] = useState<string | null>(null);
  const [showRecommendations, setShowRecommendations] = useState(false);
  const initializedListIdRef = useRef<string | null>(null);
  const autocompleteWrapperRef = useRef<HTMLDivElement | null>(null);
  const qtyInputRef = useRef<HTMLInputElement | null>(null);
  const presentationInputRef = useRef<HTMLInputElement | null>(null);

  const { formatPrice } = useCurrency();

  const suggestions = useMemo(
    () => searchCatalogProducts(catalog, name, 12),
    [catalog, name]
  );

  const isCustomCandidate = useMemo(() => {
    const trimmed = normalizeCatalogText(name);
    if (trimmed.length < 2) return false;
    return !catalog.some((p) => normalizeCatalogText(p.name) === trimmed);
  }, [catalog, name]);

  useEffect(() => {
    if (loading) return;
    if (initializedListIdRef.current !== list.id) {
      initializedListIdRef.current = list.id;
      setShowRecommendations(items.length === 0);
      setDuplicateConflict(null);
      setFormError(null);
    } else if (items.length === 0) {
      setShowRecommendations(true);
    }
  }, [list.id, loading, items.length]);

  useEffect(() => {
    const handlePointerDownOutside = (event: MouseEvent) => {
      if (
        autocompleteWrapperRef.current &&
        !autocompleteWrapperRef.current.contains(event.target as Node)
      ) {
        setSuggestionsOpen(false);
        setHighlightedIndex(-1);
      }
    };
    document.addEventListener('mousedown', handlePointerDownOutside);
    return () => document.removeEventListener('mousedown', handlePointerDownOutside);
  }, []);

  const summary = useMemo(() => calculateListSummary(items), [items]);
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      const cat = normalizeProductCategory(item.category);
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return counts;
  }, [items]);

  const visibleItems = useMemo(
    () => filterAndSortItems(items, filterMode, searchQuery, categoryFilter),
    [items, filterMode, searchQuery, categoryFilter]
  );

  const previewSubtotal = useMemo(() => {
    const q = Number(quantity);
    const p = Number(unitPrice);
    if (!Number.isFinite(q) || !Number.isFinite(p) || q <= 0 || p < 0) return 0;
    return calculateItemSubtotal(q, p);
  }, [quantity, unitPrice]);

  const handleSelectSuggestion = (product: CatalogProduct) => {
    setName(product.name);
    setCategory(product.category);
    setUnitPrice(String(product.referencePriceHnl));
    setUnit(product.unit);
    setSelectedCatalogProduct(product);
    setSuggestionsOpen(false);
    setHighlightedIndex(-1);
    setDuplicateConflict(null);
    setFormError(null);
    qtyInputRef.current?.focus();
  };

  const handleProductNameKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!suggestionsOpen || suggestions.length === 0) {
      if (e.key === 'Escape') {
        setSuggestionsOpen(false);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightedIndex >= 0 && suggestions[highlightedIndex]) {
      e.preventDefault();
      handleSelectSuggestion(suggestions[highlightedIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setSuggestionsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setDuplicateConflict(null);
    setSuggestionsOpen(false);

    const validation = validateItemInput({
      name,
      quantity,
      unitPrice,
      category,
      unit,
    });

    if (!validation.valid || !validation.value) {
      setFormError(validation.error ?? 'Revisa los datos del producto.');
      return;
    }

    const existingDuplicate = findDuplicateShoppingItem(items, validation.value.name);
    if (existingDuplicate) {
      setDuplicateConflict({
        existingItem: existingDuplicate,
        addQuantity: validation.value.quantity,
      });
      return;
    }

    setSubmitting(true);
    try {
      await onAddItem(validation.value);
      const updatedCatalog = saveCustomCatalogProduct({
        name: validation.value.name,
        category: normalizeProductCategory(validation.value.category),
        unitPrice: validation.value.unitPrice,
        unit: validation.value.unit,
      });
      setCatalog(updatedCatalog);
      setName('');
      setQuantity('1');
      setUnitPrice('0');
      setUnit('');
      setSelectedCatalogProduct(null);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'No se pudo agregar el producto.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleIncrementDuplicate = async () => {
    if (!duplicateConflict) return;
    const { existingItem, addQuantity } = duplicateConflict;
    setSubmitting(true);
    setFormError(null);
    try {
      await onUpdateItem(existingItem.id, {
        name: existingItem.name,
        quantity: Math.round((existingItem.quantity + addQuantity) * 100) / 100,
        unitPrice: existingItem.unitPrice,
        category: normalizeProductCategory(existingItem.category),
        unit: existingItem.unit ?? '',
        purchased: existingItem.purchased,
      });
      setDuplicateConflict(null);
      setName('');
      setQuantity('1');
      setUnitPrice('0');
      setUnit('');
      setSelectedCatalogProduct(null);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'No se pudo actualizar la cantidad.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddRecommended = async (product: CatalogProduct) => {
    const existingDuplicate = findDuplicateShoppingItem(items, product.name);
    if (existingDuplicate) {
      setDuplicateConflict({
        existingItem: existingDuplicate,
        addQuantity: 1,
      });
      return;
    }
    setAddingRecommendedId(product.id);
    setFormError(null);
    setDuplicateConflict(null);
    try {
      await onAddItem({
        name: product.name,
        quantity: 1,
        unitPrice: product.referencePriceHnl,
        category: product.category,
        unit: product.unit,
      });
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'No se pudo agregar el producto recomendado.'
      );
    } finally {
      setAddingRecommendedId(null);
    }
  };

  const startEditingItem = (item: ShoppingItem) => {
    setEditingItemId(item.id);
    setEditName(item.name);
    setEditQuantity(String(item.quantity));
    setEditPrice(String(item.unitPrice));
    setEditUnit(item.unit ?? '');
    setEditCategory(normalizeProductCategory(item.category));
    setEditError(null);
  };

  const cancelEditingItem = () => {
    setEditingItemId(null);
    setEditError(null);
  };

  const handleSaveEdit = async (item: ShoppingItem) => {
    setEditError(null);
    const validation = validateItemInput({
      name: editName,
      quantity: editQuantity,
      unitPrice: editPrice,
      category: editCategory,
      unit: editUnit,
    });
    if (!validation.valid || !validation.value) {
      setEditError(validation.error ?? 'Revisa los datos del producto.');
      return;
    }

    setSavingEdit(true);
    try {
      await onUpdateItem(item.id, {
        ...validation.value,
        purchased: item.purchased,
      });
      if (validation.value.unitPrice > 0) {
        setCatalog(
          updateCatalogProductPrice(
            validation.value.name,
            validation.value.unitPrice,
            validation.value.unit
          )
        );
      }
      setEditingItemId(null);
    } catch (error) {
      setEditError(
        error instanceof Error ? error.message : 'No se pudo guardar el producto.'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Encabezado de la lista */}
      <div className="bg-white border border-[#DCE4DA] rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#1B6B42] hover:text-[#145332] w-fit cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Volver a mis listas</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEditList(list)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#CED9CC] bg-white text-sm font-semibold text-[#142018] hover:bg-[#F6F8F5] whitespace-nowrap cursor-pointer"
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
              <span>Editar lista</span>
            </button>
            <button
              type="button"
              onClick={() => onDeleteList(list)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-red-200 bg-red-50 text-sm font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Eliminar</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#142018] tracking-tight mb-2">
              {list.name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#55665B]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#1B6B42]" aria-hidden="true" />
                <span>{formatShoppingDate(list.shoppingDate)}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-tabular">
                {summary.itemCount} {summary.itemCount === 1 ? 'producto' : 'productos'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-tabular text-[#1B6B42] font-medium">
                {summary.purchasedCount} {summary.purchasedCount === 1 ? 'comprado' : 'comprados'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-tabular">{summary.pendingCount} pendientes</span>
            </div>
            {list.notes && (
              <p className="mt-3 text-[15px] text-[#55665B] leading-relaxed max-w-2xl">
                {list.notes}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#EDF2EB]">
            <div>
              <p className="text-xs text-[#55665B]">Comprado hasta ahora</p>
              <p className="text-lg font-bold text-[#1B6B42] font-tabular">
                {formatPrice(summary.purchasedTotal)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#55665B]">Total estimado</p>
              <p
                data-testid="list-estimated-total"
                className="text-2xl sm:text-3xl font-bold text-[#142018] font-tabular"
              >
                {formatPrice(summary.estimatedTotal)}
              </p>
            </div>
          </div>
        </div>

        {/* Barra de progreso */}
        <div className="mt-6 pt-5 border-t border-[#EDF2EB]">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="font-medium text-[#142018]">Progreso de la compra</span>
            <span className="font-tabular font-semibold text-[#1B6B42]">
              {summary.purchasedCount} de {summary.itemCount} ({summary.progressPercent}%)
            </span>
          </div>
          <div
            className="w-full h-2.5 bg-[#EBF1E9] rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={summary.progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progreso de productos comprados"
          >
            <div
              className="h-full bg-[#1B6B42] rounded-full transition-all"
              style={{ width: `${summary.progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Presupuesto de compras */}
      <ShoppingBudgetSection
        budget={list.budget}
        summary={summary}
        onSaveBudget={(nextBudget) => onUpdateBudget(list.id, nextBudget)}
      />

      {/* Formulario para agregar producto */}
      <section
        aria-labelledby="add-product-heading"
        className="bg-white border border-[#DCE4DA] rounded-2xl p-6 sm:p-7"
      >
        <h2 id="add-product-heading" className="text-lg font-bold text-[#142018] mb-4">
          Agregar producto a la lista
        </h2>

        {formError && (
          <div
            role="alert"
            className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900"
          >
            {formError}
          </div>
        )}

        {duplicateConflict && (
          <div
            role="status"
            data-testid="duplicate-item-warning"
            className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <p>
              <strong>«{duplicateConflict.existingItem.name}»</strong> ya está en esta lista (cantidad
              actual: {duplicateConflict.existingItem.quantity}). Para evitar duplicados, puedes
              sumar la cantidad al producto existente.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleIncrementDuplicate}
                disabled={submitting}
                className="px-3.5 py-2 rounded-xl bg-[#1B6B42] text-white text-xs font-semibold hover:bg-[#145332] whitespace-nowrap cursor-pointer"
              >
                Sumar +{duplicateConflict.addQuantity} a «{duplicateConflict.existingItem.name}»
              </button>
              <button
                type="button"
                onClick={() => setDuplicateConflict(null)}
                className="px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold text-amber-950 hover:bg-amber-100 whitespace-nowrap cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleAddSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4 relative" ref={autocompleteWrapperRef}>
              <label htmlFor="product-name" className="block text-sm font-medium text-[#142018] mb-1.5">
                Nombre del producto
              </label>
              <input
                id="product-name"
                type="text"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={suggestionsOpen && (suggestions.length > 0 || isCustomCandidate)}
                aria-controls="product-suggestions-listbox"
                autoComplete="off"
                maxLength={MAX_ITEM_NAME_LENGTH}
                value={name}
                onFocus={() => {
                  if (name.trim().length > 0) {
                    setSuggestionsOpen(true);
                  }
                }}
                onChange={(e) => {
                  const nextValue = e.target.value;
                  setName(nextValue);
                  setSelectedCatalogProduct(null);
                  setDuplicateConflict(null);
                  setHighlightedIndex(-1);
                  setSuggestionsOpen(nextValue.trim().length > 0);
                }}
                onKeyDown={handleProductNameKeyDown}
                placeholder="Busca por nombre o categoría (ej. man, verduras, arroz)..."
                className="w-full px-3.5 py-2.5 text-[15px] bg-white border border-[#CED9CC] rounded-xl text-[#142018] placeholder:text-[#89998E] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20 scroll-mt-24"
              />

              {suggestionsOpen && (suggestions.length > 0 || isCustomCandidate) && (
                <ul
                  id="product-suggestions-listbox"
                  role="listbox"
                  data-testid="product-suggestions-dropdown"
                  aria-label="Sugerencias de productos"
                  className="absolute left-0 right-0 md:min-w-[380px] top-full mt-1.5 z-20 bg-white border border-[#CED9CC] rounded-xl shadow-lg max-h-72 overflow-y-auto py-1"
                >
                  {suggestions.map((suggestion, index) => {
                    const isHighlighted = index === highlightedIndex;
                    const alreadyAdded = Boolean(
                      findDuplicateShoppingItem(items, suggestion.name)
                    );
                    return (
                      <li
                        key={suggestion.id}
                        role="option"
                        aria-selected={isHighlighted}
                      >
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectSuggestion(suggestion);
                          }}
                          className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            isHighlighted
                              ? 'bg-[#EBF4EE] text-[#142018]'
                              : 'hover:bg-[#F6F8F5] text-[#142018]'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span className="text-base leading-none shrink-0" aria-hidden="true">
                              {suggestion.emoji}
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-medium truncate">
                                {suggestion.name}
                              </span>
                              <span className="block text-[11px] text-[#55665B] truncate">
                                {suggestion.catalogSection} · {suggestion.unit}
                                {alreadyAdded ? ' · Ya en lista' : ''}
                                {findBestPromotionForShoppingItem(
                                  { name: suggestion.name, unit: suggestion.unit },
                                  promotions
                                )
                                  ? ' · Oferta disponible'
                                  : ''}
                              </span>
                            </span>
                          </span>
                          <span className="text-right shrink-0">
                            <span className="block text-xs font-bold text-[#142018] font-tabular">
                              {formatPrice(suggestion.referencePriceHnl)}
                            </span>
                            <span
                              className={`block text-[10px] font-medium ${
                                suggestion.priceStatus === 'verified'
                                  ? 'text-[#1B6B42]'
                                  : 'text-[#6B7C71]'
                              }`}
                            >
                              {suggestion.userModifiedPrice
                                ? 'Precio editado'
                                : suggestion.isCustom
                                  ? 'Personalizado'
                                  : suggestion.priceStatus === 'verified'
                                    ? 'Canasta Básica'
                                    : 'Estimado'}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}

                  {suggestions.length === 0 && isCustomCandidate && (
                    <li className="px-3.5 py-2.5">
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSuggestionsOpen(false);
                          presentationInputRef.current?.focus();
                        }}
                        className="w-full text-left text-xs text-[#145332] bg-[#EBF4EE] hover:bg-[#DCECE1] rounded-lg px-3 py-2 cursor-pointer"
                      >
                        <strong>«{name.trim()}»</strong> no está en el catálogo. Completa
                        presentación, precio y categoría para guardarlo para futuras listas.
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="product-presentation"
                className="block text-sm font-medium text-[#142018] mb-1.5"
              >
                Presentación
              </label>
              <input
                ref={presentationInputRef}
                id="product-presentation"
                type="text"
                maxLength={MAX_UNIT_LENGTH}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Ej. libra, 1 L"
                className="w-full px-3.5 py-2.5 text-[15px] bg-white border border-[#CED9CC] rounded-xl text-[#142018] placeholder:text-[#89998E] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="product-qty" className="block text-sm font-medium text-[#142018] mb-1.5">
                Cantidad
              </label>
              <input
                ref={qtyInputRef}
                id="product-qty"
                type="number"
                min="0.01"
                max="10000"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3.5 py-2.5 text-[15px] font-tabular bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="product-price" className="block text-sm font-medium text-[#142018] mb-1.5">
                Precio unitario (L)
              </label>
              <input
                id="product-price"
                type="number"
                min="0"
                max="1000000"
                step="0.01"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="w-full px-3.5 py-2.5 text-[15px] font-tabular bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
              />
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="product-category"
                className="block text-sm font-medium text-[#142018] mb-1.5"
              >
                Categoría
              </label>
              <select
                id="product-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 text-[15px] bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <div className="space-y-1 text-xs text-[#55665B]">
              <p>
                Subtotal estimado de este producto:{' '}
                <span className="font-tabular font-semibold text-[#142018]">
                  {formatPrice(previewSubtotal)}
                </span>
              </p>
              {selectedCatalogProduct && (
                <p data-testid="selected-catalog-reference-info">
                  {selectedCatalogProduct.userModifiedPrice
                    ? 'Precio modificado por ti'
                    : selectedCatalogProduct.priceStatus === 'verified'
                      ? 'Precio observado (Canasta Básica de Honduras)'
                      : 'Precio estimado de referencia'}{' '}
                  · Presentación: <strong>{selectedCatalogProduct.unit}</strong> · Ref.:{' '}
                  {formatExchangeRateDate(selectedCatalogProduct.priceReferenceDate)} (puedes
                  editarlo).
                </p>
              )}
              {!selectedCatalogProduct && isCustomCandidate && (
                <p className="text-[#145332]">
                  Producto nuevo: se guardará en tu catálogo local con su categoría, presentación y
                  precio para futuras listas.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {!showRecommendations && !loading && (
                <button
                  type="button"
                  onClick={() => setShowRecommendations(true)}
                  className="px-4 py-2.5 rounded-xl border border-[#C6DFCD] bg-[#EBF4EE] text-[#145332] text-sm font-semibold hover:bg-[#DCECE1] whitespace-nowrap cursor-pointer"
                >
                  Ver productos recomendados
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="py-2.5 px-6 rounded-xl bg-[#1B6B42] text-white text-sm font-semibold hover:bg-[#145332] disabled:opacity-60 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{submitting ? 'Agregando...' : 'Agregar'}</span>
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Productos recomendados variados de todas las categorías */}
      {!loading && showRecommendations && (
        <RecommendedProductsSection
          listId={list.id}
          catalog={catalog}
          items={items}
          addingId={addingRecommendedId}
          canDismiss={items.length > 0}
          onAddRecommended={handleAddRecommended}
          onDismiss={() => setShowRecommendations(false)}
        />
      )}

      {/* Lista de productos con filtros y acciones */}
      <section
        aria-labelledby="products-list-heading"
        className="bg-white border border-[#DCE4DA] rounded-2xl overflow-hidden"
      >
        <div className="p-5 sm:p-6 border-b border-[#EDF2EB] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="products-list-heading" className="text-lg font-bold text-[#142018]">
              Productos de la lista
            </h2>

            <div
              role="tablist"
              aria-label="Filtrar productos por estado"
              className="inline-flex items-center gap-1 p-1 bg-[#F1F5EF] rounded-xl"
            >
              <button
                type="button"
                role="tab"
                aria-selected={filterMode === 'all'}
                onClick={() => setFilterMode('all')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                  filterMode === 'all'
                    ? 'bg-white text-[#142018] shadow-xs'
                    : 'text-[#55665B] hover:text-[#142018]'
                }`}
              >
                Todos ({summary.itemCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filterMode === 'pending'}
                onClick={() => setFilterMode('pending')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                  filterMode === 'pending'
                    ? 'bg-white text-[#142018] shadow-xs'
                    : 'text-[#55665B] hover:text-[#142018]'
                }`}
              >
                Pendientes ({summary.pendingCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filterMode === 'purchased'}
                onClick={() => setFilterMode('purchased')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                  filterMode === 'purchased'
                    ? 'bg-white text-[#142018] shadow-xs'
                    : 'text-[#55665B] hover:text-[#142018]'
                }`}
              >
                Comprados ({summary.purchasedCount})
              </button>
            </div>
          </div>

          {items.length > 0 && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
              <div className="relative w-full sm:w-64">
                <Filter
                  className="w-4 h-4 text-[#6B7C71] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="filter-category-select" className="sr-only">
                  Filtrar por categoría
                </label>
                <select
                  id="filter-category-select"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as CategoryFilterValue)}
                  className="w-full pl-9 pr-4 py-2 text-sm bg-[#F8FAF7] border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
                >
                  <option value="all">Todas las categorías ({items.length})</option>
                  {PRODUCT_CATEGORIES.map((cat) => {
                    const count = categoryCounts.get(cat) ?? 0;
                    return (
                      <option key={cat} value={cat}>
                        {cat} ({count})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="relative w-full sm:w-56">
                <Search
                  className="w-4 h-4 text-[#6B7C71] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="search-items-input" className="sr-only">
                  Buscar producto en esta lista
                </label>
                <input
                  id="search-items-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar producto..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-[#F8FAF7] border border-[#CED9CC] rounded-xl text-[#142018] placeholder:text-[#89998E] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
                />
              </div>
            </div>
          )}
        </div>

        {loading ? (
          <div className="p-6 space-y-3" aria-busy="true">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-14 bg-[#F1F5EF] rounded-xl animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#EBF4EE] text-[#1B6B42] flex items-center justify-center mx-auto mb-3">
              <ShoppingCart className="w-6 h-6" aria-hidden="true" />
            </div>
            <h3 className="text-base font-bold text-[#142018] mb-1">
              Esta lista aún no tiene productos
            </h3>
            <p className="text-sm text-[#55665B] max-w-md mx-auto">
              Usa el formulario de arriba para escribir el primer producto, su cantidad y el precio
              estimado.
            </p>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-[#55665B] mb-3">
              No hay productos para mostrar con el filtro actual.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilterMode('all');
                setCategoryFilter('all');
                setSearchQuery('');
              }}
              className="px-4 py-2 text-sm font-semibold text-[#1B6B42] bg-[#EBF4EE] hover:bg-[#DCECE1] rounded-xl cursor-pointer"
            >
              Ver todos los productos
            </button>
          </div>
        ) : (
          <ul data-testid="shopping-items-list" className="divide-y divide-[#EDF2EB]">
            {visibleItems.map((item) => {
              const subtotal = calculateItemSubtotal(item.quantity, item.unitPrice);
              const isEditing = editingItemId === item.id;

              if (isEditing) {
                return (
                  <li key={item.id} className="p-4 sm:p-5 bg-[#F8FAF7]">
                    {editError && (
                      <p role="alert" className="text-xs text-red-700 mb-3 font-medium">
                        {editError}
                      </p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                      <div className="sm:col-span-3">
                        <label
                          htmlFor={`edit-name-${item.id}`}
                          className="block text-xs font-medium text-[#55665B] mb-1"
                        >
                          Producto
                        </label>
                        <input
                          id={`edit-name-${item.id}`}
                          type="text"
                          maxLength={MAX_ITEM_NAME_LENGTH}
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#CED9CC] rounded-lg text-[#142018]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label
                          htmlFor={`edit-unit-${item.id}`}
                          className="block text-xs font-medium text-[#55665B] mb-1"
                        >
                          Presentación
                        </label>
                        <input
                          id={`edit-unit-${item.id}`}
                          type="text"
                          maxLength={MAX_UNIT_LENGTH}
                          value={editUnit}
                          onChange={(e) => setEditUnit(e.target.value)}
                          placeholder="Ej. libra"
                          className="w-full px-3 py-2 text-sm bg-white border border-[#CED9CC] rounded-lg text-[#142018]"
                        />
                      </div>
                      <div className="sm:col-span-1">
                        <label
                          htmlFor={`edit-qty-${item.id}`}
                          className="block text-xs font-medium text-[#55665B] mb-1"
                        >
                          Cant.
                        </label>
                        <input
                          id={`edit-qty-${item.id}`}
                          type="number"
                          min="0.01"
                          max="10000"
                          step="any"
                          value={editQuantity}
                          onChange={(e) => setEditQuantity(e.target.value)}
                          className="w-full px-2.5 py-2 text-sm font-tabular bg-white border border-[#CED9CC] rounded-lg text-[#142018]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label
                          htmlFor={`edit-price-${item.id}`}
                          className="block text-xs font-medium text-[#55665B] mb-1"
                        >
                          Precio (L)
                        </label>
                        <input
                          id={`edit-price-${item.id}`}
                          type="number"
                          min="0"
                          max="1000000"
                          step="0.01"
                          value={editPrice}
                          onChange={(e) => setEditPrice(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-tabular bg-white border border-[#CED9CC] rounded-lg text-[#142018]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label
                          htmlFor={`edit-cat-${item.id}`}
                          className="block text-xs font-medium text-[#55665B] mb-1"
                        >
                          Categoría
                        </label>
                        <select
                          id={`edit-cat-${item.id}`}
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                          className="w-full px-2.5 py-2 text-sm bg-white border border-[#CED9CC] rounded-lg text-[#142018]"
                        >
                          {PRODUCT_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2 flex items-center gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(item)}
                          disabled={savingEdit}
                          aria-label={`Guardar cambios de "${item.name}"`}
                          className="px-3 py-2 rounded-lg bg-[#1B6B42] text-white text-xs font-semibold hover:bg-[#145332] cursor-pointer"
                        >
                          Guardar
                        </button>
                        <button
                          type="button"
                          onClick={cancelEditingItem}
                          disabled={savingEdit}
                          aria-label="Cancelar edición"
                          className="p-2 rounded-lg border border-[#CED9CC] bg-white text-[#55665B] hover:text-[#142018] cursor-pointer"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              }

              const matchedOffer = findBestPromotionForShoppingItem(item, promotions);
              const matchedStore = matchedOffer
                ? getSupermarketMeta(matchedOffer.supermarketId)
                : null;

              return (
                <li
                  key={item.id}
                  data-purchased={item.purchased ? 'true' : 'false'}
                  className={`px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    item.purchased ? 'bg-[#F5F8F4]' : 'bg-white hover:bg-[#FAFBF9]'
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={item.purchased}
                      aria-label={
                        item.purchased
                          ? `Desmarcar "${item.name}" como comprado`
                          : `Marcar "${item.name}" como comprado`
                      }
                      onClick={() => onTogglePurchased(item)}
                      className={`w-7 h-7 min-w-7 min-h-7 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B42] ${
                        item.purchased
                          ? 'bg-[#1B6B42] border-[#1B6B42] text-white'
                          : 'bg-white border-[#9FB1A2] hover:border-[#1B6B42]'
                      }`}
                    >
                      {item.purchased && <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />}
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={`text-[15px] font-semibold leading-snug ${
                            item.purchased ? 'line-through text-[#6B7C71]' : 'text-[#142018]'
                          }`}
                        >
                          {item.name}
                        </p>
                        <CategoryBadge category={item.category} muted={item.purchased} />
                        {matchedOffer && matchedStore && (
                          <button
                            type="button"
                            onClick={() => onOpenDiscounts?.()}
                            data-testid={`item-offer-badge-${item.id}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#EBF4EE] border border-[#C6DFCD] text-[11px] font-semibold text-[#145332] hover:bg-[#DCECE1] cursor-pointer"
                          >
                            <span>
                              Oferta disponible · {matchedStore.shortName} (
                              {formatPrice(matchedOffer.offerPriceHnl)})
                            </span>
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#55665B] mt-1">
                        <span className="font-tabular">
                          Cantidad: {item.quantity}
                        </span>
                        {item.unit && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.unit}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-tabular">
                          Precio unit.: {formatPrice(item.unitPrice)}
                        </span>
                        {item.purchased && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#1B6B42]">Comprado</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 pl-10 sm:pl-0 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="text-[11px] text-[#6B7C71]">Subtotal</p>
                      <p
                        className={`text-base font-bold font-tabular ${
                          item.purchased ? 'text-[#6B7C71]' : 'text-[#142018]'
                        }`}
                      >
                        {formatPrice(subtotal)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditingItem(item)}
                        aria-label={`Editar producto "${item.name}"`}
                        className="p-2.5 rounded-lg text-[#55665B] hover:text-[#142018] hover:bg-[#EDF2EB] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteItem(item)}
                        aria-label={`Eliminar producto "${item.name}"`}
                        className="p-2.5 rounded-lg text-[#55665B] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Desglose visual de gastos por categoría */}
      {!loading && <CategorySpendingSection items={items} />}
    </div>
  );
}
