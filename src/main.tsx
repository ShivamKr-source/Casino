import { createRoot } from 'react-dom/client'
import { App, loadSession } from './App'
import './app.css'

createRoot(document.getElementById('root')!).render(<App session={loadSession()} />)
