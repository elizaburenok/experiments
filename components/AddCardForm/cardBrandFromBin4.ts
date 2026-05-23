/** Payment network inferred from the first four digits only (prototype heuristics). */
export type DetectedCardBrand =
  | 'visa'
  | 'mastercard'
  | 'mir'
  | 'amex'
  | 'unionpay'

/**
 * Requires at least 4 digits (`0`–`9`); ignores non-digits when the caller passes the raw PAN string.
 */
export function getCardBrandFromBin4(panDigits: string): DetectedCardBrand | null {
  const d = panDigits.replace(/\D/g, '')
  if (d.length < 4) {
    return null
  }

  const four = d.slice(0, 4)
  const n = Number(four)
  const firstTwo = Number(four.slice(0, 2))

  if (four[0] === '4') {
    return 'visa'
  }

  if (n >= 3400 && n <= 3499) {
    return 'amex'
  }
  if (n >= 3700 && n <= 3799) {
    return 'amex'
  }

  if (firstTwo >= 51 && firstTwo <= 55) {
    return 'mastercard'
  }
  if (n >= 2221 && n <= 2720) {
    return 'mastercard'
  }

  /** MIR issuance range commonly cited as 2200–2204. */
  if (n >= 2200 && n <= 2204) {
    return 'mir'
  }

  if (firstTwo === 62) {
    return 'unionpay'
  }

  return null
}

const CARD_BRAND_DISPLAY: Record<DetectedCardBrand, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  mir: 'Мир',
  amex: 'American Express',
  unionpay: 'UnionPay',
}

/** Human-readable payment network name for card labeling (from PAN / BIN heuristics). */
export function getCardBrandDisplayName(brand: DetectedCardBrand | null): string {
  if (!brand) {
    return 'Card'
  }
  return CARD_BRAND_DISPLAY[brand]
}
