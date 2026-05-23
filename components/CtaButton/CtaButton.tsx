import { motion, useTransform } from 'motion/react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'

import { usePrefersReducedMotion } from '@/src/hooks/usePrefersReducedMotion.ts'

import { getPhaseDuration } from './CtaButton.animation.ts'
import { GEOMETRY, LABELS } from './CtaButton.constants.ts'
import { useMorphTimeline } from './CtaButton.morphEngine.ts'
import {
  MORPH_VIEWBOX,
  PATH_METADATA,
  SPIN_CENTER,
} from './CtaButton.pathAssets.ts'
import {
  canClick,
  getNextPhase,
  isBusy,
  isButtonDisabled,
  type CtaPhase,
} from './CtaButton.stateMachine.ts'
import styles from './CtaButton.module.css'

export type CtaButtonProps = {
  idleLabel?: string
  leadingIcon?: ReactNode
  onComplete?: () => void
  className?: string
  disabled?: boolean
}

export function CtaButton({
  idleLabel = LABELS.idleDefault,
  leadingIcon,
  onComplete,
  className,
  disabled,
}: CtaButtonProps) {
  const prefersReducedMotion = usePrefersReducedMotion()
  const [phase, setPhase] = useState<CtaPhase>('idle')

  const { morphedD, rotation, isSpinning, useStrokeRender } = useMorphTimeline({
    phase,
    reduced: prefersReducedMotion,
  })

  const pathFill = useTransform(useStrokeRender, (stroke) =>
    stroke ? 'none' : 'currentColor',
  )
  const pathStroke = useTransform(useStrokeRender, (stroke) =>
    stroke ? 'currentColor' : 'none',
  )

  const advanceFrom = useCallback((expectedPhase: CtaPhase) => {
    setPhase((current) => {
      if (current !== expectedPhase) {
        return current
      }

      return getNextPhase(current) ?? current
    })
  }, [])

  useEffect(() => {
    const duration = getPhaseDuration(phase, prefersReducedMotion)

    if (duration === null) {
      return undefined
    }

    const timeoutId = window.setTimeout(() => {
      advanceFrom(phase)
    }, duration)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [phase, prefersReducedMotion, advanceFrom])

  useEffect(() => {
    if (phase === 'success') {
      onComplete?.()
    }
  }, [phase, onComplete])

  const handleClick = () => {
    if (!canClick(phase)) {
      return
    }

    setPhase('morphToSpinner')
  }

  const rootClassName = className
    ? `${styles.root} ${className}`
    : styles.root

  return (
    <button
      type="button"
      className={rootClassName}
      disabled={isButtonDisabled(phase, disabled)}
      aria-busy={isBusy(phase)}
      aria-label={
        phase === 'success'
          ? LABELS.success
          : isBusy(phase)
            ? `${idleLabel}, загрузка`
            : idleLabel
      }
      onClick={handleClick}
    >
      <span className={styles.content}>
        {leadingIcon ? (
          <span className={styles.leadingIcon} aria-hidden="true">
            {leadingIcon}
          </span>
        ) : null}

        <svg
          className={styles.morphSvg}
          viewBox={MORPH_VIEWBOX}
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
        >
          <motion.g
            className={
              isSpinning
                ? `${styles.morphRotateGroup} ${styles.morphRotateGroupSpinning}`
                : styles.morphRotateGroup
            }
            style={{
              rotate: rotation,
              transformOrigin: `${(SPIN_CENTER.x / PATH_METADATA.viewBoxWidth) * 100}% ${(SPIN_CENTER.y / PATH_METADATA.viewBoxHeight) * 100}%`,
            }}
          >
            <motion.path
              className={styles.morphPath}
              d={morphedD}
              fill={pathFill}
              stroke={pathStroke}
              vectorEffect="non-scaling-stroke"
              strokeWidth={GEOMETRY.strokeWidth}
              strokeLinecap="round"
              initial={false}
            />
          </motion.g>
        </svg>
      </span>
    </button>
  )
}

export { GEOMETRY }
