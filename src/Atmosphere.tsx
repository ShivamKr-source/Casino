import { useEffect, useRef } from 'react'
import './atmosphere.css'

type AtmosphereProps = {
  phase: 'idle' | 'spinning' | 'won'
  enabled?: boolean
}

const POINTER_MEDIA = '(pointer: fine) and (hover: hover) and (prefers-reduced-motion: no-preference)'
const INTERACTIVE = 'a[href], button:enabled, input:enabled, select:enabled, textarea:enabled, summary, [role="button"]:not([aria-disabled="true"])'
const PASSIVE = { passive: true } as const

export function Atmosphere({ phase, enabled = true }: AtmosphereProps) {
  const pointerRef = useRef<HTMLDivElement>(null)
  const rippleRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const pointer = pointerRef.current
    const ripple = rippleRef.current
    const wave = ripple?.firstElementChild
    if (!enabled || !pointer || !ripple || !wave) return

    const media = window.matchMedia(POINTER_MEDIA)
    let frame: number | undefined
    let rippleAnimation: Animation | undefined
    let x = 0
    let y = 0
    let actionable = false
    let listening = false

    const draw = () => {
      frame = undefined
      pointer.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'
      pointer.toggleAttribute('data-action', actionable)
      pointer.setAttribute('data-visible', '')
    }

    const hide = () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame)
      frame = undefined
      pointer.removeAttribute('data-visible')
      rippleAnimation?.cancel()
      rippleAnimation = undefined
      ripple.removeAttribute('data-active')
    }

    function onMove(event: PointerEvent) {
      if (event.pointerType !== 'mouse') {
        hide()
        return
      }

      x = event.clientX
      y = event.clientY
      actionable = event.target instanceof Element && Boolean(event.target.closest(INTERACTIVE))
      if (frame === undefined) frame = window.requestAnimationFrame(draw)
    }

    const onPress = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') {
        hide()
        return
      }
      if (event.button !== 0 || typeof wave.animate !== 'function') return

      rippleAnimation?.cancel()
      ripple.style.transform = 'translate3d(' + event.clientX + 'px,' + event.clientY + 'px,0)'
      ripple.setAttribute('data-active', '')
      const animation = wave.animate([
        { opacity: 0.78, scale: '0.48' },
        { opacity: 0, scale: '1.95' },
      ], { duration: 430, easing: 'cubic-bezier(.16,1,.3,1)' })
      rippleAnimation = animation
      animation.onfinish = () => {
        if (rippleAnimation !== animation) return
        rippleAnimation = undefined
        ripple.removeAttribute('data-active')
      }
    }

    function onVisibilityChange() {
      if (document.hidden) hide()
    }

    function detach() {
      if (!listening) return
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onPress)
      window.removeEventListener('blur', hide)
      window.removeEventListener('keydown', hide)
      document.documentElement.removeEventListener('pointerleave', hide)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      listening = false
      hide()
    }

    function sync() {
      if (!media.matches) {
        detach()
      } else if (!listening) {
        window.addEventListener('pointermove', onMove, PASSIVE)
        window.addEventListener('pointerdown', onPress, PASSIVE)
        window.addEventListener('blur', hide)
        window.addEventListener('keydown', hide)
        document.documentElement.addEventListener('pointerleave', hide, PASSIVE)
        document.addEventListener('visibilitychange', onVisibilityChange)
        listening = true
      }
    }

    media.addEventListener('change', sync)
    sync()
    return () => {
      media.removeEventListener('change', sync)
      detach()
    }
  }, [enabled])

  return (
    <>
      <div className="casino-atmosphere" data-atmosphere data-phase={phase}
        data-effects={enabled ? 'on' : 'off'} aria-hidden="true">
        <div className="casino-scene" />
        <div className="casino-light" />
        <div className="casino-state-light" />
        <div className="casino-embers" />
      </div>
      <div className="casino-pointer" ref={pointerRef} aria-hidden="true"><span /></div>
      <div className="casino-pointer-ripple" ref={rippleRef} aria-hidden="true"><span /></div>
    </>
  )
}
