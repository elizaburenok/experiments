import { CardSpotlight } from '@/components/CardSpotlight'

import mastercardMarkUrl from './assets/mastercard-mark.svg'
import tochkaBankWordmarkUrl from './assets/tochka-bank-wordmark.svg'

import styles from './BankCard.module.css'

export type BankCardProps = {
  /** Additional class on outer shell (radius + elevation). Spotlight stays inside. */
  className?: string
}

function MastercardBadge() {
  return (
    <div className={styles.mastercard}>
      <img
        alt=""
        className={styles.mastercardLogo}
        src={mastercardMarkUrl}
        draggable={false}
      />
    </div>
  )
}

export function BankCard({ className }: BankCardProps) {
  return (
    <div className={className ? `${styles.root} ${className}` : styles.root}>
      <CardSpotlight
        variant="bankCard"
        className={styles.spotlightWrap}
        surface={<div className={styles.sheet} aria-hidden />}
      >
        <div className={styles.logoBlock}>
          <img
            alt="Точка банк"
            className={styles.logo}
            src={tochkaBankWordmarkUrl}
            draggable={false}
          />
        </div>

        <footer className={styles.footer}>
          <div className={styles.dataCol}>
            <p className={styles.titleText}>Burenok E</p>
            <div className={styles.descriptionRow}>
              <p className={styles.detailText}>• • • •</p>
              <p className={styles.detailText}>0000</p>
            </div>
          </div>
          <MastercardBadge />
        </footer>
      </CardSpotlight>
    </div>
  )
}
