import { useState, useEffect, useRef } from 'react';
import { chatApi } from '../services/api';
import { subscribeChat } from '../services/ws';

export default function ChatPanel({ tripId, currentUserId, isOpen, onClose, onUnread }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  // Load lịch sử khi mở
  useEffect(() => {
    if (!tripId || !isOpen) return;
    setLoading(true);
    chatApi.getHistory(tripId)
      .then(res => {
        const data = res.data.result ?? res.data.data ?? [];
        setMessages(data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [tripId, isOpen]);

  // Subscribe WebSocket chat
  useEffect(() => {
    if (!tripId) return;

    const subscription = subscribeChat(tripId, (msg) => {

        setMessages(prev => {

        // Tránh duplicate message
        const exists = prev.some(m => {
            if (msg.id && m.id) {
            return m.id === msg.id;
            }

            return (
            m.senderId === msg.senderId &&
            m.content === msg.content &&
            m.sentAt === msg.sentAt
            );
        });

        if (exists) {
            return prev;
        }

        return [...prev, msg];
        });

        // Nếu chat đang đóng -> tăng unread
        if (!isOpen && msg.senderId !== currentUserId) {
        onUnread?.();
        }
    });

    return () => {
        subscription?.unsubscribe();
    };
    }, [tripId, isOpen, currentUserId, onUnread]);

  // Auto scroll xuống cuối
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  // Focus input khi mở
  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 100);
  }, [isOpen]);

  const handleSend = async () => {
    const content = input.trim();
    if (!content || sending || !tripId) return;
    setSending(true);
    setInput('');
    try {
      await chatApi.send(tripId, content);
      // Message sẽ đến qua WebSocket broadcast, không cần add thủ công
    } catch (err) {
      alert(err.response?.data?.message || 'Gửi thất bại');
      setInput(content); // hoàn lại nếu lỗi
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const formatTime = (sentAt) => {
    if (!sentAt) return '';
    const d = new Date(sentAt);
    return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center p-4 bg-black/30"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm flex flex-col overflow-hidden"
        style={{ height: '70vh', maxHeight: '600px' }}>

        {/* Header */}
        <div className="bg-orange-500 px-4 py-3 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xl">💬</span>
            <div>
              <p className="text-white font-bold text-sm">Chat chuyến đi</p>
              <p className="text-orange-100 text-xs">Mã: ...{tripId?.slice(-8)}</p>
            </div>
          </div>
          <button onClick={onClose}
            className="text-white hover:text-orange-200 text-xl font-bold w-8 h-8 flex items-center justify-center rounded-full hover:bg-orange-600 transition">
            ×
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
          {loading && (
            <div className="text-center text-gray-400 text-sm py-4">⏳ Đang tải...</div>
          )}
          {!loading && messages.length === 0 && (
            <div className="text-center py-8">
              <p className="text-3xl mb-2">👋</p>
              <p className="text-gray-400 text-sm">Bắt đầu cuộc trò chuyện!</p>
              <p className="text-gray-300 text-xs mt-1">Trao đổi với {currentUserId ? 'tài xế' : 'hành khách'}</p>
            </div>
          )}

          {messages.map((msg, i) => {
            const isMine = msg.senderId === currentUserId;
            const prevMsg = messages[i - 1];
            const showName = !prevMsg || prevMsg.senderId !== msg.senderId;

            return (
              <div key={msg.id || i} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                {showName && !isMine && (
                  <p className="text-xs text-gray-400 mb-1 px-1">
                    {msg.senderRole === 'DRIVER' ? '🚗' : '👤'} {msg.senderName}
                  </p>
                )}
                <div className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed
                  ${isMine
                    ? 'bg-orange-500 text-white rounded-br-sm'
                    : 'bg-white text-gray-800 rounded-bl-sm shadow-sm border border-gray-100'}`}>
                  <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                </div>
                <p className={`text-xs mt-1 px-1 ${isMine ? 'text-gray-400' : 'text-gray-300'}`}>
                  {formatTime(msg.sentAt)}
                </p>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="p-3 bg-white border-t border-gray-100 flex-shrink-0">
          <div className="flex gap-2 items-end">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Nhập tin nhắn... (Enter để gửi)"
              rows={1}
              className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-orange-400 resize-none max-h-24"
              style={{ minHeight: '42px' }}
              onInput={(e) => {
                e.target.style.height = 'auto';
                e.target.style.height = Math.min(e.target.scrollHeight, 96) + 'px';
              }}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || sending}
              className="w-10 h-10 bg-orange-500 hover:bg-orange-600 disabled:opacity-40 text-white rounded-xl flex items-center justify-center transition flex-shrink-0">
              {sending
                ? <span className="text-xs animate-spin">⏳</span>
                : <span className="text-base">➤</span>}
            </button>
          </div>
          <p className="text-xs text-gray-300 mt-1.5 text-center">Enter để gửi · Shift+Enter xuống dòng</p>
        </div>
      </div>
    </div>
  );
}