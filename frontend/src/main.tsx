import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { scheduleBootSplashFailsafe } from './shared/bootSplash'
import { installChunkReloadHandler } from './shared/chunkReload'

scheduleBootSplashFailsafe(15000)
installChunkReloadHandler()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
