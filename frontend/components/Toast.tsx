import { hideToast, useToast } from '../core/toast'
import { CloseIcon } from './icons'


/* =========================
   Toast
   ========================= */

export default function Toast() {
  const shown = useToast()
  const action = shown?.action
  return (
    <div className={action ? 'toast-area toast-area-left' : 'toast-area'} role="status">
      {shown && (
        <div className={action ? 'toast toast-action' : 'toast'}>
          {shown.text}
          {action && (
            <>
              <button className="button button-primary" onClick={() => { hideToast(); action.run() }}>{action.label}</button>
              <button className="icon-button" aria-label="Close" onClick={hideToast}><CloseIcon /></button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
