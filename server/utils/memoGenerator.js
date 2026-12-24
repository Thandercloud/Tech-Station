import Settings from '../models/Settings.js';

/**
 * Atomically generates the next unique Memo Serial Number
 * Format: TS-2026-000001
 */
export async function generateMemoSerial() {
  const currentYear = new Date().getFullYear();

  // Find and atomically increment lastMemoSequence
  let settings = await Settings.findOneAndUpdate(
    {},
    { $inc: { lastMemoSequence: 1 } },
    { new: true, upsert: true }
  );

  const seq = settings.lastMemoSequence || 1;
  const paddedSeq = String(seq).padStart(6, '0');
  return `TS-${currentYear}-${paddedSeq}`;
}

/**
 * Generates a unique, customer-friendly Order ID
 * Format: TS-ORD-XXXXX
 */
export function generateOrderId() {
  const currentYear = new Date().getFullYear();
  const randomChars = Math.random().toString(36).substring(2, 7).toUpperCase();
  const timestampPart = Date.now().toString().slice(-4);
  return `TS-${currentYear}-${randomChars}${timestampPart}`;
}

