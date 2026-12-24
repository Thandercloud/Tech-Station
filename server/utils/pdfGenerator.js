import PDFDocument from 'pdfkit';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MEMOS_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'tech-station-memos')
  : path.join(__dirname, '../public/memos');

function ensureMemosDir() {
  if (!fs.existsSync(MEMOS_DIR)) {
    fs.mkdirSync(MEMOS_DIR, { recursive: true });
  }
}

/**
 * Generates an official Tech Station A4 PDF Order Memo
 * @param {Object} order - Mongoose Order document or plain object
 * @param {Object} settings - Store settings object
 * @returns {Promise<{ filePath: string, fileName: string, buffer: Buffer }>}
 */
export async function generateOrderMemoPdf(order, settings = {}) {
  return new Promise((resolve, reject) => {
    try {
      ensureMemosDir();
      const doc = new PDFDocument({
        size: 'A4',
        margin: 36,
        info: {
          Title: `Tech Station Memo - ${order.memoSerial}`,
          Author: 'Tech Station',
          Subject: `Order Invoice ${order.orderId}`,
          Keywords: 'Tech Station, Invoice, Memo, E-Commerce'
        }
      });

      const fileName = `${order.orderId}.pdf`;
      const filePath = path.join(MEMOS_DIR, fileName);
      const writeStream = fs.createWriteStream(filePath);
      const buffers = [];

      doc.on('data', chunk => buffers.push(chunk));
      doc.pipe(writeStream);

      const storeName = settings.storeName || 'Tech Station';
      const tagline = settings.tagline || 'Powering Your Digital World.';
      const storeAddress = settings.storeAddress || 'House 14, Road 11, Banani, Dhaka-1213, Bangladesh';
      const supportPhone = settings.supportPhone || '+880 1700-123456';
      const supportEmail = settings.supportEmail || 'support@techstation.com';

      // 1. HEADER SECTION
      const logoPath = path.join(__dirname, '../../client/public/logo.png');
      if (fs.existsSync(logoPath)) {
        try {
          doc.image(logoPath, 36, 36, { width: 50, height: 50 });
        } catch {
          // If image fails, proceed gracefully
        }
      }

      // Brand Title
      doc.fillColor('#2563EB').font('Helvetica-Bold').fontSize(22).text(storeName, 94, 38);
      doc.fillColor('#777777').font('Helvetica').fontSize(9).text(tagline, 94, 62);
      doc.fontSize(8).fillColor('#666666').text(storeAddress, 94, 74);
      doc.text(`Helpline: ${supportPhone} | Email: ${supportEmail}`, 94, 85);

      // Official Memo Badge (Right aligned)
      doc.rect(380, 36, 179, 58).fillAndStroke('#EFF6FF', '#2563EB');
      doc.fillColor('#2563EB').font('Helvetica-Bold').fontSize(11).text('OFFICIAL ORDER MEMO', 390, 44, { width: 160, align: 'center' });
      doc.fillColor('#202020').font('Helvetica-Bold').fontSize(9).text(`Serial: ${order.memoSerial}`, 390, 60, { width: 160, align: 'center' });
      doc.font('Helvetica').fontSize(8).fillColor('#555555').text(`Order ID: #${order.orderId}`, 390, 74, { width: 160, align: 'center' });

      // Horizontal Divider
      doc.moveTo(36, 105).lineTo(559, 105).strokeColor('#E8E8E5').lineWidth(1).stroke();

      // 2. ORDER & CUSTOMER INFORMATION (Two column layout)
      const dateFormatted = new Date(order.createdAt || Date.now()).toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Dhaka'
      });

      // Left Column: Customer Details
      doc.rect(36, 115, 255, 105).fillAndStroke('#FAFAFA', '#E8E8E5');
      doc.fillColor('#2563EB').font('Helvetica-Bold').fontSize(9).text('CUSTOMER & CONTACT', 46, 123);
      doc.fillColor('#202020').font('Helvetica-Bold').fontSize(10).text(order.customerName || 'Customer', 46, 137);

      doc.font('Helvetica').fontSize(8.5).fillColor('#444444');
      doc.text(`Primary Mobile: ${order.customerPhone || 'N/A'}`, 46, 153);
      doc.text(`WhatsApp: ${order.whatsappPhone || (order.isPrimarySameAsWhatsapp ? order.customerPhone : 'Not Provided')}`, 46, 167);
      if (order.imoPhone) {
        doc.text(`IMO Number: ${order.imoPhone}`, 46, 181);
      }
      if (order.customerEmail) {
        doc.text(`Email: ${order.customerEmail}`, 46, order.imoPhone ? 195 : 181);
      }

      // Right Column: Delivery Details
      doc.rect(304, 115, 255, 105).fillAndStroke('#FAFAFA', '#E8E8E5');
      doc.fillColor('#2563EB').font('Helvetica-Bold').fontSize(9).text('DELIVERY & ORDER META', 314, 123);

      doc.font('Helvetica').fontSize(8.5).fillColor('#444444');
      doc.text(`Order Date: ${dateFormatted}`, 314, 137);
      doc.text(`Delivery Area: ${order.area || ''}, ${order.district || 'Dhaka'}`, 314, 151);

      const fullStreet = [order.house ? `House: ${order.house}` : '', order.street ? `Road: ${order.street}` : '', order.shippingAddress].filter(Boolean).join(', ');
      doc.text(`Address: ${fullStreet.slice(0, 95)}`, 314, 165, { width: 235 });

      if (order.addressVerificationStatus) {
        const verifyLabel = order.addressVerificationStatus === 'google_verified' ? 'Verified via Google Maps' : 'Manual Address Entry';
        doc.fillColor('#16A34A').fontSize(7.5).text(`Status: ${verifyLabel}`, 314, 198);
      }

      // 3. PRODUCT ITEMS TABLE
      const tableTop = 232;
      doc.rect(36, tableTop, 523, 22).fill('#202020');

      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5);
      doc.text('#', 44, tableTop + 6, { width: 20 });
      doc.text('ITEM DESCRIPTION & BRAND', 68, tableTop + 6, { width: 230 });
      doc.text('SKU', 302, tableTop + 6, { width: 65 });
      doc.text('QTY', 372, tableTop + 6, { width: 35, align: 'center' });
      doc.text('UNIT PRICE', 412, tableTop + 6, { width: 65, align: 'right' });
      doc.text('TOTAL (BDT)', 482, tableTop + 6, { width: 70, align: 'right' });

      let currentY = tableTop + 24;
      const items = order.items || [];

      items.forEach((item, index) => {
        const rowBg = index % 2 === 0 ? '#FFFFFF' : '#F9F9F8';
        doc.rect(36, currentY, 523, 22).fillAndStroke(rowBg, '#E8E8E5');

        doc.fillColor('#202020').font('Helvetica').fontSize(8);
        doc.text(String(index + 1), 44, currentY + 6, { width: 20 });

        const itemDesc = `${item.name || 'Product'} ${item.brand ? `(${item.brand})` : ''}`;
        doc.font('Helvetica-Bold').text(itemDesc.slice(0, 48), 68, currentY + 6, { width: 230 });

        doc.font('Helvetica').fillColor('#555555').text(item.sku || 'N/A', 302, currentY + 6, { width: 65 });
        doc.text(String(item.quantity || 1), 372, currentY + 6, { width: 35, align: 'center' });

        const unitPriceStr = `Tk ${(item.price || 0).toLocaleString()}`;
        const totalStr = `Tk ${((item.price || 0) * (item.quantity || 1)).toLocaleString()}`;

        doc.fillColor('#202020').text(unitPriceStr, 412, currentY + 6, { width: 65, align: 'right' });
        doc.font('Helvetica-Bold').text(totalStr, 482, currentY + 6, { width: 70, align: 'right' });

        currentY += 22;
      });

      // 4. FINANCIAL SUMMARY & PAYMENT SECTION
      const summaryTop = Math.max(currentY + 12, 420);

      // Payment Box (Left)
      doc.rect(36, summaryTop, 260, 88).fillAndStroke('#FAFAFA', '#E8E8E5');
      doc.fillColor('#2563EB').font('Helvetica-Bold').fontSize(9).text('PAYMENT DETAILS', 46, summaryTop + 8);
      doc.fillColor('#202020').font('Helvetica-Bold').fontSize(8.5).text(`Method: ${order.paymentMethod || 'Cash on Delivery (COD)'}`, 46, summaryTop + 24);
      doc.font('Helvetica').fontSize(8).fillColor('#555555').text(`Payment Status: ${order.paymentStatus || 'Unpaid (Collect Cash on Delivery)'}`, 46, summaryTop + 38);
      doc.text(`Order Status: ${order.status || 'Pending'}`, 46, summaryTop + 50);
      doc.fillColor('#16A34A').font('Helvetica-Bold').fontSize(8).text('Pay cash only upon receiving your delivery package.', 46, summaryTop + 68);

      // Totals Box (Right)
      doc.rect(310, summaryTop, 249, 88).fillAndStroke('#FFFFFF', '#E8E8E5');

      doc.fillColor('#555555').font('Helvetica').fontSize(8.5);
      doc.text('Subtotal:', 320, summaryTop + 8);
      doc.fillColor('#202020').text(`Tk ${(order.subtotal || 0).toLocaleString()}`, 450, summaryTop + 8, { width: 100, align: 'right' });

      doc.fillColor('#555555').text('Delivery Charge:', 320, summaryTop + 22);
      doc.fillColor('#202020').text(`Tk ${(order.shippingFee || 0).toLocaleString()}`, 450, summaryTop + 22, { width: 100, align: 'right' });

      if (order.discount && order.discount > 0) {
        doc.fillColor('#555555').text('Discount:', 320, summaryTop + 36);
        doc.fillColor('#DC2626').text(`- Tk ${order.discount.toLocaleString()}`, 450, summaryTop + 36, { width: 100, align: 'right' });
      }

      // Grand Total Row with Orange Highlight
      doc.rect(315, summaryTop + 52, 239, 28).fill('#EFF6FF');
      doc.fillColor('#2563EB').font('Helvetica-Bold').fontSize(11).text('Total Payable:', 325, summaryTop + 60);
      doc.text(`Tk ${(order.total || 0).toLocaleString()}`, 430, summaryTop + 60, { width: 115, align: 'right' });

      // 5. OFFICIAL FOOTER
      const footerY = 740;
      doc.moveTo(36, footerY).lineTo(559, footerY).strokeColor('#E8E8E5').lineWidth(1).stroke();

      doc.fillColor('#777777').font('Helvetica').fontSize(7.5);
      doc.text(`Thank you for choosing ${storeName}! This is a computer-generated official memo valid without signature.`, 36, footerY + 8, { width: 340 });
      doc.text('Powering Your Digital World. | Authenticity Guaranteed', 36, footerY + 20, { width: 340 });

      // Stamp & Auth Signature (Right)
      doc.rect(420, footerY + 6, 139, 50).strokeColor('#D0D0CE').lineWidth(0.5).stroke();
      doc.fillColor('#999999').fontSize(7).text('Tech Station Authorized Stamp', 425, footerY + 44, { width: 130, align: 'center' });

      doc.end();

      writeStream.on('finish', () => {
        const fullBuffer = Buffer.concat(buffers);
        resolve({
          filePath,
          fileName,
          buffer: fullBuffer
        });
      });

      writeStream.on('error', reject);
    } catch (err) {
      reject(err);
    }
  });
}

