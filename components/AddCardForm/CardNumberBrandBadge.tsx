import type { DetectedCardBrand } from './cardBrandFromBin4'

import styles from './CardNumberBrandBadge.module.css'

type CardNumberBrandBadgeProps = {
  brand: DetectedCardBrand | null
}

/** Mastercard-style overlapping discs, clipped round. */
function MastercardMark() {
  return (
    <span className={styles.mcOverlap}>
      <span className={styles.mcCircleLeft} />
      <span className={styles.mcCircleRight} />
    </span>
  )
}

const brandTitles: Record<DetectedCardBrand, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  mir: 'Мир',
  amex: 'American Express',
  unionpay: 'UnionPay',
}

export function CardNumberBrandBadge({ brand }: CardNumberBrandBadgeProps) {
  if (!brand) {
    return null
  }

  return (
    <div
      key={brand}
      className={`${styles.badge} ${styles[`brand_${brand}`]}`}
      aria-hidden
      title={brandTitles[brand]}
    >
      {brand === 'visa' ? (
        <span className={styles.wordVisa}>VISA</span>
      ) : brand === 'mastercard' ? (
        <MastercardMark />
      ) : brand === 'mir' ? (
        <span className={styles.wordMir}>МИР</span>
      ) : brand === 'amex' ? (
        <span className={styles.wordAmex}>AMEX</span>
      ) : (
        <span className={styles.wordUnion}>UP</span>
      )}
    </div>
  )
}
