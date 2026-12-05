/**
 * Centralized Currency Formatter for TailorFlow (Nepal).
 * Formats numeric values to Nepali Rupees (रु) using South Asian / Nepali numbering grouping.
 * e.g., 1250 -> "रु 1,250.00", 150000 -> "रु 1,50,000.00"
 */

export interface FormatCurrencyOptions {
  /** If true, prefixes positive amounts with '+' */
  showSign?: boolean;
}

export function formatCurrency(
  amount: number | string | null | undefined,
  options?: FormatCurrencyOptions
): string {
  if (amount === null || amount === undefined) {
    return 'रु 0.00';
  }

  const num = typeof amount === 'number' ? amount : parseFloat(String(amount));
  if (isNaN(num) || !isFinite(num)) {
    return 'रु 0.00';
  }

  const isNegative = num < 0;
  const absNum = Math.abs(num);

  // en-IN locale implements standard South Asian / Nepali lakh & crore grouping (e.g., 1,00,000.00)
  const formattedNumber = absNum.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  if (isNegative) {
    return `-रु ${formattedNumber}`;
  }

  if (options?.showSign && num > 0) {
    return `+रु ${formattedNumber}`;
  }

  return `रु ${formattedNumber}`;
}
