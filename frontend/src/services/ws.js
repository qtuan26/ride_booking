import { Client } from '@stomp/stompjs';

let stompClient = null;

/**
 * Connect websocket chính
 */
export const connectWS = (userId, role, onMessage, setConnected) => {
  // Nếu đang có client thì disconnect client cũ
  if (stompClient) {
    stompClient.deactivate();
    stompClient = null;
  }

  stompClient = new Client({
    brokerURL: 'ws://localhost:8080/ws/websocket',
    reconnectDelay: 5000,

    onConnect: () => {
      console.log('✅ WS connected');

      if (setConnected) {
        setConnected(true);
      }

      const topic =
        role === 'DRIVER'
          ? `/topic/driver/${userId}`
          : `/topic/customer/${userId}`;

      console.log('SUBSCRIBE:', topic);

      stompClient.subscribe(topic, (msg) => {
        console.log('📨 Raw WS message:', msg.body);

        try {
          onMessage(JSON.parse(msg.body));
        } catch (e) {
          console.error('WS parse error', e);
        }
      });
    },

    onDisconnect: () => {
      console.log('❌ WS disconnected');

      if (setConnected) {
        setConnected(false);
      }
    },

    onStompError: (frame) => {
      console.error('WS STOMP error:', frame);

      if (setConnected) {
        setConnected(false);
      }
    },
  });

  stompClient.activate();

  return stompClient;
};

/**
 * Subscribe chat theo trip
 * FIX:
 * - Mỗi component có subscription riêng
 * - Không dùng cache global nữa
 */
export const subscribeChat = (tripId, onChatMessage) => {
  if (!stompClient || !stompClient.connected) {
    console.warn('WS not connected, cannot subscribe chat');
    return null;
  }

  const topic = `/topic/chat/${tripId}`;

  console.log('SUBSCRIBE CHAT:', topic);

  const subscription = stompClient.subscribe(topic, (msg) => {
    try {
      const parsed = JSON.parse(msg.body);

      console.log('💬 Chat message:', parsed);

      onChatMessage(parsed);
    } catch (e) {
      console.error('Chat parse error', e);
    }
  });

  return subscription;
};

export const disconnectWS = () => {
  if (stompClient) {
    stompClient.deactivate();
    stompClient = null;
  }
};
export const sendWebRTCSignal = (payload) => {
  if (!stompClient?.connected) {
    console.warn('WS chưa kết nối, không thể gửi WebRTC signal');
    return;
  }
  stompClient.publish({
    destination: '/app/webrtc.signal',
    body: JSON.stringify(payload),
  });
};

export const subscribeWebRTC = (userId, onSignal) => {
  if (!stompClient?.connected) {
    console.warn('WS chưa kết nối, không subscribe WebRTC được');
    return null;
  }
  const topic = `/topic/webrtc/${userId}`;
  console.log('SUBSCRIBE WebRTC:', topic);
  return stompClient.subscribe(topic, (msg) => {
    try { onSignal(JSON.parse(msg.body)); }
    catch (e) { console.error('WebRTC parse error:', e); }
  });
};