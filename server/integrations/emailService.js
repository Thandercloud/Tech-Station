import { Resend } from 'resend';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
dotenv.config();

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM = process.env.RESEND_FROM_EMAIL || 'Tech Station <onboarding@resend.dev>';
const ADMIN_EMAIL = process.env.ADMIN_NOTIFICATION_EMAIL || '';

const resend = RESEND_API_KEY && RESEND_API_KEY.startsWith('re_')
  ? new Resend(RESEND_API_KEY)
  : null;

/**
 * Checks whether Resend is configured
 */
export function isResendConfigured() {
  return Boolean(RESEND_API_KEY && RESEND_API_KEY.startsWith('re_'));
}

/**
 * Generate a responsive, modern HTML email template for Tech Station Order Confirmation
 */
function buildOrderEmailHtml(order, settings = {}) {
  const storeName = settings.storeName || 'Tech Station';
  const tagline = settings.tagline || 'Powering Your Digital World.';
  const supportPhone = settings.supportPhone || '+8801326249626';
  const supportEmail = settings.supportEmail || 'support@techstation.com';

  const itemsRows = (order.items || []).map((item, idx) => `
    <tr style="border-bottom: 1px solid #e2e8f0;">
      <td style="padding: 12px 8px; font-size: 14px; color: #1e293b;">
        <strong>${item.name}</strong>
        ${item.sku ? `<div style="font-size: 12px; color: #64748b;">SKU: ${item.sku}</div>` : ''}
      </td>
      <td style="padding: 12px 8px; font-size: 14px; text-align: center; color: #1e293b;">${item.quantity}</td>
      <td style="padding: 12px 8px; font-size: 14px; text-align: right; color: #1e293b;">Tk ${(item.price || 0).toLocaleString()}</td>
      <td style="padding: 12px 8px; font-size: 14px; text-align: right; font-weight: bold; color: #2563eb;">Tk ${((item.price || 0) * (item.quantity || 1)).toLocaleString()}</td>
    </tr>
  `).join('');

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Order Confirmation - ${order.orderId}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; padding: 24px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width: 600px; width: 100%; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); border: 1px solid #e2e8f0;">
          
          <!-- Header Bar -->
          <tr>
            <td style="background-color: #0f172a; padding: 28px 32px; text-align: center;">
              <div style="font-size: 26px; font-weight: 900; color: #ffffff; letter-spacing: -0.5px;">
                Tech <span style="color: #38bdf8;">Station</span>
              </div>
              <div style="font-size: 12px; color: #94a3b8; margin-top: 4px; text-transform: uppercase; letter-spacing: 1px;">
                ${tagline}
              </div>
            </td>
          </tr>

          <!-- Confirmation Hero -->
          <tr>
            <td style="padding: 32px 32px 16px 32px; text-align: center;">
              <div style="display: inline-block; background-color: #dcfce7; color: #15803d; width: 54px; height: 54px; line-height: 54px; border-radius: 50%; font-size: 26px; margin-bottom: 12px;">✓</div>
              <h1 style="margin: 0; font-size: 22px; font-weight: 800; color: #0f172a;">Thank You For Your Order!</h1>
              <p style="margin: 8px 0 0 0; font-size: 14px; color: #64748b; line-height: 1.5;">
                Your order has been placed successfully and is now queued for delivery.
              </p>
            </td>
          </tr>

          <!-- Order Identifiers Box -->
          <tr>
            <td style="padding: 0 32px 24px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f1f5f9; border-radius: 12px; padding: 16px;">
                <tr>
                  <td width="50%" style="padding: 4px 8px;">
                    <span style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700;">Order ID</span>
                    <div style="font-size: 15px; font-weight: 800; color: #2563eb; font-family: monospace;">#${order.orderId}</div>
                  </td>
                  <td width="50%" style="padding: 4px 8px; text-align: right;">
                    <span style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700;">Memo Serial</span>
                    <div style="font-size: 15px; font-weight: 800; color: #0f172a; font-family: monospace;">${order.memoSerial}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Customer & Delivery Information -->
          <tr>
            <td style="padding: 0 32px 24px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px;">
                <tr>
                  <td width="50%" valign="top" style="padding-right: 12px;">
                    <strong style="font-size: 12px; text-transform: uppercase; color: #64748b;">Customer Contact</strong>
                    <div style="font-size: 14px; color: #0f172a; margin-top: 4px; font-weight: 700;">${order.customerName}</div>
                    <div style="font-size: 13px; color: #475569;">📞 ${order.customerPhone}</div>
                    ${order.whatsappPhone ? `<div style="font-size: 13px; color: #475569;">💬 WhatsApp: ${order.whatsappPhone}</div>` : ''}
                    ${order.customerEmail ? `<div style="font-size: 13px; color: #475569;">✉️ ${order.customerEmail}</div>` : ''}
                  </td>
                  <td width="50%" valign="top" style="padding-left: 12px; border-left: 1px solid #e2e8f0;">
                    <strong style="font-size: 12px; text-transform: uppercase; color: #64748b;">Delivery Destination</strong>
                    <div style="font-size: 13px; color: #0f172a; margin-top: 4px;">${order.shippingAddress}</div>
                    <div style="font-size: 13px; color: #475569;">${order.area}, ${order.district}</div>
                    <div style="font-size: 12px; color: #059669; margin-top: 4px; font-weight: 600;">Payment: Cash on Delivery (COD)</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Items Table -->
          <tr>
            <td style="padding: 0 32px 16px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse;">
                <thead>
                  <tr style="background-color: #f8fafc; border-bottom: 2px solid #cbd5e1;">
                    <th align="left" style="padding: 10px 8px; font-size: 12px; text-transform: uppercase; color: #475569;">Product</th>
                    <th align="center" style="padding: 10px 8px; font-size: 12px; text-transform: uppercase; color: #475569;">Qty</th>
                    <th align="right" style="padding: 10px 8px; font-size: 12px; text-transform: uppercase; color: #475569;">Unit Price</th>
                    <th align="right" style="padding: 10px 8px; font-size: 12px; text-transform: uppercase; color: #475569;">Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${itemsRows}
                </tbody>
              </table>
            </td>
          </tr>

          <!-- Financial Breakdown -->
          <tr>
            <td style="padding: 0 32px 28px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="right" style="padding: 4px 8px; font-size: 13px; color: #64748b;">Subtotal:</td>
                  <td align="right" width="120" style="padding: 4px 8px; font-size: 13px; font-weight: 600; color: #0f172a;">Tk ${(order.subtotal || 0).toLocaleString()}</td>
                </tr>
                <tr>
                  <td align="right" style="padding: 4px 8px; font-size: 13px; color: #64748b;">Delivery Charge:</td>
                  <td align="right" style="padding: 4px 8px; font-size: 13px; font-weight: 600; color: #0f172a;">Tk ${(order.shippingFee || 0).toLocaleString()}</td>
                </tr>
                ${order.discount ? `
                <tr>
                  <td align="right" style="padding: 4px 8px; font-size: 13px; color: #15803d;">Discount:</td>
                  <td align="right" style="padding: 4px 8px; font-size: 13px; font-weight: 600; color: #15803d;">-Tk ${order.discount.toLocaleString()}</td>
                </tr>
                ` : ''}
                <tr style="border-top: 2px solid #0f172a;">
                  <td align="right" style="padding: 10px 8px; font-size: 16px; font-weight: 800; color: #0f172a;">Total Payable:</td>
                  <td align="right" style="padding: 10px 8px; font-size: 18px; font-weight: 900; color: #2563eb;">Tk ${(order.total || 0).toLocaleString()}</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer Information -->
          <tr>
            <td style="background-color: #f1f5f9; padding: 20px 32px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0;">
              <div>Official memo PDF is attached with this email.</div>
              <div style="margin-top: 6px;">Questions? Contact customer care at <strong>${supportPhone}</strong> or email <strong>${supportEmail}</strong></div>
              <div style="margin-top: 10px; color: #94a3b8;">© ${new Date().getFullYear()} ${storeName}. All rights reserved.</div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

/**
 * Dispatches Order Confirmation Email to customer and store administrator
 */
export async function sendOrderConfirmationEmail(order, settings = {}, pdfPath = null) {
  if (!isResendConfigured() || !resend) {
    console.log('[Resend] API key not configured. Skipping email dispatch.');
    return { success: false, reason: 'Resend API key missing' };
  }

  const results = { customerEmailSent: false, adminAlertSent: false };

  try {
    const htmlContent = buildOrderEmailHtml(order, settings);

    // Prepare attachment if PDF memo file exists on disk
    const attachments = [];
    if (pdfPath && fs.existsSync(pdfPath)) {
      const fileBuffer = fs.readFileSync(pdfPath);
      attachments.push({
        filename: `TechStation-Memo-${order.memoSerial || order.orderId}.pdf`,
        content: fileBuffer
      });
    }

    // 1. Send to Customer (if customer email provided)
    if (order.customerEmail && order.customerEmail.includes('@')) {
      try {
        console.log(`[Resend] Sending order confirmation email to customer: ${order.customerEmail}...`);
        const { data, error } = await resend.emails.send({
          from: RESEND_FROM,
          to: order.customerEmail,
          subject: `🛒 Order Confirmed #${order.orderId} - Tech Station Memo ${order.memoSerial}`,
          html: htmlContent,
          attachments
        });

        if (error) {
          console.warn('[Resend] Customer email delivery note:', error.message);
          results.customerError = error.message;
        } else {
          console.log('[Resend] Customer email dispatched successfully. ID:', data?.id);
          results.customerEmailSent = true;
          results.customerEmailId = data?.id;
        }
      } catch (custErr) {
        console.warn('[Resend] Customer send failed:', custErr.message);
        results.customerError = custErr.message;
      }
    }

    // 2. Send New Order Alert to Administrator (always dispatched)
    const adminRecipient = ADMIN_EMAIL || settings.supportEmail || 'support@techstation.com';
    try {
      console.log(`[Resend] Sending admin new order alert to: ${adminRecipient}...`);
      const { data: adminData, error: adminError } = await resend.emails.send({
        from: RESEND_FROM,
        to: adminRecipient,
        subject: `🔔 [NEW ORDER] #${order.orderId} - Tk ${(order.total || 0).toLocaleString()} (${order.customerName})`,
        html: htmlContent,
        attachments
      });

      if (adminError) {
        console.warn('[Resend] Admin alert delivery note:', adminError.message);
        results.adminError = adminError.message;
      } else {
        console.log('[Resend] Admin order alert dispatched successfully. ID:', adminData?.id);
        results.adminAlertSent = true;
        results.adminEmailId = adminData?.id;
      }
    } catch (admErr) {
      console.warn('[Resend] Admin send failed:', admErr.message);
      results.adminError = admErr.message;
    }

    return { success: results.customerEmailSent || results.adminAlertSent, details: results };

  } catch (error) {
    console.error('[Resend] Fatal email dispatch error:', error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Send an Order Status Update notification to customer
 */
export async function sendOrderStatusUpdateEmail(order, newStatus, note = '') {
  if (!isResendConfigured() || !resend || !order.customerEmail) return { success: false };

  try {
    const { data, error } = await resend.emails.send({
      from: RESEND_FROM,
      to: order.customerEmail,
      subject: `📦 Order #${order.orderId} Status Update: ${newStatus}`,
      html: `
        <div style="font-family: sans-serif; padding: 20px; color: #0f172a;">
          <h2>Your order status has been updated!</h2>
          <p>Order ID: <strong>#${order.orderId}</strong></p>
          <p>Memo Serial: <strong>${order.memoSerial}</strong></p>
          <div style="background: #f1f5f9; padding: 15px; border-radius: 8px; margin: 15px 0;">
            <p style="margin: 0;">New Status: <strong style="color: #2563eb; font-size: 18px;">${newStatus}</strong></p>
            ${note ? `<p style="margin: 5px 0 0 0; color: #64748b;">Note: ${note}</p>` : ''}
          </div>
          <p>Thank you for shopping with <strong>Tech Station</strong>!</p>
        </div>
      `
    });

    return { success: !error, data, error };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

export default {
  sendOrderConfirmationEmail,
  sendOrderStatusUpdateEmail,
  isResendConfigured
};
