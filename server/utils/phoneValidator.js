/**
 * Tech Station Bangladesh Phone Number Validation and Normalization Utility
 */

/**
 * Normalizes a raw phone number input into local 11-digit format: 01XXXXXXXXX
 * Returns normalized string, or null if input contains letters or invalid characters
 */
export function normalizeBDPhone(raw) {
  if (!raw || typeof raw !== 'string') return null;

  const trimmed = raw.trim();
  // Reject letters and alphabetical characters immediately
  if (/[a-zA-Z]/.test(trimmed)) {
    return null;
  }

  // Strip all non-digit characters except leading plus if any
  let digits = trimmed.replace(/[^0-9]/g, '');

  // Handle +880 or 880 prefix
  if (digits.startsWith('880')) {
    digits = digits.substring(2); // removes '88', leaves '01...'
  } else if (digits.startsWith('88')) {
    digits = digits.substring(2);
  }

  // Ensure leading 0 if 10 digits starting with 1
  if (digits.length === 10 && digits.startsWith('1')) {
    digits = '0' + digits;
  }

  return digits;
}

/**
 * Validates whether the given string is a valid Bangladesh mobile number:
 * - Exactly 11 digits
 * - Begins with 01
 * - Followed by 3, 4, 5, 6, 7, 8, or 9 (operator prefixes 013-019)
 */
export function isValidBDPhone(raw) {
  if (!raw || typeof raw !== 'string') return false;

  // Reject letters
  if (/[a-zA-Z]/.test(raw)) return false;

  const normalized = normalizeBDPhone(raw);
  if (!normalized) return false;

  // Must be exactly 11 digits and match valid BD operator prefixes
  const bdMobileRegex = /^01[3-9]\d{8}$/;
  return bdMobileRegex.test(normalized);
}

/**
 * Formats an 11-digit BD number to international format without plus: 8801XXXXXXXXX
 * Used for WhatsApp Cloud API calls
 */
export function formatBDPhoneInternational(raw) {
  const normalized = normalizeBDPhone(raw);
  if (!normalized || !isValidBDPhone(normalized)) return null;
  return '88' + normalized;
}

/**
 * Validates optional IMO number (allows BD mobile format or valid international phone format)
 */
export function isValidImoPhone(raw) {
  if (!raw || typeof raw !== 'string' || !raw.trim()) return true; // optional
  const trimmed = raw.trim();
  if (/[a-zA-Z]/.test(trimmed)) return false;
  // If it looks like a BD number, must be valid BD
  const digits = trimmed.replace(/[^0-9]/g, '');
  if (digits.length === 11 && digits.startsWith('01')) {
    return isValidBDPhone(trimmed);
  }
  // Otherwise must be valid international phone (8-15 digits)
  return digits.length >= 8 && digits.length <= 15;
}

