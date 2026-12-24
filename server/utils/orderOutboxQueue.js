import Order from '../models/Order.js';
import Settings from '../models/Settings.js';
import { generateOrderMemoPdf } from './pdfGenerator.js';
import { sendOfficialWhatsAppMemo } from '../integrations/whatsappService.js';
import { syncOrderToGoogleSheets } from '../integrations/googleSheetsService.js';
import { sendOrderConfirmationEmail } from '../integrations/emailService.js';

/**
 * In-memory resilient task queue for post-checkout order processing.
 * Ensures the customer receives immediate (<500ms) confirmation while
 * PDF generation, WhatsApp API delivery, and Google Sheets sync run in the background.
 */
class OrderOutboxQueue {
  constructor() {
    this.queue = [];
    this.isProcessing = false;
    this.maxRetries = 3;
    this.retryDelays = [2000, 5000, 10000]; // 2s, 5s, 10s exponential backoff
  }

  /**
   * Enqueue an order for background processing
   * @param {string|ObjectId} orderId 
   * @param {Object} options 
   */
  enqueue(orderId, options = {}) {
    const stringId = orderId.toString();
    // Prevent duplicate entries for the same order currently queued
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

    // Trigger queue processing tick
    this.processNext();
  }

  /**
   * Process queue items sequentially with error recovery and retries
   */
  async processNext() {
    if (this.isProcessing) return;
    if (this.queue.length === 0) return;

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

  /**
   * Execute the 3 core tasks: PDF generation -> WhatsApp dispatch -> Google Sheets sync
   */
  async executeJob(job) {
    const { orderId, options } = job;
    job.attempts += 1;

    try {
      const order = await Order.findById(orderId);
      if (!order) {
        console.warn(`[OutboxQueue] Order #${orderId} not found in database. Discarding.`);
        return;
      }

      const settings = await Settings.findOne() || {};

      // 1. STEP A: Generate Official PDF Memo
      try {
        console.log(`[OutboxQueue] Step 1/3: Generating PDF Memo for Order #${order.orderId}...`);
        const pdfResult = await generateOrderMemoPdf(order, settings);
        
        const hostUrl = process.env.BASE_URL || `http://localhost:${process.env.PORT || 5000}`;
        const relativePdfUrl = `/memos/${pdfResult.fileName}`;
        const fullPdfUrl = `${hostUrl}${relativePdfUrl}`;

        order.memoPdfPath = pdfResult.filePath;
        order.memoPdfUrl = fullPdfUrl;
        order.memoPdfGeneratedAt = new Date();
        await order.save();
        console.log(`[OutboxQueue] PDF Memo ready: ${relativePdfUrl}`);
      } catch (pdfErr) {
        console.error(`[OutboxQueue] PDF generation failed for #${order.orderId}:`, pdfErr.message);
      }

      // 2. STEP B: Dispatch to WhatsApp via Meta Cloud API or click-to-chat fallback
      try {
        console.log(`[OutboxQueue] Step 2/3: Dispatching WhatsApp PDF Memo for Order #${order.orderId}...`);
        await sendOfficialWhatsAppMemo(order._id, options);
      } catch (waErr) {
        console.error(`[OutboxQueue] WhatsApp dispatch failed for #${order.orderId}:`, waErr.message);
        await Order.findByIdAndUpdate(order._id, {
          'whatsappNotification.status': 'failed',
          'whatsappNotification.error': waErr.message
        });
      }

      // 3. STEP C: Synchronize 28 columns to Google Sheets
      try {
        console.log(`[OutboxQueue] Step 3/3: Syncing Order #${order.orderId} to Google Sheets...`);
        // Refresh order to include updated WhatsApp status and PDF reference
        const refreshedOrder = await Order.findById(order._id);
        await syncOrderToGoogleSheets(refreshedOrder);
      } catch (sheetsErr) {
        console.error(`[OutboxQueue] Google Sheets sync failed for #${order.orderId}:`, sheetsErr.message);
        await Order.findByIdAndUpdate(order._id, {
          'googleSheetSync.status': 'failed',
          'googleSheetSync.lastError': sheetsErr.message
        });
      }

      // 4. STEP D: Dispatch Confirmation & Alert Email via Resend
      try {
        console.log(`[OutboxQueue] Step 4/4: Dispatching Resend Email for Order #${order.orderId}...`);
        await sendOrderConfirmationEmail(order, settings, order.memoPdfPath);
      } catch (emailErr) {
        console.error(`[OutboxQueue] Resend email dispatch failed for #${order.orderId}:`, emailErr.message);
      }

      job.completed = true;
      console.log(`[OutboxQueue] Finished all pipeline steps for Order #${order.orderId}.`);

    } catch (error) {
      console.error(`[OutboxQueue] Attempt ${job.attempts} failed for Order #${orderId}:`, error.message);
      
      if (job.attempts < this.maxRetries) {
        const delay = this.retryDelays[job.attempts - 1] || 5000;
        console.log(`[OutboxQueue] Retrying Order #${orderId} in ${delay}ms...`);
        setTimeout(() => {
          this.queue.push(job);
          this.processNext();
        }, delay);
      } else {
        console.error(`[OutboxQueue] Max retries reached for Order #${orderId}. Giving up.`);
      }
    }
  }

  /**
   * Process a single order immediately (used for admin-triggered manual retries)
   */
  async processImmediately(orderId, options = {}) {
    return this.executeJob({
      orderId: orderId.toString(),
      options: { ...options, adminInitiated: true },
      attempts: 0,
      enqueuedAt: new Date(),
      completed: false
    });
  }
}

export const orderOutboxQueue = new OrderOutboxQueue();
export default orderOutboxQueue;

