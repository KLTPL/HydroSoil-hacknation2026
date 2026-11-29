import { useRef, useState, type PointerEvent, type RefObject } from 'react'

/** A flick faster than this (px per ms) opens or closes the sheet whatever the distance. */
const FLICK_SPEED = 0.4
/** Movement below this is a tap, which toggles the sheet. */
const DRAG_SLOP = 6
/** Past either end the sheet follows the finger at this fraction: a rubber band. */
const RUBBER = 0.25

interface Drag {
  startY: number
  startHeight: number
  min: number
  max: number
  lastY: number
  lastTime: number
  speed: number
  moved: boolean
}

/** The lowered sheet shows the handle and the brand row. */
function closedHeight(panel: HTMLElement) {
  const brand = panel.querySelector<HTMLElement>('.brand')!
  return brand.offsetTop + brand.offsetHeight + 14
}

/**
 * Phone bottom sheet: the handle follows a finger up and down and snaps open or closed on
 * release; a tap or the keyboard toggles it. Lowering keeps the reading position for later.
 */
export function useSheetDrag(panel: RefObject<HTMLElement | null>) {
  const [open, setOpen] = useState(true)
  const drag = useRef<Drag | null>(null)
  const justDragged = useRef(false)
  const savedScroll = useRef(0)

  function settle(next: boolean) {
    const el = panel.current!
    el.style.setProperty('--sheet-closed', `${closedHeight(el)}px`)
    if (next && !open) requestAnimationFrame(() => el.scrollTo({ top: savedScroll.current }))
    if (!next && open) {
      savedScroll.current = el.scrollTop
      // Instant: Firefox drops a smooth scroll once the lowered sheet turns overflow: hidden.
      el.scrollTo({ top: 0 })
    }
    setOpen(next)
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    const el = panel.current!
    event.currentTarget.setPointerCapture(event.pointerId)
    const height = el.getBoundingClientRect().height
    drag.current = {
      startY: event.clientY,
      startHeight: height,
      min: closedHeight(el),
      max: Math.max(height, window.innerHeight / 2),
      lastY: event.clientY,
      lastTime: event.timeStamp,
      speed: 0,
      moved: false,
    }
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const d = drag.current
    if (!d) return
    const rise = d.startY - event.clientY
    if (!d.moved && Math.abs(rise) < DRAG_SLOP) return
    const el = panel.current!
    if (!d.moved) {
      d.moved = true
      // A data attribute, not a class: React owns className and may re-render mid-drag.
      el.toggleAttribute('data-dragging', true)
    }
    let height = d.startHeight + rise
    if (height > d.max) height = d.max + (height - d.max) * RUBBER
    if (height < d.min) height = d.min - (d.min - height) * RUBBER
    el.style.setProperty('height', `${height}px`)
    const elapsed = event.timeStamp - d.lastTime
    if (elapsed > 0) d.speed = 0.7 * ((d.lastY - event.clientY) / elapsed) + 0.3 * d.speed
    d.lastY = event.clientY
    d.lastTime = event.timeStamp
  }

  function end(cancelled: boolean) {
    const d = drag.current
    drag.current = null
    if (!d?.moved) return
    // A mouse drag ends with a click in this same task; a touch drag fires none.
    justDragged.current = true
    window.setTimeout(() => (justDragged.current = false))
    const el = panel.current!
    const height = el.getBoundingClientRect().height
    el.toggleAttribute('data-dragging', false)
    el.style.removeProperty('height')
    if (cancelled) return
    const flick = Math.abs(d.speed) > FLICK_SPEED
    settle(flick ? d.speed > 0 : height > (d.min + d.max) / 2)
  }

  function onClick() {
    // The click that ends a drag is not a tap.
    if (!justDragged.current) settle(!open)
  }

  return {
    open,
    handle: {
      onPointerDown,
      onPointerMove,
      onPointerUp: () => end(false),
      onPointerCancel: () => end(true),
      onClick,
    },
  }
}
