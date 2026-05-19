import { useState, useEffect, useRef, useCallback } from 'react';
import { geocodeApi } from '../../services/api';

export default function AddressSearch({ placeholder, value, onSelect, icon, disabled }) {
  const [query, setQuery]       = useState(value || '');
  const [results, setResults]   = useState([]);
  const [open, setOpen]         = useState(false);
  const [searching, setSearching] = useState(false);
  const timer      = useRef(null);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (value && value !== query) setQuery(value);
  }, [value]);

  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const search = useCallback((q) => {
    clearTimeout(timer.current);
    if (q.length < 3) { setResults([]); setOpen(false); return; }
    setSearching(true);
    timer.current = setTimeout(async () => {
      try {
        const data = await geocodeApi.search(q);
        setResults(data.slice(0, 5));
        setOpen(true);
      } catch {}
      finally { setSearching(false); }
    }, 400);
  }, []);

  return (
    <div className="relative" ref={wrapperRef}>
      <div className={`flex items-center border rounded-xl overflow-hidden transition
        ${disabled ? 'bg-gray-50 border-gray-100' : 'border-gray-200 bg-white'}`}>
        <span className="px-3 text-lg flex-shrink-0">{icon}</span>
        <input
          type="text"
          value={query}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(e) => { setQuery(e.target.value); search(e.target.value); }}
          onFocus={() => results.length > 0 && setOpen(true)}
          className="flex-1 py-3 pr-3 focus:outline-none text-sm bg-transparent disabled:text-gray-400"
        />
        {searching && <span className="pr-3 text-xs text-gray-400">⏳</span>}
        {query && !disabled && (
          <button
            onClick={() => { setQuery(''); setResults([]); setOpen(false); onSelect(null); }}
            className="pr-3 text-gray-300 hover:text-gray-500 text-lg leading-none">
            ×
          </button>
        )}
      </div>

      {open && results.length > 0 && (
        <div className="absolute z-[500] w-full bg-white border border-gray-200 rounded-xl shadow-xl mt-1 max-h-52 overflow-y-auto">
          {results.map((r, i) => (
            <button key={i}
              className="w-full text-left px-4 py-2.5 text-xs text-gray-700 hover:bg-orange-50 border-b border-gray-100 last:border-0 flex gap-2 items-start"
              onClick={() => {
                const loc = { lat: parseFloat(r.lat), lng: parseFloat(r.lon), address: r.display_name };
                setQuery(r.display_name);
                setOpen(false);
                onSelect(loc);
              }}>
              <span className="flex-shrink-0 mt-0.5">📍</span>
              <span className="line-clamp-2">{r.display_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}