// API client with transparent resilience & local sync engine
import { perfumes as initialPerfumes } from '../perfumesData.js';

export function getDefaultLogistics(price, stock) {
  const basePrice = parseFloat(price) || 69.90;
  const progPrice = Math.max(10, Math.round((basePrice * 0.88) * 10) / 10);
  const econPrice = Math.max(10, Math.round((basePrice * 0.78) * 10) / 10);
  const stockNum = parseInt(stock, 10) || 0;

  return {
    expresso: {
      active: stockNum > 0,
      price: basePrice,
      stock: stockNum,
      lead_time: 'Entrega rápida em BH e Região',
      label: 'Expresso',
      badge: '⚡ EXPRESSO'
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

const STORAGE_KEYS = {
  PRODUCTS: 'snack_store_products',
  CATEGORIES: 'snack_store_categories',
  TAGS: 'snack_store_tags',
  ORDERS: 'snack_store_orders',
  TRANSACTIONS: 'snack_store_transactions',
  USERS: 'snack_store_users',
  AUTH_USER: 'snack_store_auth_user',
  TOKEN: 'snack_store_token',
  RECIPIENTS: 'snack_store_recipients',
  SHIPMENTS: 'snack_store_shipments',
  LOGISTICS_SETTINGS: 'snack_store_logistics_settings'
};

// Safe localStorage writer that never crashes with QuotaExceededError
function stripBase64FromProducts(value) {
  if (typeof value !== 'string') return value;
  if (!value.includes('data:image/')) return value;
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) {
      const cleaned = parsed.map(item => {
        if (!item || typeof item !== 'object') return item;
        const copy = { ...item };
        if (typeof copy.image === 'string' && copy.image.startsWith('data:image/')) {
          copy.image = '/perfumes/200.webp';
        }
        if (Array.isArray(copy.images)) {
          copy.images = copy.images.filter(img => typeof img === 'string' && !img.startsWith('data:image/'));
          if (copy.images.length === 0) copy.images = [copy.image || '/perfumes/200.webp'];
        }
        return copy;
      });
      return JSON.stringify(cleaned);
    }
  } catch (e) {}
  return value;
}

function safeSetItem(key, value) {
  if (typeof window === 'undefined') return;
  const serialized = key === STORAGE_KEYS.PRODUCTS ? stripBase64FromProducts(value) : value;
  try {
    localStorage.setItem(key, serialized);
  } catch (err) {
    // QuotaExceededError: evict bulky replaceable caches and retry once
    try {
      localStorage.removeItem(STORAGE_KEYS.PRODUCTS);
      localStorage.removeItem(STORAGE_KEYS.SHIPMENTS);
      localStorage.removeItem(STORAGE_KEYS.TRANSACTIONS);
      if (key !== STORAGE_KEYS.PRODUCTS) {
        localStorage.setItem(key, serialized);
      }
    } catch (retryErr) {
      // Never crash the UI due to localStorage quota limits
      console.warn('Local cache skipped (quota):', key);
    }
  }
}

const DEFAULT_CATEGORIES = [
  { id: 1, name: 'Todos os Perfumes', slug: 'mini-perfumes-25ml', description: 'Coleção completa de miniaturas de perfumes importados 25ml' },
  { id: 2, name: 'Brand Collection', slug: 'brand-collection', description: 'Fragrâncias inspiradas nos perfumes mais famosos do mundo' },
  { id: 3, name: 'Arabic Collection', slug: 'perfumes-arabes', description: 'Perfumes árabes originais Lattafa, Armaf, Afnan e mais' },
  { id: 4, name: 'Femininos', slug: 'perfumes-femininos', description: 'Mini perfumes importados para mulheres elegantes' },
  { id: 5, name: 'Masculinos', slug: 'perfumes-masculinos', description: 'Miniaturas masculinas com notas marcantes' },
  { id: 6, name: 'Unissex', slug: 'mini-perfumes-unissex', description: 'Fragrâncias compartilháveis sofisticadas' },
  { id: 7, name: 'Para Presente', slug: 'mini-perfumes-para-presente', description: 'Opções ideais de perfumes para presentear' },
  { id: 8, name: 'Em BH', slug: 'mini-perfumes-em-bh', description: 'Miniaturas com pronta entrega e frete rápido em BH' },
  { id: 9, name: 'Coleção Nova', slug: 'colecao-nova', description: 'Nova coleção autoral com fotos exclusivas, alta fixação e catálogo premium' }
];

const DEFAULT_TAGS = [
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
];

const CATALOG_SYNC_VERSION = '2026_v10_atacado_stock_sync';

// Seed initial data if not present or outdated in localStorage
function initLocalStorage() {
  if (typeof window === 'undefined') return;

  const currentVersion = localStorage.getItem('snack_store_catalog_version');
  const needsSync = currentVersion !== CATALOG_SYNC_VERSION || !localStorage.getItem(STORAGE_KEYS.PRODUCTS);

  if (needsSync) {
    safeSetItem('snack_store_catalog_version', CATALOG_SYNC_VERSION);
    const seeded = initialPerfumes.map(p => ({
      ...p,
      cost_price: p.cost_price || Math.round(p.price * 0.45 * 100) / 100,
      stock: typeof p.stock === 'number' ? p.stock : 10,
      min_stock: p.min_stock || 5,
      is_active: p.is_active !== undefined ? p.is_active : true,
      images: Array.isArray(p.images) && p.images.length > 0 ? p.images : (p.image ? [p.image] : ['/perfumes/200.webp']),
      tags: Array.isArray(p.tags) ? p.tags : []
    }));
    safeSetItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(seeded));
    safeSetItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(DEFAULT_CATEGORIES));
    safeSetItem(STORAGE_KEYS.TAGS, JSON.stringify(DEFAULT_TAGS));
  }

  const defaultAdmin = { id: 1, name: 'Administrador Snack Store', username: 'admin', email: 'admin@snackstorebh.com.br', password: 'Samuca824655!', role: 'admin', phone: '553175650503', status: 'ativo', created_at: new Date().toISOString() };
  const currentUsers = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
  const adminIndex = currentUsers.findIndex(u => u.role === 'admin' || u.username === 'admin' || u.email === 'admin@snackstorebh.com.br');
  if (adminIndex !== -1) {
    currentUsers[adminIndex] = { ...currentUsers[adminIndex], username: 'admin', password: 'Samuca824655!' };
    // Ensure revendedor exists in currentUsers
    if (!currentUsers.some(u => u.role === 'revendedor')) {
      currentUsers.push({
        id: Math.max(...currentUsers.map(u => u.id || 0)) + 1,
        name: 'Camila Revendedora VIP',
        username: 'revendedor',
        email: 'revendedor@snackstorebh.com.br',
        password: 'revenda123',
        role: 'revendedor',
        phone: '5531998765432',
        status: 'ativo',
        created_at: new Date().toISOString()
      });
    }
    safeSetItem(STORAGE_KEYS.USERS, JSON.stringify(currentUsers));
  } else {
    const defaultUsers = [
      defaultAdmin,
      { id: 2, name: 'Gerente de Operações', username: 'gerente', email: 'gerente@snackstorebh.com.br', password: 'gerente123', role: 'gerente', phone: '553175650503', status: 'ativo', created_at: new Date().toISOString() },
      { id: 3, name: 'Lucas Comprador', username: 'cliente', email: 'cliente@snackstorebh.com.br', password: 'cliente123', role: 'comprador', phone: '5531988776655', status: 'ativo', created_at: new Date().toISOString() },
      { id: 4, name: 'Camila Revendedora VIP', username: 'revendedor', email: 'revendedor@snackstorebh.com.br', password: 'revenda123', role: 'revendedor', phone: '5531998765432', status: 'ativo', created_at: new Date().toISOString() }
    ];
    safeSetItem(STORAGE_KEYS.USERS, JSON.stringify(defaultUsers));
  }

  if (!localStorage.getItem(STORAGE_KEYS.ORDERS)) {
    const defaultOrders = [
      {
        id: 1,
        order_number: 'SNK-9021',
        customer_id: 3,
        customer_name: 'Lucas Comprador',
        customer_email: 'cliente@snackstorebh.com.br',
        customer_phone: '5531988776655',
        customer_address: 'Rua da Bahia, 1200 - Lourdes, Belo Horizonte - MG',
        items: [
          { code: 'A001', name: 'Perfume Lattafa Asad 25ml', price: 79.90, cost_price: 38.00, quantity: 2, volume: '25ml' },
          { code: 'A002', name: 'Perfume Lattafa Yara 25ml', price: 79.90, cost_price: 38.00, quantity: 1, volume: '25ml' }
        ],
        total_amount: 239.70,
        cost_amount: 114.00,
        status: 'pago',
        payment_method: 'Pix',
        notes: 'Entregar na portaria até as 18h.',
        created_at: new Date(Date.now() - 3600000 * 5).toISOString()
      },
      {
        id: 2,
        order_number: 'SNK-9022',
        customer_id: null,
        customer_name: 'Mariana Silva',
        customer_email: 'mariana.silva@gmail.com',
        customer_phone: '5531991223344',
        customer_address: 'Av. Afonso Pena, 3000 - Funcionários, BH',
        items: [
          { code: 'A003', name: 'Perfume Lattafa Yara Tous Laranja 25ml', price: 79.90, cost_price: 38.00, quantity: 1, volume: '25ml' }
        ],
        total_amount: 79.90,
        cost_amount: 38.00,
        status: 'separacao',
        payment_method: 'Cartão de Crédito',
        notes: 'Presente de aniversário',
        created_at: new Date(Date.now() - 3600000 * 2).toISOString()
      }
    ];
    safeSetItem(STORAGE_KEYS.ORDERS, JSON.stringify(defaultOrders));
  }

  if (!localStorage.getItem(STORAGE_KEYS.TRANSACTIONS)) {
    const defaultTx = [
      { id: 1, type: 'receita', category: 'Venda de Pedido', amount: 239.70, description: 'Pedido SNK-9021', payment_method: 'Pix', created_at: new Date(Date.now() - 3600000 * 5).toISOString() },
      { id: 2, type: 'receita', category: 'Venda de Pedido', amount: 79.90, description: 'Pedido SNK-9022', payment_method: 'Cartão de Crédito', created_at: new Date(Date.now() - 3600000 * 2).toISOString() },
      { id: 3, type: 'despesa', category: 'Embalagens & Envio', amount: 55.00, description: 'Caixas rígidas e fitas personalizadas', payment_method: 'Pix', created_at: new Date(Date.now() - 86400000).toISOString() }
    ];
    safeSetItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(defaultTx));
  }

  if (!localStorage.getItem(STORAGE_KEYS.LOGISTICS_SETTINGS)) {
    safeSetItem(STORAGE_KEYS.LOGISTICS_SETTINGS, JSON.stringify({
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
    }));
  }

  if (!localStorage.getItem(STORAGE_KEYS.RECIPIENTS)) {
    safeSetItem(STORAGE_KEYS.RECIPIENTS, JSON.stringify([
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
    ]));
  }

  if (!localStorage.getItem(STORAGE_KEYS.SHIPMENTS)) {
    safeSetItem(STORAGE_KEYS.SHIPMENTS, JSON.stringify([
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
        notes: 'Entregar na portaria até as 18h.',
        items_json: [
          { code: 'A001', name: 'Perfume Lattafa Asad 25ml', price: 79.90, quantity: 2, volume: '25ml', logistics_mode: 'EXPRESSO' },
          { code: 'A002', name: 'Perfume Lattafa Yara 25ml', price: 79.90, quantity: 1, volume: '25ml', logistics_mode: 'EXPRESSO' }
        ],
        created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
        updated_at: new Date().toISOString()
      }
    ]));
  }

  // Ensure stored products have logistics_config
  try {
    const rawProds = JSON.parse(localStorage.getItem(STORAGE_KEYS.PRODUCTS) || '[]');
    let changed = false;
    const enriched = rawProds.map(p => {
      if (!p.logistics_config) {
        changed = true;
        return {
          ...p,
          logistics_config: getDefaultLogistics(p.price, p.stock),
          logistics_updated_at: p.logistics_updated_at || new Date().toISOString(),
          logistics_updated_by: p.logistics_updated_by || 'Sistema'
        };
      }
      return p;
    });
    if (changed) {
      safeSetItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(enriched));
    }
  } catch (e) {}
}

initLocalStorage();

// Helper to fetch with fallback
let backendOfflineCache = false;
async function fetchSafe(url, options = {}) {
  if (backendOfflineCache && (!options.method || options.method === 'GET')) {
    return null;
  }
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data && data.__offlineFallback) {
      backendOfflineCache = true;
      return null;
    }
    backendOfflineCache = false;
    return data;
  } catch (err) {
    return null;
  }
}

export const apiService = {
  // DB status check
  async getDbStatus() {
    const remote = await fetchSafe('/api/status/db');
    if (remote) return remote;
    return {
      connected: false,
      host: 'var_hub_storegress:5432',
      url: 'postgres://storegress:***@var_hub_storegress:5432/storegress?sslmode=disable',
      database: 'storegress',
      mode: 'Híbrido Sincronizado (Local / Docker Host)'
    };
  },

  // Auth
  async login(identifier, password) {
    const remote = await fetchSafe('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ login: identifier, password })
    });

    if (remote && remote.success) {
      if (typeof window !== 'undefined') {
        safeSetItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(remote.user));
        safeSetItem(STORAGE_KEYS.TOKEN, remote.token);
      }
      return remote;
    }

    if (typeof window !== 'undefined') {
      const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
      const found = users.find(u => 
        (u.email?.toLowerCase() === identifier.toLowerCase() || u.username?.toLowerCase() === identifier.toLowerCase()) && 
        u.password === password
      );

      if (found) {
        const { password: _, ...safeUser } = found;
        safeSetItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(safeUser));
        safeSetItem(STORAGE_KEYS.TOKEN, 'local_jwt_' + safeUser.id);
        return { success: true, user: safeUser, token: 'local_jwt_' + safeUser.id };
      }
    }

    throw new Error(remote?.message || 'Usuário ou senha incorretos.');
  },

  async register(data) {
    const remote = await fetchSafe('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data)
    });

    if (remote && remote.success) {
      if (typeof window !== 'undefined') {
        safeSetItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(remote.user));
        safeSetItem(STORAGE_KEYS.TOKEN, remote.token);
      }
      return remote;
    }

    if (typeof window !== 'undefined') {
      const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
      if (users.some(u => u.email.toLowerCase() === data.email.toLowerCase())) {
        throw new Error('E-mail já cadastrado.');
      }
      const newUser = {
        id: users.length + 1,
        name: data.name,
        email: data.email,
        username: data.username || data.email.split('@')[0],
        password: data.password,
        phone: data.phone || '',
        role: data.role || 'comprador',
        status: 'ativo',
        created_at: new Date().toISOString()
      };
      users.push(newUser);
      safeSetItem(STORAGE_KEYS.USERS, JSON.stringify(users));

      const { password: _, ...safeUser } = newUser;
      safeSetItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(safeUser));
      safeSetItem(STORAGE_KEYS.TOKEN, 'local_jwt_' + safeUser.id);
      return { success: true, user: safeUser, token: 'local_jwt_' + safeUser.id };
    }

    throw new Error('Falha ao cadastrar usuário.');
  },

  getCurrentUser() {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEYS.AUTH_USER);
    return raw ? JSON.parse(raw) : null;
  },

  logout() {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
  },

  // Users management
  async getUsers() {
    const remote = await fetchSafe('/api/users');
    if (remote && Array.isArray(remote)) {
      return remote;
    }
    if (typeof window === 'undefined') return [];
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
  },

  async updateUserRole(id, role) {
    const remote = await fetchSafe(`/api/users/${id}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role })
    });
    if (typeof window !== 'undefined') {
      const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
      const updated = users.map(u => u.id === id ? { ...u, role } : u);
      safeSetItem(STORAGE_KEYS.USERS, JSON.stringify(updated));

      const current = this.getCurrentUser();
      if (current && current.id === id) {
        current.role = role;
        safeSetItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(current));
      }
    }
    return remote;
  },

  async updateUserStatus(id, status) {
    const remote = await fetchSafe(`/api/users/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
    if (typeof window !== 'undefined') {
      const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
      const updated = users.map(u => u.id === id ? { ...u, status } : u);
      safeSetItem(STORAGE_KEYS.USERS, JSON.stringify(updated));
    }
    return remote;
  },

  async createUser(data) {
    const remote = await fetchSafe('/api/users', {
      method: 'POST',
      body: JSON.stringify(data)
    });

    if (remote && remote.success) {
      if (typeof window !== 'undefined') {
        const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
        if (!users.some(u => u.id === remote.user.id)) {
          users.push({ ...remote.user, password: data.password });
          safeSetItem(STORAGE_KEYS.USERS, JSON.stringify(users));
        }
      }
      return remote;
    }

    if (typeof window !== 'undefined') {
      const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
      if (users.some(u => u.email.toLowerCase() === data.email.toLowerCase())) {
        return { success: false, message: 'E-mail já cadastrado.' };
      }
      const newUser = {
        id: users.length > 0 ? Math.max(...users.map(u => u.id || 0)) + 1 : 1,
        name: data.name,
        email: data.email,
        username: data.username || data.email.split('@')[0],
        password: data.password,
        phone: data.phone || '',
        role: data.role || 'comprador',
        status: data.status || 'ativo',
        created_at: new Date().toISOString()
      };
      users.push(newUser);
      safeSetItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      const { password: _, ...safeUser } = newUser;
      return { success: true, user: safeUser };
    }

    return { success: false, message: 'Falha ao cadastrar usuário.' };
  },

  async updateUser(id, data) {
    const remote = await fetchSafe(`/api/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
    if (typeof window !== 'undefined') {
      const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
      const updated = users.map(u => u.id === id ? { ...u, ...data, ...(remote?.user || {}) } : u);
      safeSetItem(STORAGE_KEYS.USERS, JSON.stringify(updated));
    }
    return remote || { success: true, user: { id, ...data } };
  },

  async bulkUsers(ids, payload) {
    const remote = await fetchSafe('/api/users/batch', {
      method: 'POST',
      body: JSON.stringify({ ids, ...payload })
    });
    if (typeof window !== 'undefined') {
      const idSet = new Set(ids);
      let users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
      if (payload.action === 'delete') {
        users = users.filter(u => !idSet.has(u.id) || u.email?.toLowerCase() === 'admin@snackstorebh.com.br');
      } else if (payload.action === 'role' && payload.role) {
        users = users.map(u => (idSet.has(u.id) && u.email?.toLowerCase() !== 'admin@snackstorebh.com.br') ? { ...u, role: payload.role } : u);
      } else if (payload.action === 'status' && payload.status) {
        users = users.map(u => (idSet.has(u.id) && u.email?.toLowerCase() !== 'admin@snackstorebh.com.br') ? { ...u, status: payload.status } : u);
      }
      safeSetItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    }
    return remote || { success: true, count: ids.length };
  },

  async deleteUser(id) {
    const remote = await fetchSafe(`/api/users/${id}`, {
      method: 'DELETE'
    });
    if (typeof window !== 'undefined') {
      const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
      const filtered = users.filter(u => u.id !== id);
      safeSetItem(STORAGE_KEYS.USERS, JSON.stringify(filtered));
    }
    return remote || { success: true };
  },

  async resetUserPassword(id, password) {
    const remote = await fetchSafe(`/api/users/${id}/password`, {
      method: 'PUT',
      body: JSON.stringify({ password })
    });
    if (typeof window !== 'undefined') {
      const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
      const updated = users.map(u => u.id === id ? { ...u, password } : u);
      safeSetItem(STORAGE_KEYS.USERS, JSON.stringify(updated));
    }
    return remote || { success: true };
  },

  // ==========================================
  // PRODUCTS (FULL SYNC WITH BACKEND & STORAGE)
  // ==========================================

  getStoredProducts() {
    if (typeof window === 'undefined') return initialPerfumes;
    const currentVersion = localStorage.getItem('snack_store_catalog_version');
    if (currentVersion !== CATALOG_SYNC_VERSION) {
      initLocalStorage();
      return initialPerfumes;
    }
    const stored = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length >= initialPerfumes.length) return parsed;
        initLocalStorage();
        return initialPerfumes;
      } catch (e) {
        return initialPerfumes;
      }
    }
    return initialPerfumes;
  },

  resetAndSyncCatalog() {
    if (typeof window === 'undefined') return initialPerfumes;
    safeSetItem('snack_store_catalog_version', CATALOG_SYNC_VERSION);
    const seeded = initialPerfumes.map(p => ({
      ...p,
      cost_price: p.cost_price || Math.round(p.price * 0.45 * 100) / 100,
      stock: typeof p.stock === 'number' ? p.stock : 10,
      min_stock: p.min_stock || 5,
      is_active: p.is_active !== undefined ? p.is_active : true,
      images: Array.isArray(p.images) && p.images.length > 0 ? p.images : (p.image ? [p.image] : ['/perfumes/200.webp']),
      tags: Array.isArray(p.tags) ? p.tags : []
    }));
    safeSetItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(seeded));
    safeSetItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(DEFAULT_CATEGORIES));
    safeSetItem(STORAGE_KEYS.TAGS, JSON.stringify(DEFAULT_TAGS));
    return seeded;
  },

  async getProducts() {
    // Try remote server first
    const remote = await fetchSafe('/api/products');
    if (remote && Array.isArray(remote) && remote.length > 0) {
      if (typeof window !== 'undefined') {
        safeSetItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(remote));
      }
      return remote;
    }
    return this.getStoredProducts();
  },

  async addProduct(newProduct) {
    // Save to server
    const remote = await fetchSafe('/api/products', {
      method: 'POST',
      body: JSON.stringify(newProduct)
    });

    const created = remote || {
      ...newProduct,
      id: Date.now(),
      code: newProduct.code || 'SKU-' + Math.floor(1000 + Math.random() * 9000),
      slug: newProduct.slug || (newProduct.name ? newProduct.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') : 'perfume'),
      price: parseFloat(newProduct.price) || 0,
      cost_price: parseFloat(newProduct.cost_price) || 0,
      stock: parseInt(newProduct.stock) || 0,
      min_stock: parseInt(newProduct.min_stock) || 5,
      is_active: newProduct.is_active !== undefined ? newProduct.is_active : true,
      image: newProduct.image || (newProduct.images && newProduct.images[0]) || '/perfumes/200.webp',
      images: Array.isArray(newProduct.images) && newProduct.images.length > 0 ? newProduct.images : [newProduct.image || '/perfumes/200.webp'],
      tags: Array.isArray(newProduct.tags) ? newProduct.tags : [],
      categorySlugs: newProduct.categorySlugs || ['mini-perfumes-25ml']
    };

    if (typeof window !== 'undefined') {
      const current = this.getStoredProducts();
      const updated = [created, ...current.filter(p => p.code !== created.code)];
      safeSetItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(updated));
    }

    return created;
  },

  async updateProduct(code, data) {
    const remote = await fetchSafe(`/api/products/${code}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });

    if (typeof window !== 'undefined') {
      const current = this.getStoredProducts();
      const index = current.findIndex(p => p.code === code);
      if (index !== -1) {
        current[index] = {
          ...current[index],
          ...data,
          ...(remote || {}),
          price: data.price !== undefined ? parseFloat(data.price) : current[index].price,
          cost_price: data.cost_price !== undefined ? parseFloat(data.cost_price) : current[index].cost_price,
          stock: data.stock !== undefined ? parseInt(data.stock) : current[index].stock
        };
        safeSetItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(current));
        return current[index];
      }
    }
    return remote;
  },

  async deleteProduct(code) {
    await fetchSafe(`/api/products/${code}`, { method: 'DELETE' });
    if (typeof window !== 'undefined') {
      const current = this.getStoredProducts().filter(p => p.code !== code);
      safeSetItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(current));
    }
    return true;
  },

  async adjustStock(code, delta) {
    const remote = await fetchSafe(`/api/products/${code}/stock`, {
      method: 'PATCH',
      body: JSON.stringify({ delta })
    });

    if (typeof window !== 'undefined') {
      const current = this.getStoredProducts();
      const item = current.find(p => p.code === code);
      if (item) {
        item.stock = remote ? remote.stock : Math.max(0, (item.stock || 0) + delta);
        safeSetItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(current));
        return item.stock;
      }
    }
    return remote?.stock || null;
  },

  async setProductStock(code, exactStock) {
    const stockNum = Math.max(0, parseInt(exactStock, 10) || 0);
    const remote = await fetchSafe(`/api/products/${code}/stock`, {
      method: 'PUT',
      body: JSON.stringify({ stock: stockNum })
    });

    if (typeof window !== 'undefined') {
      const current = this.getStoredProducts();
      const item = current.find(p => p.code === code);
      if (item) {
        item.stock = remote?.stock !== undefined ? remote.stock : stockNum;
        safeSetItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(current));
        return item.stock;
      }
    }
    return remote?.stock !== undefined ? remote.stock : stockNum;
  },

  async bulkUpdateProducts(codes, updates) {
    const remote = await fetchSafe('/api/products/batch', {
      method: 'POST',
      body: JSON.stringify({ codes, updates })
    });

    if (remote && Array.isArray(remote.products) && remote.products.length > 0) {
      if (typeof window !== 'undefined') {
        safeSetItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(remote.products));
      }
      return remote.products;
    }

    if (typeof window !== 'undefined') {
      const current = this.getStoredProducts();
      const codesSet = new Set(codes);
      const updated = current.map(p => {
        if (!codesSet.has(p.code)) return p;
        const copy = { ...p };
        if (updates.stock !== undefined) copy.stock = Math.max(0, parseInt(updates.stock, 10) || 0);
        if (updates.stockDelta !== undefined) copy.stock = Math.max(0, (copy.stock || 0) + parseInt(updates.stockDelta, 10));
        if (updates.price !== undefined) copy.price = parseFloat(updates.price) || 0;
        if (updates.pricePercent !== undefined) copy.price = Math.round(copy.price * (1 + parseFloat(updates.pricePercent) / 100) * 100) / 100;
        if (updates.wholesale_price !== undefined) copy.wholesale_price = parseFloat(updates.wholesale_price) || 0;
        if (updates.wholesalePricePercent !== undefined) copy.wholesale_price = Math.round((copy.price || 0) * (1 - Math.abs(parseFloat(updates.wholesalePricePercent)) / 100) * 100) / 100;
        if (updates.cost_price !== undefined) copy.cost_price = parseFloat(updates.cost_price) || 0;
        if (updates.is_active !== undefined) copy.is_active = Boolean(updates.is_active);
        if (updates.gender) copy.gender = updates.gender;
        if (updates.brand) copy.brand = updates.brand;
        if (updates.addTag) copy.tags = Array.from(new Set([...(copy.tags || []), updates.addTag]));
        if (updates.removeTag) copy.tags = (copy.tags || []).filter(t => t !== updates.removeTag);
        if (updates.addCategory) copy.categorySlugs = Array.from(new Set([...(copy.categorySlugs || []), updates.addCategory]));
        return copy;
      });
      safeSetItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(updated));
      return updated;
    }
    return remote;
  },

  async bulkDeleteProducts(codes) {
    await fetchSafe('/api/products/batch', {
      method: 'POST',
      body: JSON.stringify({ codes, action: 'delete' })
    });

    if (typeof window !== 'undefined') {
      const current = this.getStoredProducts();
      const codesSet = new Set(codes);
      const updated = current.filter(p => !codesSet.has(p.code));
      safeSetItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(updated));
      return updated;
    }
    return true;
  },

  // ==========================================
  // BULK UPLOAD IMAGES (One-by-one with retry to prevent 502 & never store base64 in localStorage)
  // ==========================================

  async uploadImages(base64Images) {
    if (!Array.isArray(base64Images) || base64Images.length === 0) return [];
    const uploadedUrls = [];

    for (let i = 0; i < base64Images.length; i++) {
      const img = base64Images[i];
      if (typeof img === 'string' && (img.startsWith('http://') || img.startsWith('https://') || img.startsWith('/'))) {
        uploadedUrls.push(img);
        continue;
      }

      let successUrl = null;
      let lastErr = '';

      // Up to 2 attempts per image (resilient against brief proxy hiccups)
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await fetch('/api/upload', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ images: [img] })
          });
          if (response.ok) {
            const data = await response.json();
            if (data?.urls && data.urls[0]) {
              successUrl = data.urls[0];
              break;
            }
          } else {
            lastErr = `HTTP ${response.status}`;
          }
        } catch (err) {
          lastErr = err.message || 'Falha de rede';
        }
        if (attempt === 0) {
          await new Promise(r => setTimeout(r, 500));
        }
      }

      if (!successUrl) {
        throw new Error(`Não foi possível enviar a foto ${i + 1} (${lastErr || 'servidor indisponível'}). Tente novamente.`);
      }
      uploadedUrls.push(successUrl);
    }

    return uploadedUrls;
  },

  // ==========================================
  // CATEGORIES & TAGS
  // ==========================================

  async getCategories() {
    const remote = await fetchSafe('/api/categories');
    if (remote && Array.isArray(remote) && remote.length > 0) {
      if (typeof window !== 'undefined') {
        safeSetItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(remote));
      }
      return remote;
    }
    if (typeof window !== 'undefined') {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.CATEGORIES) || JSON.stringify(DEFAULT_CATEGORIES));
    }
    return DEFAULT_CATEGORIES;
  },

  async addCategory(data) {
    const remote = await fetchSafe('/api/categories', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    const created = remote || {
      id: Date.now(),
      name: data.name,
      slug: data.slug || data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      description: data.description || ''
    };
    if (typeof window !== 'undefined') {
      const cats = JSON.parse(localStorage.getItem(STORAGE_KEYS.CATEGORIES) || '[]');
      const updated = [...cats.filter(c => c.slug !== created.slug), created];
      safeSetItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(updated));
    }
    return created;
  },

  async deleteCategory(slug) {
    await fetchSafe(`/api/categories/${slug}`, { method: 'DELETE' });
    if (typeof window !== 'undefined') {
      const cats = JSON.parse(localStorage.getItem(STORAGE_KEYS.CATEGORIES) || '[]');
      safeSetItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(cats.filter(c => c.slug !== slug)));
    }
    return true;
  },

  async getTags() {
    const remote = await fetchSafe('/api/tags');
    if (remote && Array.isArray(remote) && remote.length > 0) {
      if (typeof window !== 'undefined') {
        safeSetItem(STORAGE_KEYS.TAGS, JSON.stringify(remote));
      }
      return remote;
    }
    if (typeof window !== 'undefined') {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.TAGS) || JSON.stringify(DEFAULT_TAGS));
    }
    return DEFAULT_TAGS;
  },

  async addTag(data) {
    const remote = await fetchSafe('/api/tags', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    const created = remote || {
      id: Date.now(),
      name: data.name,
      slug: data.slug || data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    };
    if (typeof window !== 'undefined') {
      const tags = JSON.parse(localStorage.getItem(STORAGE_KEYS.TAGS) || '[]');
      const updated = [...tags.filter(t => t.slug !== created.slug), created];
      safeSetItem(STORAGE_KEYS.TAGS, JSON.stringify(updated));
    }
    return created;
  },

  async deleteTag(slug) {
    await fetchSafe(`/api/tags/${slug}`, { method: 'DELETE' });
    if (typeof window !== 'undefined') {
      const tags = JSON.parse(localStorage.getItem(STORAGE_KEYS.TAGS) || '[]');
      safeSetItem(STORAGE_KEYS.TAGS, JSON.stringify(tags.filter(t => t.slug !== slug)));
    }
    return true;
  },

  // ==========================================
  // ORDERS & FINANCE
  // ==========================================

  async getOrders() {
    const remote = await fetchSafe('/api/orders');
    if (remote && Array.isArray(remote)) {
      return remote;
    }
    if (typeof window === 'undefined') return [];
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.ORDERS) || '[]');
  },

  async createOrder(orderData) {
    const remote = await fetchSafe('/api/orders', {
      method: 'POST',
      body: JSON.stringify(orderData)
    });
    if (remote) return remote;

    if (typeof window !== 'undefined') {
      const orders = JSON.parse(localStorage.getItem(STORAGE_KEYS.ORDERS) || '[]');
      const total = parseFloat(orderData.total_amount || 0);
      const cost = parseFloat(orderData.cost_amount || (orderData.items ? orderData.items.reduce((acc, it) => acc + ((it.cost_price || it.price * 0.45) * (it.quantity || 1)), 0) : 0));
      const fulfillmentMode = orderData.fulfillment_mode || 'single';
      const recipientCount = parseInt(orderData.recipient_count, 10) || 1;
      const neutralPacking = orderData.neutral_packing === true;

      const newOrder = {
        id: orders.length + 1,
        order_number: 'SNK-' + Math.floor(1000 + Math.random() * 9000),
        customer_id: orderData.customer_id || null,
        customer_name: orderData.customer_name || 'Cliente Balcão',
        customer_email: orderData.customer_email || '',
        customer_phone: orderData.customer_phone || '',
        customer_address: orderData.customer_address || '',
        items: orderData.items || [],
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
      orders.unshift(newOrder);
      safeSetItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));

      // Generate shipments in localStorage if provided or fallback
      const shipments = JSON.parse(localStorage.getItem(STORAGE_KEYS.SHIPMENTS) || '[]');
      if (Array.isArray(orderData.shipments) && orderData.shipments.length > 0) {
        orderData.shipments.forEach((shp, idx) => {
          shipments.unshift({
            id: shipments.length + 1,
            shipment_number: `${newOrder.order_number}-S${idx + 1}`,
            order_id: newOrder.id,
            customer_id: newOrder.customer_id,
            recipient_id: shp.recipient_id || null,
            recipient_name: shp.recipient_name || newOrder.customer_name,
            recipient_phone: shp.recipient_phone || newOrder.customer_phone,
            recipient_address: shp.recipient_address || newOrder.customer_address,
            logistics_mode: shp.logistics_mode || 'expresso',
            status: 'separacao',
            estimated_delivery: shp.estimated_delivery || (shp.logistics_mode === 'programado_7' ? 'Até 7 dias úteis' : shp.logistics_mode === 'economico_15' ? 'Até 15 dias úteis' : '1 a 2 dias úteis'),
            tracking_code: null,
            neutral_packing: neutralPacking,
            notes: shp.notes || '',
            items_json: shp.items || newOrder.items,
            created_at: new Date().toISOString()
          });
        });
      } else {
        shipments.unshift({
          id: shipments.length + 1,
          shipment_number: `${newOrder.order_number}-S1`,
          order_id: newOrder.id,
          customer_id: newOrder.customer_id,
          recipient_name: newOrder.customer_name,
          recipient_phone: newOrder.customer_phone,
          recipient_address: newOrder.customer_address,
          logistics_mode: 'expresso',
          status: 'separacao',
          estimated_delivery: '1 a 2 dias úteis',
          tracking_code: null,
          neutral_packing: neutralPacking,
          items_json: newOrder.items,
          created_at: new Date().toISOString()
        });
      }
      safeSetItem(STORAGE_KEYS.SHIPMENTS, JSON.stringify(shipments));

      const tx = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');
      tx.unshift({
        id: tx.length + 1,
        type: 'receita',
        category: 'Venda de Pedido',
        amount: total,
        description: 'Pedido ' + newOrder.order_number,
        payment_method: orderData.payment_method || 'Pix',
        created_at: new Date().toISOString()
      });
      safeSetItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(tx));

      if (orderData.items && Array.isArray(orderData.items)) {
        orderData.items.forEach(item => {
          if (item.code && item.quantity) {
            this.adjustStock(item.code, -item.quantity);
          }
        });
      }

      return newOrder;
    }
    return null;
  },

  async updateOrderStatus(id, statusOrPayload) {
    const payload = typeof statusOrPayload === 'string' ? { status: statusOrPayload } : (statusOrPayload || {});
    const remote = await fetchSafe(`/api/orders/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
    if (typeof window !== 'undefined') {
      const orders = JSON.parse(localStorage.getItem(STORAGE_KEYS.ORDERS) || '[]');
      const updated = orders.map(o => (o.id === id || String(o.id) === String(id) || o.order_number === id || (payload.order_number && o.order_number === payload.order_number)) ? { ...o, ...payload, ...(remote || {}) } : o);
      safeSetItem(STORAGE_KEYS.ORDERS, JSON.stringify(updated));
      return remote || updated.find(o => o.id === id || String(o.id) === String(id) || o.order_number === id || (payload.order_number && o.order_number === payload.order_number));
    }
    return remote;
  },

  async updateOrder(id, orderData) {
    const remote = await fetchSafe(`/api/orders/${id}`, {
      method: 'PUT',
      body: JSON.stringify(orderData)
    });
    if (typeof window !== 'undefined') {
      const orders = JSON.parse(localStorage.getItem(STORAGE_KEYS.ORDERS) || '[]');
      const updated = orders.map(o => (o.id === id || String(o.id) === String(id) || o.order_number === id || (orderData?.order_number && o.order_number === orderData.order_number)) ? { ...o, ...orderData, ...(remote || {}) } : o);
      safeSetItem(STORAGE_KEYS.ORDERS, JSON.stringify(updated));
      return remote || updated.find(o => o.id === id || String(o.id) === String(id) || o.order_number === id || (orderData?.order_number && o.order_number === orderData.order_number));
    }
    return remote;
  },

  async bulkOrders(ids, payload) {
    const remote = await fetchSafe('/api/orders/batch', {
      method: 'POST',
      body: JSON.stringify({ ids, ...payload })
    });
    if (typeof window !== 'undefined') {
      const strSet = new Set(ids.map(String));
      let orders = JSON.parse(localStorage.getItem(STORAGE_KEYS.ORDERS) || '[]');
      if (payload.action === 'delete') {
        const removedIds = new Set();
        orders = orders.filter(o => {
          if (strSet.has(String(o.id)) || strSet.has(String(o.order_number))) {
            removedIds.add(o.id);
            return false;
          }
          return true;
        });
        safeSetItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
        const shipments = JSON.parse(localStorage.getItem(STORAGE_KEYS.SHIPMENTS) || '[]');
        safeSetItem(STORAGE_KEYS.SHIPMENTS, JSON.stringify(shipments.filter(s => !removedIds.has(s.order_id))));
        const tx = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');
        safeSetItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(tx.filter(t => !removedIds.has(t.reference_order_id))));
      } else if (payload.action === 'status' && payload.status) {
        orders = orders.map(o => (strSet.has(String(o.id)) || strSet.has(String(o.order_number))) ? { ...o, status: payload.status } : o);
        safeSetItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
      }
    }
    return remote || { success: true, count: ids.length };
  },

  async deleteOrder(id) {
    const remote = await fetchSafe(`/api/orders/${id}`, {
      method: 'DELETE'
    });
    if (typeof window !== 'undefined') {
      const orders = JSON.parse(localStorage.getItem(STORAGE_KEYS.ORDERS) || '[]');
      const target = orders.find(o => o.id === id || o.order_number === id);
      const filtered = orders.filter(o => o.id !== id && o.order_number !== id);
      safeSetItem(STORAGE_KEYS.ORDERS, JSON.stringify(filtered));

      if (target) {
        const shipments = JSON.parse(localStorage.getItem(STORAGE_KEYS.SHIPMENTS) || '[]');
        safeSetItem(STORAGE_KEYS.SHIPMENTS, JSON.stringify(shipments.filter(s => s.order_id !== target.id)));

        const tx = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');
        safeSetItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(tx.filter(t => t.reference_order_id !== target.id && !t.description?.includes(target.order_number))));
      }
    }
    return remote || { success: true, id };
  },

  async generateOrderPix(id) {
    try {
      const res = await fetch(`/api/orders/${id}/generate-pix`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.pix_code) {
        return {
          success: false,
          is_test_credentials: Boolean(data.is_test_credentials),
          error: data.error || `Erro HTTP ${res.status} ao gerar Pix no Mercado Pago.`
        };
      }
      if (data.order && typeof window !== 'undefined') {
        const orders = JSON.parse(localStorage.getItem(STORAGE_KEYS.ORDERS) || '[]');
        const updated = orders.map(o => o.id === id ? { ...o, ...data.order } : o);
        safeSetItem(STORAGE_KEYS.ORDERS, JSON.stringify(updated));
      }
      return data;
    } catch (err) {
      return {
        success: false,
        error: 'Não foi possível conectar ao servidor para gerar o Pix.'
      };
    }
  },

  async checkOrderPaymentStatus(id) {
    const remote = await fetchSafe(`/api/orders/${id}/payment-status`);
    return remote || { paid: false, status: 'pendente' };
  },

  async getFinanceSummary() {
    const remote = await fetchSafe('/api/finance/summary');
    if (remote) return remote;

    if (typeof window === 'undefined') return {};
    const orders = JSON.parse(localStorage.getItem(STORAGE_KEYS.ORDERS) || '[]');
    const tx = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');

    const receitaBruta = orders
      .filter(o => o.status !== 'cancelado')
      .reduce((acc, o) => acc + (parseFloat(o.total_amount) || 0), 0);

    const custoTotal = orders
      .filter(o => o.status !== 'cancelado')
      .reduce((acc, o) => acc + (parseFloat(o.cost_amount) || (parseFloat(o.total_amount) * 0.45)), 0);

    const despesasExtras = tx
      .filter(t => t.type === 'despesa')
      .reduce((acc, t) => acc + (parseFloat(t.amount) || 0), 0);

    const lucroLiquido = receitaBruta - custoTotal - despesasExtras;
    const margem = receitaBruta > 0 ? ((lucroLiquido / receitaBruta) * 100).toFixed(1) : 0;
    const ticketMedio = orders.length > 0 ? (receitaBruta / orders.length).toFixed(2) : 0;

    return {
      receitaBruta,
      custoTotal,
      despesasExtras,
      lucroLiquido,
      margem,
      ticketMedio,
      totalPedidos: orders.length,
      transactionsCount: tx.length
    };
  },

  async getTransactions() {
    const remote = await fetchSafe('/api/finance/transactions');
    if (remote && Array.isArray(remote)) {
      if (typeof window !== 'undefined') safeSetItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(remote));
      return remote;
    }
    if (typeof window === 'undefined') return [];
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');
  },

  async addTransaction(data) {
    const remote = await fetchSafe('/api/finance/transactions', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    const newTx = remote || {
      id: Date.now(),
      type: data.type || 'despesa',
      category: data.category || 'Geral',
      amount: parseFloat(data.amount || 0),
      description: data.description || '',
      payment_method: data.payment_method || 'Pix',
      created_at: new Date().toISOString()
    };
    if (typeof window !== 'undefined') {
      const tx = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');
      safeSetItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify([newTx, ...tx.filter(t => t.id !== newTx.id)]));
    }
    return newTx;
  },

  async updateTransaction(id, data) {
    const remote = await fetchSafe(`/api/finance/transactions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
    if (typeof window !== 'undefined') {
      const tx = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');
      const updated = tx.map(t => t.id === id ? { ...t, ...data, ...(remote || {}) } : t);
      safeSetItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(updated));
    }
    return remote || { id, ...data };
  },

  async deleteTransaction(id) {
    const remote = await fetchSafe(`/api/finance/transactions/${id}`, {
      method: 'DELETE'
    });
    if (typeof window !== 'undefined') {
      const tx = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');
      safeSetItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(tx.filter(t => t.id !== id)));
    }
    return remote || { success: true, id };
  },

  async bulkDeleteTransactions(ids) {
    const remote = await fetchSafe('/api/finance/transactions/batch', {
      method: 'POST',
      body: JSON.stringify({ ids, action: 'delete' })
    });
    if (typeof window !== 'undefined') {
      const idSet = new Set(ids);
      const tx = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');
      safeSetItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(tx.filter(t => !idSet.has(t.id))));
    }
    return remote || { success: true, count: ids.length };
  },

  // Logistics & Availability Management
  async updateProductLogistics(code, logistics_config, updated_by = 'Admin') {
    const remote = await fetchSafe(`/api/products/${code}/logistics`, {
      method: 'PUT',
      body: JSON.stringify({ logistics_config, updated_by })
    });
    if (typeof window !== 'undefined') {
      const prods = JSON.parse(localStorage.getItem(STORAGE_KEYS.PRODUCTS) || '[]');
      const updated = prods.map(p => {
        if (p.code === code) {
          const expStock = logistics_config.expresso?.stock;
          return {
            ...p,
            logistics_config,
            stock: expStock !== undefined && expStock !== null ? parseInt(expStock, 10) : p.stock,
            logistics_updated_at: new Date().toISOString(),
            logistics_updated_by: updated_by
          };
        }
        return p;
      });
      safeSetItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(updated));
      return remote || updated.find(p => p.code === code);
    }
    return remote;
  },

  async bulkUpdateLogistics(codes, action, value, updated_by = 'Admin') {
    const remote = await fetchSafe('/api/products/logistics/batch', {
      method: 'POST',
      body: JSON.stringify({ codes, action, value, updated_by })
    });
    if (typeof window !== 'undefined') {
      const prods = JSON.parse(localStorage.getItem(STORAGE_KEYS.PRODUCTS) || '[]');
      const set = new Set(codes);
      const now = new Date().toISOString();
      const updated = prods.map(p => {
        if (!set.has(p.code)) return p;
        const logConf = { ...(p.logistics_config || getDefaultLogistics(p.price, p.stock)) };
        if (action === 'enable_expresso') logConf.expresso = { ...logConf.expresso, active: true };
        else if (action === 'disable_expresso') logConf.expresso = { ...logConf.expresso, active: false };
        else if (action === 'enable_programado') logConf.programado_7 = { ...logConf.programado_7, active: true };
        else if (action === 'disable_programado') logConf.programado_7 = { ...logConf.programado_7, active: false };
        else if (action === 'enable_economico') logConf.economico_15 = { ...logConf.economico_15, active: true };
        else if (action === 'disable_economico') logConf.economico_15 = { ...logConf.economico_15, active: false };
        else if (action === 'adjust_price_percent' && value && value.modality) {
          const mod = value.modality;
          const pct = parseFloat(value.percent) || 0;
          if (logConf[mod]) {
            const curP = parseFloat(logConf[mod].price) || p.price;
            logConf[mod].price = Math.round(curP * (1 + pct / 100) * 100) / 100;
          }
        } else if (action === 'set_stock' && value !== undefined) {
          const s = Math.max(0, parseInt(value, 10) || 0);
          if (logConf.expresso) logConf.expresso.stock = s;
          p.stock = s;
        } else if (action === 'adjust_stock' && value !== undefined) {
          const delta = parseInt(value, 10) || 0;
          const cur = logConf.expresso?.stock !== undefined ? logConf.expresso.stock : p.stock;
          const s = Math.max(0, cur + delta);
          if (logConf.expresso) logConf.expresso.stock = s;
          p.stock = s;
        }
        return {
          ...p,
          logistics_config: logConf,
          logistics_updated_at: now,
          logistics_updated_by: updated_by
        };
      });
      safeSetItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(updated));
      return remote?.products || updated;
    }
    return remote?.products || [];
  },

  async getLogisticsDashboard() {
    const remote = await fetchSafe('/api/logistics/dashboard');
    if (remote) return remote;

    if (typeof window === 'undefined') return {};
    const prods = JSON.parse(localStorage.getItem(STORAGE_KEYS.PRODUCTS) || '[]');
    const todayStr = new Date().toISOString().slice(0, 10);
    let expressoCount = 0;
    let programadoCount = 0;
    let economicoCount = 0;
    let noneAvailableCount = 0;
    let lowExpressoStockCount = 0;
    let unreviewedTodayCount = 0;

    for (const p of prods) {
      const l = p.logistics_config || getDefaultLogistics(p.price, p.stock);
      const expOn = l.expresso?.active === true;
      const progOn = l.programado_7?.active === true;
      const econOn = l.economico_15?.active === true;

      if (expOn) expressoCount++;
      if (progOn) programadoCount++;
      if (econOn) economicoCount++;
      if (!expOn && !progOn && !econOn) noneAvailableCount++;

      const expStock = l.expresso?.stock !== undefined ? l.expresso.stock : p.stock;
      if (expOn && (expStock || 0) <= (p.min_stock || 5)) lowExpressoStockCount++;

      const lastUp = (p.logistics_updated_at || '').slice(0, 10);
      if (lastUp !== todayStr) unreviewedTodayCount++;
    }

    return {
      total_skus: prods.length,
      expresso_active: expressoCount,
      programado_active: programadoCount,
      economico_active: economicoCount,
      no_availability: noneAvailableCount,
      low_expresso_stock: lowExpressoStockCount,
      unreviewed_today: unreviewedTodayCount
    };
  },

  async getLogisticsSettings() {
    const remote = await fetchSafe('/api/logistics/settings');
    if (remote) return remote;
    if (typeof window === 'undefined') return {};
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.LOGISTICS_SETTINGS) || '{}');
  },

  async updateLogisticsSettings(settings) {
    await fetchSafe('/api/logistics/settings', {
      method: 'PUT',
      body: JSON.stringify(settings)
    });
    if (typeof window !== 'undefined') {
      safeSetItem(STORAGE_KEYS.LOGISTICS_SETTINGS, JSON.stringify(settings));
    }
    return settings;
  },

  // Recipients API
  async getRecipients(userId = null) {
    const url = userId ? `/api/recipients?user_id=${userId}` : '/api/recipients';
    const remote = await fetchSafe(url);
    if (remote && Array.isArray(remote)) return remote;
    if (typeof window === 'undefined') return [];
    const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.RECIPIENTS) || '[]');
    return userId ? list.filter(r => r.owner_user_id === userId) : list;
  },

  async saveRecipient(data) {
    const remote = await fetchSafe('/api/recipients', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    if (typeof window !== 'undefined') {
      const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.RECIPIENTS) || '[]');
      const newRec = remote || {
        id: list.length + 1,
        ...data,
        created_at: new Date().toISOString()
      };
      list.unshift(newRec);
      safeSetItem(STORAGE_KEYS.RECIPIENTS, JSON.stringify(list));
      return newRec;
    }
    return remote;
  },

  async deleteRecipient(id) {
    await fetchSafe(`/api/recipients/${id}`, { method: 'DELETE' });
    if (typeof window !== 'undefined') {
      const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.RECIPIENTS) || '[]');
      const filtered = list.filter(r => r.id !== id);
      safeSetItem(STORAGE_KEYS.RECIPIENTS, JSON.stringify(filtered));
    }
    return { success: true };
  },

  // Shipments API
  async getShipments(filters = {}) {
    const query = new URLSearchParams(filters).toString();
    const remote = await fetchSafe(`/api/shipments?${query}`);
    if (remote && Array.isArray(remote)) return remote;
    if (typeof window === 'undefined') return [];
    let list = JSON.parse(localStorage.getItem(STORAGE_KEYS.SHIPMENTS) || '[]');
    if (filters.status && filters.status !== 'ALL') list = list.filter(s => s.status === filters.status);
    if (filters.logistics_mode && filters.logistics_mode !== 'ALL') list = list.filter(s => s.logistics_mode === filters.logistics_mode);
    if (filters.order_id) list = list.filter(s => s.order_id === parseInt(filters.order_id, 10));
    if (filters.customer_id) list = list.filter(s => s.customer_id === parseInt(filters.customer_id, 10));
    if (filters.today === 'true') {
      const todayStr = new Date().toISOString().slice(0, 10);
      list = list.filter(s => (s.created_at || '').slice(0, 10) === todayStr);
    }
    return list;
  },

  async updateShipmentStatus(id, status) {
    const remote = await fetchSafe(`/api/shipments/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
    if (typeof window !== 'undefined') {
      const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.SHIPMENTS) || '[]');
      const updated = list.map(s => s.id === id ? { ...s, status, updated_at: new Date().toISOString() } : s);
      safeSetItem(STORAGE_KEYS.SHIPMENTS, JSON.stringify(updated));
      return remote || updated.find(s => s.id === id);
    }
    return remote;
  },

  async updateShipmentTracking(id, tracking_code) {
    const remote = await fetchSafe(`/api/shipments/${id}/tracking`, {
      method: 'PUT',
      body: JSON.stringify({ tracking_code })
    });
    if (typeof window !== 'undefined') {
      const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.SHIPMENTS) || '[]');
      const updated = list.map(s => s.id === id ? {
        ...s,
        tracking_code,
        status: ['separacao', 'embalagem', 'pronto_envio'].includes(s.status) ? 'enviado' : s.status,
        updated_at: new Date().toISOString()
      } : s);
      safeSetItem(STORAGE_KEYS.SHIPMENTS, JSON.stringify(updated));
      return remote || updated.find(s => s.id === id);
    }
    return remote;
  },

  async updateShipment(id, shipmentData) {
    const remote = await fetchSafe(`/api/shipments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(shipmentData)
    });
    if (typeof window !== 'undefined') {
      const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.SHIPMENTS) || '[]');
      const updated = list.map(s => s.id === id ? { ...s, ...shipmentData, updated_at: new Date().toISOString() } : s);
      safeSetItem(STORAGE_KEYS.SHIPMENTS, JSON.stringify(updated));
      return remote || updated.find(s => s.id === id);
    }
    return remote;
  },

  async deleteShipment(id) {
    const remote = await fetchSafe(`/api/shipments/${id}`, {
      method: 'DELETE'
    });
    if (typeof window !== 'undefined') {
      const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.SHIPMENTS) || '[]');
      const filtered = list.filter(s => s.id !== id);
      safeSetItem(STORAGE_KEYS.SHIPMENTS, JSON.stringify(filtered));
    }
    return remote || { success: true, id };
  },

  // Reseller Dashboard Aggregated API
  async getResellerDashboard(userId = null, userEmail = '') {
    const params = new URLSearchParams();
    if (userId) params.append('user_id', userId);
    if (userEmail) params.append('user_email', userEmail);

    const remote = await fetchSafe(`/api/reseller/dashboard?${params.toString()}`);
    if (remote && remote.sales_month !== undefined) {
      return remote;
    }

    // Local / Offline fallback calculation
    if (typeof window === 'undefined') return null;

    const orders = JSON.parse(localStorage.getItem(STORAGE_KEYS.ORDERS) || '[]');
    const products = JSON.parse(localStorage.getItem(STORAGE_KEYS.PRODUCTS) || '[]');
    const recipients = JSON.parse(localStorage.getItem(STORAGE_KEYS.RECIPIENTS) || '[]');
    const logSettings = JSON.parse(localStorage.getItem(STORAGE_KEYS.LOGISTICS_SETTINGS) || '{}');

    const resellerOrders = orders.filter(o => {
      const matchId = userId && (o.customer_id === userId || o.user_id === userId);
      const matchEmail = userEmail && o.customer_email && o.customer_email.toLowerCase() === userEmail.toLowerCase();
      return matchId || matchEmail;
    });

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
        if (isThisMonth) salesMonth += totalAmount;
        else if (isLastMonth) salesPrevMonth += totalAmount;

        const status = (o.status || '').toLowerCase();
        if (inProgressStatuses.includes(status)) ordersInProgress += 1;

        const items = Array.isArray(o.items) ? o.items : [];
        items.forEach(it => {
          const qty = parseInt(it.quantity || 1, 10);
          if (isThisMonth) productsSoldMonth += qty;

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

          const catalogProd = products.find(p => p.code === it.code);
          const suggestedRetail = catalogProd ? parseFloat(catalogProd.price || 79.90) : (parseFloat(it.price) * 1.3);
          const resellerBuyPrice = catalogProd && catalogProd.wholesale_price ? parseFloat(catalogProd.wholesale_price) : parseFloat(it.price || 55.00);
          const unitMargin = Math.max(0, suggestedRetail - resellerBuyPrice);
          if (isThisMonth) estimatedMargin += unitMargin * qty;
        });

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

    const topProducts = Object.values(productSalesMap)
      .sort((a, b) => b.salesCount - a.salesCount)
      .slice(0, 5);

    const featuredProducts = products
      .filter(p => p.is_active !== false)
      .slice(0, 8)
      .map(p => {
        const retailPrice = parseFloat(p.price) || 79.90;
        const wholesalePrice = p.wholesale_price !== undefined ? parseFloat(p.wholesale_price) : Math.round((retailPrice * 0.72) * 10) / 10;
        const margin = Math.round((retailPrice - wholesalePrice) * 100) / 100;
        return {
          id: p.id,
          code: p.code,
          name: p.name,
          brand: p.brand,
          image: p.image || (Array.isArray(p.images) ? p.images[0] : '/perfumes/200.webp'),
          gender: p.gender || 'Unissex',
          wholesale_price: wholesalePrice,
          suggested_retail: retailPrice,
          estimated_margin: margin,
          has_expresso: Boolean(p.stock && p.stock > 0),
          has_prog7: true,
          has_econ15: true
        };
      });

    const recentOrders = resellerOrders.slice(0, 5).map(o => {
      const items = Array.isArray(o.items) ? o.items : [];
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

    const myRecipients = recipients.filter(r => !r.owner_user_id || r.owner_user_id === userId);
    const recentClients = Object.values(clientMap)
      .sort((a, b) => new Date(b.lastOrderDate) - new Date(a.lastOrderDate))
      .slice(0, 5);

    return {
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
      clients_count: Math.max(myRecipients.length, Object.keys(clientMap).length),
      recent_clients: recentClients,
      direct_delivery_min_units: logSettings.multi_recipient_min_units || 5
    };
  },

  // Shipping calculation (Local BH R$ 14,90 + SuperFrete)
  async calculateShipping(toPostalCode, quantity = 1, insuranceValue = 79.9) {
    const cleanTo = (toPostalCode || '').replace(/\D/g, '');
    const remote = await fetchSafe('/api/shipping/calculate', {
      method: 'POST',
      body: JSON.stringify({
        to_postal_code: cleanTo,
        quantity,
        insurance_value: insuranceValue
      })
    });
    if (remote && (remote.quotes || remote.local_delivery)) {
      return remote;
    }

    // Local fallback if backend is unreachable
    const cepNum = parseInt(cleanTo, 10) || 0;
    const isBh = cepNum >= 30000000 && cepNum <= 34999999;
    return {
      provider: isBh ? 'local_bh' : 'superfrete_fallback',
      to_postal_code: cleanTo,
      is_bh_region: isBh,
      local_delivery: isBh ? {
        id: 'local_bh_express',
        name: 'Entrega Expressa BH e Região (1 a 6 horas via Motoboy)',
        company: { name: 'Motoboy Expresso BH' },
        price: 14.90,
        delivery_time: '1 a 6 horas',
        is_fixed: true,
        badge: '⚡ CHEGA EM 1 A 6 HORAS'
      } : null,
      quotes: isBh ? [] : [
        { id: 'superfrete_fallback_pac', name: 'PAC', company: { name: 'Correios' }, price: 24.90, delivery_time: 6, currency: 'R$' },
        { id: 'superfrete_fallback_sedex', name: 'SEDEX', company: { name: 'Correios' }, price: 38.50, delivery_time: 2, currency: 'R$' }
      ]
    };
  }
};
