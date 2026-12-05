import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { getSocket } from '../utils/socket';

function IconSend() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
      <path d="M4 12l16-8-6 16-2.5-6.5L4 12z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export default function AdminChat() {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const bottomRef = useRef(null);
  const activeIdRef = useRef(null);
  activeIdRef.current = activeId;

  // ⚠️ Đổi 'adminToken' cho khớp với key thật sự bạn dùng khi lưu token sau khi
  // đăng nhập ở POST /api/admin/login (trang admin login của bạn set key này).
  const token = localStorage.getItem('adminToken');

  // Tải danh sách hội thoại + kết nối socket admin 1 lần
  useEffect(() => {
    const socket = getSocket(token);
    socket.connect();

    axios
      .get('http://localhost:5000/api/admin/chat/conversations', {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => setConversations(res.data))
      .catch((err) => console.error(err));

    socket.on('conversation_updated', (updated) => {
      setConversations((prev) => {
        const others = prev.filter((c) => c._id !== updated._id);
        return [updated, ...others].sort(
          (a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt)
        );
      });
    });

    socket.on('new_message', (msg) => {
      if (msg.conversation === activeIdRef.current) {
        setMessages((prev) => [...prev, msg]);
      }
    });

    return () => {
      socket.off('conversation_updated');
      socket.off('new_message');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const openConversation = async (conv) => {
    setActiveId(conv._id);
    setMessages([]);

    const socket = getSocket();
    socket.emit('join_conversation', conv._id);

    try {
      const res = await axios.get(
        `http://localhost:5000/api/admin/chat/conversations/${conv._id}/messages`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessages(res.data);

      await axios.patch(
        `http://localhost:5000/api/admin/chat/conversations/${conv._id}/read`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setConversations((prev) =>
        prev.map((c) => (c._id === conv._id ? { ...c, unreadByAdmin: 0 } : c))
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleSend = () => {
    const content = text.trim();
    if (!content || !activeId) return;

    const socket = getSocket();
    socket.emit('send_message', { conversationId: activeId, content }, (ack) => {
      if (!ack?.ok) console.error(ack?.error || 'Gửi thất bại');
    });
    setText('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const activeConversation = conversations.find((c) => c._id === activeId);

  return (
    <div
      style={{
        display: 'flex',
        height: '100vh',
        background: '#0A1628',
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      }}
    >
      {/* Sidebar danh sách hội thoại */}
      <div
        style={{
          width: '300px',
          flexShrink: 0,
          borderRight: '1px solid rgba(255,255,255,0.08)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ padding: '20px 18px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <div style={{ color: '#fff', fontSize: '17px', fontWeight: 600 }}>Hỗ trợ khách hàng</div>
          <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '12.5px', marginTop: '3px' }}>
            {conversations.length} hội thoại
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {conversations.map((conv) => {
            const active = conv._id === activeId;
            return (
              <button
                key={conv._id}
                onClick={() => openConversation(conv)}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '14px 18px',
                  background: active ? 'rgba(201,168,76,0.1)' : 'transparent',
                  borderLeft: active ? '3px solid #C9A84C' : '3px solid transparent',
                  border: 'none',
                  borderBottom: '1px solid rgba(255,255,255,0.05)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: '#fff', fontSize: '13.5px', fontWeight: 600 }}>
                    {conv.userName}
                  </span>
                  {conv.unreadByAdmin > 0 && (
                    <span
                      style={{
                        background: '#EF4444',
                        color: '#fff',
                        fontSize: '10.5px',
                        borderRadius: '999px',
                        minWidth: '16px',
                        height: '16px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0 5px',
                      }}
                    >
                      {conv.unreadByAdmin}
                    </span>
                  )}
                </div>
                <span
                  style={{
                    color: 'rgba(255,255,255,0.45)',
                    fontSize: '12px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {conv.lastMessage || 'Chưa có tin nhắn'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Khung chat */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {!activeConversation ? (
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'rgba(255,255,255,0.35)',
              fontSize: '14px',
            }}
          >
            Chọn một hội thoại để bắt đầu trả lời
          </div>
        ) : (
          <>
            <div
              style={{
                padding: '18px 22px',
                borderBottom: '1px solid rgba(255,255,255,0.08)',
                color: '#fff',
                fontSize: '15px',
                fontWeight: 600,
              }}
            >
              {activeConversation.userName}
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {messages.map((m) => {
                const isAdmin = m.sender === 'admin';
                return (
                  <div key={m._id} style={{ alignSelf: isAdmin ? 'flex-end' : 'flex-start', maxWidth: '60%' }}>
                    {!isAdmin && (
                      <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', marginBottom: '3px' }}>
                        {m.senderName}
                      </div>
                    )}
                    <div
                      style={{
                        background: isAdmin ? 'linear-gradient(135deg,#C9A84C,#E8C97A)' : 'rgba(255,255,255,0.08)',
                        color: isAdmin ? '#0A1628' : '#fff',
                        padding: '10px 14px',
                        borderRadius: isAdmin ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                        fontSize: '13.5px',
                        lineHeight: 1.45,
                      }}
                    >
                      {m.content}
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <div style={{ display: 'flex', gap: '10px', padding: '16px 20px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Nhập phản hồi..."
                rows={1}
                style={{
                  flex: 1,
                  resize: 'none',
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '10px',
                  color: '#fff',
                  padding: '11px 14px',
                  fontSize: '13.5px',
                  outline: 'none',
                  fontFamily: 'inherit',
                }}
              />
              <button
                onClick={handleSend}
                disabled={!text.trim()}
                style={{
                  background: text.trim() ? 'linear-gradient(135deg,#C9A84C,#E8C97A)' : 'rgba(201,168,76,0.25)',
                  border: 'none',
                  borderRadius: '10px',
                  width: '44px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#0A1628',
                  cursor: text.trim() ? 'pointer' : 'not-allowed',
                }}
              >
                <IconSend />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}