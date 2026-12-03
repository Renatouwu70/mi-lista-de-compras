import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { ShoppingList } from '../types/shopping';
import {
  getTodayIsoDate,
  MAX_LIST_NAME_LENGTH,
  MAX_LIST_NOTES_LENGTH,
  validateListInput,
} from '../utils/validation';

interface ListFormModalProps {
  isOpen: boolean;
  editingList: ShoppingList | null;
  onClose: () => void;
  onSubmit: (data: { name: string; shoppingDate: string; notes: string }) => Promise<void>;
}

export function ListFormModal({
  isOpen,
  editingList,
  onClose,
  onSubmit,
}: ListFormModalProps) {
  const [name, setName] = useState('');
  const [shoppingDate, setShoppingDate] = useState(getTodayIsoDate());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingList) {
      setName(editingList.name);
      setShoppingDate(editingList.shoppingDate);
      setNotes(editingList.notes ?? '');
    } else {
      setName('');
      setShoppingDate(getTodayIsoDate());
      setNotes('');
    }
    setError(null);
    setSaving(false);
  }, [isOpen, editingList]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const validation = validateListInput({ name, shoppingDate, notes });
    if (!validation.valid || !validation.value) {
      setError(validation.error ?? 'Revisa los campos de la lista.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit(validation.value);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar la lista. Inténtalo de nuevo.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#142018]/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="list-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-[#DCE4DA] rounded-2xl p-6 sm:p-8 shadow-lg">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h2 id="list-modal-title" className="text-xl font-bold text-[#142018]">
              {editingList ? 'Editar lista de compras' : 'Crear nueva lista de compras'}
            </h2>
            <p className="text-sm text-[#55665B] mt-1">
              {editingList
                ? 'Actualiza el nombre, la fecha o las notas de esta lista.'
                : 'Dale un nombre fácil de recordar y elige la fecha de tu compra.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Cerrar ventana"
            className="p-2 rounded-xl text-[#55665B] hover:text-[#142018] hover:bg-[#F1F5EF] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="list-name-input" className="block text-sm font-medium text-[#142018] mb-1.5">
              Nombre de la lista
            </label>
            <input
              id="list-name-input"
              type="text"
              autoFocus
              maxLength={MAX_LIST_NAME_LENGTH}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Mercado semanal con la abuela"
              className="w-full px-4 py-3 text-[15px] bg-white border border-[#CED9CC] rounded-xl text-[#142018] placeholder:text-[#89998E] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
            />
          </div>

          <div>
            <label htmlFor="list-date-input" className="block text-sm font-medium text-[#142018] mb-1.5">
              Fecha de la compra
            </label>
            <input
              id="list-date-input"
              type="date"
              value={shoppingDate}
              onChange={(e) => setShoppingDate(e.target.value)}
              className="w-full px-4 py-3 text-[15px] bg-white border border-[#CED9CC] rounded-xl text-[#142018] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20"
            />
          </div>

          <div>
            <label htmlFor="list-notes-input" className="block text-sm font-medium text-[#142018] mb-1.5">
              Notas opcionales
            </label>
            <textarea
              id="list-notes-input"
              rows={3}
              maxLength={MAX_LIST_NOTES_LENGTH}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Llevar bolsas reutilizables y revisar ofertas de fruta."
              className="w-full px-4 py-3 text-[15px] bg-white border border-[#CED9CC] rounded-xl text-[#142018] placeholder:text-[#89998E] focus:outline-none focus:border-[#1B6B42] focus:ring-2 focus:ring-[#1B6B42]/20 resize-none"
            />
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-5 py-3 rounded-xl border border-[#CED9CC] bg-white text-[#142018] text-sm font-semibold hover:bg-[#F6F8F5] whitespace-nowrap cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 rounded-xl bg-[#1B6B42] text-white text-sm font-semibold hover:bg-[#145332] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {saving ? 'Guardando...' : editingList ? 'Guardar cambios' : 'Crear lista'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
