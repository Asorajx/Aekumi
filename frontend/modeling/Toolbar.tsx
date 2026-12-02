import { createContext, useContext } from 'react'
import { createPortal } from 'react-dom'


/* =========================
   Toolbar
   ========================= */

// Where the toolbar of the open diagram is drawn: a strip across the whole workspace, above the diagram and the properties panel. The
// workspace provides it, and a diagram puts its buttons there, so the buttons stay with the code that knows what they do.
export const ToolbarSlot = createContext<HTMLElement | null>(null)

export default function Toolbar({ children }: { children: React.ReactNode }) {
  const slot = useContext(ToolbarSlot)
  return slot ? createPortal(<header className="toolbar">{children}</header>, slot) : null
}
