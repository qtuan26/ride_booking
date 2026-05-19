import { useState, useEffect } from 'react';
import CustomerPage from './pages/CustomerPage';
import DriverPage from './pages/DriverPage_2';
import LoginPage from './pages/LoginPage';
import LandingPage from './pages/LandingPage';
import { authApi } from './services/api';

export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState('landing');
  // ← thêm: loading để tránh flash màn hình login trước khi verify xong
  const [restoring, setRestoring] = useState(true);

  useEffect(() => {
    const token = sessionStorage.getItem('token');
    if (!token) {
      setRestoring(false);
      return;
    }

    // Token còn → verify với server, lấy user mới nhất
    authApi.me()
      .then(res => {
        const userData = res.data.data ?? res.data.result ?? res.data;
        sessionStorage.setItem('user', JSON.stringify(userData));
        setUser(userData);
      })
      .catch(() => {
        // Token hết hạn hoặc lỗi → clear và về landing
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('user');
      })
      .finally(() => setRestoring(false));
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

  // Đang kiểm tra token → hiện spinner thay vì flash login
  if (restoring) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="text-4xl mb-3 animate-bounce">🛵</div>
          <p className="text-gray-400 text-sm">Đang tải...</p>
        </div>
      </div>
    );
  }

  if (user) {
    if (user.role === 'DRIVER') return <DriverPage user={user} onLogout={handleLogout} />;
    return <CustomerPage user={user} onLogout={handleLogout} />;
  }

  if (page === 'login') return <LoginPage onLogin={handleLogin} onBack={() => setPage('landing')} />;
  return <LandingPage onGoToLogin={() => setPage('login')} />;
}