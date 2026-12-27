import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import AuthGate from '../features/auth/AuthGate'
import NotesPage from '../features/notes/NotesPage'
import TripsPage from '../features/trips/TripsPage'
import InsightsPage from '../features/stats/InsightsPage'
import NotConnectedBanner from '../components/NotConnectedBanner'
import OfflineBanner from '../components/OfflineBanner'
import BottomNav from './BottomNav'

// Loaded on its own, so Notes opens without waiting for the map library.
const GlobePage = lazy(() => import('../features/globe/GlobePage'))

export default function App() {
  return (
    <HashRouter>
      <AuthGate>
        <div className="shell">
          <NotConnectedBanner />
          <OfflineBanner />
          <main>
            <Routes>
              <Route path="/" element={<Navigate to="/globe" replace />} />
              <Route path="/globe" element={<Suspense fallback={null}><GlobePage /></Suspense>} />
              <Route path="/notes" element={<NotesPage />} />
              <Route path="/trips/:id?" element={<TripsPage />} />
              <Route path="/insights" element={<InsightsPage />} />
              <Route path="*" element={<Navigate to="/globe" replace />} />
            </Routes>
          </main>
          <BottomNav />
        </div>
      </AuthGate>
    </HashRouter>
  )
}
