import { useState } from 'react';
import { useGoogleLogin } from '@react-oauth/google'; // GOOGLE ADDED
import { authApi } from '../services/api';

export default function LoginPage({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [form, setForm] = useState({ email: '', password: '', fullName: '', phoneNumber: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  // ── GOOGLE ADDED ──
  const handleGoogleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      setLoading(true);
      setError('');
      try {
        const res = await authApi.googleLogin(tokenResponse.access_token);
        const { token, refreshToken, user } = res.data.data;
        if (!token) throw new Error('Không tìm thấy token');
        sessionStorage.setItem('token', token);
        sessionStorage.setItem('refreshToken', refreshToken);
        onLogin(user);
      } catch (err) {
        setError(err.response?.data?.message || 'Đăng nhập Google thất bại');
      } finally {
        setLoading(false);
      }
    },
    onError: () => setError('Đăng nhập Google bị huỷ hoặc thất bại'),
  });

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
        const token = res.data.data.token;
        const refreshToken = res.data.data.refreshToken;
        const user = res.data.data.user;
        if (!token) throw new Error('Không tìm thấy token trong response');
        sessionStorage.setItem('token', token);
        sessionStorage.setItem('refreshToken', refreshToken);
        onLogin(user);
      }
    } catch (err) {
      setError(err.response?.data?.message ?? err.message ?? 'Có lỗi xảy ra');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ fontFamily: "'Outfit', sans-serif" }} className="min-h-screen bg-[#0a0a0f] flex overflow-hidden relative">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&display=swap');

        .glow-ring {
          box-shadow: 0 0 0 1px rgba(255,160,50,0.15), 0 0 30px rgba(255,120,0,0.08);
        }
        .input-field {
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.08);
          color: #f0f0f0;
          transition: all 0.25s ease;
        }
        .input-field::placeholder { color: rgba(255,255,255,0.25); }
        .input-field:focus {
          outline: none;
          border-color: rgba(255,140,0,0.5);
          background: rgba(255,140,0,0.04);
          box-shadow: 0 0 0 3px rgba(255,140,0,0.08);
        }
        .btn-primary {
          background: linear-gradient(135deg, #ff8c00, #ff4500);
          transition: all 0.3s ease;
          box-shadow: 0 4px 24px rgba(255,100,0,0.3);
        }
        .btn-primary:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 8px 32px rgba(255,100,0,0.45);
        }
        .btn-primary:active:not(:disabled) { transform: translateY(0); }

        .map-bg {
          background-image:
            linear-gradient(rgba(255,140,0,0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,140,0,0.03) 1px, transparent 1px);
          background-size: 40px 40px;
        }
        .route-dot {
          animation: pulse-dot 2s ease-in-out infinite;
        }
        @keyframes pulse-dot {
          0%, 100% { opacity: 0.6; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.3); }
        }
        .slide-in {
          animation: slideIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        @keyframes slideIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .fade-panel {
          animation: fadePanel 0.5s ease forwards;
        }
        @keyframes fadePanel {
          from { opacity: 0; transform: translateX(20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .float-card {
          animation: floatCard 6s ease-in-out infinite;
        }
        @keyframes floatCard {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        .float-card-delay {
          animation: floatCard 6s ease-in-out 1.5s infinite;
        }
        .orb {
          filter: blur(80px);
          animation: orbMove 12s ease-in-out infinite alternate;
        }
        @keyframes orbMove {
          from { transform: translate(0, 0); }
          to { transform: translate(30px, -20px); }
        }
        .btn-google {
          background: rgba(255,255,255,0.05);
          border: 1px solid rgba(255,255,255,0.1);
          transition: all 0.25s ease;
        }
        .btn-google:hover:not(:disabled) {
          background: rgba(255,255,255,0.09);
          border-color: rgba(255,255,255,0.18);
          transform: translateY(-1px);
        }
      `}</style>

      {/* Left Panel – Visual */}
      <div className="hidden lg:flex flex-1 relative flex-col justify-center items-center map-bg overflow-hidden">

        {/* Background orbs */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-orange-600 opacity-10 rounded-full orb" />
        <div className="absolute bottom-1/3 right-1/4 w-64 h-64 bg-red-500 opacity-8 rounded-full orb" style={{ animationDelay: '3s' }} />

        {/* Map grid dots */}
        <div className="absolute inset-0 flex items-center justify-center opacity-30">
          <svg width="600" height="500" viewBox="0 0 600 500">
            <g stroke="rgba(255,140,0,0.2)" strokeWidth="1.5" fill="none">
              <path d="M50,250 L180,200 L300,250 L420,180 L550,220" />
              <path d="M100,100 L200,180 L300,250 L350,350 L280,430" />
              <path d="M500,80 L420,180 L350,200 L280,300 L200,380" />
              <path d="M50,380 L150,360 L280,300 L380,320 L480,380" />
              <path d="M200,50 L220,120 L300,250 L310,350" />
              <path d="M400,440 L380,350 L420,180 L460,100" />
            </g>
            <path d="M100,100 L200,180 L300,250 L420,180"
              stroke="rgba(255,140,0,0.7)" strokeWidth="2.5" fill="none"
              strokeDasharray="8 4"
            />
            {[[100,100],[200,180],[300,250],[420,180]].map(([x,y], i) => (
              <circle key={i} cx={x} cy={y} r="6" fill="#ff8c00" opacity="0.8"
                className="route-dot" style={{ animationDelay: `${i*0.4}s` }} />
            ))}
            <circle cx="100" cy="100" r="12" fill="none" stroke="#ff8c00" strokeWidth="1.5" opacity="0.5" />
            <circle cx="420" cy="180" r="12" fill="none" stroke="#22c55e" strokeWidth="1.5" opacity="0.5" />
          </svg>
        </div>

        {/* Floating UI cards */}
        <div className="absolute top-24 left-16 float-card">
          <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-4 w-56">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-8 h-8 rounded-full bg-orange-500/20 flex items-center justify-center text-sm">🛵</div>
              <div>
                <p className="text-white text-xs font-semibold">Tài xế đang đến</p>
                <p className="text-white/40 text-xs">Minh Tuấn • ⭐ 4.9</p>
              </div>
            </div>
            <div className="h-1 bg-white/5 rounded-full">
              <div className="h-1 bg-orange-500 rounded-full w-2/3" />
            </div>
            <p className="text-orange-400 text-xs mt-2 font-medium">~ 3 phút nữa</p>
          </div>
        </div>

        <div className="absolute bottom-32 right-12 float-card-delay">
          <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-4 w-48">
            <p className="text-white/40 text-xs mb-1">Chuyến đi hôm nay</p>
            <p className="text-white text-lg font-bold">45.000 ₫</p>
            <div className="flex items-center gap-1 mt-1">
              <div className="w-1.5 h-1.5 rounded-full bg-orange-500" />
              <p className="text-white/40 text-xs">Quận 1 → Gò Vấp</p>
            </div>
          </div>
        </div>

        {/* Center branding */}
        <div className="relative z-10 text-center">
          <div className="text-6xl mb-6">🛵</div>
          <h1 className="text-5xl font-extrabold text-white mb-3 tracking-tight">
            Ride<span className="text-orange-500">Go</span>
          </h1>
          <p className="text-white/40 text-lg max-w-xs mx-auto leading-relaxed">
            Đặt xe nhanh chóng, an toàn và tiện lợi tại Việt Nam
          </p>

          <div className="flex items-center justify-center gap-8 mt-10">
            {[['2M+', 'Chuyến đi'], ['50K+', 'Tài xế'], ['4.9★', 'Đánh giá']].map(([num, label]) => (
              <div key={label} className="text-center">
                <p className="text-orange-400 text-xl font-bold">{num}</p>
                <p className="text-white/30 text-xs mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel – Form */}
      <div className="w-full lg:w-[480px] flex flex-col justify-center px-8 md:px-14 py-12 relative">

        {/* Mobile logo */}
        <div className="lg:hidden text-center mb-10">
          <span className="text-3xl">🛵</span>
          <h1 className="text-2xl font-bold text-white mt-2">Ride<span className="text-orange-500">Go</span></h1>
        </div>

        <div key={isRegister ? 'register' : 'login'} className="fade-panel">
          {/* Header */}
          <div className="mb-8">
            <p className="text-orange-500 text-xs font-semibold uppercase tracking-widest mb-2">
              {isRegister ? 'Tạo tài khoản' : 'Chào mừng trở lại'}
            </p>
            <h2 className="text-3xl font-bold text-white">
              {isRegister ? 'Đăng ký ngay' : 'Đăng nhập'}
            </h2>
            <p className="text-white/30 text-sm mt-2">
              {isRegister
                ? 'Tham gia cùng hàng triệu người dùng RideGo'
                : 'Nhập thông tin để tiếp tục hành trình'}
            </p>
          </div>

          {/* ── GOOGLE ADDED: Google button ở đầu form ── */}
          {!isRegister && (
            <button
              type="button"
              onClick={() => handleGoogleLogin()}
              disabled={loading}
              className="btn-google w-full py-3.5 rounded-xl text-white/80 text-sm font-medium flex items-center justify-center gap-3 mb-5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <svg className="animate-spin w-4 h-4 text-white/50" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.3" />
                  <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24">
                  <path fill="#EA4335" d="M5.26 9.77A7.26 7.26 0 0 1 12 4.75c1.77 0 3.35.64 4.59 1.69l3.42-3.42A12 12 0 0 0 12 0C7.45 0 3.53 2.7 1.38 6.63l3.88 3.14Z"/>
                  <path fill="#34A853" d="M16.04 18.01A7.26 7.26 0 0 1 12 19.25c-2.95 0-5.49-1.76-6.74-4.32l-3.88 3.14C3.53 21.3 7.45 24 12 24c3.17 0 6.1-1.16 8.33-3.07l-4.29-2.92Z"/>
                  <path fill="#4A90D9" d="M20.33 20.93A11.95 11.95 0 0 0 24 12c0-.83-.09-1.63-.25-2.4H12v4.8h6.88a5.86 5.86 0 0 1-2.55 3.69l4.0 2.84Z"/>
                  <path fill="#FBBC05" d="M5.26 14.23A7.2 7.2 0 0 1 4.75 12c0-.78.13-1.53.37-2.23L1.38 6.63A11.96 11.96 0 0 0 0 12c0 1.92.45 3.73 1.26 5.37l4-3.14Z"/>
                </svg>
              )}
              Tiếp tục với Google
            </button>
          )}

          {/* Divider */}
          {!isRegister && (
            <div className="flex items-center gap-4 mb-5">
              <div className="flex-1 h-px bg-white/5" />
              <span className="text-white/20 text-xs">hoặc đăng nhập bằng email</span>
              <div className="flex-1 h-px bg-white/5" />
            </div>
          )}

          {/* Form */}
          <div className="space-y-4">
            {isRegister && (
              <>
                <div className="slide-in" style={{ animationDelay: '0s' }}>
                  <label className="text-white/40 text-xs font-medium uppercase tracking-wider block mb-1.5">Họ và tên</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20 text-sm">👤</span>
                    <input
                      type="text"
                      placeholder="Nguyễn Văn A"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      className="input-field w-full pl-11 pr-4 py-3.5 rounded-xl text-sm"
                      required
                    />
                  </div>
                </div>
                <div className="slide-in" style={{ animationDelay: '0.05s' }}>
                  <label className="text-white/40 text-xs font-medium uppercase tracking-wider block mb-1.5">Số điện thoại</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20 text-sm">📱</span>
                    <input
                      type="tel"
                      placeholder="0901 234 567"
                      value={form.phoneNumber}
                      onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                      className="input-field w-full pl-11 pr-4 py-3.5 rounded-xl text-sm"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="slide-in" style={{ animationDelay: '0.1s' }}>
              <label className="text-white/40 text-xs font-medium uppercase tracking-wider block mb-1.5">Email</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20 text-sm">✉️</span>
                <input
                  type="email"
                  placeholder="ban@email.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-field w-full pl-11 pr-4 py-3.5 rounded-xl text-sm"
                  required
                />
              </div>
            </div>

            <div className="slide-in" style={{ animationDelay: '0.15s' }}>
              <label className="text-white/40 text-xs font-medium uppercase tracking-wider block mb-1.5">Mật khẩu</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20 text-sm">🔒</span>
                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="input-field w-full pl-11 pr-12 py-3.5 rounded-xl text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-white/20 hover:text-white/50 transition text-sm"
                >
                  {showPass ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            {!isRegister && (
              <div className="flex justify-end">
                <button type="button" className="text-orange-400 text-xs hover:text-orange-300 transition">
                  Quên mật khẩu?
                </button>
              </div>
            )}

            {error && (
              <div className={`text-sm px-4 py-3 rounded-xl border ${
                error.includes('thành công')
                  ? 'bg-green-500/10 border-green-500/20 text-green-400'
                  : 'bg-red-500/10 border-red-500/20 text-red-400'
              }`}>
                {error.includes('thành công') ? '✅ ' : '⚠️ '}{error}
              </div>
            )}

            <button
              onClick={handleSubmit}
              disabled={loading}
              className="btn-primary w-full py-4 text-white font-semibold rounded-xl text-sm tracking-wide disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="white" strokeWidth="3" strokeOpacity="0.3" />
                    <path d="M12 2a10 10 0 0 1 10 10" stroke="white" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  Đang xử lý...
                </span>
              ) : isRegister ? 'Tạo tài khoản →' : 'Đăng nhập →'}
            </button>

            {/* Google button cho trang đăng ký */}
            {isRegister && (
              <>
                <div className="flex items-center gap-4">
                  <div className="flex-1 h-px bg-white/5" />
                  <span className="text-white/20 text-xs">hoặc</span>
                  <div className="flex-1 h-px bg-white/5" />
                </div>
                <button
                  type="button"
                  onClick={() => handleGoogleLogin()}
                  disabled={loading}
                  className="btn-google w-full py-3.5 rounded-xl text-white/80 text-sm font-medium flex items-center justify-center gap-3 disabled:opacity-50"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24">
                    <path fill="#EA4335" d="M5.26 9.77A7.26 7.26 0 0 1 12 4.75c1.77 0 3.35.64 4.59 1.69l3.42-3.42A12 12 0 0 0 12 0C7.45 0 3.53 2.7 1.38 6.63l3.88 3.14Z"/>
                    <path fill="#34A853" d="M16.04 18.01A7.26 7.26 0 0 1 12 19.25c-2.95 0-5.49-1.76-6.74-4.32l-3.88 3.14C3.53 21.3 7.45 24 12 24c3.17 0 6.1-1.16 8.33-3.07l-4.29-2.92Z"/>
                    <path fill="#4A90D9" d="M20.33 20.93A11.95 11.95 0 0 0 24 12c0-.83-.09-1.63-.25-2.4H12v4.8h6.88a5.86 5.86 0 0 1-2.55 3.69l4.0 2.84Z"/>
                    <path fill="#FBBC05" d="M5.26 14.23A7.2 7.2 0 0 1 4.75 12c0-.78.13-1.53.37-2.23L1.38 6.63A11.96 11.96 0 0 0 0 12c0 1.92.45 3.73 1.26 5.37l4-3.14Z"/>
                  </svg>
                  Đăng ký với Google
                </button>
              </>
            )}
          </div>

          {/* Footer */}
          <p className="text-center text-white/25 text-sm mt-8">
            {isRegister ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
            <button
              onClick={() => { setIsRegister(!isRegister); setError(''); }}
              className="text-orange-400 font-semibold hover:text-orange-300 transition"
            >
              {isRegister ? 'Đăng nhập' : 'Đăng ký miễn phí'}
            </button>
          </p>

          {isRegister && (
            <p className="text-center text-white/15 text-xs mt-4 leading-relaxed">
              Bằng cách đăng ký, bạn đồng ý với{' '}
              <span className="text-orange-500/60 hover:text-orange-400 cursor-pointer">Điều khoản dịch vụ</span>
              {' '}và{' '}
              <span className="text-orange-500/60 hover:text-orange-400 cursor-pointer">Chính sách bảo mật</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}