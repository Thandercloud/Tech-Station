import express from 'express';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import {
  ProductRepo,
  OrderRepo,
  CustomerRepo,
  SettingsRepo,
  UserRepo
} from '../repositories/supabaseRepo.js';
import { verifyToken, isAdmin, getJwtSecret } from '../middleware/auth.js';
import { trackingLimiter } from '../middleware/rateLimiter.js';
import { generateMemoSerial, generateOrderId } from '../utils/memoGenerator.js';
import { syncOrderToGoogleSheets } from '../integrations/googleSheetsService.js';
import { formatWhatsAppMessage, generateWhatsAppLink } from '../integrations/whatsappService.js';
import { normalizeBDPhone, isValidBDPhone, isValidImoPhone } from '../utils/phoneValidator.js';
import { generateOrderMemoPdf } from '../utils/pdfGenerator.js';
import { orderOutboxQueue } from '../utils/orderOutboxQueue.js';

const router = express.Router();

// Optional auth helper: retrieves user if token present, doesn't block guests
const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, getJwtSecret());
      const user = await UserRepo.findById(decoded.userId, false);
      if (user) {
        req.user = {
          id: user.id,
          _id: user.id,
          name: user.name,
          email: user.email,
          role: user.role
        };
      }
    } catch {
      // Token expired or invalid; continue as guest
    }
  }
  next();
};

function phoneMatches(storedPhone, providedPhone) {
  const cleanStored = String(storedPhone || '').replace(/[^0-9]/g, '');
  const cleanProvided = String(providedPhone || '').replace(/[^0-9]/g, '');
  return cleanProvided.length >= 10 && cleanStored.endsWith(cleanProvided.slice(-10));
}

// POST /api/orders/track - Secure customer order lookup by Order ID / Memo Serial + Phone
router.post('/track', trackingLimiter, async (req, res) => {
  try {
    const { orderIdentifier, phone } = req.body;
    if (!orderIdentifier || !String(orderIdentifier).trim() || !phone || !String(phone).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Both Order ID (or Memo Serial) and Mobile Number are required.'
      });
    }

    const order = await OrderRepo.findByIdentifier(String(orderIdentifier).trim());
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'No matching order found. Please check your Order ID or Memo Serial.'
      });
    }

    const matched = phoneMatches(order.customerPhone, phone) || phoneMatches(order.whatsappPhone, phone);
    if (!matched) {
      return res.status(403).json({
        success: false,
        message: 'The phone number does not match this order.'
      });
    }

    const settings = await SettingsRepo.get();
    res.json({
      success: true,
      order,
      settings: {
        storeName: settings.storeName,
        tagline: settings.tagline,
        supportPhone: settings.supportPhone,
        supportEmail: settings.supportEmail,
        storeAddress: settings.storeAddress,
        adminWhatsapp: settings.adminWhatsapp
      }
    });
  } catch (error) {
    console.error('Order track error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode === 503 ? error.message : 'Failed to track order.'
    });
  }
});

// POST /api/orders - Create Order (Guest & Registered), Atomic Stock Reduction, PDF & Outbox Sync
router.post('/', optionalAuth, async (req, res) => {
  const updatedProducts = [];
  try {
    const {
      items,
      customerName,
      customerEmail,
      customerPhone,
      whatsappPhone,
      imoPhone,
      isPrimarySameAsWhatsapp,
      whatsappConsent,
      shippingAddress,
      division,
      district,
      area,
      street,
      house,
      latitude,
      longitude,
      addressVerificationStatus,
      deliveryInstructions,
      preferredContactMethod,
      notes
    } = req.body;

    // 1. Validate cart items
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Shopping cart items cannot be empty.' });
    }
    if (items.length > 50) {
      return res.status(400).json({ success: false, message: 'Too many items in a single order (maximum 50).' });
    }

    if (!customerName || !customerName.trim()) {
      return res.status(400).json({ success: false, message: 'Customer full name is required.' });
    }

    // 2. Validate Primary Phone Number
    if (!customerPhone || !customerPhone.trim()) {
      return res.status(400).json({ success: false, message: 'Primary mobile number is required.' });
    }

    const normalizedPrimary = normalizeBDPhone(customerPhone);
    if (!normalizedPrimary || !isValidBDPhone(normalizedPrimary)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid primary mobile number. Please enter a valid 11-digit Bangladeshi number (e.g. 01712345678).'
      });
    }

    // 3. WhatsApp Number
    let finalWhatsappPhone = '';
    const sameAsPrimary = isPrimarySameAsWhatsapp === true || isPrimarySameAsWhatsapp === 'true';

    if (sameAsPrimary) {
      finalWhatsappPhone = normalizedPrimary;
    } else if (whatsappPhone && whatsappPhone.trim()) {
      const normalizedWa = normalizeBDPhone(whatsappPhone);
      if (!isValidBDPhone(normalizedWa)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid WhatsApp number. Please enter a valid 11-digit Bangladeshi number or select same as primary.'
        });
      }
      finalWhatsappPhone = normalizedWa;
    }

    // 4. Optional IMO Number
    let finalImoPhone = '';
    if (imoPhone && imoPhone.trim()) {
      if (!isValidImoPhone(imoPhone)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid IMO number format. Please provide a valid mobile number.'
        });
      }
      finalImoPhone = imoPhone.trim();
    }

    // 5. Validate Delivery Address
    if (!shippingAddress || shippingAddress.trim().length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Delivery address is required (at least 8 characters with street/house details).'
      });
    }

    if (!district || !district.trim()) {
      return res.status(400).json({ success: false, message: 'Delivery district is required.' });
    }

    if (!area || !area.trim()) {
      return res.status(400).json({ success: false, message: 'Delivery area / thana is required.' });
    }

    // 6. Store settings
    const settings = await SettingsRepo.get();
    const isDhaka = district.trim().toLowerCase().includes('dhaka');
    const standardShipping = isDhaka
      ? settings.insideDhakaShippingFee
      : settings.outsideDhakaShippingFee;

    const orderItems = [];
    let subtotal = 0;

    // 7. Pre-validate products & calculate prices strictly from Supabase
    for (const item of items) {
      const productId = item.productId || item.product || item._id || item.id;
      const product = await ProductRepo.findById(productId);

      if (!product || !product.active) {
        return res.status(400).json({
          success: false,
          message: `Product "${item.name || 'item'}" is currently unavailable.`
        });
      }

      const requestedQty = Number(item.quantity);
      if (!Number.isInteger(requestedQty) || requestedQty <= 0) {
        return res.status(400).json({ success: false, message: `Invalid quantity for "${product.name}".` });
      }

      if (product.stock === 0) {
        return res.status(400).json({ success: false, message: `"${product.name}" is out of stock.` });
      }

      if (product.stock < requestedQty) {
        return res.status(400).json({
          success: false,
          message: `Only ${product.stock} units are in stock for "${product.name}".`
        });
      }

      const unitPrice = (product.discountPrice !== null && product.discountPrice !== undefined && product.discountPrice < product.price)
        ? product.discountPrice
        : product.price;

      subtotal += unitPrice * requestedQty;

      orderItems.push({
        product: product.id,
        name: product.name,
        nameBn: product.nameBn || '',
        brand: product.brand,
        price: unitPrice,
        quantity: requestedQty,
        image: product.images && product.images.length > 0 ? product.images[0] : '',
        sku: product.sku
      });
    }

    // 8. Atomically reduce stock for all items
    for (const item of orderItems) {
      const decremented = await ProductRepo.decrementStock(item.product, item.quantity);
      if (!decremented) {
        for (const rb of updatedProducts) {
          await ProductRepo.incrementStock(rb.productId, rb.quantity).catch(() => {});
        }
        return res.status(400).json({
          success: false,
          message: `Stock for "${item.name}" changed during checkout. Please review your cart.`
        });
      }
      updatedProducts.push({ productId: item.product, quantity: item.quantity });
    }

    // 9. Totals
    const freeThreshold = settings.freeShippingThreshold || 5000;
    const shippingFee = subtotal >= freeThreshold ? 0 : standardShipping;
    const discount = 0;
    const total = subtotal + shippingFee - discount;

    // 10. Order ID & Memo Serial
    const orderId = generateOrderId();
    const memoSerial = await generateMemoSerial();

    // 11. Auto-create or update Customer Profile
    let customerProfile = await CustomerRepo.findByPhone(normalizedPrimary);
    if (!customerProfile) {
      const custRand = Math.random().toString(36).substring(2, 7).toUpperCase();
      customerProfile = await CustomerRepo.create({
        customerId: `TS-CUST-${custRand}`,
        name: customerName.trim(),
        phone: normalizedPrimary,
        whatsappPhone: finalWhatsappPhone,
        imoPhone: finalImoPhone,
        email: (customerEmail || '').trim(),
        shippingAddress: shippingAddress.trim(),
        division: (division || 'Dhaka').trim(),
        district: district.trim(),
        area: area.trim(),
        street: (street || '').trim(),
        house: (house || '').trim(),
        latitude: latitude ? Number(latitude) : null,
        longitude: longitude ? Number(longitude) : null,
        isPrimarySameAsWhatsapp: sameAsPrimary,
        whatsappConsent: whatsappConsent !== false,
        ordersCount: 1,
        totalSpent: total,
        firstOrderAt: new Date().toISOString(),
        lastOrderAt: new Date().toISOString()
      });
    } else {
      customerProfile = await CustomerRepo.updateById(customerProfile.id, {
        ordersCount: customerProfile.ordersCount + 1,
        totalSpent: customerProfile.totalSpent + total,
        lastOrderAt: new Date().toISOString(),
        name: customerName.trim(),
        ...(finalWhatsappPhone ? { whatsappPhone: finalWhatsappPhone } : {}),
        ...(finalImoPhone ? { imoPhone: finalImoPhone } : {}),
        ...(customerEmail ? { email: customerEmail.trim() } : {}),
        shippingAddress: shippingAddress.trim(),
        ...(division ? { division: division.trim() } : {}),
        district: district.trim(),
        area: area.trim(),
        ...(street ? { street: street.trim() } : {}),
        ...(house ? { house: house.trim() } : {}),
        ...(latitude ? { latitude: Number(latitude) } : {}),
        ...(longitude ? { longitude: Number(longitude) } : {}),
        isPrimarySameAsWhatsapp: sameAsPrimary,
        whatsappConsent: whatsappConsent !== false
      });
    }

    // 12. Address verification status
    const verifiedStatus = (addressVerificationStatus === 'google_verified' || (latitude && longitude))
      ? 'google_verified'
      : 'manual_fallback';

    // 13. Create Order in Supabase
    const order = await OrderRepo.create({
      orderId,
      memoSerial,
      customer: req.user ? req.user.id : null,
      customerProfile: customerProfile.id,
      customerName: customerName.trim(),
      customerEmail: (customerEmail || '').trim(),
      customerPhone: normalizedPrimary,
      whatsappPhone: finalWhatsappPhone,
      imoPhone: finalImoPhone,
      isPrimarySameAsWhatsapp: sameAsPrimary,
      whatsappConsent: whatsappConsent !== false,
      whatsappConsentAt: whatsappConsent !== false ? new Date().toISOString() : null,
      shippingAddress: shippingAddress.trim(),
      division: (division || 'Dhaka').trim(),
      district: district.trim(),
      area: area.trim(),
      street: (street || '').trim(),
      house: (house || '').trim(),
      latitude: latitude ? Number(latitude) : null,
      longitude: longitude ? Number(longitude) : null,
      addressVerificationStatus: verifiedStatus,
      deliveryInstructions: (deliveryInstructions || notes || '').trim(),
      preferredContactMethod: preferredContactMethod || (finalWhatsappPhone ? 'WhatsApp' : 'Phone Call'),
      items: orderItems,
      subtotal,
      shippingFee,
      discount,
      total,
      paymentMethod: 'Cash on Delivery (COD)',
      paymentStatus: 'Unpaid',
      status: 'Pending',
      statusHistory: [
        {
          status: 'Pending',
          note: 'Order successfully placed. Automated fulfillment pipeline queued.',
          changedAt: new Date().toISOString()
        }
      ]
    });

    // 14. Queue background tasks (PDF, WhatsApp, Sheets, Email)
    if (!process.env.VERCEL) {
      orderOutboxQueue.enqueue(order.id);
    }

    // 15. Build WhatsApp preview links
    const waMessage = formatWhatsAppMessage(order, settings);
    const customerWaLink = finalWhatsappPhone ? generateWhatsAppLink(finalWhatsappPhone, waMessage) : null;
    const adminWaLink = settings.adminWhatsapp ? generateWhatsAppLink(settings.adminWhatsapp, waMessage) : null;

    res.status(201).json({
      success: true,
      message: 'Order placed successfully! Memo generated.',
      order: {
        orderId: order.orderId,
        memoSerial: order.memoSerial,
        memoAccessToken: order.memoAccessToken,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        whatsappPhone: order.whatsappPhone,
        total: order.total,
        status: order.status,
        createdAt: order.createdAt
      },
      whatsappMessage: waMessage,
      whatsappLink: customerWaLink,
      adminWhatsappLink: adminWaLink
    });
  } catch (error) {
    console.error('Order placement fatal error:', error);
    for (const item of updatedProducts) {
      await ProductRepo.incrementStock(item.productId, item.quantity).catch(() => {});
    }
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode === 503
        ? error.message
        : 'Failed to complete order. ' + (error.message || 'Please try again.')
    });
  }
});

// PUT /api/orders/customer-contact
router.put('/customer-contact', optionalAuth, async (req, res) => {
  try {
    const {
      orderIdentifier,
      currentPhone,
      token,
      primaryPhone,
      whatsappPhone,
      imoPhone,
      isPrimarySameAsWhatsapp
    } = req.body;

    if (!orderIdentifier) {
      return res.status(400).json({ success: false, message: 'Order ID or Memo Serial is required.' });
    }

    const order = await OrderRepo.findByIdentifier(orderIdentifier);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const isAdminUser = req.user && req.user.role === 'admin';
    const isOwner = req.user && order.customer && req.user.id === order.customer;
    const hasToken = token && order.memoAccessToken && token === order.memoAccessToken;
    const hasPhoneMatch = phoneMatches(order.customerPhone, currentPhone);

    if (!isAdminUser && !isOwner && !hasToken && !hasPhoneMatch) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized. You must provide your current registered phone number or memo token to modify contact details.'
      });
    }

    let updatedPrimary = order.customerPhone;
    if (primaryPhone) {
      const norm = normalizeBDPhone(primaryPhone);
      if (!isValidBDPhone(norm)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid new primary mobile number. Must be an 11-digit Bangladeshi number.'
        });
      }
      updatedPrimary = norm;
    }

    let updatedWhatsapp = order.whatsappPhone;
    const sameAsPrimary = isPrimarySameAsWhatsapp !== undefined
      ? Boolean(isPrimarySameAsWhatsapp)
      : order.isPrimarySameAsWhatsapp;
    if (sameAsPrimary) {
      updatedWhatsapp = updatedPrimary;
    } else if (whatsappPhone !== undefined) {
      if (whatsappPhone.trim()) {
        const normWa = normalizeBDPhone(whatsappPhone);
        if (!isValidBDPhone(normWa)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid new WhatsApp number. Must be an 11-digit Bangladeshi number.'
          });
        }
        updatedWhatsapp = normWa;
      } else {
        updatedWhatsapp = '';
      }
    }

    let updatedImo = order.imoPhone;
    if (imoPhone !== undefined) {
      if (imoPhone.trim()) {
        if (!isValidImoPhone(imoPhone)) {
          return res.status(400).json({ success: false, message: 'Invalid new IMO number format.' });
        }
        updatedImo = imoPhone.trim();
      } else {
        updatedImo = '';
      }
    }

    const previousPhone = order.customerPhone;
    const previousWhatsapp = order.whatsappPhone;
    const previousImo = order.imoPhone;

    const updatedOrder = await OrderRepo.updateById(order.id, {
      customerPhone: updatedPrimary,
      whatsappPhone: updatedWhatsapp,
      imoPhone: updatedImo,
      isPrimarySameAsWhatsapp: sameAsPrimary
    });

    if (order.customerProfile) {
      await CustomerRepo.updateById(order.customerProfile, {
        phone: updatedPrimary,
        whatsappPhone: updatedWhatsapp,
        imoPhone: updatedImo,
        isPrimarySameAsWhatsapp: sameAsPrimary
      });
      await CustomerRepo.addContactHistory(order.customerProfile, {
        changedAt: new Date().toISOString(),
        changedBy: isAdminUser ? 'admin' : isOwner ? 'customer_account' : 'guest_verified',
        previousPhone,
        newPhone: updatedPrimary,
        previousWhatsapp,
        newWhatsapp: updatedWhatsapp,
        previousImo,
        newImo: updatedImo
      });
    }

    syncOrderToGoogleSheets(updatedOrder).catch(err => console.error('Sheet update failed:', err));

    res.json({
      success: true,
      message: 'Contact details updated successfully.',
      order: {
        orderId: updatedOrder.orderId,
        memoSerial: updatedOrder.memoSerial,
        customerPhone: updatedOrder.customerPhone,
        whatsappPhone: updatedOrder.whatsappPhone,
        imoPhone: updatedOrder.imoPhone,
        isPrimarySameAsWhatsapp: updatedOrder.isPrimarySameAsWhatsapp
      }
    });
  } catch (error) {
    console.error('Customer contact update error:', error);
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to update contact details.' });
  }
});

// GET /api/orders/:id/pdf
router.get('/:id/pdf', optionalAuth, async (req, res) => {
  try {
    const id = req.params.id;
    const { token: memoToken, phone: verifyPhone } = req.query;
    const order = await OrderRepo.findByIdentifier(id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const isAdminUser = req.user && req.user.role === 'admin';
    const isOwner = req.user && order.customer && req.user.id === order.customer;
    const hasValidToken = Boolean(memoToken && order.memoAccessToken && memoToken === order.memoAccessToken);
    const hasMatchingPhone = phoneMatches(order.customerPhone, verifyPhone) || phoneMatches(order.whatsappPhone, verifyPhone);

    if (!isAdminUser && !isOwner && !hasValidToken && !hasMatchingPhone) {
      return res.status(403).json({
        success: false,
        requiresVerification: true,
        message: 'Mobile number verification required to download official memo PDF.'
      });
    }

    const settings = await SettingsRepo.get();
    let pdfFilePath = order.memoPdfPath;

    if (!pdfFilePath || !fs.existsSync(pdfFilePath)) {
      const generated = await generateOrderMemoPdf(order, settings);
      pdfFilePath = generated.filePath;
      await OrderRepo.updateById(order.id, {
        memoPdfPath: pdfFilePath,
        memoPdfUrl: `/memos/${generated.fileName}`,
        memoPdfGeneratedAt: new Date().toISOString()
      });
    }

    const downloadFileName = `TechStation-Memo-${order.memoSerial || order.orderId}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${downloadFileName}"`);
    return res.sendFile(pdfFilePath);
  } catch (err) {
    console.error('PDF download error:', err);
    res.status(err.statusCode || 500).json({ success: false, message: 'Failed to serve memo PDF.' });
  }
});

// POST /api/orders/:id/resync - Admin manual pipeline trigger
router.post('/:id/resync', verifyToken, isAdmin, async (req, res) => {
  try {
    const order = await OrderRepo.findByIdentifier(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    await orderOutboxQueue.processImmediately(order.id);
    const refreshed = await OrderRepo.findById(order.id);

    res.json({
      success: true,
      message: 'Order pipeline re-processed successfully.',
      order: refreshed
    });
  } catch (error) {
    console.error('Order resync error:', error);
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to reprocess order pipeline.' });
  }
});

// GET /api/orders/settings - Public store settings & shipping rates
router.get('/settings', async (req, res) => {
  try {
    const settings = await SettingsRepo.get();
    res.json({
      success: true,
      settings: {
        storeName: settings.storeName,
        tagline: settings.tagline,
        supportPhone: settings.supportPhone,
        supportEmail: settings.supportEmail,
        storeAddress: settings.storeAddress,
        adminWhatsapp: settings.adminWhatsapp,
        insideDhakaShippingFee: settings.insideDhakaShippingFee,
        outsideDhakaShippingFee: settings.outsideDhakaShippingFee,
        freeShippingThreshold: settings.freeShippingThreshold
      }
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to load store settings.' });
  }
});

// POST /api/orders/lookup-customer
router.post('/lookup-customer', trackingLimiter, async (req, res) => {
  try {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ success: false, message: 'Phone is required.' });
    const cleanDigits = normalizeBDPhone(phone);
    if (!cleanDigits) return res.json({ success: true, found: false });

    const customer = await CustomerRepo.findByPhone(cleanDigits);
    if (!customer) {
      return res.json({ success: true, found: false });
    }
    // Omit email and GPS coordinates from unauthenticated lookup response
    res.json({
      success: true,
      found: true,
      customer: {
        name: customer.name,
        phone: customer.phone,
        whatsappPhone: customer.whatsappPhone,
        imoPhone: customer.imoPhone,
        shippingAddress: customer.shippingAddress,
        division: customer.division,
        district: customer.district,
        area: customer.area,
        street: customer.street,
        house: customer.house,
        isPrimarySameAsWhatsapp: customer.isPrimarySameAsWhatsapp
      }
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({ success: false, message: err.message });
  }
});

// GET /api/orders/my-orders - Logged-in customer orders
router.get('/my-orders', verifyToken, async (req, res) => {
  try {
    const orders = await OrderRepo.list({ userId: req.user.id });
    res.json({ success: true, count: orders.length, orders });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to retrieve your order history.' });
  }
});

// GET /api/orders/:id/confirmation
router.get('/:id/confirmation', async (req, res) => {
  try {
    const order = await OrderRepo.findByIdentifier(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    res.json({
      success: true,
      order: {
        orderId: order.orderId,
        memoSerial: order.memoSerial,
        memoAccessToken: order.memoAccessToken,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        total: order.total,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        status: order.status,
        createdAt: order.createdAt,
        memoPdfUrl: order.memoPdfUrl,
        whatsappStatus: order.whatsappNotification?.status || 'prepared'
      }
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to retrieve order confirmation.' });
  }
});

// GET /api/orders/:id/memo
router.get('/:id/memo', optionalAuth, async (req, res) => {
  try {
    const { token: memoToken, phone: verifyPhone } = req.query;
    const order = await OrderRepo.findByIdentifier(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order memo not found.' });
    }

    const isAdminUser = req.user && req.user.role === 'admin';
    const isOwner = req.user && order.customer && req.user.id === order.customer;
    const hasValidToken = Boolean(memoToken && order.memoAccessToken && memoToken === order.memoAccessToken);
    const hasMatchingPhone = phoneMatches(order.customerPhone, verifyPhone) || phoneMatches(order.whatsappPhone, verifyPhone);

    if (!isAdminUser && !isOwner && !hasValidToken && !hasMatchingPhone) {
      return res.status(200).json({
        success: true,
        requiresVerification: true,
        orderId: order.orderId,
        memoSerial: order.memoSerial,
        message: 'Please enter your registered mobile number to view this official memo.'
      });
    }

    const settings = await SettingsRepo.get();
    const waMessage = formatWhatsAppMessage(order, settings);
    const waLink = generateWhatsAppLink(order.whatsappPhone || order.customerPhone, waMessage);

    res.json({
      success: true,
      requiresVerification: false,
      order,
      whatsappMessage: waMessage,
      whatsappLink: waLink,
      memoPdfDownloadUrl: `/api/orders/${order.orderId}/pdf${order.memoAccessToken ? `?token=${order.memoAccessToken}` : ''}`,
      settings: {
        storeName: settings.storeName,
        tagline: settings.tagline,
        supportPhone: settings.supportPhone,
        supportEmail: settings.supportEmail,
        storeAddress: settings.storeAddress,
        adminWhatsapp: settings.adminWhatsapp
      }
    });
  } catch (error) {
    console.error('Memo retrieval error:', error);
    res.status(error.statusCode || 500).json({ success: false, message: 'Error retrieving invoice memo.' });
  }
});

export default router;
