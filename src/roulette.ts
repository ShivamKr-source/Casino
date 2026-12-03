export const WHEEL_ORDER: readonly number[] = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
  5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
]

const RED_NUMBERS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
])

export type PocketColor = 'red' | 'black' | 'green'

export function numberColor(number: number): PocketColor {
  if (number === 0) return 'green'
  return RED_NUMBERS.has(number) ? 'red' : 'black'
}

export const CHIP_VALUES = [1, 5, 25, 100] as const
export type ChipValue = (typeof CHIP_VALUES)[number]

const PAYOUTS = {
  straight: 35,
  split: 17,
  street: 11,
  corner: 8,
  'six-line': 5,
  'zero-trio': 11,
  'first-four': 8,
  column: 2,
  dozen: 2,
  'even-money': 1,
} as const

export type BetType = keyof typeof PAYOUTS

export interface Bet {
  id: string
  type: BetType
  label: string
  numbers: readonly number[]
  payout: number
}

const TABLE_NUMBERS = Array.from({ length: 36 }, (_, index) => index + 1)

function bet(type: BetType, label: string, numbers: readonly number[], id = `${type}-${numbers.join('-')}`): Bet {
  return { id, type, label, numbers, payout: PAYOUTS[type] }
}

function buildBets(): readonly Bet[] {
  const bets = [0, ...TABLE_NUMBERS].map((number) => bet('straight', `Straight up ${number}`, [number]))

  for (const number of [1, 2, 3]) {
    bets.push(bet('split', `Split 0 / ${number}`, [0, number]))
  }
  bets.push(
    bet('zero-trio', 'Zero trio 0 / 1 / 2', [0, 1, 2]),
    bet('zero-trio', 'Zero trio 0 / 2 / 3', [0, 2, 3]),
    bet('first-four', 'First four', [0, 1, 2, 3]),
  )

  for (let start = 1; start <= 34; start += 3) {
    bets.push(bet('street', `Street ${start}–${start + 2}`, [start, start + 1, start + 2]))
    for (const number of [start, start + 1]) {
      bets.push(bet('split', `Split ${number} / ${number + 1}`, [number, number + 1]))
    }

    if (start === 34) continue

    for (const number of [start, start + 1, start + 2]) {
      bets.push(bet('split', `Split ${number} / ${number + 3}`, [number, number + 3]))
    }
    for (const number of [start, start + 1]) {
      const numbers = [number, number + 1, number + 3, number + 4]
      bets.push(bet('corner', `Corner ${numbers.join(' / ')}`, numbers))
    }
    bets.push(bet('six-line', `Six line ${start}–${start + 5}`, TABLE_NUMBERS.slice(start - 1, start + 5)))
  }

  for (const index of [1, 2, 3]) {
    const start = (index - 1) * 12
    bets.push(
      bet('column', `Column ${index}`, TABLE_NUMBERS.filter((number) => (number - index) % 3 === 0), `column-${index}`),
      bet('dozen', `${['First', 'Second', 'Third'][index - 1]} dozen`, TABLE_NUMBERS.slice(start, start + 12), `dozen-${index}`),
    )
  }

  bets.push(
    bet('even-money', '1–18', TABLE_NUMBERS.slice(0, 18), 'low'),
    bet('even-money', 'Even', TABLE_NUMBERS.filter((number) => number % 2 === 0), 'even'),
    bet('even-money', 'Red', TABLE_NUMBERS.filter((number) => numberColor(number) === 'red'), 'red'),
    bet('even-money', 'Black', TABLE_NUMBERS.filter((number) => numberColor(number) === 'black'), 'black'),
    bet('even-money', 'Odd', TABLE_NUMBERS.filter((number) => number % 2 === 1), 'odd'),
    bet('even-money', '19–36', TABLE_NUMBERS.slice(18), 'high'),
  )

  return bets
}

export const BETS = buildBets()
export const BETS_BY_ID: ReadonlyMap<string, Bet> = new Map(BETS.map((entry) => [entry.id, entry]))

export function randomOutcome(): number {
  const draw = new Uint32Array(1)
  const range = 2 ** 32
  const limit = range - (range % WHEEL_ORDER.length)

  // Reject the extra values so every pocket has exactly as many possible draws.
  do {
    globalThis.crypto.getRandomValues(draw)
  } while (draw[0] >= limit)

  return WHEEL_ORDER[draw[0] % WHEEL_ORDER.length]
}
