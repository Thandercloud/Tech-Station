import { google } from 'googleapis';
import { SettingsRepo, OrderRepo } from '../repositories/supabaseRepo.js';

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

export function formatOrderToRowValues(order) {
  const items = order.items || [];
  const productNames = items.map(i => i.name).join(', ');
  const productDetails = items.map(i => `${i.name} [SKU: ${i.sku || 'N/A'}] (x${i.quantity})`).join(' | ');
  const totalQuantities = items.reduce((sum, i) => sum + (i.quantity || 1), 0);
  const unitPrices = items.map(i => `Tk ${i.price}`).join(', ');
  const fullStreet = [order.house ? `House: ${order.house}` : '', order.street ? `Road: ${order.street}` : '', order.shippingAddress].filter(Boolean).join(', ');
  const dateStr = new Date(order.createdAt || Date.now()).toLocaleString('en-US', {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'medium',
    timeStyle: 'short'
  });
  const pdfRef = order.memoPdfUrl || (order.memoSerial ? `Memo-${order.memoSerial}.pdf` : '');

  return [
    dateStr,
    order.orderId || '',
    order.memoSerial || '',
    order.customerName || '',
    `'${order.customerPhone || ''}`,
    order.whatsappPhone ? `'${order.whatsappPhone}` : (order.isPrimarySameAsWhatsapp ? `'${order.customerPhone}` : ''),
    order.imoPhone ? `'${order.imoPhone}` : '',
    fullStreet || order.shippingAddress || '',
    order.district || '',
    order.area || '',
    order.latitude !== null && order.latitude !== undefined ? String(order.latitude) : '',
    order.longitude !== null && order.longitude !== undefined ? String(order.longitude) : '',
    productNames,
    productDetails,
    totalQuantities,
    unitPrices,
    order.subtotal || 0,
    order.discount || 0,
    order.shippingFee || 0,
    order.total || 0,
    order.paymentMethod || 'Cash on Delivery (COD)',
    order.paymentStatus || 'Unpaid',
    order.status || 'Pending',
    order.whatsappConsent ? 'Yes' : 'No',
    pdfRef,
    order.whatsappNotification?.messageId || '',
    order.whatsappNotification?.status || 'pending',
    order.addressVerificationStatus || 'manual_fallback'
  ];
}

function getGoogleSheetsClient() {
  const email = process.env.GOOGLE_SHEETS_CLIENT_EMAIL || process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  let privateKey = process.env.GOOGLE_SHEETS_PRIVATE_KEY || process.env.GOOGLE_PRIVATE_KEY;
  if (!email || !privateKey) return null;
  if (privateKey.includes('\\n')) privateKey = privateKey.replace(/\\n/g, '\n');

  const auth = new google.auth.JWT({
    email,
    key: privateKey,
    scopes: ['https://www.googleapis.com/auth/spreadsheets']
  });
  return google.sheets({ version: 'v4', auth });
}

export async function syncOrderToGoogleSheets(order) {
  try {
    const settings = await SettingsRepo.get();
    const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID || process.env.GOOGLE_SPREADSHEET_ID || TARGET_SPREADSHEET_ID;
    const webhookUrl = settings.googleSheetWebhookUrl || process.env.GOOGLE_SHEET_WEBHOOK_URL;
    const sheetsClient = getGoogleSheetsClient();
    const rowValues = formatOrderToRowValues(order);
    const nextAttempts = (order.googleSheetSync?.attempts || 0) + 1;

    if (sheetsClient && spreadsheetId) {
      try {
        const headerCheck = await sheetsClient.spreadsheets.values.get({ spreadsheetId, range: 'Sheet1!A1:AB1' });
        if (!headerCheck.data.values || headerCheck.data.values.length === 0) {
          await sheetsClient.spreadsheets.values.update({
            spreadsheetId,
            range: 'Sheet1!A1:AB1',
            valueInputOption: 'USER_ENTERED',
            requestBody: { values: [SHEET_28_HEADERS] }
          });
        }
      } catch {
        // continue
      }

      let existingRow = -1;
      try {
        const idCheck = await sheetsClient.spreadsheets.values.get({ spreadsheetId, range: 'Sheet1!B2:B' });
        if (idCheck.data.values?.length) {
          const idx = idCheck.data.values.findIndex(r => r[0] === order.orderId);
          if (idx !== -1) existingRow = idx + 2;
        }
      } catch {
        // continue
      }

      if (existingRow > -1) {
        await sheetsClient.spreadsheets.values.update({
          spreadsheetId,
          range: `Sheet1!A${existingRow}:AB${existingRow}`,
          valueInputOption: 'USER_ENTERED',
          requestBody: { values: [rowValues] }
        });
      } else {
        await sheetsClient.spreadsheets.values.append({
          spreadsheetId,
          range: 'Sheet1!A1',
          valueInputOption: 'USER_ENTERED',
          insertDataOption: 'INSERT_ROWS',
          requestBody: { values: [rowValues] }
        });
      }

      await OrderRepo.updateById(order.id, {
        googleSheetSyncStatus: 'synced',
        googleSheetSyncedAt: new Date().toISOString(),
        googleSheetError: '',
        googleSheetAttempts: nextAttempts
      });
      return { success: true, method: 'google_sheets_api' };
    }

    if (webhookUrl && webhookUrl.startsWith('http')) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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
        }),
        signal: controller.signal
      });
      clearTimeout(timeout);

      if (res.ok) {
        await OrderRepo.updateById(order.id, {
          googleSheetSyncStatus: 'synced',
          googleSheetSyncedAt: new Date().toISOString(),
          googleSheetError: '',
          googleSheetAttempts: nextAttempts
        });
        return { success: true, method: 'webhook' };
      }

      const errText = await res.text();
      await OrderRepo.updateById(order.id, {
        googleSheetSyncStatus: 'failed',
        googleSheetError: `HTTP ${res.status}: ${errText.slice(0, 200)}`,
        googleSheetAttempts: nextAttempts
      });
      return { success: false, error: errText };
    }

    await OrderRepo.updateById(order.id, {
      googleSheetSyncStatus: 'pending',
      googleSheetError: 'Google Sheets credentials not configured.'
    });
    return { success: false, status: 'pending', reason: 'Credentials pending configuration' };
  } catch (error) {
    console.error(`[GoogleSheets] Sync error for order #${order?.orderId}:`, error.message);
    if (order?.id) {
      await OrderRepo.updateById(order.id, {
        googleSheetSyncStatus: 'failed',
        googleSheetError: error.message.slice(0, 300),
        googleSheetAttempts: (order.googleSheetSync?.attempts || 0) + 1
      }).catch(() => {});
    }
    return { success: false, error: error.message };
  }
}
