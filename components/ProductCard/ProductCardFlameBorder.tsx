import { useId } from 'react'

import { usePrefersReducedMotion } from '@/src/hooks/usePrefersReducedMotion.ts'

import styles from './ProductCardFlameBorder.module.css'

export type ProductCardFlameBorderProps = {
  borderRadius?: string
  className?: string
}

/** Card outline in viewBox units (matches --dimension-product-card-*). */
const VB_WIDTH = 320
const VB_HEIGHT = 380
const VB_RX = 32
const STROKE_INSET = 6

type FlameTongueConfig = {
  d: string
  delay: number
  duration: number
}

const FLAME_TONGUES: FlameTongueConfig[] = [
  {
    d: 'M 58 374 C 52 396 62 424 56 448 C 64 418 68 392 58 374',
    delay: 0,
    duration: 1.9,
  },
  {
    d: 'M 128 376 C 118 404 132 438 124 462 C 136 430 140 400 128 376',
    delay: 0.45,
    duration: 2.2,
  },
  {
    d: 'M 198 374 C 204 398 190 426 196 450 C 188 422 184 396 198 374',
    delay: 0.2,
    duration: 2,
  },
  {
    d: 'M 262 376 C 268 402 254 430 260 454 C 252 426 248 400 262 376',
    delay: 0.65,
    duration: 2.1,
  },
]

export function ProductCardFlameBorder({
  borderRadius = 'var(--rounding-product-card-media)',
  className,
}: ProductCardFlameBorderProps) {
  const uid = useId().replace(/:/g, '')
  const strokeGradientId = `product-flame-stroke-${uid}`
  const contourFilterId = `product-flame-contour-${uid}`
  const glowFilterId = `product-flame-glow-${uid}`
  const prefersReducedMotion = usePrefersReducedMotion()

  const rootClassName = className
    ? `${styles.root} ${className}`
    : styles.root

  const turbulenceAnimate = prefersReducedMotion ? null : (
    <>
      <animate
        attributeName="seed"
        dur="2.4s"
        repeatCount="indefinite"
        values="0;42;18;0"
      />
      <animate
        attributeName="baseFrequency"
        dur="3.1s"
        repeatCount="indefinite"
        values="0.018 0.06;0.03 0.14;0.022 0.09;0.018 0.06"
      />
    </>
  )

  const contourRect = {
    x: STROKE_INSET,
    y: STROKE_INSET,
    width: VB_WIDTH - STROKE_INSET * 2,
    height: VB_HEIGHT - STROKE_INSET * 2,
    rx: VB_RX,
    ry: VB_RX,
  }

  return (
    <div
      className={rootClassName}
      style={{ borderRadius }}
      aria-hidden
    >
      <svg
        className={styles.canvas}
        viewBox={`0 0 ${VB_WIDTH} ${VB_HEIGHT}`}
        preserveAspectRatio="none"
        aria-hidden
        focusable="false"
      >
        <defs>
          <linearGradient
            id={strokeGradientId}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1={VB_HEIGHT}
            x2="0"
            y2="0"
          >
            <stop offset="0%" stopColor="var(--product-flame-color-deep)" />
            <stop offset="22%" stopColor="var(--product-flame-color-ember)" />
            <stop offset="52%" stopColor="var(--product-flame-color-hot)" />
            <stop
              offset="100%"
              stopColor="var(--product-flame-color-core)"
              stopOpacity="0.92"
            />
          </linearGradient>

          <filter
            id={contourFilterId}
            x="-90%"
            y="-95%"
            width="280%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.02 0.09"
              numOctaves={3}
              seed={4}
              result="noise"
            >
              {turbulenceAnimate}
            </feTurbulence>
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="22"
              xChannelSelector="R"
              yChannelSelector="G"
              result="displaced"
            />
            <feGaussianBlur in="displaced" stdDeviation="1.4" result="soft" />
            <feColorMatrix
              in="soft"
              type="matrix"
              values="
                1 0 0 0 0
                0 0.88 0 0 0
                0 0 0.38 0 0
                0 0 0 1.2 0
              "
            />
          </filter>

          <filter
            id={glowFilterId}
            x="-70%"
            y="-75%"
            width="240%"
            height="250%"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur in="SourceGraphic" stdDeviation="5.5" result="blur" />
            <feColorMatrix
              in="blur"
              type="matrix"
              values="
                1 0 0 0 0
                0 0.82 0 0 0
                0 0 0.42 0 0
                0 0 0 0.95 0
              "
              result="warmBlur"
            />
            <feMerge>
              <feMergeNode in="warmBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect
          className={styles.strokeHalo}
          {...contourRect}
          fill="none"
          stroke={`url(#${strokeGradientId})`}
          strokeWidth="26"
          filter={`url(#${glowFilterId})`}
        />

        <rect
          className={`${styles.strokeContour} ${styles.strokeOuter}`}
          {...contourRect}
          fill="none"
          stroke={`url(#${strokeGradientId})`}
          strokeWidth="14"
          filter={`url(#${contourFilterId})`}
        />

        <rect
          className={`${styles.strokeContour} ${styles.strokeCore}`}
          {...contourRect}
          fill="none"
          stroke={`url(#${strokeGradientId})`}
          strokeWidth="9"
          filter={`url(#${contourFilterId})`}
        />

        <rect
          className={`${styles.strokeContour} ${styles.strokeInner}`}
          {...contourRect}
          fill="none"
          stroke={`url(#${strokeGradientId})`}
          strokeWidth="3.5"
          filter={`url(#${contourFilterId})`}
        />

        <g className={styles.tongues}>
          {FLAME_TONGUES.map((tongue, index) => (
            <path
              key={index}
              className={styles.tongue}
              d={tongue.d}
              fill="none"
              stroke={`url(#${strokeGradientId})`}
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter={`url(#${contourFilterId})`}
              style={{
                animationDelay: `${tongue.delay}s`,
                animationDuration: `${tongue.duration}s`,
              }}
            />
          ))}
        </g>
      </svg>
    </div>
  )
}
