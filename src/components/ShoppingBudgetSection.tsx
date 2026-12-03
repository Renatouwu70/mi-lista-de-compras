import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Pencil,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import type { ListSummary } from '../types/shopping';
import { calculateBudgetSummary } from '../utils/shoppingMath';
import { validateBudgetInput } from '../utils/validation';
import { useCurrency } from '../context/CurrencyContext';

interface ShoppingBudgetSectionProps {
  budget?: number;
  summary: ListSummary;
  onSaveBudget: (nextBudget: number) => Promise<void>;
}

export function ShoppingBudgetSection({
  budget,
  summary,
  onSaveBudget,
}: ShoppingBudgetSectionProps) {
  const { currency, formatPrice } = useCurrency();
  const budgetSummary = useMemo(
    () => calculateBudgetSummary(budget, summary),
    [budget, summary]
  );

  const [isEditing, setIsEditing] = useState(!budgetSummary.hasBudget);
  const [budgetInput, setBudgetInput] = useState(() =>
    budgetSummary.hasBudget ? String(budgetSummary.budget) : ''
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setBudgetInput(budgetSummary.hasBudget ? String(budgetSummary.budget) : '');
    }
    if (!budgetSummary.hasBudget && !saving) {
      setIsEditing(true);
    }
  }, [budgetSummary.hasBudget, budgetSummary.budget, isEditing, saving]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validation = validateBudgetInput(budgetInput);
    if (!validation.valid || validation.value === undefined) {
      setFormError(validation.error ?? 'Ingresa un presupuesto válido.');
      return;
    }

    setSaving(true);
    try {
      await onSaveBudget(validation.value);
      setIsEditing(false);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'No se pudo guardar el presupuesto.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleClearBudget = async () => {
    setFormError(null);
    setSaving(true);
    try {
      await onSaveBudget(0);
      setBudgetInput('');
      setIsEditing(true);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'No se pudo quitar el presupuesto.'
      );
    } finally {
      setSaving(false);
    }
  };

  const progressBarColor =
    budgetSummary.status === 'exceeded'
      ? 'bg-red-600'
      : budgetSummary.status === 'warning'
        ? 'bg-amber-500'
        : 'bg-[#1B6B42]';

  const percentBadgeClass =
    budgetSummary.status === 'exceeded'
      ? 'bg-red-50 text-red-700 border-red-200'
      : budgetSummary.status === 'warning'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-[#EBF4EE] text-[#145332] border-[#C6DFCD]';

  return (
    <section
      aria-labelledby="shopping-budget-heading"
      data-testid="shopping-budget-section"
      className="bg-white border border-[#DCE4DA] rounded-2xl p-6 sm:p-7 space-y-5"
    >
      {/* Encabezado y controles del presupuesto */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EBF4EE] text-[#1B6B42] flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="shopping-budget-heading" className="text-lg font-bold text-[#142018]">
              Presupuesto de compras
            </h2>
            <p className="text-sm text-[#55665B]">
              Controla tu dinero disponible frente al costo real de los productos de esta lista.
            </p>
          </div>
        </div>

        {budgetSummary.hasBudget && !isEditing && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setBudgetInput(String(budgetSummary.budget));
                setFormError(null);
                setIsEditing(true);
              }}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CED9CC] bg-white text-xs sm:text-sm font-semibold text-[#142018] hover:bg-[#F6F8F5] whitespace-nowrap cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Editar presupuesto</span>
            </button>
            <button
              type="button"
              onClick={handleClearBudget}
              disabled={saving}
              aria-label="Quitar presupuesto establecido"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE4DA] bg-[#F8FAF7] text-xs sm:text-sm font-medium text-[#55665B] hover:text-[#142018] hover:bg-[#EDF2EB] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Quitar</span>
            </button>
          </div>
        )}
      </div>

      {/* Formulario para establecer o modificar el presupuesto */}
      {isEditing && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-[#F8FAF7] border border-[#E2E8E1] rounded-xl p-4 space-y-3"
        >
          {formError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-red-900"
            >
              {formError}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1">
              <label
                htmlFor="shopping-budget-input"
                className="block text-sm font-medium text-[#142018] mb-1.5"
              >
                Presupuesto disponible (L)
              </label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#55665B]"
                >
                  L
                </span>
                <input
                  id="shopping-budget-input"
                  type="number"
                  min="0.01"
                  max="10000000"
                  step="0.01"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  placeholder="Ej. 1500.00"
                  className="w-full pl-8 pr-4 py-2.5 text-[15px] font-tabular bg-white border border-[#CED9CC] rounded-xl text-[#142018] placeholder:text-[#89998E] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-[#1B6B42] text-white text-sm font-semibold hover:bg-[#145332] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {saving ? 'Guardando...' : 'Guardar presupuesto'}
              </button>
              {budgetSummary.hasBudget && (
                <button
                  type="button"
                  onClick={() => {
                    setBudgetInput(String(budgetSummary.budget));
                    setFormError(null);
                    setIsEditing(false);
                  }}
                  disabled={saving}
                  className="px-4 py-2.5 rounded-xl border border-[#CED9CC] bg-white text-sm font-semibold text-[#55665B] hover:text-[#142018] whitespace-nowrap cursor-pointer"
                >
                  Cancelar
                </button>
              )}
            </div>
          </div>

          {currency === 'USD' && (
            <p className="text-xs text-[#55665B]">
              El presupuesto se guarda en Lempiras hondureños (L) y los cálculos se muestran
              convertidos automáticamente a dólares estadounidenses (USD).
            </p>
          )}
        </form>
      )}

      {/* Contenido cuando hay presupuesto establecido */}
      {budgetSummary.hasBudget ? (
        <div className="space-y-4">
          {/* Tres valores principales: Presupuesto, Total de compras y Dinero restante */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#F8FAF7] border border-[#E2E8E1] rounded-xl p-4">
              <p className="text-xs font-medium text-[#55665B] mb-1">
                Presupuesto establecido
              </p>
              <p
                data-testid="budget-established-amount"
                className="text-xl sm:text-2xl font-bold text-[#142018] font-tabular"
              >
                {formatPrice(budgetSummary.budget)}
              </p>
            </div>

            <div className="bg-[#F8FAF7] border border-[#E2E8E1] rounded-xl p-4">
              <p className="text-xs font-medium text-[#55665B] mb-1">
                Total de las compras
              </p>
              <p
                data-testid="budget-spent-total"
                className="text-xl sm:text-2xl font-bold text-[#142018] font-tabular"
              >
                {formatPrice(budgetSummary.estimatedTotal)}
              </p>
            </div>

            <div
              className={`border rounded-xl p-4 ${
                budgetSummary.status === 'exceeded'
                  ? 'bg-red-50/70 border-red-200'
                  : budgetSummary.status === 'warning'
                    ? 'bg-amber-50/70 border-amber-200'
                    : 'bg-[#EBF4EE]/60 border-[#C6DFCD]'
              }`}
            >
              <p className="text-xs font-medium text-[#55665B] mb-1">Dinero restante</p>
              <p
                data-testid="budget-remaining-amount"
                className={`text-xl sm:text-2xl font-bold font-tabular ${
                  budgetSummary.status === 'exceeded'
                    ? 'text-red-700'
                    : budgetSummary.status === 'warning'
                      ? 'text-amber-800'
                      : 'text-[#1B6B42]'
                }`}
              >
                {formatPrice(budgetSummary.remaining)}
              </p>
              {budgetSummary.exceededBy > 0 && (
                <p className="text-xs font-semibold text-red-700 mt-0.5 font-tabular">
                  Excedido por {formatPrice(budgetSummary.exceededBy)}
                </p>
              )}
            </div>
          </div>

          {/* Barra de progreso visual del presupuesto */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-medium text-[#142018]">Uso del presupuesto</span>
              <span
                data-testid="budget-usage-percent"
                className={`inline-flex items-center px-2.5 py-0.5 rounded-lg border text-xs font-semibold font-tabular ${percentBadgeClass}`}
              >
                {budgetSummary.usagePercent}% utilizado
              </span>
            </div>
            <div
              className="w-full h-3 bg-[#EBF1E9] rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={Math.min(100, budgetSummary.usagePercent)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Porcentaje del presupuesto utilizado"
              data-testid="budget-progress-bar"
              data-status={budgetSummary.status}
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
                style={{ width: `${budgetSummary.progressBarPercent}%` }}
              />
            </div>
          </div>

          {/* Alertas según el estado del presupuesto */}
          {budgetSummary.status === 'exceeded' ? (
            <div
              role="alert"
              data-testid="budget-alert-exceeded"
              className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-start gap-3 text-sm text-red-900"
            >
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                <strong>Presupuesto superado:</strong> el total de tu lista supera el presupuesto
                establecido por{' '}
                <span className="font-bold font-tabular">
                  {formatPrice(budgetSummary.exceededBy)}
                </span>
                . Puedes ajustar cantidades o actualizar tu presupuesto.
              </p>
            </div>
          ) : budgetSummary.status === 'warning' ? (
            <div
              role="status"
              data-testid="budget-alert-warning"
              className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-start gap-3 text-sm text-amber-950"
            >
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                {budgetSummary.remaining === 0 ? (
                  <>
                    <strong>Límite alcanzado:</strong> estás utilizando exactamente el 100% de tu
                    presupuesto disponible.
                  </>
                ) : (
                  <>
                    <strong>Cerca del límite:</strong> ya utilizaste el{' '}
                    <span className="font-bold font-tabular">{budgetSummary.usagePercent}%</span>{' '}
                    de tu presupuesto. Solo te quedan{' '}
                    <span className="font-bold font-tabular">
                      {formatPrice(budgetSummary.remaining)}
                    </span>{' '}
                    disponibles.
                  </>
                )}
              </p>
            </div>
          ) : (
            <div className="bg-[#F4F8F3] border border-[#DCE4DA] rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-xs sm:text-sm text-[#145332]">
              <CheckCircle2 className="w-4 h-4 text-[#1B6B42] shrink-0" aria-hidden="true" />
              <p>
                Tus compras están dentro del presupuesto. Aún tienes{' '}
                <span className="font-semibold font-tabular">
                  {formatPrice(budgetSummary.remaining)}
                </span>{' '}
                disponibles.
              </p>
            </div>
          )}

          {/* Diferencia entre productos comprados y productos pendientes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-[#EDF2EB]">
            <div className="flex items-center justify-between gap-3 bg-[#F4F8F3] border border-[#DCE4DA] rounded-xl px-4 py-3">
              <div>
                <p className="text-xs font-medium text-[#55665B]">
                  Productos ya comprados ({summary.purchasedCount})
                </p>
                <p className="text-xs text-[#6B7C71]">
                  Representa el{' '}
                  <span className="font-semibold font-tabular text-[#1B6B42]">
                    {budgetSummary.purchasedPercentOfBudget}%
                  </span>{' '}
                  de tu presupuesto
                </p>
              </div>
              <p
                data-testid="budget-purchased-total"
                className="text-base font-bold text-[#1B6B42] font-tabular shrink-0"
              >
                {formatPrice(budgetSummary.purchasedTotal)}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 bg-[#FAFBF9] border border-[#E2E8E1] rounded-xl px-4 py-3">
              <div>
                <p className="text-xs font-medium text-[#55665B]">
                  Productos pendientes ({summary.pendingCount})
                </p>
                <p className="text-xs text-[#6B7C71]">Estimado aún por comprar</p>
              </div>
              <p
                data-testid="budget-pending-total"
                className="text-base font-bold text-[#142018] font-tabular shrink-0"
              >
                {formatPrice(budgetSummary.pendingTotal)}
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Resumen compacto cuando aún no se ha definido presupuesto */
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="bg-[#F8FAF7] border border-[#E2E8E1] rounded-xl px-4 py-3">
            <p className="text-xs text-[#55665B]">Total actual de la lista</p>
            <p className="text-base font-bold text-[#142018] font-tabular">
              {formatPrice(budgetSummary.estimatedTotal)}
            </p>
          </div>
          <div className="bg-[#F4F8F3] border border-[#DCE4DA] rounded-xl px-4 py-3">
            <p className="text-xs text-[#55665B]">Productos comprados ({summary.purchasedCount})</p>
            <p className="text-base font-bold text-[#1B6B42] font-tabular">
              {formatPrice(budgetSummary.purchasedTotal)}
            </p>
          </div>
          <div className="bg-[#FAFBF9] border border-[#E2E8E1] rounded-xl px-4 py-3">
            <p className="text-xs text-[#55665B]">Productos pendientes ({summary.pendingCount})</p>
            <p className="text-base font-bold text-[#142018] font-tabular">
              {formatPrice(budgetSummary.pendingTotal)}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
