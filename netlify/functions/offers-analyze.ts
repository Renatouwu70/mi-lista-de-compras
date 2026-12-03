import type { ShoppingItem } from '../../src/types/shopping.ts';
import type { HonduranCityId } from '../../src/types/offers.ts';
import { analyzeShoppingListInHonduras } from '../../src/server/hondurasOffersEngine.ts';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await req.json()) as {
      listId?: unknown;
      listName?: unknown;
      city?: unknown;
      items?: unknown;
    };

    const listId = typeof body.listId === 'string' ? body.listId.trim() : '';
    const listName = typeof body.listName === 'string' ? body.listName.trim() : 'Lista de compras';
    const city = (typeof body.city === 'string' ? body.city : 'tegucigalpa') as HonduranCityId;

    if (!listId || !Array.isArray(body.items)) {
      return new Response(
        JSON.stringify({ error: 'Solicitud inválida: falta la lista o sus productos.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const safeItems: ShoppingItem[] = body.items
      .filter((entry): entry is ShoppingItem => {
        return (
          Boolean(entry) &&
          typeof entry === 'object' &&
          typeof (entry as ShoppingItem).id === 'string' &&
          typeof (entry as ShoppingItem).name === 'string' &&
          (entry as ShoppingItem).name.trim().length > 0
        );
      })
      .map((entry) => ({
        ...entry,
        name: entry.name.trim().slice(0, 100),
        quantity: Number.isFinite(entry.quantity) && entry.quantity > 0 ? entry.quantity : 1,
        unitPrice: Number.isFinite(entry.unitPrice) && entry.unitPrice >= 0 ? entry.unitPrice : 0,
      }));

    if (safeItems.length === 0) {
      return new Response(
        JSON.stringify({ error: 'La lista seleccionada no tiene productos para analizar.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const result = await analyzeShoppingListInHonduras({
      listId,
      listName,
      city,
      items: safeItems,
    });

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al analizar la lista';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
