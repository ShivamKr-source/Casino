import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Atmosphere } from './Atmosphere'
import { BetSlip } from './BetSlip'
import { BettingTable } from './BettingTable'
import {
  canRepeat, gameReducer, initialGame, parseSavedGame, STORAGE_KEY, totalWager,
  type GameAction, type GameState, type Wager,
} from './game'
import { BETS_BY_ID, CHIP_VALUES, numberColor, randomOutcome, type ChipValue } from './roulette'
import { RouletteAudio } from './roulette-audio'
import { Telemetry } from './Telemetry'
import { SPIN_DURATION_MS, Wheel } from './Wheel'

const formatCredits = new Intl.NumberFormat('en-US').format
const CHIP_CLASSES: Record<ChipValue, string> = { 1: 'ivory', 5: 'ruby', 25: 'jade', 100: 'violet' }
const MUTE_KEY = 'roulette.audio.muted.v1'
const EFFECTS_OFF_KEY = 'roulette.effects.off.v1'
const REDUCED_SPIN_SOUND_MS = 280
const RECENT_SPINS = 12
const speaker = <path d="M4 9h4l5-4v14l-5-4H4z" />

const ICONS = {
  wallet: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M16 10h5v4h-5a2 2 0 0 1 0-4Z" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.3 9a2.7 2.7 0 0 1 5.4.1c0 1.6-2.7 1.9-2.7 3.8m0 3h.01" /></>,
  reset: <><path d="M4 12a8 8 0 1 1 2.5 5.8M4 6v6h6" /></>,
  undo: <path d="m9 6-5 5 5 5m-5-5h11a4 4 0 0 1 0 8" />,
  clear: <><path d="M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14M10 10v6m4-6v6" /></>,
  repeat: <path d="m17 3 4 4-4 4m4-4H7a4 4 0 0 0-4 4m4 10-4-4 4-4m-4 4h14a4 4 0 0 0 4-4" />,
  play: <path d="M8 5.8v12.4L18 12 8 5.8Z" fill="currentColor" strokeLinejoin="round" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  sound: <>{speaker}<path d="M16 9a4.5 4.5 0 0 1 0 6m2.5-8.5a8 8 0 0 1 0 11" /></>,
  muted: <>{speaker}<path d="m16.5 10 4 4m0-4-4 4" /></>,
  telemetry: <path d="M4 4v16h16M7 14l4-4 3 3 5-6" />,
  down: <path d="M12 4v15m-5-5 5 5 5-5" />,
  effects: <path d="M12 2c0 6-2 8-8 8 6 0 8 2 8 8 0-6 2-8 8-8-6 0-8-2-8-8Zm6 13c0 2.5-1 3.5-3.5 3.5 2.5 0 3.5 1 3.5 3.5 0-2.5 1-3.5 3.5-3.5-2.5 0-3.5-1-3.5-3.5Z" />,
} satisfies Record<string, ReactNode>

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg className="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name]}
    </svg>
  )
}

function Brand() {
  return (
    <div className="brand" aria-label="Vesper">
      <svg className="brand-mark" aria-hidden="true" viewBox="0 0 40 40">
        <rect width="40" height="40" rx="10" fill="#d92c45" />
        <path fill="#fff3e9" d="M8 10h5.6L20 25l6.4-15H32L22 32h-4zM20 6l2.5 3.5L20 13l-2.5-3.5z" />
      </svg>
      <span>VESPER</span>
    </div>
  )
}

type Session = { game: GameState; storageFailed: boolean }

export function loadSession(): Session {
  let game = initialGame()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    game = parseSavedGame(raw)
    if (raw !== null) localStorage.setItem(STORAGE_KEY, JSON.stringify(game))
    return { game, storageFailed: false }
  } catch {
    return { game, storageFailed: true }
  }
}

function readFlag(key: string) {
  try {
    return localStorage.getItem(key) === 'true'
  } catch {
    return false
  }
}

function saveFlag(key: string, value: boolean) {
  try {
    localStorage.setItem(key, String(value))
  } catch {
    // Preferences still apply for this page session.
  }
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function isTelemetryView() {
  return window.location.hash === '#telemetry'
}

function transferChip(amount: ChipValue, from: HTMLElement | null, to: HTMLElement | null, stagger = 0) {
  if (!from || !to || prefersReducedMotion()) return

  const start = from.getBoundingClientRect()
  const end = to.getBoundingClientRect()
  const x = start.x + start.width / 2
  const y = start.y + start.height / 2
  const dx = end.x + end.width / 2 - x
  const dy = end.y + end.height / 2 - y
  if (y < 0 || y > window.innerHeight || !end.width) return

  const chip = document.createElement('span')
  chip.className = 'rack-chip chip-transfer chip-' + CHIP_CLASSES[amount]
  chip.textContent = String(amount)
  chip.setAttribute('aria-hidden', 'true')
  chip.style.left = x + 'px'
  chip.style.top = y + 'px'
  document.body.append(chip)

  const movement = chip.animate([
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
    { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(.65)', opacity: 0 },
  ], { duration: 330, delay: stagger, easing: 'cubic-bezier(.2,.75,.35,1)', fill: 'backwards' })
  movement.onfinish = () => chip.remove()
  movement.oncancel = () => chip.remove()
}

function visibleBetTarget(betId: string): HTMLElement | null {
  const targets = document.querySelectorAll<HTMLElement>('[data-bet-id="' + CSS.escape(betId) + '"]')
  return Array.from(targets).find((target) => target.getClientRects().length > 0) ?? null
}

function Pocket({ number }: { number: number }) {
  const color = numberColor(number)
  return <span className={'pocket pocket-' + color} role="img" title={number + ' ' + color}
    aria-label={number + ' ' + color}>{number}</span>
}

export function App({ session }: { session: Session }) {
  const [game, setGame] = useState(session.game)
  const [storageFailed, setStorageFailed] = useState(session.storageFailed)
  const [chip, setChip] = useState<ChipValue>(5)
  const [notice, setNotice] = useState('')
  const [showTelemetry, setShowTelemetry] = useState(isTelemetryView)
  const [muted, setMuted] = useState(() => readFlag(MUTE_KEY))
  const [effectsOff, setEffectsOff] = useState(() => readFlag(EFFECTS_OFF_KEY))
  const [audio] = useState(() => {
    const effects = new RouletteAudio()
    effects.setMuted(muted)
    return effects
  })
  const current = useRef(game)
  const fullSpinSound = useRef(false)
  const rulesDialog = useRef<HTMLDialogElement>(null)
  const resetDialog = useRef<HTMLDialogElement>(null)
  const wheelPanel = useRef<HTMLElement>(null)
  const tableTitle = useRef<HTMLHeadingElement>(null)
  const chipButtons = useRef<Partial<Record<ChipValue, HTMLButtonElement>>>({})

  useEffect(() => () => audio.dispose(), [audio])

  useEffect(() => {
    function syncView() {
      setShowTelemetry(isTelemetryView())
      window.scrollTo({ top: 0, behavior: 'instant' })
    }

    window.addEventListener('hashchange', syncView)
    return () => window.removeEventListener('hashchange', syncView)
  }, [])

  const commit = useCallback((action: GameAction) => {
    const next = gameReducer(current.current, action)
    if (next === current.current) return false

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      setStorageFailed(false)
    } catch {
      setStorageFailed(true)
    }

    current.current = next
    setGame(next)
    return true
  }, [])

  const spinning = game.pending !== null
  const stake = totalWager(game.wagers)
  const lastRound = game.history[0]
  const winner = spinning ? null : lastRound?.outcome ?? null
  const winningBets = winner !== null && !game.wagers.length
    ? lastRound.wagers.filter((wager) => BETS_BY_ID.get(wager.betId)?.numbers.includes(winner))
    : []
  const netLabel = lastRound ? (lastRound.net > 0 ? '+' : lastRound.net < 0 ? '−' : '') +
    formatCredits(Math.abs(lastRound.net)) : '—'
  const roundResult = !spinning && lastRound
    ? lastRound.net > 0 ? 'profit' : lastRound.net < 0 ? 'loss' : 'even'
    : undefined

  function toggleSound() {
    const next = !muted
    audio.setMuted(next)
    setMuted(next)
    saveFlag(MUTE_KEY, next)
  }

  function toggleEffects() {
    const next = !effectsOff
    setEffectsOff(next)
    saveFlag(EFFECTS_OFF_KEY, next)
  }

  function placeBet(betId: string, origin: HTMLElement) {
    if (current.current.pending) return
    if (chip > current.current.balance) {
      const outOfCredits = current.current.balance === 0 && current.current.wagers.length === 0
      setNotice(outOfCredits ? 'You’re out of credits. Reset the session to play again.' :
        'Choose a smaller chip or clear a bet to free up credits.')
      return
    }

    if (commit({ type: 'place', betId, amount: chip })) {
      setNotice('')
      audio.placeChip()
      transferChip(chip, chipButtons.current[chip] ?? null, origin)
    }
  }

  function refund(action: Extract<GameAction, { type: 'undo' | 'clear' | 'remove-bet' }>) {
    const wagers = current.current.wagers
    const removed = action.type === 'remove-bet' ? wagers.filter((wager) => wager.betId === action.betId) :
      action.type === 'undo' ? wagers.slice(-1) : wagers
    const returns = removed.slice(-6).map((wager) => ({ wager, origin: visibleBetTarget(wager.betId) }))
    if (!commit(action)) return

    setNotice('')
    returns.forEach(({ wager, origin }, index) => (
      transferChip(wager.amount, origin, chipButtons.current[wager.amount] ?? null, index * 24)
    ))
  }

  function repeat() {
    if (!commit({ type: 'repeat' })) return
    setNotice('')
    audio.placeChip()
    const placements: Wager[] = current.current.wagers.slice(0, 6)
    placements.forEach((wager, index) => transferChip(wager.amount, chipButtons.current[wager.amount] ?? null,
      visibleBetTarget(wager.betId), index * 24))
  }

  function spin() {
    if (current.current.pending || !current.current.wagers.length) return
    const outcome = randomOutcome()
    const id = crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-')
    if (commit({ type: 'spin', id, outcome, startedAt: Date.now() })) {
      const reducedMotion = prefersReducedMotion()
      fullSpinSound.current = !reducedMotion
      audio.startSpin(reducedMotion ? REDUCED_SPIN_SOUND_MS : SPIN_DURATION_MS)
      setNotice('')
      if (window.matchMedia('(max-width: 960px)').matches) {
        wheelPanel.current?.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth' })
      }
    }
  }

  const finish = useCallback((id: string) => {
    if (commit({ type: 'settle', id }) && fullSpinSound.current) audio.stopSpin()
  }, [audio, commit])

  function reset() {
    if (commit({ type: 'reset' })) {
      setChip(5)
      setNotice('Session reset. Your balance is 1,000 credits.')
    }
    resetDialog.current?.close()
  }

  function goToBettingTable() {
    tableTitle.current?.focus({ preventScroll: true })
    tableTitle.current?.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'instant' : 'smooth' })
  }

  return (
    <>
      <Atmosphere phase={spinning ? 'spinning' : roundResult === 'profit' && !stake ? 'won' : 'idle'}
        enabled={!effectsOff} />
      <header className="site-header">
        <div className="site-bar">
          <Brand />
          <nav className="site-nav" aria-label="Game views">
            <a href="#play" aria-current={showTelemetry ? undefined : 'page'}>Play</a>
            <a href="#telemetry" aria-current={showTelemetry ? 'page' : undefined}>
              <Icon name="telemetry" />Telemetry
            </a>
          </nav>
          <div className="site-tools">
            <button type="button" className="quiet-button rules-button" aria-label="Rules"
              onClick={() => rulesDialog.current?.showModal()}><Icon name="help" /><span>Rules</span></button>
            <button type="button" className="quiet-button reset-button" aria-label="Reset session"
              title="Reset session" disabled={spinning} onClick={() => resetDialog.current?.showModal()}>
              <Icon name="reset" />
            </button>
            <div className="header-bankroll" aria-label={'Balance ' + formatCredits(game.balance) + ' credits'}>
              <Icon name="wallet" />
              <div><span>Balance</span><strong>{formatCredits(game.balance)} <small>CR</small></strong></div>
            </div>
          </div>
        </div>
      </header>
      <main className="game" data-effects={effectsOff ? 'off' : 'on'} hidden={showTelemetry}>
        <div className="game-heading">
          <div>
            <p className="game-format"><span aria-hidden="true" /> Single zero · Virtual credits</p>
            <h1>Casino Wonders</h1>
          </div>
          <section className="recent-results" aria-label="Recent spins, newest first">
            <h2>Recent spins</h2>
            {game.history.length > 0 ? (
              <ol className="recent-pockets">
                {game.history.slice(0, RECENT_SPINS).map((round) => <li key={round.id}><Pocket number={round.outcome} /></li>)}
              </ol>
            ) : <p>No spins yet</p>}
          </section>
        </div>
        <div className="game-grid">
          <section className="game-panel wheel-panel" aria-label="Roulette wheel" ref={wheelPanel}>
            <div className="panel-heading">
              <h2>The wheel</h2>
              <div className="wheel-controls">
                <span className={'phase' + (spinning ? ' phase-spinning' : '')}>
                  <span aria-hidden="true" />{spinning ? 'Spinning' : 'Bets open'}
                </span>
                <button type="button" className="quiet-button sound-button" aria-label="Sound effects"
                  aria-pressed={!muted} title={muted ? 'Unmute sound' : 'Mute sound'} onClick={toggleSound}>
                  <Icon name={muted ? 'muted' : 'sound'} />
                </button>
                <button type="button" className="quiet-button visual-button" aria-label="Visual effects"
                  aria-pressed={!effectsOff} title={effectsOff ? 'Resume visual effects' : 'Pause visual effects'}
                  onClick={toggleEffects}><Icon name="effects" /></button>
              </div>
            </div>
            <button className="place-bets-shortcut" type="button" disabled={spinning} onClick={goToBettingTable}>
              Place bets <Icon name="down" />
            </button>
            <div className="wheel-stage" data-spinning={spinning || undefined}>
              <Wheel spin={game.pending} winner={winner} onComplete={finish} />
            </div>
            <div className="round-summary" data-result={roundResult}>
              <div>
                <span className="metric-label">Last result</span>
                <div className="result-display">
                  {lastRound ? <><Pocket number={lastRound.outcome} /><strong>{numberColor(lastRound.outcome)}</strong></>
                    : <span className="pending-result">Awaiting first spin</span>}
                </div>
              </div>
              <div className="round-net">
                <span className="metric-label">Round net</span>
                <strong className={lastRound && lastRound.net !== 0 ? (lastRound.net > 0 ? 'profit' : 'loss') : ''}>
                  {netLabel}{lastRound && <small> CR</small>}
                </strong>
              </div>
              {lastRound && <a className="quiet-button round-history" href="#telemetry"
                aria-label="Review spin history" title="Review spin history"><Icon name="telemetry" /></a>}
            </div>
          </section>
          <section className="game-panel table-panel" aria-labelledby="table-title">
            <div className="panel-heading table-heading">
              <div>
                <h2 id="table-title" tabIndex={-1} ref={tableTitle}>Betting table</h2>
                <p>Pick a chip, then choose a bet.</p>
              </div>
              <div className="wager-meter"><span className="metric-label">Total bet</span>
                <strong>{formatCredits(stake)} <small>CR</small></strong>
              </div>
            </div>
            <BettingTable disabled={spinning} winningNumber={winner} winningBets={winningBets}
              placedBets={game.wagers} onPlaceBet={placeBet} />
            <BetSlip wagers={game.wagers} disabled={spinning} onRemoveBet={(betId) => refund({ type: 'remove-bet', betId })} />
            {notice && <p className="game-notice">{notice}</p>}
            <div className="action-deck">
              <div className="denominations">
                <span className="metric-label">Chips</span>
                <div className="chip-list" role="group" aria-label="Chip value">
                  {CHIP_VALUES.map((amount) => (
                    <button key={amount} type="button" ref={(element) => {
                      if (element) chipButtons.current[amount] = element
                      else delete chipButtons.current[amount]
                    }} className={'rack-chip chip-' + CHIP_CLASSES[amount]}
                      aria-label={amount + ' credit chip'}
                      aria-pressed={amount === chip} disabled={spinning}
                      onClick={() => { setChip(amount); setNotice('') }}>
                      <span>{amount}</span>
                    </button>
                  ))}
                </div>
                <div className="mobile-bankroll">
                  <span className="metric-label">Balance</span>
                  <strong>{formatCredits(game.balance)} <small>CR</small></strong>
                </div>
              </div>
              <div className="game-actions">
                <div className="bet-actions" role="group" aria-label="Manage bets">
                  <button type="button" className="action-button" onClick={() => refund({ type: 'undo' })}
                    disabled={spinning || !stake}><Icon name="undo" />Undo</button>
                  <button type="button" className="action-button" onClick={() => refund({ type: 'clear' })}
                    disabled={spinning || !stake}><Icon name="clear" />Clear</button>
                  <button type="button" className="action-button" onClick={repeat} aria-label="Repeat last bet"
                    disabled={!canRepeat(game)}><Icon name="repeat" />Repeat</button>
                </div>
                <button type="button" className="spin-button" onClick={spin} disabled={spinning || !stake}>
                  {spinning ? <span className="spin-loader" aria-hidden="true" /> : <Icon name="play" />}
                  {spinning ? 'Spinning…' : 'Spin'}
                </button>
              </div>
            </div>
          </section>
        </div>
        {storageFailed && <p className="storage-notice" role="status">Browser storage is unavailable. Progress lasts until you close or refresh this page.</p>}
      </main>
      {showTelemetry && <Telemetry rounds={game.history} />}
      <p className="sr-only" role="status" aria-atomic="true">
        {notice || (spinning ? 'Wheel spinning.' : lastRound
          ? 'Result ' + lastRound.outcome + ' ' + numberColor(lastRound.outcome) + '. Round net ' +
            netLabel + ' credits. Balance ' + formatCredits(game.balance + stake) + ' credits.' : '')}
      </p>
      <dialog className="game-dialog" ref={rulesDialog} aria-labelledby="rules-title">
        <div className="dialog-heading">
          <h2 id="rules-title">How to play</h2>
          <form method="dialog"><button className="quiet-button" aria-label="Close rules"><Icon name="close" /></button></form>
        </div>
        <p>Select a chip and place it on the table. Use the bet picker to see the covered numbers and payout before placing a wager. Spin resolves every active bet.</p>
        <dl className="rules-payouts">
          <div><dt>Straight up</dt><dd>35:1</dd></div>
          <div><dt>Split</dt><dd>17:1</dd></div>
          <div><dt>Street or zero trio</dt><dd>11:1</dd></div>
          <div><dt>Corner or first four</dt><dd>8:1</dd></div>
          <div><dt>Six line</dt><dd>5:1</dd></div>
          <div><dt>Dozen or column</dt><dd>2:1</dd></div>
          <div><dt>Even money</dt><dd>1:1</dd></div>
        </dl>
        <p>A winning bet returns its stake plus the profit shown above. A winning 25-credit Even bet returns 50 credits.
          A winning 25-credit straight-up bet on zero returns 900 credits. Zero loses every outside bet.</p>
      </dialog>
      <dialog className="game-dialog reset-dialog" ref={resetDialog} aria-labelledby="reset-title">
        <div className="dialog-heading"><h2 id="reset-title">Reset session?</h2></div>
        <p>This clears the table and recent spins and restores your balance to 1,000 credits.</p>
        <div className="dialog-actions">
          <form method="dialog"><button className="action-button" autoFocus>Cancel</button></form>
          <button type="button" className="spin-button" onClick={reset}>Reset session</button>
        </div>
      </dialog>
    </>
  )
}
