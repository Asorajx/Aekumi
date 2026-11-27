/* =========================
   Theme
   ========================= */

export type Theme = 'light' | 'dark'

// The theme that was saved. The app is light unless dark was picked, even if the saved value is missing or odd.
export const themeOf = (saved: string | null): Theme => (saved === 'dark' ? 'dark' : 'light')
