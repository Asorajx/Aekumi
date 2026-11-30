import { useToast } from '../core/toast'


/* =========================
   Toast
   ========================= */

export default function Toast() {
  const text = useToast()
  return <div className="toast-area" role="status">{text && <div className="toast">{text}</div>}</div>
}
