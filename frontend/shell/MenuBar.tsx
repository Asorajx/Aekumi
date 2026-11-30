import { useEffect, useRef, useState } from 'react'
import { CheckIcon, ChevronRightIcon } from '../components/icons'


/* =========================
   App menu
   ========================= */

// An item can be greyed out by a function, which is asked each time the menu is drawn, for a state that is not in React, such as the page.
type Off = boolean | (() => boolean)

export type MenuItem =
  | 'separator'
  | { label: string; onSelect: () => void; shortcut?: string; disabled?: Off; checked?: boolean }
  | { label: string; items: MenuItem[]; disabled?: Off }

export type MenuSpec = { label: string; items: MenuItem[] }

const isOff = (off?: Off) => (typeof off === 'function' ? off() : !!off)

// The logo is a button that opens File, Edit and View, each with its own list beside it. An item can open a list of its own.
// Hovering or clicking a name opens its list. Arrow keys move around, Left goes back, and Escape closes.
export default function MenuBar({ menus, children }: { menus: MenuSpec[]; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [sub, setSub] = useState<number | null>(null)
  const [inner, setInner] = useState<number | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const focusSub = useRef(false)
  const focusInner = useRef(false)

  const close = () => {
    setOpen(false)
    setSub(null)
    setInner(null)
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

  useEffect(() => {
    if (inner === null || !focusInner.current) return
    focusInner.current = false
    rootRef.current?.querySelector<HTMLButtonElement>('.submenu .submenu button:not(:disabled)')?.focus()
  }, [inner])

  const openSub = (index: number, withKeyboard: boolean) => {
    focusSub.current = withKeyboard
    setInner(null)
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

  // One item of a list under File, Edit or View. An item with items of its own opens them beside it.
  const renderItem = (item: MenuItem, n: number, nested: boolean) => {
    if (item === 'separator') return <li key={n} className="menu-separator" role="separator" />
    const off = isOff(item.disabled)
    if ('items' in item) {
      return (
        <li key={n} role="none" className="menu-entry">
          <button
            className="menu-item"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={inner === n}
            disabled={off}
            onClick={() => setInner(n)}
            onMouseEnter={() => setInner(n)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowRight' && e.key !== 'Enter') return
              e.preventDefault()
              e.stopPropagation()
              focusInner.current = true
              setInner(n)
            }}
          >
            <span className="menu-check" />
            <span>{item.label}</span>
            <ChevronRightIcon size={12} />
          </button>
          {inner === n && (
            <ul
              className="menu-list submenu"
              role="menu"
              aria-label={item.label}
              onKeyDown={(e) => {
                if (step(e, [...e.currentTarget.querySelectorAll<HTMLButtonElement>(':scope > li > button:not(:disabled)')])) e.stopPropagation()
                else if (e.key === 'ArrowLeft') {
                  e.preventDefault()
                  e.stopPropagation()
                  setInner(null)
                  e.currentTarget.parentElement?.querySelector<HTMLButtonElement>(':scope > button')?.focus()
                }
              }}
            >
              {item.items.map((inside, i) => renderItem(inside, i, true))}
            </ul>
          )}
        </li>
      )
    }
    return (
      <li key={n} role="none">
        <button
          className="menu-item"
          role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
          aria-checked={item.checked}
          disabled={off}
          onMouseEnter={nested ? undefined : () => setInner(null)}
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
    )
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
                    if (step(e, [...e.currentTarget.querySelectorAll<HTMLButtonElement>(':scope > li > button:not(:disabled)')])) e.stopPropagation()
                    else if (e.key === 'ArrowLeft') {
                      e.preventDefault()
                      e.stopPropagation()
                      setSub(null)
                      e.currentTarget.parentElement?.querySelector<HTMLButtonElement>('.menu-parent')?.focus()
                    }
                  }}
                >
                  {menu.items.map((item, n) => renderItem(item, n, false))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
