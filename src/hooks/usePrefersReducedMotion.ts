import { useSyncExternalStore } from 'react'

const query = '(prefers-reduced-motion: reduce)'

function subscribeReducedMotion(listener: () => void): () => void {
  const mq = window.matchMedia(query)

  mq.addEventListener('change', listener)

  return () => {
    mq.removeEventListener('change', listener)
  }
}

function getReducedMotionSnapshot(): boolean {
  return window.matchMedia(query).matches
}

function getReducedMotionServerSnapshot(): boolean {
  return false
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  )
}
