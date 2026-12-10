import { getModel } from './model'


/* =========================
   Where each diagram was being looked at
   ========================= */

// The place and zoom a diagram was left at, so coming back to it shows what was there, also after the app was closed. It is
// kept on this computer for each project file, and is not part of the project, because it is only about where the window was looking.
export type View = { x: number; y: number; zoom: number }

const KEY = 'aekumi.views'
const PROJECTS_KEPT = 20 // The views of the projects used longest ago are dropped.

type Stored = Record<string, Record<string, View>>

function read(): Stored {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return stored && typeof stored === 'object' ? stored : {}
  } catch {
    return {}
  }
}

const isView = (v: unknown): v is View =>
  !!v && typeof v === 'object' && [(v as View).x, (v as View).y, (v as View).zoom].every(Number.isFinite) && (v as View).zoom > 0

// The project used last is written last, so the oldest come first and are the ones dropped.
export function rememberView(diagramId: string, view: View) {
  const all = read()
  const file = getModel().file ?? ''
  const views = { ...all[file], [diagramId]: { x: view.x, y: view.y, zoom: view.zoom } }
  delete all[file]
  const others = Object.entries(all).slice(-(PROJECTS_KEPT - 1))
  localStorage.setItem(KEY, JSON.stringify({ ...Object.fromEntries(others), [file]: views }))
}

export function recalledView(diagramId: string) {
  const view = read()[getModel().file ?? '']?.[diagramId]
  return isView(view) ? view : undefined
}

export const forgetViews = () => localStorage.removeItem(KEY)
