import express from 'express';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import Customer from '../models/Customer.js';
import Settings from '../models/Settings.js';
import User from '../models/User.js';
import { verifyToken, isAdmin } from '../middleware/auth.js';
import { generateMemoSerial, generateOrderId } from '../utils/memoGenerator.js';
import { syncOrderToGoogleSheets } from '../integrations/googleSheetsService.js';
import { formatWhatsAppMessage, generateWhatsAppLink } from '../integrations/whatsappService.js';
import { normalizeBDPhone, isValidBDPhone, isValidImoPhone, formatBDPhoneInternational } from '../utils/phoneValidator.js';
import { generateOrderMemoPdf } from '../utils/pdfGenerator.js';
import { orderOutboxQueue } from '../utils/orderOutboxQueue.js';

const router = express.Router();

// Helper to safely build order lookup conditions without invalid _id values
function buildOrderLookup(id) {
  const cleanId = String(id || '').trim();
  const or = [
    { orderId: cleanId },
    { memoSerial: cleanId }
  ];
  if (mongoose.Types.ObjectId.isValid(cleanId) && cleanId.length === 24) {
    or.push({ _id: cleanId });
  }
  return { $or: or };
}

// Optional auth helper: retrieves user if token present, but doesn't block guests
const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const secret = process.env.JWT_SECRET || 'techstation_dev_jwt_secret_change_in_production';
      const decoded = jwt.verify(token, secret);
      const user = await User.findById(decoded.userId);
      if (user) {
        req.user = {
          id: user._id.toString(),
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role
        };
      }
    } catch (e) {
      // Token expired or invalid, continue as guest
    }
  }
  next();
};

// POST /api/orders - Create Order (Guest & Registered), Atomic Stock Reduction, PDF & Outbox Sync
router.post('/', optionalAuth, async (req, res) => {
  const updatedProducts = []; // For stock rollback if needed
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

    if (!customerName || !customerName.trim()) {
      return res.status(400).json({ success: false, message: 'Customer full name is required.' });
    }

    // 2. Validate Primary Phone Number (Strict 11-digit BD standard)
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

    // 3. Handle WhatsApp Number & Consent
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

    // 4. Handle optional IMO number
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

    // 6. Fetch store settings for shipping fee calculation
    const settings = await Settings.findOne() || {};
    const isDhaka = district.trim().toLowerCase().includes('dhaka');
    const standardShipping = isDhaka
      ? (settings.insideDhakaShippingFee !== undefined ? settings.insideDhakaShippingFee : 60)
      : (settings.outsideDhakaShippingFee !== undefined ? settings.outsideDhakaShippingFee : 120);

    const orderItems = [];
    let subtotal = 0;

    // 7. Pre-validate products & calculate prices strictly from database
    for (const item of items) {
      const productId = item.productId || item.product || item._id;
      const product = await Product.findById(productId);

      if (!product || !product.active) {
        return res.status(400).json({
          success: false,
          message: `Product "${item.name || 'item'}" is currently unavailable.`
        });
      }

      const requestedQty = parseInt(item.quantity, 10);
      if (isNaN(requestedQty) || requestedQty <= 0) {
        return res.status(400).json({ success: false, message: `Invalid quantity for "${product.name}".` });
      }

      if (product.stock === 0) {
        return res.status(400).json({
          success: false,
          message: `"${product.name}" is out of stock.`
        });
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
        product: product._id,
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
      const updateResult = await Product.updateOne(
        { _id: item.product, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } }
      );

      if (updateResult.modifiedCount === 0) {
        // Rollback already modified stock
        for (const rolledBackItem of updatedProducts) {
          await Product.updateOne(
            { _id: rolledBackItem.productId },
            { $inc: { stock: rolledBackItem.quantity } }
          );
        }

        return res.status(400).json({
          success: false,
          message: `Stock for "${item.name}" changed during checkout. Please review your cart.`
        });
      }

      updatedProducts.push({ productId: item.product, quantity: item.quantity });
    }

    // 9. Calculate final financial figures
    const freeThreshold = settings.freeShippingThreshold || 5000;
    const shippingFee = subtotal >= freeThreshold ? 0 : standardShipping;
    const discount = 0;
    const total = subtotal + shippingFee - discount;

    // 10. Generate unique Order ID & Memo Serial
    const orderId = generateOrderId();
    const memoSerial = await generateMemoSerial();

    // 11. Auto-Create or Update Customer Profile
    let customerProfile = await Customer.findOne({ phone: normalizedPrimary });
    if (!customerProfile) {
      const custRand = Math.random().toString(36).substring(2, 7).toUpperCase();
      customerProfile = await Customer.create({
        customerId: `TS-CUST-${custRand}`,
        name: customerName.trim(),
        phone: normalizedPrimary,
        whatsappPhone: finalWhatsappPhone,
        imoPhone: finalImoPhone,
        email: (customerEmail || '').trim(),
        shippingAddress: shippingAddress.trim(),
        division: (division || '').trim(),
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
        firstOrderAt: new Date(),
        lastOrderAt: new Date()
      });
    } else {
      customerProfile.ordersCount += 1;
      customerProfile.totalSpent += total;
      customerProfile.lastOrderAt = new Date();
      if (customerName) customerProfile.name = customerName.trim();
      if (finalWhatsappPhone) customerProfile.whatsappPhone = finalWhatsappPhone;
      if (finalImoPhone) customerProfile.imoPhone = finalImoPhone;
      if (customerEmail) customerProfile.email = customerEmail.trim();
      if (shippingAddress) customerProfile.shippingAddress = shippingAddress.trim();
      if (division) customerProfile.division = division.trim();
      if (district) customerProfile.district = district.trim();
      if (area) customerProfile.area = area.trim();
      if (street) customerProfile.street = street.trim();
      if (house) customerProfile.house = house.trim();
      if (latitude) customerProfile.latitude = Number(latitude);
      if (longitude) customerProfile.longitude = Number(longitude);
      customerProfile.isPrimarySameAsWhatsapp = sameAsPrimary;
      if (whatsappConsent !== undefined) customerProfile.whatsappConsent = Boolean(whatsappConsent);
      await customerProfile.save();
    }

    // 12. Determine address verification status
    const verifiedStatus = (addressVerificationStatus === 'google_verified' || (latitude && longitude))
      ? 'google_verified'
      : 'manual_fallback';

    // 13. Create Order document
    const order = await Order.create({
      orderId,
      memoSerial,
      customer: req.user ? req.user.id : null,
      customerProfile: customerProfile._id,
      customerName: customerName.trim(),
      customerEmail: (customerEmail || '').trim(),
      customerPhone: normalizedPrimary,
      whatsappPhone: finalWhatsappPhone,
      imoPhone: finalImoPhone,
      isPrimarySameAsWhatsapp: sameAsPrimary,
      whatsappConsent: whatsappConsent !== false,
      whatsappConsentAt: (whatsappConsent !== false) ? new Date() : null,
      shippingAddress: shippingAddress.trim(),
      division: (division || '').trim(),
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
          changedAt: new Date()
        }
      ]
    });

    // Link order to customer profile
    await Customer.findByIdAndUpdate(customerProfile._id, {
      $push: { orders: order._id }
    });

    // 14. Non-Blocking Async Queue Execution:
    // Generates PDF memo, delivers to WhatsApp via Cloud API, and syncs 28 columns to Google Sheets
    orderOutboxQueue.enqueue(order._id);

    // 15. Formulate preview links for instantaneous customer feedback
    const waMessage = formatWhatsAppMessage(order, settings);
    const customerWaLink = finalWhatsappPhone ? generateWhatsAppLink(finalWhatsappPhone, waMessage) : null;
    const adminWaLink = settings.adminWhatsapp ? generateWhatsAppLink(settings.adminWhatsapp, waMessage) : null;

    // Sub-second non-blocking response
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

    // Rollback stock reductions
    for (const item of updatedProducts) {
      try {
        await Product.updateOne(
          { _id: item.productId },
          { $inc: { stock: item.quantity } }
        );
      } catch (rbErr) {
        console.error('Stock rollback failed:', rbErr);
      }
    }

    res.status(500).json({
      success: false,
      message: 'Failed to complete order. ' + (error.message || 'Please try again.')
    });
  }
});

// PUT /api/orders/customer-contact - Customer Contact Editing (Primary Phone, WhatsApp, IMO)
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

    const order = await Order.findOne(buildOrderLookup(orderIdentifier));
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    // Security check: Admin, Order owner, matching memoAccessToken, or verified registered phone
    const isAdminUser = req.user && req.user.role === 'admin';
    const isOwner = req.user && order.customer && req.user.id.toString() === order.customer.toString();
    const hasToken = token && order.memoAccessToken && token === order.memoAccessToken;
    const cleanCurPhone = (currentPhone || '').replace(/[^0-9]/g, '');
    const cleanCustPhone = (order.customerPhone || '').replace(/[^0-9]/g, '');
    const hasPhoneMatch = cleanCurPhone.length >= 10 && cleanCustPhone.endsWith(cleanCurPhone.slice(-10));

    if (!isAdminUser && !isOwner && !hasToken && !hasPhoneMatch) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized. You must provide your current registered phone number or memo token to modify contact details.'
      });
    }

    // Validate new Primary Phone if specified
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

    // Validate new WhatsApp Phone if specified
    let updatedWhatsapp = order.whatsappPhone;
    const sameAsPrimary = isPrimarySameAsWhatsapp !== undefined ? Boolean(isPrimarySameAsWhatsapp) : order.isPrimarySameAsWhatsapp;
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

    // Validate new IMO Phone if specified
    let updatedImo = order.imoPhone;
    if (imoPhone !== undefined) {
      if (imoPhone.trim()) {
        if (!isValidImoPhone(imoPhone)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid new IMO number format.'
          });
        }
        updatedImo = imoPhone.trim();
      } else {
        updatedImo = '';
      }
    }

    const previousPhone = order.customerPhone;
    const previousWhatsapp = order.whatsappPhone;
    const previousImo = order.imoPhone;

    // Apply updates to Order
    order.customerPhone = updatedPrimary;
    order.whatsappPhone = updatedWhatsapp;
    order.imoPhone = updatedImo;
    order.isPrimarySameAsWhatsapp = sameAsPrimary;
    await order.save();

    // Audit changes and update Customer Profile
    if (order.customerProfile) {
      await Customer.findByIdAndUpdate(order.customerProfile, {
        phone: updatedPrimary,
        whatsappPhone: updatedWhatsapp,
        imoPhone: updatedImo,
        isPrimarySameAsWhatsapp: sameAsPrimary,
        $push: {
          contactHistory: {
            changedAt: new Date(),
            changedBy: isAdminUser ? 'admin' : (isOwner ? 'customer_account' : 'guest_verified'),
            previousPhone,
            newPhone: updatedPrimary,
            previousWhatsapp,
            newWhatsapp: updatedWhatsapp,
            previousImo,
            newImo: updatedImo
          }
        }
      });
    }

    // Re-sync updated row to Google Sheets
    syncOrderToGoogleSheets(order).catch(err => console.error('Sheet update failed:', err));

    res.json({
      success: true,
      message: 'Contact details updated successfully.',
      order: {
        orderId: order.orderId,
        memoSerial: order.memoSerial,
        customerPhone: order.customerPhone,
        whatsappPhone: order.whatsappPhone,
        imoPhone: order.imoPhone,
        isPrimarySameAsWhatsapp: order.isPrimarySameAsWhatsapp
      }
    });

  } catch (error) {
    console.error('Customer contact update error:', error);
    res.status(500).json({ success: false, message: 'Failed to update contact details.' });
  }
});

// GET /api/orders/:id/pdf - Direct PDF download for customer or admin
router.get('/:id/pdf', optionalAuth, async (req, res) => {
  try {
    const id = req.params.id;
    const { token: memoToken, phone: verifyPhone } = req.query;
    const order = await Order.findOne(buildOrderLookup(id));

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    // Authorization check
    const isAdminUser = req.user && req.user.role === 'admin';
    const isOwner = req.user && order.customer && req.user.id.toString() === order.customer.toString();
    const hasValidToken = Boolean(memoToken && order.memoAccessToken && memoToken === order.memoAccessToken);
    const cleanVerify = (verifyPhone || '').replace(/[^0-9]/g, '');
    const cleanCustomer = (order.customerPhone || '').replace(/[^0-9]/g, '');
    const cleanWhatsapp = (order.whatsappPhone || '').replace(/[^0-9]/g, '');
    const hasMatchingPhone = Boolean(cleanVerify.length >= 10 && (cleanCustomer.endsWith(cleanVerify.slice(-10)) || cleanWhatsapp.endsWith(cleanVerify.slice(-10))));

    if (!isAdminUser && !isOwner && !hasValidToken && !hasMatchingPhone) {
      return res.status(403).json({
        success: false,
        requiresVerification: true,
        message: 'Mobile number verification required to download official memo PDF.'
      });
    }

    const settings = await Settings.findOne() || {};
    let pdfFilePath = order.memoPdfPath;

    // Generate PDF if not yet cached or if file is missing
    if (!pdfFilePath || !fs.existsSync(pdfFilePath)) {
      const generated = await generateOrderMemoPdf(order, settings);
      pdfFilePath = generated.filePath;
      order.memoPdfPath = pdfFilePath;
      order.memoPdfUrl = `/memos/${generated.fileName}`;
      order.memoPdfGeneratedAt = new Date();
      await order.save();
    }

    const downloadFileName = `TechStation-Memo-${order.memoSerial || order.orderId}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${downloadFileName}"`);
    return res.sendFile(pdfFilePath);
  } catch (err) {
    console.error('PDF download error:', err);
    res.status(500).json({ success: false, message: 'Failed to serve memo PDF.' });
  }
});

// POST /api/orders/:id/resync - Admin manual pipeline trigger (retry PDF, WhatsApp, or Google Sheet)
router.post('/:id/resync', verifyToken, isAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    const order = await Order.findOne(buildOrderLookup(id));
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    await orderOutboxQueue.processImmediately(order._id);
    const refreshed = await Order.findById(order._id);

    res.json({
      success: true,
      message: 'Order pipeline re-processed successfully.',
      order: refreshed
    });
  } catch (error) {
    console.error('Order resync error:', error);
    res.status(500).json({ success: false, message: 'Failed to reprocess order pipeline.' });
  }
});

// GET /api/orders/settings - Public store settings & shipping rates for checkout
router.get('/settings', async (req, res) => {
  try {
    const settings = await Settings.findOne() || {};
    res.json({
      success: true,
      settings: {
        storeName: settings.storeName || 'Tech Station',
        tagline: settings.tagline || 'Powering Your Digital World.',
        supportPhone: settings.supportPhone || '+880 1700-123456',
        supportEmail: settings.supportEmail || 'support@techstation.com',
        storeAddress: settings.storeAddress || 'House 14, Road 11, Banani, Dhaka-1213, Bangladesh',
        adminWhatsapp: settings.adminWhatsapp || '+8801700123456',
        insideDhakaShippingFee: settings.insideDhakaShippingFee !== undefined ? settings.insideDhakaShippingFee : 60,
        outsideDhakaShippingFee: settings.outsideDhakaShippingFee !== undefined ? settings.outsideDhakaShippingFee : 120,
        freeShippingThreshold: settings.freeShippingThreshold !== undefined ? settings.freeShippingThreshold : 5000
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load store settings.' });
  }
});

// POST /api/orders/lookup-customer - Recognize returning customer for fast checkout prefill
router.post('/lookup-customer', async (req, res) => {
  try {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ success: false, message: 'Phone is required.' });
    const cleanDigits = normalizeBDPhone(phone);
    if (!cleanDigits) return res.json({ success: true, found: false });

    const customer = await Customer.findOne({ phone: cleanDigits }).select(
      'name phone whatsappPhone imoPhone shippingAddress division district area street house latitude longitude isPrimarySameAsWhatsapp email'
    );
    if (!customer) {
      return res.json({ success: true, found: false });
    }
    res.json({ success: true, found: true, customer });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/orders/my-orders - Logged-in customer orders
router.get('/my-orders', verifyToken, async (req, res) => {
  try {
    const orders = await Order.find({ customer: req.user.id }).sort({ createdAt: -1 });
    res.json({ success: true, count: orders.length, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to retrieve your order history.' });
  }
});

// GET /api/orders/:id/confirmation - Order confirmation summary for Page 1
router.get('/:id/confirmation', async (req, res) => {
  try {
    const id = req.params.id;
    const order = await Order.findOne(buildOrderLookup(id))
      .select('orderId memoSerial memoAccessToken customerName customerPhone total paymentMethod paymentStatus status createdAt shippingFee memoPdfUrl whatsappNotification googleSheetSync');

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
    res.status(500).json({ success: false, message: 'Failed to retrieve order confirmation.' });
  }
});

// GET /api/orders/:id/memo - Retrieve full memo details for print / PDF with security verification
router.get('/:id/memo', optionalAuth, async (req, res) => {
  try {
    const id = req.params.id;
    const { token: memoToken, phone: verifyPhone } = req.query;

    const order = await Order.findOne(buildOrderLookup(id));

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order memo not found.' });
    }

    // Verify access rights:
    // 1. Logged in admin
    const isAdminUser = req.user && req.user.role === 'admin';
    // 2. Logged in customer who placed the order
    const isOwner = req.user && order.customer && req.user.id.toString() === order.customer.toString();
    // 3. Guest with valid memoAccessToken
    const hasValidToken = Boolean(memoToken && order.memoAccessToken && memoToken === order.memoAccessToken);
    // 4. Guest with phone number verification (matches last 10 digits)
    const cleanVerify = (verifyPhone || '').replace(/[^0-9]/g, '');
    const cleanCustomer = (order.customerPhone || '').replace(/[^0-9]/g, '');
    const cleanWhatsapp = (order.whatsappPhone || '').replace(/[^0-9]/g, '');
    const hasMatchingPhone = Boolean(cleanVerify.length >= 10 && (cleanCustomer.endsWith(cleanVerify.slice(-10)) || cleanWhatsapp.endsWith(cleanVerify.slice(-10))));

    const isAuthorized = isAdminUser || isOwner || hasValidToken || hasMatchingPhone;

    if (!isAuthorized) {
      return res.status(200).json({
        success: true,
        requiresVerification: true,
        orderId: order.orderId,
        memoSerial: order.memoSerial,
        message: 'Please enter your registered mobile number to view this official memo.'
      });
    }

    const settings = await Settings.findOne() || {};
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
        storeName: settings.storeName || 'Tech Station',
        tagline: settings.tagline || 'Powering Your Digital World.',
        supportPhone: settings.supportPhone || '+880 1700-123456',
        supportEmail: settings.supportEmail || 'support@techstation.com',
        storeAddress: settings.storeAddress || 'House 14, Road 11, Banani, Dhaka-1213, Bangladesh',
        adminWhatsapp: settings.adminWhatsapp || '+8801700123456'
      }
    });
  } catch (error) {
    console.error('Memo retrieval error:', error);
    res.status(500).json({ success: false, message: 'Error retrieving invoice memo.' });
  }
});

export default router;
