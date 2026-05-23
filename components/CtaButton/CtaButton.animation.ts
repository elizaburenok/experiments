import {
  getPhaseDurationMs,
  getSpinDurationMs,
} from './CtaButton.constants.ts'
import type { CtaPhase } from './CtaButton.stateMachine.ts'

export function getPhaseDuration(
  phase: CtaPhase,
  reduced: boolean,
): number | null {
  switch (phase) {
    case 'morphToSpinner':
      return getPhaseDurationMs('morphToSpinner', reduced)
    case 'spinning':
      return getSpinDurationMs(reduced)
    case 'morphToSuccess':
      return getPhaseDurationMs('morphToSuccess', reduced)
    default:
      return null
  }
}
