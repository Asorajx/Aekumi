import { useEffect, useRef } from 'react'
import type { DialogRequest } from '../core/dialogs'


/* =========================
   Dialog
   ========================= */

type Props = { request: DialogRequest; onAnswer: (index: number) => void }

// A question over the app. Focus stays inside, Escape picks the cancel button, and the main one is focused first.
export default function Dialog({ request, onAnswer }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('[data-primary]')?.focus()
  }, [request.id])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onAnswer(request.cancel)
    } else if (e.key === 'Tab') {
      const buttons = [...ref.current!.querySelectorAll('button')]
      const edge = e.shiftKey ? buttons[0] : buttons[buttons.length - 1]
      if (document.activeElement === edge) {
        e.preventDefault()
        buttons[e.shiftKey ? buttons.length - 1 : 0].focus()
      }
    }
  }

  return (
    <div className="dialog-overlay">
      <div
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        aria-describedby={request.detail ? 'dialog-detail' : undefined}
        ref={ref}
        onKeyDown={onKeyDown}
      >
        <h2 id="dialog-title" className="dialog-title">{request.title}</h2>
        {request.detail && <p id="dialog-detail" className="dialog-detail">{request.detail}</p>}
        <div className="dialog-actions">
          {request.buttons.map((label, i) => (
            <button
              key={label}
              className={`button${i === request.primary ? ' button-primary' : ''}${i === request.danger ? ' button-danger-solid' : ''}`}
              data-primary={i === request.primary || undefined}
              onClick={() => onAnswer(i)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
