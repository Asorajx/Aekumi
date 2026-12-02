/* =========================
   Sidebar search
   ========================= */

// A search is words. A row is found when every word is somewhere in its type and its name, in any order, whatever the capitals.
export const wordsOf = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean)

export const matchesSearch = (words: string[], ...parts: string[]) => {
  const text = parts.join(' ').toLowerCase()
  return words.every((word) => text.includes(word))
}
