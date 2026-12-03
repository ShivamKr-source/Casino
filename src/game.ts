import { BETS_BY_ID, CHIP_VALUES, WHEEL_ORDER, type ChipValue } from './roulette.ts'

export const STORAGE_KEY = 'roulette.game.v1'
export const STARTING_BALANCE = 1000
export const HISTORY_LIMIT = 200

export interface Wager {
  betId: string
  amount: ChipValue
}

export interface PendingRound {
  id: string
  outcome: number
  startedAt?: number
}

export interface Round extends PendingRound {
  wagers: Wager[]
  total: number
  payout: number
  net: number
}

export interface GameState {
  balance: number
  wagers: Wager[]
  history: Round[]
  pending: PendingRound | null
}

type SavedOutcome = Pick<PendingRound, 'id' | 'outcome'> & { startedAt?: unknown }

export type GameAction =
  | { type: 'place'; betId: string; amount: ChipValue }
  | { type: 'remove-bet'; betId: string }
  | { type: 'undo' }
  | { type: 'clear' }
  | { type: 'repeat' }
  | ({ type: 'spin' } & PendingRound)
  | { type: 'settle'; id: string }
  | { type: 'reset' }

export function initialGame(): GameState {
  return { balance: STARTING_BALANCE, wagers: [], history: [], pending: null }
}

export function totalWager(wagers: readonly Wager[]): number {
  return wagers.reduce((total, wager) => total + wager.amount, 0)
}

export function canRepeat(game: GameState): boolean {
  const lastRound = game.history[0]
  return Boolean(lastRound && !game.pending && !game.wagers.length && game.balance >= lastRound.total)
}

function isChipValue(value: unknown): value is ChipValue {
  return CHIP_VALUES.some((chip) => chip === value)
}

function isPocket(value: unknown): value is number {
  return typeof value === 'number' && WHEEL_ORDER.includes(value)
}

function readOutcome({ id, outcome, startedAt }: SavedOutcome): PendingRound {
  if (typeof startedAt === 'number' && Number.isSafeInteger(startedAt) && startedAt >= 0 && startedAt <= 8.64e15) {
    return { id, outcome, startedAt }
  }
  return { id, outcome }
}

export function wagerPayout(betId: string, stake: number, outcome: number): number {
  const bet = BETS_BY_ID.get(betId)
  return bet?.numbers.includes(outcome) ? stake * (bet.payout + 1) : 0
}

function scoreRound(result: SavedOutcome, wagers: Wager[]): Round {
  const total = totalWager(wagers)
  let payout = 0

  for (const { betId, amount } of wagers) payout += wagerPayout(betId, amount, result.outcome)

  return { ...readOutcome(result), wagers, total, payout, net: payout - total }
}

export function gameReducer(game: GameState, action: GameAction): GameState {
  if (action.type === 'settle') {
    if (game.pending?.id !== action.id) return game

    const round = scoreRound(game.pending, game.wagers)
    return {
      balance: game.balance + round.payout,
      wagers: [],
      history: [round, ...game.history].slice(0, HISTORY_LIMIT),
      pending: null,
    }
  }

  if (game.pending) return game

  switch (action.type) {
    case 'place': {
      const { betId, amount } = action
      if (!BETS_BY_ID.has(betId) || !isChipValue(amount) || amount > game.balance) return game

      return { ...game, balance: game.balance - amount, wagers: [...game.wagers, { betId, amount }] }
    }
    case 'remove-bet': {
      let refund = 0
      const wagers = game.wagers.filter((wager) => {
        if (wager.betId !== action.betId) return true
        refund += wager.amount
        return false
      })
      if (!refund) return game
      return { ...game, balance: game.balance + refund, wagers }
    }
    case 'undo': {
      const lastWager = game.wagers.at(-1)
      if (!lastWager) return game

      return { ...game, balance: game.balance + lastWager.amount, wagers: game.wagers.slice(0, -1) }
    }
    case 'clear': {
      if (!game.wagers.length) return game

      return { ...game, balance: game.balance + totalWager(game.wagers), wagers: [] }
    }
    case 'repeat': {
      if (!canRepeat(game)) return game

      const lastRound = game.history[0]
      return { ...game, balance: game.balance - lastRound.total, wagers: [...lastRound.wagers] }
    }
    case 'spin': {
      const { id, outcome } = action
      if (!game.wagers.length || !id || !isPocket(outcome) || game.history.some((round) => round.id === id)) return game

      return { ...game, pending: readOutcome(action) }
    }
    case 'reset':
      return initialGame()
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isSavedOutcome(value: unknown): value is SavedOutcome {
  return isRecord(value) && typeof value.id === 'string' && value.id.length > 0 && isPocket(value.outcome)
}

function isWagerList(value: unknown): value is Wager[] {
  return Array.isArray(value) && value.every((wager: unknown) => (
    isRecord(wager) && typeof wager.betId === 'string' && BETS_BY_ID.has(wager.betId) && isChipValue(wager.amount)
  ))
}

function isSavedRound(value: unknown): value is SavedOutcome & { wagers: Wager[] } {
  return isSavedOutcome(value) && 'wagers' in value && isWagerList(value.wagers) && value.wagers.length > 0
}

export function parseSavedGame(raw: string | null): GameState {
  if (raw === null) return initialGame()

  let saved: unknown
  try {
    saved = JSON.parse(raw)
  } catch {
    return initialGame()
  }

  if (!isRecord(saved)) return initialGame()
  const { balance, wagers, history, pending } = saved

  if (typeof balance !== 'number' || !Number.isSafeInteger(balance) || balance < 0 || !isWagerList(wagers)) {
    return initialGame()
  }
  if (!Array.isArray(history) || !history.every(isSavedRound)) return initialGame()
  if (pending !== null && (!isSavedOutcome(pending) || !wagers.length)) return initialGame()

  const pendingRound = pending && readOutcome(pending)
  const game: GameState = {
    balance,
    wagers,
    history: history.slice(0, HISTORY_LIMIT).map((round) => scoreRound(round, round.wagers)),
    pending: pendingRound,
  }

  if (pendingRound && game.history.some((round) => round.id === pendingRound.id)) {
    return { ...game, wagers: [], pending: null }
  }
  return pendingRound ? gameReducer(game, { type: 'settle', id: pendingRound.id }) : game
}
