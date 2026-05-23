import { BankCard } from '@/components/BankCard/BankCard.tsx'

import playgroundStyles from './BankCard.playground.module.css'

/**
 * Interactive demo: the card tracks pointer position (Aceternity-style spotlight).
 */
export function BankCardPlayground() {
  return (
    <main className={playgroundStyles.root}>
      <BankCard />

      <header className={playgroundStyles.header}>
        <h1 className={playgroundStyles.title}>Card spotlight</h1>
      </header>
    </main>
  )
}
