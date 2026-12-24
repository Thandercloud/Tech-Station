import { google } from 'googleapis';
import Settings from '../models/Settings.js';
import Order from '../models/Order.js';

export const TARGET_SPREADSHEET_ID = process.env.GOOGLE_SHEETS_SPREADSHEET_ID || process.env.GOOGLE_SPREADSHEET_ID || '';
export const TARGET_SHEET_GID = process.env.GOOGLE_SHEETS_GID || '0';
export const TARGET_SPREADSHEET_URL = TARGET_SPREADSHEET_ID
  ? `https://docs.google.com/spreadsheets/d/${TARGET_SPREADSHEET_ID}/edit#gid=${TARGET_SHEET_GID}`
  : '';

export const SHEET_28_HEADERS = [
  'Order Date',
  'Order ID',
  'Memo Serial',
  'Customer Name',
  'Primary Phone',
  'WhatsApp Number',
  'IMO Number',
  'Customer Address',
  'District',
  'Area',
  'Latitude',
  'Longitude',
  'Product Names',
  'Product Details',
  'Product Quantities',
  'Unit Prices',
  'Subtotal',
  'Discount',
  'Delivery Charge',
  'Grand Total',
  'Payment Method',
  'Payment Status',
  'Order Status',
  'WhatsApp Consent',
  'Memo PDF Reference',
  'WhatsApp Message ID',
  'WhatsApp Delivery Status',
  'Address Verification Status'
];

/**
 * Format order into the exact 28-column array schema
 */
export function formatOrderToRowValues(order) {
  const items = order.items || [];
  const productNames = items.map(i => i.name).join(', ');
  const productDetails = items.map(i => `${i.name} [SKU: ${i.sku || 'N/A'}] (x${i.quantity})`).join(' | ');
  const totalQuantities = items.reduce((sum, i) => sum + (i.quantity || 1), 0);
  const unitPrices = items.map(i => `Tk ${i.price}`).join(', ');

  const fullStreet = [
    order.house ? `House: ${order.house}` : '',
    order.street ? `Road: ${order.street}` : '',
    order.shippingAddress
  ].filter(Boolean).join(', ');

  const dateStr = new Date(order.createdAt || Date.now()).toLocaleString('en-US', {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'medium',
    timeStyle: 'short'
  });

  const pdfRef = order.memoPdfUrl || (order.memoSerial ? `Memo-${order.memoSerial}.pdf` : '');

  return [
    dateStr,                                                 // 1. Order Date
    order.orderId || '',                                     // 2. Order ID
    order.memoSerial || '',                                  // 3. Memo Serial
    order.customerName || '',                                // 4. Customer Name
    `'${order.customerPhone || ''}`,                         // 5. Primary Phone (prefixed with ' to protect BD leading zero)
    order.whatsappPhone ? `'${order.whatsappPhone}` : (order.isPrimarySameAsWhatsapp ? `'${order.customerPhone}` : ''), // 6. WhatsApp Number
    order.imoPhone ? `'${order.imoPhone}` : '',              // 7. IMO Number
    fullStreet || order.shippingAddress || '',               // 8. Customer Address
    order.district || '',                                    // 9. District
    order.area || '',                                        // 10. Area
    order.latitude !== null && order.latitude !== undefined ? String(order.latitude) : '', // 11. Latitude
    order.longitude !== null && order.longitude !== undefined ? String(order.longitude) : '', // 12. Longitude
    productNames,                                            // 13. Product Names
    productDetails,                                          // 14. Product Details
    totalQuantities,                                         // 15. Product Quantities
    unitPrices,                                              // 16. Unit Prices
    order.subtotal || 0,                                     // 17. Subtotal
    order.discount || 0,                                     // 18. Discount
    order.shippingFee || 0,                                  // 19. Delivery Charge
    order.total || 0,                                        // 20. Grand Total
    order.paymentMethod || 'Cash on Delivery (COD)',         // 21. Payment Method
    order.paymentStatus || 'Unpaid',                         // 22. Payment Status
    order.status || 'Pending',                               // 23. Order Status
    order.whatsappConsent ? 'Yes' : 'No',                    // 24. WhatsApp Consent
    pdfRef,                                                  // 25. Memo PDF Reference
    order.whatsappNotification?.messageId || '',             // 26. WhatsApp Message ID
    order.whatsappNotification?.status || 'pending',         // 27. WhatsApp Delivery Status
    order.addressVerificationStatus || 'manual_fallback'     // 28. Address Verification Status
  ];
}

/**
 * Creates authenticated Google Sheets API client if service account is configured
 */
function getGoogleSheetsClient() {
  const email = process.env.GOOGLE_SHEETS_CLIENT_EMAIL || process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  let privateKey = process.env.GOOGLE_SHEETS_PRIVATE_KEY || process.env.GOOGLE_PRIVATE_KEY;

  if (!email || !privateKey) {
    return null;
  }

  // Handle newline escapes in private key
  if (privateKey.includes('\\n')) {
    privateKey = privateKey.replace(/\\n/g, '\n');
  }

  const auth = new google.auth.JWT({
    email,
    key: privateKey,
    scopes: ['https://www.googleapis.com/auth/spreadsheets']
  });

  return google.sheets({ version: 'v4', auth });
}

/**
 * Synchronize order to Google Sheets
 * Checks for Service Account API first, falls back to Webhook if provided,
 * and handles failures gracefully without dropping the order.
 */
export async function syncOrderToGoogleSheets(order) {
  try {
    const settings = await Settings.findOne() || {};
    const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID || process.env.GOOGLE_SPREADSHEET_ID || TARGET_SPREADSHEET_ID;
    const webhookUrl = settings.googleSheetWebhookUrl || process.env.GOOGLE_SHEET_WEBHOOK_URL;
    const sheetsClient = getGoogleSheetsClient();

    const rowValues = formatOrderToRowValues(order);

    // Option A: Direct Google Sheets API via Service Account
    if (sheetsClient && spreadsheetId) {
      console.log(`[GoogleSheets API] Synchronizing order #${order.orderId} via Google Service Account...`);

      // 1. Check if headers exist, prepend if sheet is blank
      try {
        const headerCheck = await sheetsClient.spreadsheets.values.get({
          spreadsheetId,
          range: 'Sheet1!A1:AB1'
        });

        if (!headerCheck.data.values || headerCheck.data.values.length === 0) {
          await sheetsClient.spreadsheets.values.update({
            spreadsheetId,
            range: 'Sheet1!A1:AB1',
            valueInputOption: 'USER_ENTERED',
            requestBody: { values: [SHEET_28_HEADERS] }
          });
        }
      } catch (hErr) {
        // Continue if range read throws
      }

      // 2. Check if order ID already exists to prevent duplicate rows
      let existingRow = -1;
      try {
        const idCheck = await sheetsClient.spreadsheets.values.get({
          spreadsheetId,
          range: 'Sheet1!B2:B' // Column B is Order ID
        });

        if (idCheck.data.values && idCheck.data.values.length > 0) {
          const index = idCheck.data.values.findIndex(r => r[0] === order.orderId);
          if (index !== -1) {
            existingRow = index + 2; // +2 for 1-based index and header offset
          }
        }
      } catch (eErr) {
        // Ignore check failure
      }

      if (existingRow > -1) {
        // Update existing row
        await sheetsClient.spreadsheets.values.update({
          spreadsheetId,
          range: `Sheet1!A${existingRow}:AB${existingRow}`,
          valueInputOption: 'USER_ENTERED',
          requestBody: { values: [rowValues] }
        });
        console.log(`[GoogleSheets API] Order #${order.orderId} row ${existingRow} updated successfully.`);
      } else {
        // Append new row
        await sheetsClient.spreadsheets.values.append({
          spreadsheetId,
          range: 'Sheet1!A1',
          valueInputOption: 'USER_ENTERED',
          insertDataOption: 'INSERT_ROWS',
          requestBody: { values: [rowValues] }
        });
        console.log(`[GoogleSheets API] Order #${order.orderId} appended successfully.`);
      }

      await Order.findByIdAndUpdate(order._id, {
        'googleSheetSync.status': 'synced',
        'googleSheetSync.syncedAt': new Date(),
        'googleSheetSync.error': '',
        $inc: { 'googleSheetSync.attempts': 1 }
      });

      return { success: true, method: 'google_sheets_api' };
    }

    // Option B: Webhook / Google Apps Script Fallback
    if (webhookUrl && webhookUrl.startsWith('http')) {
      console.log(`[GoogleSheets Webhook] Synchronizing order #${order.orderId} via Webhook...`);
      const payload = {
        orderId: order.orderId,
        memoSerial: order.memoSerial,
        orderDate: rowValues[0],
        customerName: order.customerName,
        mobileNumber: order.customerPhone,
        whatsappNumber: order.whatsappPhone,
        imoNumber: order.imoPhone,
        deliveryAddress: rowValues[7],
        district: order.district,
        area: order.area,
        latitude: order.latitude,
        longitude: order.longitude,
        products: rowValues[12],
        productDetails: rowValues[13],
        quantities: rowValues[14],
        unitPrices: rowValues[15],
        subtotal: order.subtotal,
        discount: order.discount,
        deliveryCharge: order.shippingFee,
        totalAmount: order.total,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.status,
        whatsappConsent: order.whatsappConsent ? 'Yes' : 'No',
        memoPdfReference: rowValues[24],
        whatsappMessageId: order.whatsappNotification?.messageId || '',
        whatsappDeliveryStatus: order.whatsappNotification?.status || 'pending',
        addressVerificationStatus: order.addressVerificationStatus || 'manual_fallback',
        rowArray: rowValues
      };

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      clearTimeout(timeout);

      if (res.ok) {
        await Order.findByIdAndUpdate(order._id, {
          'googleSheetSync.status': 'synced',
          'googleSheetSync.syncedAt': new Date(),
          'googleSheetSync.error': '',
          $inc: { 'googleSheetSync.attempts': 1 }
        });
        console.log(`[GoogleSheets Webhook] Order #${order.orderId} synced successfully.`);
        return { success: true, method: 'webhook' };
      } else {
        const errText = await res.text();
        await Order.findByIdAndUpdate(order._id, {
          'googleSheetSync.status': 'failed',
          'googleSheetSync.error': `HTTP ${res.status}: ${errText.slice(0, 200)}`,
          $inc: { 'googleSheetSync.attempts': 1 }
        });
        return { success: false, error: errText };
      }
    }

    // Option C: Credentials not yet configured
    console.log(`[GoogleSheets] Neither Google Service Account nor Webhook URL is configured. Order #${order.orderId} marked pending sync.`);
    await Order.findByIdAndUpdate(order._id, {
      'googleSheetSync.status': 'pending',
      'googleSheetSync.error': 'Google Sheets Service Account (GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY) or Webhook pending configuration.'
    });

    return {
      success: false,
      status: 'pending',
      reason: 'Credentials pending configuration in .env'
    };

  } catch (error) {
    console.error(`[GoogleSheets] Sync error for order #${order?.orderId}:`, error.message);
    if (order?._id) {
      await Order.findByIdAndUpdate(order._id, {
        'googleSheetSync.status': 'failed',
        'googleSheetSync.error': error.message.slice(0, 300),
        $inc: { 'googleSheetSync.attempts': 1 }
      }).catch(() => {});
    }
    return { success: false, error: error.message };
  }
}
