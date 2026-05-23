import type { ReactNode } from 'react'

import styles from './AccountSummary.module.css'

type AccountSummaryAction = {
  label: string
  onClick?: () => void
}

export type AccountSummaryProps = {
  title: string
  balance: string
  cardCount: number
  sendAction?: AccountSummaryAction
  detailsAction?: AccountSummaryAction
  cardStack?: ReactNode
  overlayLayer?: ReactNode
  className?: string
  /** Appended to the card stack slot wrapper (e.g. layered animations). */
  stackSlotClassName?: string
  /** Appended to the account balance / actions panel shell. */
  panelShellClassName?: string
  /** Appended to the overlay wrapper (e.g. raise z-index above the panel during dialogs). */
  overlaySlotClassName?: string
}

function CardCountIcon() {
  return (
    <svg
      className={styles.cardCountIcon}
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="3.5"
        width="11"
        height="7"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M2 5.75H12"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg
      className={styles.plusIcon}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M8 3.5V12.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M3.5 8H12.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

function SendIcon() {
  return (
    <svg
      className={styles.sendIcon}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 8H13"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M9 4L13 8L9 12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function AccountSummary({
  title,
  balance,
  cardCount,
  sendAction = { label: 'Send' },
  detailsAction = { label: 'Add' },
  cardStack,
  overlayLayer,
  className,
  stackSlotClassName,
  panelShellClassName,
  overlaySlotClassName,
}: AccountSummaryProps) {
  const rootClassName = className ? `${styles.root} ${className}` : styles.root
  const cardCountLabel = `${cardCount} ${cardCount === 1 ? 'card' : 'cards'}`
  const stackSlotClass = stackSlotClassName
    ? `${styles.stackSlot} ${stackSlotClassName}`
    : styles.stackSlot
  const panelShellClass = panelShellClassName
    ? `${styles.panelShell} ${panelShellClassName}`
    : styles.panelShell
  const overlaySlotClass = overlaySlotClassName
    ? `${styles.overlayLayer} ${overlaySlotClassName}`
    : styles.overlayLayer

  return (
    <section className={rootClassName} aria-label={title}>
      {cardStack ? <div className={stackSlotClass}>{cardStack}</div> : null}
      {overlayLayer ? <div className={overlaySlotClass}>{overlayLayer}</div> : null}

      <div className={panelShellClass}>
        <div className={styles.panel}>
          <div className={styles.cornerShape} aria-hidden="true" />

          <p className={styles.title}>{title}</p>

          <div className={styles.balanceGroup}>
            <p className={styles.balance}>{balance}</p>
            <div className={styles.cardCount}>
              <CardCountIcon />
              <span>{cardCountLabel}</span>
            </div>
          </div>

          <div className={styles.actions}>
            <button
              className={`${styles.actionButton} ${styles.sendButton}`}
              type="button"
              onClick={sendAction.onClick}
            >
              <SendIcon />
              <span>{sendAction.label}</span>
            </button>
            <button
              className={`${styles.actionButton} ${styles.addButton}`}
              type="button"
              onClick={detailsAction.onClick}
            >
              <PlusIcon />
              <span>{detailsAction.label}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
