import crypto from 'crypto';
import { getSupabase } from '../config/supabase.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

/**
 * Safely normalizes PostgreSQL specifications JSONB into an array of { key, value }
 * objects expected by the existing frontend.
 */
function normalizeSpecs(specs) {
  if (Array.isArray(specs)) return specs;
  if (specs && typeof specs === 'object') {
    return Object.entries(specs).map(([key, value]) => ({
      key,
      value: value === null || value === undefined ? '' : String(value)
    }));
  }
  return [];
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-');
}

function sanitizePostgrestFilter(value) {
  // Strip characters that can break PostgREST `.or()` filter grammar
  return String(value || '').replace(/[(),%\\]/g, '').trim();
}

// ==========================================
// ROW MAPPERS (PostgreSQL snake_case -> API camelCase with _id compatibility)
// ==========================================

export function mapSettings(row) {
  if (!row) {
    return {
      storeName: 'Tech Station',
      tagline: 'Powering Your Digital World.',
      supportPhone: '+880 1700-123456',
      supportEmail: 'support@techstation.com',
      storeAddress: 'House 14, Road 11, Banani, Dhaka-1213, Bangladesh',
      adminWhatsapp: '+8801700123456',
      insideDhakaShippingFee: 60,
      outsideDhakaShippingFee: 120,
      freeShippingThreshold: 5000,
      googleSheetWebhookUrl: '',
      googleSheetSyncEnabled: true,
      lastMemoSequence: 0
    };
  }
  return {
    _id: row.id,
    id: row.id,
    storeName: row.store_name || 'Tech Station',
    tagline: row.tagline || 'Powering Your Digital World.',
    supportPhone: row.support_phone || '+880 1700-123456',
    supportEmail: row.support_email || 'support@techstation.com',
    storeAddress: row.store_address || 'House 14, Road 11, Banani, Dhaka-1213, Bangladesh',
    adminWhatsapp: row.admin_whatsapp || '+8801700123456',
    insideDhakaShippingFee: row.inside_dhaka_shipping_fee !== null && row.inside_dhaka_shipping_fee !== undefined
      ? Number(row.inside_dhaka_shipping_fee)
      : 60,
    outsideDhakaShippingFee: row.outside_dhaka_shipping_fee !== null && row.outside_dhaka_shipping_fee !== undefined
      ? Number(row.outside_dhaka_shipping_fee)
      : 120,
    freeShippingThreshold: row.free_shipping_threshold !== null && row.free_shipping_threshold !== undefined
      ? Number(row.free_shipping_threshold)
      : 5000,
    googleSheetWebhookUrl: row.google_sheet_webhook_url || '',
    googleSheetSyncEnabled: row.google_sheet_sync_enabled !== false,
    lastMemoSequence: Number(row.last_memo_sequence || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function mapUser(row, includePassword = false) {
  if (!row) return null;
  const user = {
    _id: row.id,
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    address: row.address || '',
    role: row.role || 'customer',
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
  if (includePassword) {
    user.passwordHash = row.password_hash;
  }
  return user;
}

export function mapCategory(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    name: row.name,
    nameBn: row.name_bn || '',
    slug: row.slug || slugify(row.name),
    description: row.description || '',
    image: row.image || '',
    active: row.active !== false,
    displayOrder: Number(row.display_order || 0),
    createdAt: row.created_at
  };
}

export function mapProduct(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    name: row.name,
    nameBn: row.name_bn || '',
    slug: row.slug || slugify(row.name),
    brand: row.brand || '',
    categoryId: row.category_id || null,
    category: row.category_name || 'General',
    description: row.description || '',
    descriptionBn: row.description_bn || '',
    price: Number(row.price || 0),
    discountPrice: row.discount_price !== null && row.discount_price !== undefined
      ? Number(row.discount_price)
      : null,
    stock: Number(row.stock || 0),
    sku: row.sku || '',
    images: Array.isArray(row.images) ? row.images : [],
    specifications: normalizeSpecs(row.specifications),
    featured: Boolean(row.featured),
    active: row.active !== false,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function mapCustomer(row, contactHistory = []) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    customerId: row.customer_id,
    name: row.name,
    phone: row.phone,
    whatsappPhone: row.whatsapp_phone || '',
    imoPhone: row.imo_phone || '',
    email: row.email || '',
    division: row.division || 'Dhaka',
    district: row.district || 'Dhaka',
    area: row.area || '',
    street: row.street || '',
    house: row.house || '',
    shippingAddress: row.shipping_address || '',
    latitude: row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null,
    longitude: row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null,
    isPrimarySameAsWhatsapp: row.is_primary_same_as_whatsapp !== false,
    whatsappConsent: row.whatsapp_consent !== false,
    ordersCount: Number(row.orders_count || 0),
    totalSpent: Number(row.total_spent || 0),
    firstOrderAt: row.first_order_at,
    lastOrderAt: row.last_order_at,
    contactHistory: contactHistory.map(h => ({
      _id: h.id,
      previousPhone: h.previous_phone || '',
      newPhone: h.new_phone || '',
      previousWhatsapp: h.previous_whatsapp || '',
      newWhatsapp: h.new_whatsapp || '',
      previousImo: h.previous_imo || '',
      newImo: h.new_imo || '',
      changedBy: h.changed_by || 'customer',
      changedAt: h.changed_at
    })),
    createdAt: row.created_at
  };
}

export function mapOrder(row, items = [], statusHistory = []) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    orderId: row.order_id,
    memoSerial: row.memo_serial,
    memoAccessToken: row.memo_access_token || '',
    customer: row.user_id || null,
    customerProfile: row.customer_id || null,
    customerName: row.customer_name,
    customerEmail: row.customer_email || '',
    customerPhone: row.customer_phone,
    whatsappPhone: row.whatsapp_phone || '',
    imoPhone: row.imo_phone || '',
    isPrimarySameAsWhatsapp: row.is_primary_same_as_whatsapp !== false,
    whatsappConsent: row.whatsapp_consent !== false,
    whatsappConsentAt: row.whatsapp_consent_at,
    division: row.division || '',
    district: row.district || '',
    area: row.area || '',
    street: row.street || '',
    house: row.house || '',
    shippingAddress: row.shipping_address || '',
    latitude: row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null,
    longitude: row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null,
    addressVerificationStatus: row.address_verification_status || 'manual_fallback',
    deliveryInstructions: row.delivery_instructions || '',
    preferredContactMethod: row.preferred_contact_method || 'WhatsApp',
    subtotal: Number(row.subtotal || 0),
    shippingFee: Number(row.shipping_fee || 0),
    discount: Number(row.discount || 0),
    total: Number(row.total || 0),
    paymentMethod: row.payment_method || 'Cash on Delivery (COD)',
    paymentStatus: row.payment_status || 'Unpaid',
    status: row.status || 'Pending',
    memoPdfUrl: row.memo_pdf_url || '',
    memoPdfPath: row.memo_pdf_path || '',
    memoPdfGeneratedAt: row.memo_pdf_generated_at || null,
    whatsappNotification: {
      status: row.whatsapp_status || 'pending',
      messageId: row.whatsapp_message_id || '',
      error: row.whatsapp_error || '',
      sentAt: row.whatsapp_sent_at || null,
      attempts: Number(row.whatsapp_attempts || 0)
    },
    googleSheetSync: {
      status: row.google_sheet_sync_status || 'pending',
      rowIndex: row.google_sheet_row_index ?? null,
      syncedAt: row.google_sheet_synced_at || null,
      error: row.google_sheet_error || '',
      attempts: Number(row.google_sheet_attempts || 0)
    },
    adminNotes: row.admin_notes || '',
    items: (items || []).map(i => ({
      _id: i.id,
      product: i.product_id,
      name: i.name,
      nameBn: i.name_bn || '',
      brand: i.brand || '',
      sku: i.sku || '',
      price: Number(i.price || 0),
      quantity: Number(i.quantity || 1),
      image: i.image || ''
    })),
    statusHistory: (statusHistory || []).map(h => ({
      _id: h.id,
      status: h.status,
      note: h.note || '',
      changedAt: h.changed_at
    })),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

// ==========================================
// SETTINGS REPOSITORY
// ==========================================

export const SettingsRepo = {
  async get() {
    const db = getSupabase();
    const { data, error } = await db
      .from('settings')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return mapSettings(data);
  },

  async upsert(updates = {}) {
    const db = getSupabase();
    const { data: existing, error: fetchErr } = await db
      .from('settings')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (fetchErr) throw fetchErr;

    const payload = { updated_at: new Date().toISOString() };
    if (updates.storeName !== undefined) payload.store_name = updates.storeName;
    if (updates.tagline !== undefined) payload.tagline = updates.tagline;
    if (updates.supportPhone !== undefined) payload.support_phone = updates.supportPhone;
    if (updates.supportEmail !== undefined) payload.support_email = updates.supportEmail;
    if (updates.storeAddress !== undefined) payload.store_address = updates.storeAddress;
    if (updates.adminWhatsapp !== undefined) payload.admin_whatsapp = updates.adminWhatsapp;
    if (updates.googleSheetWebhookUrl !== undefined) payload.google_sheet_webhook_url = updates.googleSheetWebhookUrl;
    if (updates.googleSheetSyncEnabled !== undefined) payload.google_sheet_sync_enabled = Boolean(updates.googleSheetSyncEnabled);
    if (updates.insideDhakaShippingFee !== undefined) payload.inside_dhaka_shipping_fee = Number(updates.insideDhakaShippingFee);
    if (updates.outsideDhakaShippingFee !== undefined) payload.outside_dhaka_shipping_fee = Number(updates.outsideDhakaShippingFee);
    if (updates.freeShippingThreshold !== undefined) payload.free_shipping_threshold = Number(updates.freeShippingThreshold);
    if (updates.lastMemoSequence !== undefined) payload.last_memo_sequence = Number(updates.lastMemoSequence);

    if (existing) {
      const { data, error } = await db
        .from('settings')
        .update(payload)
        .eq('id', existing.id)
        .select('*')
        .single();
      if (error) throw error;
      return mapSettings(data);
    }

    const { data, error } = await db
      .from('settings')
      .insert({
        store_name: payload.store_name || 'Tech Station',
        tagline: payload.tagline || 'Powering Your Digital World.',
        ...payload
      })
      .select('*')
      .single();
    if (error) throw error;
    return mapSettings(data);
  },

  async nextMemoSequence() {
    const db = getSupabase();
    // Preferred: atomic Postgres RPC function
    const { data: rpcSeq, error: rpcErr } = await db.rpc('next_memo_serial');
    if (!rpcErr && typeof rpcSeq === 'number') {
      return rpcSeq;
    }

    // Fallback when RPC hasn't been installed yet
    const current = await this.get();
    const nextSeq = (current.lastMemoSequence || 0) + 1;
    if (current.id) {
      const { error: updErr } = await db
        .from('settings')
        .update({ last_memo_sequence: nextSeq, updated_at: new Date().toISOString() })
        .eq('id', current.id);
      if (updErr) {
        // Column may not exist yet on older schemas — use timestamp-derived unique suffix safely
        return Math.floor(Date.now() / 1000) % 1000000;
      }
    }
    return nextSeq;
  }
};

// ==========================================
// USERS REPOSITORY
// ==========================================

export const UserRepo = {
  async findByEmail(email, includePassword = false) {
    const db = getSupabase();
    const { data, error } = await db
      .from('users')
      .select('*')
      .eq('email', String(email || '').trim().toLowerCase())
      .maybeSingle();
    if (error) throw error;
    return mapUser(data, includePassword);
  },

  async findById(id, includePassword = false) {
    if (!isValidUuid(id)) return null;
    const db = getSupabase();
    const { data, error } = await db
      .from('users')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    return mapUser(data, includePassword);
  },

  async create({ name, email, passwordHash, role = 'customer', phone = '', address = '' }) {
    const db = getSupabase();
    const { data, error } = await db
      .from('users')
      .insert({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password_hash: passwordHash,
        role: role === 'admin' ? 'admin' : 'customer',
        phone: phone || '',
        address: address || ''
      })
      .select('*')
      .single();
    if (error) throw error;
    return mapUser(data, false);
  },

  async updateById(id, updates = {}) {
    if (!isValidUuid(id)) return null;
    const db = getSupabase();
    const payload = { updated_at: new Date().toISOString() };
    if (updates.name !== undefined) payload.name = updates.name.trim();
    if (updates.phone !== undefined) payload.phone = updates.phone;
    if (updates.address !== undefined) payload.address = updates.address;
    if (updates.passwordHash !== undefined) payload.password_hash = updates.passwordHash;
    if (updates.role !== undefined) payload.role = updates.role === 'admin' ? 'admin' : 'customer';

    const { data, error } = await db
      .from('users')
      .update(payload)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    return mapUser(data, false);
  },

  async list() {
    const db = getSupabase();
    const { data, error } = await db
      .from('users')
      .select('id, name, email, phone, address, role, created_at, updated_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(row => mapUser(row, false));
  }
};

// ==========================================
// CATEGORIES REPOSITORY
// ==========================================

export const CategoryRepo = {
  async list({ activeOnly = false } = {}) {
    const db = getSupabase();
    let query = db.from('categories').select('*');
    if (activeOnly) query = query.eq('active', true);
    const { data, error } = await query
      .order('display_order', { ascending: true })
      .order('name', { ascending: true });
    if (error) throw error;
    return (data || []).map(mapCategory);
  },

  async findById(id) {
    if (!isValidUuid(id)) return null;
    const db = getSupabase();
    const { data, error } = await db.from('categories').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return mapCategory(data);
  },

  async findByNameInsensitive(name) {
    const db = getSupabase();
    const { data, error } = await db
      .from('categories')
      .select('*')
      .ilike('name', String(name || '').trim())
      .maybeSingle();
    if (error) throw error;
    return mapCategory(data);
  },

  async create({ name, nameBn = '', description = '', image = '', slug, active = true, displayOrder = 0 }) {
    const db = getSupabase();
    const trimmed = name.trim();
    const { data, error } = await db
      .from('categories')
      .insert({
        name: trimmed,
        name_bn: nameBn || '',
        description: description || '',
        image: image || '',
        slug: slug || slugify(trimmed) || `cat-${Date.now()}`,
        active: active !== false,
        display_order: Number(displayOrder || 0)
      })
      .select('*')
      .single();
    if (error) throw error;
    return mapCategory(data);
  },

  async updateById(id, updates = {}) {
    if (!isValidUuid(id)) return null;
    const db = getSupabase();
    const payload = {};
    if (updates.name !== undefined) {
      payload.name = updates.name.trim();
      payload.slug = slugify(updates.name) || `cat-${Date.now()}`;
    }
    if (updates.nameBn !== undefined) payload.name_bn = updates.nameBn;
    if (updates.description !== undefined) payload.description = updates.description;
    if (updates.image !== undefined) payload.image = updates.image;
    if (updates.active !== undefined) payload.active = Boolean(updates.active);
    if (updates.displayOrder !== undefined) payload.display_order = Number(updates.displayOrder);

    const { data, error } = await db
      .from('categories')
      .update(payload)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    return mapCategory(data);
  },

  async deleteById(id) {
    if (!isValidUuid(id)) return false;
    const db = getSupabase();
    const { error } = await db.from('categories').delete().eq('id', id);
    if (error) throw error;
    return true;
  },

  async count() {
    const db = getSupabase();
    const { count, error } = await db.from('categories').select('id', { count: 'exact', head: true });
    if (error) throw error;
    return count || 0;
  }
};

// ==========================================
// PRODUCTS REPOSITORY
// ==========================================

export const ProductRepo = {
  async list({
    search,
    category,
    brand,
    stock,
    stockStatus,
    lowStockThreshold = 5,
    featured,
    activeOnly = true,
    minPrice,
    maxPrice,
    sort = 'newest',
    page = 1,
    limit
  } = {}) {
    const db = getSupabase();
    let query = db.from('products').select('*', { count: 'exact' });

    if (activeOnly) query = query.eq('active', true);

    if (search && search.trim()) {
      const clean = sanitizePostgrestFilter(search);
      if (clean) {
        const pattern = `%${clean}%`;
        query = query.or(
          `name.ilike.${pattern},name_bn.ilike.${pattern},brand.ilike.${pattern},category_name.ilike.${pattern},sku.ilike.${pattern},description.ilike.${pattern},description_bn.ilike.${pattern}`
        );
      }
    }

    if (category && category !== 'All' && category !== 'all') {
      query = query.eq('category_name', category);
    }

    if (brand && brand !== 'All' && brand !== 'all') {
      query = query.eq('brand', brand);
    }

    if (featured === true || featured === 'true') {
      query = query.eq('featured', true);
    }

    if (stock === 'in_stock') {
      query = query.gt('stock', 0);
    } else if (stock === 'out_of_stock') {
      query = query.eq('stock', 0);
    }

    if (stockStatus === 'out_of_stock') {
      query = query.eq('stock', 0);
    } else if (stockStatus === 'low_stock') {
      query = query.gt('stock', 0).lte('stock', lowStockThreshold);
    } else if (stockStatus === 'in_stock') {
      query = query.gt('stock', lowStockThreshold);
    }

    if (minPrice !== undefined && minPrice !== '' && !isNaN(Number(minPrice))) {
      query = query.gte('price', Number(minPrice));
    }
    if (maxPrice !== undefined && maxPrice !== '' && !isNaN(Number(maxPrice))) {
      query = query.lte('price', Number(maxPrice));
    }

    if (sort === 'price_asc') {
      query = query.order('price', { ascending: true });
    } else if (sort === 'price_desc') {
      query = query.order('price', { ascending: false });
    } else if (sort === 'name_asc') {
      query = query.order('name', { ascending: true });
    } else if (sort === 'best_sellers') {
      query = query.order('stock', { ascending: false }).order('price', { ascending: false });
    } else if (sort === 'stock_asc') {
      query = query.order('stock', { ascending: true });
    } else {
      query = query.order('created_at', { ascending: false });
    }

    if (limit !== undefined && limit !== null) {
      const limitNum = Math.max(1, parseInt(limit, 10) || 20);
      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const from = (pageNum - 1) * limitNum;
      query = query.range(from, from + limitNum - 1);
    }

    const { data, error, count } = await query;
    if (error) throw error;
    return {
      products: (data || []).map(mapProduct),
      total: count ?? (data ? data.length : 0)
    };
  },

  async findById(id) {
    if (!isValidUuid(id)) return null;
    const db = getSupabase();
    const { data, error } = await db.from('products').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return mapProduct(data);
  },

  async findBySku(sku) {
    if (!sku) return null;
    const db = getSupabase();
    const { data, error } = await db
      .from('products')
      .select('*')
      .eq('sku', String(sku).trim().toUpperCase())
      .maybeSingle();
    if (error) throw error;
    return mapProduct(data);
  },

  async distinctCategories() {
    const db = getSupabase();
    const { data, error } = await db
      .from('products')
      .select('category_name')
      .eq('active', true);
    if (error) throw error;
    return [...new Set((data || []).map(r => r.category_name).filter(Boolean))];
  },

  async create(input) {
    const db = getSupabase();
    const name = input.name.trim();
    const baseSlug = slugify(name) || 'product';
    const uniqueSlug = input.slug || `${baseSlug}-${Math.random().toString(36).slice(2, 7)}`;

    let categoryId = input.categoryId || null;
    if (!categoryId && input.category) {
      const cat = await CategoryRepo.findByNameInsensitive(input.category);
      if (cat) categoryId = cat.id;
    }

    const { data, error } = await db
      .from('products')
      .insert({
        name,
        name_bn: input.nameBn || '',
        slug: uniqueSlug,
        brand: (input.brand || '').trim(),
        category_id: categoryId,
        category_name: (input.category || 'General').trim(),
        description: input.description || '',
        description_bn: input.descriptionBn || '',
        price: Number(input.price),
        discount_price:
          input.discountPrice !== null && input.discountPrice !== undefined && input.discountPrice !== ''
            ? Number(input.discountPrice)
            : null,
        stock: Number(input.stock),
        sku: input.sku,
        images: Array.isArray(input.images) ? input.images : input.images ? [input.images] : [],
        specifications: Array.isArray(input.specifications) ? input.specifications : [],
        featured: Boolean(input.featured),
        active: input.active !== undefined ? Boolean(input.active) : true
      })
      .select('*')
      .single();
    if (error) throw error;
    return mapProduct(data);
  },

  async updateById(id, updates = {}) {
    if (!isValidUuid(id)) return null;
    const db = getSupabase();
    const payload = { updated_at: new Date().toISOString() };
    if (updates.name !== undefined) payload.name = updates.name.trim();
    if (updates.nameBn !== undefined) payload.name_bn = updates.nameBn;
    if (updates.brand !== undefined) payload.brand = updates.brand.trim();
    if (updates.category !== undefined) {
      payload.category_name = updates.category.trim();
      const cat = await CategoryRepo.findByNameInsensitive(updates.category);
      payload.category_id = cat ? cat.id : null;
    }
    if (updates.description !== undefined) payload.description = updates.description;
    if (updates.descriptionBn !== undefined) payload.description_bn = updates.descriptionBn;
    if (updates.price !== undefined) payload.price = Number(updates.price);
    if (updates.discountPrice !== undefined) {
      payload.discount_price =
        updates.discountPrice !== null && updates.discountPrice !== ''
          ? Number(updates.discountPrice)
          : null;
    }
    if (updates.stock !== undefined) payload.stock = Number(updates.stock);
    if (updates.sku !== undefined) payload.sku = String(updates.sku).trim().toUpperCase();
    if (updates.images !== undefined) payload.images = Array.isArray(updates.images) ? updates.images : [updates.images];
    if (updates.specifications !== undefined) payload.specifications = Array.isArray(updates.specifications) ? updates.specifications : [];
    if (updates.featured !== undefined) payload.featured = Boolean(updates.featured);
    if (updates.active !== undefined) payload.active = Boolean(updates.active);

    const { data, error } = await db
      .from('products')
      .update(payload)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    return mapProduct(data);
  },

  async deleteById(id) {
    if (!isValidUuid(id)) return false;
    const db = getSupabase();
    const { error } = await db.from('products').delete().eq('id', id);
    if (error) throw error;
    return true;
  },

  async count(filter = {}) {
    const db = getSupabase();
    let query = db.from('products').select('id', { count: 'exact', head: true });
    if (filter.active !== undefined) query = query.eq('active', filter.active);
    if (filter.category) query = query.eq('category_name', filter.category);
    const { count, error } = await query;
    if (error) throw error;
    return count || 0;
  },

  async decrementStock(productId, qty) {
    const db = getSupabase();
    // Preferred: atomic SQL RPC function
    const { data: rpcOk, error: rpcErr } = await db.rpc('decrement_product_stock', {
      p_id: productId,
      p_qty: qty
    });
    if (!rpcErr && typeof rpcOk === 'boolean') {
      return rpcOk;
    }

    // Fallback: optimistic conditional update
    const product = await this.findById(productId);
    if (!product || product.stock < qty) return false;
    const { data, error } = await db
      .from('products')
      .update({ stock: product.stock - qty, updated_at: new Date().toISOString() })
      .eq('id', productId)
      .gte('stock', qty)
      .select('id');
    if (error) throw error;
    return Array.isArray(data) && data.length > 0;
  },

  async incrementStock(productId, qty) {
    if (!isValidUuid(productId) || qty <= 0) return false;
    const db = getSupabase();
    const { data: rpcOk, error: rpcErr } = await db.rpc('increment_product_stock', {
      p_id: productId,
      p_qty: qty
    });
    if (!rpcErr && typeof rpcOk === 'boolean') {
      return rpcOk;
    }

    const product = await this.findById(productId);
    if (!product) return false;
    const { error } = await db
      .from('products')
      .update({ stock: product.stock + qty, updated_at: new Date().toISOString() })
      .eq('id', productId);
    if (error) throw error;
    return true;
  }
};

// ==========================================
// CUSTOMERS REPOSITORY
// ==========================================

export const CustomerRepo = {
  async findByPhone(phone) {
    const db = getSupabase();
    const { data, error } = await db
      .from('customers')
      .select('*')
      .eq('phone', String(phone || '').trim())
      .maybeSingle();
    if (error) throw error;
    return mapCustomer(data);
  },

  async findById(id) {
    if (!isValidUuid(id)) return null;
    const db = getSupabase();
    const { data, error } = await db.from('customers').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const { data: history } = await db
      .from('customer_contact_history')
      .select('*')
      .eq('customer_id', id)
      .order('changed_at', { ascending: false });
    return mapCustomer(data, history || []);
  },

  async create(input) {
    const db = getSupabase();
    const { data, error } = await db
      .from('customers')
      .insert({
        customer_id: input.customerId,
        name: input.name,
        phone: input.phone,
        whatsapp_phone: input.whatsappPhone || '',
        imo_phone: input.imoPhone || '',
        email: input.email || '',
        division: input.division || 'Dhaka',
        district: input.district || 'Dhaka',
        area: input.area || '',
        street: input.street || '',
        house: input.house || '',
        shipping_address: input.shippingAddress,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        is_primary_same_as_whatsapp: input.isPrimarySameAsWhatsapp !== false,
        whatsapp_consent: input.whatsappConsent !== false,
        orders_count: Number(input.ordersCount || 1),
        total_spent: Number(input.totalSpent || 0),
        first_order_at: input.firstOrderAt || new Date().toISOString(),
        last_order_at: input.lastOrderAt || new Date().toISOString()
      })
      .select('*')
      .single();
    if (error) throw error;
    return mapCustomer(data);
  },

  async updateById(id, updates = {}) {
    if (!isValidUuid(id)) return null;
    const db = getSupabase();
    const payload = {};
    if (updates.name !== undefined) payload.name = updates.name;
    if (updates.phone !== undefined) payload.phone = updates.phone;
    if (updates.whatsappPhone !== undefined) payload.whatsapp_phone = updates.whatsappPhone;
    if (updates.imoPhone !== undefined) payload.imo_phone = updates.imoPhone;
    if (updates.email !== undefined) payload.email = updates.email;
    if (updates.division !== undefined) payload.division = updates.division;
    if (updates.district !== undefined) payload.district = updates.district;
    if (updates.area !== undefined) payload.area = updates.area;
    if (updates.street !== undefined) payload.street = updates.street;
    if (updates.house !== undefined) payload.house = updates.house;
    if (updates.shippingAddress !== undefined) payload.shipping_address = updates.shippingAddress;
    if (updates.latitude !== undefined) payload.latitude = updates.latitude;
    if (updates.longitude !== undefined) payload.longitude = updates.longitude;
    if (updates.isPrimarySameAsWhatsapp !== undefined) payload.is_primary_same_as_whatsapp = Boolean(updates.isPrimarySameAsWhatsapp);
    if (updates.whatsappConsent !== undefined) payload.whatsapp_consent = Boolean(updates.whatsappConsent);
    if (updates.ordersCount !== undefined) payload.orders_count = Number(updates.ordersCount);
    if (updates.totalSpent !== undefined) payload.total_spent = Number(updates.totalSpent);
    if (updates.lastOrderAt !== undefined) payload.last_order_at = updates.lastOrderAt;

    const { data, error } = await db
      .from('customers')
      .update(payload)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    return mapCustomer(data);
  },

  async addContactHistory(customerId, entry) {
    if (!isValidUuid(customerId)) return;
    const db = getSupabase();
    const { error } = await db.from('customer_contact_history').insert({
      customer_id: customerId,
      previous_phone: entry.previousPhone || '',
      new_phone: entry.newPhone || '',
      previous_whatsapp: entry.previousWhatsapp || '',
      new_whatsapp: entry.newWhatsapp || '',
      previous_imo: entry.previousImo || '',
      new_imo: entry.newImo || '',
      changed_by: entry.changedBy || 'customer',
      changed_at: entry.changedAt || new Date().toISOString()
    });
    if (error) throw error;
  },

  async list({ search } = {}) {
    const db = getSupabase();
    let query = db.from('customers').select('*');
    if (search && search.trim()) {
      const clean = sanitizePostgrestFilter(search);
      if (clean) {
        const pattern = `%${clean}%`;
        query = query.or(
          `name.ilike.${pattern},phone.ilike.${pattern},whatsapp_phone.ilike.${pattern},district.ilike.${pattern},area.ilike.${pattern}`
        );
      }
    }
    const { data, error } = await query.order('last_order_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(row => mapCustomer(row));
  },

  async count() {
    const db = getSupabase();
    const { count, error } = await db.from('customers').select('id', { count: 'exact', head: true });
    if (error) throw error;
    return count || 0;
  }
};

// ==========================================
// ORDERS REPOSITORY
// ==========================================

async function hydrateOrders(db, rows) {
  if (!rows || rows.length === 0) return [];
  const orderIds = rows.map(r => r.id);

  const [{ data: itemsRows, error: itemsErr }, { data: histRows, error: histErr }] = await Promise.all([
    db.from('order_items').select('*').in('order_id', orderIds),
    db.from('order_status_history').select('*').in('order_id', orderIds).order('changed_at', { ascending: true })
  ]);

  if (itemsErr) throw itemsErr;
  if (histErr) throw histErr;

  const itemsMap = new Map();
  for (const item of itemsRows || []) {
    if (!itemsMap.has(item.order_id)) itemsMap.set(item.order_id, []);
    itemsMap.get(item.order_id).push(item);
  }

  const histMap = new Map();
  for (const h of histRows || []) {
    if (!histMap.has(h.order_id)) histMap.set(h.order_id, []);
    histMap.get(h.order_id).push(h);
  }

  return rows.map(row => mapOrder(row, itemsMap.get(row.id) || [], histMap.get(row.id) || []));
}

export const OrderRepo = {
  async findById(id) {
    if (!isValidUuid(id)) return null;
    const db = getSupabase();
    const { data, error } = await db.from('orders').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const [order] = await hydrateOrders(db, [data]);
    return order;
  },

  async findByIdentifier(identifier) {
    const clean = sanitizePostgrestFilter(identifier);
    if (!clean) return null;
    const db = getSupabase();
    let query = db.from('orders').select('*');
    if (isValidUuid(clean)) {
      query = query.or(`id.eq.${clean},order_id.eq.${clean},memo_serial.eq.${clean}`);
    } else {
      query = query.or(`order_id.eq.${clean},memo_serial.eq.${clean}`);
    }
    const { data, error } = await query.limit(1).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const [order] = await hydrateOrders(db, [data]);
    return order;
  },

  async list({ status, search, userId, limit } = {}) {
    const db = getSupabase();
    let query = db.from('orders').select('*');

    if (status && status !== 'All') query = query.eq('status', status);
    if (userId) {
      if (!isValidUuid(userId)) return [];
      query = query.eq('user_id', userId);
    }
    if (search && search.trim()) {
      const clean = sanitizePostgrestFilter(search);
      if (clean) {
        const pattern = `%${clean}%`;
        query = query.or(
          `order_id.ilike.${pattern},memo_serial.ilike.${pattern},customer_name.ilike.${pattern},customer_phone.ilike.${pattern},whatsapp_phone.ilike.${pattern}`
        );
      }
    }

    query = query.order('created_at', { ascending: false });
    if (limit) query = query.limit(limit);

    const { data, error } = await query;
    if (error) throw error;
    return hydrateOrders(db, data || []);
  },

  async create(input) {
    const db = getSupabase();
    const memoAccessToken = input.memoAccessToken || crypto.randomBytes(16).toString('hex');

    const { data: orderRow, error: orderErr } = await db
      .from('orders')
      .insert({
        order_id: input.orderId,
        memo_serial: input.memoSerial,
        memo_access_token: memoAccessToken,
        customer_id: input.customerProfile || null,
        user_id: input.customer || null,
        customer_name: input.customerName,
        customer_email: input.customerEmail || '',
        customer_phone: input.customerPhone,
        whatsapp_phone: input.whatsappPhone || '',
        imo_phone: input.imoPhone || '',
        is_primary_same_as_whatsapp: input.isPrimarySameAsWhatsapp !== false,
        whatsapp_consent: input.whatsappConsent !== false,
        whatsapp_consent_at: input.whatsappConsentAt || (input.whatsappConsent !== false ? new Date().toISOString() : null),
        division: input.division || 'Dhaka',
        district: input.district || 'Dhaka',
        area: input.area || '',
        street: input.street || '',
        house: input.house || '',
        shipping_address: input.shippingAddress,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        address_verification_status: input.addressVerificationStatus || 'manual_fallback',
        delivery_instructions: input.deliveryInstructions || '',
        preferred_contact_method: input.preferredContactMethod || 'WhatsApp',
        subtotal: Number(input.subtotal || 0),
        shipping_fee: Number(input.shippingFee || 0),
        discount: Number(input.discount || 0),
        total: Number(input.total || 0),
        payment_method: input.paymentMethod || 'Cash on Delivery (COD)',
        payment_status: input.paymentStatus || 'Unpaid',
        status: input.status || 'Pending',
        admin_notes: input.adminNotes || ''
      })
      .select('*')
      .single();

    if (orderErr) throw orderErr;

    const itemsToInsert = (input.items || []).map(item => ({
      order_id: orderRow.id,
      product_id: isValidUuid(item.product) ? item.product : null,
      name: item.name,
      name_bn: item.nameBn || '',
      brand: item.brand || '',
      sku: item.sku || '',
      price: Number(item.price || 0),
      quantity: Number(item.quantity || 1),
      image: item.image || ''
    }));

    const { data: insertedItems, error: itemsErr } = itemsToInsert.length
      ? await db.from('order_items').insert(itemsToInsert).select('*')
      : { data: [], error: null };
    if (itemsErr) throw itemsErr;

    const historyToInsert = (input.statusHistory || [{
      status: input.status || 'Pending',
      note: 'Order placed successfully.',
      changedAt: new Date().toISOString()
    }]).map(h => ({
      order_id: orderRow.id,
      status: h.status,
      note: h.note || '',
      changed_at: h.changedAt || new Date().toISOString()
    }));

    const { data: insertedHistory, error: histErr } = await db
      .from('order_status_history')
      .insert(historyToInsert)
      .select('*');
    if (histErr) throw histErr;

    return mapOrder(orderRow, insertedItems || [], insertedHistory || []);
  },

  async updateById(id, updates = {}) {
    if (!isValidUuid(id)) return null;
    const db = getSupabase();
    const payload = { updated_at: new Date().toISOString() };

    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.paymentStatus !== undefined) payload.payment_status = updates.paymentStatus;
    if (updates.adminNotes !== undefined) payload.admin_notes = updates.adminNotes;
    if (updates.customerPhone !== undefined) payload.customer_phone = updates.customerPhone;
    if (updates.whatsappPhone !== undefined) payload.whatsapp_phone = updates.whatsappPhone;
    if (updates.imoPhone !== undefined) payload.imo_phone = updates.imoPhone;
    if (updates.isPrimarySameAsWhatsapp !== undefined) payload.is_primary_same_as_whatsapp = Boolean(updates.isPrimarySameAsWhatsapp);
    if (updates.memoPdfUrl !== undefined) payload.memo_pdf_url = updates.memoPdfUrl;
    if (updates.memoPdfPath !== undefined) payload.memo_pdf_path = updates.memoPdfPath;
    if (updates.memoPdfGeneratedAt !== undefined) payload.memo_pdf_generated_at = updates.memoPdfGeneratedAt;
    if (updates.whatsappStatus !== undefined) payload.whatsapp_status = updates.whatsappStatus;
    if (updates.whatsappMessageId !== undefined) payload.whatsapp_message_id = updates.whatsappMessageId;
    if (updates.whatsappError !== undefined) payload.whatsapp_error = updates.whatsappError;
    if (updates.whatsappSentAt !== undefined) payload.whatsapp_sent_at = updates.whatsappSentAt;
    if (updates.whatsappAttempts !== undefined) payload.whatsapp_attempts = Number(updates.whatsappAttempts);
    if (updates.googleSheetSyncStatus !== undefined) payload.google_sheet_sync_status = updates.googleSheetSyncStatus;
    if (updates.googleSheetRowIndex !== undefined) payload.google_sheet_row_index = updates.googleSheetRowIndex;
    if (updates.googleSheetSyncedAt !== undefined) payload.google_sheet_synced_at = updates.googleSheetSyncedAt;
    if (updates.googleSheetError !== undefined) payload.google_sheet_error = updates.googleSheetError;
    if (updates.googleSheetAttempts !== undefined) payload.google_sheet_attempts = Number(updates.googleSheetAttempts);

    const { error } = await db.from('orders').update(payload).eq('id', id);
    if (error) throw error;
    return this.findById(id);
  },

  async addStatusHistory(orderId, { status, note = '' }) {
    if (!isValidUuid(orderId)) return;
    const db = getSupabase();
    const { error } = await db.from('order_status_history').insert({
      order_id: orderId,
      status,
      note,
      changed_at: new Date().toISOString()
    });
    if (error) throw error;
  },

  async count(filter = {}) {
    const db = getSupabase();
    let query = db.from('orders').select('id', { count: 'exact', head: true });
    if (filter.status) query = query.eq('status', filter.status);
    const { count, error } = await query;
    if (error) throw error;
    return count || 0;
  },

  async totalSales() {
    const db = getSupabase();
    const { data, error } = await db
      .from('orders')
      .select('total')
      .neq('status', 'Cancelled');
    if (error) throw error;
    return (data || []).reduce((sum, r) => sum + Number(r.total || 0), 0);
  },

  async countByProductId(productId) {
    if (!isValidUuid(productId)) return 0;
    const db = getSupabase();
    const { count, error } = await db
      .from('order_items')
      .select('id', { count: 'exact', head: true })
      .eq('product_id', productId);
    if (error) throw error;
    return count || 0;
  }
};
