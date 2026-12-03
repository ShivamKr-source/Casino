import { useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, MouseEvent } from 'react'
import { BETS, BETS_BY_ID, numberColor } from './roulette'
import type { Bet, BetType } from './roulette'
import './betting-table.css'

type DisplayWager = { betId: string; amount: number }

type BettingTableProps = {
  disabled?: boolean
  placedBets: readonly DisplayWager[]
  winningBets?: readonly DisplayWager[]
  winningNumber?: number | null
  onPlaceBet: (betId: string, origin: HTMLElement) => void
}

type Alignment = 'start' | 'center' | 'end'
type Anchor = { row: number; column: number; x: Alignment; y: Alignment }

const mainRows = [
  Array.from({ length: 12 }, (_, index) => (index + 1) * 3),
  Array.from({ length: 12 }, (_, index) => index * 3 + 2),
  Array.from({ length: 12 }, (_, index) => index * 3 + 1),
]
const outsideIds = ['low', 'even', 'red', 'black', 'odd', 'high']
const outsideLabels = ['1–18', 'Even', 'Red', 'Black', 'Odd', '19–36']
const dozenLabels = ['1st 12', '2nd 12', '3rd 12']
const betCategories: { value: BetType; label: string }[] = [
  { value: 'straight', label: 'Straight up' },
  { value: 'split', label: 'Split' },
  { value: 'street', label: 'Street' },
  { value: 'corner', label: 'Corner' },
  { value: 'six-line', label: 'Six-line' },
  { value: 'zero-trio', label: 'Zero trio' },
  { value: 'first-four', label: 'First four' },
  { value: 'column', label: 'Column' },
  { value: 'dozen', label: 'Dozen' },
  { value: 'even-money', label: 'Even money' },
]
const betsByType = new Map(betCategories.map(({ value }) => [value, BETS.filter((bet) => bet.type === value)]))
const edgeTypes = new Set<BetType>(['split', 'street', 'corner', 'six-line', 'zero-trio', 'first-four'])
const edgeBets = BETS.filter((bet) => edgeTypes.has(bet.type))
const arrowOffsets = new Map([
  ['ArrowUp', [0, -1]],
  ['ArrowDown', [0, 1]],
  ['ArrowLeft', [-1, 0]],
  ['ArrowRight', [1, 0]],
])

function betFor(id: string) {
  const bet = BETS_BY_ID.get(id)
  if (!bet) throw new Error(`Unknown roulette bet: ${id}`)
  return bet
}

function numberPosition(number: number) {
  return {
    row: 3 - ((number - 1) % 3),
    column: 2 + Math.floor((number - 1) / 3),
  }
}

function edgePosition({ type, numbers }: Bet): Anchor {
  const positions = numbers.filter(Boolean).map(numberPosition)
  const row = Math.min(...positions.map((position) => position.row))
  const column = positions[0].column

  if (numbers.includes(0)) {
    return { row: type === 'first-four' ? 3 : row, column, x: 'start', y: type === 'split' ? 'center' : 'end' }
  }

  switch (type) {
    case 'split':
      return positions[0].column === positions[1].column
        ? { row, column, x: 'center', y: 'end' }
        : { row, column, x: 'end', y: 'center' }
    case 'corner':
      return { row, column, x: 'end', y: 'end' }
    case 'street':
      return { row: 3, column, x: 'center', y: 'end' }
    default:
      return { row: 3, column, x: 'end', y: 'end' }
  }
}

function cellStyle(row: number, column: number): CSSProperties {
  return {
    '--board-row': row,
    '--board-column': column,
    '--mobile-row': column,
    '--mobile-column': 4 - row,
  } as CSSProperties
}

function edgeStyle(anchor: Anchor): CSSProperties {
  const flipped = { start: 'end', center: 'center', end: 'start' } as const
  const offsets = { start: '-50%', center: '0%', end: '50%' }

  return {
    ...cellStyle(anchor.row, anchor.column),
    '--edge-x': anchor.x,
    '--edge-y': anchor.y,
    '--edge-dx': offsets[anchor.x],
    '--edge-dy': offsets[anchor.y],
    '--mobile-edge-x': flipped[anchor.y],
    '--mobile-edge-y': anchor.x,
    '--mobile-edge-dx': offsets[flipped[anchor.y]],
    '--mobile-edge-dy': offsets[anchor.x],
  } as CSSProperties
}

function collectChips(wagers: readonly DisplayWager[]) {
  const stacks = new Map<string, { total: number; count: number; chip: number }>()
  for (const { betId, amount } of wagers) {
    const previous = stacks.get(betId)
    stacks.set(betId, {
      total: (previous?.total ?? 0) + amount,
      count: (previous?.count ?? 0) + 1,
      chip: amount,
    })
  }
  return stacks
}

function moveTableFocus(event: KeyboardEvent<HTMLDivElement>) {
  const direction = arrowOffsets.get(event.key)
  const source = (event.target as HTMLElement).closest<HTMLButtonElement>('.bet-spot')
  if (!direction || !source) return

  const [horizontal, vertical] = direction
  const startingBox = source.getBoundingClientRect()
  let bestScore = Infinity
  let next: HTMLButtonElement | undefined

  for (const target of event.currentTarget.querySelectorAll<HTMLButtonElement>('.bet-spot:enabled')) {
    const box = target.getBoundingClientRect()
    const x = box.left + box.width / 2 - startingBox.left - startingBox.width / 2
    const y = box.top + box.height / 2 - startingBox.top - startingBox.height / 2
    const forward = x * horizontal + y * vertical
    const sideways = Math.abs(x * vertical + y * horizontal)
    if (forward < 4) continue
    const score = forward + sideways * 3
    if (score < bestScore) {
      bestScore = score
      next = target
    }
  }

  if (next) {
    event.preventDefault()
    next.focus()
  }
}

export function BettingTable({
  disabled = false,
  placedBets,
  winningBets = [],
  winningNumber,
  onPlaceBet,
}: BettingTableProps) {
  const [hoveredBetId, setHoveredBetId] = useState<string>()
  const [focusedBetId, setFocusedBetId] = useState<string>()
  const [touchBetId, setTouchBetId] = useState<string>()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [category, setCategory] = useState<BetType>('straight')
  const [pickedBetId, setPickedBetId] = useState('straight-0')
  const touchStartBet = useRef<string | undefined>(undefined)

  const chipStacks = collectChips(placedBets)
  const paidBets = new Set(winningBets.map(({ betId }) => betId))
  const pickerBets = betsByType.get(category) ?? []
  const pickedBet = betFor(pickedBetId)
  const previewId = focusedBetId ?? hoveredBetId ?? touchBetId ?? (pickerOpen ? pickedBetId : undefined)
  const preview = previewId ? betFor(previewId) : undefined
  const covered = disabled ? [] : preview?.numbers ?? []

  function activateSpot(event: MouseEvent<HTMLButtonElement>, betId: string) {
    const pointerType = (event.nativeEvent as PointerEvent).pointerType
    const fromTouch = pointerType === 'touch' || (!pointerType && event.detail > 0 && touchStartBet.current === betId)
    touchStartBet.current = undefined
    if (fromTouch && touchBetId !== betId) {
      setTouchBetId(betId)
      return
    }
    onPlaceBet(betId, event.currentTarget)
  }

  function renderSpot(bet: Bet, label: string, extraClass: string, style?: CSSProperties, number?: number) {
    const stack = chipStacks.get(bet.id)
    const paid = paidBets.has(bet.id)
    const edge = edgeTypes.has(bet.type)

    return (
      <button
        className={`bet-spot ${extraClass}`}
        key={bet.id}
        type="button"
        style={style}
        disabled={disabled}
        aria-label={`${bet.label}, pays ${bet.payout} to 1${stack ? `, ${stack.total} credits placed` : ''}`}
        tabIndex={edge ? -1 : undefined}
        data-bet-id={bet.id}
        data-covered={number !== undefined && covered.includes(number) ? 'true' : undefined}
        data-winning={number === winningNumber && number !== undefined ? 'true' : undefined}
        data-paid={paid || undefined}
        data-selected={touchBetId === bet.id || undefined}
        onPointerDown={(event) => {
          touchStartBet.current = event.pointerType === 'touch' ? bet.id : undefined
        }}
        onPointerCancel={() => { touchStartBet.current = undefined }}
        onPointerEnter={(event) => {
          if (event.pointerType !== 'touch') setHoveredBetId(bet.id)
        }}
        onPointerLeave={() => setHoveredBetId((id) => id === bet.id ? undefined : id)}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) setFocusedBetId(bet.id)
        }}
        onBlur={() => setFocusedBetId((id) => id === bet.id ? undefined : id)}
        onClick={(event) => activateSpot(event, bet.id)}
      >
        {!edge && <span className="bet-face">{label}</span>}
        {stack && (
          <span
            key={stack.total}
            className="felt-chip-stack"
            data-chip={stack.chip}
            data-stack={stack.count > 1 ? 'true' : undefined}
            aria-hidden="true"
          >
            {stack.total}
          </span>
        )}
      </button>
    )
  }

  return (
    <section className="roulette-table" aria-label="Roulette betting board">
      <div className="table-toolbar">
        <div className="bet-preview" id="bet-preview">
          {disabled ? (
            <span className="table-locked">Bets closed</span>
          ) : preview ? (
            <>
              <strong>{preview.label}</strong>
              <span className="preview-odds">Pays {preview.payout}:1</span>
              <span className="preview-numbers" title={preview.numbers.join(', ')}>{preview.numbers.join(', ')}</span>
            </>
          ) : (
            <>
              <span className="pointer-bet-hint">Hover or focus a bet to see its payout.</span>
              <span className="touch-bet-hint">Tap to preview. Tap again to place.</span>
            </>
          )}
        </div>
        <button
          className="bet-picker-toggle"
          type="button"
          aria-expanded={pickerOpen}
          aria-controls="bet-picker"
          disabled={disabled}
          onClick={(event) => {
            setTouchBetId(undefined)
            setPickerOpen(!pickerOpen)
            if (!pickerOpen && window.matchMedia('(max-width: 600px)').matches) {
              const board = event.currentTarget.closest('.roulette-table')
              requestAnimationFrame(() => board?.scrollIntoView({ block: 'start', behavior: 'instant' }))
            }
          }}
        >
          Bet picker <span className="picker-chevron" aria-hidden="true" />
        </button>
      </div>
      <div className="bet-picker" id="bet-picker" hidden={!pickerOpen}>
        <label>
          Bet type
          <select
            value={category}
            disabled={disabled}
            onChange={(event) => {
              const type = event.currentTarget.value as BetType
              setCategory(type)
              setPickedBetId(betsByType.get(type)?.[0].id ?? 'straight-0')
              setTouchBetId(undefined)
            }}
          >
            {betCategories.map(({ value, label }) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>
        <label>
          Covered numbers
          <select
            value={pickedBetId}
            disabled={disabled}
            onChange={(event) => {
              setPickedBetId(event.currentTarget.value)
              setTouchBetId(undefined)
            }}
          >
            {pickerBets.map((bet) => <option value={bet.id} key={bet.id}>{bet.label}</option>)}
          </select>
        </label>
        <button
          className="picker-place"
          type="button"
          disabled={disabled}
          aria-describedby="picked-bet-preview"
          onClick={(event) => {
            const board = event.currentTarget.closest('.roulette-table')
            const spot = board?.querySelector<HTMLElement>(`[data-bet-id="${pickedBetId}"]`)
            onPlaceBet(pickedBetId, spot ?? event.currentTarget)
          }}
        >
          Place bet
        </button>
        <div className="picked-bet-preview" id="picked-bet-preview" aria-live="polite">
          <span>Pays {pickedBet.payout}:1</span> <span>{pickedBet.numbers.join(', ')}</span>
        </div>
      </div>

      <div className="felt-table">
        <span className="table-keyboard-help" id="table-keyboard-help">
          Use arrow keys to move between number cells and shared edges. The bet picker also lists every wager.
        </span>
        <div
          className="felt-number-grid"
          role="group"
          aria-label="Numbers and column bets"
          aria-describedby="table-keyboard-help"
          onKeyDown={moveTableFocus}
        >
          {renderSpot(betFor('straight-0'), '0', 'zero-spot', undefined, 0)}
          {mainRows.map((numbers, row) => (
            numbers.map((number, column) => (
              renderSpot(betFor(`straight-${number}`), String(number), `number-spot spot-${numberColor(number)} board-row-${row + 1}`, cellStyle(row + 1, column + 2), number)
            )).concat(renderSpot(betFor(`column-${3 - row}`), '2:1', `column-spot board-row-${row + 1}`, cellStyle(row + 1, 14)))
          ))}
          {edgeBets.map((bet) => renderSpot(bet, '', 'edge-spot', edgeStyle(edgePosition(bet))))}
        </div>
        <div className="felt-outside-group" role="group" aria-label="Dozens and even-money bets">
          <div className="felt-dozens">
            {dozenLabels.map((label, index) => renderSpot(betFor(`dozen-${index + 1}`), label, 'outside-spot dozen-spot'))}
          </div>
          <div className="felt-outside">
            {outsideIds.map((id, index) => renderSpot(betFor(id), outsideLabels[index], `outside-spot outside-${id}`))}
          </div>
        </div>
      </div>
    </section>
  )
}
