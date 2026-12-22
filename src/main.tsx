import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

createRoot(document.getElementById('root')!).render(
  <StrictMode><main><h1>CompileLens</h1><p>Tiny C Compiler Lab</p></main></StrictMode>,
)
