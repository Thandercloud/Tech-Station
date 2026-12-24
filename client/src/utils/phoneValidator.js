/**
 * Tech Station Bangladesh Phone Number Validation and Normalization Utility (Client-side)
 */

export function normalizeBDPhone(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (/[a-zA-Z]/.test(trimmed)) return '';

  let digits = trimmed.replace(/[^0-9]/g, '');
  if (digits.startsWith('880')) {
    digits = digits.substring(2);
  } else if (digits.startsWith('88')) {
    digits = digits.substring(2);
  }

  if (digits.length === 10 && digits.startsWith('1')) {
    digits = '0' + digits;
  }

  return digits;
}

export function isValidBDPhone(raw) {
  if (!raw || typeof raw !== 'string') return false;
  if (/[a-zA-Z]/.test(raw)) return false;

  const normalized = normalizeBDPhone(raw);
  if (!normalized) return false;

  const bdMobileRegex = /^01[3-9]\d{8}$/;
  return bdMobileRegex.test(normalized);
}

export function isValidImoPhone(raw) {
  if (!raw || typeof raw !== 'string' || !raw.trim()) return true;
  const trimmed = raw.trim();
  if (/[a-zA-Z]/.test(trimmed)) return false;
  const digits = trimmed.replace(/[^0-9]/g, '');
  if (digits.length === 11 && digits.startsWith('01')) {
    return isValidBDPhone(trimmed);
  }
  return digits.length >= 8 && digits.length <= 15;
}

