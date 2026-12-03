import { useId, useState } from 'react'
import { wagerPayout, type Round } from './game'
import { BETS_BY_ID, numberColor, type PocketColor } from './roulette'
import './telemetry.css'

const formatNumber = new Intl.NumberFormat('en-US').format
const formatPercent = new Intl.NumberFormat('en-US', {
  style: 'percent',
  maximumFractionDigits: 1,
}).format
const formatDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format
const POCKETS = Array.from({ length: 37 }, (_, number) => number)
const COLORS: { color: PocketColor; label: string }[] = [
  { color: 'red', label: 'Red' },
  { color: 'black', label: 'Black' },
  { color: 'green', label: 'Zero' },
]
const WINDOWS = [
  { value: 'all', label: 'All saved spins' },
  { value: '25', label: 'Last 25 spins' },
  { value: '50', label: 'Last 50 spins' },
  { value: '100', label: 'Last 100 spins' },
] as const
const FILTERS = [
  { value: 'all', label: 'All rounds', match: () => true },
  { value: 'profit', label: 'Profit', match: (round: Round) => round.net > 0 },
  { value: 'loss', label: 'Loss', match: (round: Round) => round.net < 0 },
  { value: 'even', label: 'Break-even', match: (round: Round) => round.net === 0 },
  { value: 'zero', label: 'Zero', match: (round: Round) => round.outcome === 0 },
] as const
const PAGE_SIZE = 10

type SpinWindow = typeof WINDOWS[number]['value']
type RoundFilter = typeof FILTERS[number]['value']

function formatNet(net: number): string {
  if (net === 0) return '0'
  return (net > 0 ? '+' : '−') + formatNumber(Math.abs(net))
}

function netClass(net: number): string | undefined {
  if (net === 0) return undefined
  return net > 0 ? 'telemetry-net-up' : 'telemetry-net-down'
}

function CreditValue({ value, signed = false }: { value: number; signed?: boolean }) {
  return <>{signed ? formatNet(value) : formatNumber(value)} <small>CR</small></>
}

function summarize(rounds: readonly Round[]) {
  const hits = POCKETS.map(() => 0)
  const colors = { red: 0, black: 0, green: 0 }
  let wagered = 0
  let net = 0
  let profitable = 0

  for (const round of rounds) {
    hits[round.outcome] += 1
    colors[numberColor(round.outcome)] += 1
    wagered += round.total
    net += round.net
    if (round.net > 0) profitable += 1
  }

  return { hits, colors, wagered, net, profitable }
}

function NetTrend({ rounds, net }: { rounds: readonly Round[]; net: number }) {
  const gradientId = useId()
  const values = [0]
  for (let index = rounds.length - 1; index >= 0; index--) {
    values.push(values[values.length - 1] + rounds[index].net)
  }

  const span = Math.max(1, Math.abs(Math.min(...values)), Math.max(...values))
  const limit = Math.ceil(span * 1.12)
  const width = 700
  const height = 192
  const zero = height / 2
  const x = (index: number) => (index * width) / rounds.length
  const y = (value: number) => zero - (value / limit) * zero
  const trend = values.map((value, index) => (index === 0 ? 'M' : 'L') + x(index) + ' ' + y(value)).join(' ')

  return (
    <section className="game-panel telemetry-panel telemetry-trend" aria-labelledby="telemetry-trend-title">
      <div className="telemetry-panel-heading">
        <div>
          <h2 id="telemetry-trend-title">Net over time</h2>
          <p>Cumulative credits gained or lost in this window</p>
        </div>
        <strong className={netClass(net)}><CreditValue value={net} signed /></strong>
      </div>
      <div className="telemetry-chart" role="img"
        aria-label={'Cumulative net over ' + rounds.length + ' spins. Starts at 0 and finishes at ' +
          formatNet(net) + ' credits. Low ' + formatNet(Math.min(...values)) +
          ', high ' + formatNet(Math.max(...values)) + ' credits.'}>
        <div className="telemetry-chart-scale" aria-hidden="true">
          <span>{formatNet(limit)}</span><span>0</span><span>{formatNet(-limit)}</span>
        </div>
        <svg aria-hidden="true" viewBox={'0 0 ' + width + ' ' + height} preserveAspectRatio="none">
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#f34b63" stopOpacity=".32" />
              <stop offset="100%" stopColor="#f34b63" stopOpacity=".09" />
            </linearGradient>
          </defs>
          {[0, height / 4, zero, height * 3 / 4, height].map((level) =>
            <line key={level} className={level === zero ? 'telemetry-chart-zero' : 'telemetry-chart-guide'}
              x1="0" x2={width} y1={level} y2={level} vectorEffect="non-scaling-stroke" />,
          )}
          <path d={trend + ' L' + width + ' ' + zero + ' L0 ' + zero + ' Z'} fill={'url(#' + gradientId + ')'} />
          <path className="telemetry-chart-path" d={trend} fill="none" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="telemetry-chart-axis" aria-hidden="true"><span>Window start</span><span>Latest spin</span></div>
      </div>
    </section>
  )
}

function OutcomeMix({ summary, count }: { summary: ReturnType<typeof summarize>; count: number }) {
  return (
    <section className="game-panel telemetry-panel" aria-labelledby="telemetry-outcomes-title">
      <div className="telemetry-panel-heading">
        <div>
          <h2 id="telemetry-outcomes-title">Pocket distribution</h2>
          <p>Observed results. Each spin is independent.</p>
        </div>
      </div>
      <div className="telemetry-color-bar" aria-hidden="true">
        {COLORS.map(({ color }) =>
          <span key={color} className={'telemetry-color-' + color} style={{ flexGrow: summary.colors[color] }} />,
        )}
      </div>
      <ul className="telemetry-color-legend" role="list">
        {COLORS.map(({ color, label }) => {
          const hits = summary.colors[color]
          return (
            <li key={color}>
              <span className={'telemetry-color-dot telemetry-color-' + color} />
              <span>{label}</span>
              <strong>{formatPercent(hits / count)}</strong>
              <small>{formatNumber(hits)} {hits === 1 ? 'hit' : 'hits'}</small>
            </li>
          )
        })}
      </ul>
      <h3 className="telemetry-hit-heading">Hits by pocket</h3>
      <ul className="telemetry-pockets" role="list">
        {POCKETS.map((number) => {
          const hits = summary.hits[number]
          const color = numberColor(number)
          return (
            <li className={'telemetry-pocket-tally telemetry-pocket-' + color} key={number}
              aria-label={number + ' ' + color + ', ' + hits + ' ' + (hits === 1 ? 'hit' : 'hits')}>
              <span aria-hidden="true">{number}</span>
              <strong aria-hidden="true" className={hits ? 'telemetry-pocket-hit' : undefined}>{hits}</strong>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function RoundBets({ round }: { round: Round }) {
  const bets = new Map<string, number>()
  for (const wager of round.wagers) {
    bets.set(wager.betId, (bets.get(wager.betId) ?? 0) + wager.amount)
  }

  return (
    <div className="telemetry-round-details">
      {round.startedAt !== undefined && (
        <p className="telemetry-detail-time">Played <time dateTime={new Date(round.startedAt).toISOString()}>
          {formatDate(round.startedAt)}
        </time></p>
      )}
      <div className="telemetry-detail-totals">
        <span>Total staked <strong><CreditValue value={round.total} /></strong></span>
        <span>Total payout <strong><CreditValue value={round.payout} /></strong></span>
        <span>Round net <strong className={netClass(round.net)}><CreditValue value={round.net} signed /></strong></span>
      </div>
      <table className="telemetry-bets">
        <caption className="sr-only">Bets placed in this round</caption>
        <thead><tr><th scope="col">Bet</th><th scope="col">Staked</th><th scope="col">Payout</th><th scope="col">Net</th></tr></thead>
        <tbody>
          {[...bets].map(([betId, stake]) => {
            const payout = wagerPayout(betId, stake, round.outcome)
            return (
              <tr key={betId}>
                <th scope="row">{BETS_BY_ID.get(betId)?.label ?? betId}</th>
                <td>{formatNumber(stake)}</td>
                <td>{formatNumber(payout)}</td>
                <td className={netClass(payout - stake)}>{formatNet(payout - stake)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function RoundLog({ rounds, retainedCount, filter, pocket, shown, onMore }: {
  rounds: readonly Round[]
  retainedCount: number
  filter: RoundFilter
  pocket: string
  shown: number
  onMore: () => void
}) {
  const matchesFilter = FILTERS.find(({ value }) => value === filter)?.match ?? FILTERS[0].match
  const matching = rounds
    .map((round, index) => ({ round, ordinal: retainedCount - index }))
    .filter(({ round }) => matchesFilter(round) && (pocket === 'all' || round.outcome === Number(pocket)))

  if (matching.length === 0) return <p className="telemetry-no-matches" role="status">No rounds match these filters.</p>

  return (
    <>
      <div className="telemetry-grid-row telemetry-row-head" aria-hidden="true">
        <span>Saved round</span><span>Outcome</span><span>Time</span><span>Staked</span><span>Payout</span><span>Net</span><span />
      </div>
      <ol className="telemetry-rounds" role="list" aria-label="Saved spin results, latest first">
        {matching.slice(0, shown).map(({ round, ordinal }) => {
          const color = numberColor(round.outcome)
          return (
            <li key={round.id}>
              <details>
                <summary className="telemetry-grid-row telemetry-round-row"
                  aria-label={'Round ' + ordinal + ', ' + round.outcome + ' ' + color + ', net ' + formatNet(round.net) + ' credits'}>
                  <span className="telemetry-round-number">#{ordinal}</span>
                  <span className="telemetry-round-outcome">
                    <span className={'pocket pocket-' + color}>{round.outcome}</span>
                    <span>{color}</span>
                  </span>
                  <span className="telemetry-round-time">
                    {round.startedAt === undefined
                      ? <span aria-label="Time unavailable">—</span>
                      : <time dateTime={new Date(round.startedAt).toISOString()}>{formatDate(round.startedAt)}</time>}
                  </span>
                  <span className="telemetry-round-stake"><CreditValue value={round.total} /></span>
                  <span className="telemetry-round-payout"><CreditValue value={round.payout} /></span>
                  <strong className={netClass(round.net)}><CreditValue value={round.net} signed /></strong>
                  <span className="telemetry-chevron" aria-hidden="true" />
                </summary>
                <RoundBets round={round} />
              </details>
            </li>
          )
        })}
      </ol>
      <div className="telemetry-log-footer">
        <p aria-live="polite">Showing {Math.min(shown, matching.length)} of {matching.length} {matching.length === 1 ? 'round' : 'rounds'}</p>
        {matching.length > shown && <button type="button" className="action-button" onClick={onMore}>Show more rounds</button>}
      </div>
    </>
  )
}

export function Telemetry({ rounds }: { rounds: readonly Round[] }) {
  const [windowSize, setWindowSize] = useState<SpinWindow>('all')
  const [filter, setFilter] = useState<RoundFilter>('all')
  const [pocket, setPocket] = useState('all')
  const [shown, setShown] = useState(PAGE_SIZE)
  const windowRounds = windowSize === 'all' ? rounds : rounds.slice(0, Number(windowSize))
  const summary = summarize(windowRounds)

  return (
    <main className="game telemetry-page" aria-labelledby="telemetry-title">
      <div className="game-heading telemetry-heading">
        <div>
          <h1 id="telemetry-title" tabIndex={-1}>Spin telemetry</h1>
          <p>Review outcomes, stakes, and payouts from your saved rounds.</p>
        </div>
        {rounds.length > 0 && (
          <label className="telemetry-select">
            <span>Spin window</span>
            <select value={windowSize} onChange={(event) => {
              setWindowSize(event.target.value as SpinWindow)
              setShown(PAGE_SIZE)
            }}>
              {WINDOWS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        )}
      </div>
      {rounds.length === 0 ? (
        <section className="game-panel telemetry-empty" aria-labelledby="telemetry-empty-title">
          <h2 id="telemetry-empty-title">No spins yet</h2>
          <p>Complete a round on the roulette table to see its outcome and per-bet payouts here.</p>
          <a href="#play">Go to roulette <span aria-hidden="true">→</span></a>
        </section>
      ) : (
        <>
          <dl className="telemetry-metrics">
            <div><dt>Recorded spins</dt><dd>{formatNumber(windowRounds.length)}</dd></div>
            <div><dt>Total wagered</dt><dd><CreditValue value={summary.wagered} /></dd></div>
            <div><dt>Net result</dt><dd className={netClass(summary.net)}><CreditValue value={summary.net} signed /></dd></div>
            <div><dt>Profitable spins</dt><dd>{formatPercent(summary.profitable / windowRounds.length)}</dd></div>
          </dl>
          <div className="telemetry-charts">
            <NetTrend rounds={windowRounds} net={summary.net} />
            <OutcomeMix summary={summary} count={windowRounds.length} />
          </div>
          <section className="game-panel telemetry-panel telemetry-log" aria-labelledby="telemetry-triage-title">
            <div className="telemetry-panel-heading telemetry-log-heading">
              <div>
                <h2 id="telemetry-triage-title">Round triage</h2>
                <p>Open a round to see which bets paid.</p>
              </div>
              <div className="telemetry-log-filters">
                <label className="telemetry-select">
                  <span>Filter rounds</span>
                  <select value={filter} onChange={(event) => {
                    setFilter(event.target.value as RoundFilter)
                    setShown(PAGE_SIZE)
                  }}>
                    {FILTERS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label className="telemetry-select">
                  <span>Pocket number</span>
                  <select value={pocket} onChange={(event) => {
                    setPocket(event.target.value)
                    setShown(PAGE_SIZE)
                  }}>
                    <option value="all">All pockets</option>
                    {POCKETS.map((number) => <option key={number} value={number}>{number}</option>)}
                  </select>
                </label>
              </div>
            </div>
            <RoundLog rounds={windowRounds} retainedCount={rounds.length} filter={filter}
              pocket={pocket} shown={shown} onMore={() => setShown((count) => count + PAGE_SIZE)} />
          </section>
        </>
      )}
    </main>
  )
}
