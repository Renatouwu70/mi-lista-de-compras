import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HONDURAS_CATALOG,
  OFFICIAL_REFERENCE_DATE,
} from '../data/hondurasCatalog.ts';
import {
  findDuplicateShoppingItem,
  getRecommendedProductGroups,
  normalizeCatalogText,
  searchCatalogProducts,
} from './catalogSearch.ts';
import type { ShoppingItem } from '../types/shopping.ts';

test('catalog includes all 30 official Canasta Básica items and broad complementary database', () => {
  const officialItems = DEFAULT_HONDURAS_CATALOG.filter((p) => p.isOfficialBasicBasket);
  assert.equal(officialItems.length, 30);
  assert.ok(
    DEFAULT_HONDURAS_CATALOG.length >= 130,
    `Expected >= 130 catalog items, got ${DEFAULT_HONDURAS_CATALOG.length}`
  );

  for (const item of DEFAULT_HONDURAS_CATALOG) {
    assert.ok(item.name.trim().length > 0);
    assert.ok(item.unit.trim().length > 0);
    assert.ok(item.referencePriceHnl > 0, `${item.name} must have positive reference price`);
    assert.equal(item.priceReferenceDate, OFFICIAL_REFERENCE_DATE);
    assert.ok(item.priceStatus === 'verified' || item.priceStatus === 'estimated');
  }

  // Verificar precios exactos de muestra de la Canasta Básica
  const pescado = DEFAULT_HONDURAS_CATALOG.find((p) => p.name === 'Pescado blanco');
  assert.equal(pescado?.referencePriceHnl, 40.75);
  assert.equal(pescado?.unit, 'libra');
  assert.equal(pescado?.priceStatus, 'verified');

  const huevos = DEFAULT_HONDURAS_CATALOG.find((p) => p.name === 'Huevos medianos');
  assert.equal(huevos?.referencePriceHnl, 115.5);
  assert.equal(huevos?.unit, 'cartón de 30 unidades');

  const frijoles = DEFAULT_HONDURAS_CATALOG.find((p) => p.name === 'Frijoles rojos');
  assert.equal(frijoles?.referencePriceHnl, 29.34);
  assert.equal(frijoles?.priceStatus, 'verified');

  // Productos complementarios deben quedar como estimados (no oficiales)
  const manzana = DEFAULT_HONDURAS_CATALOG.find((p) => p.name === 'Manzana');
  assert.equal(manzana?.priceStatus, 'estimated');
});

test('normalizeCatalogText ignores case and Spanish accents', () => {
  assert.equal(normalizeCatalogText('  Azúcar Blanca  '), 'azucar blanca');
  assert.equal(normalizeCatalogText('Güisquil'), 'guisquil');
  assert.equal(normalizeCatalogText('Plátano'), 'platano');
});

test('searchCatalogProducts searches by name, partial words, category, and accents', () => {
  // Ejemplo del prompt: "man" -> manzana, mantequilla, manteca vegetal, mango
  const manResults = searchCatalogProducts(DEFAULT_HONDURAS_CATALOG, 'man', 20);
  const manNames = manResults.map((p) => p.name);
  assert.ok(manNames.includes('Manzana'), 'Expected Manzana for "man"');
  assert.ok(manNames.includes('Mantequilla'), 'Expected Mantequilla for "man"');
  assert.ok(manNames.includes('Manteca vegetal'), 'Expected Manteca vegetal for "man"');

  // Búsqueda por categoría/sección (ej. "congelados", "verduras", "higiene")
  const frozenResults = searchCatalogProducts(DEFAULT_HONDURAS_CATALOG, 'congelados', 10);
  const frozenNames = frozenResults.map((p) => p.name);
  assert.ok(frozenNames.includes('Nuggets'));
  assert.ok(frozenNames.includes('Helados'));

  // Búsqueda sin acento encuentra producto con tilde
  const azResults = searchCatalogProducts(DEFAULT_HONDURAS_CATALOG, 'azucar');
  assert.equal(azResults[0]?.name, 'Azúcar blanca');
  assert.equal(azResults[0]?.referencePriceHnl, 11.84);
});

test('findDuplicateShoppingItem prevents accidental duplicates regardless of case or accents', () => {
  const existingItems: ShoppingItem[] = [
    {
      id: 'i1',
      listId: 'l1',
      ownerId: 'u1',
      name: 'Café molido',
      quantity: 1,
      unitPrice: 76.5,
      purchased: false,
      category: 'Bebidas',
      unit: '16 oz',
      createdAtMs: 1,
      updatedAtMs: 1,
    },
  ];

  assert.equal(findDuplicateShoppingItem(existingItems, 'cafe molido')?.id, 'i1');
  assert.equal(findDuplicateShoppingItem(existingItems, '  CAFÉ MOLIDO ')?.id, 'i1');
  assert.equal(findDuplicateShoppingItem(existingItems, 'Arroz'), undefined);
});

test('getRecommendedProductGroups returns varied items across all sections and rotates by list or offset', () => {
  const groupsA = getRecommendedProductGroups(DEFAULT_HONDURAS_CATALOG, 'lista-a', 0, 2);
  const groupsB = getRecommendedProductGroups(DEFAULT_HONDURAS_CATALOG, 'lista-b', 1, 2);

  assert.ok(groupsA.length >= 12, `Expected sections across all categories, got ${groupsA.length}`);
  const sections = groupsA.map((g) => g.section);
  assert.ok(sections.includes('Frutas'));
  assert.ok(sections.includes('Verduras'));
  assert.ok(sections.includes('Congelados'));
  assert.ok(sections.includes('Limpieza del hogar'));
  assert.ok(sections.includes('Higiene personal'));

  const sigA = groupsA.flatMap((g) => g.products.map((p) => p.id)).join(',');
  const sigB = groupsB.flatMap((g) => g.products.map((p) => p.id)).join(',');
  assert.notEqual(sigA, sigB, 'Different lists / rotations should show varied recommendations');
});
