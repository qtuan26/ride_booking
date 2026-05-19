import { useState, useEffect, useRef } from 'react';
import { tripApi, driverApi } from '../services/api';
import { connectWS, disconnectWS } from '../services/ws';
import useWebRTC from './useWebRTC';

export default function useDriverState(user) {
  const [isOnline, setIsOnline]           = useState(null);
  const [location, setLocation]           = useState({ lat: 10.7769, lng: 106.7009 });
  const [locationReady, setLocationReady] = useState(false);
  const [incomingRequest, setIncomingRequest] = useState(null);
  const [tripStatus, setTripStatus]       = useState('IDLE');
  const [currentTrip, setCurrentTrip]     = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);
  const [earnings, setEarnings]           = useState(0);
  const [tripsToday, setTripsToday]       = useState(0);
  const [wsConnected, setWsConnected]     = useState(false);
  const [driverRoute, setDriverRoute]     = useState(null);

  // Chat
  const [chatOpen, setChatOpen]     = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [chatTripId, setChatTripId] = useState(null);
  const [currentCustomerId, setCurrentCustomerId] = useState(null);

  const webrtc = useWebRTC({
    currentUserId: user.id,
    targetUserId:  currentCustomerId, // ← dùng state thay vì null
    tripId:        currentTrip?.tripId ?? null,
  });

  const isOnlineRef      = useRef(false);
  const incomingRef      = useRef(null);
  const tripStatusRef    = useRef('IDLE');
  const locationIntervalRef = useRef(null);

  // ── Restore session khi mount ──
  useEffect(() => {
    driverApi.getMe()
      .then(res => {
        const d = res.data.data ?? res.data.result ?? res.data;
        if (d.isOnline !== undefined) {
          setIsOnline(d.isOnline);
          isOnlineRef.current = d.isOnline;
        }
        if (d.currentLat && d.currentLng) {
          setLocation({ lat: d.currentLat, lng: d.currentLng });
        }
      })
      .catch(() => {});

    tripApi.getActive()
      .then(res => {
        const data = res.data.data ?? res.data.result ?? res.data;
        if (!data || data.status === 'IDLE') return;
        if (data.status === 'MATCHED') {
          setTripStatus('MATCHED');
          tripStatusRef.current = 'MATCHED';
          setCurrentTrip({
            tripId:      data.tripId,
            pickup:      data.pickup,
            destination: data.destination,
            price:       data.price,
            distanceKm:  data.distanceKm,
          });
          setChatTripId(data.tripId);
        }
      })
      .catch(() => {});
  }, []);

  // ── Lấy GPS lần đầu ──
  useEffect(() => {
    if (!navigator.geolocation) { setLocationReady(true); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationReady(true);
      },
      () => setLocationReady(true)
    );
  }, []);

  // ── WebSocket ──
  useEffect(() => {
    connectWS(user.id, 'DRIVER', (msg) => {
      if (msg.type === 'NEW_RIDE_REQUEST') {
        if (isOnlineRef.current && !incomingRef.current && tripStatusRef.current === 'IDLE') {
          incomingRef.current = msg;
          setIncomingRequest(msg);
        } else {
          tripApi.reject(msg.requestId).catch(() => {});
        }
      }

      if (msg.type === 'TRIP_CANCELLED') {
        setTripStatus('IDLE');
        tripStatusRef.current = 'IDLE';
        setCurrentTrip(null);
        setDriverRoute(null);
        setChatOpen(false);
        setChatTripId(null);
        setUnreadCount(0);
        setCurrentCustomerId(null);
        alert('⚠️ Khách đã hủy chuyến!');
      }
    }, setWsConnected);

    return () => disconnectWS();
  }, [user.id]);

  // ── Cập nhật vị trí định kỳ khi online ──
  useEffect(() => {
    if (isOnline && locationReady) {
      locationIntervalRef.current = setInterval(() => {
        navigator.geolocation?.getCurrentPosition((pos) => {
          const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setLocation(loc);
          driverApi.updateLocation(loc.lat, loc.lng).catch(() => {});
        });
      }, 15000);
    } else {
      clearInterval(locationIntervalRef.current);
    }
    return () => clearInterval(locationIntervalRef.current);
  }, [isOnline, locationReady]);

  // ── Fetch route khi MATCHED ──
  useEffect(() => {
    if (tripStatus !== 'MATCHED' || !currentTrip?.tripId) {
      setDriverRoute(null);
      return;
    }

    const fetchRoute = () => {
      import('../services/api').then(({ routeApi }) => {
        routeApi.getDriverRoute(currentTrip.tripId, location.lat, location.lng)
          .then(res => {
            const data = res.data.data ?? res.data.result ?? res.data;
            setDriverRoute(data);
          })
          .catch(() => {});
      });
    };

    fetchRoute();
    const interval = setInterval(fetchRoute, 15000);
    return () => clearInterval(interval);
  }, [tripStatus, currentTrip?.tripId, location.lat, location.lng]);

  // ── Actions ──
  const handleToggleOnline = async () => {
    if (statusLoading) return;
    const next = !isOnline;
    setStatusLoading(true);
    try {
      await driverApi.updateStatus(next, location.lat, location.lng);
      isOnlineRef.current = next;
      setIsOnline(next);
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể cập nhật trạng thái');
    } finally {
      setStatusLoading(false);
    }
  };

  const handleAccept = async () => {
    if (!incomingRequest || actionLoading) return;
    setActionLoading(true);
    try {
      await tripApi.accept(incomingRequest.requestId);
      setCurrentTrip(incomingRequest);
      setCurrentCustomerId(incomingRequest.customerId ?? null);
      setTripStatus('MATCHED');
      tripStatusRef.current = 'MATCHED';
      setEarnings(e => e + parseInt(incomingRequest.price || 0));
      setTripsToday(t => t + 1);
      setChatTripId(incomingRequest.tripId);
      incomingRef.current = null;
      setIncomingRequest(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Cuốc xe đã được gán cho người khác hoặc hết hạn!');
      incomingRef.current = null;
      setIncomingRequest(null);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (reason) => {
    const req = incomingRef.current || incomingRequest;
    incomingRef.current = null;
    setIncomingRequest(null);
    if (req?.requestId) {
      try {
        await tripApi.reject(req.requestId);
        console.log(`Từ chối request ${req.requestId} lý do: ${reason}`);
      } catch (err) {
        console.error('Lỗi từ chối:', err);
      }
    }
  };

  const handleCompleteTrip = async () => {
    if (!currentTrip || actionLoading) return;
    setActionLoading(true);
    try {
      await tripApi.complete(currentTrip.tripId);
      setTripStatus('IDLE');
      tripStatusRef.current = 'IDLE';
      setCurrentTrip(null);
      setDriverRoute(null);
      setChatOpen(false);
      setChatTripId(null);
      setUnreadCount(0);
      setCurrentCustomerId(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể hoàn thành chuyến');
    } finally {
      setActionLoading(false);
    }
  };

  return {
    // state
    isOnline, location, locationReady,
    incomingRequest, tripStatus, currentTrip,
    actionLoading, statusLoading,
    earnings, tripsToday, wsConnected,
    driverRoute,
    chatOpen, unreadCount, chatTripId,
    // setters cần thiết cho child components
    setChatOpen, setUnreadCount,
    // actions
    handleToggleOnline, handleAccept, handleReject, handleCompleteTrip,
    webrtc,
  };
}