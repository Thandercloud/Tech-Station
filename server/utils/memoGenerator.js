import { SettingsRepo } from '../repositories/supabaseRepo.js';

/**
 * Atomically generates the next unique Memo Serial Number via Supabase RPC.
 * Format: TS-2026-000001
 */
export async function generateMemoSerial() {
  const currentYear = new Date().getFullYear();
  const seq = await SettingsRepo.nextMemoSequence();
  const paddedSeq = String(seq || 1).padStart(6, '0');
  return `TS-${currentYear}-${paddedSeq}`;
}

/**
 * Generates a unique, customer-friendly Order ID
 * Format: TS-2026-XXXXX
 */
export function generateOrderId() {
  const currentYear = new Date().getFullYear();
  const randomChars = Math.random().toString(36).substring(2, 7).toUpperCase();
  const timestampPart = Date.now().toString().slice(-4);
  return `TS-${currentYear}-${randomChars}${timestampPart}`;
}
