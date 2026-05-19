import { useState, useEffect, useRef } from 'react';

// Reusable animated counter
function Counter({ end, suffix = '', duration = 2000 }) {
  const [count, setCount] = useState(0);
  const ref = useRef(null);
  const started = useRef(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !started.current) {
        started.current = true;
        let start = 0;
        const step = Math.ceil(end / (duration / 16));
        const timer = setInterval(() => {
          start += step;
          if (start >= end) { setCount(end); clearInterval(timer); }
          else setCount(start);
        }, 16);
      }
    }, { threshold: 0.5 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [end, duration]);

  return <span ref={ref}>{count.toLocaleString('vi-VN')}{suffix}</span>;
}

export default function LandingPage({ onGoToLogin }) {
  const [activeStep, setActiveStep] = useState(0);
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const handler = () => setScrollY(window.scrollY);
    window.addEventListener('scroll', handler);
    return () => window.removeEventListener('scroll', handler);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setActiveStep(s => (s + 1) % 3), 3000);
    return () => clearInterval(timer);
  }, []);

  const steps = [
    { icon: '📍', title: 'Nhập điểm đến', desc: 'Tìm kiếm địa chỉ ngay trên bản đồ thông minh' },
    { icon: '🛵', title: 'Chọn loại xe', desc: 'Xe máy, ô tô 4–7 chỗ, xe tải theo nhu cầu' },
    { icon: '✅', title: 'Xác nhận & đi', desc: 'Tài xế đến trong vài phút, thanh toán linh hoạt' },
  ];

  const services = [
    { icon: '🛵', name: 'RideGo Bike', desc: 'Xe máy nhanh, tiết kiệm', price: 'Từ 15.000₫', color: '#ff8c00', popular: true },
    { icon: '🚗', name: 'RideGo Car', desc: 'Ô tô 4 chỗ thoải mái', price: 'Từ 45.000₫', color: '#3b82f6', popular: false },
    { icon: '🚐', name: 'RideGo 7', desc: 'Xe 7 chỗ cho nhóm bạn', price: 'Từ 65.000₫', color: '#8b5cf6', popular: false },
    { icon: '📦', name: 'RideGo Express', desc: 'Giao hàng siêu tốc', price: 'Từ 20.000₫', color: '#22c55e', popular: false },
  ];

  const testimonials = [
    { name: 'Phương Linh', role: 'Nhân viên văn phòng', text: 'Ứng dụng rất dễ dùng, tài xế thân thiện. Tôi dùng hàng ngày để đi làm!', avatar: '👩‍💼', rating: 5 },
    { name: 'Minh Khôi', role: 'Sinh viên', text: 'Giá cả hợp lý, đặt xe nhanh. RideGo là lựa chọn số 1 của mình.', avatar: '👨‍🎓', rating: 5 },
    { name: 'Thanh Hà', role: 'Chủ tiệm café', text: 'Dùng RideGo Express giao hàng, khách hàng rất hài lòng vì nhanh chóng.', avatar: '👩‍🍳', rating: 5 },
  ];

  return (
    <div style={{ fontFamily: "'Outfit', sans-serif" }} className="bg-[#060609] text-white min-h-screen overflow-x-hidden">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800;900&display=swap');

        :root {
          --orange: #ff8c00;
          --orange-soft: rgba(255,140,0,0.12);
          --glass: rgba(255,255,255,0.04);
          --border: rgba(255,255,255,0.07);
        }

        .grid-bg {
          background-image:
            linear-gradient(rgba(255,140,0,0.025) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,140,0,0.025) 1px, transparent 1px);
          background-size: 48px 48px;
        }

        .hero-glow {
          background: radial-gradient(ellipse 80% 50% at 50% 0%, rgba(255,120,0,0.15), transparent 70%);
        }

        .glass-card {
          background: var(--glass);
          border: 1px solid var(--border);
          backdrop-filter: blur(12px);
          transition: all 0.3s ease;
        }
        .glass-card:hover {
          background: rgba(255,255,255,0.07);
          border-color: rgba(255,140,0,0.2);
          transform: translateY(-4px);
          box-shadow: 0 20px 40px rgba(0,0,0,0.3);
        }

        .service-card-active {
          border-color: rgba(255,140,0,0.35) !important;
          background: rgba(255,140,0,0.06) !important;
        }

        .nav-blur {
          background: rgba(6,6,9,0.8);
          backdrop-filter: blur(20px);
          border-bottom: 1px solid rgba(255,255,255,0.06);
        }

        .btn-main {
          background: linear-gradient(135deg, #ff8c00, #ff4500);
          box-shadow: 0 4px 30px rgba(255,100,0,0.35);
          transition: all 0.3s ease;
        }
        .btn-main:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 40px rgba(255,100,0,0.5);
        }

        .btn-ghost {
          border: 1px solid rgba(255,255,255,0.12);
          transition: all 0.3s ease;
        }
        .btn-ghost:hover {
          border-color: rgba(255,140,0,0.4);
          background: rgba(255,140,0,0.06);
          color: #ff8c00;
        }

        .step-active {
          background: linear-gradient(135deg, rgba(255,140,0,0.2), rgba(255,69,0,0.1));
          border-color: rgba(255,140,0,0.4) !important;
        }

        .fade-in-up {
          animation: fadeInUp 0.7s ease forwards;
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .moving-bike {
          animation: moveBike 4s linear infinite;
        }
        @keyframes moveBike {
          0% { transform: translateX(-10px); }
          50% { transform: translateX(10px); }
          100% { transform: translateX(-10px); }
        }

        .ping-dot::after {
          content: '';
          position: absolute;
          inset: -4px;
          border-radius: 9999px;
          border: 2px solid #ff8c00;
          animation: pingRing 2s ease-out infinite;
        }
        @keyframes pingRing {
          0% { transform: scale(1); opacity: 0.6; }
          100% { transform: scale(2.2); opacity: 0; }
        }

        .gradient-text {
          background: linear-gradient(135deg, #ff8c00, #ff4500);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }

        .shimmer {
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.03), transparent);
          background-size: 200% 100%;
          animation: shimmer 3s ease infinite;
        }
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }

        .star { color: #fbbf24; }
      `}</style>

      {/* NAVBAR */}
      <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrollY > 40 ? 'nav-blur' : ''}`}>
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🛵</span>
            <span className="text-xl font-bold">Ride<span className="gradient-text">Go</span></span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-white/50 text-sm">
            {['Dịch vụ', 'Tại sao chọn chúng tôi', 'Đánh giá', 'Tải ứng dụng'].map(item => (
              <a key={item} href="#" className="hover:text-white transition">{item}</a>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <button onClick={onGoToLogin} className="btn-ghost px-5 py-2 rounded-xl text-sm font-medium text-white/70">
              Đăng nhập
            </button>
            <button onClick={onGoToLogin} className="btn-main px-5 py-2 rounded-xl text-sm font-semibold text-white">
              Đặt xe ngay
            </button>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section className="relative min-h-screen flex items-center grid-bg pt-20">
        <div className="hero-glow absolute inset-0 pointer-events-none" />

        {/* Animated city map background */}
        <div className="absolute inset-0 overflow-hidden opacity-20 pointer-events-none">
          <svg className="w-full h-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
            <g stroke="rgba(255,140,0,0.3)" strokeWidth="1" fill="none">
              <path d="M0,450 Q200,300 400,450 T800,400 T1200,450 T1440,380" />
              <path d="M0,300 Q300,200 600,300 T1200,250 T1440,300" />
              <path d="M200,0 L220,200 L300,450 L280,700 L300,900" />
              <path d="M600,0 L620,150 L700,450 L680,750 L720,900" />
              <path d="M1000,0 L980,200 L1050,450 L1020,700 L1080,900" />
              <path d="M1300,100 L1280,300 L1350,500 L1300,700" />
            </g>
            {/* Moving route highlight */}
            <path d="M100,500 Q300,350 500,400 Q700,450 900,350 Q1100,250 1300,300"
              stroke="rgba(255,140,0,0.5)" strokeWidth="2.5" strokeDasharray="12 6" fill="none" />
          </svg>
        </div>

        <div className="max-w-7xl mx-auto px-6 w-full relative z-10">
          <div className="grid lg:grid-cols-2 gap-16 items-center">

            {/* Left content */}
            <div className="fade-in-up">
              <div className="inline-flex items-center gap-2 bg-orange-500/10 border border-orange-500/20 rounded-full px-4 py-1.5 text-orange-400 text-xs font-medium mb-6">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                Đang phục vụ tại TP.HCM & Hà Nội
              </div>

              <h1 className="text-5xl lg:text-7xl font-black leading-none tracking-tight mb-6">
                Di chuyển<br />
                <span className="gradient-text">thông minh</span><br />
                <span className="text-white/30">hơn mỗi ngày</span>
              </h1>

              <p className="text-white/40 text-lg leading-relaxed mb-10 max-w-md">
                Đặt xe trong vòng 30 giây. Tài xế chuyên nghiệp, giá cố định, 
                không phụ thu giờ cao điểm.
              </p>

              <div className="flex flex-col sm:flex-row gap-4 mb-12">
                <button onClick={onGoToLogin} className="btn-main px-8 py-4 rounded-xl text-base font-semibold text-white">
                  Đặt xe ngay — Miễn phí
                </button>
                <button className="btn-ghost px-8 py-4 rounded-xl text-base font-medium text-white/60">
                  ▶ Xem cách hoạt động
                </button>
              </div>

              {/* Trust indicators */}
              <div className="flex items-center gap-6">
                <div className="flex -space-x-2">
                  {['👩', '👨', '👩‍🦱', '👨‍🦰', '👩‍🦳'].map((e, i) => (
                    <div key={i} className="w-8 h-8 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-sm">
                      {e}
                    </div>
                  ))}
                </div>
                <div>
                  <div className="flex items-center gap-1">
                    {[1,2,3,4,5].map(i => <span key={i} className="star text-sm">★</span>)}
                  </div>
                  <p className="text-white/30 text-xs mt-0.5">+2 triệu lượt đặt xe thành công</p>
                </div>
              </div>
            </div>

            {/* Right — Phone mockup */}
            <div className="relative flex justify-center fade-in-up" style={{ animationDelay: '0.2s' }}>
              {/* Glow behind phone */}
              <div className="absolute inset-0 bg-gradient-radial from-orange-500/20 to-transparent rounded-full blur-3xl" />

              <div className="relative w-72">
                {/* Phone frame */}
                <div className="bg-[#111116] border border-white/10 rounded-[2.5rem] p-2 shadow-2xl moving-bike">
                  <div className="bg-[#0d0d12] rounded-[2rem] overflow-hidden">
                    {/* Status bar */}
                    <div className="bg-[#111116] px-6 pt-3 pb-2 flex items-center justify-between">
                      <span className="text-white/50 text-xs">9:41</span>
                      <div className="w-20 h-4 bg-black rounded-full" />
                      <span className="text-white/50 text-xs">●●●</span>
                    </div>

                    <div className="px-4 pb-6 pt-2">
                      {/* Header */}
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <p className="text-white/40 text-xs">Xin chào 👋</p>
                          <p className="text-white font-bold text-sm">Minh Tuấn</p>
                        </div>
                        <div className="w-8 h-8 rounded-xl bg-orange-500/20 flex items-center justify-center">🛵</div>
                      </div>

                      {/* Map area */}
                      <div className="rounded-2xl bg-[#1a1a24] h-32 mb-4 relative overflow-hidden">
                        <svg width="100%" height="100%" viewBox="0 0 260 128" className="opacity-40">
                          <g stroke="rgba(255,140,0,0.3)" strokeWidth="1" fill="none">
                            <path d="M0,64 Q65,40 130,64 T260,64" />
                            <path d="M30,0 L35,128" />
                            <path d="M90,0 L95,128" />
                            <path d="M160,0 L155,128" />
                            <path d="M220,0 L215,128" />
                          </g>
                          <path d="M20,80 Q80,50 130,64 Q180,78 240,50"
                            stroke="#ff8c00" strokeWidth="2" strokeDasharray="6 3" fill="none" />
                        </svg>
                        {/* Live dot */}
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                          <div className="relative ping-dot w-3 h-3 rounded-full bg-orange-500" />
                        </div>
                        <div className="absolute bottom-2 right-2 bg-black/60 backdrop-blur-sm rounded-lg px-2 py-1">
                          <p className="text-orange-400 text-xs font-semibold">🔴 Đang đến</p>
                        </div>
                      </div>

                      {/* Driver card */}
                      <div className="glass-card rounded-2xl p-3 mb-3">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center">👨</div>
                          <div className="flex-1">
                            <p className="text-white text-xs font-semibold">Nguyễn Văn Tài</p>
                            <p className="text-white/30 text-xs">Xe máy • 51F - 123.45</p>
                          </div>
                          <div className="text-right">
                            <p className="text-orange-400 font-bold text-sm">4.9</p>
                            <p className="text-yellow-400 text-xs">★★★★★</p>
                          </div>
                        </div>
                        <div className="h-0.5 bg-white/5 mb-2" />
                        <div className="flex justify-between">
                          <span className="text-white/30 text-xs">ETA: <span className="text-orange-400">~3 phút</span></span>
                          <span className="text-white/30 text-xs">35.000 ₫</span>
                        </div>
                      </div>

                      {/* CTA inside phone */}
                      <div className="btn-main rounded-xl py-3 text-center text-white text-xs font-semibold">
                        Theo dõi tài xế →
                      </div>
                    </div>
                  </div>
                </div>

                {/* Floating badge */}
                <div className="absolute -top-4 -right-4 glass-card rounded-xl px-3 py-2 border border-orange-500/20">
                  <p className="text-orange-400 text-xs font-semibold">30 giây đặt xe</p>
                </div>
                <div className="absolute -bottom-4 -left-4 glass-card rounded-xl px-3 py-2">
                  <p className="text-green-400 text-xs font-semibold">✓ An toàn 100%</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="py-16 border-y border-white/5">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { value: 2000000, suffix: '+', label: 'Chuyến đi thành công' },
              { value: 50000, suffix: '+', label: 'Tài xế đối tác' },
              { value: 63, suffix: ' tỉnh', label: 'Tỉnh thành phủ sóng' },
              { value: 99, suffix: '%', label: 'Khách hàng hài lòng' },
            ].map((s, i) => (
              <div key={i} className="text-center">
                <p className="text-3xl md:text-4xl font-black gradient-text">
                  <Counter end={s.value} suffix={s.suffix} />
                </p>
                <p className="text-white/30 text-sm mt-2">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="py-24 grid-bg">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <p className="text-orange-500 text-xs uppercase tracking-widest font-semibold mb-3">Cực đơn giản</p>
            <h2 className="text-4xl md:text-5xl font-black">Chỉ <span className="gradient-text">3 bước</span> là xong</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {steps.map((step, i) => (
              <div
                key={i}
                className={`glass-card rounded-2xl p-8 cursor-pointer border ${activeStep === i ? 'step-active' : ''}`}
                onClick={() => setActiveStep(i)}
              >
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl mb-6 ${
                  activeStep === i ? 'bg-orange-500/20' : 'bg-white/5'
                }`}>
                  {step.icon}
                </div>
                <div className="flex items-center gap-3 mb-3">
                  <span className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                    activeStep === i ? 'bg-orange-500 text-white' : 'bg-white/10 text-white/40'
                  }`}>{i + 1}</span>
                  <h3 className="text-lg font-bold">{step.title}</h3>
                </div>
                <p className="text-white/40 text-sm leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SERVICES */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <p className="text-orange-500 text-xs uppercase tracking-widest font-semibold mb-3">Đa dạng lựa chọn</p>
            <h2 className="text-4xl md:text-5xl font-black">Dịch vụ <span className="gradient-text">phù hợp</span> mọi nhu cầu</h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {services.map((svc, i) => (
              <div key={i} className={`glass-card rounded-2xl p-6 cursor-pointer border relative overflow-hidden ${svc.popular ? 'service-card-active' : ''}`}>
                {svc.popular && (
                  <div className="absolute top-4 right-4">
                    <span className="bg-orange-500 text-white text-xs font-bold px-2.5 py-1 rounded-full">Phổ biến</span>
                  </div>
                )}
                <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl mb-4"
                  style={{ backgroundColor: `${svc.color}18` }}>
                  {svc.icon}
                </div>
                <h3 className="text-base font-bold mb-1">{svc.name}</h3>
                <p className="text-white/40 text-sm mb-4">{svc.desc}</p>
                <p className="font-bold" style={{ color: svc.color }}>{svc.price}</p>
                <div className="shimmer absolute inset-0 pointer-events-none" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHY US */}
      <section className="py-24 grid-bg">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <p className="text-orange-500 text-xs uppercase tracking-widest font-semibold mb-4">Tại sao chọn RideGo?</p>
              <h2 className="text-4xl md:text-5xl font-black mb-8 leading-tight">
                Trải nghiệm đặt xe<br /><span className="gradient-text">hoàn toàn khác biệt</span>
              </h2>
              <div className="space-y-5">
                {[
                  { icon: '⚡', title: 'Kết nối siêu nhanh', desc: 'Tài xế phản hồi trong vòng 30 giây, không chờ đợi lâu.' },
                  { icon: '💰', title: 'Giá cố định – không phụ thu', desc: 'Biết trước giá tiền, không bị tăng giá giờ cao điểm hay trời mưa.' },
                  { icon: '🔐', title: 'An toàn tuyệt đối', desc: 'Tài xế được xác minh danh tính, theo dõi hành trình thời gian thực.' },
                  { icon: '💳', title: 'Thanh toán linh hoạt', desc: 'Tiền mặt, ví điện tử, thẻ ngân hàng – tuỳ bạn lựa chọn.' },
                ].map((f, i) => (
                  <div key={i} className="flex items-start gap-4">
                    <div className="w-11 h-11 rounded-xl bg-orange-500/10 flex items-center justify-center text-xl flex-shrink-0 mt-0.5">
                      {f.icon}
                    </div>
                    <div>
                      <h4 className="font-semibold mb-1">{f.title}</h4>
                      <p className="text-white/35 text-sm leading-relaxed">{f.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                { label: 'Thời gian phản hồi TB', value: '< 30s', icon: '⚡', color: '#ff8c00' },
                { label: 'Chuyến đi đúng giờ', value: '98%', icon: '✅', color: '#22c55e' },
                { label: 'Điểm đánh giá TB', value: '4.9 ★', icon: '⭐', color: '#fbbf24' },
                { label: 'Hỗ trợ 24/7', value: '365 ngày', icon: '🎯', color: '#3b82f6' },
              ].map((stat, i) => (
                <div key={i} className="glass-card rounded-2xl p-6 text-center">
                  <div className="text-3xl mb-3">{stat.icon}</div>
                  <p className="text-2xl font-black mb-1" style={{ color: stat.color }}>{stat.value}</p>
                  <p className="text-white/30 text-xs">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <p className="text-orange-500 text-xs uppercase tracking-widest font-semibold mb-3">Khách hàng nói gì</p>
            <h2 className="text-4xl md:text-5xl font-black">Họ <span className="gradient-text">yêu thích</span> RideGo</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {testimonials.map((t, i) => (
              <div key={i} className="glass-card rounded-2xl p-7 border">
                <div className="flex items-center gap-1 mb-4">
                  {Array(t.rating).fill(0).map((_, j) => <span key={j} className="star">★</span>)}
                </div>
                <p className="text-white/60 text-sm leading-relaxed mb-6">"{t.text}"</p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/8 flex items-center justify-center text-lg">{t.avatar}</div>
                  <div>
                    <p className="font-semibold text-sm">{t.name}</p>
                    <p className="text-white/30 text-xs">{t.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-orange-600/10 via-red-600/5 to-transparent" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-orange-600/10 rounded-full blur-3xl" />

        <div className="max-w-3xl mx-auto px-6 text-center relative z-10">
          <div className="text-5xl mb-6">🛵</div>
          <h2 className="text-4xl md:text-6xl font-black mb-6 leading-tight">
            Sẵn sàng để<br /><span className="gradient-text">bắt đầu?</span>
          </h2>
          <p className="text-white/40 text-lg mb-10">
            Đăng ký miễn phí ngay hôm nay và nhận ngay ưu đãi chuyến đi đầu tiên.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button onClick={onGoToLogin} className="btn-main px-10 py-4 rounded-xl text-base font-bold text-white w-full sm:w-auto">
              Đăng ký miễn phí →
            </button>
            <button className="btn-ghost px-10 py-4 rounded-xl text-base font-medium text-white/50 w-full sm:w-auto">
              Tải ứng dụng
            </button>
          </div>

          <div className="flex items-center justify-center gap-6 mt-10 text-white/20 text-xs">
            <span>✓ Không cần thẻ tín dụng</span>
            <span>✓ Chuyến đi đầu giảm 50%</span>
            <span>✓ Huỷ bất cứ lúc nào</span>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-white/5 py-12">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-10">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <span className="text-xl">🛵</span>
                <span className="font-bold">Ride<span className="gradient-text">Go</span></span>
              </div>
              <p className="text-white/25 text-sm leading-relaxed">Di chuyển thông minh – sống tốt hơn mỗi ngày.</p>
            </div>
            {[
              { title: 'Dịch vụ', links: ['RideGo Bike', 'RideGo Car', 'RideGo 7', 'RideGo Express'] },
              { title: 'Công ty', links: ['Về chúng tôi', 'Tuyển dụng', 'Blog', 'Báo chí'] },
              { title: 'Hỗ trợ', links: ['Trung tâm hỗ trợ', 'Điều khoản', 'Bảo mật', 'Liên hệ'] },
            ].map(col => (
              <div key={col.title}>
                <h4 className="font-semibold text-sm mb-4">{col.title}</h4>
                <ul className="space-y-2">
                  {col.links.map(link => (
                    <li key={link}><a href="#" className="text-white/25 text-sm hover:text-white/60 transition">{link}</a></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="border-t border-white/5 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-white/20 text-xs">© 2025 RideGo. Bảo lưu mọi quyền.</p>
            <p className="text-white/15 text-xs">Made with ❤️ tại Việt Nam</p>
          </div>
        </div>
      </footer>
    </div>
  );
}