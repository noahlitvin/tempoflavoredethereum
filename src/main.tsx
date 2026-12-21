import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import DesignPreview from './DesignPreview'
import Tooltip from './Tooltip'
import './style.css'

document.documentElement.style.removeProperty('background-color')
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
    <DesignPreview />
    <Tooltip />
  </BrowserRouter>,
)
