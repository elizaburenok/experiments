import { CardBurn } from '@/components/CardBurn/CardBurn.tsx'

import playgroundStyles from './CardBurn.playground.module.css'

/** Playground for the card burn-away animation prototype. */
export function CardBurnPlayground() {
  return (
    <main className={playgroundStyles.root}>
      <CardBurn />

      <header className={playgroundStyles.header}>
        <h1 className={playgroundStyles.title}>Card burn</h1>
        <p className={playgroundStyles.subtitle}>
          Прототип: карточка с анимацией сгорания. Реализация — впереди.
        </p>
      </header>
    </main>
  )
}
