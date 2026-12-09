/* =========================
   Write queue
   ========================= */

// Sends changes to the project file one batch at a time, in order. After a failure it keeps that batch and every later one, so the file never has
// a gap, and tries again by itself. The state is reported when the queue starts holding changes, when the reason changes, and when it is clear again.
export type WriteState = { held: boolean; reason: string }

type Options<T> = {
  send: (batch: T[]) => Promise<void>
  retryAfter: number
  onState: (state: WriteState) => void
}

const CLEAR: WriteState = { held: false, reason: '' }

export function createWriteQueue<T>({ send, retryAfter, onState }: Options<T>) {
  let waiting: T[][] = []
  let sending = false
  let state = CLEAR
  let timer: ReturnType<typeof setTimeout> | undefined
  let generation = 0

  const tell = (next: WriteState) => {
    if (next.held === state.held && next.reason === state.reason) return
    state = next
    onState(next)
  }

  async function pump() {
    if (sending) return
    sending = true
    const mine = generation
    while (waiting.length > 0 && mine === generation) {
      try {
        await send(waiting[0])
      } catch (error) {
        if (mine !== generation) return
        sending = false
        tell({ held: true, reason: writeFailureReason(error) })
        timer = setTimeout(retry, retryAfter)
        return
      }
      if (mine !== generation) return
      waiting.shift()
      tell(CLEAR)
    }
    if (mine === generation) sending = false
  }

  function retry() {
    clearTimeout(timer)
    if (state.held) pump()
  }

  return {
    push(batch: T[]) {
      waiting.push(batch)
      if (!state.held) pump()
    },
    retry,
    // Forgets everything held, for when the project is closed or another one is opened.
    reset() {
      generation++
      clearTimeout(timer)
      waiting = []
      sending = false
      tell(CLEAR)
    },
  }
}


/* =========================
   Reason
   ========================= */

// What went wrong, in plain words, from the error the file gave.
export function writeFailureReason(error: unknown): string {
  const text = error instanceof Error ? error.message : ''
  if (/SQLITE_FULL|ENOSPC/.test(text)) return 'The disk is full.'
  if (/SQLITE_BUSY|SQLITE_LOCKED|EBUSY/.test(text)) return 'The file is in use by another program.'
  if (/SQLITE_READONLY|EACCES|EPERM/.test(text)) return 'The file is read-only.'
  if (/SQLITE_IOERR|SQLITE_CANTOPEN|ENOENT/.test(text)) return 'The file cannot be reached.'
  return 'The file cannot be written.'
}
