/* =========================
   Recovering unsaved projects
   ========================= */

// An untitled project is a file in the app's data folder, and it is deleted when the project is closed. One that is
// still there after the app has started was left behind by a crash or a power cut.
const UNTITLED = /^untitled-(\d+)\.aekumi$/

// The untitled projects left behind, newest first. The one that is open now is not left behind.
export function leftovers(names: string[], open: string | null): string[] {
  return names
    .filter((name) => UNTITLED.test(name) && name !== open)
    .sort((a, b) => Number(b.match(UNTITLED)![1]) - Number(a.match(UNTITLED)![1]))
}

// Whether there is anything in the project worth getting back. A project nothing was added to is not.
export const hasWork = (project: { elements: unknown[]; tasks: unknown[] }) => project.elements.length > 0 || project.tasks.length > 0
