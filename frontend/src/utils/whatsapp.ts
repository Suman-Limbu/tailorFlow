import { formatCurrency } from './currency';

const NEPAL_MOBILE_REGEX = /^9[678]\d{8}$/;

/**
 * Formats a Nepali mobile phone number into international WhatsApp format (977XXXXXXXXXX)
 * without a leading '+' sign.
 *
 * Supported input examples:
 * - "9841234567" -> "9779841234567"
 * - "09841234567" -> "9779841234567"
 * - "+977 984-123-4567" -> "9779841234567"
 * - "009779841234567" -> "9779841234567"
 * - "9779841234567" -> "9779841234567"
 * - "+97709841234567" -> "9779841234567"
 *
 * Returns null if the number is missing, non-Nepali, or not a valid 10-digit Nepal mobile number.
 */
export function formatNepalPhoneForWhatsApp(
  rawPhone: string | null | undefined
): string | null {
  if (!rawPhone || typeof rawPhone !== 'string') {
    return null;
  }

  // Remove common visual separators while keeping '+' intact for prefix detection
  const compact = rawPhone.trim().replace(/[\s\-().]/g, '');
  if (!compact) {
    return null;
  }

  let national = compact;

  if (compact.startsWith('+')) {
    if (!compact.startsWith('+977')) {
      return null;
    }
    national = compact.slice(4);
  } else if (compact.startsWith('00')) {
    if (!compact.startsWith('00977')) {
      return null;
    }
    national = compact.slice(5);
  } else if (compact.startsWith('977') && compact.length > 10) {
    national = compact.slice(3);
  }

  // Strip at most one leading trunk zero (e.g. 09841234567 or +97709841234567)
  if (national.startsWith('0')) {
    national = national.slice(1);
  }

  if (!NEPAL_MOBILE_REGEX.test(national)) {
    return null;
  }

  return `977${national}`;
}

export interface BuildWhatsAppOrderCompletedUrlParams {
  phone: string | null | undefined;
  customerName: string;
  orderNumber: string;
  balanceDue?: number;
}

/**
 * Builds a WhatsApp click-to-chat URL (https://wa.me/<phone>?text=<encoded>)
 * for notifying a walk-in customer that their completed order is ready for pickup.
 * Returns null if the customer's phone is not a valid Nepal mobile number.
 */
export function buildWhatsAppOrderCompletedUrl({
  phone,
  customerName,
  orderNumber,
  balanceDue,
}: BuildWhatsAppOrderCompletedUrlParams): string | null {
  const formattedPhone = formatNepalPhoneForWhatsApp(phone);
  if (!formattedPhone) {
    return null;
  }

  const cleanName = customerName.trim() || 'Customer';
  const lines = [
    `Namaste ${cleanName},`,
    `Your tailoring order #${orderNumber} is completed and ready for pickup.`,
  ];

  if (typeof balanceDue === 'number' && Number.isFinite(balanceDue) && balanceDue > 0) {
    lines.push(`Remaining balance: ${formatCurrency(balanceDue)}.`);
  }

  lines.push('Thank you for choosing TailorFlow!');

  const encodedMessage = encodeURIComponent(lines.join('\n'));
  return `https://wa.me/${formattedPhone}?text=${encodedMessage}`;
}
