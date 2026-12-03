import {
  PRODUCT_CATEGORIES,
  type CatalogProduct,
  type ProductCategory,
  type ShoppingItem,
} from '../types/shopping.ts';

export function normalizeCatalogText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchCatalogProducts(
  catalog: readonly CatalogProduct[],
  query: string,
  limit = 12
): CatalogProduct[] {
  const normalizedQuery = normalizeCatalogText(query);
  if (!normalizedQuery) {
    return [];
  }

  const queryTerms = normalizedQuery.split(' ').filter(Boolean);
  const scored: Array<{ product: CatalogProduct; score: number }> = [];

  for (const product of catalog) {
    const normalizedName = normalizeCatalogText(product.name);
    const normalizedCategory = normalizeCatalogText(product.category);
    const normalizedSection = normalizeCatalogText(product.catalogSection);
    const normalizedUnit = normalizeCatalogText(product.unit);
    const words = normalizedName.split(' ');

    let score = 0;

    if (normalizedName === normalizedQuery) {
      score = 110;
    } else if (normalizedName.startsWith(normalizedQuery)) {
      score = 92;
    } else if (words.some((word) => word.startsWith(normalizedQuery))) {
      score = 78;
    } else if (normalizedName.includes(normalizedQuery)) {
      score = 62;
    } else if (
      queryTerms.length > 1 &&
      queryTerms.every(
        (term) =>
          normalizedName.includes(term) ||
          normalizedSection.includes(term) ||
          normalizedCategory.includes(term)
      )
    ) {
      score = 54;
    } else if (
      normalizedSection.startsWith(normalizedQuery) ||
      normalizedCategory.startsWith(normalizedQuery)
    ) {
      score = 48;
    } else if (
      normalizedSection.includes(normalizedQuery) ||
      normalizedCategory.includes(normalizedQuery)
    ) {
      score = 40;
    } else if (
      product.keywords?.some((kw) => normalizeCatalogText(kw).includes(normalizedQuery))
    ) {
      score = 34;
    } else if (normalizedUnit.includes(normalizedQuery)) {
      score = 20;
    }

    if (score > 0) {
      if (product.isOfficialBasicBasket) {
        score += 3;
      }
      if (product.recommended) {
        score += 2;
      }
      scored.push({ product, score });
    }
  }

  return scored
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.product.name.localeCompare(b.product.name, 'es');
    })
    .slice(0, limit)
    .map((entry) => entry.product);
}

export function findDuplicateShoppingItem(
  items: readonly ShoppingItem[],
  candidateName: string
): ShoppingItem | undefined {
  const target = normalizeCatalogText(candidateName);
  if (!target) return undefined;
  return items.find((item) => normalizeCatalogText(item.name) === target);
}

export interface RecommendedCategoryGroup {
  section: string;
  category: ProductCategory;
  products: CatalogProduct[];
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0);
}

export function getRecommendedProductGroups(
  catalog: readonly CatalogProduct[],
  listSeed = 'default',
  rotationOffset = 0,
  perCategoryLimit = 3
): RecommendedCategoryGroup[] {
  const bySection = new Map<string, CatalogProduct[]>();

  for (const product of catalog) {
    const sectionKey = product.catalogSection || product.category;
    const list = bySection.get(sectionKey) ?? [];
    list.push(product);
    bySection.set(sectionKey, list);
  }

  const orderedSections = [
    'Frutas',
    'Verduras',
    'Granos básicos',
    'Granos y legumbres',
    'Lácteos',
    'Huevos',
    'Carnes y pescados',
    'Carnes',
    'Panadería',
    'Abarrotes',
    'Bebidas',
    'Congelados',
    'Limpieza del hogar',
    'Higiene personal',
  ];

  // Agregar cualquier sección personalizada o no listada al final
  for (const section of bySection.keys()) {
    if (!orderedSections.includes(section)) {
      orderedSections.push(section);
    }
  }

  const seedNum = hashSeed(listSeed) + rotationOffset * 7;
  const groups: RecommendedCategoryGroup[] = [];

  for (let sIdx = 0; sIdx < orderedSections.length; sIdx += 1) {
    const section = orderedSections[sIdx];
    const pool = bySection.get(section);
    if (!pool || pool.length === 0) continue;

    // Priorizar productos marcados como recomendados/oficiales, rotando según la lista y el offset
    const prioritized = [
      ...pool.filter((p) => p.recommended || p.isOfficialBasicBasket),
      ...pool.filter((p) => !p.recommended && !p.isOfficialBasicBasket),
    ];

    const picked: CatalogProduct[] = [];
    const seenIds = new Set<string>();
    const count = Math.min(perCategoryLimit, pool.length);
    const startIdx = (seedNum + sIdx * 3) % prioritized.length;

    for (let step = 0; step < prioritized.length && picked.length < count; step += 1) {
      const candidate = prioritized[(startIdx + step) % prioritized.length];
      if (!seenIds.has(candidate.id)) {
        seenIds.add(candidate.id);
        picked.push(candidate);
      }
    }

    const fallbackCat: ProductCategory = PRODUCT_CATEGORIES.includes(picked[0].category)
      ? picked[0].category
      : 'Otros';

    groups.push({
      section,
      category: fallbackCat,
      products: picked,
    });
  }

  return groups;
}
