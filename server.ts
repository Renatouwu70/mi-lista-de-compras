import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { ShoppingItem } from './src/types/shopping.ts';
import type {
  HonduranCityId,
  OfferCategoryFilter,
  OfferSortMode,
  SupermarketId,
} from './src/types/offers.ts';
import {
  analyzeShoppingListInHonduras,
  searchHondurasOffers,
} from './src/server/hondurasOffersEngine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '200kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/offers/search', async (req, res) => {
    try {
      const query = typeof req.query.q === 'string' ? req.query.q : '';
      const city = (typeof req.query.city === 'string' ? req.query.city : 'tegucigalpa') as HonduranCityId;
      const category = (
        typeof req.query.category === 'string' ? req.query.category : 'todas'
      ) as OfferCategoryFilter;
      const supermarket = (
        typeof req.query.supermarket === 'string' ? req.query.supermarket : 'todas'
      ) as SupermarketId | 'todas';
      const sort = (
        typeof req.query.sort === 'string' ? req.query.sort : 'relevance'
      ) as OfferSortMode;
      const onlyDiscounts = req.query.onlyDiscounts === 'true' || req.query.onlyDiscounts === '1';

      const result = await searchHondurasOffers({
        query,
        city,
        category,
        supermarket,
        sort,
        onlyDiscounts,
      });

      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Error al consultar ofertas';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/offers/analyze-list', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        listId?: unknown;
        listName?: unknown;
        city?: unknown;
        items?: unknown;
      };

      const listId = typeof body.listId === 'string' ? body.listId.trim() : '';
      const listName = typeof body.listName === 'string' ? body.listName.trim() : 'Lista de compras';
      const city = (typeof body.city === 'string' ? body.city : 'tegucigalpa') as HonduranCityId;

      if (!listId || !Array.isArray(body.items)) {
        res.status(400).json({ error: 'Solicitud inválida: falta la lista o sus productos.' });
        return;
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
        res.status(400).json({ error: 'La lista seleccionada no tiene productos para analizar.' });
        return;
      }

      const result = await analyzeShoppingListInHonduras({
        listId,
        listName,
        city,
        items: safeItems,
      });

      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Error al analizar la lista';
      res.status(500).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mi Lista de Compras server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
