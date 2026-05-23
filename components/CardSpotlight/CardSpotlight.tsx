import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MutableRefObject,
  type MouseEventHandler,
} from 'react'
import type { ReactNode } from 'react'

import { usePrefersReducedMotion } from '@/src/hooks/usePrefersReducedMotion.ts'

import { GlitterMosaic } from './GlitterMosaic.tsx'
import styles from './CardSpotlight.module.css'

export type CardSpotlightProps = {
  children: ReactNode
  className?: string
  /** Preset hook (placeholder for future tweaks). */
  variant?: 'default' | 'bankCard'
  /** Renders beneath effects (fills, gradients). */
  surface?: ReactNode
  /** Overrides `--dimension-card-spotlight-cursor-radius` (defaults to token ≈300px). */
  spotlightRadiusPx?: number
}

/** Parses `630ms`-style durations from inherited CSS vars. */
function parseDurationCss(raw: string, fallback: number): number {
  const n = parseFloat(raw)
  return Number.isFinite(n) ? n : fallback
}

/** Reads `--angle-card-tilt-max` (e.g. `8deg`) for cursor tilt. */
function readMaxTiltDegrees(shell: HTMLElement): number {
  const raw = getComputedStyle(shell)
    .getPropertyValue('--angle-card-tilt-max')
    .trim()
  const n = parseFloat(raw)
  return Number.isFinite(n) ? n : 8
}

function readMotionTiming(shell: HTMLElement) {
  const cs = getComputedStyle(shell)
  return {
    phase2DelayMs: parseDurationCss(
      cs.getPropertyValue('--motion-card-phase2-entry-delay-ms').trim(),
      340,
    ),
    crossfadeMs: parseDurationCss(
      cs.getPropertyValue('--motion-card-spotlight-mosaic-crossfade-ms').trim(),
      260,
    ),
    fadeOutMs: cs.getPropertyValue('--motion-spotlight-fade-duration').trim(),
  }
}

export function CardSpotlight({
  children,
  className,
  variant = 'default',
  surface,
  spotlightRadiusPx,
}: CardSpotlightProps) {
  const prefersReducedMotion = usePrefersReducedMotion()
  const cardRef = useRef<HTMLDivElement>(null)
  const spotlightLayerRef = useRef<HTMLDivElement>(null)

  /** Pointer session: `null` outside the card → phases reset next enter. */
  const [interaction, setInteraction] = useState<{ t0: number } | null>(null)
  /** Cursor position for radial center (instant follow; last position kept briefly on leave fade). */
  const [cursorSpot, setCursorSpot] = useState<{ x: number; y: number } | null>(
    null,
  )
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 })

  /** Latest cursor for mosaic clip (avoid React re-render in canvas loop). */
  const mosaicCursorRef: MutableRefObject<{ x: number; y: number } | null> =
    useRef(null)

  const pointerInsideRef = useRef(false)
  pointerInsideRef.current = interaction !== null

  const updateCursor = useCallback((clientX: number, clientY: number) => {
    const el = cardRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top
    mosaicCursorRef.current = { x, y }
    setCursorSpot({ x, y })
    const maxDeg = readMaxTiltDegrees(el)
    const nx = (x / rect.width) * 2 - 1
    const ny = (y / rect.height) * 2 - 1
    setTilt({ rx: -ny * maxDeg, ry: nx * maxDeg })
  }, [])

  const onMouseMove: MouseEventHandler<HTMLDivElement> = useCallback(
    (event) => {
      updateCursor(event.clientX, event.clientY)
    },
    [updateCursor],
  )

  const onMouseLeave = useCallback(() => {
    setInteraction(null)
    mosaicCursorRef.current = null
    setTilt({ rx: 0, ry: 0 })
  }, [])

  const onMouseEnter: MouseEventHandler<HTMLDivElement> = useCallback(
    (event) => {
      updateCursor(event.clientX, event.clientY)
      setInteraction({ t0: performance.now() })
    },
    [updateCursor],
  )

  const frameInlineStyle: CSSProperties | undefined =
    spotlightRadiusPx !== undefined
      ? ({
          ['--dimension-card-spotlight-cursor-radius']: `${spotlightRadiusPx}px`,
        } as CSSProperties)
      : undefined

  const mosaicOverlayStyle: CSSProperties = {
    opacity: interaction ? 1 : 0,
  }

  /** Bank-card face: flattened + split layers so typography always composites above effects. */
  const omitBankTilt = variant === 'bankCard'

  const backingBankClassName = [styles.bankEffectsBacking, className]
    .filter(Boolean)
    .join(' ')

  const frameMergedInteractiveClassName = [
    styles.frame,
    !omitBankTilt ? styles.frameTilt : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const spotlightBackground =
    cursorSpot !== null
      ? `radial-gradient(var(--dimension-card-spotlight-cursor-radius) circle at ${cursorSpot.x}px ${cursorSpot.y}px, var(--color-card-spotlight-phase1-center) 0%, transparent var(--gradient-card-spotlight-phase1-fade-stop))`
      : ''

  /** Phase 1 + crossfade: spotlight layer opacity multiplier (instant follow via background). */
  useEffect(() => {
    const shell = cardRef.current
    if (!shell) return

    if (!interaction) {
      const node = spotlightLayerRef.current
      if (node) {
        const { fadeOutMs } = readMotionTiming(shell)
        node.style.transition = `opacity ${fadeOutMs || '300ms'} ease`
        node.style.opacity = '0'
      }
      return
    }

    const timing = readMotionTiming(shell)

    let rafId = 0
    let aborted = false

    const enterNode = spotlightLayerRef.current
    if (enterNode) {
      enterNode.style.transition = 'none'
      enterNode.style.opacity = '1'
    }

    const hoverT0 = interaction.t0

    function tick(now: number) {
      if (aborted || !pointerInsideRef.current) return
      const node = spotlightLayerRef.current
      if (!node) return
      let mult = 1
      const elapsed = now - hoverT0

      if (elapsed >= timing.phase2DelayMs) {
        const u = elapsed - timing.phase2DelayMs
        if (u >= timing.crossfadeMs) mult = 0
        else mult = 1 - u / timing.crossfadeMs
      }

      node.style.opacity = String(mult)

      const stillCrossfading =
        elapsed < timing.phase2DelayMs + timing.crossfadeMs + 24
      if (stillCrossfading && pointerInsideRef.current) {
        rafId = requestAnimationFrame(tick)
      } else {
        node.style.opacity = '0'
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      aborted = true
      cancelAnimationFrame(rafId)
    }
  }, [interaction])

  const surfacePane =
    surface != null ? (
      <div className={styles.surface} aria-hidden>
        {surface}
      </div>
    ) : null

  const reducedFrameClassNameDefault = [
    styles.frame,
    className,
  ]
    .filter(Boolean)
    .join(' ')

  if (prefersReducedMotion) {
    if (omitBankTilt) {
      return (
        <div className={`${styles.shellFlat} ${styles.bankCardFaceRoot}`}>
          <div className={backingBankClassName} style={frameInlineStyle}>
            {surfacePane}
            <div className={styles.spotlightReduced} aria-hidden="true" />
          </div>
          <div className={styles.contentSplit}>{children}</div>
        </div>
      )
    }

    return (
      <div className={styles.shellFlat}>
        <div className={reducedFrameClassNameDefault} style={frameInlineStyle}>
          {surfacePane}
          <div className={styles.spotlightReduced} aria-hidden="true" />
          <div className={styles.content}>{children}</div>
        </div>
      </div>
    )
  }

  const hoverClockMs = interaction?.t0 ?? 0

  const frameMotionInteractiveStyle = omitBankTilt
    ? ({
        ...frameInlineStyle,
        '--card-tilt-rx-deg': '0',
        '--card-tilt-ry-deg': '0',
      } as CSSProperties)
    : ({
        ...frameInlineStyle,
        transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        '--card-tilt-rx-deg': String(tilt.rx),
        '--card-tilt-ry-deg': String(tilt.ry),
      } as CSSProperties)

  if (omitBankTilt) {
    return (
      <div
        ref={cardRef}
        className={`${styles.shellFlat} ${styles.bankCardFaceRoot}`}
        onMouseEnter={onMouseEnter}
        onMouseMove={onMouseMove}
        onMouseLeave={onMouseLeave}
      >
        <div
          className={backingBankClassName}
          style={frameMotionInteractiveStyle}
        >
          <div className={styles.effectsClip} aria-hidden>
            {surfacePane}
            <div
              aria-hidden="true"
              ref={spotlightLayerRef}
              className={styles.spotlight}
              style={{
                background: spotlightBackground || undefined,
              }}
            />
            <div
              aria-hidden="true"
              className={styles.mosaicOverlay}
              style={mosaicOverlayStyle}
            >
              <GlitterMosaic
                enabled={Boolean(interaction)}
                hoverClockStartMs={hoverClockMs}
                cursorRef={mosaicCursorRef}
                containerRef={cardRef}
              />
            </div>
          </div>
        </div>
        <div className={styles.contentSplit}>{children}</div>
      </div>
    )
  }

  return (
    <div
      ref={cardRef}
      className={styles.perspectiveShell}
      onMouseEnter={onMouseEnter}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
    >
      <div
        className={frameMergedInteractiveClassName}
        style={frameMotionInteractiveStyle}
      >
        <div className={styles.effectsClip} aria-hidden>
          {surfacePane}
          <div
            aria-hidden="true"
            ref={spotlightLayerRef}
            className={styles.spotlight}
            style={{
              background: spotlightBackground || undefined,
            }}
          />
          <div
            aria-hidden="true"
            className={styles.mosaicOverlay}
            style={mosaicOverlayStyle}
          >
            <GlitterMosaic
              enabled={Boolean(interaction)}
              hoverClockStartMs={hoverClockMs}
              cursorRef={mosaicCursorRef}
              containerRef={cardRef}
            />
          </div>
        </div>
        <div className={styles.content}>{children}</div>
      </div>
    </div>
  )
}
