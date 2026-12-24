import express from 'express';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import Customer from '../models/Customer.js';
import Category from '../models/Category.js';
import Settings from '../models/Settings.js';
import { verifyToken, verifyAdmin } from '../middleware/auth.js';
import { syncOrderToGoogleSheets } from '../integrations/googleSheetsService.js';
import { formatWhatsAppMessage, generateWhatsAppLink, sendOfficialWhatsAppMemo } from '../integrations/whatsappService.js';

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
      totalCustomers
    ] = await Promise.all([
      Product.countDocuments(),
      Product.countDocuments({ active: true }),
      Category.countDocuments(),
      Order.countDocuments(),
      Order.countDocuments({ status: 'Pending' }),
      Order.countDocuments({ status: 'Confirmed' }),
      Order.countDocuments({ status: 'Processing' }),
      Order.countDocuments({ status: 'Shipped' }),
      Order.countDocuments({ status: 'Delivered' }),
      Order.countDocuments({ status: 'Cancelled' }),
      Customer.countDocuments()
    ]);

    // Calculate Total Sales (Excluding Cancelled orders)
    const revenueAggregation = await Order.aggregate([
      { $match: { status: { $ne: 'Cancelled' } } },
      { $group: { _id: null, totalRevenue: { $sum: '$total' } } }
    ]);
    const totalSales = revenueAggregation.length > 0 ? revenueAggregation[0].totalRevenue : 0;

    // Inventory Alerts
    const outOfStockProducts = await Product.find({ stock: 0 })
      .select('name nameBn brand sku category stock price images')
      .sort({ name: 1 });

    const lowStockProducts = await Product.find({ stock: { $gt: 0, $lte: lowStockThreshold } })
      .select('name nameBn brand sku category stock price images')
      .sort({ stock: 1 });

    const recentOrders = await Order.find()
      .sort({ createdAt: -1 })
      .limit(8);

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
    res.status(500).json({ success: false, message: 'Failed to load dashboard metrics.' });
  }
});

// ==========================================
// 2. ORDER MANAGEMENT
// ==========================================
router.get('/orders', async (req, res) => {
  try {
    const { status, search } = req.query;
    const query = {};

    if (status && status !== 'All') {
      query.status = status;
    }

    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { orderId: searchRegex },
        { memoSerial: searchRegex },
        { customerName: searchRegex },
        { customerPhone: searchRegex },
        { whatsappPhone: searchRegex }
      ];
    }

    const orders = await Order.find(query).sort({ createdAt: -1 });
    res.json({ success: true, count: orders.length, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch orders.' });
  }
});

// GET /api/admin/orders/:id - Single order details
router.get('/orders/:id', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    res.json({ success: true, order });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error retrieving order' });
  }
});

// PUT /api/admin/orders/:id/status - Update Status, Record in History, Restore Stock if Cancelled
router.put('/orders/:id/status', async (req, res) => {
  try {
    const { status, note } = req.body;
    const validStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid order status provided.' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const oldStatus = order.status;

    // If order was not cancelled, but is now changed to Cancelled -> Restore Product Stock
    if (status === 'Cancelled' && oldStatus !== 'Cancelled') {
      for (const item of order.items) {
        await Product.updateOne(
          { _id: item.product },
          { $inc: { stock: item.quantity } }
        );
      }
    }

    // If order WAS cancelled, but is now uncancelled -> Re-deduct Stock safely
    if (oldStatus === 'Cancelled' && status !== 'Cancelled') {
      for (const item of order.items) {
        await Product.updateOne(
          { _id: item.product },
          { $inc: { stock: -item.quantity } }
        );
      }
    }

    order.status = status;
    order.statusHistory.push({
      status,
      note: note || `Status updated from ${oldStatus} to ${status} by Administrator`,
      changedAt: new Date()
    });

    await order.save();

    // Re-sync updated order to Google Sheets
    syncOrderToGoogleSheets(order).catch(err => {
      console.error('Order status Google Sheets re-sync error:', err);
    });

    res.json({
      success: true,
      message: `Order #${order.orderId} status updated to "${status}".`,
      order
    });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ success: false, message: 'Failed to update order status.' });
  }
});

// PUT /api/admin/orders/:id/notes - Save Internal Admin Note
router.put('/orders/:id/notes', async (req, res) => {
  try {
    const { adminNotes } = req.body;
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { adminNotes: adminNotes || '' },
      { new: true }
    );
    res.json({ success: true, message: 'Admin notes updated.', order });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update notes.' });
  }
});

// POST /api/admin/orders/:id/resync-sheets - Manual Google Sheet Sync
router.post('/orders/:id/resync-sheets', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    const result = await syncOrderToGoogleSheets(order);
    const refreshed = await Order.findById(order._id);

    res.json({
      success: result.success,
      message: result.success ? 'Order successfully synced with Google Sheets.' : 'Google Sheets sync failed: ' + (result.error || result.reason),
      googleSheetSync: refreshed.googleSheetSync
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/admin/orders/:id/send-whatsapp - Trigger WhatsApp API memo delivery
router.post('/orders/:id/send-whatsapp', async (req, res) => {
  try {
    const result = await sendOfficialWhatsAppMemo(req.params.id);
    const order = await Order.findById(req.params.id);
    res.json({ ...result, order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==========================================
// 3. PRODUCT MANAGEMENT
// ==========================================
router.get('/products', async (req, res) => {
  try {
    const { search, category, stockStatus } = req.query;
    const query = {};

    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { name: searchRegex },
        { nameBn: searchRegex },
        { brand: searchRegex },
        { sku: searchRegex },
        { category: searchRegex }
      ];
    }

    if (category && category !== 'All') {
      query.category = category;
    }

    const lowStockThreshold = parseInt(process.env.LOW_STOCK_THRESHOLD || '5', 10);
    if (stockStatus === 'out_of_stock') {
      query.stock = 0;
    } else if (stockStatus === 'low_stock') {
      query.stock = { $gt: 0, $lte: lowStockThreshold };
    } else if (stockStatus === 'in_stock') {
      query.stock = { $gt: lowStockThreshold };
    }

    const products = await Product.find(query).sort({ createdAt: -1 });
    res.json({ success: true, count: products.length, products });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch products.' });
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

    let finalSku = sku;
    if (!finalSku || finalSku.trim() === '') {
      const catCode = category.substring(0, 3).toUpperCase();
      const randomNum = Math.floor(100000 + Math.random() * 900000);
      finalSku = `BGC-${catCode}-${randomNum}`;
    } else {
      finalSku = finalSku.trim().toUpperCase();
      const existingSku = await Product.findOne({ sku: finalSku });
      if (existingSku) {
        return res.status(400).json({ success: false, message: `SKU "${finalSku}" is already taken.` });
      }
    }

    const product = await Product.create({
      name: name.trim(),
      nameBn: nameBn ? nameBn.trim() : '',
      brand: brand.trim(),
      category: category.trim(),
      description: description || '',
      descriptionBn: descriptionBn || '',
      price: Number(price),
      discountPrice: (discountPrice !== null && discountPrice !== undefined && discountPrice !== '') ? Number(discountPrice) : null,
      stock: Number(stock),
      sku: finalSku,
      images: Array.isArray(images) ? images : (images ? [images] : []),
      specifications: Array.isArray(specifications) ? specifications : [],
      featured: Boolean(featured),
      active: active !== undefined ? Boolean(active) : true
    });

    res.status(201).json({
      success: true,
      message: 'Product created successfully.',
      product
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ success: false, message: 'Failed to create product.' });
  }
});

router.put('/products/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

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

    if (sku && sku.toUpperCase() !== product.sku) {
      const existingSku = await Product.findOne({ sku: sku.toUpperCase() });
      if (existingSku) {
        return res.status(400).json({ success: false, message: `SKU "${sku}" is already in use.` });
      }
      product.sku = sku.toUpperCase();
    }

    if (name) product.name = name.trim();
    if (nameBn !== undefined) product.nameBn = nameBn.trim();
    if (brand) product.brand = brand.trim();
    if (category) product.category = category.trim();
    if (description !== undefined) product.description = description;
    if (descriptionBn !== undefined) product.descriptionBn = descriptionBn;
    if (price !== undefined) product.price = Number(price);
    product.discountPrice = (discountPrice !== null && discountPrice !== undefined && discountPrice !== '') ? Number(discountPrice) : null;
    if (stock !== undefined) product.stock = Number(stock);
    if (images !== undefined) product.images = Array.isArray(images) ? images : [images];
    if (specifications !== undefined) product.specifications = Array.isArray(specifications) ? specifications : [];
    if (featured !== undefined) product.featured = Boolean(featured);
    if (active !== undefined) product.active = Boolean(active);

    await product.save();

    res.json({ success: true, message: 'Product updated successfully.', product });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update product.' });
  }
});

router.delete('/products/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

    // Check if referenced in previous orders
    const orderCount = await Order.countDocuments({ 'items.product': product._id });
    if (orderCount > 0) {
      // Instead of hard deleting, deactivate so historical invoices remain intact
      product.active = false;
      await product.save();
      return res.json({
        success: true,
        message: `Product is referenced by ${orderCount} existing order(s). It has been deactivated to preserve order history integrity.`
      });
    }

    await Product.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: `Product "${product.name}" deleted successfully.` });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete product.' });
  }
});

// ==========================================
// 4. CATEGORY MANAGEMENT
// ==========================================
router.get('/categories', async (req, res) => {
  try {
    const categories = await Category.find().sort({ displayOrder: 1, name: 1 });
    res.json({ success: true, count: categories.length, categories });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch categories.' });
  }
});

router.post('/categories', async (req, res) => {
  try {
    const { name, nameBn, description, image, active, displayOrder } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Category name is required.' });
    }

    const trimmedName = name.trim();
    const existing = await Category.findOne({ name: { $regex: new RegExp(`^${trimmedName}$`, 'i') } });
    if (existing) {
      return res.status(400).json({ success: false, message: `Category "${trimmedName}" already exists.` });
    }

    const slug = trimmedName.toLowerCase().replace(/\s+/g, '-').replace(/[^\w\-]+/g, '');

    const category = await Category.create({
      name: trimmedName,
      nameBn: nameBn ? nameBn.trim() : '',
      description: description ? description.trim() : '',
      image: image ? image.trim() : '',
      slug: slug || `cat-${Date.now()}`,
      active: active !== undefined ? Boolean(active) : true,
      displayOrder: displayOrder !== undefined ? Number(displayOrder) : 0
    });

    res.status(201).json({ success: true, message: `Category "${category.name}" created.`, category });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create category.' });
  }
});

router.put('/categories/:id', async (req, res) => {
  try {
    const { name, nameBn, description, image, active, displayOrder } = req.body;
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: 'Category not found.' });

    if (name && name.trim() !== category.name) {
      category.name = name.trim();
      category.slug = name.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^\w\-]+/g, '');
    }
    if (nameBn !== undefined) category.nameBn = nameBn.trim();
    if (description !== undefined) category.description = description.trim();
    if (image !== undefined) category.image = image.trim();
    if (active !== undefined) category.active = Boolean(active);
    if (displayOrder !== undefined) category.displayOrder = Number(displayOrder);

    await category.save();
    res.json({ success: true, message: `Category updated.`, category });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update category.' });
  }
});

router.delete('/categories/:id', async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: 'Category not found.' });

    // Check if products belong to this category
    const productCount = await Product.countDocuments({ category: category.name });
    if (productCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete "${category.name}" because ${productCount} product(s) belong to this category. Please reassign or delete those products first.`
      });
    }

    await Category.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: `Category "${category.name}" deleted successfully.` });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete category.' });
  }
});

// ==========================================
// 5. STORE SETTINGS (WhatsApp, Google Sheets, Fees)
// ==========================================
router.get('/settings', async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({});
    }
    res.json({ success: true, settings });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load store settings.' });
  }
});

router.put('/settings', async (req, res) => {
  try {
    const {
      storeName,
      tagline,
      adminWhatsapp,
      supportPhone,
      supportEmail,
      storeAddress,
      googleSheetWebhookUrl,
      googleSheetSyncEnabled,
      insideDhakaShippingFee,
      outsideDhakaShippingFee,
      freeShippingThreshold
    } = req.body;

    let settings = await Settings.findOne();
    if (!settings) {
      settings = new Settings();
    }

    if (storeName) settings.storeName = storeName.trim();
    if (tagline) settings.tagline = tagline.trim();
    if (adminWhatsapp) settings.adminWhatsapp = adminWhatsapp.trim();
    if (supportPhone) settings.supportPhone = supportPhone.trim();
    if (supportEmail) settings.supportEmail = supportEmail.trim();
    if (storeAddress) settings.storeAddress = storeAddress.trim();
    if (googleSheetWebhookUrl !== undefined) settings.googleSheetWebhookUrl = googleSheetWebhookUrl.trim();
    if (googleSheetSyncEnabled !== undefined) settings.googleSheetSyncEnabled = Boolean(googleSheetSyncEnabled);
    if (insideDhakaShippingFee !== undefined) settings.insideDhakaShippingFee = Number(insideDhakaShippingFee);
    if (outsideDhakaShippingFee !== undefined) settings.outsideDhakaShippingFee = Number(outsideDhakaShippingFee);
    if (freeShippingThreshold !== undefined) settings.freeShippingThreshold = Number(freeShippingThreshold);

    await settings.save();
    res.json({ success: true, message: 'Store settings saved successfully.', settings });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to save settings.' });
  }
});

// ==========================================
// 6. CUSTOMER PROFILES & USERS
// ==========================================
router.get('/customers', async (req, res) => {
  try {
    const { search } = req.query;
    const query = {};
    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { name: searchRegex },
        { phone: searchRegex },
        { whatsappPhone: searchRegex },
        { district: searchRegex },
        { area: searchRegex }
      ];
    }
    const customers = await Customer.find(query).sort({ lastOrderAt: -1 });
    res.json({ success: true, count: customers.length, customers });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch customer profiles.' });
  }
});

router.get('/users', async (req, res) => {
  try {
    const users = await User.find().select('-passwordHash').sort({ createdAt: -1 });
    res.json({ success: true, count: users.length, users });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch users.' });
  }
});

export default router;
