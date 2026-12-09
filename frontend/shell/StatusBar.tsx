import { FitIcon, HandIcon, PlusIcon, PresentIcon, ZoomOutIcon } from '../components/icons'
import { setHand, useHand } from '../modeling/canvasKeys'
import { useModel } from '../core/model'
import { sourceOf } from '../core/templateImport'
import { diagramLines } from '../../shared/templateStats'
import { runViewCommand } from '../modeling/viewCommands'
import { useZoom } from '../modeling/zoom'
import { mod } from '../core/shortcuts'


/* =========================
   Status bar
   ========================= */

// The strip at the bottom of a diagram. At the left it names the diagram and says what is on it, and at the right are the zoom buttons.
export default function StatusBar({ diagramId }: { diagramId: string }) {
  const model = useModel()
  const zoom = useZoom()
  const hand = useHand()
  const diagram = model.diagrams[diagramId]

  return (
    <footer className="statusbar">
      <strong>{diagram.name}</strong>
      <span>· {diagramLines(sourceOf(model), diagramId).join('').replaceAll(', ', ' · ')}</span>
      <div className="statusbar-zoom">
        {diagram.type === 'wireframe' && <button className="icon-button" aria-label="Present" onClick={() => runViewCommand('present')}><PresentIcon /></button>}
        <button className="icon-button" aria-label="Pan" aria-pressed={hand} onClick={() => setHand(!hand)}><HandIcon /></button>
        <button className="icon-button" aria-label="Zoom out" data-shortcut={`${mod}-`} onClick={() => runViewCommand('zoomOut')}><ZoomOutIcon /></button>
        <button className="statusbar-percent" aria-label="Actual size" data-shortcut={`${mod}0`} onClick={() => runViewCommand('actualSize')}>{Math.round(zoom * 100)}%</button>
        <button className="icon-button" aria-label="Zoom in" data-shortcut={`${mod}=`} onClick={() => runViewCommand('zoomIn')}><PlusIcon /></button>
        <button className="icon-button" aria-label="Fit to window" data-shortcut={`${mod}1`} onClick={() => runViewCommand('fit')}><FitIcon /></button>
      </div>
    </footer>
  )
}
