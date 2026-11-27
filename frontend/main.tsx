import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './styles/tokens.css'
import './styles/base.css'
import './styles/components.css'
import App from './shell/App.tsx'

async function start() {
  // In a normal browser tab there is no Electron, so an in-memory stand-in is loaded for the preview.
  if (!window.aekumi) await import('./preview/webShim')

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

start()
