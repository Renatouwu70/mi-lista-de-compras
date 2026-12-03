import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BadgePercent,
  Calendar,
  Pencil,
  Plus,
  Search,
  ShoppingBasket,
  Tag,
  Trash2,
} from 'lucide-react';
import type { ShoppingList } from '../types/shopping';
import {
  calculateDashboardSummary,
  formatShoppingDate,
} from '../utils/shoppingMath';
import { useCurrency } from '../context/CurrencyContext';

interface DashboardViewProps {
  userName: string;
  isLocalDemo: boolean;
  lists: ShoppingList[];
  loading: boolean;
  onCreateList: () => void;
  onOpenOffers: () => void;
  onOpenDiscounts: () => void;
  onOpenList: (listId: string) => void;
  onEditList: (list: ShoppingList) => void;
  onDeleteList: (list: ShoppingList) => void;
}

export function DashboardView({
  userName,
  isLocalDemo,
  lists,
  loading,
  onCreateList,
  onOpenOffers,
  onOpenDiscounts,
  onOpenList,
  onEditList,
  onDeleteList,
}: DashboardViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const { formatPrice } = useCurrency();

  const summary = useMemo(() => calculateDashboardSummary(lists), [lists]);

  const filteredLists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return lists;
    return lists.filter(
      (list) =>
        list.name.toLowerCase().includes(q) ||
        (list.notes ?? '').toLowerCase().includes(q) ||
        list.shoppingDate.includes(q)
    );
  }, [lists, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Mensaje de bienvenida y acción principal */}
      <section className="bg-white border border-[#DCE4DA] rounded-2xl p-5 sm:p-6 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
        <div className="max-w-xl">
          <p className="text-xs font-semibold text-[#1B6B42] mb-1">
            {isLocalDemo ? 'Modo de prueba local' : 'Tus compras organizadas en la nube'}
          </p>
          <h1 className="text-2xl sm:text-[28px] font-bold text-[#142018] tracking-tight mb-1.5">
            ¡Hola, {userName}! Organiza tu próxima ida al supermercado
          </h1>
          <p className="text-[15px] text-[#55665B] leading-relaxed">
            Prepara tus listas con calma, anota las cantidades y precios estimados, y marca cada
            producto conforme lo colocas en el carrito.
          </p>
        </div>

        <div className="shrink-0 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            data-testid="dashboard-open-discounts-btn"
            onClick={onOpenDiscounts}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#F4F8F3] border border-[#C6DFCD] text-[#145332] text-sm font-semibold hover:bg-[#E4F0E7] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B42]"
          >
            <BadgePercent className="w-4 h-4 shrink-0 text-[#1B6B42]" aria-hidden="true" />
            <span>Ofertas y descuentos</span>
          </button>

          <button
            type="button"
            onClick={onOpenOffers}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#EBF4EE] border border-[#B8D5C1] text-[#145332] text-sm font-semibold hover:bg-[#DCECE1] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B42]"
          >
            <Tag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Analizar ofertas</span>
          </button>

          <button
            type="button"
            onClick={onCreateList}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#1B6B42] text-white text-sm font-semibold hover:bg-[#145332] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B42]"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Crear nueva lista</span>
          </button>
        </div>
      </section>

      {/* Resumen general de las listas creadas */}
      <section aria-label="Resumen de tus listas">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#DCE4DA] rounded-2xl p-5">
            <p className="text-xs font-medium text-[#55665B] mb-1.5">Listas guardadas</p>
            <p className="text-2xl sm:text-3xl font-bold text-[#142018] font-tabular">
              {summary.totalLists}
            </p>
          </div>

          <div className="bg-white border border-[#DCE4DA] rounded-2xl p-5">
            <p className="text-xs font-medium text-[#55665B] mb-1.5">Productos pendientes</p>
            <p className="text-2xl sm:text-3xl font-bold text-[#142018] font-tabular">
              {summary.totalPending}
            </p>
          </div>

          <div className="bg-white border border-[#DCE4DA] rounded-2xl p-5">
            <p className="text-xs font-medium text-[#55665B] mb-1.5">Productos comprados</p>
            <p className="text-2xl sm:text-3xl font-bold text-[#1B6B42] font-tabular">
              {summary.totalPurchased}
            </p>
          </div>

          <div className="bg-white border border-[#DCE4DA] rounded-2xl p-5">
            <p className="text-xs font-medium text-[#55665B] mb-1.5">Total estimado</p>
            <p className="text-2xl sm:text-3xl font-bold text-[#142018] font-tabular">
              {formatPrice(summary.combinedEstimatedTotal)}
            </p>
          </div>
        </div>
      </section>

      {/* Sección de listas guardadas */}
      <section aria-labelledby="saved-lists-heading" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 id="saved-lists-heading" className="text-xl font-bold text-[#142018]">
              Listas guardadas
            </h2>
            <p className="text-sm text-[#55665B]">
              Selecciona una lista para agregar productos, editar precios o marcar compras.
            </p>
          </div>

          {lists.length > 0 && (
            <div className="relative w-full sm:w-72">
              <Search
                className="w-4 h-4 text-[#6B7C71] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="search-lists-input" className="sr-only">
                Buscar listas guardadas
              </label>
              <input
                id="search-lists-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar lista por nombre..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#CED9CC] rounded-xl text-[#142018] placeholder:text-[#89998E] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
              />
            </div>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="bg-white border border-[#DCE4DA] rounded-2xl p-6 space-y-4 animate-pulse"
              >
                <div className="h-5 w-2/3 bg-[#E9EFE7] rounded" />
                <div className="h-4 w-1/2 bg-[#F1F5EF] rounded" />
                <div className="h-2 w-full bg-[#F1F5EF] rounded-full" />
                <div className="h-10 w-full bg-[#F1F5EF] rounded-xl" />
              </div>
            ))}
          </div>
        ) : lists.length === 0 ? (
          <div className="bg-white border border-[#DCE4DA] rounded-2xl p-10 text-center max-w-2xl mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-[#EBF4EE] text-[#1B6B42] flex items-center justify-center mx-auto mb-4">
              <ShoppingBasket className="w-7 h-7" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-bold text-[#142018] mb-2">
              Todavía no tienes listas de compras
            </h3>
            <p className="text-[15px] text-[#55665B] leading-relaxed mb-6">
              Crea tu primera lista para anotar lo que necesitas en casa, calcular el presupuesto y
              llevar el control en el supermercado.
            </p>
            <button
              type="button"
              onClick={onCreateList}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#1B6B42] text-white text-sm font-semibold hover:bg-[#145332] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Crear mi primera lista</span>
            </button>
          </div>
        ) : filteredLists.length === 0 ? (
          <div className="bg-white border border-[#DCE4DA] rounded-2xl p-8 text-center">
            <p className="text-[15px] text-[#55665B] mb-3">
              No encontramos listas que coincidan con "{searchQuery}".
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="px-4 py-2 text-sm font-semibold text-[#1B6B42] bg-[#EBF4EE] hover:bg-[#DCECE1] rounded-xl cursor-pointer"
            >
              Limpiar búsqueda
            </button>
          </div>
        ) : (
          <div
            data-testid="saved-lists-grid"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            {filteredLists.map((list) => {
              const progress =
                list.itemCount === 0
                  ? 0
                  : Math.round((list.purchasedCount / list.itemCount) * 100);
              const isCompleted = list.itemCount > 0 && list.purchasedCount === list.itemCount;

              return (
                <article
                  key={list.id}
                  className="bg-white border border-[#DCE4DA] rounded-2xl p-6 flex flex-col justify-between gap-5 hover:border-[#B8CCB9] transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-lg font-bold text-[#142018] leading-snug">
                        {list.name}
                      </h3>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditList(list)}
                          aria-label={`Editar lista "${list.name}"`}
                          className="p-2 rounded-lg text-[#55665B] hover:text-[#142018] hover:bg-[#F1F5EF] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteList(list)}
                          aria-label={`Eliminar lista "${list.name}"`}
                          className="p-2 rounded-lg text-[#55665B] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#55665B]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#1B6B42]" aria-hidden="true" />
                        <span>{formatShoppingDate(list.shoppingDate)}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-tabular">
                        {list.purchasedCount} de {list.itemCount} comprados
                      </span>
                      {isCompleted && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#1B6B42]">Completada</span>
                        </>
                      )}
                    </div>

                    {list.notes && (
                      <p className="text-sm text-[#55665B] line-clamp-2 leading-relaxed">
                        {list.notes}
                      </p>
                    )}

                    <div className="pt-1">
                      <div className="flex items-center justify-between text-xs text-[#55665B] mb-1.5">
                        <span>Progreso de compra</span>
                        <span className="font-tabular font-semibold text-[#142018]">
                          {progress}%
                        </span>
                      </div>
                      <div
                        className="w-full h-2 bg-[#EBF1E9] rounded-full overflow-hidden"
                        role="progressbar"
                        aria-valuenow={progress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`Progreso de ${list.name}`}
                      >
                        <div
                          className="h-full bg-[#1B6B42] rounded-full transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#EDF2EB] space-y-3">
                    {typeof list.budget === 'number' && list.budget > 0 && (
                      <div className="flex items-center justify-between gap-2 text-xs bg-[#F8FAF7] border border-[#E2E8E1] rounded-xl px-3 py-2">
                        <span className="text-[#55665B]">
                          Presupuesto:{' '}
                          <strong className="text-[#142018] font-tabular">
                            {formatPrice(list.budget)}
                          </strong>
                        </span>
                        <span
                          className={`font-semibold font-tabular ${
                            list.estimatedTotal > list.budget
                              ? 'text-red-700'
                              : list.estimatedTotal / list.budget >= 0.8
                                ? 'text-amber-800'
                                : 'text-[#1B6B42]'
                          }`}
                        >
                          {list.estimatedTotal > list.budget
                            ? `Excedido (${formatPrice(list.estimatedTotal - list.budget)})`
                            : `Restante: ${formatPrice(list.budget - list.estimatedTotal)}`}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs text-[#55665B]">Total estimado</p>
                        <p className="text-lg font-bold text-[#142018] font-tabular">
                          {formatPrice(list.estimatedTotal)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenList(list.id)}
                        aria-label={`Abrir lista "${list.name}"`}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EBF4EE] text-[#145332] text-sm font-semibold hover:bg-[#DCECE1] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B42]"
                      >
                        <span>Abrir lista</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
