import { useEffect, useRef, useState } from 'react'
import { CheckIcon, ChevronRightIcon } from './icons'


/* =========================
   Context menu
   ========================= */

type Action = { label: string; onSelect: () => void; detail?: string; shortcut?: string; danger?: boolean; disabled?: boolean; checked?: boolean }

// An item that opens a second list beside it. It holds actions only, so there is one level of lists.
type Submenu = { label: string; items: Action[] }

export type ContextItem = 'separator' | Action | Submenu

// Puts the groups of items of a menu one after the other with a line between them. A group with nothing in it is left out, so a
// menu never starts or ends with a line, or has two together.
export const grouped = (...groups: ContextItem[][]): ContextItem[] => groups.filter((g) => g.length > 0).flatMap((g, i) => (i === 0 ? g : ['separator', ...g]))

// Where a menu opens when it hangs just below the button that was clicked.
export const below = (button: HTMLElement) => {
  const box = button.getBoundingClientRect()
  return { x: box.left, y: box.bottom + 4 }
}

type Props = { x: number; y: number; items: ContextItem[]; onClose: () => void }

// Up and Down move between the buttons of one list.
function step(e: React.KeyboardEvent, buttons: HTMLButtonElement[]) {
  const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
  if (e.key === 'ArrowDown') buttons[(at + 1) % buttons.length]?.focus()
  else if (e.key === 'ArrowUp') buttons[(at - 1 + buttons.length) % buttons.length]?.focus()
  else return false
  e.preventDefault()
  return true
}

// A right-click menu. It opens with the first item focused, stays inside the window,
// and closes on a click elsewhere, Escape, scrolling, or choosing an item.
// An item with a list of its own opens it beside it when pointed at, clicked, or Right is pressed.
export default function ContextMenu({ x, y, items, onClose }: Props) {
  const listRef = useRef<HTMLUListElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const [sub, setSub] = useState<number | null>(null)
  const focusSub = useRef(false)

  useEffect(() => {
    const list = listRef.current!
    const { width, height } = list.getBoundingClientRect()
    list.style.left = `${Math.max(4, Math.min(x, window.innerWidth - width - 4))}px`
    list.style.top = `${Math.max(4, Math.min(y, window.innerHeight - height - 4))}px`
    list.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()

    const close = () => closeRef.current()
    const onPointerDown = (e: PointerEvent) => !list.contains(e.target as Node) && close()
    const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('wheel', close)
    window.addEventListener('blur', close)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('wheel', close)
      window.removeEventListener('blur', close)
    }
  }, [x, y])

  // A list that would run off the right side of the window opens on the left instead.
  // After opening with the keyboard, focus lands on its first item.
  useEffect(() => {
    if (sub === null) return
    const list = listRef.current!.querySelector<HTMLUListElement>('.submenu')
    if (!list) return
    if (list.getBoundingClientRect().right > window.innerWidth - 4) {
      list.style.left = 'auto'
      list.style.right = 'calc(100% + 2px)'
    }
    if (focusSub.current) {
      focusSub.current = false
      list.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    }
  }, [sub])

  const openSub = (index: number, withKeyboard: boolean) => {
    focusSub.current = withKeyboard
    setSub(index)
  }

  const action = (item: Action) => (
    <button
      className={`menu-item${item.danger ? ' menu-item-danger' : ''}`}
      role={item.checked === undefined ? 'menuitem' : 'menuitemradio'}
      aria-checked={item.checked}
      disabled={item.disabled}
      onClick={() => {
        onClose()
        item.onSelect()
      }}
    >
      <span className="menu-check">{item.checked && <CheckIcon size={12} />}</span>
      <span className="menu-text">
        <span>{item.label}</span>
        {item.detail && <span className="menu-detail">{item.detail}</span>}
      </span>
      <span className="menu-shortcut">{item.shortcut}</span>
    </button>
  )

  return (
    <ul
      ref={listRef}
      className="menu-list context-menu"
      role="menu"
      style={{ left: x, top: y }}
      onKeyDown={(e) => step(e, [...e.currentTarget.querySelectorAll<HTMLButtonElement>(':scope > li > button:not(:disabled)')])}
    >
      {items.map((item, i) =>
        item === 'separator' ? (
          <li key={i} className="menu-separator" role="separator" />
        ) : 'items' in item ? (
          <li key={i} role="none" className="menu-entry">
            <button
              className="menu-item"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={sub === i}
              onClick={() => openSub(i, false)}
              onMouseEnter={() => openSub(i, false)}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowRight' && e.key !== 'Enter') return
                e.preventDefault()
                openSub(i, true)
              }}
            >
              <span />
              <span className="menu-text">
                <span>{item.label}</span>
              </span>
              <ChevronRightIcon size={12} />
            </button>
            {sub === i && (
              <ul
                className="menu-list submenu"
                role="menu"
                aria-label={item.label}
                onKeyDown={(e) => {
                  if (step(e, [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')])) e.stopPropagation()
                  else if (e.key === 'ArrowLeft') {
                    e.preventDefault()
                    e.stopPropagation()
                    setSub(null)
                    e.currentTarget.parentElement?.querySelector<HTMLButtonElement>(':scope > button')?.focus()
                  }
                }}
              >
                {item.items.map((sub, n) => (
                  <li key={n} role="none">
                    {action(sub)}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ) : (
          <li key={i} role="none" onMouseEnter={() => setSub(null)}>
            {action(item)}
          </li>
        ),
      )}
    </ul>
  )
}
