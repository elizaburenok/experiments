export const LABELS = {
  idleDefault: 'Отправить',
  success: 'Готово',
} as const

export const GEOMETRY = {
  strokeWidth: 2,
} as const

export const EASE_MORPH = [0.45, 0, 0.15, 1] as const
export const EASE_SPIN = 'linear' as const

export const PHASE_DURATION_MS = {
  morphToSpinner: 960,
  spinning: 1200,
  morphToSuccess: 960,
} as const

export const REDUCED_PHASE_DURATION_MS = {
  morphToSpinner: 480,
  spinning: 600,
  morphToSuccess: 480,
} as const

export const SPIN_TURNS = 1.25
export const REDUCED_SPIN_TURNS = 0.75

/** Progress weights for chained flubber segments within each morph phase. */
export const MORPH_CHAIN = {
  toSpinner: [
    0.14, 0.1, 0.07, 0.07, 0.07, 0.07, 0.08, 0.08, 0.08, 0.09, 0.09, 0.06,
  ],
  toSuccess: [0.18, 0.11, 0.11, 0.11, 0.11, 0.29],
} as const

export function toSeconds(ms: number): number {
  return ms / 1000
}

export function getPhaseDurationMs(
  phase: keyof typeof PHASE_DURATION_MS,
  reduced: boolean,
): number {
  return reduced ? REDUCED_PHASE_DURATION_MS[phase] : PHASE_DURATION_MS[phase]
}

export function getSpinDurationMs(reduced: boolean): number {
  return reduced
    ? REDUCED_PHASE_DURATION_MS.spinning
    : PHASE_DURATION_MS.spinning
}

export function getSpinTurns(reduced: boolean): number {
  return reduced ? REDUCED_SPIN_TURNS : SPIN_TURNS
}
