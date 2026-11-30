import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import HomePage from './HomePage'
import {
  CitizenPage,
  OfficerDashboardPage,
  OfficerLandingPage,
  OfficerPage,
} from './PortalPages'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/citizen" element={<CitizenPage />} />
        <Route path="/official" element={<OfficerLandingPage />} />
        <Route path="/officer" element={<OfficerPage />} />
        <Route
          path="/officer/dashboard"
          element={<OfficerDashboardPage />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
