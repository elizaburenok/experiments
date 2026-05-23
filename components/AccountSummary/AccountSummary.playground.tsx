import { useEffect, useState } from 'react'

import { AddCardFormDialog } from '@/components/AddCardForm'
import {
  getCardBrandDisplayName,
  getCardBrandFromBin4,
} from '@/components/AddCardForm/cardBrandFromBin4'
import { BankCard } from '@/components/BankCard'

import { AccountSummary } from './AccountSummary'
import playgroundStyles from './AccountSummary.playground.module.css'

/** Matches `add-card-form-emerge`: expansion begins at 69.95%. */
const ADD_CARD_EXPANSION_START_RATIO = 0.6995
type AddCardPhase = 'closed' | 'editing' | 'success'

function getMotionAddCardOpenDurationMs(): number {
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue('--motion-add-card-open-duration')
    .trim()

  const msMatch = raw.match(/^([\d.]+)ms$/i)
  if (msMatch) {
    return Math.round(Number(msMatch[1]))
  }

  const sMatch = raw.match(/^([\d.]+)s$/i)
  if (sMatch) {
    return Math.round(Number(sMatch[1]) * 1000)
  }

  return 2200
}

export function AccountSummaryPlayground() {
  const [isAddCardOpen, setIsAddCardOpen] = useState(false)
  const [overlayAbovePanel, setOverlayAbovePanel] = useState(false)
  const [addCardPhase, setAddCardPhase] = useState<AddCardPhase>('closed')
  const [hasAddedCard, setHasAddedCard] = useState(false)
  const [addedCardPanDigits, setAddedCardPanDigits] = useState<string | null>(
    null,
  )

  useEffect(() => {
    if (!isAddCardOpen) {
      return
    }

    const durationMs = getMotionAddCardOpenDurationMs()
    const liftDelayMs = Math.round(durationMs * ADD_CARD_EXPANSION_START_RATIO)

    const id = window.setTimeout(() => {
      setOverlayAbovePanel(true)
    }, liftDelayMs)

    return () => window.clearTimeout(id)
  }, [isAddCardOpen])

  function handleOpenAddCard() {
    setAddCardPhase('editing')
    setOverlayAbovePanel(false)
    setIsAddCardOpen(true)
  }

  function handleCloseAddCard() {
    setAddCardPhase('closed')
    setOverlayAbovePanel(false)
    setIsAddCardOpen(false)
  }

  function handleAddCardSuccessStart() {
    setAddCardPhase('success')
  }

  function handleAddCardSuccessComplete(info: { panDigits: string }) {
    setAddedCardPanDigits(info.panDigits)
    setHasAddedCard(true)
    setAddCardPhase('closed')
    setIsAddCardOpen(false)
    setOverlayAbovePanel(false)
  }

  const overlaySlotClassName = [
    playgroundStyles.addCardOverlaySlot,
    addCardPhase === 'success'
      ? playgroundStyles.addCardOverlayUnderPanel
      : overlayAbovePanel
        ? playgroundStyles.addCardOverlayAbovePanel
        : '',
  ]
    .filter(Boolean)
    .join(' ')
  const panelShellClassName = [
    playgroundStyles.concealPanelDuringAddCardExpand,
    playgroundStyles.panelMotion,
  ]
    .filter(Boolean)
    .join(' ')

  const addedStackIssuerLabel =
    addedCardPanDigits !== null && addedCardPanDigits.length >= 4
      ? getCardBrandDisplayName(getCardBrandFromBin4(addedCardPanDigits))
      : 'Card'
  const addedStackLastFour =
    addedCardPanDigits !== null && addedCardPanDigits.length >= 4
      ? addedCardPanDigits.slice(-4)
      : '4242'

  return (
    <main
      className={playgroundStyles.root}
      data-add-card-open={isAddCardOpen ? 'true' : 'false'}
      data-add-card-phase={addCardPhase}
    >
      <div className={playgroundStyles.composition}>
        <AccountSummary
          title="Account"
          balance="$124.7"
          cardCount={hasAddedCard ? 2 : 1}
          overlaySlotClassName={overlaySlotClassName}
          stackSlotClassName={playgroundStyles.concealStackDuringAddCardExpand}
          panelShellClassName={panelShellClassName}
          cardStack={
            <div
              className={playgroundStyles.stackPreview}
              data-added-card-visible={hasAddedCard ? 'true' : 'false'}
              data-add-card-phase={addCardPhase}
            >
              {hasAddedCard ? (
                <div className={playgroundStyles.addedStackCard} aria-hidden="true">
                  <div className={playgroundStyles.addedStackCardLogo}>
                    {addedStackIssuerLabel}
                  </div>
                  <div className={playgroundStyles.addedStackCardFooter}>
                    <span>Burenok E</span>
                    <span>•••• {addedStackLastFour}</span>
                  </div>
                </div>
              ) : null}
              <div className={playgroundStyles.primaryStackCard}>
                <BankCard />
              </div>
            </div>
          }
          overlayLayer={
            <AddCardFormDialog
              placement="stack"
              open={isAddCardOpen}
              onClose={handleCloseAddCard}
              onSuccessStart={handleAddCardSuccessStart}
              onSuccessComplete={handleAddCardSuccessComplete}
            />
          }
          detailsAction={{
            label: 'Add',
            onClick: handleOpenAddCard,
          }}
        />
      </div>

      <header className={playgroundStyles.header}>
        <h1 className={playgroundStyles.title}>Account card stack space</h1>
        <p className={playgroundStyles.description}>
          Static composition space for the account summary and the future
          animated card stack.
        </p>
      </header>
    </main>
  )
}
