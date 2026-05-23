import productImageUrl from './assets/product-image.png'

import { ProductCardFlameBorder } from './ProductCardFlameBorder.tsx'
import styles from './ProductCard.module.css'

export type ProductCardProps = {
  className?: string
  price?: string
  description?: string
  imageSrc?: string
  imageAlt?: string
}

export function ProductCard({
  className,
  price = '23\u00a0100 ₽',
  description = 'Кофемашина Nespresso Inissia, электронное управление, бежевая',
  imageSrc = productImageUrl,
  imageAlt = '',
}: ProductCardProps) {
  return (
    <article
      className={className ? `${styles.root} ${className}` : styles.root}
    >
      <div className={styles.mediaShell}>
        <ProductCardFlameBorder />
        <div className={styles.mediaFrame}>
          <img
            alt={imageAlt}
            className={styles.mediaImage}
            src={imageSrc}
            draggable={false}
          />
        </div>
      </div>

      <div className={styles.textBlock}>
        <p className={styles.price}>{price}</p>
        <div className={styles.descriptionRow}>
          <p className={styles.description}>{description}</p>
        </div>
      </div>
    </article>
  )
}
