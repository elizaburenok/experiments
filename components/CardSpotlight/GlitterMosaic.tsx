import {
  useEffect,
  useRef,
  type MutableRefObject,
  type ReactElement,
  type RefObject,
} from 'react'

import mosaicStyles from './GlitterMosaic.module.css'

const MOSAIC_COLOR_VARS = [
  '--color-mosaic-accent-deep-violet',
  '--color-mosaic-accent-indigo',
  '--color-mosaic-accent-periwinkle',
  '--color-mosaic-accent-lilac',
  '--color-mosaic-accent-magenta',
] as const

type GlitterMosaicProps = {
  enabled: boolean
  hoverClockStartMs: number
  cursorRef: MutableRefObject<{ x: number; y: number } | null>
  containerRef: RefObject<HTMLDivElement | null>
}

function clamp01(value: number): number {
  if (value <= 0) return 0
  if (value >= 1) return 1
  return value
}

function smoothstep01(t: number): number {
  const x = clamp01(t)
  return x * x * (3 - 2 * x)
}

/**
 * Normalized distance: 0 at center, 1 at boundary; feather in the same metric
 * (featherNorm = feather_px / reference_radius).
 */
function metricEdgeFactor(normalizedDist: number, featherNorm: number): number {
  if (normalizedDist >= 1) return 0
  if (featherNorm <= 0) return 1
  const inner = Math.max(0, 1 - featherNorm)
  if (normalizedDist <= inner) return 1
  const span = Math.max(1 - inner, 1e-6)
  const t = (normalizedDist - inner) / span
  return 1 - smoothstep01(t)
}

/**
 * Liquid silhouette: stretched ellipse along smoothed pointer velocity + wavy edge.
 * Returns normalized distance (0 = focus, 1 = nominal boundary).
 */
function liquidNormalizedDistance(
  dx: number,
  dy: number,
  smVx: number,
  smVy: number,
  baseR: number,
  nowMs: number,
  stretchMax: number,
  wobbleAmp: number,
): number {
  const speed = Math.hypot(smVx, smVy)
  const ρ = Math.hypot(dx, dy)

  const t1 = nowMs * 0.0011
  const t2 = nowMs * 0.00165

  if (speed < 0.035) {
    const θ = Math.atan2(dy, dx)
    const w =
      1 +
      wobbleAmp *
        (0.55 * Math.sin(2 * θ + t1) +
          0.35 * Math.sin(5 * θ - t2) +
          0.1 * Math.sin(8 * θ + t1 * 0.45))
    return ρ / Math.max(baseR * w, 1e-6)
  }

  const th = Math.atan2(smVy, smVx)
  const c = Math.cos(-th)
  const s = Math.sin(-th)
  const px = dx * c + dy * s
  const py = -dx * s + dy * c

  const glide = clamp01(speed * 0.42)
  const stretch = 1 + glide * stretchMax
  const φ = Math.atan2(py, px)
  const wa =
    1 +
    wobbleAmp *
      (0.52 * Math.sin(2 * φ + t1) +
        0.33 * Math.sin(5 * φ - t2) +
        0.15 * Math.sin(8 * φ + t1 * 0.4))
  const wb =
    1 +
    wobbleAmp *
      (0.48 * Math.cos(3 * φ - t1) +
        0.32 * Math.sin(6 * φ + t2 * 0.55) +
        0.2 * Math.sin(4 * φ + t1))

  const a = baseR * stretch * wa
  const b = (baseR / Math.sqrt(stretch)) * wb

  return Math.hypot(px / Math.max(a, 1e-6), py / Math.max(b, 1e-6))
}

function parseRgb(css: string): [number, number, number, number] {
  const trimmed = css.trim()
  const inner = trimmed.match(/^rgba?\(([\s\S]+)\)$/i)?.[1]
  if (!inner) return [0, 0, 0, 0]

  if (inner.includes(',')) {
    const parts = inner.split(',').map((chunk) => parseFloat(chunk.trim()))
    return [parts[0], parts[1], parts[2], parts[3] ?? 1]
  }

  const [main, slashA] = inner.split(/\s*\/\s*/)
  const channels = main.trim().split(/\s+/).map((s) => parseFloat(s))
  const alpha =
    slashA !== undefined ? parseFloat(slashA.trim().replace(',', '')) : 1
  return [
    channels[0],
    channels[1],
    channels[2],
    Number.isFinite(alpha) ? alpha : 1,
  ]
}

function parsePx(value: string, fallback: number): number {
  const n = parseFloat(value)
  return Number.isFinite(n) ? n : fallback
}

function parseDurationMs(raw: string, fallback: number): number {
  const n = parseFloat(raw)
  return Number.isFinite(n) ? n : fallback
}

/**
 * Distance along the diagonal from the cursor toward the far card corner
 * (0 at cursor, grows toward that corner). Tiles behind the cursor get <= 0 and reveal first.
 */
function diagonalRevealProjection(
  cursorX: number,
  cursorY: number,
  cardW: number,
  cardH: number,
  cellCx: number,
  cellCy: number,
): number {
  const farX = cursorX < cardW * 0.5 ? cardW : 0
  const farY = cursorY < cardH * 0.5 ? cardH : 0
  const dx = farX - cursorX
  const dy = farY - cursorY
  const len = Math.hypot(dx, dy)
  if (len < 1e-6) return 0
  const ux = dx / len
  const uy = dy / len
  return (cellCx - cursorX) * ux + (cellCy - cursorY) * uy
}

export function GlitterMosaic({
  enabled,
  hoverClockStartMs,
  cursorRef,
  containerRef,
}: GlitterMosaicProps): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!enabled) return

    const canvasEl = canvasRef.current
    const hostEl = containerRef.current
    if (!canvasEl || !hostEl) return

    const ctx = canvasEl.getContext('2d')
    if (!ctx) return

    const cardHostEl: HTMLDivElement = hostEl
    const canvasElt: HTMLCanvasElement = canvasEl
    const drawCtx: CanvasRenderingContext2D = ctx

    type CellState = {
      ci: number
      p1: number
      p2: number
      fq1: number
      fq2: number
    }

    let palette: Array<[number, number, number, number]> = []
    let cells: CellState[] = []
    let wCss = 0
    let hCss = 0
    let cols = 0
    let rows = 0
    let stridePx = 9
    let cellPx = 8

    let phase2DelayMs = 340
    let staggerMs = 11
    let tileRevealMs = 115
    let mosaicOuterR = 96
    let mosaicFeatherPx = 32
    let liquidStretchMax = 0.48
    let liquidWobbleAmp = 0.13
    /** Same clock origin as spotlight crossfade (`performance.now()` on mouseenter). */
    let hoverT0 = hoverClockStartMs

    function readMotionTokens(cs: CSSStyleDeclaration) {
      phase2DelayMs = parseDurationMs(
        cs.getPropertyValue('--motion-card-phase2-entry-delay-ms').trim(),
        340,
      )
      staggerMs = parseDurationMs(
        cs.getPropertyValue('--motion-mosaic-diagonal-stagger-ms').trim(),
        11,
      )
      tileRevealMs = parseDurationMs(
        cs.getPropertyValue('--motion-mosaic-tile-reveal-ms').trim(),
        115,
      )

      mosaicOuterR = parsePx(
        cs.getPropertyValue('--dimension-mosaic-cursor-radius').trim(),
        96,
      )
      mosaicFeatherPx = parsePx(
        cs.getPropertyValue('--dimension-mosaic-edge-feather-px').trim(),
        32,
      )

      const rawStretch = cs
        .getPropertyValue('--ratio-mosaic-liquid-stretch-max')
        .trim()
      const sf = parseFloat(rawStretch)
      liquidStretchMax = Number.isFinite(sf) ? sf : 0.48

      const rawWob = cs.getPropertyValue('--ratio-mosaic-liquid-wobble').trim()
      const wf = parseFloat(rawWob)
      liquidWobbleAmp = Number.isFinite(wf) ? wf : 0.13

    }

    function populateCellStates(cs: CSSStyleDeclaration) {
      const rawMin = cs.getPropertyValue('--duration-mosaic-twinkle-min-ms')
      const rawMax = cs.getPropertyValue('--duration-mosaic-twinkle-max-ms')
      const twMinMs = parseDurationMs(rawMin.trim(), 620)
      const twMaxMs = parseDurationMs(rawMax.trim(), 3400)

      const span = Math.max(twMaxMs - twMinMs, 1)

      const rng = (): number => Math.random()

      palette = MOSAIC_COLOR_VARS.map((token) =>
        parseRgb(cs.getPropertyValue(token).trim()),
      )

      cells = []
      const count = cols * rows
      for (let idx = 0; idx < count; idx++) {
        const periodMs1 = twMinMs + rng() * span
        const periodMs2 = twMinMs + rng() * span
        cells.push({
          ci: palette.length === 0 ? 0 : Math.floor(rng() * palette.length),
          p1: rng() * Math.PI * 2,
          p2: rng() * Math.PI * 2,
          fq1: (Math.PI * 2) / periodMs1,
          fq2:
            ((Math.PI * 2) / Math.max(periodMs2, 1)) *
            (0.58 + rng() * 1.62),
        })
      }
    }

    function rebuildForSize(cssWidth: number, cssHeight: number) {
      const cs = getComputedStyle(cardHostEl)
      readMotionTokens(cs)

      const gapPxParsed = parsePx(
        cs.getPropertyValue('--dimension-mosaic-cell-gap').trim(),
        1,
      )
      cellPx = parsePx(
        cs.getPropertyValue('--dimension-mosaic-cell-size').trim(),
        8,
      )
      stridePx = cellPx + gapPxParsed

      cols = Math.max(1, Math.ceil(cssWidth / stridePx))
      rows = Math.max(1, Math.ceil(cssHeight / stridePx))

      populateCellStates(cs)
    }

    function resizeCssBox() {
      const rect = cardHostEl.getBoundingClientRect()
      const width = Math.max(1, rect.width)
      const height = Math.max(1, rect.height)

      const dpr = Math.min(globalThis.devicePixelRatio ?? 1, 2.5)

      canvasElt.width = Math.round(width * dpr)
      canvasElt.height = Math.round(height * dpr)
      canvasElt.style.width = `${width}px`
      canvasElt.style.height = `${height}px`

      drawCtx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const resized = width !== wCss || height !== hCss || !cells.length

      if (resized || !cells.length) {
        wCss = width
        hCss = height
        rebuildForSize(width, height)
      } else {
        const cs = getComputedStyle(cardHostEl)
        readMotionTokens(cs)
      }
    }

    hoverT0 = hoverClockStartMs

    let rafId = 0

    const ro = new ResizeObserver(() => {
      resizeCssBox()
    })
    ro.observe(cardHostEl)
    resizeCssBox()

    let prevCursorX = 0
    let prevCursorY = 0
    let prevTimeMs = 0
    let smVx = 0
    let smVy = 0
    let velocityPrimed = false

    function frame(nowMs: number) {
      const cursor = cursorRef.current
      if (!cursor || !cells.length || !cols || !rows || !palette.length) {
        rafId = requestAnimationFrame(frame)
        return
      }

      drawCtx.clearRect(0, 0, wCss, hCss)

      if (!velocityPrimed) {
        prevCursorX = cursor.x
        prevCursorY = cursor.y
        prevTimeMs = nowMs
        smVx = 0
        smVy = 0
        velocityPrimed = true
      } else {
        const dtMs = Math.min(64, Math.max(1, nowMs - prevTimeMs))
        const instVx = (cursor.x - prevCursorX) / dtMs
        const instVy = (cursor.y - prevCursorY) / dtMs
        const cap = 14
        const icX = Math.max(-cap, Math.min(cap, instVx))
        const icY = Math.max(-cap, Math.min(cap, instVy))
        smVx = smVx * 0.8 + icX * 0.2
        smVy = smVy * 0.8 + icY * 0.2
        prevCursorX = cursor.x
        prevCursorY = cursor.y
        prevTimeMs = nowMs
      }

      const featherNorm = mosaicFeatherPx / Math.max(mosaicOuterR, 1e-6)
      const cullR =
        mosaicOuterR *
        (1 + liquidStretchMax + liquidWobbleAmp * 2.5 + 0.4)

      const elapsed = nowMs - hoverT0

      let idx = 0
      for (let r = 0; r < rows; r++) {
        const yBase = Math.floor(r * stridePx)
        for (let c = 0; c < cols; c++) {
          const cell = cells[idx]
          const xBase = Math.floor(c * stridePx)

          idx++

          const cx = xBase + cellPx * 0.5
          const cy = yBase + cellPx * 0.5
          const dx = cx - cursor.x
          const dy = cy - cursor.y
          const dist = Math.hypot(dx, dy)
          if (dist > cullR) continue

          const m = liquidNormalizedDistance(
            dx,
            dy,
            smVx,
            smVy,
            mosaicOuterR,
            nowMs,
            liquidStretchMax,
            liquidWobbleAmp,
          )
          const edgeSoft = metricEdgeFactor(m, featherNorm)
          if (edgeSoft <= 0) continue

          let revealRamp = 0
          if (elapsed >= phase2DelayMs) {
            const projection = diagonalRevealProjection(
              cursor.x,
              cursor.y,
              wCss,
              hCss,
              cx,
              cy,
            )
            const alongWave = Math.max(0, projection)
            const stagger = (alongWave / stridePx) * staggerMs
            const localElapsed = elapsed - phase2DelayMs - stagger
            revealRamp =
              clamp01(localElapsed <= 0 ? 0 : localElapsed / tileRevealMs)
          }

          const t = nowMs + cell.p2 * 8
          const wave =
            (0.5 + 0.5 * Math.sin(t * cell.fq1 * 1.05 + cell.p1)) *
            (0.5 +
              0.5 * Math.sin(t * cell.fq2 * 1.07 + cell.p2 * 1.93))
          const eased = Math.pow(clamp01(wave), 0.72)
          const shimmer = 0.07 + 0.93 * eased

          const chroma = palette[cell.ci]
          if (!chroma) continue
          const [pr, pg, pb, chromaAlpha] = chroma
          drawCtx.fillStyle = `rgb(${pr} ${pg} ${pb} / ${chromaAlpha * revealRamp * shimmer * edgeSoft})`

          drawCtx.fillRect(xBase, yBase, cellPx, cellPx)
        }
      }

      rafId = requestAnimationFrame(frame)
    }

    rafId = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
    }
     
  }, [enabled, hoverClockStartMs, containerRef, cursorRef])

  return <canvas ref={canvasRef} className={mosaicStyles.canvas} aria-hidden />
}
