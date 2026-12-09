import { retryWrite, useSaveStatus } from '../core/saveStatus'


/* =========================
   Save banner
   ========================= */

// Shown while changes could not be written to the project file. They are kept on screen and tried again by themselves.
export default function SaveBanner() {
  const { held, reason } = useSaveStatus()
  if (!held) return null

  return (
    <div className="save-banner" role="alert">
      <strong>Changes are not saved.</strong>
      <span>{reason}</span>
      <button className="button" onClick={retryWrite}>Retry</button>
      <button className="button" onClick={() => window.aekumi.action('saveAs')}>Save as</button>
    </div>
  )
}
