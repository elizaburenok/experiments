export type CtaPhase =
  | 'idle'
  | 'morphToSpinner'
  | 'spinning'
  | 'morphToSuccess'
  | 'success'

const PHASE_ORDER: CtaPhase[] = [
  'idle',
  'morphToSpinner',
  'spinning',
  'morphToSuccess',
  'success',
]

export function getNextPhase(current: CtaPhase): CtaPhase | null {
  const index = PHASE_ORDER.indexOf(current)

  if (index === -1 || index === PHASE_ORDER.length - 1) {
    return null
  }

  return PHASE_ORDER[index + 1]
}

export function canClick(phase: CtaPhase): boolean {
  return phase === 'idle'
}

export function isBusy(phase: CtaPhase): boolean {
  return phase !== 'idle' && phase !== 'success'
}

export function isButtonDisabled(phase: CtaPhase, disabled?: boolean): boolean {
  return Boolean(disabled) || isBusy(phase)
}
