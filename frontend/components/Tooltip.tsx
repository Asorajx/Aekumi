import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { placeTooltip } from './tooltipPlace'


/* =========================
   Tooltip
   ========================= */

// How long the pointer has to rest on something before it is described. Keyboard focus describes it at once.
const DELAY = 200

// How long after a tooltip goes away, because the pointer left what it described, the next one is still shown at once, so moving along a row of buttons, or past
// the small gap between two, does not wait each time.
const NEXT = 300

// What can be described: anything with data-tip, with an optional data-shortcut, and any button that has only a picture, which is described by its name.
// data-tip-clipped says it is only described when its text does not fit and is cut short.
type Tip = { holder: HTMLElement; text: string; shortcut?: string }

function tipOf(from: Element | null): Tip | null {
  const holder = from?.closest<HTMLElement>('[data-tip], button[aria-label]')
  if (!holder) return null
  if (holder.dataset.tip !== undefined) {
    if (holder.hasAttribute('data-tip-clipped') && holder.scrollWidth <= holder.clientWidth) return null
    return { holder, text: holder.dataset.tip, shortcut: holder.dataset.shortcut }
  }
  if (holder.textContent?.trim()) return null // A button with words on it needs no more.
  return { holder, text: holder.getAttribute('aria-label') ?? '', shortcut: holder.dataset.shortcut }
}

// Something that is open over the app, such as a menu or a question, which a tooltip must not get in the way of.
const covered = () => !!document.querySelector('[role="menu"], [role="dialog"], [role="alertdialog"]')

type Shown = Tip & { anchor: { x: number; y: number; width: number; height: number } }

// The one tooltip of the app. It is drawn once, in the colours of the page, and follows the pointer and the keyboard focus by itself, so nothing else
// has to know about it. It is not part of what assistive technology reads: the names of the buttons are.
export default function Tooltip() {
  const [shown, setShown] = useState<Shown | null>(null)
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let timer = 0
    let frame = 0
    let holder: HTMLElement | null = null // What the pointer or focus is on, also while it is not described, as after a press.
    let visible = false
    let left = -Infinity // When the pointer last moved off something that was described.
    const pointer = { x: 0, y: 0 }

    const hide = () => {
      window.clearTimeout(timer)
      visible = false
      setShown(null)
      setAt(null)
    }

    // A big thing, such as a box on a diagram, is described next to the pointer, and a small one below itself.
    const show = (tip: Tip, byPointer: boolean) => {
      if (covered()) return
      const r = tip.holder.getBoundingClientRect()
      const big = byPointer && (r.height > 64 || r.width > 240)
      visible = true
      setAt(null)
      setShown({ ...tip, anchor: big ? { x: pointer.x, y: pointer.y, width: 0, height: 16 } : { x: r.x, y: r.y, width: r.width, height: r.height } })
    }

    const onMove = (e: PointerEvent) => {
      pointer.x = e.clientX
      pointer.y = e.clientY
      if (e.buttons !== 0) return hide() // Dragging, resizing and connecting are not interrupted.
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => {
        // The thing under the pointer is looked up, and not taken from the event, so a button that is switched off is described too.
        const tip = tipOf(document.elementFromPoint(pointer.x, pointer.y))
        if ((tip?.holder ?? null) === holder) return
        const switching = visible || performance.now() - left < NEXT // From one thing to the next, the next is described at once.
        if (visible) left = performance.now()
        holder = tip?.holder ?? null
        hide()
        if (tip) {
          if (switching) show(tip, true)
          else timer = window.setTimeout(() => show(tip, true), DELAY)
        }
      })
    }

    // A press, a key or a scroll puts the tooltip away until the pointer is on something else.
    const away = () => hide()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && visible) {
        e.stopImmediatePropagation() // Escape puts the tooltip away and does nothing else.
        return hide()
      }
      if (e.key !== 'Tab' && e.key !== 'Shift') hide()
    }
    const onFocusIn = (e: FocusEvent) => {
      hide()
      const target = e.target as HTMLElement
      if (!target.matches?.(':focus-visible')) return
      const tip = tipOf(target)
      holder = tip?.holder ?? null
      if (tip) show(tip, false)
    }

    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerdown', away, true)
    document.addEventListener('wheel', away, { passive: true, capture: true })
    document.addEventListener('scroll', away, true)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', away)
    document.documentElement.addEventListener('pointerleave', away)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('blur', away)
    return () => {
      hide()
      window.cancelAnimationFrame(frame)
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerdown', away, true)
      document.removeEventListener('wheel', away, true)
      document.removeEventListener('scroll', away, true)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', away)
      document.documentElement.removeEventListener('pointerleave', away)
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('blur', away)
    }
  }, [])

  // The place is worked out once the tooltip is on the page, when its size is known.
  useLayoutEffect(() => {
    if (!shown || !box.current) return
    const { width, height } = box.current.getBoundingClientRect()
    const p = placeTooltip(shown.anchor, { width, height }, { width: window.innerWidth, height: window.innerHeight })
    setAt({ x: p.x, y: p.y })
  }, [shown])

  if (!shown) return null
  return (
    <div ref={box} className="tooltip" aria-hidden="true" style={at ? { left: at.x, top: at.y } : { left: 0, top: 0, visibility: 'hidden' }}>
      {shown.text}
      {shown.shortcut && <span className="tooltip-shortcut">{shown.shortcut}</span>}
    </div>
  )
}
