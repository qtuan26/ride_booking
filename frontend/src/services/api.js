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
  me:       ()     => api.get('/api/auth/me'),
  googleLogin: (idToken) => api.post('/api/auth/google', { idToken }),
};

export const tripApi = {
  book: (data) => api.post('/api/trips/book', data),
  accept: (requestId) => api.post(`/api/trips/requests/${requestId}/accept`),
  reject: (requestId) => api.post(`/api/trips/requests/${requestId}/reject`),
  complete: (tripId) => api.post(`/api/trips/${tripId}/complete`),
  cancel:    (tripId)    => api.post(`/api/trips/${tripId}/cancel`),
  getActive: ()          => api.get('/api/trips/active'),
  getHistory: () => api.get('/api/trips/history'),
};

export const driverApi = {
  // Bật/tắt online + cập nhật vị trí
  updateStatus: (isOnline, lat, lng) =>
    api.patch('/api/drivers/status', { isOnline, lat, lng }),

  // Cập nhật vị trí realtime
  updateLocation: (lat, lng) =>
    api.patch('/api/drivers/location', { lat, lng }),
  getMe: () => api.get('/api/drivers/me'),
  getProfile: (driverId) => api.get(`/api/drivers/${driverId}/profile`),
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
// OSRM routing
// OSRM routing
export const routeApi = {
  getRoute: async (from, to, vehicleType = 'BIKE') => {

    // OSRM chỉ có driving / cycling / walking
    // dùng cycling cho xe máy sẽ thực tế hơn ở VN
    const profile =
      vehicleType === 'CAR'
        ? 'driving'
        : 'cycling';

    const url =
      `https://router.project-osrm.org/route/v1/${profile}/` +
      `${from.lng},${from.lat};${to.lng},${to.lat}` +
      `?overview=full&geometries=geojson`;

    const res = await fetch(url);
    const data = await res.json();

    if (data.routes?.[0]) {

      const route = data.routes[0];

      const distanceKm = route.distance / 1000;

      // KHÔNG dùng duration trực tiếp nữa
      // tự tính theo tốc độ trung bình VN
      const avgSpeed =
        vehicleType === 'CAR'
          ? 28 // km/h
          : 22; // xe máy HCM thực tế

      const durationMinutes =
        Math.max(
          3,
          Math.round((distanceKm / avgSpeed) * 60)
        );

      return {
        coordinates: route.geometry.coordinates.map(
          ([lng, lat]) => [lat, lng]
        ),

        distanceKm: distanceKm.toFixed(1),

        durationMinutes,
      };
    }

    return null;
  },
  getDriverRoute: (tripId, driverLat, driverLng) =>
    api.get('/api/route/driver-to-trip', {
      params: { tripId, driverLat, driverLng }
    }),
};

export default api;