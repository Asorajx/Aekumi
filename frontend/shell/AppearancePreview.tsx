import { variablesFor } from '../../shared/appearance'
import type { AccentId, EnvironmentId, Resolved } from '../../shared/appearance'


/* =========================
   Appearance preview
   ========================= */

type Props = { environment: EnvironmentId; accent: AccentId; mode: Resolved }

// A simple picture of the app in the colours that are being looked at. It is not a working editor and has nothing to do with the project that is
// open. It takes the same colour variables as the app, set on its own box, so the rest of the page keeps the colours it has.
export default function AppearancePreview({ environment, accent, mode }: Props) {
  return (
    <div className="preview" style={variablesFor(environment, accent, mode)} aria-hidden="true" inert>
      <div className="preview-title">
        <img src={`${import.meta.env.BASE_URL}icons/aekumi-symbol.svg`} width={16} height={16} alt="" />
        <span>Sample</span>
      </div>
      <div className="preview-body">
        <div className="preview-side">
          <div className="preview-tabs"><span className="on">Model</span><span>Board</span></div>
          <div className="preview-row on">Orders</div>
          <div className="preview-row">Customer</div>
          <div className="preview-row">Order</div>
          <div className="preview-row">OrderLine</div>
        </div>
        <div className="preview-main">
          <div className="preview-toolbar">
            <span className="preview-button">Add</span>
            <span className="preview-button">Align</span>
            <span className="preview-button primary">Arrange</span>
          </div>
          <div className="preview-canvas">
            <div className="preview-diagram">
              <div className="preview-class"><b>Customer</b><span>id: string</span><span>email: string</span></div>
              <div className="preview-link" />
              <div className="preview-class picked"><b>Order</b><span>id: string</span><span>total: number</span></div>
            </div>
            <div className="preview-note">A customer can place many orders.</div>
          </div>
        </div>
        <div className="preview-panel">
          <div className="preview-tabs"><span className="on">Properties</span><span>Template</span></div>
          <div className="preview-caption">Name</div>
          <div className="preview-field">Order</div>
          <div className="preview-check"><i />Visible</div>
          <div className="preview-actions">
            <span className="preview-button primary">Review</span>
            <span className="preview-button second">Discard</span>
          </div>
        </div>
      </div>
    </div>
  )
}
