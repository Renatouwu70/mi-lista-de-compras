// Constantes sincronizadas literalmente con firebase-blueprint.json y firestore.rules
export const MAX_USER_NAME_LENGTH = 80;
export const MAX_USER_EMAIL_LENGTH = 160;
export const MAX_LIST_NAME_LENGTH = 100;
export const MAX_LIST_NOTES_LENGTH = 300;
export const MAX_ITEM_NAME_LENGTH = 100;
export const MAX_CATEGORY_LENGTH = 50;
export const MAX_UNIT_LENGTH = 60;
export const MAX_ITEMS_PER_LIST = 500;
export const MAX_QUANTITY = 10000;
export const MAX_UNIT_PRICE = 1000000;
export const MAX_ESTIMATED_TOTAL = 10000000;
export const MAX_BUDGET = MAX_ESTIMATED_TOTAL;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface ValidationResult<T> {
  valid: boolean;
  value?: T;
  error?: string;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function validateListInput(input: {
  name: string;
  shoppingDate: string;
  notes?: string;
}): ValidationResult<{ name: string; shoppingDate: string; notes: string }> {
  const name = input.name.trim().slice(0, MAX_LIST_NAME_LENGTH);
  const shoppingDate = input.shoppingDate.trim();
  const notes = (input.notes ?? '').trim().slice(0, MAX_LIST_NOTES_LENGTH);

  if (name.length === 0) {
    return { valid: false, error: 'Escribe un nombre para la lista de compras.' };
  }
  if (!DATE_PATTERN.test(shoppingDate)) {
    return { valid: false, error: 'Selecciona una fecha válida para la compra.' };
  }

  return {
    valid: true,
    value: { name, shoppingDate, notes },
  };
}

export function validateItemInput(input: {
  name: string;
  quantity: number | string;
  unitPrice: number | string;
  category?: string;
  unit?: string;
}): ValidationResult<{
  name: string;
  quantity: number;
  unitPrice: number;
  category: string;
  unit: string;
}> {
  const name = input.name.trim().slice(0, MAX_ITEM_NAME_LENGTH);
  const quantity = typeof input.quantity === 'number' ? input.quantity : Number(input.quantity);
  const unitPrice = typeof input.unitPrice === 'number' ? input.unitPrice : Number(input.unitPrice);
  const category = (input.category ?? '').trim().slice(0, MAX_CATEGORY_LENGTH);
  const unit = (input.unit ?? '').trim().slice(0, MAX_UNIT_LENGTH);

  if (name.length === 0) {
    return { valid: false, error: 'Escribe el nombre del producto.' };
  }
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > MAX_QUANTITY) {
    return {
      valid: false,
      error: `La cantidad debe ser mayor a 0 y menor o igual a ${MAX_QUANTITY}.`,
    };
  }
  if (!Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > MAX_UNIT_PRICE) {
    return {
      valid: false,
      error: `El precio debe estar entre 0 y ${MAX_UNIT_PRICE}.`,
    };
  }

  return {
    valid: true,
    value: {
      name,
      quantity: Math.round(quantity * 100) / 100,
      unitPrice: Math.round(unitPrice * 100) / 100,
      category,
      unit,
    },
  };
}

export function validateBudgetInput(rawValue: number | string): ValidationResult<number> {
  const trimmed = typeof rawValue === 'string' ? rawValue.trim() : String(rawValue);
  if (trimmed === '') {
    return {
      valid: false,
      error: 'Ingresa un monto válido para tu presupuesto en Lempiras (L).',
    };
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > MAX_BUDGET) {
    return {
      valid: false,
      error: `El presupuesto debe ser mayor a L 0.00 y menor o igual a L ${MAX_BUDGET.toLocaleString('en-US')}.`,
    };
  }

  return {
    valid: true,
    value: Math.round(parsed * 100) / 100,
  };
}
