import express from 'express';
import {
  ProductRepo,
  OrderRepo,
  UserRepo,
  CustomerRepo,
  CategoryRepo,
  SettingsRepo
} from '../repositories/supabaseRepo.js';
import { verifyToken, verifyAdmin } from '../middleware/auth.js';
import { syncOrderToGoogleSheets } from '../integrations/googleSheetsService.js';
import { sendOfficialWhatsAppMemo } from '../integrations/whatsappService.js';

const router = express.Router();

// Apply auth & admin verification to ALL routes in this router
router.use(verifyToken);
router.use(verifyAdmin);

// ==========================================
// 1. DASHBOARD & ANALYTICS
// ==========================================
router.get('/dashboard', async (req, res) => {
  try {
    const lowStockThreshold = parseInt(process.env.LOW_STOCK_THRESHOLD || '5', 10);

    const [
      totalProducts,
      activeProducts,
      totalCategories,
      totalOrders,
      pendingOrders,
      confirmedOrders,
      processingOrders,
      shippedOrders,
      deliveredOrders,
      cancelledOrders,
      totalCustomers,
      totalSales,
      outOfStockResult,
      lowStockResult,
      recentOrders
    ] = await Promise.all([
      ProductRepo.count(),
      ProductRepo.count({ active: true }),
      CategoryRepo.count(),
      OrderRepo.count(),
      OrderRepo.count({ status: 'Pending' }),
      OrderRepo.count({ status: 'Confirmed' }),
      OrderRepo.count({ status: 'Processing' }),
      OrderRepo.count({ status: 'Shipped' }),
      OrderRepo.count({ status: 'Delivered' }),
      OrderRepo.count({ status: 'Cancelled' }),
      CustomerRepo.count(),
      OrderRepo.totalSales(),
      ProductRepo.list({ activeOnly: false, stockStatus: 'out_of_stock', sort: 'name_asc' }),
      ProductRepo.list({ activeOnly: false, stockStatus: 'low_stock', lowStockThreshold, sort: 'stock_asc' }),
      OrderRepo.list({ limit: 8 })
    ]);

    const outOfStockProducts = outOfStockResult.products;
    const lowStockProducts = lowStockResult.products;

    res.json({
      success: true,
      stats: {
        totalProducts,
        activeProducts,
        totalCategories,
        totalOrders,
        pendingOrders,
        confirmedOrders,
        processingOrders,
        shippedOrders,
        deliveredOrders,
        cancelledOrders,
        totalSales,
        totalCustomers
      },
      inventoryAlerts: {
        threshold: lowStockThreshold,
        healthy: outOfStockProducts.length === 0 && lowStockProducts.length === 0,
        outOfStockCount: outOfStockProducts.length,
        lowStockCount: lowStockProducts.length,
        outOfStockProducts,
        lowStockProducts
      },
      recentOrders
    });
  } catch (error) {
    console.error('Admin dashboard error:', error);
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to load dashboard metrics.' });
  }
});

// ==========================================
// 2. ORDER MANAGEMENT
// ==========================================
router.get('/orders', async (req, res) => {
  try {
    const { status, search } = req.query;
    const orders = await OrderRepo.list({ status, search });
    res.json({ success: true, count: orders.length, orders });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to fetch orders.' });
  }
});

router.get('/orders/:id', async (req, res) => {
  try {
    const order = await OrderRepo.findByIdentifier(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    res.json({ success: true, order });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Error retrieving order.' });
  }
});

router.put('/orders/:id/status', async (req, res) => {
  try {
    const { status, note } = req.body;
    const validStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid order status provided.' });
    }

    const order = await OrderRepo.findByIdentifier(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const oldStatus = order.status;

    if (status === 'Cancelled' && oldStatus !== 'Cancelled') {
      for (const item of order.items) {
        await ProductRepo.incrementStock(item.product, item.quantity).catch(() => {});
      }
    }

    if (oldStatus === 'Cancelled' && status !== 'Cancelled') {
      for (const item of order.items) {
        await ProductRepo.decrementStock(item.product, item.quantity).catch(() => {});
      }
    }

    await OrderRepo.addStatusHistory(order.id, {
      status,
      note: note || `Status updated from ${oldStatus} to ${status} by Administrator`
    });
    const updatedOrder = await OrderRepo.updateById(order.id, { status });

    syncOrderToGoogleSheets(updatedOrder).catch(err => {
      console.error('Order status Google Sheets re-sync error:', err);
    });

    res.json({
      success: true,
      message: `Order #${updatedOrder.orderId} status updated to "${status}".`,
      order: updatedOrder
    });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to update order status.' });
  }
});

router.put('/orders/:id/notes', async (req, res) => {
  try {
    const { adminNotes } = req.body;
    const existing = await OrderRepo.findByIdentifier(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Order not found.' });
    const order = await OrderRepo.updateById(existing.id, { adminNotes: adminNotes || '' });
    res.json({ success: true, message: 'Admin notes updated.', order });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to update notes.' });
  }
});

router.post('/orders/:id/resync-sheets', async (req, res) => {
  try {
    const order = await OrderRepo.findByIdentifier(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    const result = await syncOrderToGoogleSheets(order);
    const refreshed = await OrderRepo.findById(order.id);

    res.json({
      success: result.success,
      message: result.success
        ? 'Order successfully synced with Google Sheets.'
        : 'Google Sheets sync failed: ' + (result.error || result.reason),
      googleSheetSync: refreshed.googleSheetSync
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
});

router.post('/orders/:id/send-whatsapp', async (req, res) => {
  try {
    const existing = await OrderRepo.findByIdentifier(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Order not found.' });
    const result = await sendOfficialWhatsAppMemo(existing.id, { adminInitiated: true });
    const order = await OrderRepo.findById(existing.id);
    res.json({ ...result, order });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
});

// ==========================================
// 3. PRODUCT MANAGEMENT
// ==========================================
router.get('/products', async (req, res) => {
  try {
    const { search, category, stockStatus } = req.query;
    const lowStockThreshold = parseInt(process.env.LOW_STOCK_THRESHOLD || '5', 10);

    const { products } = await ProductRepo.list({
      search,
      category,
      stockStatus,
      lowStockThreshold,
      activeOnly: false,
      sort: 'newest'
    });
    res.json({ success: true, count: products.length, products });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to fetch products.' });
  }
});

router.post('/products', async (req, res) => {
  try {
    const {
      name,
      nameBn,
      brand,
      category,
      description,
      descriptionBn,
      price,
      discountPrice,
      stock,
      sku,
      images,
      specifications,
      featured,
      active
    } = req.body;

    if (!name || !brand || !category || price === undefined || stock === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Product name, brand, category, price, and stock are required.'
      });
    }

    if (isNaN(Number(price)) || Number(price) < 0 || isNaN(Number(stock)) || Number(stock) < 0) {
      return res.status(400).json({
        success: false,
        message: 'Price and stock must be valid non-negative numbers.'
      });
    }

    if (discountPrice !== null && discountPrice !== undefined && discountPrice !== '') {
      if (isNaN(Number(discountPrice)) || Number(discountPrice) < 0) {
        return res.status(400).json({
          success: false,
          message: 'Discount price must be a valid non-negative number.'
        });
      }
    }

    let finalSku = sku;
    if (!finalSku || finalSku.trim() === '') {
      const catCode = category.substring(0, 3).toUpperCase();
      const randomNum = Math.floor(100000 + Math.random() * 900000);
      finalSku = `TS-${catCode}-${randomNum}`;
    } else {
      finalSku = finalSku.trim().toUpperCase();
      const existingSku = await ProductRepo.findBySku(finalSku);
      if (existingSku) {
        return res.status(400).json({ success: false, message: `SKU "${finalSku}" is already taken.` });
      }
    }

    const product = await ProductRepo.create({
      name,
      nameBn,
      brand,
      category,
      description,
      descriptionBn,
      price,
      discountPrice,
      stock,
      sku: finalSku,
      images,
      specifications,
      featured,
      active
    });

    res.status(201).json({
      success: true,
      message: 'Product created successfully.',
      product
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to create product.' });
  }
});

router.put('/products/:id', async (req, res) => {
  try {
    const product = await ProductRepo.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

    const { sku, price, stock, discountPrice } = req.body;
    if (price !== undefined && (isNaN(Number(price)) || Number(price) < 0)) {
      return res.status(400).json({ success: false, message: 'Price must be a valid non-negative number.' });
    }
    if (stock !== undefined && (isNaN(Number(stock)) || Number(stock) < 0)) {
      return res.status(400).json({ success: false, message: 'Stock must be a valid non-negative number.' });
    }
    if (discountPrice !== null && discountPrice !== undefined && discountPrice !== '' && (isNaN(Number(discountPrice)) || Number(discountPrice) < 0)) {
      return res.status(400).json({ success: false, message: 'Discount price must be a valid non-negative number.' });
    }
    if (sku && sku.trim().toUpperCase() !== product.sku) {
      const existingSku = await ProductRepo.findBySku(sku);
      if (existingSku) {
        return res.status(400).json({ success: false, message: `SKU "${sku}" is already in use.` });
      }
    }

    const updated = await ProductRepo.updateById(req.params.id, req.body);
    res.json({ success: true, message: 'Product updated successfully.', product: updated });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to update product.' });
  }
});

router.delete('/products/:id', async (req, res) => {
  try {
    const product = await ProductRepo.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

    const orderCount = await OrderRepo.countByProductId(product.id);
    if (orderCount > 0) {
      await ProductRepo.updateById(product.id, { active: false });
      return res.json({
        success: true,
        message: `Product is referenced by ${orderCount} existing order(s). It has been deactivated to preserve order history integrity.`
      });
    }

    await ProductRepo.deleteById(product.id);
    res.json({ success: true, message: `Product "${product.name}" deleted successfully.` });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to delete product.' });
  }
});

// ==========================================
// 4. CATEGORY MANAGEMENT
// ==========================================
router.get('/categories', async (req, res) => {
  try {
    const categories = await CategoryRepo.list({ activeOnly: false });
    res.json({ success: true, count: categories.length, categories });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to fetch categories.' });
  }
});

router.post('/categories', async (req, res) => {
  try {
    const { name, nameBn, description, image, active, displayOrder } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Category name is required.' });
    }

    const trimmedName = name.trim();
    const existing = await CategoryRepo.findByNameInsensitive(trimmedName);
    if (existing) {
      return res.status(400).json({ success: false, message: `Category "${trimmedName}" already exists.` });
    }

    const category = await CategoryRepo.create({
      name: trimmedName,
      nameBn,
      description,
      image,
      active,
      displayOrder
    });

    res.status(201).json({ success: true, message: `Category "${category.name}" created.`, category });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to create category.' });
  }
});

router.put('/categories/:id', async (req, res) => {
  try {
    const category = await CategoryRepo.findById(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: 'Category not found.' });

    const updated = await CategoryRepo.updateById(req.params.id, req.body);
    res.json({ success: true, message: 'Category updated.', category: updated });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to update category.' });
  }
});

router.delete('/categories/:id', async (req, res) => {
  try {
    const category = await CategoryRepo.findById(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: 'Category not found.' });

    const productCount = await ProductRepo.count({ category: category.name });
    if (productCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete "${category.name}" because ${productCount} product(s) belong to this category. Please reassign or delete those products first.`
      });
    }

    await CategoryRepo.deleteById(category.id);
    res.json({ success: true, message: `Category "${category.name}" deleted successfully.` });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to delete category.' });
  }
});

// ==========================================
// 5. STORE SETTINGS
// ==========================================
router.get('/settings', async (req, res) => {
  try {
    const settings = await SettingsRepo.get();
    res.json({ success: true, settings });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to load store settings.' });
  }
});

router.put('/settings', async (req, res) => {
  try {
    const settings = await SettingsRepo.upsert(req.body);
    res.json({ success: true, message: 'Store settings saved successfully.', settings });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to save settings.' });
  }
});

// ==========================================
// 6. CUSTOMER PROFILES & USERS
// ==========================================
router.get('/customers', async (req, res) => {
  try {
    const customers = await CustomerRepo.list({ search: req.query.search });
    res.json({ success: true, count: customers.length, customers });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to fetch customer profiles.' });
  }
});

router.get('/users', async (req, res) => {
  try {
    const users = await UserRepo.list();
    res.json({ success: true, count: users.length, users });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to fetch users.' });
  }
});

export default router;
