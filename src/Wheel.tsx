import { useEffect, useLayoutEffect, useRef } from 'react'
import { numberColor, WHEEL_ORDER } from './roulette'
import './wheel.css'

type WheelProps = {
  spin: { id: string; outcome: number } | null
  winner: number | null
  onComplete: (id: string) => void
}

type WheelPose = {
  rotor: number
  ballAngle: number
  ballTrack: number
  landed: boolean
}

type GradientStop = [number, string]

const DIAMETER = 420
const CENTER = DIAMETER / 2
const FULL_TURN = Math.PI * 2
const POCKET_STEP = FULL_TURN / WHEEL_ORDER.length
const FIRST_POCKET = -Math.PI / 2
const TRACK_RADIUS = 158
const POCKET_RADIUS = 101
export const SPIN_DURATION_MS = 4300
const READY_POSE: WheelPose = { rotor: 0, ballAngle: -0.55, ballTrack: TRACK_RADIUS, landed: false }

function normalize(angle: number) {
  return ((angle % FULL_TURN) + FULL_TURN) % FULL_TURN
}

function pocketAngle(index: number) {
  return FIRST_POCKET + index * POCKET_STEP
}

function pocketUnderBall(pose: WheelPose) {
  const index = Math.round(normalize(pose.ballAngle - pose.rotor - FIRST_POCKET) / POCKET_STEP)
  return WHEEL_ORDER[index % WHEEL_ORDER.length]
}

function settledPose(outcome: number): WheelPose {
  const index = WHEEL_ORDER.indexOf(outcome)
  const ballAngle = FIRST_POCKET + (index % 9 - 4) * 0.13
  return {
    rotor: normalize(ballAngle - pocketAngle(index)),
    ballAngle,
    ballTrack: POCKET_RADIUS,
    landed: true,
  }
}

function addStops(gradient: CanvasGradient, stops: GradientStop[]) {
  for (const [position, color] of stops) gradient.addColorStop(position, color)
  return gradient
}

function radial(ctx: CanvasRenderingContext2D, radius: number, stops: GradientStop[]) {
  return addStops(ctx.createRadialGradient(0, 0, 0, 0, 0, radius), stops)
}

function diagonal(ctx: CanvasRenderingContext2D, radius: number, stops: GradientStop[]) {
  return addStops(ctx.createLinearGradient(-radius * 0.65, -radius, radius * 0.65, radius), stops)
}

function disk(ctx: CanvasRenderingContext2D, radius: number, fill: string | CanvasGradient, x = 0, y = 0) {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, FULL_TURN)
  ctx.fillStyle = fill
  ctx.fill()
}

function ring(ctx: CanvasRenderingContext2D, outer: number, inner: number, fill: string | CanvasGradient) {
  ctx.beginPath()
  ctx.arc(0, 0, outer, 0, FULL_TURN)
  ctx.moveTo(inner, 0)
  ctx.arc(0, 0, inner, 0, FULL_TURN)
  ctx.fillStyle = fill
  ctx.fill('evenodd')
}

function sector(ctx: CanvasRenderingContext2D, outer: number, inner: number, from: number, to: number) {
  ctx.beginPath()
  ctx.arc(0, 0, outer, from, to)
  ctx.arc(0, 0, inner, to, from, true)
  ctx.closePath()
}

function drawHousing(ctx: CanvasRenderingContext2D) {
  disk(ctx, 200, '#0b0707')
  ring(ctx, 202, 199, diagonal(ctx, 202, [[0, '#b4895f'], [0.21, '#684126'], [0.54, '#54301d'], [0.87, '#35191b'], [1, '#784c36']]))
  ring(ctx, 199, 194, diagonal(ctx, 199, [[0, '#382018'], [0.23, '#8c5432'], [0.6, '#3f211a'], [1, '#1b1014']]))
  ring(ctx, 194, 191, diagonal(ctx, 194, [[0, '#e9b876'], [0.36, '#a36d41'], [0.67, '#5a321e'], [1, '#aa7045']]))
  ring(ctx, 191, 169, diagonal(ctx, 191, [[0, '#693b24'], [0.21, '#995537'], [0.43, '#4f2920'], [0.68, '#381e1c'], [0.85, '#633021'], [1, '#623325']]))

  ctx.save()
  ctx.beginPath()
  ctx.arc(0, 0, 191, 0, FULL_TURN)
  ctx.moveTo(169, 0)
  ctx.arc(0, 0, 169, 0, FULL_TURN)
  ctx.clip('evenodd')
  for (let i = 0; i < 27; i += 1) {
    const radius = 168 + i * 0.9
    ctx.beginPath()
    ctx.ellipse(Math.sin(i * 2.25) * 2.3, Math.cos(i * 1.6) * 1.1, radius, radius * 0.997, i * 0.17, 0, FULL_TURN)
    ctx.strokeStyle = i % 4 === 0 ? '#f8b26720' : '#0d040527'
    ctx.lineWidth = i % 4 === 0 ? 0.8 : 0.55
    ctx.stroke()
  }
  ctx.restore()

  ring(ctx, 190, 187.5, diagonal(ctx, 190, [[0, '#ffdd9910'], [0.27, '#ffd29079'], [0.58, '#f5be782b'], [0.8, '#03010275'], [1, '#e6a15e51']]))
  ring(ctx, 172.5, 169.5, diagonal(ctx, 172, [[0, '#956040'], [0.31, '#321715'], [0.61, '#b17545'], [0.81, '#885137'], [1, '#2d1416']]))
  ring(ctx, 169.5, 165.5, diagonal(ctx, 169, [[0, '#f3cc89'], [0.31, '#ad7548'], [0.59, '#63402c'], [0.84, '#c18c50'], [1, '#895736']]))
  ring(ctx, 165.5, 163, diagonal(ctx, 166, [[0, '#271612'], [0.22, '#482820'], [0.64, '#140c0e'], [0.94, '#443020'], [1, '#e4ab5b']]))
  ring(ctx, 163, 145, radial(ctx, 163, [[0, '#221512'], [0.88, '#1b1010'], [0.92, '#38251e'], [0.95, '#21151a'], [0.975, '#3e2c27'], [1, '#201317']]))
  ring(ctx, 161.4, 160.8, '#cc9c6b39')
  ring(ctx, 156.6, 156.1, '#eac9a324')
  ring(ctx, 150, 145, diagonal(ctx, 150, [[0, '#886147'], [0.28, '#422a23'], [0.58, '#6d4938'], [0.84, '#38231e'], [1, '#98704e']]))
  ring(ctx, 145, 142, diagonal(ctx, 145, [[0, '#e2af72'], [0.35, '#66452d'], [0.6, '#1d0d0d'], [0.88, '#695044'], [1, '#a67f4f']]))

  for (let index = 0; index < 8; index += 1) {
    ctx.rotate(Math.PI / 4)
    ctx.save()
    ctx.translate(0, -151)
    ctx.rotate(Math.PI / 6)
    ctx.beginPath()
    ctx.moveTo(0, -4.5)
    ctx.lineTo(2.8, -1.5)
    ctx.lineTo(0, 4.5)
    ctx.lineTo(-2.8, 1.5)
    ctx.closePath()
    ctx.fillStyle = diagonal(ctx, 5, [[0, '#f0c189'], [0.52, '#9b7148'], [1, '#2f211c']])
    ctx.fill()
    ctx.restore()
  }
}

function drawTurret(ctx: CanvasRenderingContext2D) {
  const brass = diagonal(ctx, 55, [
    [0, '#715031'], [0.22, '#d8a66a'], [0.41, '#f5cd89'],
    [0.53, '#ad7b45'], [0.75, '#674125'], [0.9, '#a5794a'], [1, '#52331e'],
  ])

  ctx.save()
  ctx.rotate(-Math.PI / 5)
  ctx.beginPath()
  ctx.roundRect(-57.9, -2.2, 118, 8, 4)
  ctx.fillStyle = '#0b0809ab'
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(-59, -4, 118, 8, 4)
  ctx.fillStyle = brass
  ctx.fill()
  ctx.fillStyle = '#ffdcab72'
  ctx.fillRect(-54, -2.7, 108, 0.8)
  for (const end of [-1, 1]) {
    ctx.beginPath()
    ctx.roundRect(47 * end - 6, -6.5, 12, 13, 4)
    ctx.fillStyle = brass
    ctx.fill()
    ctx.strokeStyle = '#f3c38169'
    ctx.lineWidth = 0.7
    ctx.stroke()
  }
  ctx.restore()
  disk(ctx, 25.5, '#0605068e', 1.5, 2.5)
  disk(ctx, 24, diagonal(ctx, 24, [[0, '#d5a36b'], [0.3, '#ffe2a8'], [0.44, '#8f613c'], [0.66, '#45301e'], [1, '#bf925e']]))
  disk(ctx, 21, diagonal(ctx, 21, [[0, '#6e4c2d'], [0.25, '#c39158'], [0.45, '#eec480'], [0.6, '#ab7544'], [1, '#463022']]))
  ring(ctx, 19, 18.3, '#f8cf8d6b')
  disk(ctx, 14.7, diagonal(ctx, 15, [[0, '#edb77c'], [0.25, '#f9d697'], [0.45, '#a06d3e'], [0.67, '#78512d'], [1, '#d0a462']]))
  disk(ctx, 11.5, diagonal(ctx, 12, [[0, '#e2aa6e'], [0.22, '#ffe0ad'], [0.57, '#d8a768'], [1, '#78512e']]))
  ring(ctx, 8, 7.4, '#ffe2a569')
  disk(ctx, 4.5, diagonal(ctx, 5, [[0, '#9d6e43'], [1, '#f7d499']]))
}

function drawRotor(ctx: CanvasRenderingContext2D) {
  disk(ctx, 143.5, '#1c1112')
  ring(ctx, 143.5, 137, diagonal(ctx, 144, [[0, '#dab478'], [0.23, '#845232'], [0.57, '#3c261c'], [0.82, '#a16c43'], [1, '#cab079']]))
  ring(ctx, 141.5, 140.5, '#fad28b72')
  ring(ctx, 138.5, 137, '#160c0d')

  const numberFill = {
    red: radial(ctx, 137, [[0, '#291019'], [0.83, '#7c1928'], [0.94, '#a82432'], [1, '#581724']]),
    black: radial(ctx, 137, [[0, '#0b080c'], [0.83, '#161418'], [0.94, '#27222a'], [1, '#111015']]),
    green: radial(ctx, 137, [[0, '#0d2b23'], [0.83, '#14523d'], [0.94, '#237857'], [1, '#143729']]),
  }
  const pocketFill = {
    red: radial(ctx, 111, [[0, '#1c080d'], [0.85, '#3f1118'], [0.96, '#6f1e23'], [1, '#391117']]),
    black: radial(ctx, 111, [[0, '#0e0a0d'], [0.85, '#18131a'], [0.96, '#393038'], [1, '#1c161b']]),
    green: radial(ctx, 111, [[0, '#091712'], [0.85, '#0e3226'], [0.96, '#21523f'], [1, '#102c24']]),
  }

  for (let i = 0; i < WHEEL_ORDER.length; i += 1) {
    const n = WHEEL_ORDER[i]
    const color = numberColor(n)
    const angle = pocketAngle(i)
    const from = angle - POCKET_STEP / 2
    const to = angle + POCKET_STEP / 2

    sector(ctx, 137, 110, from, to)
    ctx.fillStyle = numberFill[color]
    ctx.fill()
    sector(ctx, 110, 91, from, to)
    ctx.fillStyle = pocketFill[color]
    ctx.fill()

    ctx.save()
    ctx.rotate(from)
    ctx.fillStyle = '#0d080b'
    ctx.fillRect(91, -0.6, 46, 1.2)
    ctx.fillStyle = '#d7a675ad'
    ctx.fillRect(92, 0.12, 45, 0.7)
    ctx.fillStyle = '#b68b65'
    ctx.fillRect(93, 0, 18, 1.8)
    ctx.fillStyle = '#efd1a5ab'
    ctx.fillRect(93, 0, 17, 0.63)
    ctx.restore()

    ctx.save()
    ctx.rotate(angle + Math.PI / 2)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '700 11.5px Arial, sans-serif'
    ctx.fillStyle = '#080608a0'
    ctx.fillText(String(n), 0, -122.4)
    ctx.fillStyle = '#fff3e4'
    ctx.fillText(String(n), 0, -123.2)
    ctx.restore()
  }

  ring(ctx, 111, 109.8, '#e2aa6749')
  ring(ctx, 92.5, 89.5, diagonal(ctx, 92, [[0, '#dfb071'], [0.4, '#785232'], [0.6, '#4d3427'], [0.83, '#b27b4f'], [1, '#785137']]))
  disk(ctx, 89.5, radial(ctx, 90, [[0, '#271b1b'], [0.29, '#301d1a'], [0.55, '#21171a'], [0.74, '#24191b'], [0.94, '#493123'], [1, '#1c1112']]))
  ring(ctx, 86.5, 84, diagonal(ctx, 86, [[0, '#503527'], [0.41, '#7b563d'], [0.61, '#43291f'], [1, '#301d19']]))
  ring(ctx, 83.7, 83.1, '#ebaf6335')
  ring(ctx, 77.6, 77, '#e5b07720')
  ring(ctx, 66, 65.5, '#e2ab7c19')

  for (let i = 0; i < 12; i += 1) {
    ctx.rotate(FULL_TURN / 12)
    ctx.fillStyle = '#c9975d49'
    ctx.fillRect(74, -0.45, 5.5, 0.9)
    disk(ctx, 0.9, '#d1a47665', 81, 0)
  }

  drawTurret(ctx)
}

function createLayer(size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const layer = document.createElement('canvas')
  layer.width = size
  layer.height = size
  const ctx = layer.getContext('2d')
  if (ctx) {
    ctx.scale(size / DIAMETER, size / DIAMETER)
    ctx.translate(CENTER, CENTER)
    draw(ctx)
  }
  return layer
}

function drawBall(ctx: CanvasRenderingContext2D, pose: WheelPose) {
  const x = Math.cos(pose.ballAngle) * pose.ballTrack
  const y = Math.sin(pose.ballAngle) * pose.ballTrack
  const light = ctx.createRadialGradient(x - 1.4, y - 2.1, 0.4, x, y, 5.7)
  addStops(light, [[0, '#ffffff'], [0.31, '#fff9e7'], [0.65, '#e9dbb9'], [1, '#8e735a']])
  ctx.save()
  ctx.shadowBlur = pose.landed ? 6 : 3
  ctx.shadowColor = '#ffdf9b55'
  disk(ctx, 6.1, '#170d0e99', x + 1.2, y + 1.6)
  disk(ctx, 4.9, light, x, y)
  ctx.restore()
}

function easedTravel(progress: number, exponent: number) {
  return 1 - (1 - progress) ** exponent
}

export function Wheel({ spin, winner, onComplete }: WheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const poseRef = useRef<WheelPose>(winner === null ? READY_POSE : settledPose(winner))
  const paintRef = useRef<() => void>(() => {})
  const onCompleteRef = useRef(onComplete)
  const spinId = spin?.id
  const outcome = spin?.outcome

  useLayoutEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    let layers: { housing: HTMLCanvasElement; rotor: HTMLCanvasElement } | undefined
    const paint = () => {
      const pose = poseRef.current
      const width = canvas.clientWidth || DIAMETER
      const size = Math.max(1, Math.round(width * Math.min(window.devicePixelRatio || 1, 3)))
      if (!layers || canvas.width !== size) {
        canvas.width = size
        canvas.height = size
        layers = {
          housing: createLayer(size, drawHousing),
          rotor: createLayer(size, drawRotor),
        }
      }

      const scale = size / DIAMETER
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      ctx.clearRect(0, 0, DIAMETER, DIAMETER)
      ctx.drawImage(layers.housing, 0, 0, DIAMETER, DIAMETER)
      ctx.translate(CENTER, CENTER)

      ctx.save()
      ctx.rotate(pose.rotor)
      ctx.drawImage(layers.rotor, -CENTER, -CENTER, DIAMETER, DIAMETER)
      ctx.restore()

      if (pose.landed) {
        const pocket = pocketUnderBall(pose)
        const index = WHEEL_ORDER.indexOf(pocket)
        const angle = pose.rotor + pocketAngle(index)
        const halfWidth = POCKET_STEP / 2
        sector(ctx, 137.4, 91, angle - halfWidth, angle + halfWidth)
        ctx.fillStyle = '#ffd5874d'
        ctx.strokeStyle = '#ffce83'
        ctx.lineWidth = 1.25
        ctx.fill()
        ctx.stroke()
        canvas.dataset.landedPocket = String(pocket)
      } else {
        delete canvas.dataset.landedPocket
      }

      drawBall(ctx, pose)
    }

    paintRef.current = paint
    paint()
    const resize = new ResizeObserver(paint)
    resize.observe(canvas)

    return () => {
      resize.disconnect()
      paintRef.current = () => {}
    }
  }, [])

  useEffect(() => {
    if (spinId === undefined || outcome === undefined) {
      poseRef.current = winner === null ? READY_POSE : settledPose(winner)
      paintRef.current()
      return
    }

    const start = poseRef.current
    const target = settledPose(outcome)
    const wheelTravel = 4 * FULL_TURN + normalize(target.rotor - start.rotor)
    const ballTravel = 6 * FULL_TURN + normalize(start.ballAngle - target.ballAngle)
    const started = performance.now()
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
    let frame: number

    const tick = (now: number) => {
      const progress = Math.min(Math.max(0, now - started) / SPIN_DURATION_MS, 1)

      if (reducedMotion.matches || progress === 1) {
        poseRef.current = target
        paintRef.current()
        onCompleteRef.current(spinId)
        return
      }

      const launch = Math.min(progress / 0.12, 1)
      const drop = Math.max(0, (progress - 0.63) / 0.37)
      const bounce = Math.sin(drop * Math.PI * 5) * drop * (1 - drop) * 18
      poseRef.current = {
        rotor: start.rotor + wheelTravel * easedTravel(progress, 2.45),
        ballAngle: start.ballAngle - ballTravel * easedTravel(progress, 2.2),
        ballTrack: start.ballTrack + (TRACK_RADIUS - start.ballTrack) * easedTravel(launch, 2)
          + (POCKET_RADIUS - TRACK_RADIUS) * easedTravel(drop, 1.8) + bounce,
        landed: false,
      }
      paintRef.current()
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [outcome, spinId, winner])

  return (
    <div className="roulette-wheel" aria-hidden="true">
      <canvas className="roulette-wheel__canvas" width={DIAMETER} height={DIAMETER} ref={canvasRef} />
    </div>
  )
}
