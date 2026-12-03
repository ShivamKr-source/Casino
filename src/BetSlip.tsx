import { useRef, type MouseEvent } from 'react'
import type { Wager } from './game'
import { BETS_BY_ID } from './roulette'
import './bet-slip.css'

const credits = new Intl.NumberFormat('en-US')

interface BetSlipProps {
  wagers: readonly Wager[]
  disabled?: boolean
  onRemoveBet: (betId: string) => void
}

export function BetSlip({ wagers, disabled, onRemoveBet }: BetSlipProps) {
  const toggle = useRef<HTMLElement>(null)
  const groups = new Map<string, { stake: number; chips: number }>()

  for (const { betId, amount } of wagers) {
    const group = groups.get(betId)
    groups.set(betId, { stake: (group?.stake ?? 0) + amount, chips: (group?.chips ?? 0) + 1 })
  }

  function removeBet(event: MouseEvent<HTMLButtonElement>, betId: string) {
    if (document.activeElement === event.currentTarget) {
      const row = event.currentTarget.closest('li')
      const next = row?.nextElementSibling ?? row?.previousElementSibling
      const focusTarget = next?.querySelector('button') ?? toggle.current
      focusTarget?.focus()
    }
    onRemoveBet(betId)
  }

  return (
    <details className="bet-slip">
      <summary ref={toggle} className="bet-slip-toggle">
        <span className="bet-slip-chip" aria-hidden="true" />
        <span className="bet-slip-title">Bet slip</span>
        <span className="bet-slip-count">{groups.size ? groups.size + (groups.size === 1 ? ' bet' : ' bets') : 'No bets'}</span>
        <span className="bet-slip-chevron" aria-hidden="true" />
      </summary>

      {groups.size === 0 ? (
        <p className="bet-slip-empty">Place a chip on the table to add a bet.</p>
      ) : (
        <ul className="bet-slip-list">
          {Array.from(groups, ([id, { stake, chips }]) => {
            const bet = BETS_BY_ID.get(id)
            if (!bet) return null

            return (
              <li className="bet-slip-item" key={id}>
                <div className="bet-slip-selection">
                  <strong>{bet.label}</strong>
                  <span>Pays {bet.payout}:1 · {chips} {chips === 1 ? 'chip' : 'chips'}</span>
                </div>
                <span className="bet-slip-stake">{credits.format(stake)} <small>CR</small></span>
                <button
                  className="bet-slip-remove"
                  type="button"
                  aria-label={'Remove ' + bet.label + ' bet'}
                  disabled={disabled}
                  onClick={(event) => removeBet(event, id)}
                >
                  Remove
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </details>
  )
}
