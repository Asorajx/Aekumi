import { useEffect, useRef } from 'react'


/* =========================
   Context menu
   ========================= */

export type ContextItem =
  | 'separator'
  | { label: string; onSelect: () => void; detail?: string; shortcut?: string; danger?: boolean; disabled?: boolean }

// Where a menu opens when it hangs just below the button that was clicked.
export const below = (button: HTMLElement) => {
  const box = button.getBoundingClientRect()
  return { x: box.left, y: box.bottom + 4 }
}

type Props = { x: number; y: number; items: ContextItem[]; onClose: () => void }

// A right-click menu. It opens with the first item focused, stays inside the window,
// and closes on a click elsewhere, Escape, scrolling, or choosing an item.
export default function ContextMenu({ x, y, items, onClose }: Props) {
  const listRef = useRef<HTMLUListElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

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

  const onListKeyDown = (e: React.KeyboardEvent<HTMLUListElement>) => {
    const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (e.key === 'ArrowDown') buttons[(at + 1) % buttons.length]?.focus()
    else if (e.key === 'ArrowUp') buttons[(at - 1 + buttons.length) % buttons.length]?.focus()
    else return
    e.preventDefault()
  }

  return (
    <ul ref={listRef} className="menu-list context-menu" role="menu" style={{ left: x, top: y }} onKeyDown={onListKeyDown}>
      {items.map((item, i) =>
        item === 'separator' ? (
          <li key={i} className="menu-separator" role="separator" />
        ) : (
          <li key={i} role="none">
            <button
              className={`menu-item${item.danger ? ' menu-item-danger' : ''}`}
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                onClose()
                item.onSelect()
              }}
            >
              <span />
              <span className="menu-text">
                <span>{item.label}</span>
                {item.detail && <span className="menu-detail">{item.detail}</span>}
              </span>
              <span className="menu-shortcut">{item.shortcut}</span>
            </button>
          </li>
        ),
      )}
    </ul>
  )
}
