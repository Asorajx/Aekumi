/* =========================
   Lock
   ========================= */

// A project that is open has a lock file beside it, with the name of the computer and the number of the process that has it open.
export const lockText = (host: string, pid: number) => `${host} (pid ${pid})`

export function parseLock(text: string): { host: string; pid: number } | null {
  const found = text.match(/^(.+) \(pid (\d+)\)$/)
  return found ? { host: found[1], pid: Number(found[2]) } : null
}

// A lock is left behind when the app stops without closing the project. It is only called stale when it is certain: it is from this
// computer, it is not ours, and the process that made it is not running. A lock from another computer, one that is not understood, and
// one whose process is running all stay, because the project may well be open there.
export function isStaleLock(text: string, thisHost: string, thisPid: number, isRunning: (pid: number) => boolean): boolean {
  const lock = parseLock(text)
  if (!lock || lock.host.toLowerCase() !== thisHost.toLowerCase() || lock.pid === thisPid) return false
  return !isRunning(lock.pid)
}
