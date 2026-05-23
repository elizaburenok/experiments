import { CtaButton } from '@/components/CtaButton/CtaButton.tsx'

import playgroundStyles from './CtaButton.playground.module.css'

/** Playground for the CTA button morph animation. */
export function CtaButtonPlayground() {
  return (
    <main className={playgroundStyles.root}>
      <CtaButton />

      <header className={playgroundStyles.header}>
        <h1 className={playgroundStyles.title}>CTA button</h1>
        <p className={playgroundStyles.subtitle}>
          {'«Отправить» → RTL wave → spline → spinner → «Готово». Один SVG path, без fade и overlay.'}
        </p>
      </header>
    </main>
  )
}
