import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
}

export function ConfirmModal({
  isOpen,
  title,
  description,
  confirmLabel,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setProcessing(false);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !processing) onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, processing, onCancel]);

  if (!isOpen) return null;

  const handleConfirmClick = async () => {
    setProcessing(true);
    try {
      await onConfirm();
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#142018]/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#DCE4DA] rounded-2xl p-6 sm:p-7 shadow-lg">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={processing}
            aria-label="Cerrar confirmación"
            className="p-2 rounded-xl text-[#55665B] hover:text-[#142018] hover:bg-[#F1F5EF] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <h2 id="confirm-modal-title" className="text-lg font-bold text-[#142018] mb-2">
          {title}
        </h2>
        <p className="text-[15px] text-[#55665B] leading-relaxed mb-6">{description}</p>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={processing}
            className="px-5 py-2.5 rounded-xl border border-[#CED9CC] bg-white text-[#142018] text-sm font-semibold hover:bg-[#F6F8F5] whitespace-nowrap cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirmClick}
            disabled={processing}
            className="px-5 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            {processing ? 'Eliminando...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
