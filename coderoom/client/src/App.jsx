import { useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Auth from './pages/Auth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Room from './pages/Room.jsx';

function load() {
  try {
    return JSON.parse(localStorage.getItem('coderoom-session')) || null;
  } catch {
    return null;
  }
}

export default function App() {
  const [session, setSession] = useState(load);
  const location = useLocation();

  const login = (s) => {
    localStorage.setItem('coderoom-session', JSON.stringify(s));
    setSession(s);
  };
  const logout = () => {
    localStorage.removeItem('coderoom-session');
    setSession(null);
  };

  // Send logged-out visitors to login, then bring them back to the room link they opened
  const guard = (el) => (session ? el : <Navigate to="/login" state={{ from: location.pathname }} replace />);

  return (
    <Routes>
      <Route path="/login" element={session ? <Navigate to={location.state?.from || '/'} replace /> : <Auth onLogin={login} />} />
      <Route path="/" element={guard(<Dashboard session={session} onLogout={logout} />)} />
      <Route path="/room/:id" element={guard(<Room session={session} />)} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
