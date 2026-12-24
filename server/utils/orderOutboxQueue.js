import { OrderRepo, SettingsRepo } from '../repositories/supabaseRepo.js';
import { generateOrderMemoPdf } from './pdfGenerator.js';
import { sendOfficialWhatsAppMemo } from '../integrations/whatsappService.js';
import { syncOrderToGoogleSheets } from '../integrations/googleSheetsService.js';
import { sendOrderConfirmationEmail } from '../integrations/emailService.js';

/**
 * Resilient task queue for post-checkout order processing backed by Supabase.
 */
class OrderOutboxQueue {
  constructor() {
    this.queue = [];
    this.isProcessing = false;
    this.maxRetries = 3;
    this.retryDelays = [2000, 5000, 10000];
  }

  enqueue(orderId, options = {}) {
    const stringId = String(orderId);
    const alreadyQueued = this.queue.some(job => job.orderId === stringId && !job.completed);
    if (!alreadyQueued) {
      this.queue.push({
        orderId: stringId,
        options,
        attempts: 0,
        enqueuedAt: new Date(),
        completed: false
      });
      console.log(`[OutboxQueue] Enqueued Order #${stringId} for asynchronous pipeline.`);
    }
    this.processNext();
  }

  async processNext() {
    if (this.isProcessing || this.queue.length === 0) return;
    this.isProcessing = true;
    const job = this.queue.shift();

    try {
      await this.executeJob(job);
    } catch (err) {
      console.error(`[OutboxQueue] Fatal error on Order #${job.orderId}:`, err.message);
    } finally {
      this.isProcessing = false;
      if (this.queue.length > 0) {
        setImmediate(() => this.processNext());
      }
    }
  }

  async executeJob(job) {
    const { orderId, options } = job;
    job.attempts += 1;

    try {
      let order = await OrderRepo.findById(orderId);
      if (!order) {
        console.warn(`[OutboxQueue] Order #${orderId} not found in Supabase. Discarding.`);
        return;
      }

      const settings = await SettingsRepo.get();

      // 1. Generate PDF Memo
      try {
        const pdfResult = await generateOrderMemoPdf(order, settings);
        const hostUrl = process.env.BASE_URL || `http://localhost:${process.env.PORT || 5000}`;
        const relativePdfUrl = `/memos/${pdfResult.fileName}`;
        const fullPdfUrl = `${hostUrl}${relativePdfUrl}`;

        order = await OrderRepo.updateById(order.id, {
          memoPdfPath: pdfResult.filePath,
          memoPdfUrl: fullPdfUrl,
          memoPdfGeneratedAt: new Date().toISOString()
        });
      } catch (pdfErr) {
        console.error(`[OutboxQueue] PDF generation failed for #${order.orderId}:`, pdfErr.message);
      }

      // 2. WhatsApp dispatch
      try {
        await sendOfficialWhatsAppMemo(order.id, options);
      } catch (waErr) {
        console.error(`[OutboxQueue] WhatsApp dispatch failed for #${order.orderId}:`, waErr.message);
        await OrderRepo.updateById(order.id, {
          whatsappStatus: 'failed',
          whatsappError: waErr.message
        }).catch(() => {});
      }

      // 3. Google Sheets sync
      try {
        const refreshedOrder = await OrderRepo.findById(order.id);
        await syncOrderToGoogleSheets(refreshedOrder);
      } catch (sheetsErr) {
        console.error(`[OutboxQueue] Google Sheets sync failed for #${order.orderId}:`, sheetsErr.message);
        await OrderRepo.updateById(order.id, {
          googleSheetSyncStatus: 'failed',
          googleSheetError: sheetsErr.message
        }).catch(() => {});
      }

      // 4. Email confirmation via Resend (optional)
      try {
        await sendOrderConfirmationEmail(order, settings, order.memoPdfPath);
      } catch (emailErr) {
        console.error(`[OutboxQueue] Email dispatch failed for #${order.orderId}:`, emailErr.message);
      }

      job.completed = true;
    } catch (error) {
      console.error(`[OutboxQueue] Attempt ${job.attempts} failed for Order #${orderId}:`, error.message);
      if (job.attempts < this.maxRetries) {
        const delay = this.retryDelays[job.attempts - 1] || 5000;
        setTimeout(() => {
          this.queue.push(job);
          this.processNext();
        }, delay);
      }
    }
  }

  async processImmediately(orderId, options = {}) {
    return this.executeJob({
      orderId: String(orderId),
      options: { ...options, adminInitiated: true },
      attempts: 0,
      enqueuedAt: new Date(),
      completed: false
    });
  }
}

export const orderOutboxQueue = new OrderOutboxQueue();
export default orderOutboxQueue;
