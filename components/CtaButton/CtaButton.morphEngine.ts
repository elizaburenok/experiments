import { interpolate } from 'flubber'
import { animate, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useLayoutEffect, useRef } from 'react'

import {
  EASE_MORPH,
  EASE_SPIN,
  getPhaseDurationMs,
  getSpinDurationMs,
  getSpinTurns,
  MORPH_CHAIN,
  toSeconds,
} from './CtaButton.constants.ts'
import { PATHS } from './CtaButton.pathAssets.ts'
import type { CtaPhase } from './CtaButton.stateMachine.ts'

const FLUBBER_OPTIONS = { maxSegmentLength: 2 } as const

/** Split combined glyph-slot paths at each moveto (one subpath per letter slot). */
function splitSubpaths(pathData: string): string[] {
  return pathData.trim().split(/\s+(?=M)/).filter(Boolean)
}

function createSlotMixer(from: string, to: string): (t: number) => string {
  const fromParts = splitSubpaths(from)
  const toParts = splitSubpaths(to)
  const slotCount = Math.max(fromParts.length, toParts.length)
  const mixers: Array<(t: number) => string> = []

  for (let index = 0; index < slotCount; index += 1) {
    const fromSlot = fromParts[Math.min(index, fromParts.length - 1)]
    const toSlot = toParts[Math.min(index, toParts.length - 1)]

    if (fromSlot === toSlot) {
      mixers.push(() => fromSlot)
      continue
    }

    try {
      mixers.push(interpolate(fromSlot, toSlot, FLUBBER_OPTIONS))
    } catch {
      mixers.push((t: number) => (t < 0.85 ? fromSlot : toSlot))
    }
  }

  return (t: number) => mixers.map((mixer) => mixer(t)).join(' ')
}

function createMixer(from: keyof typeof PATHS, to: keyof typeof PATHS) {
  return createSlotMixer(PATHS[from], PATHS[to])
}

const mixWordToUnwind0 = createMixer('wordIdle', 'unwind0')
const mixUnwind0ToUnwind1 = createMixer('unwind0', 'unwind1')
const mixUnwind1ToUnwind2 = createMixer('unwind1', 'unwind2')
const mixUnwind2ToUnwind3 = createMixer('unwind2', 'unwind3')
const mixUnwind3ToUnwind4 = createMixer('unwind3', 'unwind4')
const mixUnwind4ToWordLine = createMixer('unwind4', 'wordLine')
const mixWordLineToCurl1 = createMixer('wordLine', 'curl1')
const mixCurl1ToCurl2 = createMixer('curl1', 'curl2')
const mixCurl2ToCurl3 = createMixer('curl2', 'curl3')
const mixCurl3ToLineCurl = createMixer('curl3', 'lineCurl')
const mixLineCurlToArc = createMixer('lineCurl', 'spinnerArc')
const mixArcToRingSlots = createMixer('spinnerArc', 'spinnerRingSlots')

const mixRingSlotsToCurlOpen = createMixer('spinnerRingSlots', 'curlOpen')
const mixCurlOpenToWind1 = createMixer('curlOpen', 'wind1')
const mixWind1ToWind2 = createMixer('wind1', 'wind2')
const mixWind2ToWind3 = createMixer('wind2', 'wind3')
const mixWind3ToWind4 = createMixer('wind3', 'wind4')
const mixWind4ToSuccess = createMixer('wind4', 'wordSuccess')

const TO_SPINNER_MIXERS = [
  mixWordToUnwind0,
  mixUnwind0ToUnwind1,
  mixUnwind1ToUnwind2,
  mixUnwind2ToUnwind3,
  mixUnwind3ToUnwind4,
  mixUnwind4ToWordLine,
  mixWordLineToCurl1,
  mixCurl1ToCurl2,
  mixCurl2ToCurl3,
  mixCurl3ToLineCurl,
  mixLineCurlToArc,
  mixArcToRingSlots,
] as const

function resolveWeightedChain(
  progress: number,
  weights: readonly number[],
  mixers: Array<(t: number) => string>,
): string {
  const clamped = Math.min(Math.max(progress, 0), 1)
  let cursor = 0

  for (let index = 0; index < mixers.length; index += 1) {
    const segmentEnd = cursor + weights[index]

    if (clamped <= segmentEnd || index === mixers.length - 1) {
      const localProgress = (clamped - cursor) / weights[index]
      return mixers[index](Math.min(Math.max(localProgress, 0), 1))
    }

    cursor = segmentEnd
  }

  return mixers[mixers.length - 1](1)
}

function resolveMorphToSpinnerPath(progress: number): string {
  return resolveWeightedChain(progress, MORPH_CHAIN.toSpinner, [
    ...TO_SPINNER_MIXERS,
  ])
}

function resolveMorphToSuccessPath(progress: number): string {
  return resolveWeightedChain(progress, MORPH_CHAIN.toSuccess, [
    mixRingSlotsToCurlOpen,
    mixCurlOpenToWind1,
    mixWind1ToWind2,
    mixWind2ToWind3,
    mixWind3ToWind4,
    mixWind4ToSuccess,
  ])
}

type UseMorphTimelineOptions = {
  phase: CtaPhase
  reduced: boolean
}

export function useMorphTimeline({ phase, reduced }: UseMorphTimelineOptions) {
  const progress = useMotionValue(0)
  const rotation = useMotionValue(0)
  const morphPhaseRef = useRef<CtaPhase>(phase)

  morphPhaseRef.current = phase

  const useStrokeRender = useTransform(progress, (value) => {
    const currentPhase = morphPhaseRef.current

    if (currentPhase === 'spinning') {
      return true
    }

    if (currentPhase === 'morphToSpinner') {
      return value >= 0.52
    }

    if (currentPhase === 'morphToSuccess') {
      return value < 0.2
    }

    return false
  })

  const morphedD = useTransform(progress, (value) => {
    const currentPhase = morphPhaseRef.current

    if (currentPhase === 'morphToSpinner') {
      return resolveMorphToSpinnerPath(value)
    }

    if (currentPhase === 'spinning') {
      return PATHS.spinnerRing
    }

    if (currentPhase === 'morphToSuccess') {
      return resolveMorphToSuccessPath(value)
    }

    if (currentPhase === 'success') {
      return PATHS.wordSuccess
    }

    return PATHS.wordIdle
  })

  useLayoutEffect(() => {
    if (phase === 'morphToSpinner' || phase === 'morphToSuccess') {
      progress.set(0)
    }
  }, [phase, progress])

  useEffect(() => {
    if (phase === 'morphToSpinner') {
      rotation.set(0)
      progress.set(0)
      return animate(progress, 1, {
        duration: toSeconds(getPhaseDurationMs('morphToSpinner', reduced)),
        ease: EASE_MORPH,
      }).stop
    }

    if (phase === 'spinning') {
      rotation.set(0)
      const stop = animate(rotation, 360 * getSpinTurns(reduced), {
        duration: toSeconds(getSpinDurationMs(reduced)),
        ease: EASE_SPIN,
      }).stop

      return () => {
        stop()
        rotation.set(0)
      }
    }

    if (phase === 'morphToSuccess') {
      rotation.set(0)
      progress.set(0)
      return animate(progress, 1, {
        duration: toSeconds(getPhaseDurationMs('morphToSuccess', reduced)),
        ease: EASE_MORPH,
      }).stop
    }

    rotation.set(0)
    return undefined
  }, [phase, reduced, progress, rotation])

  return {
    morphedD,
    rotation,
    isSpinning: phase === 'spinning',
    useStrokeRender,
  }
}
