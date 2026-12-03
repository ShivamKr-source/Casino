import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canRepeat, gameReducer, HISTORY_LIMIT, initialGame, parseSavedGame, type Wager } from '../src/game.ts'
import { BETS, BETS_BY_ID, WHEEL_ORDER, numberColor, randomOutcome } from '../src/roulette.ts'

function pendingRound(wagers: Wager[], outcome: number) {
  const game = wagers.reduce((state, wager) => gameReducer(state, { type: 'place', ...wager }), initialGame())
  return gameReducer(game, { type: 'spin', id: 'round-1', outcome })
}

function playRound(wagers: Wager[], outcome: number) {
  return gameReducer(pendingRound(wagers, outcome), { type: 'settle', id: 'round-1' })
}

test('the wheel has one of every pocket and alternates between red and black after zero', () => {
  assert.deepEqual(WHEEL_ORDER, [
    0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
    5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
  ])
  assert.equal(numberColor(0), 'green')
  for (const [index, number] of WHEEL_ORDER.slice(1).entries()) {
    assert.equal(numberColor(number), index % 2 === 0 ? 'red' : 'black')
  }
})

test('the outcome sampler rejects draws that would bias the pocket distribution', (context) => {
  let nextValue = 0
  const draws = [2 ** 32 - 1, ...WHEEL_ORDER.keys()]
  const getRandomValues = context.mock.method(globalThis.crypto, 'getRandomValues', (buffer: Uint32Array) => {
    buffer[0] = draws[nextValue]
    nextValue += 1
    return buffer
  })

  assert.deepEqual(WHEEL_ORDER.map(() => randomOutcome()), WHEEL_ORDER)
  assert.equal(getRandomValues.mock.callCount(), WHEEL_ORDER.length + 1)
})

test('each listed wager resolves across all 37 pockets', () => {
  const counts = new Map<string, number>()
  for (const bet of BETS) counts.set(bet.type, (counts.get(bet.type) ?? 0) + 1)
  assert.deepEqual(Object.fromEntries(counts), {
    straight: 37, split: 60, street: 12, corner: 22, 'six-line': 11, 'zero-trio': 2,
    'first-four': 1, column: 3, dozen: 3, 'even-money': 6,
  })
  assert.equal(BETS_BY_ID.size, BETS.length)

  for (const bet of BETS) {
    for (const outcome of WHEEL_ORDER) {
      const settled = playRound([{ betId: bet.id, amount: 25 }], outcome)
      const balance = bet.numbers.includes(outcome) ? 1_000 + 25 * bet.payout : 975
      assert.equal(settled.balance, balance, `${bet.id} on ${outcome}`)
    }
  }
})

test('winning payouts return the stake and the advertised profit', () => {
  const winners = [
    { betId: 'straight-0', outcome: 0, profit: 35 },
    { betId: 'split-0-1', outcome: 0, profit: 17 },
    { betId: 'street-1-2-3', outcome: 2, profit: 11 },
    { betId: 'corner-1-2-4-5', outcome: 4, profit: 8 },
    { betId: 'six-line-1-2-3-4-5-6', outcome: 6, profit: 5 },
    { betId: 'zero-trio-0-2-3', outcome: 0, profit: 11 },
    { betId: 'first-four-0-1-2-3', outcome: 0, profit: 8 },
    { betId: 'column-1', outcome: 31, profit: 2 },
    { betId: 'dozen-3', outcome: 36, profit: 2 },
    { betId: 'red', outcome: 1, profit: 1 },
  ]

  for (const { betId, outcome, profit } of winners) {
    const game = playRound([{ betId, amount: 25 }], outcome)
    assert.equal(game.balance, 1_000 + 25 * profit, betId)
    assert.equal(game.history[0].payout, 25 * (profit + 1), betId)
  }

  const outside = BETS.filter(({ type }) => ['column', 'dozen', 'even-money'].includes(type))
  for (const { id } of outside) {
    assert.equal(playRound([{ betId: id, amount: 25 }], 0).balance, 975, id)
  }
})

test('overlapping wagers pay independently and repeating, undoing, and clearing debit or refund exact stakes', () => {
  const wagers: Wager[] = [
    { betId: 'red', amount: 25 },
    { betId: 'split-1-2', amount: 25 },
    { betId: 'straight-1', amount: 25 },
  ]
  const settled = playRound(wagers, 1)
  assert.equal(settled.balance, 2_325)
  assert.equal(settled.history[0].net, 1_325)
  assert.equal(canRepeat(settled), true)

  const repeated = gameReducer(settled, { type: 'repeat' })
  assert.deepEqual(repeated.wagers, wagers)
  assert.equal(repeated.balance, 2_250)
  assert.equal(canRepeat(repeated), false)

  const undone = gameReducer(repeated, { type: 'undo' })
  assert.equal(undone.balance, 2_275)
  assert.deepEqual(undone.wagers, wagers.slice(0, -1))
  assert.deepEqual(gameReducer(undone, { type: 'clear' }), settled)
})

test('a pending round locks wagering and repeated or stale actions cannot pay twice', () => {
  const pending = pendingRound([{ betId: 'red', amount: 25 }], 1)
  assert.equal(pending.balance, 975)
  assert.equal(gameReducer(pending, { type: 'spin', id: 'round-2', outcome: 2 }), pending)
  assert.equal(gameReducer(pending, { type: 'place', betId: 'red', amount: 1 }), pending)
  assert.equal(gameReducer(pending, { type: 'remove-bet', betId: 'red' }), pending)
  assert.equal(gameReducer(pending, { type: 'undo' }), pending)
  assert.equal(gameReducer(pending, { type: 'clear' }), pending)
  assert.equal(gameReducer(pending, { type: 'repeat' }), pending)
  assert.equal(gameReducer(pending, { type: 'reset' }), pending)
  assert.equal(gameReducer(pending, { type: 'settle', id: 'round-2' }), pending)

  const settled = gameReducer(pending, { type: 'settle', id: 'round-1' })
  assert.equal(settled.balance, 1_025)
  assert.equal(gameReducer(settled, { type: 'settle', id: 'round-1' }), settled)
})

test('removing a bet returns every chip on that target and preserves the order of the other wagers', () => {
  const wagers: Wager[] = [
    { betId: 'red', amount: 5 },
    { betId: 'even', amount: 25 },
    { betId: 'red', amount: 25 },
    { betId: 'straight-0', amount: 1 },
    { betId: 'red', amount: 1 },
  ]
  const game = wagers.reduce((state, wager) => gameReducer(state, { type: 'place', ...wager }), initialGame())
  assert.equal(game.balance, 943)
  assert.equal(gameReducer(game, { type: 'remove-bet', betId: 'black' }), game)

  const removed = gameReducer(game, { type: 'remove-bet', betId: 'red' })
  assert.equal(removed.balance, 974)
  assert.deepEqual(removed.wagers, [wagers[1], wagers[3]])
  assert.equal(gameReducer(removed, { type: 'remove-bet', betId: 'red' }), removed)
  assert.deepEqual(parseSavedGame(JSON.stringify(removed)), removed)

  const undone = gameReducer(removed, { type: 'undo' })
  assert.deepEqual(undone.wagers, [wagers[1]])
  assert.equal(undone.balance, 975)
})

test('reopening a pending save restores its outcome and reopening the settled save preserves the payout', () => {
  const pending = pendingRound([{ betId: 'straight-0', amount: 25 }], 0)
  const settled = parseSavedGame(JSON.stringify(pending))
  assert.equal(settled.balance, 1_875)
  assert.equal(settled.pending, null)
  assert.equal(settled.history[0].outcome, 0)
  assert.equal(settled.history[0].id, 'round-1')
  assert.deepEqual(parseSavedGame(JSON.stringify(settled)), settled)
  assert.deepEqual(parseSavedGame('{}'), initialGame())
})

test('the history keeps the latest 200 rounds in settlement order across refresh', () => {
  const startedAt = Date.UTC(2026, 0, 1)
  const roundIds = []
  let game = initialGame()

  for (let index = 0; index < 203; index += 1) {
    const id = 'round-' + index
    roundIds.unshift(id)
    game = gameReducer(game, { type: 'place', betId: 'red', amount: 1 })
    game = gameReducer(game, { type: 'spin', id, outcome: 1, startedAt: startedAt + index * 4_500 })
    game = gameReducer(game, { type: 'settle', id })
  }

  assert.equal(HISTORY_LIMIT, 200)
  assert.deepEqual(game.history.map(({ id }) => id), roundIds.slice(0, 200))
  assert.equal(game.history[0].startedAt, startedAt + 202 * 4_500)
  assert.deepEqual(parseSavedGame(JSON.stringify(game)), game)

  const oversizedSave = { ...game, history: [...game.history, { ...game.history[0], id: 'older' }] }
  assert.deepEqual(parseSavedGame(JSON.stringify(oversizedSave)), game)
})

test('refresh preserves a pending spin timestamp and keeps older records with missing or invalid timestamps', () => {
  const legacyRound = playRound([{ betId: 'red', amount: 25 }], 1)
  const withWager = gameReducer(legacyRound, { type: 'place', betId: 'straight-0', amount: 25 })
  const startedAt = Date.UTC(2026, 0, 1)
  const pending = gameReducer(withWager, { type: 'spin', id: 'round-2', outcome: 0, startedAt })
  assert.equal(pending.pending?.startedAt, startedAt)

  const restored = parseSavedGame(JSON.stringify(pending))
  assert.equal(restored.history[0].startedAt, startedAt)
  assert.deepEqual(restored.history[1], legacyRound.history[0])
  assert.equal(restored.history[1].startedAt, undefined)
  assert.deepEqual(restored, gameReducer(pending, { type: 'settle', id: 'round-2' }))
  assert.deepEqual(parseSavedGame(JSON.stringify(restored)), restored)

  const invalidTimestampSave = {
    ...legacyRound,
    history: [{ ...legacyRound.history[0], startedAt: 'yesterday' }],
  }
  assert.deepEqual(parseSavedGame(JSON.stringify(invalidTimestampSave)), legacyRound)
})
