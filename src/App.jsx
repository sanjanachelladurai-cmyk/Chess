import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Crown } from 'lucide-react';
import Loader from './components/Loader.jsx';
import LandingPage from './pages/LandingPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import GuestDashboard from './pages/GuestDashboard.jsx';
import { SessionProvider, useSession } from './context/SessionContext.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function LandingRoute() {
  const navigate = useNavigate();
  return (
    <LandingPage
      onLogin={() => navigate('/login?tab=login')}
      onGetStarted={() => navigate('/login?tab=register')}
    />
  );
}

function ProtectedRoute({ children }) {
  const { session, loading, meta } = useSession();

  if (loading) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-ink" aria-busy="true">
        <Crown className="h-6 w-6 animate-pulse text-gold" />
      </div>
    );
  }

  if (!session) {
    return (
      <Navigate
        to={meta.expiredGuest ? '/login?expired=1' : '/login?tab=guest&reason=required'}
        replace
      />
    );
  }
  return children;
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hold = reduced ? 250 : 1500;
    const leaveAt = hold - 500;
    const t1 = setTimeout(() => setLeaving(true), Math.max(leaveAt, 0));
    const t2 = setTimeout(() => setLoading(false), hold);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  return (
    <BrowserRouter>
      <SessionProvider>
        <ScrollToTop />
        {loading && <Loader leaving={leaving} />}
        <Routes>
          <Route path="/" element={<LandingRoute />} />
          <Route path="/login" element={<AuthPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <GuestDashboard />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SessionProvider>
    </BrowserRouter>
  );
}
