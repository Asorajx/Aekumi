import { createContext } from 'react'


/* =========================
   Connecting
   ========================= */

// Tells the diagram that a line is being dragged, so the crosses show on every class to drop it on.
export const ConnectingContext = createContext<(on: boolean) => void>(() => {})
