import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/nunito'
import '@fontsource-variable/fredoka'
import '@fontsource-variable/cairo'
import '@fontsource-variable/noto-sans-kr'
import './styles/controls.css'
import './styles/layout.css'
import './styles/visuals.css'
import './styles/motion.css'
import { resolveLanguage } from './i18n/detect'
import { languageDirection } from './i18n/locale'
import App from './App'

const initial = resolveLanguage()
document.documentElement.lang = initial
document.documentElement.dir = languageDirection(initial)

createRoot(document.getElementById('root')!).render(<StrictMode><App initialLanguage={initial} /></StrictMode>)
