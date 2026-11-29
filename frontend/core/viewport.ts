/* =========================
   Where each diagram was being looked at
   ========================= */

// The place and zoom a diagram was left at, so coming back to it shows what was there. It is kept while the app runs, and is not
// part of the project, because it is only about where the window was looking.
export type View = { x: number; y: number; zoom: number }

const views = new Map<string, View>()

export const rememberView = (diagramId: string, view: View) => void views.set(diagramId, { x: view.x, y: view.y, zoom: view.zoom })
export const recalledView = (diagramId: string) => views.get(diagramId)
export const forgetViews = () => views.clear()
