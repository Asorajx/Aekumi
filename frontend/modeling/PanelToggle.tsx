import { PanelIcon } from '../components/icons'
import { usePropertiesPanel } from '../core/viewSettings'


/* =========================
   Properties panel button
   ========================= */

// The button at the right end of a diagram's toolbar that opens and closes the properties panel.
export default function PanelToggle() {
  const [open, setOpen] = usePropertiesPanel()
  return (
    <button className="icon-button toolbar-end" aria-label="Properties" aria-pressed={open} onClick={() => setOpen(!open)}>
      <PanelIcon />
    </button>
  )
}
