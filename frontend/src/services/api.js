import axios from 'axios';

const BASE_URL = 'http://localhost:8080';

const api = axios.create({ baseURL: BASE_URL });

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const authApi = {
  login: (data) => api.post('/api/auth/login', data),
  register: (data) => api.post('/api/auth/register', data),
  logout: () => api.post('/api/auth/logout'),
};

export const tripApi = {
  book: (data) => api.post('/api/trips/book', data),
  accept: (requestId) => api.post(`/api/trips/requests/${requestId}/accept`),
  reject: (requestId) => api.post(`/api/trips/requests/${requestId}/reject`),
  complete: (tripId) => api.post(`/api/trips/${tripId}/complete`),
};

export const driverApi = {
  // Bật/tắt online + cập nhật vị trí
  updateStatus: (isOnline, lat, lng) =>
    api.patch('/api/drivers/status', { isOnline, lat, lng }),

  // Cập nhật vị trí realtime
  updateLocation: (lat, lng) =>
    api.patch('/api/drivers/location', { lat, lng }),
};
export const chatApi = {
  send: (tripId, content) =>
    api.post('/api/chat/send', { tripId, content }),

  getHistory: (tripId) =>
    api.get(`/api/chat/${tripId}/history`),
};

// Nominatim geocoding (OpenStreetMap)
export const geocodeApi = {
  search: async (query) => {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5&countrycodes=vn`,
      { headers: { 'Accept-Language': 'vi' } }
    );
    return res.json();
  },
  reverse: async (lat, lng) => {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
      { headers: { 'Accept-Language': 'vi' } }
    );
    return res.json();
  },
};

// OSRM routing (free, no API key)
export const routeApi = {
  getRoute: async (from, to) => {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.routes?.[0]) {
      return {
        coordinates: data.routes[0].geometry.coordinates.map(([lng, lat]) => [lat, lng]),
        distanceKm: (data.routes[0].distance / 1000).toFixed(1),
        durationMinutes: Math.round(data.routes[0].duration / 60),
      };
    }
    return null;
  },
};

export default api;