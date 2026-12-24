import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import AuthGate from '../features/auth/AuthGate'
import GlobePage from '../features/globe/GlobePage'
import NotesPage from '../features/notes/NotesPage'
import TripsPage from '../features/trips/TripsPage'
import StatsPage from '../features/stats/StatsPage'
import NotConnectedBanner from '../components/NotConnectedBanner'
import OfflineBanner from '../components/OfflineBanner'
import BottomNav from './BottomNav'

export default function App() {
  return (
    <HashRouter>
      <AuthGate>
        <div className="shell">
          <NotConnectedBanner />
          <OfflineBanner />
          <main>
            <Routes>
              <Route path="/" element={<Navigate to="/notes" replace />} />
              <Route path="/globe" element={<GlobePage />} />
              <Route path="/notes" element={<NotesPage />} />
              <Route path="/trips" element={<TripsPage />} />
              <Route path="/stats" element={<StatsPage />} />
              <Route path="*" element={<Navigate to="/notes" replace />} />
            </Routes>
          </main>
          <BottomNav />
        </div>
      </AuthGate>
    </HashRouter>
  )
}
