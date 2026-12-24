import { OrderRepo, SettingsRepo } from '../repositories/supabaseRepo.js';
import { formatBDPhoneInternational, isValidBDPhone } from '../utils/phoneValidator.js';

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

export function generateWhatsAppLink(phone, message) {
  if (!phone) return null;
  const international = formatBDPhoneInternational(phone);
  if (!international) return null;
  return `https://wa.me/${international}?text=${encodeURIComponent(message)}`;
}

export async function sendOfficialWhatsAppMemo(orderId, options = {}) {
  try {
    const order = await OrderRepo.findByIdentifier(orderId);
    if (!order) throw new Error(`Order #${orderId} not found`);

    await SettingsRepo.get();

    let destinationPhone = order.whatsappPhone;
    if (!destinationPhone && order.isPrimarySameAsWhatsapp) {
      destinationPhone = order.customerPhone;
    }

    if (!destinationPhone || !isValidBDPhone(destinationPhone)) {
      await OrderRepo.updateById(order.id, {
        whatsappStatus: 'no_whatsapp',
        whatsappError: 'No valid WhatsApp number was provided by customer.'
      });
      return { success: false, status: 'no_whatsapp', reason: 'No valid WhatsApp number' };
    }

    if (!order.whatsappConsent && !options.adminInitiated) {
      await OrderRepo.updateById(order.id, {
        whatsappStatus: 'no_whatsapp',
        whatsappError: 'Customer opted out of WhatsApp notifications.'
      });
      return { success: false, status: 'no_whatsapp', reason: 'Customer did not opt in' };
    }

    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const apiVersion = process.env.WHATSAPP_API_VERSION || 'v19.0';
    const templateName = process.env.WHATSAPP_TEMPLATE_NAME;

    if (!accessToken || !phoneNumberId) {
      await OrderRepo.updateById(order.id, {
        whatsappStatus: 'prepared',
        whatsappError: 'WhatsApp Cloud API credentials pending configuration.'
      });
      return {
        success: false,
        status: 'prepared',
        message: 'WhatsApp Cloud API credentials pending configuration. Click-to-chat fallback is active.'
      };
    }

    const recipientPhone = formatBDPhoneInternational(destinationPhone);
    const clientBase = process.env.CLIENT_URL || process.env.PUBLIC_APP_URL || process.env.BASE_URL || 'http://localhost:5000';
    const pdfUrl = order.memoPdfUrl || `${clientBase}/memos/${order.orderId}.pdf`;
    const captionText = `Thank you for shopping with Tech Station!\n\nOrder ID: ${order.orderId}\nMemo Serial: ${order.memoSerial}\nTotal Amount: Tk ${(order.total || 0).toLocaleString()}\n\nYour official order memo is attached as a PDF.\n\nPowering Your Digital World.`;

    const payload = templateName
      ? {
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
                parameters: [{ type: 'document', document: { link: pdfUrl, filename: `TechStation_Memo_${order.memoSerial}.pdf` } }]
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
        }
      : {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: recipientPhone,
          type: 'document',
          document: { link: pdfUrl, caption: captionText, filename: `TechStation_Memo_${order.memoSerial}.pdf` }
        };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    const response = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timeout);

    const data = await response.json();
    const nextAttempts = (order.whatsappNotification?.attempts || 0) + 1;

    if (response.ok && data.messages && data.messages.length > 0) {
      const messageId = data.messages[0].id;
      await OrderRepo.updateById(order.id, {
        whatsappStatus: 'sent',
        whatsappMessageId: messageId,
        whatsappSentAt: new Date().toISOString(),
        whatsappError: '',
        whatsappAttempts: nextAttempts
      });
      return { success: true, status: 'sent', messageId, recipient: recipientPhone };
    }

    const errText = data.error?.message || JSON.stringify(data);
    await OrderRepo.updateById(order.id, {
      whatsappStatus: 'failed',
      whatsappError: errText.slice(0, 300),
      whatsappAttempts: nextAttempts
    });
    return { success: false, status: 'failed', error: errText };
  } catch (error) {
    console.error(`[WhatsApp API] Exception for order #${orderId}:`, error.message);
    const order = await OrderRepo.findByIdentifier(orderId).catch(() => null);
    if (order) {
      await OrderRepo.updateById(order.id, {
        whatsappStatus: 'failed',
        whatsappError: error.message.slice(0, 300),
        whatsappAttempts: (order.whatsappNotification?.attempts || 0) + 1
      }).catch(() => {});
    }
    return { success: false, status: 'failed', error: error.message };
  }
}
