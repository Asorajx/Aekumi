/* =========================
   Updates
   ========================= */

// Where the check for a new version stands. Only the installed app can update itself, so the others are 'unsupported'.
export type UpdateState =
  | { status: 'unsupported' | 'idle' | 'checking' | 'none' | 'error' }
  | { status: 'downloading'; version: string; percent: number }
  | { status: 'ready'; version: string }

// The words Settings shows for each state. Nothing is shown before the first check.
export function updateText(state: UpdateState) {
  switch (state.status) {
    case 'checking':
      return 'Checking for updates'
    case 'none':
      return 'Aekumi is up to date'
    case 'error':
      return 'Could not check for updates'
    case 'downloading':
      return `Downloading version ${state.version} (${Math.round(state.percent)}%)`
    case 'ready':
      return `Version ${state.version} is ready to install`
    default:
      return ''
  }
}
