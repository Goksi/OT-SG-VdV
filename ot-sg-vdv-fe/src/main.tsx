import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

// Placeholder until FE-3 adds the router and providers.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="min-h-dvh" />
  </StrictMode>,
)
