import type { ComponentType } from 'react'
import type { DiagramType } from '../../shared/schema'
import { ArchitectureDiagramIcon, ClassDiagramIcon, ScreenIcon, SequenceDiagramIcon, UseCaseDiagramIcon } from '../components/icons'
import DiagramView from './DiagramView'
import SequenceView from './SequenceView'


/* =========================
   Views of the kinds of diagram
   ========================= */

// What every view of a diagram is given. A view uses what it needs.
export type ViewProps = {
  diagramId: string
  focus: { id: string; n: number } | null // Asks the diagram to select an element and bring it into view.
  onSelect: (elementId: string | null) => void
  onOpenTask: (taskId: string) => void
  onOpenDiagram: (diagramId: string) => void
  onShowElement: (elementId: string, diagramId: string) => void // Opens a diagram with an element picked and in view.
}

// The picture of each kind in the sidebar, so a diagram is not mistaken for a thing in it, and the view that draws it. A kind
// added to DIAGRAM_TYPES does not compile until it has both.
export const DIAGRAM_VIEWS: Record<DiagramType, { icon: typeof ClassDiagramIcon; View: ComponentType<ViewProps> }> = {
  class: { icon: ClassDiagramIcon, View: DiagramView },
  architecture: { icon: ArchitectureDiagramIcon, View: DiagramView },
  usecase: { icon: UseCaseDiagramIcon, View: DiagramView },
  sequence: { icon: SequenceDiagramIcon, View: SequenceView },
  wireframe: { icon: ScreenIcon, View: DiagramView },
}
