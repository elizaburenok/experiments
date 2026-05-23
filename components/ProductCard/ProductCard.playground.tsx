import { ProductCard } from '@/components/ProductCard/ProductCard.tsx'

import playgroundStyles from './ProductCard.playground.module.css'

/** Playground for the Figma product card (node 102:12353). */
export function ProductCardPlayground() {
  return (
    <main className={playgroundStyles.root}>
      <ProductCard />

      <header className={playgroundStyles.header}>
        <h1 className={playgroundStyles.title}>Product card</h1>
      </header>
    </main>
  )
}
