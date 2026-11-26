import { useEffect, useRef, useState } from 'react'
import { CheckIcon, ChevronRightIcon } from '../components/icons'


/* =========================
   App menu
   ========================= */

export type MenuItem =
  | 'separator'
  | { label: string; onSelect: () => void; shortcut?: string; disabled?: boolean; checked?: boolean }

export type MenuSpec = { label: string; items: MenuItem[] }

// The logo is a button that opens File, Edit and View, each with its own list beside it.
// Hovering or clicking a name opens its list. Arrow keys move around, Left goes back, and Escape closes.
export default function MenuBar({ menus, children }: { menus: MenuSpec[]; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [sub, setSub] = useState<number | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const focusSub = useRef(false)

  const close = () => {
    setOpen(false)
    setSub(null)
  }

  // Closes on a click outside or Escape.
  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close()
    }
    const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  // After opening a list with the keyboard, focus lands on its first available item.
  useEffect(() => {
    if (sub === null || !focusSub.current) return
    focusSub.current = false
    rootRef.current?.querySelector<HTMLButtonElement>('.submenu button:not(:disabled)')?.focus()
  }, [sub])

  const openSub = (index: number, withKeyboard: boolean) => {
    focusSub.current = withKeyboard
    setSub(index)
  }

  // Up and Down move between the buttons of one list.
  const step = (e: React.KeyboardEvent, buttons: HTMLButtonElement[]) => {
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (e.key === 'ArrowDown') buttons[(at + 1) % buttons.length]?.focus()
    else if (e.key === 'ArrowUp') buttons[(at - 1 + buttons.length) % buttons.length]?.focus()
    else return false
    e.preventDefault()
    return true
  }

  return (
    <div className="menu" ref={rootRef}>
      <button
        className="menu-trigger"
        aria-label="Menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowDown') return
          e.preventDefault()
          setOpen(true)
          requestAnimationFrame(() => rootRef.current?.querySelector<HTMLButtonElement>('.menu-parent')?.focus())
        }}
      >
        {children}
      </button>
      {open && (
        <ul
          className="menu-list"
          role="menu"
          aria-label="Menu"
          onKeyDown={(e) => step(e, [...e.currentTarget.querySelectorAll<HTMLButtonElement>(':scope > li > button')])}
        >
          {menus.map((menu, i) => (
            <li key={menu.label} role="none" className="menu-entry">
              <button
                className="menu-item menu-parent"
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
                <span>{menu.label}</span>
                <ChevronRightIcon size={12} />
              </button>
              {sub === i && (
                <ul
                  className="menu-list submenu"
                  role="menu"
                  aria-label={menu.label}
                  onKeyDown={(e) => {
                    if (step(e, [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')])) e.stopPropagation()
                    else if (e.key === 'ArrowLeft') {
                      e.preventDefault()
                      e.stopPropagation()
                      setSub(null)
                      e.currentTarget.parentElement?.querySelector<HTMLButtonElement>('.menu-parent')?.focus()
                    }
                  }}
                >
                  {menu.items.map((item, n) =>
                    item === 'separator' ? (
                      <li key={n} className="menu-separator" role="separator" />
                    ) : (
                      <li key={n} role="none">
                        <button
                          className="menu-item"
                          role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
                          aria-checked={item.checked}
                          disabled={item.disabled}
                          onClick={() => {
                            close()
                            item.onSelect()
                          }}
                        >
                          <span className="menu-check">{item.checked && <CheckIcon size={12} />}</span>
                          <span>{item.label}</span>
                          <span className="menu-shortcut">{item.shortcut}</span>
                        </button>
                      </li>
                    ),
                  )}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
