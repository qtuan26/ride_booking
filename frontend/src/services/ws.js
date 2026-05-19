import { Client } from '@stomp/stompjs';

let stompClient = null;
const subscriptions = {}; 

/**
 * @param {string} userId
 * @param {'DRIVER' | 'CUSTOMER'} role
 * @param {function} onMessage   - callback khi nhận tin WS
 * @param {function} [setConnected] - callback cập nhật trạng thái kết nối (optional)
 */
export const connectWS = (userId, role, onMessage, setConnected) => {
  // Nếu đang có client thì deactivate trước
  if (stompClient) {
    stompClient.deactivate();
    stompClient = null;
  }

  stompClient = new Client({
    brokerURL: 'ws://localhost:8080/ws/websocket',
    reconnectDelay: 5000,

    onConnect: () => {
      console.log('✅ WS connected');
      if (setConnected) setConnected(true);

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
      if (setConnected) setConnected(false);
    },

    onStompError: (frame) => {
      console.error('WS STOMP error:', frame);
      if (setConnected) setConnected(false);
    },
  });

  stompClient.activate();
  return stompClient;
};
// Subscribe kênh chat của 1 chuyến
export const subscribeChat = (tripId, onChatMessage) => {
  if (!stompClient?.connected) {
    console.warn('WS not connected, cannot subscribe chat');
    return;
  }
  const topic = `/topic/chat/${tripId}`;
  if (subscriptions[topic]) return; // đã subscribe rồi
  subscriptions[topic] = stompClient.subscribe(topic, (msg) => {
    try { onChatMessage(JSON.parse(msg.body)); }
    catch (e) { console.error('Chat parse error', e); }
  });
  console.log('SUBSCRIBE CHAT:', topic);
};

export const unsubscribeChat = (tripId) => {
  const topic = `/topic/chat/${tripId}`;
  if (subscriptions[topic]) {
    subscriptions[topic].unsubscribe();
    delete subscriptions[topic];
  }
};

export const disconnectWS = () => {
  Object.values(subscriptions).forEach(s => s?.unsubscribe());
  Object.keys(subscriptions).forEach(k => delete subscriptions[k]);
  if (stompClient) {
    stompClient.deactivate();
    stompClient = null;
  }
};