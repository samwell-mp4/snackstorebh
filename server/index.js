import express from 'express';
import { MercadoPagoConfig, Preference, Payment } from 'mercadopago';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { pool, isConnected, lastConnectionError, initDatabase, onDatabaseConnected } from './db.js';
import { perfumes } from '../src/perfumesData.js';
import whatsappService from './services/whatsappService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();

const MP_ACCESS_TOKEN = (process.env.MP_ACCESS_TOKEN || 'APP_USR-5036655496698585-091610-a7c9ac726f77bf2228c27724e723cf63-3401326592').trim();
const mpClient = new MercadoPagoConfig({ accessToken: MP_ACCESS_TOKEN });
const PORT = process.env.PORT || 3001;

// Ensure uploads folder exists
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Serve static assets
app.use('/uploads', express.static(uploadsDir));
app.use('/perfumes', express.static(path.join(__dirname, '../public/perfumes')));
app.use(express.static(path.join(__dirname, '../public')));
app.use(express.static(path.join(__dirname, '../dist')));

// Helper to calculate default logistics configuration when missing
export function getDefaultLogistics(price, stock) {
  const basePrice = parseFloat(price) || 69.90;
  const progPrice = Math.max(10, Math.round((basePrice * 0.88) * 10) / 10);
  const econPrice = Math.max(10, Math.round((basePrice * 0.78) * 10) / 10);

  return {
    expresso: {
      active: (stock !== undefined ? stock > 0 : true),
      price: basePrice,
      stock: parseInt(stock) || 0,
      lead_time: 'Entrega expressa em 1 a 6 horas em BH e Região',
      label: 'Expresso',
      badge: '⚡ EXPRESSO (1 A 6 HORAS)'
    },
    programado_7: {
      active: true,
      price: progPrice,
      stock: null,
      lead_time: 'Até 7 dias úteis',
      label: 'Programado',
      badge: '📦 PROGRAMADO'
    },
    economico_15: {
      active: true,
      price: econPrice,
      stock: null,
      lead_time: 'Até 15 dias úteis',
      label: 'Econômico',
      badge: '💰 ECONÔMICO'
    }
  };
}

// Helper to normalize product structure
function normalizeProduct(p) {
  const images = Array.isArray(p.images) && p.images.length > 0 
    ? p.images 
    : (p.image ? [p.image] : ['/perfumes/200.webp']);
  const mainImage = images[0] || p.image || '/perfumes/200.webp';
  
  const currentStock = Math.max(0, parseInt(p.stock, 10) || 0);

  let logisticsConfig = null;
  if (p.logistics_config) {
    if (typeof p.logistics_config === 'string') {
      try { logisticsConfig = JSON.parse(p.logistics_config); } catch (e) { logisticsConfig = null; }
    } else if (typeof p.logistics_config === 'object') {
      logisticsConfig = { ...p.logistics_config };
    }
  }
  if (!logisticsConfig || !logisticsConfig.expresso) {
    logisticsConfig = getDefaultLogistics(p.price, currentStock);
  } else {
    // Reconcile Expresso availability with actual stock:
    // If stock is 0, Expresso CANNOT be active for delivery!
    if (currentStock <= 0) {
      logisticsConfig.expresso = {
        ...logisticsConfig.expresso,
        active: false,
        stock: 0
      };
    } else if (logisticsConfig.expresso.stock === undefined || logisticsConfig.expresso.stock === null) {
      logisticsConfig.expresso.stock = currentStock;
    }
  }

  return {
    id: p.id,
    code: p.code,
    name: p.name,
    brand: p.brand || 'Brand Collection',
    volume: p.volume || '25ml',
    price: parseFloat(p.price) || 0,
    wholesale_price: (p.wholesale_price !== undefined && p.wholesale_price !== null) ? parseFloat(p.wholesale_price) : Math.round(((parseFloat(p.price) || 0) * 0.72) * 10) / 10,
    cost_price: p.cost_price !== undefined ? parseFloat(p.cost_price) : Math.round((parseFloat(p.price) || 0) * 0.45 * 100) / 100,
    stock: currentStock,
    min_stock: parseInt(p.min_stock, 10) || 5,
    gender: p.gender || 'Unissex',
    image: mainImage,
    images: images,
    tags: Array.isArray(p.tags) ? p.tags : [],
    description: p.description || '',
    longDescription: p.long_description || p.longDescription || p.description || '',
    olfactoryFamily: p.olfactory_family || p.olfactoryFamily || '',
    inspiredBy: p.inspired_by || p.inspiredBy || '',
    notes: Array.isArray(p.notes) ? p.notes : [],
    slug: p.slug || (p.name ? p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') : p.code),
    categorySlugs: Array.isArray(p.category_slugs) ? p.category_slugs : (Array.isArray(p.categorySlugs) ? p.categorySlugs : ['mini-perfumes-25ml']),
    is_active: p.is_active !== undefined ? p.is_active : true,
    logistics_config: logisticsConfig,
    logistics_updated_at: p.logistics_updated_at || p.updated_at || new Date().toISOString(),
    logistics_updated_by: p.logistics_updated_by || 'Sistema',
    created_at: p.created_at || new Date().toISOString()
  };
}

// In-memory / cache fallback in case postgres is offline or connecting
let memoryStore = {
  products: [...perfumes.map(normalizeProduct)],
  categories: [
    { id: 1, name: 'Todos os Perfumes', slug: 'mini-perfumes-25ml', description: 'Coleção completa de miniaturas de perfumes importados 25ml' },
    { id: 2, name: 'Brand Collection', slug: 'brand-collection', description: 'Fragrâncias de alta fixação inspiradas nos perfumes mais famosos do mundo' },
    { id: 3, name: 'Arabic Collection', slug: 'perfumes-arabes', description: 'Perfumes árabes originais Lattafa, Armaf, Afnan e mais' },
    { id: 4, name: 'Femininos', slug: 'perfumes-femininos', description: 'Mini perfumes importados para mulheres elegantes e marcantes' },
    { id: 5, name: 'Masculinos', slug: 'perfumes-masculinos', description: 'Miniaturas masculinas com notas marcantes e imponentes' },
    { id: 6, name: 'Unissex', slug: 'mini-perfumes-unissex', description: 'Fragrâncias compartilháveis sofisticadas' },
    { id: 7, name: 'Para Presente', slug: 'mini-perfumes-para-presente', description: 'Opções ideais de perfumes para presentear' },
    { id: 8, name: 'Em BH', slug: 'mini-perfumes-em-bh', description: 'Miniaturas com pronta entrega e frete rápido em BH' },
    { id: 9, name: 'Coleção Nova', slug: 'colecao-nova', description: 'Nova coleção 2026 com fotos autorais exclusivas, alta fixação e catálogo premium Snack Store BH' }
  ],
  tags: [
    { id: 1, name: 'Mais Vendido', slug: 'mais-vendido' },
    { id: 2, name: 'Lançamento', slug: 'lancamento' },
    { id: 3, name: 'Novidade', slug: 'novidade' },
    { id: 4, name: 'Fixação 12h', slug: 'fixacao-12h' },
    { id: 5, name: 'Importado Original', slug: 'importado-original' },
    { id: 6, name: 'Promoção', slug: 'promocao' },
    { id: 7, name: 'Pronta Entrega', slug: 'pronta-entrega' },
    { id: 8, name: 'Exclusivo', slug: 'exclusivo' },
    { id: 9, name: 'Coleção Nova', slug: 'colecao-nova' },
    { id: 10, name: 'Fotos Autorais', slug: 'fotos-autorais' }
  ],
  users: [
    { id: 1, name: 'Administrador Snack Store', username: 'admin', email: 'admin@snackstorebh.com.br', password_hash: 'Samuca824655!', role: 'admin', phone: '553175650503', status: 'ativo', created_at: new Date().toISOString() },
    { id: 2, name: 'Gerente de Operações', username: 'gerente', email: 'gerente@snackstorebh.com.br', password_hash: 'gerente123', role: 'gerente', phone: '553175650503', status: 'ativo', created_at: new Date().toISOString() },
    { id: 3, name: 'Lucas Comprador', username: 'cliente', email: 'cliente@snackstorebh.com.br', password_hash: 'cliente123', role: 'comprador', phone: '5531988776655', status: 'ativo', created_at: new Date().toISOString() }
  ],
  recipients: [
    {
      id: 1,
      owner_user_id: 1,
      name: 'Maria Silva Oliveira',
      phone: '5531998877665',
      zipcode: '30130-100',
      street: 'Avenida Afonso Pena',
      number: '1500',
      complement: 'Apt 402',
      district: 'Centro',
      city: 'Belo Horizonte',
      state: 'MG',
      reference: 'Portaria 24 horas',
      created_at: new Date().toISOString()
    }
  ],
  shipments: [
    {
      id: 1,
      shipment_number: 'SHP-9021-01',
      order_id: 1,
      customer_id: 3,
      recipient_id: 1,
      recipient_name: 'Lucas Comprador',
      recipient_phone: '5531988776655',
      recipient_address: 'Rua da Bahia, 1200 - Lourdes, Belo Horizonte - MG',
      logistics_mode: 'EXPRESSO',
      status: 'separacao',
      estimated_delivery: 'Entrega rápida em BH e Região',
      tracking_code: null,
      neutral_packing: false,
      notes: 'Entregar até 18h no condomínio.',
      items_json: [
        { code: 'A001', name: 'Perfume Lattafa Asad 25ml', price: 79.90, quantity: 2, volume: '25ml', logistics_mode: 'EXPRESSO' },
        { code: 'A002', name: 'Perfume Lattafa Yara 25ml', price: 79.90, quantity: 1, volume: '25ml', logistics_mode: 'EXPRESSO' }
      ],
      created_at: new Date(Date.now() - 3600000 * 4).toISOString(),
      updated_at: new Date().toISOString()
    }
  ],
  logistics_settings: {
    logistics_modes_enabled: true,
    multi_recipient_shipping_enabled: true,
    expresso: { enabled: true, label: 'Expresso', lead_time: 'Entrega rápida em BH e Região', badge: '⚡ EXPRESSO' },
    programado_7: { enabled: true, label: 'Programado', lead_time: 'Até 7 dias úteis', badge: '📦 PROGRAMADO' },
    economico_15: { enabled: true, label: 'Econômico', lead_time: 'Até 15 dias úteis', badge: '💰 ECONÔMICO' },
    multi_recipient_min_units: 5,
    max_recipients_5_9: 2,
    max_recipients_10_19: 4,
    max_recipients_20_plus: 8,
    neutral_packing_allowed: true
  },
  orders: [
    {
      id: 1,
      order_number: 'SNK-9021',
      customer_id: 3,
      customer_name: 'Lucas Comprador',
      customer_email: 'cliente@snackstorebh.com.br',
      customer_phone: '5531988776655',
      customer_address: 'Rua da Bahia, 1200 - Lourdes, Belo Horizonte - MG',
      items_json: [
        { code: 'A001', name: 'Perfume Lattafa Asad 25ml', price: 79.90, cost_price: 38.00, quantity: 2, volume: '25ml', logistics_mode: 'EXPRESSO' },
        { code: 'A002', name: 'Perfume Lattafa Yara 25ml', price: 79.90, cost_price: 38.00, quantity: 1, volume: '25ml', logistics_mode: 'EXPRESSO' }
      ],
      total_amount: 239.70,
      cost_amount: 114.00,
      status: 'pago',
      payment_method: 'Pix',
      notes: 'Entregar até 18h no condomínio.',
      fulfillment_mode: 'single',
      recipient_count: 1,
      neutral_packing: false,
      created_at: new Date(Date.now() - 3600000 * 4).toISOString()
    }
  ],
  transactions: [
    { id: 1, type: 'receita', category: 'Venda de Pedido', amount: 239.70, description: 'Pedido SNK-9021', payment_method: 'Pix', created_at: new Date(Date.now() - 3600000 * 4).toISOString() }
  ]
};

const CATALOG_SYNC_VERSION = '2026_v10_atacado_stock_sync';

// Seed / sync catalog into PostgreSQL when empty or when CATALOG_SYNC_VERSION changes
async function syncCatalogToDatabase(force = false) {
  if (!isConnected) return { synced: false, reason: 'DB offline' };
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key VARCHAR(100) PRIMARY KEY,
        value TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const countRes = await pool.query('SELECT count(*) FROM products');
    const isEmpty = parseInt(countRes.rows[0].count, 10) === 0;
    const verRes = await pool.query("SELECT value FROM app_settings WHERE key = 'catalog_sync_version' LIMIT 1");
    const currentVersion = verRes.rows[0]?.value || null;

    if (!force && !isEmpty && currentVersion === CATALOG_SYNC_VERSION) {
      return { synced: false, reason: 'Already up to date', version: currentVersion };
    }

    console.log(`📦 Sincronizando catálogo (${perfumes.length} produtos) com PostgreSQL (versão ${CATALOG_SYNC_VERSION})...`);
    const activeCodes = [];

    for (const p of perfumes) {
      const norm = normalizeProduct(p);
      activeCodes.push(norm.code);

      // Avoid unique slug collision if another code previously held this slug
      await pool.query(
        'UPDATE products SET slug = code || \'-legacy-\' || id WHERE slug = $1 AND code <> $2',
        [norm.slug, norm.code]
      );

      await pool.query(`
        INSERT INTO products (
          code, name, brand, volume, price, wholesale_price, cost_price, stock, min_stock, gender,
          image, images, tags, description, long_description, olfactory_family, inspired_by,
          notes, slug, category_slugs, is_active
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
        ON CONFLICT (code) DO UPDATE SET
          name = EXCLUDED.name,
          brand = EXCLUDED.brand,
          volume = EXCLUDED.volume,
          price = EXCLUDED.price,
          wholesale_price = EXCLUDED.wholesale_price,
          cost_price = EXCLUDED.cost_price,
          stock = EXCLUDED.stock,
          min_stock = EXCLUDED.min_stock,
          gender = EXCLUDED.gender,
          image = CASE
            WHEN products.image LIKE '/api/media/%' OR products.image LIKE '/uploads/%' THEN products.image
            ELSE EXCLUDED.image
          END,
          images = CASE
            WHEN products.image LIKE '/api/media/%' OR products.image LIKE '/uploads/%' THEN products.images
            ELSE EXCLUDED.images
          END,
          tags = EXCLUDED.tags,
          description = EXCLUDED.description,
          long_description = EXCLUDED.long_description,
          olfactory_family = EXCLUDED.olfactory_family,
          inspired_by = EXCLUDED.inspired_by,
          notes = EXCLUDED.notes,
          slug = EXCLUDED.slug,
          category_slugs = EXCLUDED.category_slugs,
          is_active = EXCLUDED.is_active,
          updated_at = CURRENT_TIMESTAMP
      `, [
        norm.code, norm.name, norm.brand, norm.volume, norm.price, norm.wholesale_price, norm.cost_price,
        norm.stock, norm.min_stock, norm.gender, norm.image, norm.images, norm.tags,
        norm.description, norm.longDescription, norm.olfactoryFamily, norm.inspiredBy,
        norm.notes, norm.slug, norm.categorySlugs, norm.is_active
      ]);
    }

    // Hide any legacy products in PostgreSQL that are not in the synced catalog
    if (activeCodes.length > 0) {
      await pool.query(
        'UPDATE products SET is_active = false, stock = 0, updated_at = CURRENT_TIMESTAMP WHERE NOT (code = ANY($1))',
        [activeCodes]
      );
    }

    await pool.query(`
      INSERT INTO app_settings (key, value, updated_at)
      VALUES ('catalog_sync_version', $1, CURRENT_TIMESTAMP)
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP
    `, [CATALOG_SYNC_VERSION]);

    const refreshed = await pool.query('SELECT * FROM products ORDER BY id DESC');
    memoryStore.products = refreshed.rows.map(normalizeProduct);
    console.log(`✨ Catálogo sincronizado com sucesso no PostgreSQL! Total: ${memoryStore.products.length} produtos.`);
    return { synced: true, total: memoryStore.products.length, version: CATALOG_SYNC_VERSION };
  } catch (err) {
    console.warn('⚠️ Erro ao sincronizar produtos no PG:', err.message);
    return { synced: false, error: err.message };
  }
}

// Initialize DB and sync (also re-sync if DB connects after startup)
onDatabaseConnected(() => {
  syncCatalogToDatabase(false);
});
initDatabase().then((res) => {
  if (res?.success) syncCatalogToDatabase(false);
});

// Health and DB status
app.get('/api/status/db', async (req, res) => {
  try {
    if (isConnected) {
      const result = await pool.query('SELECT NOW() as now, current_database() as db, version() as ver');
      return res.json({
        connected: true,
        database: result.rows[0].db,
        serverTime: result.rows[0].now,
        host: 'var_hub_storegress:5432',
        url: 'postgres://storegress:***@var_hub_storegress:5432/storegress?sslmode=disable',
        mode: 'PostgreSQL Direct'
      });
    } else {
      return res.json({
        connected: false,
        host: 'var_hub_storegress:5432',
        url: 'postgres://storegress:***@var_hub_storegress:5432/storegress?sslmode=disable',
        error: lastConnectionError || 'PostgreSQL host var_hub_storegress acessível internamente na rede do servidor Docker.',
        mode: 'Híbrido Resiliente (Sincronizado)'
      });
    }
  } catch (err) {
    return res.json({
      connected: false,
      error: err.message,
      mode: 'Híbrido Resiliente (Sincronizado)'
    });
  }
});

// ==========================================
// PRODUCTS API (FULL CRUD & SYNC)
// ==========================================

app.post('/api/products/sync-catalog', async (req, res) => {
  const result = await syncCatalogToDatabase(true);
  res.json(result);
});

// Get all products
app.get('/api/products', async (req, res) => {
  if (isConnected) {
    try {
      const result = await pool.query('SELECT * FROM products ORDER BY id DESC');
      if (result.rows && result.rows.length > 0) {
        const products = result.rows.map(normalizeProduct);
        memoryStore.products = products; // sync cache
        return res.json(products);
      }
    } catch (e) {
      console.warn('DB error on get products, using memoryStore:', e.message);
    }
  }
  return res.json(memoryStore.products);
});

// Get product by slug or code
app.get('/api/products/:identifier', async (req, res) => {
  const { identifier } = req.params;
  if (isConnected) {
    try {
      const result = await pool.query('SELECT * FROM products WHERE code = $1 OR slug = $1 LIMIT 1', [identifier]);
      if (result.rows.length > 0) {
        return res.json(normalizeProduct(result.rows[0]));
      }
    } catch (e) {
      console.warn('DB error on get product identifier:', e.message);
    }
  }

  const found = memoryStore.products.find(p => p.code === identifier || p.slug === identifier);
  if (found) return res.json(found);
  return res.status(404).json({ error: 'Produto não encontrado' });
});

// Create new product
app.post('/api/products', async (req, res) => {
  const raw = req.body;
  if (!raw.name) {
    return res.status(400).json({ error: 'Nome do produto é obrigatório.' });
  }

  const code = raw.code || 'SKU-' + Math.floor(1000 + Math.random() * 9000);
  const slug = raw.slug || raw.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const images = Array.isArray(raw.images) && raw.images.length > 0 ? raw.images : (raw.image ? [raw.image] : ['/perfumes/200.webp']);
  const mainImage = images[0] || raw.image || '/perfumes/200.webp';
  const tags = Array.isArray(raw.tags) ? raw.tags : [];
  const categorySlugs = Array.isArray(raw.categorySlugs) ? raw.categorySlugs : ['mini-perfumes-25ml'];

  const norm = normalizeProduct({
    ...raw,
    code,
    slug,
    image: mainImage,
    images,
    tags,
    category_slugs: categorySlugs
  });

  if (isConnected) {
    try {
      const insert = await pool.query(`
        INSERT INTO products (code, name, brand, volume, price, wholesale_price, cost_price, stock, min_stock, gender, image, images, tags, description, long_description, olfactory_family, inspired_by, notes, slug, category_slugs, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
        RETURNING *
      `, [
        norm.code, norm.name, norm.brand, norm.volume, norm.price, norm.wholesale_price, norm.cost_price, norm.stock, norm.min_stock,
        norm.gender, norm.image, norm.images, norm.tags, norm.description, norm.longDescription,
        norm.olfactoryFamily, norm.inspiredBy, norm.notes, norm.slug, norm.categorySlugs, norm.is_active
      ]);
      const created = normalizeProduct(insert.rows[0]);
      memoryStore.products.unshift(created);
      return res.status(201).json(created);
    } catch (e) {
      console.warn('DB error inserting product, saving to memoryStore:', e.message);
    }
  }

  norm.id = Date.now();
  memoryStore.products.unshift(norm);
  return res.status(201).json(norm);
});

// Update product
app.put('/api/products/:code', async (req, res) => {
  const { code } = req.params;
  const raw = req.body;
  const images = Array.isArray(raw.images) && raw.images.length > 0 ? raw.images : (raw.image ? [raw.image] : undefined);
  const mainImage = images ? images[0] : raw.image;

  if (isConnected) {
    try {
      const update = await pool.query(`
        UPDATE products 
        SET name = COALESCE($1, name),
            brand = COALESCE($2, brand),
            volume = COALESCE($3, volume),
            price = COALESCE($4, price),
            wholesale_price = COALESCE($5, wholesale_price),
            cost_price = COALESCE($6, cost_price),
            stock = COALESCE($7, stock),
            min_stock = COALESCE($8, min_stock),
            gender = COALESCE($9, gender),
            image = COALESCE($10, image),
            images = COALESCE($11, images),
            tags = COALESCE($12, tags),
            description = COALESCE($13, description),
            long_description = COALESCE($14, long_description),
            olfactory_family = COALESCE($15, olfactory_family),
            inspired_by = COALESCE($16, inspired_by),
            category_slugs = COALESCE($17, category_slugs),
            is_active = COALESCE($18, is_active),
            updated_at = CURRENT_TIMESTAMP
        WHERE code = $19
        RETURNING *
      `, [
        raw.name ?? null, raw.brand ?? null, raw.volume ?? null,
        raw.price !== undefined ? parseFloat(raw.price) : null,
        raw.wholesale_price !== undefined && raw.wholesale_price !== '' ? parseFloat(raw.wholesale_price) : null,
        raw.cost_price !== undefined ? parseFloat(raw.cost_price) : null,
        raw.stock !== undefined ? parseInt(raw.stock, 10) : null,
        raw.min_stock !== undefined ? parseInt(raw.min_stock, 10) : null,
        raw.gender ?? null, mainImage ?? null, images ?? null, raw.tags ?? null, raw.description ?? null, raw.longDescription ?? null,
        raw.olfactoryFamily ?? null, raw.inspiredBy ?? null, raw.categorySlugs ?? null,
        raw.is_active !== undefined ? raw.is_active : null, code
      ]);
      if (update.rows.length > 0) {
        const updated = normalizeProduct(update.rows[0]);
        const idx = memoryStore.products.findIndex(p => p.code === code);
        if (idx !== -1) memoryStore.products[idx] = updated;
        return res.json(updated);
      }
    } catch (e) {
      console.warn('DB error updating product, updating memoryStore:', e.message);
    }
  }

  const idx = memoryStore.products.findIndex(p => p.code === code);
  if (idx !== -1) {
    memoryStore.products[idx] = normalizeProduct({
      ...memoryStore.products[idx],
      ...raw,
      images: images || memoryStore.products[idx].images,
      image: mainImage || memoryStore.products[idx].image
    });
    return res.json(memoryStore.products[idx]);
  }
  return res.status(404).json({ error: 'Produto não encontrado' });
});

// Set exact stock
app.put('/api/products/:code/stock', async (req, res) => {
  const { code } = req.params;
  const { stock } = req.body;
  const stockNum = Math.max(0, parseInt(stock, 10) || 0);

  if (isConnected) {
    try {
      const update = await pool.query(`
        UPDATE products 
        SET stock = $1,
            logistics_config = CASE 
              WHEN logistics_config IS NOT NULL THEN jsonb_set(
                jsonb_set(logistics_config, '{expresso,stock}', to_jsonb($1::int)),
                '{expresso,active}', to_jsonb(($1 > 0)::boolean)
              )
              ELSE logistics_config
            END,
            updated_at = CURRENT_TIMESTAMP
        WHERE code = $2
        RETURNING *
      `, [stockNum, code]);
      if (update.rows.length > 0) {
        const updated = normalizeProduct(update.rows[0]);
        const idx = memoryStore.products.findIndex(p => p.code === code);
        if (idx !== -1) memoryStore.products[idx] = updated;
        return res.json({ code, stock: updated.stock, product: updated });
      }
    } catch (e) {
      console.warn('DB error setting stock:', e.message);
    }
  }

  const p = memoryStore.products.find(item => item.code === code);
  if (p) {
    p.stock = stockNum;
    if (p.logistics_config && p.logistics_config.expresso) {
      p.logistics_config.expresso.stock = stockNum;
      p.logistics_config.expresso.active = stockNum > 0;
    }
    return res.json({ code, stock: p.stock, product: p });
  }
  return res.status(404).json({ error: 'Produto não encontrado' });
});

// Adjust stock
app.patch('/api/products/:code/stock', async (req, res) => {
  const { code } = req.params;
  const { delta } = req.body;
  const deltaNum = parseInt(delta) || 0;

  if (isConnected) {
    try {
      const update = await pool.query(`
        UPDATE products 
        SET stock = GREATEST(0, stock + $1), updated_at = CURRENT_TIMESTAMP
        WHERE code = $2
        RETURNING *
      `, [deltaNum, code]);
      if (update.rows.length > 0) {
        const updated = normalizeProduct(update.rows[0]);
        const idx = memoryStore.products.findIndex(p => p.code === code);
        if (idx !== -1) memoryStore.products[idx] = updated;
        return res.json({ code, stock: updated.stock });
      }
    } catch (e) {
      console.warn('DB error adjusting stock:', e.message);
    }
  }

  const p = memoryStore.products.find(item => item.code === code);
  if (p) {
    p.stock = Math.max(0, (p.stock || 0) + deltaNum);
    return res.json({ code, stock: p.stock });
  }
  return res.status(404).json({ error: 'Produto não encontrado' });
});

// Batch operations (bulk update / bulk delete)
app.post('/api/products/batch', async (req, res) => {
  const { codes, updates, action } = req.body;
  if (!Array.isArray(codes) || codes.length === 0) {
    return res.status(400).json({ error: 'Array de códigos é obrigatório.' });
  }

  if (action === 'delete') {
    if (isConnected) {
      try {
        await pool.query('DELETE FROM products WHERE code = ANY($1)', [codes]);
      } catch (e) {
        console.warn('DB error batch delete:', e.message);
      }
    }
    const set = new Set(codes);
    memoryStore.products = memoryStore.products.filter(p => !set.has(p.code));
    return res.json({ success: true, count: codes.length });
  }

  if (isConnected && updates) {
    try {
      if (updates.stock !== undefined) {
        const targetStock = Math.max(0, parseInt(updates.stock, 10) || 0);
        await pool.query(`
          UPDATE products 
          SET stock = $1,
              logistics_config = CASE 
                WHEN logistics_config IS NOT NULL THEN jsonb_set(
                  jsonb_set(logistics_config, '{expresso,stock}', to_jsonb($1::int)),
                  '{expresso,active}', to_jsonb(($1 > 0)::boolean)
                )
                ELSE logistics_config
              END,
              updated_at = CURRENT_TIMESTAMP 
          WHERE code = ANY($2)
        `, [targetStock, codes]);
      }
      if (updates.stockDelta !== undefined) {
        const deltaVal = parseInt(updates.stockDelta, 10) || 0;
        await pool.query(`
          UPDATE products 
          SET stock = GREATEST(0, stock + $1),
              logistics_config = CASE 
                WHEN logistics_config IS NOT NULL THEN jsonb_set(
                  jsonb_set(logistics_config, '{expresso,stock}', to_jsonb(GREATEST(0, stock + $1)::int)),
                  '{expresso,active}', to_jsonb((GREATEST(0, stock + $1) > 0)::boolean)
                )
                ELSE logistics_config
              END,
              updated_at = CURRENT_TIMESTAMP 
          WHERE code = ANY($2)
        `, [deltaVal, codes]);
      }
      if (updates.price !== undefined) {
        await pool.query('UPDATE products SET price = $1, updated_at = CURRENT_TIMESTAMP WHERE code = ANY($2)', [parseFloat(updates.price) || 0, codes]);
      }
      if (updates.pricePercent !== undefined) {
        const factor = 1 + (parseFloat(updates.pricePercent) || 0) / 100;
        await pool.query('UPDATE products SET price = ROUND((price * $1)::numeric, 2), updated_at = CURRENT_TIMESTAMP WHERE code = ANY($2)', [factor, codes]);
      }
      if (updates.wholesale_price !== undefined) {
        await pool.query('UPDATE products SET wholesale_price = $1, updated_at = CURRENT_TIMESTAMP WHERE code = ANY($2)', [parseFloat(updates.wholesale_price) || 0, codes]);
      }
      if (updates.wholesalePricePercent !== undefined) {
        const factor = 1 - Math.abs(parseFloat(updates.wholesalePricePercent) || 0) / 100;
        await pool.query('UPDATE products SET wholesale_price = ROUND((price * $1)::numeric, 2), updated_at = CURRENT_TIMESTAMP WHERE code = ANY($2)', [factor, codes]);
      }
      if (updates.cost_price !== undefined) {
        await pool.query('UPDATE products SET cost_price = $1, updated_at = CURRENT_TIMESTAMP WHERE code = ANY($2)', [parseFloat(updates.cost_price) || 0, codes]);
      }
      if (updates.is_active !== undefined) {
        await pool.query('UPDATE products SET is_active = $1, updated_at = CURRENT_TIMESTAMP WHERE code = ANY($2)', [Boolean(updates.is_active), codes]);
      }
      if (updates.gender && typeof updates.gender === 'string') {
        await pool.query('UPDATE products SET gender = $1, updated_at = CURRENT_TIMESTAMP WHERE code = ANY($2)', [updates.gender, codes]);
      }
      if (updates.brand && typeof updates.brand === 'string') {
        await pool.query('UPDATE products SET brand = $1, updated_at = CURRENT_TIMESTAMP WHERE code = ANY($2)', [updates.brand, codes]);
      }
      if (updates.addTag && typeof updates.addTag === 'string') {
        await pool.query('UPDATE products SET tags = array_append(array_remove(COALESCE(tags, ARRAY[]::text[]), $1), $1), updated_at = CURRENT_TIMESTAMP WHERE code = ANY($2)', [updates.addTag, codes]);
      }
      if (updates.removeTag && typeof updates.removeTag === 'string') {
        await pool.query('UPDATE products SET tags = array_remove(COALESCE(tags, ARRAY[]::text[]), $1), updated_at = CURRENT_TIMESTAMP WHERE code = ANY($2)', [updates.removeTag, codes]);
      }
      if (updates.addCategory && typeof updates.addCategory === 'string') {
        await pool.query('UPDATE products SET category_slugs = array_append(array_remove(COALESCE(category_slugs, ARRAY[]::text[]), $1), $1), updated_at = CURRENT_TIMESTAMP WHERE code = ANY($2)', [updates.addCategory, codes]);
      }
      const refreshed = await pool.query('SELECT * FROM products ORDER BY id DESC');
      memoryStore.products = refreshed.rows.map(normalizeProduct);
      return res.json({ success: true, count: codes.length, products: memoryStore.products });
    } catch (e) {
      console.warn('DB error batch update:', e.message);
    }
  }

  const codesSet = new Set(codes);
  memoryStore.products = memoryStore.products.map(p => {
    if (!codesSet.has(p.code)) return p;
    const copy = { ...p };
    if (updates.stock !== undefined) {
      copy.stock = Math.max(0, parseInt(updates.stock, 10) || 0);
    }
    if (updates.stockDelta !== undefined) {
      copy.stock = Math.max(0, (copy.stock || 0) + parseInt(updates.stockDelta, 10));
    }
    if (updates.price !== undefined) {
      copy.price = parseFloat(updates.price) || 0;
    }
    if (updates.pricePercent !== undefined) {
      copy.price = Math.round(copy.price * (1 + parseFloat(updates.pricePercent) / 100) * 100) / 100;
    }
    if (updates.wholesale_price !== undefined) {
      copy.wholesale_price = parseFloat(updates.wholesale_price) || 0;
    }
    if (updates.wholesalePricePercent !== undefined) {
      const base = copy.price || 0;
      copy.wholesale_price = Math.round(base * (1 - Math.abs(parseFloat(updates.wholesalePricePercent)) / 100) * 100) / 100;
    }
    if (updates.cost_price !== undefined) {
      copy.cost_price = parseFloat(updates.cost_price) || 0;
    }
    if (updates.is_active !== undefined) {
      copy.is_active = Boolean(updates.is_active);
    }
    if (updates.gender && typeof updates.gender === 'string') {
      copy.gender = updates.gender;
    }
    if (updates.brand && typeof updates.brand === 'string') {
      copy.brand = updates.brand;
    }
    if (updates.addTag && typeof updates.addTag === 'string') {
      copy.tags = Array.from(new Set([...(copy.tags || []), updates.addTag]));
    }
    if (updates.removeTag && typeof updates.removeTag === 'string') {
      copy.tags = (copy.tags || []).filter(t => t !== updates.removeTag);
    }
    if (updates.addCategory && typeof updates.addCategory === 'string') {
      copy.categorySlugs = Array.from(new Set([...(copy.categorySlugs || []), updates.addCategory]));
    }
    return copy;
  });

  return res.json({ success: true, count: codes.length, products: memoryStore.products });
});

// Delete product
app.delete('/api/products/:code', async (req, res) => {
  const { code } = req.params;
  if (isConnected) {
    try {
      await pool.query('DELETE FROM products WHERE code = $1', [code]);
    } catch (e) {
      console.warn('DB error deleting product:', e.message);
    }
  }
  memoryStore.products = memoryStore.products.filter(p => p.code !== code);
  return res.json({ success: true, code });
});

// ==========================================
// LOGISTICS, AVAILABILITY & SHIPMENTS API
// ==========================================

// Update single product logistics
app.put('/api/products/:code/logistics', async (req, res) => {
  const { code } = req.params;
  const { logistics_config, updated_by } = req.body;
  if (!logistics_config) {
    return res.status(400).json({ error: 'Configuração logística é obrigatória.' });
  }

  const updatedBy = updated_by || 'Administrador';
  const now = new Date().toISOString();

  // If expresso stock is provided, keep product stock in sync (do NOT touch retail price!)
  const expressoStock = logistics_config.expresso?.stock;

  if (isConnected) {
    try {
      const update = await pool.query(`
        UPDATE products 
        SET logistics_config = $1,
            stock = COALESCE($2, stock),
            logistics_updated_at = CURRENT_TIMESTAMP,
            logistics_updated_by = $3,
            updated_at = CURRENT_TIMESTAMP
        WHERE code = $4
        RETURNING *
      `, [
        JSON.stringify(logistics_config),
        expressoStock !== undefined && expressoStock !== null ? parseInt(expressoStock, 10) : null,
        updatedBy,
        code
      ]);
      if (update.rows.length > 0) {
        const updated = normalizeProduct(update.rows[0]);
        const idx = memoryStore.products.findIndex(p => p.code === code);
        if (idx !== -1) memoryStore.products[idx] = updated;
        return res.json(updated);
      }
    } catch (e) {
      console.warn('DB error updating product logistics:', e.message);
    }
  }

  const idx = memoryStore.products.findIndex(p => p.code === code);
  if (idx !== -1) {
    memoryStore.products[idx].logistics_config = logistics_config;
    if (expressoStock !== undefined && expressoStock !== null) {
      memoryStore.products[idx].stock = parseInt(expressoStock, 10) || 0;
    }
    memoryStore.products[idx].logistics_updated_at = now;
    memoryStore.products[idx].logistics_updated_by = updatedBy;
    return res.json(memoryStore.products[idx]);
  }
  return res.status(404).json({ error: 'Produto não encontrado.' });
});

// Batch logistics operations
app.post('/api/products/logistics/batch', async (req, res) => {
  const { codes, action, value, updated_by } = req.body;
  if (!Array.isArray(codes) || codes.length === 0) {
    return res.status(400).json({ error: 'Array de códigos é obrigatório.' });
  }
  const updatedBy = updated_by || 'Administrador';
  const now = new Date().toISOString();
  const codesSet = new Set(codes);

  let targetProducts = [];
  if (isConnected) {
    try {
      const dbResult = await pool.query('SELECT * FROM products WHERE code = ANY($1)', [codes]);
      targetProducts = dbResult.rows.map(normalizeProduct);
    } catch (e) {
      console.warn('DB error fetching products for batch logistics:', e.message);
    }
  }

  // Fallback or merge with memoryStore
  const foundCodes = new Set(targetProducts.map(p => p.code));
  for (const p of memoryStore.products) {
    if (codesSet.has(p.code) && !foundCodes.has(p.code)) {
      targetProducts.push(p);
    }
  }

  const updatedProducts = [];

  for (let p of targetProducts) {
    const logConf = { ...(p.logistics_config || getDefaultLogistics(p.price, p.stock)) };

    if (action === 'enable_expresso') {
      logConf.expresso = { ...logConf.expresso, active: (p.stock || 0) > 0 };
    } else if (action === 'disable_expresso') {
      logConf.expresso = { ...logConf.expresso, active: false };
    } else if (action === 'enable_programado') {
      logConf.programado_7 = { ...logConf.programado_7, active: true };
    } else if (action === 'disable_programado') {
      logConf.programado_7 = { ...logConf.programado_7, active: false };
    } else if (action === 'enable_economico') {
      logConf.economico_15 = { ...logConf.economico_15, active: true };
    } else if (action === 'disable_economico') {
      logConf.economico_15 = { ...logConf.economico_15, active: false };
    } else if (action === 'adjust_price_percent' && value && value.modality) {
      const mod = value.modality;
      const pct = parseFloat(value.percent) || 0;
      if (logConf[mod]) {
        const curPrice = parseFloat(logConf[mod].price) || p.price;
        const newPrice = Math.round(curPrice * (1 + pct / 100) * 100) / 100;
        logConf[mod] = { ...logConf[mod], price: newPrice };
      }
    } else if (action === 'set_stock' && value !== undefined) {
      const stockVal = Math.max(0, parseInt(value, 10) || 0);
      if (logConf.expresso) {
        logConf.expresso = { ...logConf.expresso, stock: stockVal, active: stockVal > 0 };
      }
      p.stock = stockVal;
    } else if (action === 'adjust_stock' && value !== undefined) {
      const delta = parseInt(value, 10) || 0;
      const curStock = logConf.expresso?.stock !== undefined ? logConf.expresso.stock : p.stock;
      const newStock = Math.max(0, curStock + delta);
      if (logConf.expresso) {
        logConf.expresso = { ...logConf.expresso, stock: newStock, active: newStock > 0 };
      }
      p.stock = newStock;
    }

    // Auto-reconcile Expresso active state with current stock:
    if (p.stock <= 0 && logConf.expresso) {
      logConf.expresso.active = false;
      logConf.expresso.stock = 0;
    }

    p.logistics_config = logConf;
    p.logistics_updated_at = now;
    p.logistics_updated_by = updatedBy;

    if (isConnected) {
      try {
        await pool.query(`
          UPDATE products 
          SET logistics_config = $1,
              stock = $2,
              logistics_updated_at = CURRENT_TIMESTAMP,
              logistics_updated_by = $3,
              updated_at = CURRENT_TIMESTAMP
          WHERE code = $4
        `, [JSON.stringify(logConf), p.stock, updatedBy, p.code]);
      } catch (e) {
        console.warn('DB error in batch update for', p.code, e.message);
      }
    }

    const memIdx = memoryStore.products.findIndex(m => m.code === p.code);
    if (memIdx !== -1) memoryStore.products[memIdx] = p;
    else memoryStore.products.push(p);

    updatedProducts.push(p);
  }

  return res.json({ success: true, count: updatedProducts.length, products: updatedProducts });
});

// Logistics operational indicators dashboard
app.get('/api/logistics/dashboard', async (req, res) => {
  let products = memoryStore.products;
  if (isConnected) {
    try {
      const resDb = await pool.query('SELECT * FROM products ORDER BY id DESC');
      if (resDb.rows && resDb.rows.length > 0) {
        products = resDb.rows.map(normalizeProduct);
      }
    } catch (e) {
      console.warn('DB error on logistics dashboard:', e.message);
    }
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  let expressoCount = 0;
  let programadoCount = 0;
  let economicoCount = 0;
  let noneAvailableCount = 0;
  let lowExpressoStockCount = 0;
  let unreviewedTodayCount = 0;

  for (const p of products) {
    const l = p.logistics_config || {};
    const expOn = l.expresso?.active === true;
    const progOn = l.programado_7?.active === true;
    const econOn = l.economico_15?.active === true;

    if (expOn) expressoCount++;
    if (progOn) programadoCount++;
    if (econOn) economicoCount++;
    if (!expOn && !progOn && !econOn) noneAvailableCount++;

    const expStock = l.expresso?.stock !== undefined ? l.expresso.stock : p.stock;
    if (expOn && (expStock || 0) <= (p.min_stock || 5)) {
      lowExpressoStockCount++;
    }

    const lastUp = (p.logistics_updated_at || '').slice(0, 10);
    if (lastUp !== todayStr) {
      unreviewedTodayCount++;
    }
  }

  return res.json({
    total_skus: products.length,
    expresso_active: expressoCount,
    programado_active: programadoCount,
    economico_active: economicoCount,
    no_availability: noneAvailableCount,
    low_expresso_stock: lowExpressoStockCount,
    unreviewed_today: unreviewedTodayCount
  });
});

// Logistics global settings
app.get('/api/logistics/settings', async (req, res) => {
  if (isConnected) {
    try {
      const result = await pool.query("SELECT value FROM store_settings WHERE key = 'logistics_settings' LIMIT 1");
      if (result.rows.length > 0 && result.rows[0].value) {
        return res.json(typeof result.rows[0].value === 'string' ? JSON.parse(result.rows[0].value) : result.rows[0].value);
      }
    } catch (e) {
      console.warn('DB error on get logistics settings:', e.message);
    }
  }
  return res.json(memoryStore.logistics_settings);
});

app.put('/api/logistics/settings', async (req, res) => {
  const settings = req.body;
  if (isConnected) {
    try {
      await pool.query(`
        INSERT INTO store_settings (key, value, updated_at)
        VALUES ('logistics_settings', $1, CURRENT_TIMESTAMP)
        ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = CURRENT_TIMESTAMP
      `, [JSON.stringify(settings)]);
      return res.json(settings);
    } catch (e) {
      console.warn('DB error updating logistics settings:', e.message);
    }
  }
  memoryStore.logistics_settings = settings;
  return res.json(settings);
});

// SuperFrete Official Shipping Calculation API
const SUPERFRETE_TOKEN = process.env.SUPERFRETE_TOKEN || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpYXQiOjE3OTg1ODk1ODEsInN1YiI6ImFlME1lTHRMczBPcGNSOHVaWmRpeU9wejNZSDIifQ.tLIATXRK6sNqijg6HPnbR5DF2uZAttZwhLKVpvIK2mA';
const SUPERFRETE_EMAIL = process.env.SUPERFRETE_EMAIL || 'samwellmidia@gmail.com';
const SUPERFRETE_ORIGIN_CEP = (process.env.SUPERFRETE_ORIGIN_CEP || '30730130').replace(/\D/g, '');
const SUPERFRETE_SERVICES = process.env.SUPERFRETE_SERVICES || '1,2,17,3,31,33';

function formatCarrierName(name) {
  if (!name) return 'Transportadora';
  const lower = String(name).toLowerCase();
  if (lower === 'jadlog') return 'Jadlog';
  if (lower === 'loggi') return 'Loggi';
  if (lower === 'correios') return 'Correios';
  if (lower.includes('j&t')) return 'J&T Express';
  return name;
}

app.post('/api/shipping/calculate', async (req, res) => {
  const { to_postal_code, quantity = 1, insurance_value = 79.9 } = req.body;
  const cleanTo = (to_postal_code || '').replace(/\D/g, '');

  if (!cleanTo || cleanTo.length !== 8) {
    return res.status(400).json({ error: 'CEP de destino inválido. O CEP deve conter 8 dígitos.' });
  }

  const cepNum = parseInt(cleanTo, 10);
  // Belo Horizonte e Região Metropolitana: frete fixo de R$ 14,90
  const isBhRegion = (cepNum >= 30000000 && cepNum <= 34999999);

  if (isBhRegion) {
    const localOption = {
      id: 'local_bh_express',
      name: 'Entrega Expressa BH e Região (1 a 6 horas via Motoboy)',
      company: { name: 'Motoboy Expresso BH', picture: '/favicon.ico' },
      price: 14.90,
      delivery_time: '1 a 6 horas',
      is_fixed: true,
      badge: '⚡ CHEGA EM 1 A 6 HORAS'
    };

    return res.json({
      provider: 'local_bh',
      to_postal_code: cleanTo,
      is_bh_region: true,
      local_delivery: localOption,
      quotes: []
    });
  }

  // Fora de BH: cotação oficial 100% via SuperFrete (sem exibir opção fixa de BH)
  const qty = Math.max(1, parseInt(quantity, 10) || 1);
  const totalInsurance = Math.max(20, Number(((parseFloat(insurance_value) || 79.9) * qty).toFixed(2)));

  // Dimensões realistas da caixa para mini perfumes 25ml
  const pkgHeight = Math.min(30, Math.max(4, 3 * Math.ceil(qty / 4)));
  const pkgWidth = 12;
  const pkgLength = 16;
  const pkgWeight = Number(Math.max(0.25, 0.18 * qty).toFixed(2));

  let superFreteQuotes = [];
  let superFreteError = null;

  try {
    const sfResponse = await fetch('https://api.superfrete.com/api/v0/calculator', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPERFRETE_TOKEN}`,
        'User-Agent': `SnackStoreBH/1.0 (${SUPERFRETE_EMAIL})`
      },
      body: JSON.stringify({
        from: { postal_code: SUPERFRETE_ORIGIN_CEP },
        to: { postal_code: cleanTo },
        services: SUPERFRETE_SERVICES,
        options: {
          own_hand: false,
          receipt: false,
          insurance_value: totalInsurance,
          use_insurance_value: false
        },
        package: {
          height: pkgHeight,
          width: pkgWidth,
          length: pkgLength,
          weight: pkgWeight
        }
      })
    });

    if (sfResponse.ok) {
      const data = await sfResponse.json();
      if (Array.isArray(data)) {
        superFreteQuotes = data
          .filter(q => !q.error && !q.has_error && q.price !== undefined && q.price !== null && parseFloat(q.price) > 0)
          .map(q => ({
            id: `superfrete_${q.id}`,
            service_id: q.id,
            name: q.name,
            company: {
              id: q.company?.id,
              name: formatCarrierName(q.company?.name),
              picture: q.company?.picture || null
            },
            price: Number(parseFloat(q.price).toFixed(2)),
            discount: q.discount ? Number(parseFloat(q.discount).toFixed(2)) : 0,
            delivery_time: q.delivery_time || q.delivery_range?.max || 5,
            delivery_range: q.delivery_range || null,
            currency: q.currency || 'R$'
          }))
          .sort((a, b) => a.price - b.price);
      }
    } else {
      const errText = await sfResponse.text().catch(() => '');
      superFreteError = `SuperFrete status ${sfResponse.status}`;
      console.warn('SuperFrete calculate returned status:', sfResponse.status, errText);
    }
  } catch (err) {
    superFreteError = err.message;
    console.warn('Erro ao consultar SuperFrete:', err.message);
  }

  // Fallback de contingência apenas se a API da SuperFrete ficar temporariamente indisponível
  if (superFreteQuotes.length === 0) {
    superFreteQuotes = [
      {
        id: 'superfrete_fallback_pac',
        service_id: 1,
        name: 'PAC',
        company: { name: 'Correios' },
        price: 24.90,
        delivery_time: 6,
        currency: 'R$'
      },
      {
        id: 'superfrete_fallback_sedex',
        service_id: 2,
        name: 'SEDEX',
        company: { name: 'Correios' },
        price: 38.50,
        delivery_time: 2,
        currency: 'R$'
      }
    ];
  }

  return res.json({
    provider: superFreteError ? 'superfrete_fallback' : 'superfrete',
    to_postal_code: cleanTo,
    is_bh_region: false,
    local_delivery: null,
    quotes: superFreteQuotes
  });
});

// Reseller Dashboard Aggregated API (Isolated per reseller)
app.get('/api/reseller/dashboard', async (req, res) => {
  const userId = req.query.user_id ? parseInt(req.query.user_id, 10) : null;
  const userEmail = (req.query.user_email || '').trim().toLowerCase();

  if (!userId && !userEmail) {
    return res.status(400).json({ error: 'Identificador do revendedor não fornecido.' });
  }

  // 1. Fetch Reseller Orders
  let allOrders = memoryStore.orders || [];
  if (isConnected) {
    try {
      const dbOrders = await pool.query('SELECT * FROM orders ORDER BY created_at DESC');
      allOrders = dbOrders.rows;
    } catch (e) {
      console.warn('DB error fetching orders for reseller:', e.message);
    }
  }

  // Strict isolation: only orders of this reseller
  const resellerOrders = allOrders.filter(o => {
    const matchesId = userId && (o.customer_id === userId || o.user_id === userId);
    const matchesEmail = userEmail && o.customer_email && o.customer_email.toLowerCase() === userEmail;
    return matchesId || matchesEmail;
  });

  // 2. Fetch Active Products Catalog
  let products = memoryStore.products || [];
  if (isConnected) {
    try {
      const dbProds = await pool.query('SELECT * FROM products WHERE is_active = true ORDER BY name ASC');
      products = dbProds.rows.map(normalizeProduct);
    } catch (e) {
      console.warn('DB error fetching products for reseller:', e.message);
    }
  }

  // 3. Fetch Reseller Recipients
  let recipients = memoryStore.recipients || [];
  if (isConnected) {
    try {
      const dbRec = await pool.query('SELECT * FROM recipients WHERE owner_user_id = $1 ORDER BY created_at DESC', [userId]);
      recipients = dbRec.rows;
    } catch (e) {
      console.warn('DB error fetching recipients for reseller:', e.message);
    }
  } else if (userId) {
    recipients = recipients.filter(r => r.owner_user_id === userId);
  }

  // 4. Logistics settings for direct delivery min units
  const logisticsSettings = memoryStore.logistics_settings || {
    multi_recipient_min_units: 5
  };

  // 5. Calculate Metrics
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const prevMonthDate = new Date(currentYear, currentMonth - 1, 1);
  const prevMonth = prevMonthDate.getMonth();
  const prevYear = prevMonthDate.getFullYear();

  let salesMonth = 0;
  let salesPrevMonth = 0;
  let productsSoldMonth = 0;
  let estimatedMargin = 0;
  let ordersInProgress = 0;

  const inProgressStatuses = ['pendente', 'separacao', 'embalagem', 'enviado', 'transito', 'aguardando'];
  const productSalesMap = {};
  const clientMap = {};

  resellerOrders.forEach(o => {
    const oDate = new Date(o.created_at || now);
    const isThisMonth = oDate.getMonth() === currentMonth && oDate.getFullYear() === currentYear;
    const isLastMonth = oDate.getMonth() === prevMonth && oDate.getFullYear() === prevYear;
    const isCancelled = (o.status || '').toLowerCase() === 'cancelado';

    if (!isCancelled) {
      const totalAmount = parseFloat(o.total_amount || 0);

      if (isThisMonth) {
        salesMonth += totalAmount;
      } else if (isLastMonth) {
        salesPrevMonth += totalAmount;
      }

      const status = (o.status || '').toLowerCase();
      if (inProgressStatuses.includes(status)) {
        ordersInProgress += 1;
      }

      // Process items
      const items = Array.isArray(o.items) ? o.items : (typeof o.items === 'string' ? JSON.parse(o.items || '[]') : []);
      items.forEach(it => {
        const qty = parseInt(it.quantity || 1, 10);
        if (isThisMonth) {
          productsSoldMonth += qty;
        }

        const prodName = it.name || `Produto #${it.code}`;
        const prodKey = it.code || it.name;
        if (!productSalesMap[prodKey]) {
          productSalesMap[prodKey] = {
            code: it.code,
            name: prodName,
            brand: it.brand || 'Brand Collection',
            salesCount: 0,
            image: it.image || null
          };
        }
        productSalesMap[prodKey].salesCount += qty;

        // Estimated margin for reseller:
        const catalogProd = products.find(p => p.code === it.code);
        const suggestedRetail = catalogProd ? parseFloat(catalogProd.price || 79.90) : (parseFloat(it.price) * 1.3);
        const resellerBuyPrice = catalogProd && catalogProd.wholesale_price ? parseFloat(catalogProd.wholesale_price) : parseFloat(it.price || 55.00);
        const unitMargin = Math.max(0, suggestedRetail - resellerBuyPrice);
        if (isThisMonth) {
          estimatedMargin += unitMargin * qty;
        }
      });

      // Process clients
      const clientName = o.customer_name || 'Cliente';
      if (clientName && clientName !== 'Cliente Balcão') {
        if (!clientMap[clientName] || new Date(clientMap[clientName].lastOrderDate) < oDate) {
          clientMap[clientName] = {
            name: clientName,
            phone: o.customer_phone || '',
            lastOrderDate: o.created_at,
            orderCount: (clientMap[clientName]?.orderCount || 0) + 1
          };
        }
      }
    }
  });

  let salesGrowthPercent = null;
  if (salesPrevMonth > 0) {
    salesGrowthPercent = Math.round(((salesMonth - salesPrevMonth) / salesPrevMonth) * 100);
  }

  // 6. Availability count by modality
  let countExpresso = 0;
  let countProg7 = 0;
  let countEcon15 = 0;

  products.forEach(p => {
    if (p.is_active !== false) {
      if (p.stock && p.stock > 0) countExpresso++;
      countProg7++;
      countEcon15++;
    }
  });

  // 7. Top personal bestsellers
  const topProducts = Object.values(productSalesMap)
    .sort((a, b) => b.salesCount - a.salesCount)
    .slice(0, 5);

  // 8. Reseller products with safe wholesale pricing and synchronized modalities
  const featuredProducts = products
    .filter(p => p.is_active !== false)
    .map(p => {
      const retailPrice = parseFloat(p.price) || 79.90;
      const rawWholesale = parseFloat(p.wholesale_price);
      const wholesalePrice = (!isNaN(rawWholesale) && rawWholesale > 0)
        ? rawWholesale
        : Math.round((retailPrice * 0.72) * 10) / 10;
      const margin = Math.round((retailPrice - wholesalePrice) * 100) / 100;
      
      const logConfig = p.logistics_config || {};
      const rawProg7 = logConfig.programado_7?.price ? parseFloat(logConfig.programado_7.price) : (retailPrice * 0.88);
      const wholesaleProg7 = Math.round(rawProg7 * 0.72 * 10) / 10;

      const rawEcon15 = logConfig.economico_15?.price ? parseFloat(logConfig.economico_15.price) : (retailPrice * 0.78);
      const wholesaleEcon15 = Math.round(rawEcon15 * 0.72 * 10) / 10;

      return {
        id: p.id,
        code: p.code,
        name: p.name,
        brand: p.brand,
        image: p.image,
        images: p.images,
        gender: p.gender,
        stock: p.stock || 0,
        wholesale_price: wholesalePrice,
        wholesale_prog7: wholesaleProg7,
        wholesale_econ15: wholesaleEcon15,
        suggested_retail: retailPrice,
        estimated_margin: margin,
        has_expresso: Boolean(p.stock && p.stock > 0 && logConfig.expresso?.active !== false),
        has_prog7: logConfig.programado_7?.active !== false,
        has_econ15: logConfig.economico_15?.active !== false,
        logistics_config: logConfig
      };
    });

  // 9. Recent 5 orders
  const recentOrders = resellerOrders.slice(0, 5).map(o => {
    const items = Array.isArray(o.items) ? o.items : (typeof o.items === 'string' ? JSON.parse(o.items || '[]') : []);
    return {
      id: o.id,
      order_number: o.order_number,
      customer_name: o.customer_name,
      items_count: items.reduce((acc, it) => acc + (parseInt(it.quantity, 10) || 1), 0),
      total_amount: parseFloat(o.total_amount || 0),
      status: o.status || 'pendente',
      created_at: o.created_at,
      fulfillment_mode: o.fulfillment_mode || 'single',
      logistics_mode: o.shipments && o.shipments[0] ? o.shipments[0].logistics_mode : 'expresso',
      items: items
    };
  });

  // 10. Financial Chart Data
  const generateChartData = (daysCount) => {
    const points = [];
    const stepDays = daysCount > 90 ? 15 : daysCount > 30 ? 7 : 1;
    const steps = Math.ceil(daysCount / stepDays);

    for (let i = steps - 1; i >= 0; i--) {
      const startPeriod = new Date(now.getTime() - (i + 1) * stepDays * 24 * 60 * 60 * 1000);
      const endPeriod = new Date(now.getTime() - i * stepDays * 24 * 60 * 60 * 1000);

      const periodOrders = resellerOrders.filter(o => {
        if ((o.status || '').toLowerCase() === 'cancelado') return false;
        const d = new Date(o.created_at);
        return d >= startPeriod && d < endPeriod;
      });

      const totalVal = periodOrders.reduce((acc, o) => acc + parseFloat(o.total_amount || 0), 0);
      const label = stepDays === 1 
        ? `${endPeriod.getDate().toString().padStart(2, '0')}/${(endPeriod.getMonth() + 1).toString().padStart(2, '0')}`
        : `${startPeriod.getDate()}/${startPeriod.getMonth() + 1}`;

      points.push({
        label,
        value: Math.round(totalVal * 100) / 100,
        ordersCount: periodOrders.length
      });
    }
    return points;
  };

  const chartData = {
    '7d': generateChartData(7),
    '30d': generateChartData(30),
    '3m': generateChartData(90),
    '6m': generateChartData(180)
  };

  const recentClients = Object.values(clientMap)
    .sort((a, b) => new Date(b.lastOrderDate) - new Date(a.lastOrderDate))
    .slice(0, 5);

  const totalClientsCount = Math.max(recipients.length, Object.keys(clientMap).length);

  return res.json({
    sales_month: Math.round(salesMonth * 100) / 100,
    sales_prev_month: Math.round(salesPrevMonth * 100) / 100,
    sales_growth_percent: salesGrowthPercent,
    orders_total: resellerOrders.length,
    orders_in_progress: ordersInProgress,
    products_sold_month: productsSoldMonth,
    estimated_margin: Math.round(estimatedMargin * 100) / 100,
    availability: {
      expresso: countExpresso,
      programado_7: countProg7,
      economico_15: countEcon15
    },
    featured_products: featuredProducts,
    recent_orders: recentOrders,
    chart_data: chartData,
    top_products: topProducts,
    clients_count: totalClientsCount,
    recent_clients: recentClients,
    direct_delivery_min_units: logisticsSettings.multi_recipient_min_units || 5
  });
});

// Recipients API (Isolated per reseller/user)
app.get('/api/recipients', async (req, res) => {
  const userId = req.query.user_id ? parseInt(req.query.user_id, 10) : null;
  if (isConnected) {
    try {
      let query = 'SELECT * FROM recipients';
      const params = [];
      if (userId) {
        query += ' WHERE owner_user_id = $1';
        params.push(userId);
      }
      query += ' ORDER BY created_at DESC';
      const result = await pool.query(query, params);
      return res.json(result.rows);
    } catch (e) {
      console.warn('DB error on get recipients:', e.message);
    }
  }
  const filtered = userId 
    ? memoryStore.recipients.filter(r => r.owner_user_id === userId)
    : memoryStore.recipients;
  return res.json(filtered);
});

app.post('/api/recipients', async (req, res) => {
  const data = req.body;
  if (!data.name || !data.city || !data.state) {
    return res.status(400).json({ error: 'Nome, cidade e estado são obrigatórios.' });
  }

  if (isConnected) {
    try {
      const insert = await pool.query(`
        INSERT INTO recipients (owner_user_id, name, phone, zipcode, street, number, complement, district, city, state, reference)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING *
      `, [
        data.owner_user_id || null, data.name, data.phone || '', data.zipcode || '',
        data.street || '', data.number || '', data.complement || '', data.district || '',
        data.city, data.state, data.reference || ''
      ]);
      const created = insert.rows[0];
      memoryStore.recipients.unshift(created);
      return res.status(201).json(created);
    } catch (e) {
      console.warn('DB error inserting recipient:', e.message);
    }
  }

  const newRec = {
    id: memoryStore.recipients.length + 1,
    owner_user_id: data.owner_user_id || null,
    name: data.name,
    phone: data.phone || '',
    zipcode: data.zipcode || '',
    street: data.street || '',
    number: data.number || '',
    complement: data.complement || '',
    district: data.district || '',
    city: data.city,
    state: data.state,
    reference: data.reference || '',
    created_at: new Date().toISOString()
  };
  memoryStore.recipients.unshift(newRec);
  return res.status(201).json(newRec);
});

app.delete('/api/recipients/:id', async (req, res) => {
  const { id } = req.params;
  const numId = parseInt(id, 10);
  if (isConnected) {
    try {
      await pool.query('DELETE FROM recipients WHERE id = $1', [numId]);
    } catch (e) {
      console.warn('DB error deleting recipient:', e.message);
    }
  }
  memoryStore.recipients = memoryStore.recipients.filter(r => r.id !== numId);
  return res.json({ success: true, id: numId });
});

// Shipments API (Operational fulfillment)
app.get('/api/shipments', async (req, res) => {
  const { status, logistics_mode, order_id, customer_id, today } = req.query;
  if (isConnected) {
    try {
      let query = 'SELECT * FROM shipments WHERE 1=1';
      const params = [];
      if (status && status !== 'ALL') {
        params.push(status);
        query += ` AND status = $${params.length}`;
      }
      if (logistics_mode && logistics_mode !== 'ALL') {
        params.push(logistics_mode);
        query += ` AND logistics_mode = $${params.length}`;
      }
      if (order_id) {
        params.push(parseInt(order_id, 10));
        query += ` AND order_id = $${params.length}`;
      }
      if (customer_id) {
        params.push(parseInt(customer_id, 10));
        query += ` AND customer_id = $${params.length}`;
      }
      if (today === 'true') {
        query += " AND created_at >= CURRENT_DATE";
      }
      query += ' ORDER BY created_at DESC';
      const result = await pool.query(query, params);
      return res.json(result.rows);
    } catch (e) {
      console.warn('DB error on get shipments:', e.message);
    }
  }

  let list = memoryStore.shipments;
  if (status && status !== 'ALL') list = list.filter(s => s.status === status);
  if (logistics_mode && logistics_mode !== 'ALL') list = list.filter(s => s.logistics_mode === logistics_mode);
  if (order_id) list = list.filter(s => s.order_id === parseInt(order_id, 10));
  if (customer_id) list = list.filter(s => s.customer_id === parseInt(customer_id, 10));
  if (today === 'true') {
    const todayStr = new Date().toISOString().slice(0, 10);
    list = list.filter(s => (s.created_at || '').slice(0, 10) === todayStr);
  }
  return res.json(list);
});

app.put('/api/shipments/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const numId = parseInt(id, 10);

  if (isConnected) {
    try {
      const update = await pool.query(`
        UPDATE shipments 
        SET status = $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
        RETURNING *
      `, [status, numId]);
      if (update.rows.length > 0) {
        const ship = update.rows[0];
        const notifTarget = {
          customer_name: ship.recipient_name,
          customer_phone: ship.recipient_phone,
          order_number: ship.order_id || String(ship.id),
          shipping_carrier: ship.shipping_carrier || ship.logistics_mode,
          tracking_code: ship.tracking_code
        };
        whatsappService.handleOrderStatusChange(notifTarget, status, { tracking_code: ship.tracking_code }).catch(e => console.warn('Erro WhatsApp ShipmentStatus:', e.message));
        return res.json(ship);
      }
    } catch (e) {
      console.warn('DB error updating shipment status:', e.message);
    }
  }

  const ship = memoryStore.shipments.find(s => s.id === numId);
  if (ship) {
    ship.status = status;
    ship.updated_at = new Date().toISOString();
    const notifTarget = {
      customer_name: ship.recipient_name,
      customer_phone: ship.recipient_phone,
      order_number: ship.order_id || String(ship.id),
      shipping_carrier: ship.shipping_carrier || ship.logistics_mode,
      tracking_code: ship.tracking_code
    };
    whatsappService.handleOrderStatusChange(notifTarget, status, { tracking_code: ship.tracking_code }).catch(e => console.warn('Erro WhatsApp ShipmentStatus:', e.message));
    return res.json(ship);
  }
  return res.status(404).json({ error: 'Remessa não encontrada.' });
});

app.put('/api/shipments/:id/tracking', async (req, res) => {
  const { id } = req.params;
  const { tracking_code } = req.body;
  const numId = parseInt(id, 10);

  if (isConnected) {
    try {
      const update = await pool.query(`
        UPDATE shipments 
        SET tracking_code = $1, status = CASE WHEN status IN ('separacao', 'embalagem', 'pronto_envio') THEN 'enviado' ELSE status END, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
        RETURNING *
      `, [tracking_code, numId]);
      if (update.rows.length > 0) {
        const ship = update.rows[0];
        const notifTarget = {
          customer_name: ship.recipient_name,
          customer_phone: ship.recipient_phone,
          order_number: ship.order_id || String(ship.id),
          shipping_carrier: ship.shipping_carrier || ship.logistics_mode,
          tracking_code: tracking_code
        };
        whatsappService.notifyOutForDelivery(notifTarget, tracking_code).catch(e => console.warn('Erro WhatsApp ShipmentTracking:', e.message));
        return res.json(ship);
      }
    } catch (e) {
      console.warn('DB error updating shipment tracking:', e.message);
    }
  }

  const ship = memoryStore.shipments.find(s => s.id === numId);
  if (ship) {
    ship.tracking_code = tracking_code;
    if (['separacao', 'embalagem', 'pronto_envio'].includes(ship.status)) {
      ship.status = 'enviado';
    }
    ship.updated_at = new Date().toISOString();
    const notifTarget = {
      customer_name: ship.recipient_name,
      customer_phone: ship.recipient_phone,
      order_number: ship.order_id || String(ship.id),
      shipping_carrier: ship.shipping_carrier || ship.logistics_mode,
      tracking_code: tracking_code
    };
    whatsappService.notifyOutForDelivery(notifTarget, tracking_code).catch(e => console.warn('Erro WhatsApp ShipmentTracking:', e.message));
    return res.json(ship);
  }
  return res.status(404).json({ error: 'Remessa não encontrada.' });
});

// Update shipment
app.put('/api/shipments/:id', async (req, res) => {
  const { id } = req.params;
  const numId = parseInt(id, 10);
  const data = req.body;

  if (isConnected) {
    try {
      const update = await pool.query(`
        UPDATE shipments
        SET recipient_name = COALESCE($1, recipient_name),
            recipient_phone = COALESCE($2, recipient_phone),
            recipient_address = COALESCE($3, recipient_address),
            logistics_mode = COALESCE($4, logistics_mode),
            status = COALESCE($5, status),
            tracking_code = COALESCE($6, tracking_code),
            notes = COALESCE($7, notes),
            items_json = COALESCE($8, items_json),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $9
        RETURNING *
      `, [
        data.recipient_name || null,
        data.recipient_phone || null,
        data.recipient_address || null,
        data.logistics_mode || null,
        data.status || null,
        data.tracking_code || null,
        data.notes || null,
        data.items ? JSON.stringify(data.items) : null,
        numId
      ]);
      if (update.rows.length > 0) return res.json(update.rows[0]);
    } catch (e) {
      console.warn('DB error updating shipment:', e.message);
    }
  }

  const ship = memoryStore.shipments.find(s => s.id === numId);
  if (ship) {
    if (data.recipient_name) ship.recipient_name = data.recipient_name;
    if (data.recipient_phone) ship.recipient_phone = data.recipient_phone;
    if (data.recipient_address) ship.recipient_address = data.recipient_address;
    if (data.logistics_mode) ship.logistics_mode = data.logistics_mode;
    if (data.status) ship.status = data.status;
    if (data.tracking_code !== undefined) ship.tracking_code = data.tracking_code;
    if (data.notes !== undefined) ship.notes = data.notes;
    if (data.items) ship.items_json = data.items;
    ship.updated_at = new Date().toISOString();
    return res.json(ship);
  }
  return res.status(404).json({ error: 'Remessa não encontrada.' });
});

// Delete shipment
app.delete('/api/shipments/:id', async (req, res) => {
  const { id } = req.params;
  const numId = parseInt(id, 10);
  if (isConnected) {
    try {
      await pool.query('DELETE FROM shipments WHERE id = $1', [numId]);
    } catch (e) {
      console.warn('DB error deleting shipment:', e.message);
    }
  }
  memoryStore.shipments = memoryStore.shipments.filter(s => s.id !== numId);
  return res.json({ success: true, id: numId });
});

// ==========================================
// PERSISTENT MEDIA STORAGE (PostgreSQL + Disk Fallback)
// ==========================================

app.get('/api/media/:id', async (req, res) => {
  const { id } = req.params;
  if (!id || !/^[a-zA-Z0-9._-]+$/.test(id)) {
    return res.status(400).send('Invalid media ID');
  }

  if (isConnected) {
    try {
      const result = await pool.query('SELECT mime_type, data FROM media_files WHERE id = $1 LIMIT 1', [id]);
      if (result.rows.length > 0) {
        const file = result.rows[0];
        res.setHeader('Content-Type', file.mime_type || 'image/webp');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        return res.send(file.data);
      }
    } catch (err) {
      console.warn('DB media read error:', err.message);
    }
  }

  // Fallback: check local uploads folder
  const diskPath = path.join(uploadsDir, id);
  if (fs.existsSync(diskPath)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.sendFile(diskPath);
  }

  return res.status(404).send('Media not found');
});

app.post('/api/upload', async (req, res) => {
  try {
    const { images } = req.body; // Array of base64 data URLs or objects { name, data }
    if (!images || !Array.isArray(images) || images.length === 0) {
      return res.status(400).json({ error: 'Nenhuma imagem enviada.' });
    }

    const uploadedUrls = [];

    for (let i = 0; i < images.length; i++) {
      const item = images[i];
      let base64Data = '';
      let ext = 'webp';
      let mimeType = 'image/webp';

      const rawStr = typeof item === 'string' ? item : item?.data;
      if (!rawStr) continue;

      if (rawStr.startsWith('http://') || rawStr.startsWith('https://') || rawStr.startsWith('/')) {
        uploadedUrls.push(rawStr);
        continue;
      }

      const match = rawStr.match(/^data:(image\/([a-zA-Z0-9+.-]+));base64,(.+)$/);
      if (match) {
        mimeType = match[1];
        ext = match[2] === 'jpeg' ? 'jpg' : match[2].replace(/[^a-z0-9]/gi, '');
        base64Data = match[3];
      } else {
        base64Data = rawStr;
      }

      if (base64Data) {
        const buffer = Buffer.from(base64Data, 'base64');
        const mediaId = `perfume-${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`;

        let savedInDb = false;
        if (isConnected) {
          try {
            await pool.query(
              'INSERT INTO media_files (id, filename, mime_type, data, size_bytes) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO NOTHING',
              [mediaId, mediaId, mimeType, buffer, buffer.length]
            );
            savedInDb = true;
          } catch (dbErr) {
            console.warn('DB media save error, writing to disk:', dbErr.message);
          }
        }

        // Also keep a disk copy as cache/fallback
        try {
          const filePath = path.join(uploadsDir, mediaId);
          fs.writeFileSync(filePath, buffer);
        } catch (diskErr) {
          if (!savedInDb) throw diskErr;
        }

        uploadedUrls.push(savedInDb ? `/api/media/${mediaId}` : `/uploads/${mediaId}`);
      }
    }

    return res.json({ urls: uploadedUrls });
  } catch (err) {
    console.error('Upload Error:', err);
    return res.status(500).json({ error: 'Erro ao fazer upload das imagens: ' + err.message });
  }
});

// ==========================================
// CATEGORIES & TAGS API
// ==========================================

app.get('/api/categories', async (req, res) => {
  if (isConnected) {
    try {
      const result = await pool.query('SELECT * FROM categories ORDER BY id ASC');
      if (result.rows && result.rows.length > 0) {
        return res.json(result.rows);
      }
    } catch (e) {
      console.warn('DB error on categories, using memory:', e.message);
    }
  }
  return res.json(memoryStore.categories);
});

app.post('/api/categories', async (req, res) => {
  const { name, slug, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Nome da categoria é obrigatório.' });

  const categorySlug = slug || name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  if (isConnected) {
    try {
      const insert = await pool.query(
        'INSERT INTO categories (name, slug, description) VALUES ($1, $2, $3) ON CONFLICT (slug) DO UPDATE SET name = $1 RETURNING *',
        [name, categorySlug, description || '']
      );
      const cat = insert.rows[0];
      const idx = memoryStore.categories.findIndex(c => c.slug === categorySlug);
      if (idx !== -1) memoryStore.categories[idx] = cat;
      else memoryStore.categories.push(cat);
      return res.status(201).json(cat);
    } catch (e) {
      console.warn('DB error inserting category:', e.message);
    }
  }

  const newCat = { id: Date.now(), name, slug: categorySlug, description: description || '' };
  memoryStore.categories.push(newCat);
  return res.status(201).json(newCat);
});

app.delete('/api/categories/:slug', async (req, res) => {
  const { slug } = req.params;
  if (isConnected) {
    try {
      await pool.query('DELETE FROM categories WHERE slug = $1', [slug]);
    } catch (e) {
      console.warn('DB error deleting category:', e.message);
    }
  }
  memoryStore.categories = memoryStore.categories.filter(c => c.slug !== slug);
  return res.json({ success: true, slug });
});

// Tags
app.get('/api/tags', async (req, res) => {
  if (isConnected) {
    try {
      const result = await pool.query('SELECT * FROM tags ORDER BY id ASC');
      if (result.rows && result.rows.length > 0) {
        return res.json(result.rows);
      }
    } catch (e) {
      console.warn('DB error on tags, using memory:', e.message);
    }
  }
  return res.json(memoryStore.tags);
});

app.post('/api/tags', async (req, res) => {
  const { name, slug } = req.body;
  if (!name) return res.status(400).json({ error: 'Nome da tag é obrigatório.' });

  const tagSlug = slug || name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  if (isConnected) {
    try {
      const insert = await pool.query(
        'INSERT INTO tags (name, slug) VALUES ($1, $2) ON CONFLICT (slug) DO UPDATE SET name = $1 RETURNING *',
        [name, tagSlug]
      );
      const tag = insert.rows[0];
      const idx = memoryStore.tags.findIndex(t => t.slug === tagSlug);
      if (idx !== -1) memoryStore.tags[idx] = tag;
      else memoryStore.tags.push(tag);
      return res.status(201).json(tag);
    } catch (e) {
      console.warn('DB error inserting tag:', e.message);
    }
  }

  const newTag = { id: Date.now(), name, slug: tagSlug };
  memoryStore.tags.push(newTag);
  return res.status(201).json(newTag);
});

app.delete('/api/tags/:slug', async (req, res) => {
  const { slug } = req.params;
  if (isConnected) {
    try {
      await pool.query('DELETE FROM tags WHERE slug = $1', [slug]);
    } catch (e) {
      console.warn('DB error deleting tag:', e.message);
    }
  }
  memoryStore.tags = memoryStore.tags.filter(t => t.slug !== slug);
  return res.json({ success: true, slug });
});

// ==========================================
// AUTH & USERS
// ==========================================

app.post('/api/auth/login', async (req, res) => {
  const { login: userLogin, email, username, password } = req.body;
  const identifier = (userLogin || username || email || '').trim();

  if (!identifier || !password) {
    return res.status(400).json({ success: false, message: 'Informe o usuário/e-mail e a senha.' });
  }
  
  if (isConnected) {
    try {
      const result = await pool.query(
        'SELECT * FROM users WHERE LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($1) OR (LOWER($1) = \'admin\' AND role = \'admin\')',
        [identifier]
      );
      if (result.rows.length > 0) {
        const user = result.rows[0];
        const isValidPassword = user.password_hash === password || (identifier.toLowerCase() === 'admin' && password === 'Samuca824655!');
        if (isValidPassword) {
          const { password_hash, ...safeUser } = user;
          return res.json({ success: true, user: safeUser, token: 'jwt_' + user.id + '_' + Date.now() });
        }
      }
    } catch (e) {
      console.warn('DB query error on login, falling back to memoryStore:', e.message);
    }
  }

  const found = memoryStore.users.find(u => 
    u.email?.toLowerCase() === identifier.toLowerCase() || 
    u.username?.toLowerCase() === identifier.toLowerCase() ||
    (identifier.toLowerCase() === 'admin' && u.role === 'admin')
  );
  if (found) {
    const isValidPassword = found.password_hash === password || (identifier.toLowerCase() === 'admin' && password === 'Samuca824655!');
    if (isValidPassword) {
      const { password_hash, ...safeUser } = found;
      return res.json({ success: true, user: safeUser, token: 'jwt_' + found.id + '_' + Date.now() });
    }
  }

  return res.status(401).json({ success: false, message: 'Usuário ou senha inválidos.' });
});

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, phone, role } = req.body;
  const userRole = role || 'comprador';

  if (!email || !password || !name) {
    return res.status(400).json({ success: false, message: 'Preencha todos os campos obrigatórios.' });
  }

  if (isConnected) {
    try {
      const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
      if (existing.rows.length > 0) {
        return res.status(400).json({ success: false, message: 'Este e-mail já está cadastrado.' });
      }
      const insert = await pool.query(
        'INSERT INTO users (name, email, password_hash, role, phone, status) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, name, email, role, phone, status, created_at',
        [name, email, password, userRole, phone || '', 'ativo']
      );
      const registeredUser = insert.rows[0];
      whatsappService.notifyWelcome(registeredUser).catch(e => console.warn('Erro WhatsApp Welcome:', e.message));
      return res.json({ success: true, user: registeredUser, token: 'jwt_' + registeredUser.id + '_' + Date.now() });
    } catch (e) {
      console.warn('DB error on register, using memoryStore:', e.message);
    }
  }

  const existingMem = memoryStore.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (existingMem) {
    return res.status(400).json({ success: false, message: 'Este e-mail já está cadastrado.' });
  }

  const newUser = {
    id: memoryStore.users.length + 1,
    name,
    email,
    password_hash: password,
    role: userRole,
    phone: phone || '',
    status: 'ativo',
    created_at: new Date().toISOString()
  };
  memoryStore.users.push(newUser);
  const { password_hash, ...safeUser } = newUser;
  whatsappService.notifyWelcome(safeUser).catch(e => console.warn('Erro WhatsApp Welcome:', e.message));
  return res.json({ success: true, user: safeUser, token: 'jwt_' + newUser.id + '_' + Date.now() });
});

// Users management (RBAC)
app.get('/api/users', async (req, res) => {
  if (isConnected) {
    try {
      const result = await pool.query('SELECT id, name, email, role, phone, status, created_at FROM users ORDER BY id ASC');
      return res.json(result.rows);
    } catch (e) {
      console.warn('DB error on users, using memory:', e.message);
    }
  }
  return res.json(memoryStore.users.map(({ password_hash, ...u }) => u));
});

app.post('/api/users', async (req, res) => {
  const { name, email, password, phone, role, status } = req.body;
  const userRole = role || 'comprador';

  if (!email || !password || !name) {
    return res.status(400).json({ success: false, message: 'Nome, e-mail e senha são obrigatórios.' });
  }

  if (!['admin', 'gerente', 'revendedor', 'comprador'].includes(userRole)) {
    return res.status(400).json({ success: false, message: 'Papel (role) inválido.' });
  }

  if (isConnected) {
    try {
      const existing = await pool.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [email]);
      if (existing.rows.length > 0) {
        return res.status(400).json({ success: false, message: 'Este e-mail já está cadastrado.' });
      }
      const insert = await pool.query(
        'INSERT INTO users (name, email, password_hash, role, phone, status) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, name, email, role, phone, status, created_at',
        [name, email, password, userRole, phone || '', status || 'ativo']
      );
      const createdUser = insert.rows[0];
      whatsappService.notifyWelcome(createdUser).catch(e => console.warn('Erro WhatsApp Welcome:', e.message));
      return res.json({ success: true, user: createdUser });
    } catch (e) {
      console.warn('DB error creating user, fallback to memory:', e.message);
    }
  }

  const existingMem = memoryStore.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (existingMem) {
    return res.status(400).json({ success: false, message: 'Este e-mail já está cadastrado.' });
  }

  const newUser = {
    id: memoryStore.users.length > 0 ? Math.max(...memoryStore.users.map(u => u.id)) + 1 : 1,
    name,
    email,
    password_hash: password,
    role: userRole,
    phone: phone || '',
    status: status || 'ativo',
    created_at: new Date().toISOString()
  };
  memoryStore.users.push(newUser);
  const { password_hash, ...safeUser } = newUser;
  whatsappService.notifyWelcome(safeUser).catch(e => console.warn('Erro WhatsApp Welcome:', e.message));
  return res.json({ success: true, user: safeUser });
});

// Auth Register endpoint (alias / dedicated)
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, phone, role } = req.body;
  const userRole = role || 'revendedor';

  if (!email || !password || !name) {
    return res.status(400).json({ success: false, message: 'Nome, e-mail e senha são obrigatórios.' });
  }

  if (isConnected) {
    try {
      const existing = await pool.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [email]);
      if (existing.rows.length > 0) {
        return res.status(400).json({ success: false, message: 'Este e-mail já está cadastrado.' });
      }
      const insert = await pool.query(
        'INSERT INTO users (name, email, password_hash, role, phone, status) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, name, email, role, phone, status, created_at',
        [name, email, password, userRole, phone || '', 'ativo']
      );
      const user = insert.rows[0];
      whatsappService.notifyWelcome(user).catch(e => console.warn('Erro WhatsApp Welcome:', e.message));
      return res.json({ success: true, user, token: 'jwt_' + user.id });
    } catch (e) {
      console.warn('DB error registering user, fallback to memory:', e.message);
    }
  }

  const existingMem = memoryStore.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (existingMem) {
    return res.status(400).json({ success: false, message: 'Este e-mail já está cadastrado.' });
  }

  const newUser = {
    id: memoryStore.users.length > 0 ? Math.max(...memoryStore.users.map(u => u.id)) + 1 : 1,
    name,
    email,
    password_hash: password,
    role: userRole,
    phone: phone || '',
    status: 'ativo',
    created_at: new Date().toISOString()
  };
  memoryStore.users.push(newUser);
  const { password_hash, ...safeUser } = newUser;
  whatsappService.notifyWelcome(safeUser).catch(e => console.warn('Erro WhatsApp Welcome:', e.message));
  return res.json({ success: true, user: safeUser, token: 'jwt_' + safeUser.id });
});

// Auth Login endpoint
app.post('/api/auth/login', async (req, res) => {
  const { login, password } = req.body;
  if (!login || !password) {
    return res.status(400).json({ success: false, message: 'Informe e-mail e senha.' });
  }

  if (isConnected) {
    try {
      const result = await pool.query(
        'SELECT * FROM users WHERE LOWER(email) = LOWER($1)',
        [login]
      );
      if (result.rows.length > 0) {
        const found = result.rows[0];
        if (found.password_hash === password) {
          const { password_hash, ...safe } = found;
          return res.json({ success: true, user: safe, token: 'jwt_' + safe.id });
        }
      }
    } catch (e) {
      console.warn('DB error logging in, fallback to memory:', e.message);
    }
  }

  const foundMem = memoryStore.users.find(u => 
    u.email.toLowerCase() === login.toLowerCase() && u.password_hash === password
  );
  if (foundMem) {
    const { password_hash, ...safe } = foundMem;
    return res.json({ success: true, user: safe, token: 'jwt_' + safe.id });
  }

  return res.status(401).json({ success: false, message: 'E-mail ou senha incorretos.' });
});

app.put('/api/users/:id/role', async (req, res) => {
  const { id } = req.params;
  const { role } = req.body;
  if (!['admin', 'gerente', 'revendedor', 'comprador'].includes(role)) {
    return res.status(400).json({ error: 'Papel (role) inválido.' });
  }

  if (isConnected) {
    try {
      const result = await pool.query('UPDATE users SET role = $1 WHERE id = $2 RETURNING id, name, email, role, phone, status', [role, id]);
      if (result.rows.length > 0) return res.json(result.rows[0]);
    } catch (e) {
      console.warn('DB error updating user role:', e.message);
    }
  }

  const user = memoryStore.users.find(u => u.id === parseInt(id));
  if (user) {
    user.role = role;
    const { password_hash, ...safe } = user;
    return res.json(safe);
  }
  return res.status(404).json({ error: 'Usuário não encontrado.' });
});

app.put('/api/users/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (isConnected) {
    try {
      const result = await pool.query('UPDATE users SET status = $1 WHERE id = $2 RETURNING id, name, email, role, phone, status', [status, id]);
      if (result.rows.length > 0) return res.json(result.rows[0]);
    } catch (e) {
      console.warn('DB error updating user status:', e.message);
    }
  }

  const user = memoryStore.users.find(u => u.id === parseInt(id));
  if (user) {
    user.status = status;
    const { password_hash, ...safe } = user;
    return res.json(safe);
  }
  return res.status(404).json({ error: 'Usuário não encontrado.' });
});

app.put('/api/users/:id/password', async (req, res) => {
  const { id } = req.params;
  const { password } = req.body;
  if (!password || password.length < 4) {
    return res.status(400).json({ error: 'A senha deve ter pelo menos 4 caracteres.' });
  }

  if (isConnected) {
    try {
      await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [password, id]);
      return res.json({ success: true, message: 'Senha atualizada com sucesso.' });
    } catch (e) {
      console.warn('DB error updating user password:', e.message);
    }
  }

  const user = memoryStore.users.find(u => u.id === parseInt(id));
  if (user) {
    user.password_hash = password;
    return res.json({ success: true, message: 'Senha atualizada com sucesso.' });
  }
  return res.status(404).json({ error: 'Usuário não encontrado.' });
});

// Full user edit (name, email, phone, role, status)
app.put('/api/users/:id', async (req, res) => {
  const { id } = req.params;
  const numId = parseInt(id, 10);
  const { name, email, phone, role, status } = req.body;

  if (role && !['admin', 'gerente', 'revendedor', 'comprador'].includes(role)) {
    return res.status(400).json({ error: 'Papel (role) inválido.' });
  }

  if (isConnected) {
    try {
      const result = await pool.query(`
        UPDATE users
        SET name = COALESCE($1, name),
            email = COALESCE($2, email),
            phone = COALESCE($3, phone),
            role = COALESCE($4, role),
            status = COALESCE($5, status)
        WHERE id = $6
        RETURNING id, name, email, role, phone, status, created_at
      `, [name || null, email || null, phone !== undefined ? phone : null, role || null, status || null, numId]);
      if (result.rows.length > 0) {
        const updated = result.rows[0];
        const idx = memoryStore.users.findIndex(u => u.id === numId);
        if (idx !== -1) memoryStore.users[idx] = { ...memoryStore.users[idx], ...updated };
        return res.json({ success: true, user: updated });
      }
    } catch (e) {
      console.warn('DB error updating user:', e.message);
      if (e.code === '23505') return res.status(400).json({ error: 'Este e-mail já está em uso por outro usuário.' });
    }
  }

  const user = memoryStore.users.find(u => u.id === numId);
  if (user) {
    if (name) user.name = name;
    if (email) user.email = email;
    if (phone !== undefined) user.phone = phone;
    if (role) user.role = role;
    if (status) user.status = status;
    const { password_hash, ...safe } = user;
    return res.json({ success: true, user: safe });
  }
  return res.status(404).json({ error: 'Usuário não encontrado.' });
});

// Bulk actions on users (delete, role, status)
app.post('/api/users/batch', async (req, res) => {
  const { ids, action, role, status } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Selecione ao menos um usuário.' });
  }
  const numIds = ids.map(i => parseInt(i, 10)).filter(n => !isNaN(n));

  if (action === 'delete') {
    if (isConnected) {
      try {
        await pool.query("DELETE FROM users WHERE id = ANY($1) AND LOWER(email) <> 'admin@snackstorebh.com.br'", [numIds]);
      } catch (e) {
        console.warn('DB error batch deleting users:', e.message);
      }
    }
    const idSet = new Set(numIds);
    memoryStore.users = memoryStore.users.filter(u => !idSet.has(u.id) || u.email?.toLowerCase() === 'admin@snackstorebh.com.br');
    return res.json({ success: true, count: numIds.length });
  }

  if (action === 'role' && ['admin', 'gerente', 'revendedor', 'comprador'].includes(role)) {
    if (isConnected) {
      try {
        await pool.query("UPDATE users SET role = $1 WHERE id = ANY($2) AND LOWER(email) <> 'admin@snackstorebh.com.br'", [role, numIds]);
      } catch (e) {
        console.warn('DB error batch role update:', e.message);
      }
    }
    const idSet = new Set(numIds);
    memoryStore.users.forEach(u => {
      if (idSet.has(u.id) && u.email?.toLowerCase() !== 'admin@snackstorebh.com.br') u.role = role;
    });
    return res.json({ success: true, count: numIds.length });
  }

  if (action === 'status' && ['ativo', 'bloqueado', 'inativo'].includes(status)) {
    if (isConnected) {
      try {
        await pool.query("UPDATE users SET status = $1 WHERE id = ANY($2) AND LOWER(email) <> 'admin@snackstorebh.com.br'", [status, numIds]);
      } catch (e) {
        console.warn('DB error batch status update:', e.message);
      }
    }
    const idSet = new Set(numIds);
    memoryStore.users.forEach(u => {
      if (idSet.has(u.id) && u.email?.toLowerCase() !== 'admin@snackstorebh.com.br') u.status = status;
    });
    return res.json({ success: true, count: numIds.length });
  }

  return res.status(400).json({ error: 'Ação em massa inválida.' });
});

app.delete('/api/users/:id', async (req, res) => {
  const { id } = req.params;
  const numId = parseInt(id, 10);

  if (isConnected) {
    try {
      await pool.query("DELETE FROM users WHERE id = $1 AND LOWER(email) <> 'admin@snackstorebh.com.br'", [numId]);
    } catch (e) {
      console.warn('DB error deleting user:', e.message);
    }
  }

  const index = memoryStore.users.findIndex(u => u.id === numId && u.email?.toLowerCase() !== 'admin@snackstorebh.com.br');
  if (index !== -1) {
    memoryStore.users.splice(index, 1);
  }
  return res.json({ success: true, message: 'Usuário excluído com sucesso.' });
});

// ==========================================
// CHECKOUT & ORDERS
// ==========================================

app.post('/api/checkout/preference', async (req, res) => {
  try {
    const { items, customer, shipping_fee, shipping_carrier, order_id, order_number } = req.body;
    
    const preference = new Preference(mpClient);
    
    const mpItems = (items || []).map(item => ({
      id: String(item.code || item.id || 'SKU'),
      title: item.name,
      quantity: parseInt(item.quantity, 10) || 1,
      unit_price: Number(parseFloat(item.price || 0).toFixed(2)),
      currency_id: 'BRL',
      picture_url: item.image?.startsWith('http') ? item.image : `https://snackstorebh.com.br${item.image || '/perfumes/200.webp'}`
    }));

    if (shipping_fee && parseFloat(shipping_fee) > 0) {
      mpItems.push({
        id: 'frete_entrega',
        title: `Frete de Entrega (${shipping_carrier || 'Entrega Expressa'})`,
        quantity: 1,
        unit_price: Number(parseFloat(shipping_fee).toFixed(2)),
        currency_id: 'BRL'
      });
    }

    const cleanPhone = (customer.phone || '').replace(/\D/g, '');
    const cleanCep = (customer.cep || '').replace(/\D/g, '');

    const response = await preference.create({
      body: {
        items: mpItems,
        payer: {
          name: customer.name || 'Cliente',
          email: customer.email || 'contato@snackstorebh.com.br',
          phone: cleanPhone ? {
            area_code: cleanPhone.slice(0, 2) || '31',
            number: cleanPhone.slice(2) || cleanPhone
          } : undefined,
          address: {
            street_name: customer.street || customer.address || 'Belo Horizonte',
            street_number: parseInt(customer.number, 10) || 1,
            zip_code: cleanCep || '30000000'
          }
        },
        external_reference: String(order_number || order_id || Date.now()),
        back_urls: {
          success: 'https://snackstorebh.com.br/sucesso',
          failure: 'https://snackstorebh.com.br/falha',
          pending: 'https://snackstorebh.com.br/pendente'
        },
        auto_return: 'approved',
        notification_url: 'https://snackstorebh.com.br/api/webhooks/mercadopago'
      }
    });
    
    res.json({ id: response.id, init_point: response.init_point });
  } catch (error) {
    console.error('MP Preference Error:', error);
    res.status(500).json({ error: 'Erro ao criar preferência de pagamento: ' + error.message });
  }
});

app.post('/api/webhooks/mercadopago', async (req, res) => {
  try {
    const { type, data } = req.body;
    if (type === 'payment') {
      const payment = new Payment(mpClient);
      const paymentInfo = await payment.get({ id: data.id });
      
      const status = paymentInfo.status;
      if (status === 'approved') {
        console.log('Payment approved for ID:', data.id);
        const orderRef = paymentInfo.external_reference;
        if (orderRef) {
          let orderObj = null;
          if (isConnected) {
            try {
              const resO = await pool.query("UPDATE orders SET status = 'pago', updated_at = CURRENT_TIMESTAMP WHERE order_number = $1 OR id = $2 RETURNING *", [orderRef, isNaN(parseInt(orderRef)) ? -1 : parseInt(orderRef)]);
              if (resO.rows.length > 0) orderObj = resO.rows[0];
            } catch (err) {
              console.warn('DB webhook update error:', err.message);
            }
          }
          if (!orderObj) {
            orderObj = memoryStore.orders.find(o => o.order_number === orderRef || String(o.id) === orderRef);
            if (orderObj) orderObj.status = 'pago';
          }
          if (orderObj) {
            whatsappService.notifyPaymentApproved(orderObj).catch(e => console.warn('Erro WhatsApp Webhook Approved:', e.message));
          }
        }
      }
    }
    res.status(200).send('OK');
  } catch (error) {
    console.error('Webhook Error:', error);
    res.status(500).send('Internal Server Error');
  }
});

// Orders
app.get('/api/orders', async (req, res) => {
  const normalizeOrderObj = (o) => {
    let items = [];
    if (Array.isArray(o.items)) items = o.items;
    else if (Array.isArray(o.items_json)) items = o.items_json;
    else if (typeof o.items_json === 'string') {
      try { items = JSON.parse(o.items_json); } catch (_) { items = []; }
    } else if (typeof o.items === 'string') {
      try { items = JSON.parse(o.items); } catch (_) { items = []; }
    }
    return {
      ...o,
      total_amount: parseFloat(o.total_amount || 0),
      cost_amount: parseFloat(o.cost_amount || 0),
      items: items,
      items_json: items
    };
  };

  if (isConnected) {
    try {
      const result = await pool.query('SELECT * FROM orders ORDER BY created_at DESC');
      return res.json(result.rows.map(normalizeOrderObj));
    } catch (e) {
      console.warn('DB error on orders, using memory:', e.message);
    }
  }
  return res.json(memoryStore.orders.map(normalizeOrderObj));
});

app.post('/api/orders', async (req, res) => {
  const orderData = req.body;
  const orderNumber = orderData.order_number || ('SNK-' + Math.floor(1000 + Math.random() * 9000));

  // Validação de Pedido Mínimo de 5 unidades para Revendedores
  const isResellerOrder = Boolean(
    (orderNumber && orderNumber.startsWith('AT-')) ||
    orderData.is_reseller ||
    (Array.isArray(orderData.items) && orderData.items.some(i => i.unit_wholesale !== undefined))
  );
  const totalItemsUnits = (Array.isArray(orderData.items) ? orderData.items : []).reduce(
    (acc, it) => acc + (parseInt(it.quantity, 10) || 1), 0
  );
  if (isResellerOrder && totalItemsUnits < 5) {
    return res.status(400).json({
      error: 'O pedido mínimo para revendedor é de 5 unidades.',
      message: `Você informou ${totalItemsUnits} unidade(s). O pedido mínimo de revenda é de 5 unidades.`
    });
  }
  const total = parseFloat(orderData.total_amount || 0);
  const cost = parseFloat(orderData.cost_amount || (total * 0.45));
  const fulfillmentMode = orderData.fulfillment_mode || (Array.isArray(orderData.shipments) && orderData.shipments.length > 1 ? 'distributed' : 'single');
  const recipientCount = orderData.recipient_count || (Array.isArray(orderData.shipments) ? orderData.shipments.length : 1);
  const neutralPacking = Boolean(orderData.neutral_packing);

  // Helper to generate shipment records
  const createShipments = (orderId) => {
    const list = [];
    if (Array.isArray(orderData.shipments) && orderData.shipments.length > 0) {
      orderData.shipments.forEach((s, idx) => {
        list.push({
          shipment_number: `SHP-${orderNumber}-${String(idx + 1).padStart(2, '0')}`,
          order_id: orderId,
          customer_id: orderData.customer_id || null,
          recipient_id: s.recipient_id || null,
          recipient_name: s.recipient_name || s.name || orderData.customer_name,
          recipient_phone: s.recipient_phone || s.phone || orderData.customer_phone,
          recipient_address: s.recipient_address || s.address || orderData.customer_address,
          logistics_mode: s.logistics_mode || 'EXPRESSO',
          status: 'separacao',
          estimated_delivery: s.estimated_delivery || (s.logistics_mode === 'ECONOMICO_15' ? 'Até 15 dias úteis' : s.logistics_mode === 'PROGRAMADO_7' ? 'Até 7 dias úteis' : 'Entrega rápida em BH e Região'),
          tracking_code: null,
          neutral_packing: neutralPacking || Boolean(s.neutral_packing),
          notes: s.notes || orderData.notes || '',
          items_json: s.items || orderData.items || [],
          created_at: new Date().toISOString()
        });
      });
    } else {
      const itemsByMode = {};
      (orderData.items || []).forEach(item => {
        const rawM = item.logistics_mode || item.logisticsMode || 'EXPRESSO';
        const mode = rawM.toUpperCase().includes('ECONOM') ? 'ECONOMICO_15' : rawM.toUpperCase().includes('PROG') ? 'PROGRAMADO_7' : 'EXPRESSO';
        if (!itemsByMode[mode]) itemsByMode[mode] = [];
        itemsByMode[mode].push(item);
      });

      const modes = Object.keys(itemsByMode);
      if (modes.length === 0) modes.push('EXPRESSO');

      modes.forEach((mode, idx) => {
        const lead = mode === 'ECONOMICO_15' ? 'Até 15 dias úteis' : mode === 'PROGRAMADO_7' ? 'Até 7 dias úteis' : 'Entrega rápida em BH e Região';
        list.push({
          shipment_number: `SHP-${orderNumber}-${String(idx + 1).padStart(2, '0')}`,
          order_id: orderId,
          customer_id: orderData.customer_id || null,
          recipient_id: null,
          recipient_name: orderData.customer_name || 'Cliente Balcão',
          recipient_phone: orderData.customer_phone || '',
          recipient_address: orderData.customer_address || '',
          logistics_mode: mode,
          status: 'separacao',
          estimated_delivery: lead,
          tracking_code: null,
          neutral_packing: neutralPacking,
          notes: orderData.notes || '',
          items_json: itemsByMode[mode] || orderData.items || [],
          created_at: new Date().toISOString()
        });
      });
    }
    return list;
  };

  if (isConnected) {
    try {
      const insert = await pool.query(
        `INSERT INTO orders (order_number, customer_id, customer_name, customer_email, customer_phone, customer_address, items_json, total_amount, cost_amount, status, payment_method, notes, fulfillment_mode, recipient_count, neutral_packing)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING *`,
        [
          orderNumber,
          orderData.customer_id || null,
          orderData.customer_name || 'Cliente Balcão',
          orderData.customer_email || '',
          orderData.customer_phone || '',
          orderData.customer_address || '',
          JSON.stringify(orderData.items || []),
          total,
          cost,
          orderData.status || 'pendente',
          orderData.payment_method || 'Pix',
          orderData.notes || '',
          fulfillmentMode,
          recipientCount,
          neutralPacking
        ]
      );

      const createdOrder = insert.rows[0];

      await pool.query(
        'INSERT INTO financial_transactions (type, category, amount, description, payment_method, reference_order_id) VALUES ($1, $2, $3, $4, $5, $6)',
        ['receita', 'Venda de Pedido', total, 'Pedido ' + orderNumber, orderData.payment_method || 'Pix', createdOrder.id]
      );

      // Create shipments in DB
      const shipmentsToCreate = createShipments(createdOrder.id);
      for (const shp of shipmentsToCreate) {
        try {
          const sInsert = await pool.query(`
            INSERT INTO shipments (shipment_number, order_id, customer_id, recipient_id, recipient_name, recipient_phone, recipient_address, logistics_mode, status, estimated_delivery, tracking_code, neutral_packing, notes, items_json)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
            RETURNING *
          `, [
            shp.shipment_number, createdOrder.id, shp.customer_id, shp.recipient_id,
            shp.recipient_name, shp.recipient_phone, shp.recipient_address,
            shp.logistics_mode, shp.status, shp.estimated_delivery,
            shp.tracking_code, shp.neutral_packing, shp.notes, JSON.stringify(shp.items_json)
          ]);
          memoryStore.shipments.unshift(sInsert.rows[0]);
        } catch (sErr) {
          console.warn('DB error inserting shipment:', sErr.message);
          memoryStore.shipments.unshift(shp);
        }
      }

      const resultPayload = {
        ...createdOrder,
        total_amount: total,
        cost_amount: cost,
        items: orderData.items || [],
        shipments: shipmentsToCreate
      };
      memoryStore.orders.unshift(resultPayload);
      whatsappService.notifyOrderCreated(resultPayload).catch(e => console.warn('Erro WhatsApp OrderCreated:', e.message));
      return res.json(resultPayload);
    } catch (e) {
      console.warn('DB error inserting order, using memory:', e.message);
    }
  }

  const orderId = memoryStore.orders.length + 1;
  const newOrder = {
    id: orderId,
    order_number: orderNumber,
    customer_id: orderData.customer_id || null,
    customer_name: orderData.customer_name || 'Cliente Balcão',
    customer_email: orderData.customer_email || '',
    customer_phone: orderData.customer_phone || '',
    customer_address: orderData.customer_address || '',
    items: orderData.items || [],
    items_json: orderData.items || [],
    total_amount: total,
    cost_amount: cost,
    status: orderData.status || 'pendente',
    payment_method: orderData.payment_method || 'Pix',
    notes: orderData.notes || '',
    fulfillment_mode: fulfillmentMode,
    recipient_count: recipientCount,
    neutral_packing: neutralPacking,
    created_at: new Date().toISOString()
  };
  memoryStore.orders.unshift(newOrder);
  memoryStore.transactions.unshift({
    id: memoryStore.transactions.length + 1,
    type: 'receita',
    category: 'Venda de Pedido',
    amount: total,
    description: 'Pedido ' + orderNumber,
    payment_method: orderData.payment_method || 'Pix',
    created_at: new Date().toISOString()
  });

  const shipmentsCreated = createShipments(orderId);
  shipmentsCreated.forEach(s => {
    s.id = memoryStore.shipments.length + 1;
    memoryStore.shipments.unshift(s);
  });

  const finalMemoryOrder = { ...newOrder, shipments: shipmentsCreated };
  whatsappService.notifyOrderCreated(finalMemoryOrder).catch(e => console.warn('Erro WhatsApp OrderCreated:', e.message));
  return res.json(finalMemoryOrder);
});

// Update Order Status & Fulfillment Details
app.put('/api/orders/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status, payment_status, tracking_code, notes, order_number } = req.body;
  const numId = parseInt(id, 10);
  const targetNumber = order_number || String(id);

  if (isConnected) {
    try {
      const isNum = !isNaN(numId) && numId > 0;
      const query = isNum
        ? `UPDATE orders 
           SET status = COALESCE($1, status),
               notes = CASE WHEN $2::text IS NOT NULL THEN COALESCE(notes, '') || '\n' || $2::text ELSE notes END
           WHERE id = $3 OR order_number = $4
           RETURNING *`
        : `UPDATE orders 
           SET status = COALESCE($1, status),
               notes = CASE WHEN $2::text IS NOT NULL THEN COALESCE(notes, '') || '\n' || $2::text ELSE notes END
           WHERE order_number = $3
           RETURNING *`;
      const params = isNum
        ? [status || null, notes || null, numId, targetNumber]
        : [status || null, notes || null, targetNumber];

      const result = await pool.query(query, params);
      if (result.rows.length > 0) {
        const updated = result.rows[0];
        const idx = memoryStore.orders.findIndex(o => o.id === updated.id || o.order_number === updated.order_number || o.order_number === id);
        if (idx !== -1) memoryStore.orders[idx] = { ...memoryStore.orders[idx], ...updated, status: status || updated.status };

        const fullUpdated = {
          ...updated,
          tracking_code: tracking_code || updated.tracking_code,
          notes: notes || updated.notes,
          items: updated.items || updated.items_json
        };
        const statusToNotify = status || payment_status;
        if (statusToNotify) {
          whatsappService.handleOrderStatusChange(fullUpdated, statusToNotify, { tracking_code, notes }).catch(e => console.warn('Erro WhatsApp StatusChange:', e.message));
        }

        return res.json({
          ...updated,
          total_amount: parseFloat(updated.total_amount || 0),
          status: status || updated.status,
          payment_status: payment_status || updated.payment_status
        });
      }
    } catch (e) {
      console.warn('DB error updating order status:', e.message);
    }
  }

  const order = memoryStore.orders.find(o => (!isNaN(numId) && o.id === numId) || o.order_number === id || o.order_number === targetNumber || String(o.id) === String(id));
  if (order) {
    if (status) order.status = status;
    if (payment_status) order.payment_status = payment_status;
    if (tracking_code) order.tracking_code = tracking_code;
    if (notes) order.notes = (order.notes ? order.notes + '\n' : '') + notes;
    order.updated_at = new Date().toISOString();

    const statusToNotify = status || payment_status;
    if (statusToNotify) {
      whatsappService.handleOrderStatusChange(order, statusToNotify, { tracking_code, notes }).catch(e => console.warn('Erro WhatsApp StatusChange:', e.message));
    }
    return res.json(order);
  }
  return res.status(404).json({ error: 'Pedido não encontrado.' });
});

// Full update of order by Admin (Items, amounts, customer, notes, etc.)
app.put('/api/orders/:id', async (req, res) => {
  const { id } = req.params;
  const data = req.body;
  const numId = parseInt(id, 10);
  const totalAmount = parseFloat(data.total_amount || 0);
  const costAmount = parseFloat(data.cost_amount || 0);
  const items = Array.isArray(data.items) ? data.items : [];
  const targetNumber = data.order_number || String(id);

  if (isConnected) {
    try {
      const isNum = !isNaN(numId) && numId > 0;
      const query = isNum
        ? `UPDATE orders
           SET customer_name = COALESCE($1, customer_name),
               customer_phone = COALESCE($2, customer_phone),
               customer_address = COALESCE($3, customer_address),
               customer_email = COALESCE($4, customer_email),
               items_json = $5,
               total_amount = $6,
               cost_amount = $7,
               status = COALESCE($8, status),
               payment_method = COALESCE($9, payment_method),
               notes = COALESCE($10, notes)
           WHERE id = $11 OR order_number = $12
           RETURNING *`
        : `UPDATE orders
           SET customer_name = COALESCE($1, customer_name),
               customer_phone = COALESCE($2, customer_phone),
               customer_address = COALESCE($3, customer_address),
               customer_email = COALESCE($4, customer_email),
               items_json = $5,
               total_amount = $6,
               cost_amount = $7,
               status = COALESCE($8, status),
               payment_method = COALESCE($9, payment_method),
               notes = COALESCE($10, notes)
           WHERE order_number = $11
           RETURNING *`;

      const params = isNum
        ? [
            data.customer_name || null,
            data.customer_phone || null,
            data.customer_address || null,
            data.customer_email || null,
            JSON.stringify(items),
            totalAmount,
            costAmount,
            data.status || null,
            data.payment_method || null,
            data.notes || null,
            numId,
            targetNumber
          ]
        : [
            data.customer_name || null,
            data.customer_phone || null,
            data.customer_address || null,
            data.customer_email || null,
            JSON.stringify(items),
            totalAmount,
            costAmount,
            data.status || null,
            data.payment_method || null,
            data.notes || null,
            targetNumber
          ];

      const update = await pool.query(query, params);

      if (update.rows.length > 0) {
        const updated = update.rows[0];
        await pool.query('UPDATE financial_transactions SET amount = $1 WHERE reference_order_id = $2', [totalAmount, updated.id]).catch(() => {});
        const idx = memoryStore.orders.findIndex(o => o.id === updated.id || o.order_number === updated.order_number || o.order_number === targetNumber);
        const fullObj = {
          ...updated,
          total_amount: totalAmount,
          cost_amount: costAmount,
          items,
          items_json: items,
          status: data.status || updated.status
        };
        if (idx !== -1) memoryStore.orders[idx] = { ...memoryStore.orders[idx], ...fullObj };
        if (data.status) {
          whatsappService.handleOrderStatusChange(fullObj, data.status, { notes: data.notes }).catch(e => console.warn('Erro WhatsApp OrderUpdate DB:', e.message));
        }
        return res.json(fullObj);
      }
    } catch (e) {
      console.warn('DB error updating full order:', e.message);
    }
  }

  const order = memoryStore.orders.find(o => (!isNaN(numId) && o.id === numId) || o.order_number === id || o.order_number === targetNumber || String(o.id) === String(id));
  if (order) {
    if (data.customer_name) order.customer_name = data.customer_name;
    if (data.customer_phone) order.customer_phone = data.customer_phone;
    if (data.customer_address) order.customer_address = data.customer_address;
    if (data.customer_email) order.customer_email = data.customer_email;
    if (data.items) {
      order.items = items;
      order.items_json = items;
    }
    order.total_amount = totalAmount;
    order.cost_amount = costAmount;
    if (data.status) {
      order.status = data.status;
      whatsappService.handleOrderStatusChange(order, data.status, { notes: data.notes }).catch(e => console.warn('Erro WhatsApp OrderUpdate Mem:', e.message));
    }
    if (data.payment_method) order.payment_method = data.payment_method;
    if (data.notes !== undefined) order.notes = data.notes;
    if (data.shipping_amount !== undefined) order.shipping_amount = parseFloat(data.shipping_amount);
    if (data.discount_amount !== undefined) order.discount_amount = parseFloat(data.discount_amount);
    order.updated_at = new Date().toISOString();

    const tx = memoryStore.transactions.find(t => t.reference_order_id === order.id || t.description?.includes(order.order_number));
    if (tx) tx.amount = totalAmount;

    return res.json(order);
  }
  return res.status(404).json({ error: 'Pedido não encontrado.' });
});

// Batch operations on orders (bulk delete & bulk status update)
app.post('/api/orders/batch', async (req, res) => {
  const { ids, action, status } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Selecione ao menos um pedido.' });
  }

  const strIds = ids.map(String);
  const numIds = ids.map(i => parseInt(i, 10)).filter(n => !isNaN(n));

  if (action === 'delete') {
    if (isConnected) {
      try {
        const found = await pool.query(
          'SELECT id FROM orders WHERE id = ANY($1) OR order_number = ANY($2)',
          [numIds.length > 0 ? numIds : [-1], strIds]
        );
        const targetIds = found.rows.map(r => r.id);
        if (targetIds.length > 0) {
          await pool.query('DELETE FROM shipments WHERE order_id = ANY($1)', [targetIds]);
          await pool.query('DELETE FROM financial_transactions WHERE reference_order_id = ANY($1)', [targetIds]);
          await pool.query('DELETE FROM orders WHERE id = ANY($1)', [targetIds]);
        }
      } catch (e) {
        console.warn('DB error batch deleting orders:', e.message);
      }
    }

    const strSet = new Set(strIds);
    const removedOrderIds = new Set();
    const removedOrderNums = new Set();
    memoryStore.orders = memoryStore.orders.filter(o => {
      if (strSet.has(String(o.id)) || strSet.has(String(o.order_number))) {
        removedOrderIds.add(o.id);
        if (o.order_number) removedOrderNums.add(o.order_number);
        return false;
      }
      return true;
    });
    memoryStore.shipments = memoryStore.shipments.filter(s => !removedOrderIds.has(s.order_id));
    memoryStore.transactions = memoryStore.transactions.filter(t => !removedOrderIds.has(t.reference_order_id));
    return res.json({ success: true, count: strIds.length });
  }

  if (action === 'status' && status) {
    if (isConnected) {
      try {
        await pool.query(
          'UPDATE orders SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = ANY($2) OR order_number = ANY($3)',
          [status, numIds.length > 0 ? numIds : [-1], strIds]
        );
      } catch (e) {
        console.warn('DB error batch updating order status:', e.message);
      }
    }
    const strSet = new Set(strIds);
    memoryStore.orders.forEach(o => {
      if (strSet.has(String(o.id)) || strSet.has(String(o.order_number))) {
        o.status = status;
        o.updated_at = new Date().toISOString();
      }
    });
    return res.json({ success: true, count: strIds.length, status });
  }

  return res.status(400).json({ error: 'Ação em massa inválida.' });
});

// Delete order by Admin (Cascades to shipments & transactions)
app.delete('/api/orders/:id', async (req, res) => {
  const { id } = req.params;
  const numId = parseInt(id, 10);

  if (isConnected) {
    try {
      const findRes = await pool.query('SELECT id, order_number FROM orders WHERE id = $1 OR order_number = $2', [isNaN(numId) ? -1 : numId, String(id)]);
      if (findRes.rows.length > 0) {
        const oId = findRes.rows[0].id;
        await pool.query('DELETE FROM shipments WHERE order_id = $1', [oId]);
        await pool.query('DELETE FROM financial_transactions WHERE reference_order_id = $1', [oId]);
        await pool.query('DELETE FROM orders WHERE id = $1', [oId]);
      }
    } catch (e) {
      console.warn('DB error deleting order:', e.message);
    }
  }

  const orderIdx = memoryStore.orders.findIndex(o => o.id === numId || o.order_number === id);
  if (orderIdx !== -1) {
    const oId = memoryStore.orders[orderIdx].id;
    const oNum = memoryStore.orders[orderIdx].order_number;
    memoryStore.orders.splice(orderIdx, 1);
    memoryStore.shipments = memoryStore.shipments.filter(s => s.order_id !== oId);
    memoryStore.transactions = memoryStore.transactions.filter(t => t.reference_order_id !== oId && !t.description?.includes(oNum));
    return res.json({ success: true, id: oId, order_number: oNum });
  }

  return res.json({ success: true, id });
});

// Diagnostic endpoint for Mercado Pago credentials
app.get('/api/mercadopago/status', async (req, res) => {
  try {
    const meRes = await fetch('https://api.mercadopago.com/users/me', {
      headers: { Authorization: `Bearer ${MP_ACCESS_TOKEN}` }
    });
    const data = await meRes.json();
    const isTestUser = Boolean(data?.test_data?.test_user || (Array.isArray(data?.tags) && data.tags.includes('test_user')));
    return res.json({
      ok: meRes.ok,
      is_test_user: isTestUser,
      user_id: data?.id || null,
      nickname: data?.nickname || null,
      using_env_token: Boolean(process.env.MP_ACCESS_TOKEN),
      warning: isTestUser
        ? 'MP_ACCESS_TOKEN pertence a um usuário de TESTE (TESTUSER). O Mercado Pago bloqueia geração de Pix real (401 Unauthorized use of live credentials) com token de teste. Configure o Access Token de PRODUÇÃO da conta real na variável de ambiente MP_ACCESS_TOKEN.'
        : null
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Generate Mercado Pago Pix for an Order
app.post('/api/orders/:id/generate-pix', async (req, res) => {
  const { id } = req.params;
  let order = null;

  if (isConnected) {
    try {
      const dbRes = await pool.query('SELECT * FROM orders WHERE id::text = $1 OR order_number = $1 LIMIT 1', [String(id)]);
      if (dbRes.rows.length > 0) order = dbRes.rows[0];
    } catch (e) {
      console.warn('DB error on get order for pix:', e.message);
    }
  }
  if (!order) {
    order = memoryStore.orders.find(o => String(o.id) === String(id) || o.order_number === String(id));
  }

  if (!order) {
    return res.status(404).json({ success: false, error: 'Pedido não encontrado.' });
  }

  const amount = Number(parseFloat(order.total_amount || 0).toFixed(2));
  if (!amount || amount <= 0) {
    return res.status(400).json({ success: false, error: 'Valor do pedido inválido para geração de Pix.' });
  }

  // If this order already has a real Mercado Pago Pix generated and is still pending, reuse it
  if (order.pix_code && order.mp_payment_id && order.status !== 'pago' && order.status !== 'cancelado') {
    return res.json({
      success: true,
      order_id: order.id,
      order_number: order.order_number,
      total_amount: amount,
      status: order.status,
      payment_status: 'aguardando_pix',
      pix_code: order.pix_code,
      pix_qr_code_base64: order.pix_qr_code_base64 || '',
      mp_payment_id: order.mp_payment_id,
      order
    });
  }

  try {
    const payment = new Payment(mpClient);
    const rawEmail = (order.customer_email || '').trim().toLowerCase();
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail);
    const clientEmail = isValidEmail ? rawEmail : `cliente.${order.order_number || Date.now()}@snackstorebh.com.br`;

    const cleanName = (order.customer_name || 'Cliente').trim();
    const nameParts = cleanName.split(/\s+/);
    const firstName = nameParts[0] || 'Cliente';
    const lastName = nameParts.slice(1).join(' ') || 'SnackStore';

    // Expire Pix in 30 minutes
    const expirationDate = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const idempotencyKey = `pix-${order.order_number || order.id}-${Date.now()}`;

    const mpRes = await payment.create({
      body: {
        transaction_amount: amount,
        description: `Pedido ${order.order_number || order.id} - Snack Store BH`,
        payment_method_id: 'pix',
        external_reference: String(order.order_number || order.id),
        notification_url: 'https://snackstorebh.com.br/api/webhooks/mercadopago',
        date_of_expiration: expirationDate,
        payer: {
          email: clientEmail,
          first_name: firstName,
          last_name: lastName
        }
      },
      requestOptions: {
        idempotencyKey
      }
    });

    const txData = mpRes?.point_of_interaction?.transaction_data;
    if (!txData?.qr_code) {
      throw new Error('Mercado Pago não retornou o código QR Pix na resposta.');
    }

    const pixCode = txData.qr_code;
    const qrCodeBase64 = txData.qr_code_base64 || '';
    const paymentId = String(mpRes.id);
    const updatedStatus = order.status === 'pendente' ? 'aguardando_pagamento' : order.status;

    if (isConnected) {
      try {
        await pool.query(`
          UPDATE orders
          SET status = $1,
              pix_code = $2,
              pix_qr_code_base64 = $3,
              mp_payment_id = $4,
              notes = COALESCE(notes, '') || $5,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = $6
        `, [updatedStatus, pixCode, qrCodeBase64, paymentId, `\n[PIX MP #${paymentId} Gerado]`, order.id]);
      } catch (e) {
        console.warn('DB error updating pix into order:', e.message);
      }
    }

    order.pix_code = pixCode;
    order.pix_qr_code_base64 = qrCodeBase64;
    order.mp_payment_id = paymentId;
    order.payment_status = 'aguardando_pix';
    order.status = updatedStatus;

    const memIdx = memoryStore.orders.findIndex(o => o.id === order.id || o.order_number === order.order_number);
    if (memIdx !== -1) {
      memoryStore.orders[memIdx] = { ...memoryStore.orders[memIdx], ...order };
    }

    return res.json({
      success: true,
      order_id: order.id,
      order_number: order.order_number,
      total_amount: amount,
      status: order.status,
      payment_status: 'aguardando_pix',
      pix_code: pixCode,
      pix_qr_code_base64: qrCodeBase64,
      mp_payment_id: paymentId,
      ticket_url: txData.ticket_url || null,
      order
    });
  } catch (mpErr) {
    const mpStatus = mpErr?.status || 502;
    const mpMsg = mpErr?.message || 'Erro desconhecido no Mercado Pago';
    const isUnauthorizedLive = mpStatus === 401 || /Unauthorized use of live credentials/i.test(mpMsg);
    console.error('❌ Mercado Pago API Pix generation error:', mpStatus, mpMsg, mpErr?.causes || '');

    return res.status(mpStatus === 401 ? 401 : 502).json({
      success: false,
      is_test_credentials: isUnauthorizedLive,
      error: isUnauthorizedLive
        ? 'Credencial do Mercado Pago inválida para Pix em produção (token de usuário de teste). Configure o Access Token de Produção real na variável MP_ACCESS_TOKEN.'
        : `Não foi possível gerar o QR Code Pix oficial no Mercado Pago: ${mpMsg}`,
      mp_details: mpErr?.causes || null
    });
  }
});

// Check real-time payment status for an order (used for Pix auto-confirmation polling)
app.get('/api/orders/:id/payment-status', async (req, res) => {
  const { id } = req.params;
  let order = null;

  if (isConnected) {
    try {
      const dbRes = await pool.query('SELECT * FROM orders WHERE id::text = $1 OR order_number = $1 LIMIT 1', [String(id)]);
      if (dbRes.rows.length > 0) order = dbRes.rows[0];
    } catch (e) {
      console.warn('DB error checking payment status:', e.message);
    }
  }
  if (!order) {
    order = memoryStore.orders.find(o => String(o.id) === String(id) || o.order_number === String(id));
  }

  if (!order) {
    return res.status(404).json({ error: 'Pedido não encontrado.' });
  }

  if (order.status === 'pago') {
    return res.json({ paid: true, status: 'pago', mp_status: 'approved' });
  }

  if (order.mp_payment_id) {
    try {
      const payment = new Payment(mpClient);
      const mpInfo = await payment.get({ id: order.mp_payment_id });
      if (mpInfo?.status === 'approved') {
        if (isConnected) {
          await pool.query("UPDATE orders SET status = 'pago', updated_at = CURRENT_TIMESTAMP WHERE id = $1", [order.id]).catch(() => {});
        }
        order.status = 'pago';
        const memIdx = memoryStore.orders.findIndex(o => o.id === order.id || o.order_number === order.order_number);
        if (memIdx !== -1) memoryStore.orders[memIdx].status = 'pago';
        whatsappService.notifyPaymentApproved(order).catch(e => console.warn('Erro WhatsApp Poll Approved:', e.message));
        return res.json({ paid: true, status: 'pago', mp_status: 'approved' });
      }
      return res.json({ paid: false, status: order.status, mp_status: mpInfo?.status || 'pending' });
    } catch (err) {
      console.warn('Erro ao consultar status do pagamento MP:', err.message);
    }
  }

  return res.json({ paid: false, status: order.status, mp_status: 'pending' });
});

// Financial summary & transactions
app.get('/api/finance/summary', async (req, res) => {
  let ordersList = memoryStore.orders;
  let txList = memoryStore.transactions;

  if (isConnected) {
    try {
      const ordersRes = await pool.query('SELECT total_amount, cost_amount, status FROM orders');
      const txRes = await pool.query('SELECT * FROM financial_transactions');
      ordersList = ordersRes.rows;
      txList = txRes.rows;
    } catch (e) {
      console.warn('DB error on finance summary:', e.message);
    }
  }

  const receitaBruta = ordersList
    .filter(o => o.status !== 'cancelado')
    .reduce((acc, o) => acc + parseFloat(o.total_amount || 0), 0);

  const custoTotal = ordersList
    .filter(o => o.status !== 'cancelado')
    .reduce((acc, o) => acc + parseFloat(o.cost_amount || (parseFloat(o.total_amount || 0) * 0.45)), 0);

  const despesasExtras = txList
    .filter(t => t.type === 'despesa')
    .reduce((acc, t) => acc + parseFloat(t.amount || 0), 0);

  const lucroLiquido = receitaBruta - custoTotal - despesasExtras;
  const margem = receitaBruta > 0 ? ((lucroLiquido / receitaBruta) * 100).toFixed(1) : 0;
  const ticketMedio = ordersList.length > 0 ? (receitaBruta / ordersList.length).toFixed(2) : 0;

  return res.json({
    receitaBruta,
    custoTotal,
    despesasExtras,
    lucroLiquido,
    margem,
    ticketMedio,
    totalPedidos: ordersList.length,
    transactionsCount: txList.length
  });
});

app.get('/api/finance/transactions', async (req, res) => {
  if (isConnected) {
    try {
      const result = await pool.query('SELECT * FROM financial_transactions ORDER BY created_at DESC, id DESC');
      memoryStore.transactions = result.rows.map(r => ({
        ...r,
        amount: parseFloat(r.amount || 0)
      }));
      return res.json(memoryStore.transactions);
    } catch (e) {
      console.warn('DB error loading financial_transactions:', e.message);
    }
  }
  return res.json(memoryStore.transactions);
});

app.post('/api/finance/transactions', async (req, res) => {
  const { type, category, amount, description, payment_method } = req.body;
  const txType = type === 'receita' ? 'receita' : 'despesa';
  const txCategory = category || 'Geral';
  const txAmount = Number(parseFloat(amount || 0).toFixed(2));
  const txDescription = description || txCategory;
  const txMethod = payment_method || 'Pix';

  if (isConnected) {
    try {
      const insert = await pool.query(
        `INSERT INTO financial_transactions (type, category, amount, description, payment_method)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [txType, txCategory, txAmount, txDescription, txMethod]
      );
      if (insert.rows.length > 0) {
        const created = { ...insert.rows[0], amount: parseFloat(insert.rows[0].amount || 0) };
        memoryStore.transactions.unshift(created);
        return res.status(201).json(created);
      }
    } catch (e) {
      console.warn('DB error inserting financial_transaction:', e.message);
    }
  }

  const newTx = {
    id: Date.now(),
    type: txType,
    category: txCategory,
    amount: txAmount,
    description: txDescription,
    payment_method: txMethod,
    created_at: new Date().toISOString()
  };
  memoryStore.transactions.unshift(newTx);
  return res.status(201).json(newTx);
});

app.put('/api/finance/transactions/:id', async (req, res) => {
  const numId = parseInt(req.params.id, 10);
  const { type, category, amount, description, payment_method } = req.body;
  const txAmount = amount !== undefined ? Number(parseFloat(amount || 0).toFixed(2)) : null;

  if (isConnected) {
    try {
      const update = await pool.query(
        `UPDATE financial_transactions
         SET type = COALESCE($1, type),
             category = COALESCE($2, category),
             amount = COALESCE($3, amount),
             description = COALESCE($4, description),
             payment_method = COALESCE($5, payment_method)
         WHERE id = $6
         RETURNING *`,
        [type || null, category || null, txAmount, description || null, payment_method || null, numId]
      );
      if (update.rows.length > 0) {
        const updated = { ...update.rows[0], amount: parseFloat(update.rows[0].amount || 0) };
        const idx = memoryStore.transactions.findIndex(t => t.id === numId);
        if (idx !== -1) memoryStore.transactions[idx] = updated;
        return res.json(updated);
      }
    } catch (e) {
      console.warn('DB error updating financial_transaction:', e.message);
    }
  }

  const tx = memoryStore.transactions.find(t => t.id === numId);
  if (tx) {
    if (type) tx.type = type;
    if (category) tx.category = category;
    if (txAmount !== null) tx.amount = txAmount;
    if (description) tx.description = description;
    if (payment_method) tx.payment_method = payment_method;
    return res.json(tx);
  }
  return res.status(404).json({ error: 'Movimentação não encontrada.' });
});

app.delete('/api/finance/transactions/:id', async (req, res) => {
  const numId = parseInt(req.params.id, 10);

  if (isConnected) {
    try {
      await pool.query('DELETE FROM financial_transactions WHERE id = $1', [numId]);
    } catch (e) {
      console.warn('DB error deleting financial_transaction:', e.message);
    }
  }

  memoryStore.transactions = memoryStore.transactions.filter(t => t.id !== numId);
  return res.json({ success: true, id: numId });
});

app.post('/api/finance/transactions/batch', async (req, res) => {
  const { ids, action } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Selecione ao menos uma movimentação.' });
  }
  const numIds = ids.map(i => parseInt(i, 10)).filter(n => !isNaN(n));

  if (action === 'delete') {
    if (isConnected) {
      try {
        await pool.query('DELETE FROM financial_transactions WHERE id = ANY($1)', [numIds]);
      } catch (e) {
        console.warn('DB error batch deleting financial_transactions:', e.message);
      }
    }
    const idSet = new Set(numIds);
    memoryStore.transactions = memoryStore.transactions.filter(t => !idSet.has(t.id));
    return res.json({ success: true, count: numIds.length });
  }

  return res.status(400).json({ error: 'Ação em massa inválida.' });
});

// WhatsApp Integration Endpoints (Evolution API)
app.get('/api/whatsapp/status', async (req, res) => {
  const status = await whatsappService.getConnectionStatus();
  return res.json(status);
});

app.post('/api/whatsapp/test', async (req, res) => {
  const { phone, message } = req.body;
  const targetPhone = phone || process.env.ADMIN_WHATSAPP_PHONE || '5531988868362';
  const text = message || '🔔 *Snack Store BH:* Teste de notificação automática via WhatsApp!';
  const result = await whatsappService.sendTextMessage(targetPhone, text);
  return res.json({ result, target: targetPhone });
});

// Serve static frontend SPA
app.use((req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

app.listen(PORT, () => {
  console.log(`🚀 Snack Store API rodando na porta ${PORT}`);
  console.log(`📡 URL PostgreSQL configurada: postgres://storegress:***@var_hub_storegress:5432/storegress`);
});
