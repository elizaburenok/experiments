import styles from './CardBurn.module.css'

export type CardBurnProps = {
  className?: string
}

/**
 * Card with a burn-away animation (prototype scaffold — animation not implemented yet).
 */
export function CardBurn({ className }: CardBurnProps) {
  return (
    <div
      className={className ? `${styles.root} ${className}` : styles.root}
      aria-label="Card burn prototype"
    >
      <div className={styles.surface} />
    </div>
  )
}
