import {
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { CardNumberBrandBadge } from './CardNumberBrandBadge'
import {
  getCardBrandDisplayName,
  getCardBrandFromBin4,
} from './cardBrandFromBin4'
import styles from './AddCardFormDialog.module.css'

const DEMO_CARD_NUMBER = '4242 4242 4242 4242'
const DEMO_EXPIRY = '12/33'
const DEMO_CVV_MASK = '***'
const DEMO_TYPE_STEP_MS = 104
const DEMO_FIELD_GAP_MS = 128
/** Extra wait after transform settles so layout feels stable before demo typing. */
const DEMO_MOTION_SETTLE_BUFFER_MS = 120
/** Pause after motion settle before demo typing begins (readable beat). */
const DEMO_AUTOFILL_START_PAUSE_MS = 320
const ADD_CARD_SUCCESS_FLIP_FALLBACK_DURATION_MS = 1040
const ADD_CARD_SUCCESS_CHOREOGRAPHY_FALLBACK_DURATION_MS = 1500
const ADD_CARD_SUCCESS_TEARDOWN_PADDING_FALLBACK_MS = 280

/** Must match `add-card-form-emerge`: expansion completes at this keyframe (99%). */
const DEMO_MOTION_TRANSFORM_SETTLE_RATIO = 0.99
/** Must match `add-card-success-settle`: plateau ends, descent begins (see 60% keyframe). */
const SUCCESS_DESCEND_START_RATIO = 0.6

function delay(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

function getAddCardOpenDurationMs(): number {
  return getCssTimeMs('--motion-add-card-open-duration', 2200)
}

function getCssTimeMs(cssVariableName: string, fallbackMs: number): number {
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(cssVariableName)
    .trim()
  const msMatch = raw.match(/^([\d.]+)ms$/i)

  if (msMatch) {
    return Math.round(Number(msMatch[1]))
  }

  const sMatch = raw.match(/^([\d.]+)s$/i)
  if (sMatch) {
    return Math.round(Number(sMatch[1]) * 1000)
  }

  return fallbackMs
}

/** When demo auto-fill should start: after expansion completes, not after animation tail. */
function getAddCardMotionSettleDelayMs() {
  return (
    Math.round(getAddCardOpenDurationMs() * DEMO_MOTION_TRANSFORM_SETTLE_RATIO) +
    DEMO_MOTION_SETTLE_BUFFER_MS
  )
}

function getAddCardSuccessDurationMs(): number {
  return (
    getCssTimeMs(
      '--motion-add-card-success-flip-duration',
      ADD_CARD_SUCCESS_FLIP_FALLBACK_DURATION_MS,
    ) +
    getCssTimeMs(
      '--motion-add-card-success-choreography-duration',
      ADD_CARD_SUCCESS_CHOREOGRAPHY_FALLBACK_DURATION_MS,
    ) +
    getCssTimeMs(
      '--motion-add-card-success-teardown-padding-ms',
      ADD_CARD_SUCCESS_TEARDOWN_PADDING_FALLBACK_MS,
    )
  )
}

export type AddCardFormDialogProps = {
  open: boolean
  onClose: () => void
  onSuccessStart?: () => void
  /** Fired once when the post-flip choreography begins moving the card down into the stack. */
  onSuccessDescendStart?: () => void
  /** `panDigits` — digits only, useful for issuer label and last-four display. */
  onSuccessComplete?: (info: { panDigits: string }) => void
  anchorRef?: RefObject<HTMLElement | null>
  placement?: 'fixed' | 'stack'
}

function CameraIcon() {
  return (
    <svg
      className={styles.cameraIcon}
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M5.5 5.75L6.9 4H11.1L12.5 5.75H14.25C15.08 5.75 15.75 6.42 15.75 7.25V12.75C15.75 13.58 15.08 14.25 14.25 14.25H3.75C2.92 14.25 2.25 13.58 2.25 12.75V7.25C2.25 6.42 2.92 5.75 3.75 5.75H5.5Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M9 12.25C10.24 12.25 11.25 11.24 11.25 10C11.25 8.76 10.24 7.75 9 7.75C7.76 7.75 6.75 8.76 6.75 10C6.75 11.24 7.76 12.25 9 12.25Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  )
}

export function AddCardFormDialog({
  open,
  onClose,
  onSuccessStart,
  onSuccessDescendStart,
  onSuccessComplete,
  anchorRef,
  placement = 'fixed',
}: AddCardFormDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  /** Locked when Add is pressed; kept in React state so a layout-pass cannot wipe it mid-animation. */
  const [issuerFaceSnapshot, setIssuerFaceSnapshot] = useState<{
    panDigits: string
    issuerTitle: string
    lastFour: string
  } | null>(null)
  const successTimeoutRef = useRef<number | null>(null)
  const descendTimeoutRef = useRef<number | null>(null)
  const cardNumberRef = useRef<HTMLInputElement>(null)
  const expiryRef = useRef<HTMLInputElement>(null)
  const cvvRef = useRef<HTMLInputElement>(null)
  const [isVisible, setIsVisible] = useState(false)
  const [isFrontLayer, setIsFrontLayer] = useState(false)
  const [isSuccessPhase, setIsSuccessPhase] = useState(false)
  const [cardNumber, setCardNumber] = useState('')
  const [expiryDate, setExpiryDate] = useState('')
  const [cvv, setCvv] = useState('')
  const cardDigitsOnly = cardNumber.replace(/\D/g, '')
  const cardLastFour = cardDigitsOnly.slice(-4) || '4242'
  const inferredCardBrand = useMemo(
    () => getCardBrandFromBin4(cardDigitsOnly),
    [cardDigitsOnly],
  )
  const showBrandInsteadOfCamera =
    cardDigitsOnly.length >= 4 && inferredCardBrand !== null
  const cardIssuerTitle =
    cardDigitsOnly.length >= 4
      ? getCardBrandDisplayName(inferredCardBrand)
      : 'Tochka'

  const successFace = issuerFaceSnapshot
  const flipBackIssuerTitle =
    isSuccessPhase && successFace ? successFace.issuerTitle : cardIssuerTitle
  const flipBackLastFour =
    isSuccessPhase && successFace ? successFace.lastFour : cardLastFour

  useLayoutEffect(() => {
    const dialog = dialogRef.current

    if (!dialog) {
      return
    }

    if (open) {
      const updateDialogPosition = () => {
        if (placement === 'stack') {
          return
        }

        const anchor = anchorRef?.current

        if (!anchor) {
          return
        }

        const rect = anchor.getBoundingClientRect()
        dialog.style.setProperty(
          '--add-card-anchor-left',
          `${rect.left + rect.width / 2}px`,
        )
        dialog.style.setProperty(
          '--add-card-anchor-top',
          `${rect.top - 36}px`,
        )
      }

      updateDialogPosition()

      setIsFrontLayer(false)
      setIsSuccessPhase(false)
      setIsVisible(true)

      const positionRefinementFrame = window.requestAnimationFrame(() => {
        updateDialogPosition()
      })
      const layerDelayMs =
        Math.round(getAddCardOpenDurationMs() * DEMO_MOTION_TRANSFORM_SETTLE_RATIO) +
        48

      const layerTimeout = window.setTimeout(() => {
        setIsFrontLayer(true)
      }, layerDelayMs)

      window.addEventListener('resize', updateDialogPosition)
      window.addEventListener('scroll', updateDialogPosition, { passive: true })

      return () => {
        window.cancelAnimationFrame(positionRefinementFrame)
        window.clearTimeout(layerTimeout)
        window.removeEventListener('resize', updateDialogPosition)
        window.removeEventListener('scroll', updateDialogPosition)
      }
    }

    const resetTimeout = window.setTimeout(() => {
      if (successTimeoutRef.current !== null) {
        window.clearTimeout(successTimeoutRef.current)
        successTimeoutRef.current = null
      }
      if (descendTimeoutRef.current !== null) {
        window.clearTimeout(descendTimeoutRef.current)
        descendTimeoutRef.current = null
      }
      setIsVisible(false)
      setIsFrontLayer(false)
      setIsSuccessPhase(false)
      setIssuerFaceSnapshot(null)
      setCardNumber('')
      setExpiryDate('')
      setCvv('')
    }, 0)

    return () => {
      window.clearTimeout(resetTimeout)
    }
  }, [anchorRef, open, placement])

  useEffect(() => {
    if (!open || !isVisible || isSuccessPhase) {
      return
    }

    const signal = { cancelled: false }

    void (async () => {
      const reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches

      if (reducedMotion) {
        setCardNumber(DEMO_CARD_NUMBER)
        setExpiryDate(DEMO_EXPIRY)
        setCvv(DEMO_CVV_MASK)
        cardNumberRef.current?.focus({ preventScroll: true })
        return
      }

      await delay(getAddCardMotionSettleDelayMs())
      if (signal.cancelled) {
        return
      }

      await delay(DEMO_AUTOFILL_START_PAUSE_MS)
      if (signal.cancelled) {
        return
      }

      cardNumberRef.current?.focus({ preventScroll: true })

      for (let i = 1; i <= DEMO_CARD_NUMBER.length; i++) {
        if (signal.cancelled) {
          return
        }
        setCardNumber(DEMO_CARD_NUMBER.slice(0, i))
        await delay(DEMO_TYPE_STEP_MS)
        if (signal.cancelled) {
          return
        }
      }

      if (signal.cancelled) {
        return
      }

      await delay(DEMO_FIELD_GAP_MS)
      if (signal.cancelled) {
        return
      }

      expiryRef.current?.focus({ preventScroll: true })

      for (let i = 1; i <= DEMO_EXPIRY.length; i++) {
        if (signal.cancelled) {
          return
        }
        setExpiryDate(DEMO_EXPIRY.slice(0, i))
        await delay(DEMO_TYPE_STEP_MS)
        if (signal.cancelled) {
          return
        }
      }

      if (signal.cancelled) {
        return
      }

      await delay(DEMO_FIELD_GAP_MS)
      if (signal.cancelled) {
        return
      }

      cvvRef.current?.focus({ preventScroll: true })

      for (let i = 1; i <= DEMO_CVV_MASK.length; i++) {
        if (signal.cancelled) {
          return
        }
        setCvv(DEMO_CVV_MASK.slice(0, i))
        await delay(DEMO_TYPE_STEP_MS)
        if (signal.cancelled) {
          return
        }
      }
    })()

    return () => {
      signal.cancelled = true
    }
  }, [open, isVisible, isSuccessPhase])

  useEffect(() => {
    return () => {
      if (successTimeoutRef.current !== null) {
        window.clearTimeout(successTimeoutRef.current)
      }
      if (descendTimeoutRef.current !== null) {
        window.clearTimeout(descendTimeoutRef.current)
      }
    }
  }, [])

  function submitAddCard() {
    if (isSuccessPhase) {
      return
    }

    if (successTimeoutRef.current !== null) {
      window.clearTimeout(successTimeoutRef.current)
    }
    if (descendTimeoutRef.current !== null) {
      window.clearTimeout(descendTimeoutRef.current)
    }

    const digits = cardNumber.replace(/\D/g, '')
    const submitPanDigits = digits
    setIssuerFaceSnapshot({
      panDigits: digits,
      issuerTitle:
        digits.length >= 4
          ? getCardBrandDisplayName(getCardBrandFromBin4(digits))
          : 'Tochka',
      lastFour: digits.slice(-4) || '4242',
    })

    setIsSuccessPhase(true)
    onSuccessStart?.()

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
      .matches
    const successDurationMs = reducedMotion ? 120 : getAddCardSuccessDurationMs()

    if (onSuccessDescendStart) {
      const descendDelayMs = reducedMotion
        ? 0
        : Math.round(
            getCssTimeMs(
              '--motion-add-card-success-flip-duration',
              ADD_CARD_SUCCESS_FLIP_FALLBACK_DURATION_MS,
            ) +
              getCssTimeMs(
                '--motion-add-card-success-choreography-duration',
                ADD_CARD_SUCCESS_CHOREOGRAPHY_FALLBACK_DURATION_MS,
              ) *
                SUCCESS_DESCEND_START_RATIO,
          )

      descendTimeoutRef.current = window.setTimeout(() => {
        descendTimeoutRef.current = null
        onSuccessDescendStart()
      }, descendDelayMs)
    }

    successTimeoutRef.current = window.setTimeout(() => {
      successTimeoutRef.current = null
      onSuccessComplete?.({
        panDigits: submitPanDigits,
      })
    }, successDurationMs)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    submitAddCard()
  }

  function handleFormKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (
      event.key !== 'Enter' ||
      event.nativeEvent.isComposing ||
      event.defaultPrevented
    ) {
      return
    }

    const target = event.target
    if (
      !(target instanceof HTMLInputElement) ||
      target.disabled ||
      target.type === 'button' ||
      target.type === 'submit'
    ) {
      return
    }

    /**
     * Default Enter-in-input submits via the implicit submitter; browsers may
     * move `:focus-visible` to the submit button. Run the same path as submit
     * without activating the primary button so its focus ring stays off.
     */
    event.preventDefault()
    submitAddCard()
  }

  function handleDialogClose() {
    if (isSuccessPhase) {
      return
    }

    setIsVisible(false)

    if (open) {
      onClose()
    }
  }

  return (
    <div
      ref={dialogRef}
      className={styles.dialog}
      data-active={open ? 'true' : 'false'}
      data-layer={isFrontLayer ? 'front' : 'back'}
      data-open={isVisible ? 'true' : 'false'}
      data-placement={placement}
      data-phase={isSuccessPhase ? 'success' : 'entry'}
      role="dialog"
      aria-labelledby="add-card-form-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          handleDialogClose()
        }
      }}
    >
      <form
        className={styles.form}
        data-open={isVisible ? 'true' : 'false'}
        data-phase={isSuccessPhase ? 'success' : 'entry'}
        onSubmit={handleSubmit}
        onKeyDown={handleFormKeyDown}
      >
        <div className={styles.flipScene}>
          <div className={styles.flipZoomShell}>
            <div className={styles.flipInner}>
              <div
                className={`${styles.card} ${styles.cardFace} ${styles.cardFront}`}
              >
              <h2 id="add-card-form-title" className={styles.title}>
                Add a new card
              </h2>

              <div className={styles.fields}>
                <label className={styles.field}>
                  <span className={styles.visuallyHidden}>Card Number</span>
                  <input
                    ref={cardNumberRef}
                    className={styles.input}
                    name="cardNumber"
                    placeholder="CARD NUMBER"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    disabled={isSuccessPhase}
                    value={cardNumber}
                    onChange={(event) => setCardNumber(event.target.value)}
                  />
                  <span className={styles.fieldTrailingSlot} aria-hidden>
                    {showBrandInsteadOfCamera ? (
                      <CardNumberBrandBadge
                        key={inferredCardBrand}
                        brand={inferredCardBrand}
                      />
                    ) : (
                      <CameraIcon />
                    )}
                  </span>
                </label>

                <div className={styles.row}>
                  <label className={styles.field}>
                    <span className={styles.visuallyHidden}>Expiry Date</span>
                    <input
                      ref={expiryRef}
                      className={styles.input}
                      name="expiryDate"
                      placeholder="EXPIRY DATE"
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      disabled={isSuccessPhase}
                      value={expiryDate}
                      onChange={(event) => setExpiryDate(event.target.value)}
                    />
                  </label>

                  <label className={styles.field}>
                    <span className={styles.visuallyHidden}>CVV</span>
                    <input
                      ref={cvvRef}
                      className={styles.input}
                      name="cvv"
                      placeholder="CVV"
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      autoCapitalize="off"
                      autoCorrect="off"
                      spellCheck={false}
                      disabled={isSuccessPhase}
                      value={cvv}
                      onChange={(event) => setCvv(event.target.value)}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div
              className={`${styles.cardFace} ${styles.cardBack}`}
              aria-hidden="true"
            >
              <div className={styles.backLogo}>{flipBackIssuerTitle}</div>
              <div className={styles.backVirtual}>Virtual</div>
              <div className={styles.backFooter}>
                <span>Burenok E</span>
                <span>•••• {flipBackLastFour}</span>
              </div>
            </div>
          </div>
          </div>
        </div>

        <div className={styles.actions}>
          <button
            className={styles.secondaryButton}
            type="button"
            disabled={isSuccessPhase}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className={styles.primaryButton}
            type="submit"
            disabled={isSuccessPhase}
          >
            Add card
          </button>
        </div>
      </form>
    </div>
  )
}
