// A question the main process asks, shown by the app. The answer is the position of the chosen button. A button that destroys something, such as Delete,
// is named by danger, and is shown in red.
export type DialogRequest = { id: number; title: string; detail?: string; buttons: string[]; primary: number; cancel: number; danger?: number }
