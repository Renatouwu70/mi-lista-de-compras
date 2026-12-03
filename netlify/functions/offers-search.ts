import type {
  HonduranCityId,
  OfferCategoryFilter,
  OfferSortMode,
  SupermarketId,
} from '../../src/types/offers.ts';
import { searchHondurasOffers } from '../../src/server/hondurasOffersEngine.ts';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const url = new URL(req.url);
    const query = url.searchParams.get('q') ?? '';
    const city = (url.searchParams.get('city') ?? 'tegucigalpa') as HonduranCityId;
    const category = (url.searchParams.get('category') ?? 'todas') as OfferCategoryFilter;
    const supermarket = (url.searchParams.get('supermarket') ?? 'todas') as SupermarketId | 'todas';
    const sort = (url.searchParams.get('sort') ?? 'relevance') as OfferSortMode;
    const onlyDiscounts =
      url.searchParams.get('onlyDiscounts') === 'true' ||
      url.searchParams.get('onlyDiscounts') === '1';

    const result = await searchHondurasOffers({
      query,
      city,
      category,
      supermarket,
      sort,
      onlyDiscounts,
    });

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=120',
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al consultar ofertas';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
