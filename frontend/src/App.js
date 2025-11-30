import React, { useEffect, useState } from 'react';
import '@/App.css';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import LandingPage from './pages/LandingPage';
import RoleSelection from './pages/RoleSelection';
import DonorDashboard from './pages/DonorDashboard';
import ReceiverDashboard from './pages/ReceiverDashboard';
import DriverDashboard from './pages/DriverDashboard';
import { Toaster } from './components/ui/sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export const AuthContext = React.createContext();

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processingSession, setProcessingSession] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const processSession = React.useCallback(async (sessionId) => {
    console.log('[Auth] Processing session ID:', sessionId);
    try {
      const response = await axios.post(`${API}/auth/session`, {}, {
        headers: { 'X-Session-ID': sessionId },
        withCredentials: true
      });
      console.log('[Auth] Session processed successfully:', response.data);
      setUser(response.data.user);
      setLoading(false);
      setProcessingSession(false);
      
      // Clear the hash from URL
      if (window.history.replaceState) {
        window.history.replaceState(null, null, window.location.pathname);
      } else {
        window.location.hash = '';
      }
      
      if (!response.data.user.role) {
        console.log('[Auth] No role, redirecting to role selection');
        navigate('/select-role');
      } else {
        console.log('[Auth] Role found:', response.data.user.role);
        navigate(`/${response.data.user.role}`);
      }
    } catch (error) {
      console.error('[Auth] Session processing failed:', error.response?.data || error.message);
      setLoading(false);
      setProcessingSession(false);
      navigate('/');
    }
  }, [navigate, setUser, setLoading, setProcessingSession]);

  const checkAuth = React.useCallback(async () => {
    try {
      const response = await axios.get(`${API}/auth/me`, { withCredentials: true });
      setUser(response.data);
      setLoading(false);
    } catch (error) {
      setLoading(false);
    }
  }, [setUser, setLoading]);

  useEffect(() => {
    const initAuth = async () => {
      const hash = window.location.hash;
      const sessionIdMatch = hash.match(/session_id=([^&]+)/);

      if (sessionIdMatch) {
        const sessionId = sessionIdMatch[1];
        console.log('[Auth] Found session_id in URL, processing...');
        setProcessingSession(true);
        await processSession(sessionId);
      } else {
        console.log('[Auth] No session_id, checking existing auth...');
        await checkAuth();
      }
    };
    
    initAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const logout = async () => {
    try {
      await axios.post(`${API}/auth/logout`, {}, { withCredentials: true });
      setUser(null);
      navigate('/');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  if (processingSession || (loading && window.location.hash.includes('session_id='))) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-orange-50">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mb-4"></div>
          <div className="text-xl font-medium text-gray-700">Processing your login...</div>
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, setUser, loading, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = React.useContext(AuthContext);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-orange-50">
        <div className="text-xl font-medium">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" />;
  }

  if (!user.role) {
    return <Navigate to="/select-role" />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={`/${user.role}`} />;
  }

  return children;
}

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <AuthProvider>
          <Toaster position="top-center" richColors />
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route
              path="/select-role"
              element={
                <ProtectedRoute>
                  <RoleSelection />
                </ProtectedRoute>
              }
            />
            <Route
              path="/donor"
              element={
                <ProtectedRoute allowedRoles={['donor']}>
                  <DonorDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/receiver"
              element={
                <ProtectedRoute allowedRoles={['receiver']}>
                  <ReceiverDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/driver"
              element={
                <ProtectedRoute allowedRoles={['driver']}>
                  <DriverDashboard />
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;
