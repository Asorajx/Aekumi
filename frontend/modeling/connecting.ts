import { createContext } from 'react'


/* =========================
   Connecting
   ========================= */

// Tells the diagram that a line is being dragged, so the crosses show on every class to drop it on.
export const ConnectingContext = createContext<(on: boolean) => void>(() => {})

// Escape stops a line that is being drawn. The line is not made when it is let go, and it is not drawn any more.
export const connection = { cancelled: false }
