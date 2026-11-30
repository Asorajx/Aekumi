import type { ActionId } from '../shared/actions'
import type { DialogRequest } from '../shared/dialog'
import type { Op, Snapshot } from '../shared/schema'

declare global {
  interface Window {
    aekumi: {
      create: () => Promise<void>
      open: () => Promise<void>
      save: () => Promise<boolean>
      openFile: (file: string) => Promise<void>
      recent: () => Promise<{ file: string; name: string; folder: string }[]>
      recovered: () => Promise<{ file: string; savedAt: number }[]>
      restore: (file: string) => Promise<void>
      discard: (file: string) => Promise<boolean>
      action: (id: ActionId) => Promise<void>
      onDialog: (callback: (request: DialogRequest) => void) => () => void
      answerDialog: (id: number, index: number) => Promise<void>
      titlebar: (color: string, symbolColor: string) => Promise<void>
      onSaved: (callback: (file: string) => void) => () => void
      initial: () => Promise<Snapshot | null>
      write: (ops: Op[]) => Promise<void>
      saveExport: (name: string, extension: 'png' | 'jpg' | 'svg', data: Uint8Array) => Promise<boolean>
      onEdit: (callback: (action: 'undo' | 'redo') => void) => () => void
      onLoaded: (callback: (snapshot: Snapshot | null) => void) => () => void
    }
  }
}
