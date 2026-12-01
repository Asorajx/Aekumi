import { askHere } from './dialogs'
import { deleteDiagram, deleteElement, getModel } from './model'
import { deleteDiagramQuestion, deleteElementQuestion } from './usage'


/* =========================
   Ask before deleting
   ========================= */

// Deleting an element from the model, or a whole diagram, is asked about first. The question says what is deleted and what stays, and the
// Cancel button is the one that is ready, so Enter alone deletes nothing. Undo brings back what was deleted, as before.
const confirmed = async (question: { title: string; detail: string }) =>
  (await askHere({ ...question, buttons: ['Delete', 'Cancel'], primary: 1, cancel: 1, danger: 0 })) === 0

export async function askAndDeleteElement(elementId: string) {
  const question = deleteElementQuestion(getModel(), elementId)
  if (question && (await confirmed(question))) deleteElement(elementId)
}

export async function askAndDeleteDiagram(diagramId: string) {
  const question = deleteDiagramQuestion(getModel(), diagramId)
  if (question && (await confirmed(question))) deleteDiagram(diagramId)
}
