import Settings from '../models/Settings.js';
import Order from '../models/Order.js';
import { formatBDPhoneInternational, isValidBDPhone } from '../utils/phoneValidator.js';

/**
 * Format order text message for customer WhatsApp notification
 */
export function formatWhatsAppMessage(order, settings) {
  const storeName = settings?.storeName || 'Tech Station';
  const tagline = settings?.tagline || 'Powering Your Digital World.';
  const supportPhone = settings?.supportPhone || '+880 1700-123456';

  const itemsList = (order.items || [])
    .map((item, idx) => `  ${idx + 1}. ${item.name} x ${item.quantity} - Tk ${(item.price * item.quantity).toLocaleString()}`)
    .join('\n');

  return `🛍️ *${storeName} – Official Order Memo*
_${tagline}_

📋 *Memo Serial:* ${order.memoSerial}
🆔 *Order ID:* ${order.orderId}
📅 *Date:* ${new Date(order.createdAt || Date.now()).toLocaleString('en-US', { timeZone: 'Asia/Dhaka' })}

👤 *Customer Details:*
• Name: ${order.customerName}
• Primary Phone: ${order.customerPhone}
${order.whatsappPhone ? `• WhatsApp: ${order.whatsappPhone}\n` : ''}${order.imoPhone ? `• IMO: ${order.imoPhone}\n` : ''}• Address: ${order.shippingAddress}, ${order.area}, ${order.district}
${order.deliveryInstructions ? `• Note: ${order.deliveryInstructions}\n` : ''}
📦 *Ordered Products:*
${itemsList}

💰 *Financial Summary:*
• Subtotal: Tk ${(order.subtotal || 0).toLocaleString()}
• Delivery Charge: Tk ${(order.shippingFee || 0).toLocaleString()}
${order.discount ? `• Discount: -Tk ${order.discount.toLocaleString()}\n` : ''}• *Total Payable:* Tk ${(order.total || 0).toLocaleString()}
• Payment Method: ${order.paymentMethod || 'Cash on Delivery (COD)'}
• Payment Status: ${order.paymentStatus || 'Unpaid'}
• Order Status: ${order.status || 'Pending'}

📄 *Official PDF Memo:* Attached as document

📞 *Customer Support Helpline:* ${supportPhone}
Thank you for choosing ${storeName}!`;
}

/**
 * Format click-to-chat wa.me link for manual or customer preview
 */
export function generateWhatsAppLink(phone, message) {
  if (!phone) return null;
  const international = formatBDPhoneInternational(phone);
  if (!international) return null;
  return `https://wa.me/${international}?text=${encodeURIComponent(message)}`;
}

/**
 * Dispatches the official Memo PDF directly to the customer's WhatsApp using
 * the official Meta WhatsApp Business Cloud API.
 * 
 * Supports both Document Messages (with PDF link & caption) and
 * Approved Template Messages (with document header).
 */
export async function sendOfficialWhatsAppMemo(orderId, options = {}) {
  try {
    const order = await Order.findById(orderId);
    if (!order) throw new Error(`Order #${orderId} not found`);

    const settings = await Settings.findOne() || {};

    // 1. Determine destination WhatsApp number
    let destinationPhone = order.whatsappPhone;
    if (!destinationPhone && order.isPrimarySameAsWhatsapp) {
      destinationPhone = order.customerPhone;
    }

    if (!destinationPhone || !isValidBDPhone(destinationPhone)) {
      console.log(`[WhatsApp API] Order #${order.orderId}: No valid WhatsApp phone provided. Status set to no_whatsapp.`);
      await Order.findByIdAndUpdate(order._id, {
        'whatsappNotification.status': 'no_whatsapp',
        'whatsappNotification.error': 'No valid WhatsApp number was provided by customer.'
      });
      return {
        success: false,
        status: 'no_whatsapp',
        reason: 'No valid WhatsApp number'
      };
    }

    // 2. Check customer WhatsApp consent
    if (!order.whatsappConsent && !options.adminInitiated) {
      console.log(`[WhatsApp API] Order #${order.orderId}: Customer did not consent to WhatsApp notifications.`);
      await Order.findByIdAndUpdate(order._id, {
        'whatsappNotification.status': 'no_whatsapp',
        'whatsappNotification.error': 'Customer opted out of WhatsApp notifications.'
      });
      return {
        success: false,
        status: 'no_whatsapp',
        reason: 'Customer did not opt in'
      };
    }

    // 3. Inspect WhatsApp Cloud API credentials
    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const apiVersion = process.env.WHATSAPP_API_VERSION || 'v19.0';
    const templateName = process.env.WHATSAPP_TEMPLATE_NAME;

    if (!accessToken || !phoneNumberId) {
      console.log(`[WhatsApp API] Order #${order.orderId}: WhatsApp Cloud API credentials not configured in .env. Memo prepared for dispatch.`);
      await Order.findByIdAndUpdate(order._id, {
        'whatsappNotification.status': 'prepared',
        'whatsappNotification.error': 'WhatsApp Cloud API credentials (WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID) pending configuration.'
      });
      return {
        success: false,
        status: 'prepared',
        message: 'WhatsApp Cloud API credentials pending configuration in .env. Click-to-chat fallback is active.'
      };
    }

    // 4. Construct destination and document link
    const recipientPhone = formatBDPhoneInternational(destinationPhone);
    const clientBase = process.env.CLIENT_URL || process.env.PUBLIC_APP_URL || 'http://localhost:5000';
    const pdfUrl = order.memoPdfUrl || `${clientBase}/memos/${order.orderId}.pdf`;

    const captionText = `Thank you for shopping with Tech Station!\n\nYour order has been successfully received.\n\nOrder ID: ${order.orderId}\nMemo Serial: ${order.memoSerial}\nTotal Amount: Tk ${(order.total || 0).toLocaleString()}\n\nYour official order memo is attached as a PDF.\n\nThank you for choosing Tech Station.\nPowering Your Digital World.`;

    // 5. Build payload (Template or Document message)
    let payload;
    if (templateName) {
      payload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipientPhone,
        type: 'template',
        template: {
          name: templateName,
          language: { code: 'en' },
          components: [
            {
              type: 'header',
              parameters: [
                {
                  type: 'document',
                  document: {
                    link: pdfUrl,
                    filename: `TechStation_Memo_${order.memoSerial}.pdf`
                  }
                }
              ]
            },
            {
              type: 'body',
              parameters: [
                { type: 'text', text: order.customerName },
                { type: 'text', text: order.orderId },
                { type: 'text', text: order.memoSerial },
                { type: 'text', text: `Tk ${(order.total || 0).toLocaleString()}` }
              ]
            }
          ]
        }
      };
    } else {
      payload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipientPhone,
        type: 'document',
        document: {
          link: pdfUrl,
          caption: captionText,
          filename: `TechStation_Memo_${order.memoSerial}.pdf`
        }
      };
    }

    // 6. Execute Meta WhatsApp Cloud API request
    const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    clearTimeout(timeout);
    const data = await response.json();

    if (response.ok && data.messages && data.messages.length > 0) {
      const messageId = data.messages[0].id;
      console.log(`[WhatsApp API] Memo PDF successfully dispatched to ${recipientPhone} (Message ID: ${messageId})`);

      await Order.findByIdAndUpdate(order._id, {
        'whatsappNotification.status': 'sent',
        'whatsappNotification.messageId': messageId,
        'whatsappNotification.sentAt': new Date(),
        'whatsappNotification.error': '',
        $inc: { 'whatsappNotification.attempts': 1 }
      });

      return {
        success: true,
        status: 'sent',
        messageId,
        recipient: recipientPhone
      };
    } else {
      const errText = data.error?.message || JSON.stringify(data);
      console.error(`[WhatsApp API] Delivery failed for order #${order.orderId}:`, errText);

      await Order.findByIdAndUpdate(order._id, {
        'whatsappNotification.status': 'failed',
        'whatsappNotification.error': errText.slice(0, 300),
        $inc: { 'whatsappNotification.attempts': 1 }
      });

      return {
        success: false,
        status: 'failed',
        error: errText
      };
    }
  } catch (error) {
    console.error(`[WhatsApp API] Exception dispatching memo for order #${orderId}:`, error.message);
    await Order.findByIdAndUpdate(orderId, {
      'whatsappNotification.status': 'failed',
      'whatsappNotification.error': error.message.slice(0, 300),
      $inc: { 'whatsappNotification.attempts': 1 }
    }).catch(() => {});

    return {
      success: false,
      status: 'failed',
      error: error.message
    };
  }
}
