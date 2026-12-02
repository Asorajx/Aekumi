import { PANELS } from '../../shared/dock'
import type { PanelId } from '../../shared/dock'


/* =========================
   Panel hosts
   ========================= */

// The panels are drawn once, into an element each, which the docks put where the panel is. Moving a panel moves its element, so what is in it
// (a search, the tree that is open, an edit that is not finished) stays as it is.
const host = () => Object.assign(document.createElement('div'), { className: 'dock-host' })

export const hosts = Object.fromEntries(PANELS.map((id) => [id, host()])) as unknown as Record<PanelId, HTMLElement>

// The element of the template, which takes the place of the right side while it is open.
export const templateHost = host()
