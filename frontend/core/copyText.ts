/* =========================
   Copying text
   ========================= */

// Puts text on the clipboard. It uses the clipboard of the page, and when the page may not, a hidden box that is selected and copied. Says whether it worked.
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // The page may not be allowed to, so the old way is tried.
  }
  const box = document.createElement('textarea')
  box.value = text
  box.style.position = 'fixed'
  box.style.opacity = '0'
  document.body.appendChild(box)
  box.select()
  const copied = document.execCommand('copy')
  box.remove()
  return copied
}
