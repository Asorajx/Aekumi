import { EXPORT_LIMITS, exportFileName, planRaster, planVector } from '../../shared/exportImage'
import { TooManyItems } from '../../shared/svgWriter'
import { askHere } from '../core/dialogs'
import { getModel } from '../core/model'
import { diagramToSvg, Unsupported } from './exportSvg'


/* =========================
   Export a diagram as an image
   ========================= */

export type ExportFormat = 'png' | 'jpeg' | 'svg'

const flowOf = () => document.querySelector<HTMLElement>('section.diagram .react-flow')

// One export at a time. A second one does not start while the first is going on.
let exporting = false

// There is something to export when a diagram is open and has something on it, and no export is going on.
export const canExportDiagram = () => !exporting && !!flowOf()?.querySelector('.react-flow__node')

const tell = (title: string, detail: string) => askHere({ title, detail, buttons: ['OK'], primary: 0, cancel: 0 })

const TOO_LARGE = 'Split it into smaller diagrams and export each one.'

// Draws the SVG on a canvas at the scale, and returns the encoded picture. An image made this way has no style sheet to lean on, which is why the SVG
// carries everything it needs.
async function rasterise(svg: string, width: number, height: number, scale: number, mime: 'image/png' | 'image/jpeg'): Promise<Uint8Array> {
  const image = new Image()
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = Math.floor(width * scale)
  canvas.height = Math.floor(height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No canvas')
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, 0.92))
  if (!blob) throw new Error('The picture could not be made')
  return new Uint8Array(await blob.arrayBuffer())
}

// Saves the diagram that is open as a PNG, a JPEG or an SVG. The diagram is read first, at once, in the step of the click that asked for it,
// so that what the pointer is over does not change how it looks. Anything that is too large, or cannot be drawn, is said and not exported, and
// nothing is changed in the project, so editing and saving go on as before.
export async function exportDiagram(format: ExportFormat) {
  if (exporting) return
  exporting = true
  try {
    await run(format)
  } finally {
    exporting = false
  }
}

async function run(format: ExportFormat) {
  const flow = flowOf()
  if (!flow) return
  const id = flow.closest('section.diagram')?.getAttribute('data-diagram-id') ?? ''
  const name = getModel().diagrams[id]?.name ?? 'Diagram'

  let drawn
  try {
    drawn = diagramToSvg(flow)
  } catch (error) {
    if (error instanceof TooManyItems) await tell('This diagram is too large to export', TOO_LARGE)
    else if (error instanceof Unsupported) {
      console.warn(error.message)
      await tell('The diagram cannot be exported', `It has something that cannot be drawn: ${error.what.join(', ')}.`)
    } else {
      console.error(error)
      await tell('The diagram could not be exported', 'Try splitting it into smaller diagrams.')
    }
    return
  }
  if (!drawn) return

  const plan = format === 'svg' ? planVector(drawn.width, drawn.height, drawn.items) : planRaster(drawn.width, drawn.height, drawn.items)
  if (plan.kind === 'blocked') return void (await tell('This diagram is too large to export', TOO_LARGE))
  if (plan.kind === 'reduced') {
    const answer = await askHere({ title: 'This diagram is large', detail: `It will be saved at ${plan.percent}% of the normal resolution.`, buttons: ['Save', 'Cancel'], primary: 0, cancel: 1 })
    if (answer !== 0) return
  }

  try {
    const bytes =
      format === 'svg'
        ? new TextEncoder().encode(drawn.svg)
        : await rasterise(drawn.svg, drawn.width, drawn.height, 'scale' in plan ? plan.scale : EXPORT_LIMITS.scale, format === 'png' ? 'image/png' : 'image/jpeg')
    await window.aekumi.saveExport(exportFileName(name), format === 'jpeg' ? 'jpg' : format, bytes)
  } catch (error) {
    console.error(error)
    await tell('The diagram could not be exported', 'Try splitting it into smaller diagrams.')
  }
}
