import type { ActionId } from '../shared/actions'
import type { DialogRequest } from '../shared/dialog'
import type { Op, Snapshot } from '../shared/schema'
import type { UpdateState } from '../shared/updates'

declare global {
  // The version in package.json, put in by the build.
  const __APP_VERSION__: string

  interface Window {
    aekumi: {
      create: () => Promise<void>
      open: () => Promise<void>
      save: () => Promise<boolean>
      openFile: (file: string) => Promise<void>
      pathOf: (file: File) => string
      recent: () => Promise<{ file: string; name: string; folder: string; changedAt: number }[]>
      revealRecent: (file: string) => Promise<void>
      forgetRecent: (file: string) => Promise<void>
      recovered: () => Promise<{ file: string; savedAt: number }[]>
      restore: (file: string) => Promise<void>
      discard: (file: string) => Promise<boolean>
      action: (id: ActionId) => Promise<void>
      onDialog: (callback: (request: DialogRequest) => void) => () => void
      answerDialog: (id: number, index: number) => Promise<void>
      updateState: () => Promise<UpdateState>
      checkForUpdates: () => Promise<void>
      installUpdate: () => Promise<void>
      onUpdateState: (callback: (state: UpdateState) => void) => () => void
      titlebar: (color: string, symbolColor: string) => Promise<void>
      link: (url: string) => Promise<void>
      onSaved: (callback: (file: string) => void) => () => void
      initial: () => Promise<Snapshot | null>
      write: (ops: Op[]) => Promise<void>
      held: (held: boolean) => Promise<void>
      saveExport: (name: string, extension: 'png' | 'jpg' | 'svg', data: Uint8Array) => Promise<boolean>
      onEdit: (callback: (action: 'undo' | 'redo') => void) => () => void
      onLoaded: (callback: (snapshot: Snapshot | null) => void) => () => void
    }
  }
}
