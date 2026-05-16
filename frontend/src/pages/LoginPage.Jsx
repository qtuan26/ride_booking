import { useState } from 'react';
import { authApi } from '../services/api';

export default function LoginPage({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [form, setForm] = useState({ email: '', password: '', fullName: '', phoneNumber: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
  e.preventDefault();
  setLoading(true);
  setError('');
  try {
    if (isRegister) {
      await authApi.register(form);
      setIsRegister(false);
      setError('Đăng ký thành công! Hãy đăng nhập.');
    } else {
      const res = await authApi.login({ email: form.email, password: form.password });

      // Log ra để xem cấu trúc thật
      console.log('Login response:', res.data);

      // Thử cả result lẫn data
    //   const payload = res.data.result ?? res.data.data ?? res.data;
    //   const { token, refreshToken, user } = payload;
      const token = res.data.data.token;
    const refreshToken = res.data.data.refreshToken;
    const user = res.data.data.user;

      if (!token) throw new Error('Không tìm thấy token trong response');

      sessionStorage.setItem('token', token);
      sessionStorage.setItem('refreshToken', refreshToken);
      onLogin(user);
    }
  } catch (err) {
    console.error('Login error:', err);
    setError(err.response?.data?.message ?? err.message ?? 'Có lỗi xảy ra');
  } finally {
    setLoading(false);
  }
};

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="text-4xl mb-2">🛵</div>
          <h1 className="text-2xl font-bold text-gray-800">RideBooking</h1>
          <p className="text-gray-500 text-sm mt-1">
            {isRegister ? 'Tạo tài khoản mới' : 'Đăng nhập để tiếp tục'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <>
              <input
                type="text"
                placeholder="Họ và tên"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400"
                required
              />
              <input
                type="tel"
                placeholder="Số điện thoại"
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </>
          )}
          <input
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400"
            required
          />
          <input
            type="password"
            placeholder="Mật khẩu"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400"
            required
          />

          {error && (
            <div className={`text-sm px-3 py-2 rounded-lg ${error.includes('thành công') ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-500'}`}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl transition disabled:opacity-50"
          >
            {loading ? 'Đang xử lý...' : isRegister ? 'Đăng ký' : 'Đăng nhập'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-6">
          {isRegister ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
          <button
            onClick={() => { setIsRegister(!isRegister); setError(''); }}
            className="text-orange-500 font-semibold hover:underline"
          >
            {isRegister ? 'Đăng nhập' : 'Đăng ký'}
          </button>
        </p>
      </div>
    </div>
  );
}