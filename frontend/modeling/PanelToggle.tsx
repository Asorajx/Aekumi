import { PanelIcon, SidebarIcon, TemplateIcon } from '../components/icons'
import { isEmpty } from '../../shared/dock'
import { setTemplateOpen, toggleSide, useLayout, useTemplateOpen } from '../core/layout'
import { mod } from '../core/shortcuts'


/* =========================
   Panel buttons
   ========================= */

// The buttons at the right end of a diagram's toolbar: the template, and the left and right sides of the panels. A side with no panels cannot be shown.
export default function PanelToggle() {
  const layout = useLayout()
  const template = useTemplateOpen()
  return (
    <div className="toolbar-end">
      <button className="icon-button" aria-label="Template" aria-pressed={template} onClick={() => setTemplateOpen(!template)}>
        <TemplateIcon />
      </button>
      <button className="icon-button" aria-label="Left panels" data-shortcut={`${mod}B`} aria-pressed={layout.sides.left.visible && !isEmpty(layout, 'left')} disabled={isEmpty(layout, 'left')} onClick={() => toggleSide('left')}>
        <SidebarIcon />
      </button>
      <button className="icon-button" aria-label="Right panels" data-shortcut={`${mod}J`} aria-pressed={!template && layout.sides.right.visible && !isEmpty(layout, 'right')} disabled={isEmpty(layout, 'right') && !template} onClick={() => toggleSide('right')}>
        <PanelIcon />
      </button>
    </div>
  )
}
