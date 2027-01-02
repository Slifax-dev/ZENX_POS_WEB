import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster } from 'sonner'
import { Provider } from 'react-redux'
import { restoreSession, store } from './redux/store.js'
import './index.css'
import App from './App.jsx'

// Runs before the first render, so a reload opens straight on the same page.
restoreSession()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
    <Toaster />
  </StrictMode>,
)
