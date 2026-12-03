import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { AlertCircle, BookOpen, CheckCircle2, LogOut, Plus, ShoppingBag } from 'lucide-react';
import { auth, isFirebaseConfigured } from './firebase';
import {
  addShoppingItem,
  createShoppingList,
  deleteShoppingItem,
  deleteShoppingList,
  ensureUserProfile,
  fetchListItemsOnce,
  loadLocalDemoStore,
  saveLocalDemoStore,
  subscribeToListItems,
  subscribeToLists,
  toggleShoppingItemPurchased,
  updateShoppingItem,
  updateShoppingListBudget,
  updateShoppingListMeta,
  type LocalDemoStore,
} from './services/shoppingService';
import type { ShoppingItem, ShoppingList } from './types/shopping';
import { calculateListSummary } from './utils/shoppingMath';
import { findDuplicateShoppingItem } from './utils/catalogSearch';
import { AuthScreen } from './components/AuthScreen';
import { ConfirmModal } from './components/ConfirmModal';
import { DashboardView } from './components/DashboardView';
import { ListDetailView } from './components/ListDetailView';
import { ListFormModal } from './components/ListFormModal';
import { LogoMark } from './components/LogoMark';
import { CurrencySelectorBar } from './components/CurrencySelectorBar';
import { OffersAnalyzerView } from './components/OffersAnalyzerView';
import { OffersDiscountsView } from './components/OffersDiscountsView';

type ActiveSection = 'lists' | 'discounts' | 'offers' | 'guide';

const LOCAL_DEMO_SESSION_KEY = 'mi_lista_local_demo_active';

function readInitialAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') {
    try {
      window.sessionStorage.setItem(LOCAL_DEMO_SESSION_KEY, '1');
    } catch {
      // Ignorar si sessionStorage no está disponible
    }
    return true;
  }
  try {
    return window.sessionStorage.getItem(LOCAL_DEMO_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function readListIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/lista\/([a-zA-Z0-9_-]+)$/);
  return match ? match[1] : null;
}

export default function App() {
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [isLocalDemo, setIsLocalDemo] = useState<boolean>(readInitialAutostart);

  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [listsLoading, setListsLoading] = useState(true);
  const [selectedListId, setSelectedListId] = useState<string | null>(readListIdFromUrl);
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);

  const [localStore, setLocalStore] = useState<LocalDemoStore>(() => loadLocalDemoStore());
  const [activeSection, setActiveSection] = useState<ActiveSection>('lists');
  const [lastListId, setLastListId] = useState<string | null>(() => readListIdFromUrl());

  const [listModalOpen, setListModalOpen] = useState(false);
  const [editingList, setEditingList] = useState<ShoppingList | null>(null);
  const [deletingList, setDeletingList] = useState<ShoppingList | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Sincronización de URL amigable con redirecciones SPA de Netlify
  const navigateToList = useCallback((listId: string | null) => {
    if (listId) {
      setLastListId(listId);
    }
    setSelectedListId(listId);
    setActiveSection('lists');
    if (typeof window !== 'undefined') {
      const nextUrl = listId ? `/lista/${listId}` : '/';
      if (window.location.pathname !== nextUrl) {
        window.history.pushState({ listId }, '', nextUrl);
      }
    }
  }, []);

  const navigateToSection = useCallback((section: ActiveSection) => {
    setSelectedListId(null);
    setActiveSection(section);
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
  }, []);

  const loadItemsForOffersAnalysis = useCallback(
    async (listId: string): Promise<ShoppingItem[]> => {
      if (isLocalDemo && !user) {
        return localStore.itemsByList[listId] ?? [];
      }
      if (!user) return [];
      if (selectedListId === listId && !itemsLoading) {
        return items;
      }
      return fetchListItemsOnce(listId, user.uid);
    },
    [isLocalDemo, user, localStore.itemsByList, selectedListId, itemsLoading, items]
  );

  useEffect(() => {
    const handlePopState = () => {
      setSelectedListId(readListIdFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Escucha de estado de autenticación de Firebase
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setIsLocalDemo(false);
        void ensureUserProfile(firebaseUser).catch((err) => {
          console.error(err);
        });
      }
    });

    return () => unsubscribe();
  }, []);

  // Suscripción en tiempo real a las listas del usuario en Firestore o modo local
  useEffect(() => {
    if (!authReady) return;

    if (isLocalDemo && !user) {
      setLists(localStore.lists);
      setListsLoading(false);
      return;
    }

    if (!user) {
      setLists([]);
      setListsLoading(false);
      return;
    }

    setListsLoading(true);
    setActionError(null);
    const unsubscribe = subscribeToLists(
      user.uid,
      (nextLists) => {
        setLists(nextLists);
        setListsLoading(false);
      },
      (err) => {
        setListsLoading(false);
        setActionError(
          err.message.includes('permission')
            ? 'No se pudieron cargar tus listas por permisos de Firestore. Verifica tu sesión.'
            : 'Ocurrió un error al sincronizar tus listas con Firestore.'
        );
      }
    );

    return () => unsubscribe();
  }, [authReady, user, isLocalDemo, localStore]);

  // Suscripción en tiempo real a los productos de la lista abierta
  useEffect(() => {
    if (!selectedListId) {
      setItems([]);
      setItemsLoading(false);
      return;
    }

    if (isLocalDemo && !user) {
      setItems(localStore.itemsByList[selectedListId] ?? []);
      setItemsLoading(false);
      return;
    }

    if (!user) {
      setItems([]);
      return;
    }

    setItemsLoading(true);
    const unsubscribe = subscribeToListItems(
      selectedListId,
      user.uid,
      (nextItems) => {
        setItems(nextItems);
        setItemsLoading(false);
      },
      (err) => {
        setItemsLoading(false);
        setActionError(
          err.message.includes('permission')
            ? 'No tienes acceso a los productos de esta lista.'
            : 'No se pudieron cargar los productos de la lista.'
        );
      }
    );

    return () => unsubscribe();
  }, [selectedListId, user, isLocalDemo, localStore]);

  const selectedList = useMemo(
    () => lists.find((list) => list.id === selectedListId) ?? null,
    [lists, selectedListId]
  );

  const updateLocalStore = (updater: (prev: LocalDemoStore) => LocalDemoStore) => {
    setLocalStore((prev) => {
      const next = updater(prev);
      saveLocalDemoStore(next);
      return next;
    });
  };

  const handleSaveList = async (data: { name: string; shoppingDate: string; notes: string }) => {
    setActionError(null);

    if (isLocalDemo && !user) {
      const now = Date.now();
      if (editingList) {
        updateLocalStore((prev) => ({
          ...prev,
          lists: prev.lists.map((l) =>
            l.id === editingList.id
              ? {
                  ...l,
                  name: data.name,
                  shoppingDate: data.shoppingDate,
                  notes: data.notes,
                  updatedAtMs: now,
                }
              : l
          ),
        }));
      } else {
        const newId = `lista-${now}`;
        const newList: ShoppingList = {
          id: newId,
          ownerId: 'local-demo',
          name: data.name,
          shoppingDate: data.shoppingDate,
          notes: data.notes,
          itemCount: 0,
          purchasedCount: 0,
          estimatedTotal: 0,
          budget: 0,
          createdAtMs: now,
          updatedAtMs: now,
        };
        const nextLists = [newList, ...localStore.lists];
        updateLocalStore((prev) => ({
          lists: [newList, ...prev.lists],
          itemsByList: { ...prev.itemsByList, [newId]: [] },
        }));
        setLists(nextLists);
        navigateToList(newId);
      }
      return;
    }

    if (!user) return;

    if (editingList) {
      await updateShoppingListMeta(editingList.id, data);
    } else {
      const newListId = await createShoppingList(user.uid, data);
      navigateToList(newListId);
    }
  };

  const handleConfirmDeleteList = async () => {
    if (!deletingList) return;
    const target = deletingList;

    if (isLocalDemo && !user) {
      updateLocalStore((prev) => {
        const nextItems = { ...prev.itemsByList };
        delete nextItems[target.id];
        return {
          lists: prev.lists.filter((l) => l.id !== target.id),
          itemsByList: nextItems,
        };
      });
      if (selectedListId === target.id) {
        navigateToList(null);
      }
      setDeletingList(null);
      return;
    }

    if (!user) return;
    await deleteShoppingList(target.id, user.uid);
    if (selectedListId === target.id) {
      navigateToList(null);
    }
    setDeletingList(null);
  };

  const handleAddItem = async (input: {
    name: string;
    quantity: number;
    unitPrice: number;
    category: string;
    unit?: string;
  }) => {
    if (!selectedList) return;
    setActionError(null);

    if (isLocalDemo && !user) {
      const now = Date.now();
      const newItem: ShoppingItem = {
        id: `item-${now}-${Math.random().toString(36).slice(2, 6)}`,
        listId: selectedList.id,
        ownerId: 'local-demo',
        name: input.name,
        quantity: input.quantity,
        unitPrice: input.unitPrice,
        purchased: false,
        category: input.category,
        unit: input.unit ?? '',
        createdAtMs: now,
        updatedAtMs: now,
      };
      updateLocalStore((prev) => {
        const prevItems = prev.itemsByList[selectedList.id] ?? [];
        const nextItems = [...prevItems, newItem];
        const summary = calculateListSummary(nextItems);
        return {
          lists: prev.lists.map((l) =>
            l.id === selectedList.id
              ? {
                  ...l,
                  itemCount: summary.itemCount,
                  purchasedCount: summary.purchasedCount,
                  estimatedTotal: summary.estimatedTotal,
                  updatedAtMs: now,
                }
              : l
          ),
          itemsByList: {
            ...prev.itemsByList,
            [selectedList.id]: nextItems,
          },
        };
      });
      return;
    }

    if (!user) return;
    await addShoppingItem(selectedList.id, user.uid, items, input);
  };

  const handleUpdateItem = async (
    itemId: string,
    input: {
      name: string;
      quantity: number;
      unitPrice: number;
      category: string;
      unit?: string;
      purchased: boolean;
    }
  ) => {
    if (!selectedList) return;
    setActionError(null);

    if (isLocalDemo && !user) {
      const now = Date.now();
      updateLocalStore((prev) => {
        const prevItems = prev.itemsByList[selectedList.id] ?? [];
        const nextItems = prevItems.map((item) =>
          item.id === itemId
            ? {
                ...item,
                ...input,
                updatedAtMs: now,
              }
            : item
        );
        const summary = calculateListSummary(nextItems);
        return {
          lists: prev.lists.map((l) =>
            l.id === selectedList.id
              ? {
                  ...l,
                  itemCount: summary.itemCount,
                  purchasedCount: summary.purchasedCount,
                  estimatedTotal: summary.estimatedTotal,
                  updatedAtMs: now,
                }
              : l
          ),
          itemsByList: {
            ...prev.itemsByList,
            [selectedList.id]: nextItems,
          },
        };
      });
      return;
    }

    await updateShoppingItem(selectedList.id, itemId, items, input);
  };

  const handleTogglePurchased = async (item: ShoppingItem) => {
    if (!selectedList) return;
    setActionError(null);

    if (isLocalDemo && !user) {
      const now = Date.now();
      updateLocalStore((prev) => {
        const prevItems = prev.itemsByList[selectedList.id] ?? [];
        const nextItems = prevItems.map((existing) =>
          existing.id === item.id
            ? { ...existing, purchased: !existing.purchased, updatedAtMs: now }
            : existing
        );
        const summary = calculateListSummary(nextItems);
        return {
          lists: prev.lists.map((l) =>
            l.id === selectedList.id
              ? {
                  ...l,
                  itemCount: summary.itemCount,
                  purchasedCount: summary.purchasedCount,
                  estimatedTotal: summary.estimatedTotal,
                  updatedAtMs: now,
                }
              : l
          ),
          itemsByList: {
            ...prev.itemsByList,
            [selectedList.id]: nextItems,
          },
        };
      });
      return;
    }

    await toggleShoppingItemPurchased(selectedList.id, item.id, !item.purchased, items);
  };

  const handleDeleteItem = async (item: ShoppingItem) => {
    if (!selectedList) return;
    setActionError(null);

    if (isLocalDemo && !user) {
      const now = Date.now();
      updateLocalStore((prev) => {
        const prevItems = prev.itemsByList[selectedList.id] ?? [];
        const nextItems = prevItems.filter((existing) => existing.id !== item.id);
        const summary = calculateListSummary(nextItems);
        return {
          lists: prev.lists.map((l) =>
            l.id === selectedList.id
              ? {
                  ...l,
                  itemCount: summary.itemCount,
                  purchasedCount: summary.purchasedCount,
                  estimatedTotal: summary.estimatedTotal,
                  updatedAtMs: now,
                }
              : l
          ),
          itemsByList: {
            ...prev.itemsByList,
            [selectedList.id]: nextItems,
          },
        };
      });
      return;
    }

    await deleteShoppingItem(selectedList.id, item.id, items);
  };

  const handleUpdateListBudget = async (listId: string, budget: number) => {
    setActionError(null);

    if (isLocalDemo && !user) {
      const now = Date.now();
      updateLocalStore((prev) => ({
        ...prev,
        lists: prev.lists.map((l) =>
          l.id === listId ? { ...l, budget, updatedAtMs: now } : l
        ),
      }));
      return;
    }

    if (!user) return;
    await updateShoppingListBudget(listId, budget);
  };

  const handleAddPromotionToList = async (
    targetListId: string,
    payload: {
      name: string;
      quantity: number;
      unitPrice: number;
      category: string;
      unit: string;
    }
  ) => {
    setActionError(null);

    if (isLocalDemo && !user) {
      const now = Date.now();
      updateLocalStore((prev) => {
        const prevItems = prev.itemsByList[targetListId] ?? [];
        const duplicate = findDuplicateShoppingItem(prevItems, payload.name);
        const nextItems = duplicate
          ? prevItems.map((existing) =>
              existing.id === duplicate.id
                ? {
                    ...existing,
                    quantity: Math.round((existing.quantity + payload.quantity) * 100) / 100,
                    unitPrice: payload.unitPrice,
                    category: payload.category || existing.category,
                    unit: payload.unit || existing.unit,
                    updatedAtMs: now,
                  }
                : existing
            )
          : [
              ...prevItems,
              {
                id: `item-${now}-${Math.random().toString(36).slice(2, 6)}`,
                listId: targetListId,
                ownerId: 'local-demo',
                name: payload.name,
                quantity: payload.quantity,
                unitPrice: payload.unitPrice,
                purchased: false,
                category: payload.category,
                unit: payload.unit,
                createdAtMs: now,
                updatedAtMs: now,
              },
            ];

        const summary = calculateListSummary(nextItems);
        return {
          lists: prev.lists.map((l) =>
            l.id === targetListId
              ? {
                  ...l,
                  itemCount: summary.itemCount,
                  purchasedCount: summary.purchasedCount,
                  estimatedTotal: summary.estimatedTotal,
                  updatedAtMs: now,
                }
              : l
          ),
          itemsByList: {
            ...prev.itemsByList,
            [targetListId]: nextItems,
          },
        };
      });
      setLastListId(targetListId);
      return;
    }

    if (!user) return;
    const currentItems = await fetchListItemsOnce(targetListId, user.uid);
    const duplicate = findDuplicateShoppingItem(currentItems, payload.name);
    if (duplicate) {
      await updateShoppingItem(targetListId, duplicate.id, currentItems, {
        name: duplicate.name,
        quantity: Math.round((duplicate.quantity + payload.quantity) * 100) / 100,
        unitPrice: payload.unitPrice,
        category: payload.category || duplicate.category,
        unit: payload.unit || duplicate.unit,
        purchased: duplicate.purchased,
      });
    } else {
      await addShoppingItem(targetListId, user.uid, currentItems, payload);
    }
    setLastListId(targetListId);
  };

  const handleSignOut = async () => {
    if (isLocalDemo && !user) {
      setIsLocalDemo(false);
      try {
        window.sessionStorage.removeItem(LOCAL_DEMO_SESSION_KEY);
      } catch {
        // Ignorar
      }
      navigateToList(null);
      return;
    }
    if (auth) {
      await signOut(auth);
      navigateToList(null);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F8F5] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <LogoMark className="w-11 h-11 mx-auto" />
          <p className="text-sm font-medium text-[#55665B]">Cargando Mi Lista de Compras...</p>
        </div>
      </div>
    );
  }

  if (!user && !isLocalDemo) {
    return (
      <AuthScreen
        onEnterLocalDemo={() => {
          try {
            window.sessionStorage.setItem(LOCAL_DEMO_SESSION_KEY, '1');
          } catch {
            // Ignorar
          }
          setIsLocalDemo(true);
        }}
      />
    );
  }

  const displayUserName =
    user?.displayName ||
    user?.email?.split('@')[0] ||
    'invitado';

  return (
    <div className="min-h-screen bg-[#F6F8F5] flex flex-col">
      {/* Barra superior siguiendo el contrato de 3 zonas */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#DCE4DA]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 md:gap-8">
          {/* Zona 1: Logotipo y título en una sola línea */}
          <button
            type="button"
            onClick={() => navigateToList(null)}
            className="flex items-center gap-2.5 sm:gap-3 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B42] rounded-xl"
          >
            <LogoMark className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" />
            <span className="text-base sm:text-lg font-bold tracking-tight text-[#142018]">
              Mi Lista de Compras
            </span>
          </button>

          {/* Zona 2: Enlaces de navegación concisos */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-3.5 lg:gap-6 text-xs lg:text-sm font-medium text-[#55665B]"
          >
            <button
              type="button"
              onClick={() => navigateToList(null)}
              className={`whitespace-nowrap shrink-0 hover:text-[#142018] cursor-pointer ${
                activeSection === 'lists' && !selectedList ? 'text-[#1B6B42] font-semibold' : ''
              }`}
            >
              Mis listas
            </button>
            <button
              type="button"
              data-testid="nav-discounts-btn"
              onClick={() => navigateToSection('discounts')}
              className={`whitespace-nowrap shrink-0 hover:text-[#142018] cursor-pointer ${
                activeSection === 'discounts' ? 'text-[#1B6B42] font-semibold' : ''
              }`}
            >
              Ofertas y descuentos
            </button>
            <button
              type="button"
              onClick={() => navigateToSection('offers')}
              className={`whitespace-nowrap shrink-0 hover:text-[#142018] cursor-pointer ${
                activeSection === 'offers' ? 'text-[#1B6B42] font-semibold' : ''
              }`}
            >
              Analizar ofertas
            </button>
            <button
              type="button"
              onClick={() => navigateToSection('guide')}
              className={`whitespace-nowrap shrink-0 hover:text-[#142018] cursor-pointer ${
                activeSection === 'guide' ? 'text-[#1B6B42] font-semibold' : ''
              }`}
            >
              Guía rápida
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:text-[#142018] cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>{isLocalDemo && !user ? 'Iniciar sesión' : 'Cerrar sesión'}</span>
            </button>
          </nav>

          {/* Zona 3: Acción primaria */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingList(null);
                setListModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl bg-[#1B6B42] text-white text-xs sm:text-sm font-semibold hover:bg-[#145332] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B42]"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Nueva lista</span>
            </button>
          </div>
        </div>
      </header>

      {/* Navegación móvil compacta */}
      <div className="md:hidden bg-white border-b border-[#DCE4DA] px-4 py-2 flex items-center justify-between gap-2 text-xs font-medium text-[#55665B]">
        <div className="flex items-center gap-3 overflow-x-auto">
          <button
            type="button"
            onClick={() => navigateToList(null)}
            className={`py-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'lists' ? 'text-[#1B6B42] font-semibold' : ''
            }`}
          >
            Mis listas
          </button>
          <button
            type="button"
            onClick={() => navigateToSection('discounts')}
            className={`py-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'discounts' ? 'text-[#1B6B42] font-semibold' : ''
            }`}
          >
            Ofertas y descuentos
          </button>
          <button
            type="button"
            onClick={() => navigateToSection('offers')}
            className={`py-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'offers' ? 'text-[#1B6B42] font-semibold' : ''
            }`}
          >
            Analizar ofertas
          </button>
          <button
            type="button"
            onClick={() => navigateToSection('guide')}
            className={`py-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'guide' ? 'text-[#1B6B42] font-semibold' : ''
            }`}
          >
            Guía rápida
          </button>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="py-1.5 inline-flex items-center gap-1 text-[#55665B] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isLocalDemo && !user ? 'Iniciar sesión' : 'Salir'}</span>
        </button>
      </div>

      {/* Contenido principal */}
      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <CurrencySelectorBar />

        {isLocalDemo && !user && (
          <div className="bg-[#EBF4EE] border border-[#C6DFCD] rounded-2xl px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm text-[#145332]">
            <p>
              Estás usando el <strong>modo de prueba local</strong>. Los cambios se guardan en este
              navegador; inicia sesión para sincronizar tus listas en Firebase.
            </p>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2 rounded-xl bg-white border border-[#B8D5C1] text-[#145332] text-xs font-semibold hover:bg-[#F6F8F5] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Conectar mi cuenta
            </button>
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-2xl px-5 py-3.5 flex items-center gap-3 text-sm text-red-900"
          >
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
        )}

        {activeSection === 'discounts' ? (
          <OffersDiscountsView
            lists={lists}
            defaultListId={lastListId}
            onBack={() => navigateToList(null)}
            onOpenAnalyzer={() => navigateToSection('offers')}
            onOpenList={(id) => navigateToList(id)}
            onAddPromotionToList={handleAddPromotionToList}
          />
        ) : activeSection === 'offers' ? (
          <OffersAnalyzerView
            lists={lists}
            onBack={() => navigateToList(null)}
            onOpenDiscounts={() => navigateToSection('discounts')}
            onLoadListItems={loadItemsForOffersAnalysis}
          />
        ) : activeSection === 'guide' ? (
          <section className="bg-white border border-[#DCE4DA] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-[#142018] mb-2">
                  Cómo organizar tus compras paso a paso
                </h1>
                <p className="text-[15px] text-[#55665B] max-w-2xl leading-relaxed">
                  Una guía rápida para aprovechar Mi Lista de Compras en cada visita al
                  supermercado.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('lists')}
                className="px-4 py-2.5 rounded-xl bg-[#EBF4EE] text-[#145332] text-sm font-semibold hover:bg-[#DCECE1] whitespace-nowrap cursor-pointer"
              >
                Ir a mis listas
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
              <div className="border border-[#E2E8E1] rounded-2xl p-5 space-y-2">
                <div className="w-10 h-10 rounded-xl bg-[#EBF4EE] text-[#1B6B42] flex items-center justify-center mb-3">
                  <ShoppingBag className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="text-base font-bold text-[#142018]">1. Crea una lista</h2>
                <p className="text-sm text-[#55665B] leading-relaxed">
                  Ponle un nombre claro, como «Mercado semanal con la abuela», y selecciona la fecha
                  de la compra.
                </p>
              </div>

              <div className="border border-[#E2E8E1] rounded-2xl p-5 space-y-2">
                <div className="w-10 h-10 rounded-xl bg-[#EBF4EE] text-[#1B6B42] flex items-center justify-center mb-3">
                  <BookOpen className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="text-base font-bold text-[#142018]">2. Anota cantidades y precios</h2>
                <p className="text-sm text-[#55665B] leading-relaxed">
                  Agrega cada producto con su cantidad y precio estimado. Verás el subtotal y el
                  total general al instante.
                </p>
              </div>

              <div className="border border-[#E2E8E1] rounded-2xl p-5 space-y-2">
                <div className="w-10 h-10 rounded-xl bg-[#EBF4EE] text-[#1B6B42] flex items-center justify-center mb-3">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="text-base font-bold text-[#142018]">3. Marca lo ya comprado</h2>
                <p className="text-sm text-[#55665B] leading-relaxed">
                  Al recorrer los pasillos, marca la casilla de cada producto que pongas en el
                  carrito y filtra fácilmente lo que falta.
                </p>
              </div>
            </div>
          </section>
        ) : selectedList ? (
          <ListDetailView
            list={selectedList}
            items={items}
            loading={itemsLoading}
            onBack={() => navigateToList(null)}
            onEditList={(listToEdit) => {
              setEditingList(listToEdit);
              setListModalOpen(true);
            }}
            onDeleteList={(listToDelete) => setDeletingList(listToDelete)}
            onAddItem={handleAddItem}
            onUpdateItem={handleUpdateItem}
            onTogglePurchased={handleTogglePurchased}
            onDeleteItem={handleDeleteItem}
            onUpdateBudget={handleUpdateListBudget}
            onOpenDiscounts={() => navigateToSection('discounts')}
          />
        ) : selectedListId ? (
          <div className="bg-white border border-[#DCE4DA] rounded-2xl p-10 text-center max-w-lg mx-auto">
            <p className="text-base font-semibold text-[#142018] mb-2">
              {listsLoading ? 'Abriendo tu lista de compras...' : 'No se encontró esta lista'}
            </p>
            <p className="text-sm text-[#55665B] mb-5">
              {listsLoading
                ? 'Sincronizando productos guardados.'
                : 'Es posible que la lista haya sido eliminada o pertenezca a otra cuenta.'}
            </p>
            {!listsLoading && (
              <button
                type="button"
                onClick={() => navigateToList(null)}
                className="px-5 py-2.5 rounded-xl bg-[#1B6B42] text-white text-sm font-semibold hover:bg-[#145332] cursor-pointer"
              >
                Volver a mis listas
              </button>
            )}
          </div>
        ) : (
          <DashboardView
            userName={displayUserName}
            isLocalDemo={isLocalDemo && !user}
            lists={lists}
            loading={listsLoading}
            onCreateList={() => {
              setEditingList(null);
              setListModalOpen(true);
            }}
            onOpenOffers={() => navigateToSection('offers')}
            onOpenDiscounts={() => navigateToSection('discounts')}
            onOpenList={(id) => navigateToList(id)}
            onEditList={(listToEdit) => {
              setEditingList(listToEdit);
              setListModalOpen(true);
            }}
            onDeleteList={(listToDelete) => setDeletingList(listToDelete)}
          />
        )}
      </main>

      <footer className="border-t border-[#DCE4DA] bg-white py-5 px-6">
        <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#55665B]">
          <span>Mi Lista de Compras · Organiza tus compras del supermercado con claridad</span>
          <span>
            {user
              ? `Sesión iniciada como ${user.email}`
              : 'Modo local del navegador'}
          </span>
        </div>
      </footer>

      <ListFormModal
        isOpen={listModalOpen}
        editingList={editingList}
        onClose={() => {
          setListModalOpen(false);
          setEditingList(null);
        }}
        onSubmit={handleSaveList}
      />

      <ConfirmModal
        isOpen={Boolean(deletingList)}
        title="¿Eliminar esta lista de compras?"
        description={
          deletingList
            ? `Se eliminará "${deletingList.name}" junto con todos sus productos guardados. Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Sí, eliminar lista"
        onCancel={() => setDeletingList(null)}
        onConfirm={handleConfirmDeleteList}
      />
    </div>
  );
}
