import type { CatalogProduct, ProductCategory } from '../types/shopping.ts';
import { getTodayIsoDate } from '../utils/validation.ts';
import { normalizeProductCategory, roundCurrency } from '../utils/shoppingMath.ts';

export const CATALOG_STORAGE_KEY = 'mi_lista_catalogo_productos_v2';
const LEGACY_CATALOG_STORAGE_KEY = 'mi_lista_catalogo_productos_v1';
export const OFFICIAL_REFERENCE_DATE = '2026-11-24';

function official(
  id: string,
  name: string,
  category: ProductCategory,
  catalogSection: string,
  referencePriceHnl: number,
  unit: string,
  emoji: string,
  keywords?: string[]
): CatalogProduct {
  return {
    id,
    name,
    category,
    catalogSection,
    referencePriceHnl,
    unit,
    priceReferenceDate: OFFICIAL_REFERENCE_DATE,
    priceStatus: 'verified',
    isOfficialBasicBasket: true,
    emoji,
    recommended: true,
    keywords,
  };
}

function estimated(
  id: string,
  name: string,
  category: ProductCategory,
  catalogSection: string,
  referencePriceHnl: number,
  unit: string,
  emoji: string,
  recommended = false,
  keywords?: string[]
): CatalogProduct {
  return {
    id,
    name,
    category,
    catalogSection,
    referencePriceHnl,
    unit,
    priceReferenceDate: OFFICIAL_REFERENCE_DATE,
    priceStatus: 'estimated',
    isOfficialBasicBasket: false,
    emoji,
    recommended,
    keywords,
  };
}

export const DEFAULT_HONDURAS_CATALOG: readonly CatalogProduct[] = [
  // =========================================================================
  // 1. CANASTA BÁSICA OFICIAL DE HONDURAS (30 PRODUCTOS MONITOREADOS)
  // =========================================================================

  // Carnes y pescados (5)
  official('cba-pescado-blanco', 'Pescado blanco', 'Carnes y pescados', 'Carnes y pescados', 40.75, 'libra', '🐟', ['filete', 'pescado', 'mariscos']),
  official('cba-costilla-cerdo', 'Costilla de cerdo', 'Carnes y pescados', 'Carnes y pescados', 36.72, 'libra', '🍖', ['cerdo', 'puerco', 'costilla']),
  official('cba-costilla-res', 'Costilla de res', 'Carnes y pescados', 'Carnes y pescados', 85.5, 'libra', '🥩', ['res', 'carne de res', 'sopa']),
  official('cba-pollo-entero', 'Pollo entero', 'Carnes y pescados', 'Carnes y pescados', 34.0, 'libra', '🍗', ['pollo', 'ave']),
  official('cba-tajo-res', 'Tajo de res', 'Carnes y pescados', 'Carnes y pescados', 115.0, 'libra', '🥩', ['res', 'tajo', 'carne de res']),

  // Frutas (3)
  official('cba-banano', 'Banano', 'Frutas y verduras', 'Frutas', 2.25, 'unidad', '🍌', ['banana', 'guineo', 'fruta']),
  official('cba-naranja', 'Naranja', 'Frutas y verduras', 'Frutas', 5.97, 'unidad', '🍊', ['citrico', 'jugo', 'fruta']),
  official('cba-platano', 'Plátano', 'Frutas y verduras', 'Frutas', 5.62, 'unidad', '🍌', ['platano maduro', 'platano verde', 'fruta']),

  // Huevos (1)
  official('cba-huevos-medianos', 'Huevos medianos', 'Lácteos', 'Huevos', 115.5, 'cartón de 30 unidades', '🥚', ['huevos', 'carton', 'blanquillos']),

  // Abarrotes y otros (10)
  official('cba-aceite-vegetal', 'Aceite vegetal', 'Abarrotes', 'Abarrotes', 28.77, '443 ml', '🫙', ['aceite', 'cocina']),
  official('cba-cafe-molido', 'Café molido', 'Bebidas', 'Abarrotes y bebidas', 76.5, '16 oz', '☕', ['cafe', 'bebida']),
  official('cba-espagueti', 'Espagueti', 'Abarrotes', 'Abarrotes', 7.58, '200 g', '🍝', ['pasta', 'fideos', 'macarrones']),
  official('cba-jugo-natural', 'Jugo natural', 'Bebidas', 'Bebidas', 17.67, '1000 ml', '🧃', ['jugo', 'bebida', 'litro']),
  official('cba-manteca-vegetal', 'Manteca vegetal', 'Abarrotes', 'Abarrotes', 23.54, 'libra', '🧈', ['manteca', 'cocina']),
  official('cba-pan-molde-blanco', 'Pan molde blanco', 'Panadería', 'Panadería', 27.87, '540 g', '🍞', ['pan de molde', 'pan blanco', 'sandwich']),
  official('cba-sal-yodada', 'Sal yodada', 'Abarrotes', 'Abarrotes', 3.12, '227 g', '🧂', ['sal', 'condimento']),
  official('cba-salsa-tomate', 'Salsa de tomate', 'Abarrotes', 'Abarrotes', 20.95, '400 g', '🥫', ['pasta de tomate', 'salsa']),
  official('cba-azucar-blanca', 'Azúcar blanca', 'Abarrotes', 'Abarrotes', 11.84, 'libra', '🧂', ['azucar', 'endulzante']),
  official('cba-tortilla-maiz', 'Tortilla de maíz', 'Panadería', 'Panadería', 1.17, 'unidad', '🫓', ['tortillas', 'maiz']),

  // Verduras (5)
  official('cba-cebolla-amarilla', 'Cebolla amarilla', 'Frutas y verduras', 'Verduras', 29.5, 'libra', '🧅', ['cebolla', 'verdura']),
  official('cba-papa', 'Papa', 'Frutas y verduras', 'Verduras', 25.0, 'libra', '🥔', ['papas', 'patata', 'verdura']),
  official('cba-repollo', 'Repollo', 'Frutas y verduras', 'Verduras', 13.0, 'libra', '🥬', ['col', 'ensalada', 'verdura']),
  official('cba-tomate-pera', 'Tomate pera', 'Frutas y verduras', 'Verduras', 15.0, 'libra', '🍅', ['tomates', 'tomate', 'verdura']),
  official('cba-yuca', 'Yuca', 'Frutas y verduras', 'Verduras', 16.2, 'libra', '🥔', ['mandioca', 'verdura']),

  // Lácteos (4)
  official('cba-leche-integra-polvo', 'Leche íntegra en polvo', 'Lácteos', 'Lácteos', 91.3, '360 g', '🥛', ['leche en polvo', 'leche', 'lacteos']),
  official('cba-leche-pasteurizada', 'Leche pasteurizada', 'Lácteos', 'Lácteos', 28.33, '946 ml', '🥛', ['leche', 'litro de leche', 'lacteos']),
  official('cba-mantequilla', 'Mantequilla', 'Lácteos', 'Lácteos', 32.4, 'libra', '🧈', ['mantequilla crema', 'crema', 'lacteos']),
  official('cba-queso-blanco-fresco', 'Queso blanco fresco', 'Lácteos', 'Lácteos', 81.8, 'libra', '🧀', ['queso', 'queso fresco', 'lacteos']),

  // Granos básicos (2)
  official('cba-arroz', 'Arroz', 'Abarrotes', 'Granos básicos', 11.72, 'libra', '🍚', ['arroz blanco', 'granos']),
  official('cba-frijoles-rojos', 'Frijoles rojos', 'Abarrotes', 'Granos básicos', 29.34, 'libra', '🫘', ['frijoles', 'frijol rojo', 'granos']),

  // =========================================================================
  // 2. CATÁLOGO COMPLEMENTARIO DE CONSUMO HABITUAL EN HONDURAS (ESTIMADOS)
  // =========================================================================

  // Frutas (11)
  estimated('comp-manzana', 'Manzana', 'Frutas y verduras', 'Frutas', 16.0, 'unidad', '🍎', true, ['manzanas', 'manzana roja', 'manzana verde']),
  estimated('comp-pera', 'Pera', 'Frutas y verduras', 'Frutas', 18.0, 'unidad', '🍐', false, ['peras', 'fruta']),
  estimated('comp-sandia', 'Sandía', 'Frutas y verduras', 'Frutas', 85.0, 'unidad', '🍉', false, ['melon de agua', 'fruta']),
  estimated('comp-melon', 'Melón', 'Frutas y verduras', 'Frutas', 45.0, 'unidad', '🍈', false, ['fruta']),
  estimated('comp-pina', 'Piña', 'Frutas y verduras', 'Frutas', 42.0, 'unidad', '🍍', false, ['pina madura', 'fruta']),
  estimated('comp-papaya', 'Papaya', 'Frutas y verduras', 'Frutas', 48.0, 'unidad', '🥭', false, ['fruta']),
  estimated('comp-mango', 'Mango', 'Frutas y verduras', 'Frutas', 14.0, 'unidad', '🥭', false, ['mango maduro', 'fruta']),
  estimated('comp-uvas', 'Uvas', 'Frutas y verduras', 'Frutas', 75.0, 'libra', '🍇', false, ['uva roja', 'uva verde', 'fruta']),
  estimated('comp-fresas', 'Fresas', 'Frutas y verduras', 'Frutas', 85.0, 'bandeja 454 g', '🍓', false, ['fresa', 'fruta']),
  estimated('comp-limon', 'Limón', 'Frutas y verduras', 'Frutas', 3.5, 'unidad', '🍋', true, ['limones', 'limon indio', 'persa']),
  estimated('comp-aguacate', 'Aguacate', 'Frutas y verduras', 'Frutas', 28.0, 'unidad', '🥑', true, ['aguacate hass', 'fruta']),

  // Verduras (11)
  estimated('comp-zanahoria', 'Zanahoria', 'Frutas y verduras', 'Verduras', 16.0, 'libra', '🥕', true, ['zanahorias', 'verdura']),
  estimated('comp-lechuga', 'Lechuga', 'Frutas y verduras', 'Verduras', 22.0, 'unidad', '🥬', false, ['lechuga americana', 'romana', 'ensalada']),
  estimated('comp-pepino', 'Pepino', 'Frutas y verduras', 'Verduras', 10.0, 'unidad', '🥒', false, ['ensalada', 'verdura']),
  estimated('comp-chile-dulce', 'Chile dulce', 'Frutas y verduras', 'Verduras', 9.0, 'unidad', '🫑', true, ['chiltoma', 'pimenton', 'verdura']),
  estimated('comp-ajo', 'Ajo', 'Frutas y verduras', 'Verduras', 18.0, 'cabeza', '🧄', false, ['dientes de ajo', 'condimento']),
  estimated('comp-brocoli', 'Brócoli', 'Frutas y verduras', 'Verduras', 32.0, 'libra', '🥦', false, ['verdura']),
  estimated('comp-coliflor', 'Coliflor', 'Frutas y verduras', 'Verduras', 35.0, 'unidad', '🥦', false, ['verdura']),
  estimated('comp-remolacha', 'Remolacha', 'Frutas y verduras', 'Verduras', 18.0, 'libra', '🥬', false, ['betabel', 'verdura']),
  estimated('comp-guisquil', 'Güisquil', 'Frutas y verduras', 'Verduras', 14.0, 'unidad', '🥒', false, ['chayote', 'pataste', 'verdura']),
  estimated('comp-pataste', 'Pataste', 'Frutas y verduras', 'Verduras', 14.0, 'unidad', '🥒', false, ['guisquil', 'verdura']),
  estimated('comp-cilantro', 'Cilantro', 'Frutas y verduras', 'Verduras', 10.0, 'manojo', '🌿', true, ['culantro', 'hierbas']),

  // Granos y legumbres (7)
  estimated('comp-arroz-precocido', 'Arroz precocido', 'Abarrotes', 'Granos y legumbres', 15.5, 'libra', '🍚', false, ['arroz', 'granos']),
  estimated('comp-arroz-integral', 'Arroz integral', 'Abarrotes', 'Granos y legumbres', 18.0, 'libra', '🍚', false, ['arroz', 'granos']),
  estimated('comp-lentejas', 'Lentejas', 'Abarrotes', 'Granos y legumbres', 26.0, 'libra', '🫘', false, ['lenteja', 'legumbres']),
  estimated('comp-garbanzos', 'Garbanzos', 'Abarrotes', 'Granos y legumbres', 28.0, 'libra', '🫘', false, ['legumbres']),
  estimated('comp-maiz', 'Maíz', 'Abarrotes', 'Granos y legumbres', 9.5, 'libra', '🌽', false, ['maiz blanco', 'granos']),
  estimated('comp-maicillo', 'Maicillo', 'Abarrotes', 'Granos y legumbres', 8.5, 'libra', '🌾', false, ['sorgo', 'granos']),
  estimated('comp-frijoles-negros', 'Frijoles negros', 'Abarrotes', 'Granos y legumbres', 27.5, 'libra', '🫘', false, ['frijoles', 'granos']),

  // Carnes (9)
  estimated('comp-carne-molida', 'Carne molida', 'Carnes y pescados', 'Carnes', 88.0, 'libra', '🥩', true, ['molida de res', 'carne']),
  estimated('comp-chuleta-cerdo', 'Chuleta de cerdo', 'Carnes y pescados', 'Carnes', 58.0, 'libra', '🍖', false, ['chuletas', 'cerdo']),
  estimated('comp-bistec-res', 'Bistec de res', 'Carnes y pescados', 'Carnes', 112.0, 'libra', '🥩', false, ['res', 'bistec']),
  estimated('comp-carne-asar', 'Carne para asar', 'Carnes y pescados', 'Carnes', 118.0, 'libra', '🥩', false, ['asado', 'res']),
  estimated('comp-pechuga-pollo', 'Pechuga de pollo', 'Carnes y pescados', 'Carnes', 62.0, 'libra', '🍗', true, ['pollo', 'filete de pechuga']),
  estimated('comp-muslos-pollo', 'Muslos de pollo', 'Carnes y pescados', 'Carnes', 36.0, 'libra', '🍗', false, ['pollo']),
  estimated('comp-alitas-pollo', 'Alitas de pollo', 'Carnes y pescados', 'Carnes', 48.0, 'libra', '🍗', false, ['pollo', 'alitas']),
  estimated('comp-higado', 'Hígado', 'Carnes y pescados', 'Carnes', 38.0, 'libra', '🥩', false, ['higado de res', 'carne']),
  estimated('comp-chorizo', 'Chorizo', 'Carnes y pescados', 'Carnes', 52.0, 'paquete 400 g', '🌭', true, ['embutido', 'chorizo criollo']),

  // Lácteos (9)
  estimated('comp-leche-deslactosada', 'Leche deslactosada', 'Lácteos', 'Lácteos', 36.0, '1000 ml', '🥛', true, ['leche', 'sin lactosa']),
  estimated('comp-leche-descremada', 'Leche descremada', 'Lácteos', 'Lácteos', 33.0, '1000 ml', '🥛', false, ['leche', 'light']),
  estimated('comp-leche-entera', 'Leche entera', 'Lácteos', 'Lácteos', 32.0, '1000 ml', '🥛', false, ['leche']),
  estimated('comp-yogur', 'Yogur', 'Lácteos', 'Lácteos', 48.0, '750 g', '🥣', true, ['yogurt']),
  estimated('comp-queso-crema', 'Queso crema', 'Lácteos', 'Lácteos', 54.0, '227 g', '🧀', false, ['queso']),
  estimated('comp-queso-mozzarella', 'Queso mozzarella', 'Lácteos', 'Lácteos', 92.0, 'libra', '🧀', false, ['queso', 'rallado']),
  estimated('comp-queso-amarillo', 'Queso amarillo', 'Lácteos', 'Lácteos', 58.0, 'paquete 200 g', '🧀', false, ['queso cheddar', 'queso americano']),
  estimated('comp-crema', 'Crema', 'Lácteos', 'Lácteos', 28.0, 'bolsa 454 g', '🥛', false, ['crema acida', 'mantequilla rala']),
  estimated('comp-leche-condensada', 'Leche condensada', 'Lácteos', 'Lácteos', 34.0, 'lata 397 g', '🥫', false, ['postre', 'leche']),

  // Panadería (7)
  estimated('comp-pan-frances', 'Pan francés', 'Panadería', 'Panadería', 24.0, 'bolsa 6 unidades', '🥖', true, ['bolillo', 'pan']),
  estimated('comp-pan-integral', 'Pan integral', 'Panadería', 'Panadería', 42.0, '540 g', '🍞', false, ['pan de molde']),
  estimated('comp-pan-hamburguesa', 'Pan para hamburguesa', 'Panadería', 'Panadería', 36.0, 'paquete 8 unidades', '🍔', false, ['pan']),
  estimated('comp-pan-hotdog', 'Pan para hot dog', 'Panadería', 'Panadería', 34.0, 'paquete 8 unidades', '🌭', false, ['pan']),
  estimated('comp-tortillas-harina', 'Tortillas de harina', 'Panadería', 'Panadería', 32.0, 'paquete 10 unidades', '🫓', true, ['tortillas', 'baleadas']),
  estimated('comp-galletas', 'Galletas', 'Panadería', 'Panadería', 26.0, 'paquete familiar', '🍪', true, ['galletas saladas', 'galletas dulces']),
  estimated('comp-pasteles', 'Pasteles', 'Panadería', 'Panadería', 110.0, 'unidad', '🍰', false, ['pastel', 'reposteria']),

  // Abarrotes (17)
  estimated('comp-harina-maiz', 'Harina de maíz', 'Abarrotes', 'Abarrotes', 22.0, '900 g', '🌾', true, ['maseca', 'tortillas']),
  estimated('comp-harina-trigo', 'Harina de trigo', 'Abarrotes', 'Abarrotes', 24.0, 'libra', '🌾', false, ['harina', 'reposteria']),
  estimated('comp-avena', 'Avena', 'Abarrotes', 'Abarrotes', 28.0, '400 g', '🥣', true, ['avena en hojuelas', 'mosh']),
  estimated('comp-cereal', 'Cereal', 'Abarrotes', 'Abarrotes', 78.0, 'caja 500 g', '🥣', true, ['hojuelas de maiz', 'desayuno']),
  estimated('comp-granola', 'Granola', 'Abarrotes', 'Abarrotes', 68.0, '400 g', '🥣', false, ['cereal', 'avena']),
  estimated('comp-atun', 'Atún', 'Abarrotes', 'Abarrotes', 29.0, 'lata 140 g', '🐟', true, ['atun en lata', 'enlatados']),
  estimated('comp-sardinas', 'Sardinas', 'Abarrotes', 'Abarrotes', 24.0, 'lata 425 g', '🐟', false, ['enlatados']),
  estimated('comp-mayonesa', 'Mayonesa', 'Abarrotes', 'Abarrotes', 48.0, 'frasco 400 g', '🫙', true, ['aderezo']),
  estimated('comp-mostaza', 'Mostaza', 'Abarrotes', 'Abarrotes', 29.0, 'frasco 227 g', '🫙', false, ['aderezo']),
  estimated('comp-ketchup', 'Kétchup', 'Abarrotes', 'Abarrotes', 38.0, 'frasco 400 g', '🍅', false, ['salsa de tomate', 'catsup']),
  estimated('comp-consome', 'Consomé', 'Abarrotes', 'Abarrotes', 32.0, 'frasco 227 g', '🧂', false, ['sazonador', 'pollo']),
  estimated('comp-sopas-instantaneas', 'Sopas instantáneas', 'Abarrotes', 'Abarrotes', 14.0, 'vaso 64 g', '🍜', false, ['sopa', 'ramen']),
  estimated('comp-cubitos-pollo', 'Cubitos de pollo', 'Abarrotes', 'Abarrotes', 24.0, 'caja 8 unidades', '🧂', false, ['caldo de pollo', 'consome']),
  estimated('comp-especias', 'Especias', 'Abarrotes', 'Abarrotes', 18.0, 'sobre 50 g', '🌿', false, ['pimienta', 'comino', 'oregano', 'condimentos']),
  estimated('comp-vinagre', 'Vinagre', 'Abarrotes', 'Abarrotes', 22.0, '500 ml', '🍾', false, ['vinagre blanco']),
  estimated('comp-miel', 'Miel', 'Abarrotes', 'Abarrotes', 85.0, 'frasco 350 g', '🍯', false, ['miel de abeja']),
  estimated('comp-mermelada', 'Mermelada', 'Abarrotes', 'Abarrotes', 46.0, 'frasco 340 g', '🍓', false, ['jalea', 'fresa']),

  // Bebidas (8)
  estimated('comp-agua-embotellada', 'Agua embotellada', 'Bebidas', 'Bebidas', 15.0, 'botella 600 ml', '💧', true, ['agua', 'agua pura']),
  estimated('comp-agua-bolsa', 'Agua en bolsa', 'Bebidas', 'Bebidas', 28.0, 'fardo 24 bolsas', '💧', false, ['agua']),
  estimated('comp-refrescos', 'Refrescos', 'Bebidas', 'Bebidas', 48.0, 'botella 2 L', '🥤', true, ['gaseosa', 'soda', 'cola']),
  estimated('comp-jugos', 'Jugos', 'Bebidas', 'Bebidas', 32.0, '1000 ml', '🧃', false, ['jugo', 'nectar']),
  estimated('comp-bebidas-naturales', 'Bebidas naturales', 'Bebidas', 'Bebidas', 25.0, '500 ml', '🍹', false, ['fresco natural', 'horchata', 'tamarindo']),
  estimated('comp-cafe-instantaneo', 'Café instantáneo', 'Bebidas', 'Bebidas', 89.0, 'frasco 170 g', '☕', false, ['cafe', 'nescafe']),
  estimated('comp-chocolate-polvo', 'Chocolate en polvo', 'Bebidas', 'Bebidas', 64.0, '400 g', '🍫', false, ['cocoa', 'leche chocolatada']),
  estimated('comp-te', 'Té', 'Bebidas', 'Bebidas', 35.0, 'caja 25 bolsitas', '🫖', false, ['te negro', 'manzanilla', 'infusion']),

  // Congelados (5)
  estimated('comp-vegetales-congelados', 'Vegetales congelados', 'Frutas y verduras', 'Congelados', 48.0, 'bolsa 454 g', '🥦', true, ['congelados', 'verduras congeladas', 'mixtos']),
  estimated('comp-papas-fritas-congeladas', 'Papas fritas congeladas', 'Otros', 'Congelados', 68.0, 'bolsa 1 kg', '🍟', false, ['congelados', 'papas']),
  estimated('comp-helados', 'Helados', 'Lácteos', 'Congelados', 95.0, 'envase 1 L', '🍨', false, ['congelados', 'nieve', 'postre']),
  estimated('comp-nuggets', 'Nuggets', 'Carnes y pescados', 'Congelados', 79.0, 'bolsa 500 g', '🍗', true, ['congelados', 'pollo', 'nuggets de pollo']),
  estimated('comp-pollo-congelado', 'Pollo congelado', 'Carnes y pescados', 'Congelados', 42.0, 'libra', '🍗', false, ['congelados', 'pollo']),

  // Limpieza del hogar (10)
  estimated('comp-detergente-polvo', 'Detergente en polvo', 'Limpieza del hogar', 'Limpieza del hogar', 62.0, 'bolsa 1 kg', '🫧', true, ['detergente', 'ropa']),
  estimated('comp-detergente-liquido', 'Detergente líquido', 'Limpieza del hogar', 'Limpieza del hogar', 98.0, 'botella 1 L', '🫧', false, ['detergente', 'ropa']),
  estimated('comp-jabon-lavar', 'Jabón para lavar', 'Limpieza del hogar', 'Limpieza del hogar', 22.0, 'barra', '🧼', false, ['jabon de bola', 'ropa']),
  estimated('comp-cloro', 'Cloro', 'Limpieza del hogar', 'Limpieza del hogar', 29.0, 'botella 1 L', '🧴', true, ['blanqueador', 'lejia']),
  estimated('comp-desinfectante', 'Desinfectante', 'Limpieza del hogar', 'Limpieza del hogar', 44.0, 'botella 1 L', '🧽', true, ['aromatizante', 'limpieza']),
  estimated('comp-suavizante', 'Suavizante', 'Limpieza del hogar', 'Limpieza del hogar', 54.0, 'botella 900 ml', '🌸', false, ['suavitel', 'ropa']),
  estimated('comp-lavaplatos', 'Lavaplatos', 'Limpieza del hogar', 'Limpieza del hogar', 39.0, '500 ml', '🍽️', true, ['jabon de platos', 'trastes']),
  estimated('comp-esponjas', 'Esponjas', 'Limpieza del hogar', 'Limpieza del hogar', 24.0, 'paquete 3 unidades', '🧽', false, ['fibra', 'cocina']),
  estimated('comp-bolsas-basura', 'Bolsas de basura', 'Limpieza del hogar', 'Limpieza del hogar', 42.0, 'rollo 15 unidades', '🗑️', true, ['bolsas', 'basura']),
  estimated('comp-limpiador-pisos', 'Limpiador de pisos', 'Limpieza del hogar', 'Limpieza del hogar', 48.0, 'botella 1 L', '🧹', false, ['pisos', 'trapeador']),

  // Higiene personal (9)
  estimated('comp-jabon-bano', 'Jabón de baño', 'Higiene personal', 'Higiene personal', 24.0, 'barra 110 g', '🧼', true, ['jabon corporal', 'tocador']),
  estimated('comp-shampoo', 'Shampoo', 'Higiene personal', 'Higiene personal', 92.0, 'botella 400 ml', '🧴', true, ['champu', 'cabello']),
  estimated('comp-acondicionador', 'Acondicionador', 'Higiene personal', 'Higiene personal', 94.0, 'botella 400 ml', '🧴', false, ['cabello', 'balsamo']),
  estimated('comp-pasta-dental', 'Pasta dental', 'Higiene personal', 'Higiene personal', 46.0, 'tubo 100 ml', '🪥', true, ['crema dental', 'dientes']),
  estimated('comp-cepillos-dientes', 'Cepillos de dientes', 'Higiene personal', 'Higiene personal', 38.0, 'paquete 2 unidades', '🪥', false, ['cepillo dental']),
  estimated('comp-papel-higienico', 'Papel higiénico', 'Higiene personal', 'Higiene personal', 68.0, 'paquete 4 rollos', '🧻', true, ['papel de bano', 'papel sanitario']),
  estimated('comp-desodorante', 'Desodorante', 'Higiene personal', 'Higiene personal', 78.0, 'unidad 50 g', '🧴', true, ['antitranspirante']),
  estimated('comp-crema-corporal', 'Crema corporal', 'Higiene personal', 'Higiene personal', 96.0, 'botella 400 ml', '🧴', false, ['locion', 'piel']),
  estimated('comp-toallas-sanitarias', 'Toallas sanitarias', 'Higiene personal', 'Higiene personal', 45.0, 'paquete 10 unidades', '🩹', false, ['higiene femenina']),
];

function normalizeNameKey(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function mergeCatalogEntries(stored: unknown): CatalogProduct[] {
  const byId = new Map<string, CatalogProduct>();
  for (const item of DEFAULT_HONDURAS_CATALOG) {
    byId.set(item.id, item);
  }

  if (Array.isArray(stored)) {
    for (const raw of stored) {
      if (!raw || typeof raw !== 'object') continue;
      const entry = raw as Partial<CatalogProduct>;
      if (typeof entry.id !== 'string' || typeof entry.name !== 'string' || !entry.name.trim()) {
        continue;
      }

      const defaultItem = byId.get(entry.id);
      if (defaultItem) {
        // Preservar modificaciones de precio hechas por el usuario sobre productos existentes
        if (
          entry.userModifiedPrice &&
          typeof entry.referencePriceHnl === 'number' &&
          Number.isFinite(entry.referencePriceHnl) &&
          entry.referencePriceHnl >= 0
        ) {
          byId.set(entry.id, {
            ...defaultItem,
            referencePriceHnl: roundCurrency(entry.referencePriceHnl),
            unit:
              typeof entry.unit === 'string' && entry.unit.trim()
                ? entry.unit.trim()
                : defaultItem.unit,
            priceReferenceDate:
              typeof entry.priceReferenceDate === 'string' && entry.priceReferenceDate
                ? entry.priceReferenceDate
                : getTodayIsoDate(),
            priceStatus: 'estimated',
            userModifiedPrice: true,
          });
        }
      } else if (entry.isCustom) {
        // Conservar productos personalizados agregados manualmente
        const normalizedCategory = normalizeProductCategory(entry.category);
        byId.set(entry.id, {
          id: entry.id,
          name: entry.name.trim(),
          category: normalizedCategory,
          catalogSection:
            typeof entry.catalogSection === 'string' && entry.catalogSection.trim()
              ? entry.catalogSection.trim()
              : normalizedCategory,
          referencePriceHnl:
            typeof entry.referencePriceHnl === 'number' &&
            Number.isFinite(entry.referencePriceHnl) &&
            entry.referencePriceHnl >= 0
              ? roundCurrency(entry.referencePriceHnl)
              : 0,
          unit:
            typeof entry.unit === 'string' && entry.unit.trim()
              ? entry.unit.trim()
              : 'unidad',
          priceReferenceDate:
            typeof entry.priceReferenceDate === 'string' && entry.priceReferenceDate
              ? entry.priceReferenceDate
              : getTodayIsoDate(),
          priceStatus: 'estimated',
          isOfficialBasicBasket: false,
          isCustom: true,
          userModifiedPrice: Boolean(entry.userModifiedPrice),
          emoji: typeof entry.emoji === 'string' && entry.emoji ? entry.emoji : '🛒',
          recommended: false,
          keywords: Array.isArray(entry.keywords) ? entry.keywords : undefined,
        });
      }
    }
  }

  return Array.from(byId.values());
}

function persistCatalog(catalog: readonly CatalogProduct[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(catalog));
  } catch {
    // Ignorar errores de cuota de almacenamiento local
  }
}

export function loadHondurasCatalog(): CatalogProduct[] {
  if (typeof window === 'undefined') {
    return [...DEFAULT_HONDURAS_CATALOG];
  }

  try {
    const rawV2 = window.localStorage.getItem(CATALOG_STORAGE_KEY);
    if (rawV2) {
      const merged = mergeCatalogEntries(JSON.parse(rawV2));
      persistCatalog(merged);
      return merged;
    }

    // Migrar productos personalizados previos de v1 si existieran
    const rawV1 = window.localStorage.getItem(LEGACY_CATALOG_STORAGE_KEY);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1);
      const customFromV1 = Array.isArray(parsedV1)
        ? parsedV1
            .filter(
              (item): item is { id?: string; name?: string; category?: string; emoji?: string } =>
                Boolean(item) &&
                typeof item === 'object' &&
                typeof item.id === 'string' &&
                item.id.startsWith('custom-') &&
                typeof item.name === 'string'
            )
            .map((item) => ({
              ...item,
              isCustom: true,
              referencePriceHnl: 0,
              unit: 'unidad',
              priceReferenceDate: getTodayIsoDate(),
              priceStatus: 'estimated' as const,
            }))
        : [];
      const merged = mergeCatalogEntries(customFromV1);
      persistCatalog(merged);
      return merged;
    }

    const initial = [...DEFAULT_HONDURAS_CATALOG];
    persistCatalog(initial);
    return initial;
  } catch {
    return [...DEFAULT_HONDURAS_CATALOG];
  }
}

export function saveCustomCatalogProduct(input: {
  name: string;
  category: ProductCategory;
  unitPrice: number;
  unit: string;
}): CatalogProduct[] {
  const cleanName = input.name.trim();
  if (!cleanName) return loadHondurasCatalog();

  const current = loadHondurasCatalog();
  const targetKey = normalizeNameKey(cleanName);
  const existing = current.find((entry) => normalizeNameKey(entry.name) === targetKey);
  const cleanPrice =
    Number.isFinite(input.unitPrice) && input.unitPrice >= 0
      ? roundCurrency(input.unitPrice)
      : 0;
  const cleanUnit = input.unit.trim() || 'unidad';
  const today = getTodayIsoDate();

  if (existing) {
    // Si ya existe y el usuario indicó un precio o presentación distinta, actualizar su referencia
    if (
      (cleanPrice > 0 && cleanPrice !== existing.referencePriceHnl) ||
      (input.unit.trim() && cleanUnit !== existing.unit)
    ) {
      const updated = current.map((entry) =>
        entry.id === existing.id
          ? {
              ...entry,
              referencePriceHnl: cleanPrice > 0 ? cleanPrice : entry.referencePriceHnl,
              unit: input.unit.trim() ? cleanUnit : entry.unit,
              priceReferenceDate: today,
              priceStatus: 'estimated' as const,
              userModifiedPrice: true,
            }
          : entry
      );
      persistCatalog(updated);
      return updated;
    }
    return current;
  }

  const next: CatalogProduct[] = [
    ...current,
    {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      category: input.category,
      catalogSection: input.category,
      referencePriceHnl: cleanPrice,
      unit: cleanUnit,
      priceReferenceDate: today,
      priceStatus: 'estimated',
      isOfficialBasicBasket: false,
      isCustom: true,
      userModifiedPrice: true,
      emoji: '🛒',
      recommended: false,
    },
  ];

  persistCatalog(next);
  return next;
}

export function updateCatalogProductPrice(
  nameOrId: string,
  nextPriceHnl: number,
  nextUnit?: string
): CatalogProduct[] {
  const current = loadHondurasCatalog();
  if (!Number.isFinite(nextPriceHnl) || nextPriceHnl <= 0) {
    return current;
  }
  const cleanPrice = roundCurrency(nextPriceHnl);
  const targetKey = normalizeNameKey(nameOrId);
  const today = getTodayIsoDate();

  let changed = false;
  const next = current.map((entry) => {
    const matches = entry.id === nameOrId || normalizeNameKey(entry.name) === targetKey;
    if (!matches) return entry;

    const cleanUnit = nextUnit?.trim();
    if (
      entry.referencePriceHnl === cleanPrice &&
      (!cleanUnit || cleanUnit === entry.unit)
    ) {
      return entry;
    }
    changed = true;
    return {
      ...entry,
      referencePriceHnl: cleanPrice,
      unit: cleanUnit || entry.unit,
      priceReferenceDate: today,
      priceStatus: 'estimated' as const,
      userModifiedPrice: true,
    };
  });

  if (changed) {
    persistCatalog(next);
  }
  return next;
}
