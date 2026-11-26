import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AppProvider } from './context/AppContext'
import './styles.css'

// Mỗi lần đổi trang: cuộn lên đầu
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AppProvider>
        <ScrollTop />
        <App />
      </AppProvider>
    </BrowserRouter>
  </React.StrictMode>
)
