import type { Fragment } from '../../shared/schema'


/* =========================
   Fragment
   ========================= */

export type FragmentHandle = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se'

// How wide the corner tab is for each keyword, and how tall.
const TAB_WIDTH = { alt: 38, loop: 46, opt: 40 }

// Where the condition of a fragment starts across, and where the condition of the second part of an alt does.
export const conditionX = (f: Fragment) => f.left + TAB_WIDTH[f.kind] + 10
export const elseX = (f: Fragment) => f.left + 10
const TAB_HEIGHT = 22

const CURSORS: Record<FragmentHandle, string> = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize' }

type Props = {
  fragment: Fragment
  picked: boolean
  number: number // Where it came in the order they were made, which is not the order they are drawn in.
  onPress: (event: React.PointerEvent) => void // Pressing the border or the tab, which picks it and moves it.
  onElse: (event: React.PointerEvent) => void // Pressing the dividing line of an alt.
  onSize: (handle: FragmentHandle, event: React.PointerEvent) => void
  onEdit: (part: 'condition' | 'else') => void
  onMenu: (event: React.MouseEvent) => void
  editing: 'condition' | 'else' | null // The text that is being typed in is not drawn as well.
}

// A fragment on a sequence diagram: a box with its keyword in a tab in the top left corner and its condition beside it. An alt has a dashed
// line across it, with the condition of its second part under the line. Only the border, the tab and the dividing line can be pressed, so the
// messages and bars inside stay easy to reach.
export default function FragmentShape({ fragment: f, picked, number, onPress, onElse, onSize, onEdit, onMenu, editing }: Props) {
  const width = f.right - f.left
  const height = f.bottom - f.top
  const tab = TAB_WIDTH[f.kind]
  const middleX = (f.left + f.right) / 2
  const middleY = (f.top + f.bottom) / 2
  const handles: [FragmentHandle, number, number][] = [
    ['nw', f.left, f.top], ['n', middleX, f.top], ['ne', f.right, f.top],
    ['w', f.left, middleY], ['e', f.right, middleY],
    ['sw', f.left, f.bottom], ['s', middleX, f.bottom], ['se', f.right, f.bottom],
  ]
  const press = { onPointerDown: onPress, onDoubleClick: () => onEdit('condition'), onContextMenu: onMenu }

  return (
    <g className={`seq-fragment${picked ? ' selected' : ''}`} data-fragment={f.id} data-number={number} data-kind={f.kind}>
      <rect className="seq-fragment-box" x={f.left} y={f.top} width={width} height={height} />
      <rect className="seq-fragment-edge" x={f.left} y={f.top} width={width} height={height} {...press} />
      <polygon className="seq-fragment-tab" points={`${f.left},${f.top} ${f.left + tab},${f.top} ${f.left + tab},${f.top + TAB_HEIGHT - 8} ${f.left + tab - 8},${f.top + TAB_HEIGHT} ${f.left},${f.top + TAB_HEIGHT}`} {...press} />
      <text className="seq-fragment-keyword" x={f.left + 8} y={f.top + 15} pointerEvents="none">{f.kind}</text>
      {f.condition && editing !== 'condition' && (
        <text className="seq-fragment-condition" x={conditionX(f)} y={f.top + 16} onDoubleClick={() => onEdit('condition')}>
          [{f.condition}]
        </text>
      )}
      {f.kind === 'alt' && f.elseAt !== undefined && (
        <>
          <line className="seq-fragment-else" x1={f.left} x2={f.right} y1={f.elseAt} y2={f.elseAt} />
          <line className="seq-fragment-else-hit" x1={f.left} x2={f.right} y1={f.elseAt} y2={f.elseAt} onPointerDown={onElse} onDoubleClick={() => onEdit('else')} onContextMenu={onMenu} />
          {f.elseCondition && editing !== 'else' && (
            <text className="seq-fragment-condition" x={elseX(f)} y={f.elseAt + 16} onDoubleClick={() => onEdit('else')}>
              [{f.elseCondition}]
            </text>
          )}
        </>
      )}
      {picked && handles.map(([handle, x, y]) => <circle key={handle} className="seq-size" cx={x} cy={y} r={4} style={{ cursor: CURSORS[handle] }} onPointerDown={(e) => onSize(handle, e)} />)}
    </g>
  )
}
