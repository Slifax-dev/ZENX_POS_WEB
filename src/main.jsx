import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster } from 'sonner'
import { Provider } from 'react-redux'
import { store, restoreSession } from './redux/store.js'
import './index.css'
import App from './App.jsx'

void restoreSession()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
    <Toaster />
  </StrictMode>,
)


