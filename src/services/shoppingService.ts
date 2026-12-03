import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../firebase';
import type { ShoppingItem, ShoppingList } from '../types/shopping';
import { calculateListSummary } from '../utils/shoppingMath';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrors';
import {
  getTodayIsoDate,
  MAX_BUDGET,
  MAX_CATEGORY_LENGTH,
  MAX_ESTIMATED_TOTAL,
  MAX_ITEM_NAME_LENGTH,
  MAX_ITEMS_PER_LIST,
  MAX_LIST_NAME_LENGTH,
  MAX_LIST_NOTES_LENGTH,
  MAX_UNIT_LENGTH,
  MAX_USER_EMAIL_LENGTH,
  MAX_USER_NAME_LENGTH,
} from '../utils/validation';

function timestampToMs(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as Timestamp).toMillis === 'function') {
    return (ts as Timestamp).toMillis();
  }
  if (typeof ts === 'number') return ts;
  return Date.now();
}

export async function ensureUserProfile(user: User, fallbackDisplayName?: string): Promise<void> {
  if (!db) return;
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const displayName = (user.displayName || fallbackDisplayName || user.email?.split('@')[0] || 'Usuario')
    .trim()
    .slice(0, MAX_USER_NAME_LENGTH);
  const email = (user.email || 'usuario@correo.com').trim().slice(0, MAX_USER_EMAIL_LENGTH);

  try {
    const existing = await getDoc(userRef);
    if (!existing.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = existing.data();
      if (data.displayName !== displayName || data.email !== email) {
        await updateDoc(userRef, {
          displayName,
          email,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeToLists(
  ownerId: string,
  onLists: (lists: ShoppingList[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  if (!db) {
    return () => {};
  }
  const path = 'shoppingLists';
  const q = query(collection(db, path), where('ownerId', '==', ownerId));

  return onSnapshot(
    q,
    (snapshot) => {
      const parsed: ShoppingList[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(data.ownerId ?? ownerId),
          name: String(data.name ?? ''),
          shoppingDate: String(data.shoppingDate ?? getTodayIsoDate()),
          notes: typeof data.notes === 'string' ? data.notes : '',
          itemCount: Number(data.itemCount ?? 0),
          purchasedCount: Number(data.purchasedCount ?? 0),
          estimatedTotal: Number(data.estimatedTotal ?? 0),
          budget:
            typeof data.budget === 'number' && Number.isFinite(data.budget) && data.budget >= 0
              ? Number(data.budget)
              : 0,
          createdAtMs: timestampToMs(data.createdAt),
          updatedAtMs: timestampToMs(data.updatedAt),
        };
      });
      parsed.sort((a, b) => b.shoppingDate.localeCompare(a.shoppingDate) || b.updatedAtMs - a.updatedAtMs);
      onLists(parsed);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToListItems(
  listId: string,
  ownerId: string,
  onItems: (items: ShoppingItem[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  if (!db) {
    return () => {};
  }
  const path = `shoppingLists/${listId}/items`;
  const q = query(collection(db, 'shoppingLists', listId, 'items'), where('ownerId', '==', ownerId));

  return onSnapshot(
    q,
    (snapshot) => {
      const parsed: ShoppingItem[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          listId: String(data.listId ?? listId),
          ownerId: String(data.ownerId ?? ownerId),
          name: String(data.name ?? ''),
          quantity: Number(data.quantity ?? 1),
          unitPrice: Number(data.unitPrice ?? 0),
          purchased: Boolean(data.purchased),
          category: typeof data.category === 'string' ? data.category : '',
          unit: typeof data.unit === 'string' ? data.unit : '',
          createdAtMs: timestampToMs(data.createdAt),
          updatedAtMs: timestampToMs(data.updatedAt),
        };
      });
      parsed.sort((a, b) => a.createdAtMs - b.createdAtMs);
      onItems(parsed);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function fetchListItemsOnce(
  listId: string,
  ownerId: string
): Promise<ShoppingItem[]> {
  if (!db) {
    throw new Error('Firestore no está configurado.');
  }
  const path = `shoppingLists/${listId}/items`;
  try {
    const q = query(collection(db, 'shoppingLists', listId, 'items'), where('ownerId', '==', ownerId));
    const snapshot = await getDocs(q);
    const parsed: ShoppingItem[] = snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        listId: String(data.listId ?? listId),
        ownerId: String(data.ownerId ?? ownerId),
        name: String(data.name ?? ''),
        quantity: Number(data.quantity ?? 1),
        unitPrice: Number(data.unitPrice ?? 0),
        purchased: Boolean(data.purchased),
        category: typeof data.category === 'string' ? data.category : '',
        unit: typeof data.unit === 'string' ? data.unit : '',
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    });
    parsed.sort((a, b) => a.createdAtMs - b.createdAtMs);
    return parsed;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createShoppingList(
  ownerId: string,
  input: { name: string; shoppingDate: string; notes?: string }
): Promise<string> {
  if (!db) throw new Error('Firestore no está configurado.');
  const listRef = doc(collection(db, 'shoppingLists'));
  const path = `shoppingLists/${listRef.id}`;
  const cleanName = input.name.trim().slice(0, MAX_LIST_NAME_LENGTH);
  const cleanNotes = (input.notes ?? '').trim().slice(0, MAX_LIST_NOTES_LENGTH);

  try {
    await setDoc(listRef, {
      id: listRef.id,
      ownerId,
      name: cleanName,
      shoppingDate: input.shoppingDate,
      notes: cleanNotes,
      itemCount: 0,
      purchasedCount: 0,
      estimatedTotal: 0,
      budget: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return listRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateShoppingListMeta(
  listId: string,
  input: { name: string; shoppingDate: string; notes?: string }
): Promise<void> {
  if (!db) throw new Error('Firestore no está configurado.');
  const path = `shoppingLists/${listId}`;
  const listRef = doc(db, 'shoppingLists', listId);
  const cleanName = input.name.trim().slice(0, MAX_LIST_NAME_LENGTH);
  const cleanNotes = (input.notes ?? '').trim().slice(0, MAX_LIST_NOTES_LENGTH);

  try {
    await updateDoc(listRef, {
      name: cleanName,
      shoppingDate: input.shoppingDate,
      notes: cleanNotes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateShoppingListBudget(listId: string, budget: number): Promise<void> {
  if (!db) throw new Error('Firestore no está configurado.');
  const path = `shoppingLists/${listId}`;
  const listRef = doc(db, 'shoppingLists', listId);
  const cleanBudget =
    Number.isFinite(budget) && budget >= 0
      ? Math.min(Math.round(budget * 100) / 100, MAX_BUDGET)
      : 0;

  try {
    await updateDoc(listRef, {
      budget: cleanBudget,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteShoppingList(listId: string, ownerId: string): Promise<void> {
  if (!db) throw new Error('Firestore no está configurado.');
  const path = `shoppingLists/${listId}`;

  try {
    const itemsQuery = query(
      collection(db, 'shoppingLists', listId, 'items'),
      where('ownerId', '==', ownerId)
    );
    const itemsSnapshot = await getDocs(itemsQuery);
    const batch = writeBatch(db);
    itemsSnapshot.docs.forEach((itemDoc) => {
      batch.delete(itemDoc.ref);
    });
    batch.delete(doc(db, 'shoppingLists', listId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addShoppingItem(
  listId: string,
  ownerId: string,
  currentItems: readonly ShoppingItem[],
  input: { name: string; quantity: number; unitPrice: number; category?: string; unit?: string }
): Promise<string> {
  if (!db) throw new Error('Firestore no está configurado.');
  if (currentItems.length >= MAX_ITEMS_PER_LIST) {
    throw new Error(`Una lista puede tener hasta ${MAX_ITEMS_PER_LIST} productos.`);
  }

  const itemRef = doc(collection(db, 'shoppingLists', listId, 'items'));
  const path = `shoppingLists/${listId}/items/${itemRef.id}`;
  const cleanName = input.name.trim().slice(0, MAX_ITEM_NAME_LENGTH);
  const cleanCategory = (input.category ?? '').trim().slice(0, MAX_CATEGORY_LENGTH);
  const cleanUnit = (input.unit ?? '').trim().slice(0, MAX_UNIT_LENGTH);

  const nextItem: ShoppingItem = {
    id: itemRef.id,
    listId,
    ownerId,
    name: cleanName,
    quantity: input.quantity,
    unitPrice: input.unitPrice,
    purchased: false,
    category: cleanCategory,
    unit: cleanUnit,
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };

  const summary = calculateListSummary([...currentItems, nextItem]);
  const safeTotal = Math.min(summary.estimatedTotal, MAX_ESTIMATED_TOTAL);

  try {
    const batch = writeBatch(db);
    batch.set(itemRef, {
      id: itemRef.id,
      listId,
      ownerId,
      name: cleanName,
      quantity: input.quantity,
      unitPrice: input.unitPrice,
      purchased: false,
      category: cleanCategory,
      unit: cleanUnit,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'shoppingLists', listId), {
      itemCount: summary.itemCount,
      purchasedCount: summary.purchasedCount,
      estimatedTotal: safeTotal,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return itemRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateShoppingItem(
  listId: string,
  itemId: string,
  currentItems: readonly ShoppingItem[],
  input: {
    name: string;
    quantity: number;
    unitPrice: number;
    category?: string;
    unit?: string;
    purchased: boolean;
  }
): Promise<void> {
  if (!db) throw new Error('Firestore no está configurado.');
  const path = `shoppingLists/${listId}/items/${itemId}`;
  const cleanName = input.name.trim().slice(0, MAX_ITEM_NAME_LENGTH);
  const cleanCategory = (input.category ?? '').trim().slice(0, MAX_CATEGORY_LENGTH);
  const cleanUnit = (input.unit ?? '').trim().slice(0, MAX_UNIT_LENGTH);

  const nextItems = currentItems.map((item) =>
    item.id === itemId
      ? {
          ...item,
          name: cleanName,
          quantity: input.quantity,
          unitPrice: input.unitPrice,
          category: cleanCategory,
          unit: cleanUnit,
          purchased: input.purchased,
        }
      : item
  );
  const summary = calculateListSummary(nextItems);
  const safeTotal = Math.min(summary.estimatedTotal, MAX_ESTIMATED_TOTAL);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'shoppingLists', listId, 'items', itemId), {
      name: cleanName,
      quantity: input.quantity,
      unitPrice: input.unitPrice,
      category: cleanCategory,
      unit: cleanUnit,
      purchased: input.purchased,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'shoppingLists', listId), {
      itemCount: summary.itemCount,
      purchasedCount: summary.purchasedCount,
      estimatedTotal: safeTotal,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleShoppingItemPurchased(
  listId: string,
  itemId: string,
  purchased: boolean,
  currentItems: readonly ShoppingItem[]
): Promise<void> {
  if (!db) throw new Error('Firestore no está configurado.');
  const path = `shoppingLists/${listId}/items/${itemId}`;

  const nextItems = currentItems.map((item) =>
    item.id === itemId ? { ...item, purchased } : item
  );
  const summary = calculateListSummary(nextItems);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'shoppingLists', listId, 'items', itemId), {
      purchased,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'shoppingLists', listId), {
      itemCount: summary.itemCount,
      purchasedCount: summary.purchasedCount,
      estimatedTotal: Math.min(summary.estimatedTotal, MAX_ESTIMATED_TOTAL),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteShoppingItem(
  listId: string,
  itemId: string,
  currentItems: readonly ShoppingItem[]
): Promise<void> {
  if (!db) throw new Error('Firestore no está configurado.');
  const path = `shoppingLists/${listId}/items/${itemId}`;

  const nextItems = currentItems.filter((item) => item.id !== itemId);
  const summary = calculateListSummary(nextItems);

  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'shoppingLists', listId, 'items', itemId));
    batch.update(doc(db, 'shoppingLists', listId), {
      itemCount: summary.itemCount,
      purchasedCount: summary.purchasedCount,
      estimatedTotal: Math.min(summary.estimatedTotal, MAX_ESTIMATED_TOTAL),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Almacenamiento local determinístico exclusivo para el modo de prueba sin cuenta
const LOCAL_STORAGE_KEY = 'mi_lista_de_compras_local_v1';

export interface LocalDemoStore {
  lists: ShoppingList[];
  itemsByList: Record<string, ShoppingItem[]>;
}

export function createSeedLocalStore(): LocalDemoStore {
  const today = getTodayIsoDate();
  const list1Id = 'lista-abuela-semanal';
  const list2Id = 'lista-despensa-hogar';
  const now = Date.now();

  const itemsList1: ShoppingItem[] = [
    {
      id: 'item-manzanas',
      listId: list1Id,
      ownerId: 'local-demo',
      name: 'Manzanas verdes',
      quantity: 2,
      unitPrice: 2.4,
      purchased: true,
      category: 'Frutas y verduras',
      createdAtMs: now - 4000,
      updatedAtMs: now - 4000,
    },
    {
      id: 'item-leche',
      listId: list1Id,
      ownerId: 'local-demo',
      name: 'Leche descremada',
      quantity: 3,
      unitPrice: 1.65,
      purchased: false,
      category: 'Lácteos',
      createdAtMs: now - 3000,
      updatedAtMs: now - 3000,
    },
    {
      id: 'item-pan',
      listId: list1Id,
      ownerId: 'local-demo',
      name: 'Pan integral artesanal',
      quantity: 1,
      unitPrice: 3.25,
      purchased: false,
      category: 'Panadería',
      createdAtMs: now - 2000,
      updatedAtMs: now - 2000,
    },
    {
      id: 'item-pollo',
      listId: list1Id,
      ownerId: 'local-demo',
      name: 'Pechuga de pollo',
      quantity: 2,
      unitPrice: 4.5,
      purchased: false,
      category: 'Carnes y pescados',
      createdAtMs: now - 1000,
      updatedAtMs: now - 1000,
    },
  ];

  const itemsList2: ShoppingItem[] = [
    {
      id: 'item-arroz',
      listId: list2Id,
      ownerId: 'local-demo',
      name: 'Arroz blanco 1 kg',
      quantity: 2,
      unitPrice: 1.9,
      purchased: true,
      category: 'Abarrotes',
      createdAtMs: now - 2000,
      updatedAtMs: now - 2000,
    },
    {
      id: 'item-jabon',
      listId: list2Id,
      ownerId: 'local-demo',
      name: 'Detergente líquido',
      quantity: 1,
      unitPrice: 6.5,
      purchased: false,
      category: 'Limpieza del hogar',
      createdAtMs: now - 1000,
      updatedAtMs: now - 1000,
    },
  ];

  const summary1 = calculateListSummary(itemsList1);
  const summary2 = calculateListSummary(itemsList2);

  return {
    lists: [
      {
        id: list1Id,
        ownerId: 'local-demo',
        name: 'Mercado semanal con la abuela',
        shoppingDate: today,
        notes: 'Recordar revisar las frutas frescas y pedir pan recién horneado.',
        itemCount: summary1.itemCount,
        purchasedCount: summary1.purchasedCount,
        estimatedTotal: summary1.estimatedTotal,
        budget: 0,
        createdAtMs: now - 5000,
        updatedAtMs: now - 1000,
      },
      {
        id: list2Id,
        ownerId: 'local-demo',
        name: 'Despensa y limpieza del hogar',
        shoppingDate: today,
        notes: 'Reposición mensual de básicos.',
        itemCount: summary2.itemCount,
        purchasedCount: summary2.purchasedCount,
        estimatedTotal: summary2.estimatedTotal,
        budget: 0,
        createdAtMs: now - 6000,
        updatedAtMs: now - 2000,
      },
    ],
    itemsByList: {
      [list1Id]: itemsList1,
      [list2Id]: itemsList2,
    },
  };
}

export function loadLocalDemoStore(): LocalDemoStore {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const seed = createSeedLocalStore();
      saveLocalDemoStore(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as LocalDemoStore;
    if (!Array.isArray(parsed.lists) || typeof parsed.itemsByList !== 'object' || parsed.itemsByList === null) {
      const seed = createSeedLocalStore();
      saveLocalDemoStore(seed);
      return seed;
    }
    return {
      lists: parsed.lists.map((list) => ({
        ...list,
        budget:
          typeof list.budget === 'number' && Number.isFinite(list.budget) && list.budget >= 0
            ? list.budget
            : 0,
      })),
      itemsByList: parsed.itemsByList,
    };
  } catch {
    return createSeedLocalStore();
  }
}

export function saveLocalDemoStore(store: LocalDemoStore): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignorar errores de cuota de almacenamiento local
  }
}
