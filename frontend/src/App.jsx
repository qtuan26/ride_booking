import { useState, useEffect } from 'react';
import CustomerPage from './pages/CustomerPage';
import DriverPage from './pages/DriverPage';
import LoginPage from './pages/LoginPage';
import LandingPage from './pages/LandingPage';

export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState('landing'); // 'landing' | 'login'

  useEffect(() => {
    const saved = sessionStorage.getItem('user');
    if (saved) setUser(JSON.parse(saved));
  }, []);

  const handleLogin = (userData) => {
    sessionStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
  };

  const handleLogout = () => {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('refreshToken');
    sessionStorage.removeItem('user');
    setUser(null);
    setPage('landing');
  };

  // Đã đăng nhập → vào app
  if (user) {
    if (user.role === 'DRIVER') return <DriverPage user={user} onLogout={handleLogout} />;
    return <CustomerPage user={user} onLogout={handleLogout} />;
  }

  // Chưa đăng nhập → Landing hoặc Login
  if (page === 'login') return <LoginPage onLogin={handleLogin} onBack={() => setPage('landing')} />;
  return <LandingPage onGoToLogin={() => setPage('login')} />;
}