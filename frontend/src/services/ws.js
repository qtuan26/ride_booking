import { Client } from '@stomp/stompjs';

let stompClient = null;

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

export const disconnectWS = () => {
  if (stompClient) {
    stompClient.deactivate();
    stompClient = null;
  }
};