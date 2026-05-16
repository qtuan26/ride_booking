import { useState, useEffect, useRef, useCallback } from "react";

/* ─── Tailwind CDN injected once ─────────────────────────────────────── */
function InjectTailwind() {
  useEffect(() => {
    if (document.getElementById("tw-cdn")) return;
    const s = document.createElement("script");
    s.id = "tw-cdn";
    s.src = "https://cdn.tailwindcss.com";
    s.onload = () => {
      if (window.tailwind) {
        window.tailwind.config = {
          theme: {
            extend: {
              fontFamily: {
                display: ["'Clash Display'", "sans-serif"],
                body: ["'Satoshi'", "sans-serif"],
              },
              colors: {
                brand: {
                  50: "#fff7ed",
                  400: "#fb923c",
                  500: "#f97316",
                  600: "#ea580c",
                },
                sky: {
                  400: "#38bdf8",
                  500: "#0ea5e9",
                  600: "#0284c7",
                },
                lime: {
                  400: "#a3e635",
                  500: "#84cc16",
                },
              },
            },
          },
        };
      }
    };
    document.head.appendChild(s);

    // Fonts
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href =
      "https://api.fontshare.com/v2/css?f[]=clash-display@500,600,700&f[]=satoshi@400,500,700&display=swap";
    document.head.appendChild(link);
  }, []);
  return null;
}

/* ─── Constants ──────────────────────────────────────────────────────── */
const PRICING = {
  motorbike: { base: 10000, perKm: 4500, label: "Xe máy", icon: "🛵", seats: 1, badge: "Nhanh nhất" },
  car4:      { base: 20000, perKm: 9000,  label: "Ô tô 4 chỗ", icon: "🚗", seats: 4, badge: "Phổ biến" },
  car7:      { base: 25000, perKm: 12000, label: "Ô tô 7 chỗ", icon: "🚙", seats: 7, badge: "Gia đình" },
};

const OSRM      = "https://router.project-osrm.org/route/v1/driving";
const NOMINATIM = "https://nominatim.openstreetmap.org";

const fmt    = n  => new Intl.NumberFormat("vi-VN").format(Math.round(n)) + "đ";
const fmtKm  = m  => (m / 1000).toFixed(1) + " km";
const fmtMin = s  => Math.round(s / 60) + " phút";

/* ─── Hooks ──────────────────────────────────────────────────────────── */
function useDebounce(v, d) {
  const [val, set] = useState(v);
  useEffect(() => { const t = setTimeout(() => set(v), d); return () => clearTimeout(t); }, [v, d]);
  return val;
}

function useNominatim(query) {
  const [results, setResults] = useState([]);
  const dq = useDebounce(query, 400);
  useEffect(() => {
    if (!dq || dq.length < 3) { setResults([]); return; }
    let dead = false;
    fetch(`${NOMINATIM}/search?q=${encodeURIComponent(dq)}&format=json&limit=5&countrycodes=vn`)
      .then(r => r.json()).then(d => { if (!dead) setResults(d); }).catch(() => {});
    return () => { dead = true; };
  }, [dq]);
  return results;
}

async function reverseGeocode(lat, lon) {
  try {
    const r = await fetch(`${NOMINATIM}/reverse?lat=${lat}&lon=${lon}&format=json`);
    const d = await r.json();
    return d.display_name || `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  } catch { return `${lat.toFixed(5)}, ${lon.toFixed(5)}`; }
}

async function fetchRoute(from, to) {
  const r = await fetch(`${OSRM}/${from.lon},${from.lat};${to.lon},${to.lat}?overview=full&geometries=geojson`);
  const d = await r.json();
  return d.routes?.[0] ?? null;
}

/* ─── LocationInput ──────────────────────────────────────────────────── */
function LocationInput({ label, value, onChange, onSelect, accent }) {
  const [open, setOpen] = useState(false);
  const results = useNominatim(value);
  const ref = useRef();

  useEffect(() => {
    const h = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  return (
    <div ref={ref} className="relative">
      <div className={`flex items-center gap-3 rounded-2xl px-4 py-3 bg-white/10 backdrop-blur-md border border-white/20 hover:border-white/40 transition-all shadow-sm`}>
        <span className="w-3 h-3 rounded-full flex-shrink-0 shadow-lg" style={{ background: accent, boxShadow: `0 0 12px ${accent}` }} />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-body text-white/50 uppercase tracking-widest mb-0.5">{label}</p>
          <input
            value={value}
            onChange={e => { onChange(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            placeholder={`Nhập ${label.toLowerCase()}…`}
            className="w-full bg-transparent outline-none text-white text-sm font-body placeholder-white/30"
          />
        </div>
      </div>

      {open && results.length > 0 && (
        <div className="absolute top-full mt-2 left-0 right-0 bg-white/10 backdrop-blur-2xl border border-white/20 rounded-2xl overflow-hidden z-[9999] shadow-2xl">
          {results.map((r, i) => (
            <button
              key={i}
              onMouseDown={() => { onSelect({ lat: parseFloat(r.lat), lon: parseFloat(r.lon), label: r.display_name }); setOpen(false); }}
              className="w-full text-left px-4 py-3 text-sm text-white/80 hover:bg-white/10 transition-colors border-b border-white/10 last:border-0 font-body"
            >
              <span className="mr-2">📍</span>
              {r.display_name.length > 55 ? r.display_name.slice(0, 55) + "…" : r.display_name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── VehicleCard ────────────────────────────────────────────────────── */
function VehicleCard({ id, info, selected, distance, onSelect }) {
  const price = distance ? info.base + info.perKm * (distance / 1000) : null;
  return (
    <button
      onClick={() => onSelect(id)}
      className={`w-full flex items-center gap-3 rounded-2xl px-4 py-3 border transition-all text-left
        ${selected
          ? "bg-gradient-to-r from-orange-500/30 to-sky-500/20 border-orange-400/60 shadow-lg shadow-orange-500/10"
          : "bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/25"
        }`}
    >
      <div className="text-3xl w-10 text-center">{info.icon}</div>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <span className="font-display font-semibold text-white text-sm">{info.label}</span>
          <span className={`text-xs px-2 py-0.5 rounded-full font-body
            ${selected ? "bg-orange-400/30 text-orange-300" : "bg-white/10 text-white/40"}`}>
            {info.badge}
          </span>
        </div>
        <p className="text-white/40 text-xs font-body mt-0.5">{info.seats} chỗ ngồi</p>
      </div>
      <div className="text-right">
        {price ? (
          <>
            <p className={`font-display font-bold text-base ${selected ? "text-orange-300" : "text-white"}`}>{fmt(price)}</p>
            <p className="text-white/30 text-xs font-body">ước tính</p>
          </>
        ) : (
          <p className="text-white/20 text-xs font-body">Chọn điểm</p>
        )}
      </div>
      {selected && (
        <div className="w-2.5 h-2.5 rounded-full bg-orange-400 shadow-[0_0_10px_#fb923c] flex-shrink-0" />
      )}
    </button>
  );
}

/* ─── RouteInfoBar ───────────────────────────────────────────────────── */
function RouteInfoBar({ route, price }) {
  return (
    <div className="grid grid-cols-3 gap-px bg-white/10 rounded-2xl overflow-hidden">
      {[
        { label: "Khoảng cách", value: fmtKm(route.distance), color: "text-sky-400" },
        { label: "Thời gian",   value: fmtMin(route.duration), color: "text-lime-400" },
        { label: "Giá ước tính",value: price ? fmt(price) : "—", color: "text-orange-400" },
      ].map(({ label, value, color }) => (
        <div key={label} className="bg-white/5 backdrop-blur px-3 py-3 text-center">
          <p className={`font-display font-bold text-base ${color}`}>{value}</p>
          <p className="text-white/40 text-xs font-body mt-0.5">{label}</p>
        </div>
      ))}
    </div>
  );
}

/* ─── FindingDriver ──────────────────────────────────────────────────── */
function FindingDriver({ onSuccess, vehicle }) {
  const [progress, setProgress] = useState(0);
  const [driver] = useState(() => ({
    name: ["Nguyễn Văn Hùng", "Trần Minh Khoa", "Lê Văn Tuấn", "Phạm Đức Anh"][Math.floor(Math.random() * 4)],
    plate: `51K-${Math.floor(1000 + Math.random() * 9000)} ${Math.floor(10 + Math.random() * 90)}`,
    stars: (4 + Math.random()).toFixed(1),
    trips: Math.floor(300 + Math.random() * 700),
  }));

  useEffect(() => {
    const iv = setInterval(() => {
      setProgress(p => {
        if (p >= 100) { clearInterval(iv); setTimeout(onSuccess, 500); return 100; }
        return p + 100 / 100;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [onSuccess]);

  const r = 44;
  const circ = 2 * Math.PI * r;

  return (
    <div className="flex flex-col items-center gap-5 py-4">
      {/* Ring */}
      <div className="relative w-28 h-28">
        <svg viewBox="0 0 100 100" className="-rotate-90 w-28 h-28 absolute inset-0">
          <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
          <circle cx="50" cy="50" r={r} fill="none" stroke="url(#rg)" strokeWidth="7"
            strokeDasharray={circ} strokeDashoffset={circ * (1 - progress / 100)}
            strokeLinecap="round" style={{ transition: "stroke-dashoffset .8s ease" }} />
          <defs>
            <linearGradient id="rg" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-4xl">
          {PRICING[vehicle].icon}
        </div>
      </div>

      <div className="text-center">
        <p className="font-display font-bold text-xl text-white tracking-tight">
          Đang tìm tài xế{".".repeat(Math.floor(progress / 33) % 4)}
        </p>
        <p className="text-white/40 text-sm font-body mt-1">~{Math.ceil((100 - progress) * 1.2)}s còn lại</p>
      </div>

      {/* Driver card */}
      <div className="w-full rounded-2xl bg-white/10 backdrop-blur border border-white/20 p-4 flex items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-orange-400 to-sky-500 flex items-center justify-center text-2xl flex-shrink-0">
          👤
        </div>
        <div className="flex-1">
          <p className="font-display font-semibold text-white">{driver.name}</p>
          <p className="text-white/40 text-xs font-body mt-0.5">⭐ {driver.stars} · {driver.plate} · {driver.trips} chuyến</p>
        </div>
        <div className="w-10 h-10 rounded-full bg-lime-400/20 flex items-center justify-center text-lime-400 text-xl">✓</div>
      </div>

      <div className="w-full rounded-xl bg-lime-400/10 border border-lime-400/20 px-4 py-2.5 text-center text-lime-300 text-sm font-body">
        🔒 Chia sẻ hành trình với người thân
      </div>
    </div>
  );
}

/* ─── SuccessScreen ──────────────────────────────────────────────────── */
function SuccessScreen({ onReset, vehicle, route }) {
  const [show, setShow] = useState(false);
  useEffect(() => { setTimeout(() => setShow(true), 50); }, []);
  const info = PRICING[vehicle];
  const distance = route?.distance || 0;
  const price = info.base + info.perKm * (distance / 1000);

  return (
    <div className={`text-center py-2 transition-all duration-500 ${show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
      {/* Checkmark */}
      <div className="text-5xl mb-3">✅</div>
      <h2 className="font-display font-bold text-2xl text-white tracking-tight">Đặt xe thành công!</h2>
      <p className="text-white/40 text-sm font-body mt-1 mb-6">Tài xế đang trên đường đến bạn</p>

      {/* Receipt */}
      <div className="rounded-2xl bg-white/10 backdrop-blur border border-white/15 p-4 mb-4 text-left space-y-3">
        {[
          { label: "Loại xe",     value: `${info.icon} ${info.label}` },
          { label: "Quãng đường", value: fmtKm(distance) },
          { label: "Thời gian",   value: fmtMin(route?.duration || 0) },
        ].map(({ label, value }) => (
          <div key={label} className="flex justify-between items-center">
            <span className="text-white/40 text-sm font-body">{label}</span>
            <span className="text-white text-sm font-body font-medium">{value}</span>
          </div>
        ))}
        <div className="border-t border-white/15 pt-3 flex justify-between items-center">
          <span className="text-white/40 text-sm font-body">Tổng tiền</span>
          <span className="font-display font-bold text-xl text-orange-400">{fmt(price)}</span>
        </div>
      </div>

      {/* Action buttons */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <button className="rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 py-3 text-white text-sm font-body transition-colors">
          📞 Gọi tài xế
        </button>
        <button className="rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 py-3 text-white text-sm font-body transition-colors">
          💬 Nhắn tin
        </button>
      </div>

      <button
        onClick={onReset}
        className="w-full py-4 rounded-2xl font-display font-bold text-base text-white
          bg-gradient-to-r from-orange-500 to-sky-500 hover:from-orange-400 hover:to-sky-400
          shadow-lg shadow-orange-500/30 transition-all hover:shadow-orange-500/50 active:scale-[.98]"
      >
        + Đặt chuyến mới
      </button>
    </div>
  );
}

/* ─── LeafletMap ─────────────────────────────────────────────────────── */
function LeafletMap({ from, to, route, onMapClick, onFromDrag, onToDrag, pickMode }) {
  const mapRef      = useRef(null);
  const mapInst     = useRef(null);
  const fromMarker  = useRef(null);
  const toMarker    = useRef(null);
  const routeLayer  = useRef(null);
  const L           = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (mapInst.current) return;
    const lf = window.L;
    if (!lf) return;
    L.current = lf;

    const map = lf.map(mapRef.current, { zoomControl: false, attributionControl: false })
      .setView([10.7769, 106.7009], 13);

    lf.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(map);

    lf.control.zoom({ position: "bottomright" }).addTo(map);
    lf.control.attribution({ position: "bottomleft", prefix: false })
      .addAttribution('© <a href="https://www.openstreetmap.org/copyright" style="color:#94a3b8">OpenStreetMap</a>')
      .addTo(map);

    map.on("click", e => onMapClick({ lat: e.latlng.lat, lon: e.latlng.lng }));
    mapInst.current = map;
    setReady(true);
  }, []);

  const makeIcon = useCallback((bg, emoji) => {
    const lf = L.current; if (!lf) return null;
    return lf.divIcon({
      html: `<div style="width:40px;height:40px;border-radius:50% 50% 50% 0;background:${bg};
               border:3px solid white;display:flex;align-items:center;justify-content:center;
               font-size:17px;transform:rotate(-45deg);box-shadow:0 6px 20px ${bg}88">
               <span style="transform:rotate(45deg)">${emoji}</span></div>`,
      iconSize: [40, 40], iconAnchor: [20, 40], className: "",
    });
  }, []);

  useEffect(() => {
    const lf = L.current; const map = mapInst.current;
    if (!lf || !map || !ready) return;

    if (from) {
      if (fromMarker.current) fromMarker.current.setLatLng([from.lat, from.lon]);
      else {
        fromMarker.current = lf.marker([from.lat, from.lon], { icon: makeIcon("#f97316", "🛵"), draggable: true }).addTo(map);
        fromMarker.current.on("dragend", e => { const { lat, lng } = e.target.getLatLng(); onFromDrag({ lat, lon: lng }); });
      }
    }
    if (to) {
      if (toMarker.current) toMarker.current.setLatLng([to.lat, to.lon]);
      else {
        toMarker.current = lf.marker([to.lat, to.lon], { icon: makeIcon("#0ea5e9", "📍"), draggable: true }).addTo(map);
        toMarker.current.on("dragend", e => { const { lat, lng } = e.target.getLatLng(); onToDrag({ lat, lon: lng }); });
      }
    }
    if (from && to) map.fitBounds(lf.latLngBounds([[from.lat, from.lon], [to.lat, to.lon]]), { padding: [70, 70] });
    else if (from) map.setView([from.lat, from.lon], 15);
    else if (to)   map.setView([to.lat, to.lon], 15);
  }, [from, to, ready, makeIcon]);

  useEffect(() => {
    const lf = L.current; const map = mapInst.current;
    if (!lf || !map || !ready) return;
    if (routeLayer.current) { map.removeLayer(routeLayer.current); routeLayer.current = null; }
    if (route?.geometry) {
      const coords = route.geometry.coordinates.map(c => [c[1], c[0]]);
      routeLayer.current = lf.polyline(coords, { color: "#f97316", weight: 5, opacity: 0.9, lineCap: "round" }).addTo(map);
    }
  }, [route, ready]);

  useEffect(() => {
    if (mapInst.current) mapInst.current.getContainer().style.cursor = pickMode ? "crosshair" : "";
  }, [pickMode]);

  return (
    <div className="relative w-full h-full">
      <div ref={mapRef} className="w-full h-full" />
      {pickMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000]
          bg-orange-500/90 backdrop-blur text-white px-5 py-2 rounded-full text-sm font-body shadow-xl">
          Chạm bản đồ để chọn điểm {pickMode === "from" ? "đón 🟠" : "đến 🔵"}
        </div>
      )}
    </div>
  );
}

/* ─── Main App ───────────────────────────────────────────────────────── */
export default function RideBooking() {
  const [from,       setFrom]       = useState(null);
  const [to,         setTo]         = useState(null);
  const [fromText,   setFromText]   = useState("");
  const [toText,     setToText]     = useState("");
  const [route,      setRoute]      = useState(null);
  const [vehicle,    setVehicle]    = useState("motorbike");
  const [phase,      setPhase]      = useState("select");   // select | finding | success
  const [pickMode,   setPickMode]   = useState(null);
  const [leafletOK,  setLeafletOK]  = useState(false);
  const [sideOpen,   setSideOpen]   = useState(true);

  /* Load Leaflet */
  useEffect(() => {
    if (window.L) { setLeafletOK(true); return; }
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(link);
    const s = document.createElement("script");
    s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    s.onload = () => setLeafletOK(true);
    document.head.appendChild(s);
  }, []);

  useEffect(() => {
    if (!from || !to) { setRoute(null); return; }
    fetchRoute(from, to).then(setRoute).catch(() => setRoute(null));
  }, [from, to]);

  const handleMapClick = useCallback(async ({ lat, lon }) => {
    if (!pickMode) return;
    const label = await reverseGeocode(lat, lon);
    if (pickMode === "from") { setFrom({ lat, lon }); setFromText(label.slice(0, 60)); }
    else                      { setTo({ lat, lon });   setToText(label.slice(0, 60)); }
    setPickMode(null);
  }, [pickMode]);

  const handleFromDrag = useCallback(async ({ lat, lon }) => {
    const label = await reverseGeocode(lat, lon);
    setFrom({ lat, lon }); setFromText(label.slice(0, 60));
  }, []);

  const handleToDrag = useCallback(async ({ lat, lon }) => {
    const label = await reverseGeocode(lat, lon);
    setTo({ lat, lon }); setToText(label.slice(0, 60));
  }, []);

  const handleGPS = () => {
    navigator.geolocation?.getCurrentPosition(async pos => {
      const { latitude: lat, longitude: lon } = pos.coords;
      const label = await reverseGeocode(lat, lon);
      setFrom({ lat, lon }); setFromText(label.slice(0, 60));
    }, () => alert("Không thể lấy vị trí GPS"));
  };

  const canBook = from && to && phase === "select";
  const price   = route ? PRICING[vehicle].base + PRICING[vehicle].perKm * (route.distance / 1000) : null;

  return (
    <>
      <InjectTailwind />

      {/* Global styles */}
      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; }
        .font-display { font-family: 'Clash Display', sans-serif !important; }
        .font-body    { font-family: 'Satoshi', sans-serif !important; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 4px; }
        .leaflet-control-zoom a {
          background: rgba(255,255,255,0.15) !important;
          backdrop-filter: blur(8px) !important;
          color: white !important;
          border-color: rgba(255,255,255,0.2) !important;
        }
        .leaflet-control-attribution {
          background: rgba(0,0,0,0.4) !important;
          backdrop-filter: blur(8px) !important;
          color: rgba(255,255,255,0.5) !important;
          border-radius: 8px 0 0 0 !important;
          font-size: 10px !important;
        }
      `}</style>

      <div className="flex h-screen w-full overflow-hidden" style={{ fontFamily: "'Satoshi', sans-serif" }}>

        {/* ── SIDEBAR ── */}
        <div
          className={`relative flex flex-col h-full transition-all duration-300 flex-shrink-0
            ${sideOpen ? "w-[380px]" : "w-0"} overflow-hidden`}
          style={{
            background: "linear-gradient(160deg, #1a1a2e 0%, #16213e 40%, #0f3460 100%)",
          }}
        >
          {/* Top gradient blob */}
          <div className="absolute top-0 right-0 w-48 h-48 rounded-full opacity-20 pointer-events-none"
            style={{ background: "radial-gradient(circle, #f97316 0%, transparent 70%)", transform: "translate(30%, -30%)" }} />
          <div className="absolute bottom-0 left-0 w-64 h-64 rounded-full opacity-10 pointer-events-none"
            style={{ background: "radial-gradient(circle, #0ea5e9 0%, transparent 70%)", transform: "translate(-30%, 30%)" }} />

          {/* Header */}
          <div className="flex items-center justify-between px-6 py-5 flex-shrink-0 relative">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl
                bg-gradient-to-br from-orange-500 to-sky-500 shadow-lg shadow-orange-500/30">
                🛵
              </div>
              <div>
                <h1 className="font-display font-bold text-xl text-white tracking-tight leading-none">VietRide</h1>
                <p className="text-white/40 text-[10px] font-body uppercase tracking-widest mt-0.5">Đặt xe thông minh</p>
              </div>
            </div>
            <button
              onClick={() => setSideOpen(false)}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/60 hover:text-white transition-colors text-sm"
            >✕</button>
          </div>

          {/* Scrollable body */}
          <div className="flex-1 overflow-y-auto px-5 pb-6 space-y-4 relative">

            {phase === "select" && (
              <>
                {/* Location inputs */}
                <div className="relative space-y-2">
                  <LocationInput label="Điểm đón" value={fromText} onChange={setFromText}
                    onSelect={p => { setFrom(p); setFromText(p.label.slice(0, 60)); }} accent="#f97316" />

                  {/* Swap */}
                  <button
                    onClick={() => { setFrom(to); setTo(from); setFromText(toText); setToText(fromText); }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 z-10
                      bg-white/15 hover:bg-white/25 backdrop-blur rounded-full border border-white/20
                      flex items-center justify-center text-white/60 hover:text-white transition-all text-base"
                    title="Hoán đổi"
                  >⇅</button>

                  <LocationInput label="Điểm đến" value={toText} onChange={setToText}
                    onSelect={p => { setTo(p); setToText(p.label.slice(0, 60)); }} accent="#0ea5e9" />
                </div>

                {/* Quick action buttons */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { icon: "📍", label: "Vị trí GPS",  action: handleGPS,                   active: false },
                    { icon: "🗺", label: "Chọn đón",    action: () => setPickMode("from"),    active: pickMode === "from" },
                    { icon: "🗺", label: "Chọn đến",    action: () => setPickMode("to"),      active: pickMode === "to" },
                  ].map(({ icon, label, action, active }) => (
                    <button key={label} onClick={action}
                      className={`rounded-xl py-2.5 text-xs font-body flex flex-col items-center gap-1 transition-all border
                        ${active
                          ? "bg-sky-500/20 border-sky-400/50 text-sky-300"
                          : "bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:text-white/80 hover:border-white/20"
                        }`}>
                      <span className="text-base">{icon}</span>
                      {label}
                    </button>
                  ))}
                </div>

                {/* Route info */}
                {route && <RouteInfoBar route={route} price={price} />}

                {/* Vehicle selection */}
                <div>
                  <p className="text-white/30 text-[10px] font-body uppercase tracking-widest mb-3">Chọn loại xe</p>
                  <div className="space-y-2">
                    {Object.entries(PRICING).map(([id, info]) => (
                      <VehicleCard key={id} id={id} info={info} selected={vehicle === id} distance={route?.distance} onSelect={setVehicle} />
                    ))}
                  </div>
                </div>

                {/* Book button */}
                <button
                  onClick={() => canBook && setPhase("finding")}
                  disabled={!canBook}
                  className={`w-full py-4 rounded-2xl font-display font-bold text-base transition-all duration-300
                    ${canBook
                      ? "bg-gradient-to-r from-orange-500 to-sky-500 text-white shadow-lg shadow-orange-500/30 hover:shadow-orange-500/50 hover:from-orange-400 hover:to-sky-400 active:scale-[.98]"
                      : "bg-white/5 text-white/20 cursor-not-allowed border border-white/10"
                    }`}>
                  {canBook ? `🚀 Đặt xe ngay · ${fmt(price || 0)}` : "Nhập điểm đón & điểm đến"}
                </button>
              </>
            )}

            {phase === "finding" && (
              <FindingDriver vehicle={vehicle} onSuccess={() => setPhase("success")} />
            )}

            {phase === "success" && (
              <SuccessScreen onReset={() => { setPhase("select"); setFrom(null); setTo(null); setFromText(""); setToText(""); setRoute(null); }}
                vehicle={vehicle} route={route} />
            )}
          </div>
        </div>

        {/* ── MAP ── */}
        <div className="flex-1 relative">
          {leafletOK ? (
            <LeafletMap
              from={from} to={to} route={route}
              onMapClick={handleMapClick} onFromDrag={handleFromDrag} onToDrag={handleToDrag}
              pickMode={pickMode}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center"
              style={{ background: "linear-gradient(135deg, #1a1a2e, #0f3460)" }}>
              <div className="text-center">
                <div className="text-4xl mb-3 animate-pulse">🗺</div>
                <p className="font-display text-white/60">Đang tải bản đồ…</p>
              </div>
            </div>
          )}

          {/* Toggle sidebar button */}
          {!sideOpen && (
            <button
              onClick={() => setSideOpen(true)}
              className="absolute top-4 left-4 z-[1000] flex items-center gap-2
                bg-white/90 backdrop-blur text-gray-800 px-4 py-2.5 rounded-xl
                font-display font-bold text-sm shadow-xl hover:bg-white transition-colors"
            >
              🛵 VietRide
            </button>
          )}

          {/* Map hint */}
          {!from && !to && phase === "select" && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[500]
              bg-black/50 backdrop-blur-md border border-white/20 rounded-full
              px-5 py-2.5 text-white/60 text-sm font-body pointer-events-none shadow-xl">
              🗺 Click bản đồ hoặc nhập địa chỉ để bắt đầu
            </div>
          )}
        </div>
      </div>
    </>
  );
}