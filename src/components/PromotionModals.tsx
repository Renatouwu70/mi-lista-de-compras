import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Plus, ShoppingCart, Tag, X } from 'lucide-react';
import {
  HONDURAS_SUPERMARKETS,
  type HondurasSupermarketId,
  type PromotionRecord,
  type PromotionVerificationStatus,
} from '../types/offers';
import { PRODUCT_CATEGORIES, type ShoppingList } from '../types/shopping';
import { loadHondurasCatalog } from '../data/hondurasCatalog';
import { searchCatalogProducts } from '../utils/catalogSearch';
import { calculateDiscountPercent } from '../utils/offerComparison';
import { computePromotionSavingsAmount, getSupermarketMeta } from '../utils/promotionsEngine';
import { formatExchangeRateDate, normalizeProductCategory } from '../utils/shoppingMath';
import {
  DATE_PATTERN,
  getTodayIsoDate,
  MAX_ITEM_NAME_LENGTH,
  MAX_UNIT_LENGTH,
  validateItemInput,
} from '../utils/validation';
import { useCurrency } from '../context/CurrencyContext';
import { SupermarketBadge } from './SupermarketBadge';

interface PromotionFormModalProps {
  isOpen: boolean;
  editingPromotion: PromotionRecord | null;
  onClose: () => void;
  onSave: (record: PromotionRecord) => void;
}

export function PromotionFormModal({
  isOpen,
  editingPromotion,
  onClose,
  onSave,
}: PromotionFormModalProps) {
  const catalog = useMemo(() => loadHondurasCatalog(), []);
  const today = getTodayIsoDate();

  const [productName, setProductName] = useState('');
  const [brand, setBrand] = useState('');
  const [presentation, setPresentation] = useState('');
  const [category, setCategory] = useState<string>('Abarrotes');
  const [supermarketId, setSupermarketId] = useState<HondurasSupermarketId>('la-colonia');
  const [regularPrice, setRegularPrice] = useState('');
  const [offerPrice, setOfferPrice] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [conditions, setConditions] = useState('');
  const [promotionUrl, setPromotionUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [verificationStatus, setVerificationStatus] =
    useState<PromotionVerificationStatus>('vigente');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingPromotion) {
      setProductName(editingPromotion.productName);
      setBrand(editingPromotion.brand);
      setPresentation(editingPromotion.presentation);
      setCategory(normalizeProductCategory(editingPromotion.category));
      setSupermarketId(editingPromotion.supermarketId);
      setRegularPrice(String(editingPromotion.regularPriceHnl));
      setOfferPrice(String(editingPromotion.offerPriceHnl));
      setStartDate(editingPromotion.startDate);
      setEndDate(editingPromotion.endDate);
      setConditions(editingPromotion.conditions);
      setPromotionUrl(editingPromotion.promotionUrl);
      setImageUrl(editingPromotion.imageUrl ?? '');
      setSourceLabel(editingPromotion.sourceLabel);
      setVerificationStatus(editingPromotion.verificationStatus);
    } else {
      setProductName('');
      setBrand('');
      setPresentation('');
      setCategory('Abarrotes');
      setSupermarketId('la-colonia');
      setRegularPrice('');
      setOfferPrice('');
      setStartDate(today);
      setEndDate(today);
      setConditions('Válido en tienda física y en línea hasta agotar existencias.');
      setPromotionUrl(getSupermarketMeta('la-colonia').officialUrl);
      setImageUrl('');
      setSourceLabel('Registro manual del usuario');
      setVerificationStatus('vigente');
    }
    setShowSuggestions(false);
    setFormError(null);
  }, [isOpen, editingPromotion, today]);

  const catalogSuggestions = useMemo(
    () => (productName.trim().length >= 2 ? searchCatalogProducts(catalog, productName, 6) : []),
    [catalog, productName]
  );

  if (!isOpen) return null;

  const computedDiscount = (() => {
    const reg = Number(regularPrice);
    const off = Number(offerPrice);
    if (!Number.isFinite(reg) || !Number.isFinite(off)) return null;
    return calculateDiscountPercent(off, reg);
  })();

  const handleStoreChange = (nextStoreId: HondurasSupermarketId) => {
    const prevOfficial = getSupermarketMeta(supermarketId).officialUrl;
    setSupermarketId(nextStoreId);
    if (!promotionUrl.trim() || promotionUrl.trim() === prevOfficial) {
      setPromotionUrl(getSupermarketMeta(nextStoreId).officialUrl);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = productName.trim().slice(0, MAX_ITEM_NAME_LENGTH);
    const cleanPres = presentation.trim().slice(0, MAX_UNIT_LENGTH) || 'unidad';
    const reg = Number(regularPrice);
    const off = Number(offerPrice);

    if (!cleanName) {
      setFormError('Escribe el nombre del producto en promoción.');
      return;
    }
    if (!Number.isFinite(reg) || reg <= 0) {
      setFormError('Ingresa un precio anterior válido en Lempiras (L).');
      return;
    }
    if (!Number.isFinite(off) || off <= 0 || off >= reg) {
      setFormError('El precio de oferta debe ser mayor a 0 y menor que el precio anterior.');
      return;
    }
    if (!DATE_PATTERN.test(startDate) || !DATE_PATTERN.test(endDate)) {
      setFormError('Selecciona fechas válidas de inicio y finalización.');
      return;
    }
    if (endDate < startDate) {
      setFormError('La fecha de finalización no puede ser anterior a la fecha de inicio.');
      return;
    }

    const store = getSupermarketMeta(supermarketId);
    const cleanUrl = promotionUrl.trim();
    const validPromoUrl =
      cleanUrl.startsWith('https://') || cleanUrl.startsWith('http://')
        ? cleanUrl
        : store.officialUrl;

    const cleanImg = imageUrl.trim();
    const validImageUrl =
      cleanImg && (cleanImg.startsWith('https://') || cleanImg.startsWith('http://'))
        ? cleanImg
        : null;

    const discountPercent = calculateDiscountPercent(off, reg) ?? 0;

    onSave({
      id: editingPromotion?.id ?? `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productName: cleanName,
      brand: brand.trim() || 'Estándar',
      presentation: cleanPres,
      category: normalizeProductCategory(category),
      supermarketId,
      regularPriceHnl: Math.round(reg * 100) / 100,
      offerPriceHnl: Math.round(off * 100) / 100,
      discountPercent,
      startDate,
      endDate,
      conditions:
        conditions.trim() || 'Promoción sujeta a disponibilidad en supermercado.',
      imageUrl: validImageUrl,
      promotionUrl: validPromoUrl,
      sourceLabel: sourceLabel.trim() || `Registro manual · ${store.shortName}`,
      lastUpdatedDate: today,
      verificationStatus,
      isDemoExample: false,
      isLiveFetched: editingPromotion?.isLiveFetched ?? false,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#142018]/45 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="promo-form-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-[#DCE4DA] rounded-2xl p-6 sm:p-7 shadow-xl my-auto max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="promo-form-modal-title" className="text-xl font-bold text-[#142018]">
              {editingPromotion ? 'Editar promoción guardada' : 'Registrar nueva promoción'}
            </h2>
            <p className="text-sm text-[#55665B] mt-1">
              Guarda promociones reales consultadas en folletos, tiendas en línea o publicaciones
              oficiales para compararlas y usarlas en tus listas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar formulario de promoción"
            className="p-2 rounded-xl text-[#55665B] hover:text-[#142018] hover:bg-[#F1F5EF] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {formError && (
          <div
            role="alert"
            className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-6 relative">
              <label
                htmlFor="promo-product-name"
                className="block text-xs font-semibold text-[#142018] mb-1"
              >
                Nombre del producto
              </label>
              <input
                id="promo-product-name"
                type="text"
                maxLength={MAX_ITEM_NAME_LENGTH}
                value={productName}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                onChange={(e) => {
                  setProductName(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="Ej. Leche entera Sula"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
              />
              {showSuggestions && catalogSuggestions.length > 0 && (
                <ul className="absolute left-0 right-0 top-full mt-1 z-20 bg-white border border-[#CED9CC] rounded-xl shadow-lg max-h-48 overflow-y-auto py-1">
                  {catalogSuggestions.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setProductName(item.name);
                          setPresentation(item.unit);
                          setCategory(item.category);
                          if (!regularPrice) {
                            setRegularPrice(String(item.referencePriceHnl));
                          }
                          setShowSuggestions(false);
                        }}
                        className="w-full px-3 py-2 text-left text-xs hover:bg-[#F6F8F5] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="font-medium text-[#142018] truncate">{item.name}</span>
                        <span className="text-[#55665B] shrink-0">
                          L {item.referencePriceHnl.toFixed(2)} · {item.unit}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="promo-brand" className="block text-xs font-semibold text-[#142018] mb-1">
                Marca
              </label>
              <input
                id="promo-brand"
                type="text"
                maxLength={50}
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Ej. Sula, Progreso"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="promo-presentation"
                className="block text-xs font-semibold text-[#142018] mb-1"
              >
                Presentación
              </label>
              <input
                id="promo-presentation"
                type="text"
                maxLength={MAX_UNIT_LENGTH}
                value={presentation}
                onChange={(e) => setPresentation(e.target.value)}
                placeholder="Ej. 5 libras, 1 L"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
              />
            </div>

            <div className="sm:col-span-6">
              <label
                htmlFor="promo-supermarket"
                className="block text-xs font-semibold text-[#142018] mb-1"
              >
                Supermercado
              </label>
              <select
                id="promo-supermarket"
                value={supermarketId}
                onChange={(e) => handleStoreChange(e.target.value as HondurasSupermarketId)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
              >
                {HONDURAS_SUPERMARKETS.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-6">
              <label
                htmlFor="promo-category"
                className="block text-xs font-semibold text-[#142018] mb-1"
              >
                Categoría
              </label>
              <select
                id="promo-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="promo-regular-price"
                className="block text-xs font-semibold text-[#142018] mb-1"
              >
                Precio anterior (L)
              </label>
              <input
                id="promo-regular-price"
                type="number"
                min="0.01"
                step="0.01"
                value={regularPrice}
                onChange={(e) => setRegularPrice(e.target.value)}
                placeholder="Ej. 75.00"
                className="w-full px-3.5 py-2.5 text-sm font-tabular bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="promo-offer-price"
                className="block text-xs font-semibold text-[#142018] mb-1"
              >
                Precio de oferta (L)
              </label>
              <input
                id="promo-offer-price"
                type="number"
                min="0.01"
                step="0.01"
                value={offerPrice}
                onChange={(e) => setOfferPrice(e.target.value)}
                placeholder="Ej. 65.00"
                className="w-full px-3.5 py-2.5 text-sm font-tabular bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
              />
            </div>

            <div className="sm:col-span-4 flex items-end">
              <div className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F5] border border-[#DCE4DA] text-xs text-[#55665B]">
                Descuento calculado:{' '}
                <strong className="text-[#1B6B42] font-tabular">
                  {computedDiscount ? `-${computedDiscount}%` : '—'}
                </strong>
              </div>
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="promo-start-date"
                className="block text-xs font-semibold text-[#142018] mb-1"
              >
                Fecha de inicio
              </label>
              <input
                id="promo-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="promo-end-date"
                className="block text-xs font-semibold text-[#142018] mb-1"
              >
                Fecha de finalización
              </label>
              <input
                id="promo-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="promo-status"
                className="block text-xs font-semibold text-[#142018] mb-1"
              >
                Estado de verificación
              </label>
              <select
                id="promo-status"
                value={verificationStatus}
                onChange={(e) =>
                  setVerificationStatus(e.target.value as PromotionVerificationStatus)
                }
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
              >
                <option value="vigente">Oferta vigente</option>
                <option value="proxima-a-vencer">Próxima a vencer</option>
                <option value="pendiente-verificar">Pendiente de verificar</option>
                <option value="vencida">Oferta vencida</option>
              </select>
            </div>

            <div className="sm:col-span-12">
              <label
                htmlFor="promo-conditions"
                className="block text-xs font-semibold text-[#142018] mb-1"
              >
                Condiciones de la oferta
              </label>
              <input
                id="promo-conditions"
                type="text"
                maxLength={180}
                value={conditions}
                onChange={(e) => setConditions(e.target.value)}
                placeholder="Ej. Válido en tienda física y en línea, máximo 4 por cliente."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
              />
            </div>

            <div className="sm:col-span-6">
              <label
                htmlFor="promo-source-label"
                className="block text-xs font-semibold text-[#142018] mb-1"
              >
                Fuente de información
              </label>
              <input
                id="promo-source-label"
                type="text"
                maxLength={100}
                value={sourceLabel}
                onChange={(e) => setSourceLabel(e.target.value)}
                placeholder="Ej. Catálogo digital Paiz"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
              />
            </div>

            <div className="sm:col-span-6">
              <label htmlFor="promo-url" className="block text-xs font-semibold text-[#142018] mb-1">
                Enlace a la promoción original
              </label>
              <input
                id="promo-url"
                type="url"
                value={promotionUrl}
                onChange={(e) => setPromotionUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-[#CED9CC] bg-white text-sm font-semibold text-[#142018] hover:bg-[#F6F8F5] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-[#1B6B42] text-white text-sm font-semibold hover:bg-[#145332] cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{editingPromotion ? 'Guardar cambios' : 'Guardar promoción'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AddPromotionToListModalProps {
  promotion: PromotionRecord | null;
  lists: readonly ShoppingList[];
  defaultListId: string | null;
  onClose: () => void;
  onConfirmAdd: (
    listId: string,
    payload: {
      name: string;
      quantity: number;
      unitPrice: number;
      category: string;
      unit: string;
    }
  ) => Promise<void>;
  onOpenList: (listId: string) => void;
}

export function AddPromotionToListModal({
  promotion,
  lists,
  defaultListId,
  onClose,
  onConfirmAdd,
  onOpenList,
}: AddPromotionToListModalProps) {
  const { formatPrice } = useCurrency();

  const [targetListId, setTargetListId] = useState('');
  const [name, setName] = useState('');
  const [presentation, setPresentation] = useState('');
  const [category, setCategory] = useState<string>('Abarrotes');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [addedToListId, setAddedToListId] = useState<string | null>(null);

  const promoId = promotion?.id ?? null;

  useEffect(() => {
    if (!promotion) return;
    const preferred =
      (defaultListId && lists.some((l) => l.id === defaultListId) ? defaultListId : lists[0]?.id) ??
      '';
    setTargetListId(preferred);
    setName(promotion.productName);
    setPresentation(promotion.presentation);
    setCategory(normalizeProductCategory(promotion.category));
    setQuantity('1');
    setUnitPrice(String(promotion.offerPriceHnl));
    setError(null);
    setAddedToListId(null);
    // Solo reinicia los campos al abrir el modal para una promoción distinta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promoId]);

  if (!promotion) return null;

  const savingsPerUnit = computePromotionSavingsAmount(promotion);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!targetListId) {
      setError('Selecciona una lista de compras para agregar este producto.');
      return;
    }

    const validation = validateItemInput({
      name,
      quantity,
      unitPrice,
      category,
      unit: presentation,
    });

    if (!validation.valid || !validation.value) {
      setError(validation.error ?? 'Revisa los datos del producto.');
      return;
    }

    setSubmitting(true);
    try {
      await onConfirmAdd(targetListId, validation.value);
      setAddedToListId(targetListId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo agregar el producto a la lista.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#142018]/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-promo-to-list-title"
    >
      <div className="w-full max-w-lg bg-white border border-[#DCE4DA] rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <SupermarketBadge supermarketId={promotion.supermarketId} />
            <h2 id="add-promo-to-list-title" className="text-lg font-bold text-[#142018]">
              Agregar producto en oferta a mi lista
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-2 rounded-xl text-[#55665B] hover:text-[#142018] hover:bg-[#F1F5EF] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="bg-[#F6F8F5] border border-[#DCE4DA] rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-semibold text-[#142018]">
              Precio promocional: <span className="font-tabular">{formatPrice(promotion.offerPriceHnl)}</span>
            </p>
            <p className="text-[#55665B] mt-0.5 font-tabular">
              Precio anterior: {formatPrice(promotion.regularPriceHnl)} · Ahorro:{' '}
              {formatPrice(savingsPerUnit)} (-{promotion.discountPercent}%)
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-[#1B6B42] font-semibold shrink-0">
            <Tag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Oferta</span>
          </span>
        </div>

        {lists.length === 0 ? (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950">
            Todavía no tienes listas creadas. Crea una lista primero desde «Mis listas» para poder
            agregar productos en promoción.
          </div>
        ) : addedToListId ? (
          <div className="space-y-4">
            <div
              role="status"
              data-testid="promo-added-confirmation"
              className="p-4 rounded-xl bg-[#EBF4EE] border border-[#C6DFCD] text-sm text-[#145332] space-y-1"
            >
              <p className="font-bold">Producto agregado con precio promocional</p>
              <p>
                <strong>{name}</strong> ({quantity} × L {Number(unitPrice).toFixed(2)}) se guardó en
                tu lista y actualizó su total y presupuesto.
              </p>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-[#CED9CC] bg-white text-sm font-semibold text-[#142018] hover:bg-[#F6F8F5] cursor-pointer"
              >
                Seguir viendo ofertas
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenList(addedToListId);
                  onClose();
                }}
                className="px-5 py-2.5 rounded-xl bg-[#1B6B42] text-white text-sm font-semibold hover:bg-[#145332] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                <span>Ver en mi lista</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="add-promo-list-select"
                className="block text-xs font-semibold text-[#142018] mb-1"
              >
                Lista de destino
              </label>
              <select
                id="add-promo-list-select"
                value={targetListId}
                onChange={(e) => setTargetListId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
              >
                {lists.map((list) => (
                  <option key={list.id} value={list.id}>
                    {list.name} ({formatExchangeRateDate(list.shoppingDate)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="add-promo-name"
                  className="block text-xs font-semibold text-[#142018] mb-1"
                >
                  Nombre
                </label>
                <input
                  id="add-promo-name"
                  type="text"
                  maxLength={MAX_ITEM_NAME_LENGTH}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
                />
              </div>

              <div>
                <label
                  htmlFor="add-promo-category"
                  className="block text-xs font-semibold text-[#142018] mb-1"
                >
                  Categoría
                </label>
                <select
                  id="add-promo-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
                >
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="add-promo-qty"
                  className="block text-xs font-semibold text-[#142018] mb-1"
                >
                  Cantidad
                </label>
                <input
                  id="add-promo-qty"
                  type="number"
                  min="0.01"
                  step="any"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-tabular bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
                />
              </div>

              <div>
                <label
                  htmlFor="add-promo-price"
                  className="block text-xs font-semibold text-[#142018] mb-1"
                >
                  Precio promocional (L) — editable
                </label>
                <input
                  id="add-promo-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-tabular bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42]"
                />
              </div>
            </div>

            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2.5 rounded-xl border border-[#CED9CC] bg-white text-sm font-semibold text-[#142018] hover:bg-[#F6F8F5] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-[#1B6B42] text-white text-sm font-semibold hover:bg-[#145332] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'Agregando...' : 'Confirmar y agregar'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
