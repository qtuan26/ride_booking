import { useState, useEffect } from 'react';
import { tripApi, geocodeApi, routeApi } from '../services/api';
import { connectWS, disconnectWS } from '../services/ws';
import useWebRTC from './useWebRTC';

export default function useCustomerState(user) {
  const [mapMode, setMapMode]         = useState('pickup');
  const [pickup, setPickup]           = useState(null);
  const [destination, setDestination] = useState(null);
  const [route, setRoute]             = useState(null);
  const [routeInfo, setRouteInfo]     = useState(null);
  const [vehicleType, setVehicleType] = useState('BIKE');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [status, setStatus]           = useState('IDLE');
  const [tripId, setTripId]           = useState(null);
  const [driverInfo, setDriverInfo]   = useState(null);
  const [etaInfo, setEtaInfo]         = useState(null);
  const [loading, setLoading]         = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);

  // Chat
  const [chatOpen, setChatOpen]       = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const webrtc = useWebRTC({
    currentUserId: user.id,
    targetUserId:  driverInfo?.driverId ?? null,
    tripId,
  });

  const isBooked = ['SEARCHING', 'MATCHED'].includes(status);

  // ── Restore session ──────────────────────────────────────────────────────
  useEffect(() => {
    tripApi.getActive()
      .then(res => {
        const data = res.data.data ?? res.data.result ?? res.data;
        if (!data || data.status === 'IDLE') return;

        setTripId(data.tripId);
        setStatus(data.status);

        if (data.pickup)
          setPickup({ address: data.pickup, lat: null, lng: null });
        if (data.destination)
          setDestination({ address: data.destination, lat: null, lng: null });

        if (data.status === 'MATCHED' && data.driver) {
          setDriverInfo({ driverId: data.driver.driverId, rating: data.driver.rating });
          setEtaInfo({
            etaMinutes:       data.etaMinutes,
            driverDistanceKm: data.driverDistanceKm,
            driverLat:        data.driver.lat,
            driverLng:        data.driver.lng,
          });
        }
      })
      .catch(() => {});
  }, []);

  // ── Fetch route khi pickup/destination/vehicleType thay đổi ─────────────
  useEffect(() => {
    if (pickup?.lat && destination?.lat) {
      routeApi.getRoute(pickup, destination, vehicleType).then(r => {
        if (r) {
          setRoute(r.coordinates);
          setRouteInfo({ distanceKm: r.distanceKm, durationMinutes: r.durationMinutes });
        }
      });
    } else {
      setRoute(null);
      setRouteInfo(null);
    }
  }, [pickup, destination, vehicleType]);

  // ── WebSocket ────────────────────────────────────────────────────────────
  useEffect(() => {
    connectWS(user.id, user.role, (msg) => {
      console.log('📨 WS customer:', msg);

      switch (msg.type) {

        case 'MATCHED':
          setStatus('MATCHED');
          setDriverInfo({ driverId: msg.driverId, rating: msg.rating });
          setEtaInfo({
            etaMinutes:       msg.etaMinutes,
            driverDistanceKm: msg.driverDistanceKm,
            driverLat:        msg.driverLat,
            driverLng:        msg.driverLng,
          });
          break;

        // Tài xế gửi vị trí mỗi 15s → cập nhật marker realtime
        case 'DRIVER_LOCATION':
          setEtaInfo(prev => prev ? {
            ...prev,
            driverLat: msg.driverLat,
            driverLng: msg.driverLng,
          } : prev);
          break;

        case 'TRIP_CANCELLED':
        case 'CANCELLED':
          setStatus('CANCELLED');
          setEtaInfo(null);
          setDriverInfo(null);
          break;

        case 'COMPLETED':
          setStatus('COMPLETED');
          setEtaInfo(null);
          break;

        default:
          break;
      }
    });
    return () => disconnectWS();
  }, [user.id]);

  // ── Lấy vị trí hiện tại ─────────────────────────────────────────────────
  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) { alert('Trình duyệt không hỗ trợ GPS'); return; }
    setGettingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        try {
          const result = await geocodeApi.reverse(lat, lng);
          const address = result.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
          setPickup({ lat, lng, address });
          setMapMode('destination');
        } catch {
          setPickup({ lat, lng, address: `${lat.toFixed(4)}, ${lng.toFixed(4)}` });
          setMapMode('destination');
        } finally {
          setGettingLocation(false);
        }
      },
      () => {
        alert('Không thể lấy vị trí. Hãy cho phép truy cập GPS trong trình duyệt.');
        setGettingLocation(false);
      },
      { timeout: 10000 }
    );
  };

  // ── Tính giá ────────────────────────────────────────────────────────────
  const calcPrice = () => {
    if (!routeInfo) return 0;
    const distance    = Number(routeInfo.distanceKm);
    const baseFare    = vehicleType === 'BIKE' ? 12000 : 25000;
    const pricePerKm  = vehicleType === 'BIKE' ? 4500  : 9000;
    const pricePerMin = vehicleType === 'BIKE' ? 500   : 1200;
    const total = baseFare + (distance * pricePerKm) + (routeInfo.durationMinutes * pricePerMin);
    return Math.round(total / 1000) * 1000;
  };

  // ── Đặt chuyến ──────────────────────────────────────────────────────────
  const handleBook = async () => {
    if (!pickup || !destination || loading) return;
    if (isBooked) { alert('Bạn đang có chuyến chưa hoàn thành!'); return; }
    setLoading(true);
    try {
      const price = calcPrice();
      const res = await tripApi.book({
        pickupLng:          pickup.lng,
        pickupLat:          pickup.lat,
        pickupAddress:      pickup.address,
        destinationLng:     destination.lng,
        destinationLat:     destination.lat,
        destinationAddress: destination.address,
        vehicleType,
        paymentMethod,
        distanceKm:      parseFloat(routeInfo?.distanceKm || 0),
        durationMinutes: parseInt(routeInfo?.durationMinutes  || 0),
        price,
      });
      const payload = res.data.data;
      setTripId(payload.tripId);
      setStatus('SEARCHING');
    } catch (err) {
      alert(err.response?.data?.message || 'Đặt chuyến thất bại');
    } finally {
      setLoading(false);
    }
  };

  // ── Reset UI ────────────────────────────────────────────────────────────
  const resetState = () => {
    setStatus('IDLE');
    setPickup(null);
    setDestination(null);
    setRoute(null);
    setRouteInfo(null);
    setDriverInfo(null);
    setEtaInfo(null);
    setTripId(null);
    setMapMode('pickup');
    setChatOpen(false);
    setUnreadCount(0);
  };

  // ── Hủy chuyến ──────────────────────────────────────────────────────────
  const handleCancel = async () => {
    if (tripId) {
      try {
        await tripApi.cancel(tripId);
      } catch (err) {
        console.warn('Cancel trip error:', err.response?.data?.message);
      }
    }
    resetState();
  };

  return {
    // state
    mapMode, setMapMode,
    pickup, setPickup,
    destination, setDestination,
    route, routeInfo,
    vehicleType, setVehicleType,
    paymentMethod, setPaymentMethod,
    status, tripId,
    driverInfo, etaInfo,
    loading, gettingLocation,
    isBooked,
    chatOpen, setChatOpen,
    unreadCount, setUnreadCount,
    // computed
    price: calcPrice(),
    // actions
    handleBook, handleCancel, resetState,
    handleUseCurrentLocation,
    webrtc,
  };
}