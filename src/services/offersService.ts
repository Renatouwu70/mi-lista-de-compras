import type { ShoppingItem } from '../types/shopping';
import type {
  HonduranCityId,
  ListAnalysisResponse,
  OfferCategoryFilter,
  OfferSortMode,
  OffersSearchResponse,
  SupermarketId,
} from '../types/offers';

export async function fetchHondurasOffers(params: {
  query: string;
  city: HonduranCityId;
  category: OfferCategoryFilter;
  supermarket: SupermarketId | 'todas';
  sort: OfferSortMode;
  onlyDiscounts: boolean;
}): Promise<OffersSearchResponse> {
  const url = new URL('/api/offers/search', window.location.origin);
  if (params.query.trim()) {
    url.searchParams.set('q', params.query.trim());
  }
  url.searchParams.set('city', params.city);
  url.searchParams.set('category', params.category);
  url.searchParams.set('supermarket', params.supermarket);
  url.searchParams.set('sort', params.sort);
  if (params.onlyDiscounts) {
    url.searchParams.set('onlyDiscounts', 'true');
  }

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    let errorMessage = 'No se pudieron consultar las ofertas en este momento.';
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody.error) errorMessage = errBody.error;
    } catch {
      // Ignorar errores de parseo
    }
    throw new Error(errorMessage);
  }

  return (await response.json()) as OffersSearchResponse;
}

export async function analyzeListOffers(params: {
  listId: string;
  listName: string;
  city: HonduranCityId;
  items: ShoppingItem[];
}): Promise<ListAnalysisResponse> {
  const response = await fetch('/api/offers/analyze-list', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    let errorMessage = 'No se pudo analizar la lista de compras en los supermercados.';
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody.error) errorMessage = errBody.error;
    } catch {
      // Ignorar errores de parseo
    }
    throw new Error(errorMessage);
  }

  return (await response.json()) as ListAnalysisResponse;
}

export function formatOfferTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('es-HN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
