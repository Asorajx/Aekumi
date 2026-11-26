// A question the main process asks, shown by the app. The answer is the position of the chosen button.
export type DialogRequest = { id: number; title: string; detail?: string; buttons: string[]; primary: number; cancel: number }
