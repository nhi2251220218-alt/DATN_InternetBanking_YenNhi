import { useCallback, useEffect, useRef, useState } from 'react';
import axios from '../api/axios'; // baseURL http://localhost:5000/api + tự gắn token khách hàng
import { getSocket } from '../utils/socket';
import { useAuth } from '../context/AuthContext';

const MAX_LENGTH = 2000; // khớp với giới hạn ở backend (services/chatService.js)
const ACK_TIMEOUT_MS = 8000;
const TYPING_SAFETY_MS = 45000;

const QUICK_QUESTIONS = [
  'Làm sao để chuyển tiền?',
  'Tôi quên mật khẩu đăng nhập',
  'Hạn mức chuyển khoản mỗi ngày là bao nhiêu?',
  'Cách xuất sao kê giao dịch',
];

function IconChat() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path
        d="M4 6a2 2 0 012-2h12a2 2 0 012 2v9a2 2 0 01-2 2H9l-4 3v-3H6a2 2 0 01-2-2V6z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconClose() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconSend() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
      <path d="M4 12l16-8-6 16-2.5-6.5L4 12z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

// Tin nhắn của phía hỗ trợ (AI hoặc nhân viên) hiển thị bên trái
function isSupportMessage(message) {
  const sender = String(message?.sender || '').toLowerCase();
  return sender === 'admin' || sender === 'ai' || sender === 'assistant';
}

function getMessageLabel(message) {
  const sender = String(message?.sender || '').toLowerCase();
  if (sender === 'ai' || sender === 'assistant') return 'Trợ lý AI';
  if (sender === 'admin') return `${message.senderName || 'Nhân viên'} · Nhân viên hỗ trợ`;
  return 'Bạn';
}

function formatTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

// Chỉ báo "Trợ lý AI đang trả lời..." dạng 3 chấm nhấp nháy
function TypingIndicator() {
  return (
    <div style={{ alignSelf: 'flex-start', maxWidth: '78%' }} data-testid="chat-typing">
      <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: '11px', marginBottom: '3px' }}>Trợ lý AI</div>
      <div
        style={{
          background: 'rgba(255,255,255,0.08)',
          padding: '11px 15px',
          borderRadius: '14px 14px 14px 4px',
          display: 'flex',
          gap: '4px',
          alignItems: 'center',
        }}
      >
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.55)',
              animation: `chatTypingDot 1.2s ease-in-out ${i * 0.15}s infinite`,
            }}
          />
        ))}
        <style>{`
          @keyframes chatTypingDot {
            0%, 60%, 100% { opacity: 0.3; transform: translateY(0); }
            30% { opacity: 1; transform: translateY(-2px); }
          }
        `}</style>
      </div>
    </div>
  );
}

// Gửi qua socket và chờ ack; quá thời gian thì báo lỗi để chuyển sang REST
function emitWithAck(socket, event, payload, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
    socket.emit(event, payload, (ack) => {
      clearTimeout(timer);
      resolve(ack);
    });
  });
}

export default function ChatWidget() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [unread, setUnread] = useState(0);
  const [connected, setConnected] = useState(false);
  const [aiTyping, setAiTyping] = useState(false);
  const [status, setStatus] = useState({ aiEnabled: true, needsHuman: false });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const bottomRef = useRef(null);
  const textareaRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const openRef = useRef(open); // listener socket luôn đọc được giá trị "open" mới nhất
  const conversationIdRef = useRef(null);

  useEffect(() => {
    openRef.current = open;
    if (open) setUnread(0);
  }, [open]);

  const markRead = useCallback(() => {
    const id = conversationIdRef.current;
    if (!id) return;
    axios.patch(`/chat/conversations/${id}/read`).catch(() => {});
  }, []);

  const stopTyping = useCallback(() => {
    setAiTyping(false);
    clearTimeout(typingTimeoutRef.current);
  }, []);

  // Thiết lập hội thoại + kết nối socket khi có người dùng đăng nhập
  useEffect(() => {
    if (!user) return undefined;
    const token = localStorage.getItem('token');
    if (!token) return undefined;

    let cancelled = false; // component unmount trước khi request xong -> không đăng ký listener nữa
    const socket = getSocket(token);
    setMessages([]);
    setConversation(null);
    setLoadError(false);

    const joinRoom = () => {
      const id = conversationIdRef.current;
      if (id) socket.emit('join_conversation', id, () => {});
    };

    const handleConnect = () => {
      setConnected(true);
      joinRoom(); // vào lại phòng sau mỗi lần (re)connect, nếu không sẽ không nhận được tin mới
    };
    const handleDisconnect = () => setConnected(false);

    const handleNewMessage = (msg) => {
      if (String(msg.conversation) !== conversationIdRef.current) return;
      setMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
      if (isSupportMessage(msg)) {
        if (msg.sender === 'ai') stopTyping();
        if (openRef.current) markRead();
        else setUnread((prev) => prev + 1);
      }
    };

    const handleTyping = ({ conversationId }) => {
      if (conversationId !== conversationIdRef.current) return;
      setAiTyping(true);
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => setAiTyping(false), TYPING_SAFETY_MS);
    };

    const handleTypingStop = ({ conversationId }) => {
      if (conversationId !== conversationIdRef.current) return;
      stopTyping();
    };

    const handleStatus = (payload) => {
      if (payload?.conversationId !== conversationIdRef.current) return;
      setStatus({ aiEnabled: payload.aiEnabled, needsHuman: payload.needsHuman });
      if (!payload.aiEnabled || payload.needsHuman) stopTyping();
    };

    async function setup() {
      try {
        const res = await axios.get('/chat/conversations/me');
        if (cancelled) return;
        const conv = res.data;
        conversationIdRef.current = conv._id;
        setConversation(conv);
        setStatus({ aiEnabled: conv.aiEnabled !== false, needsHuman: Boolean(conv.needsHuman) });
        setUnread(openRef.current ? 0 : conv.unreadByUser || 0);

        const historyRes = await axios.get(`/chat/conversations/${conv._id}/messages`);
        if (cancelled) return;
        setMessages(historyRes.data);

        socket.on('connect', handleConnect);
        socket.on('disconnect', handleDisconnect);
        socket.on('new_message', handleNewMessage);
        socket.on('ai_typing', handleTyping);
        socket.on('ai_typing_stop', handleTypingStop);
        socket.on('conversation_status', handleStatus);

        // Socket có thể đã được Navbar kết nối từ trước -> sự kiện 'connect' đã qua,
        // nên phải đọc trạng thái hiện tại thay vì chờ sự kiện (lỗi "Đang kết nối lại..." mãi).
        if (socket.connected) handleConnect();
        else socket.connect();
      } catch (err) {
        if (cancelled) return;
        console.error('Không thể khởi tạo chat:', err);
        setLoadError(true);
      }
    }

    setup();

    return () => {
      cancelled = true;
      // Chỉ gỡ đúng listener của widget này, không đụng tới listener của Navbar/trang khác
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('new_message', handleNewMessage);
      socket.off('ai_typing', handleTyping);
      socket.off('ai_typing_stop', handleTypingStop);
      socket.off('conversation_status', handleStatus);
      clearTimeout(typingTimeoutRef.current);
      conversationIdRef.current = null;
    };
  }, [user, reloadKey, markRead, stopTyping]);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, aiTyping]);

  // Tự giãn chiều cao ô nhập theo nội dung (tối đa ~4 dòng)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
  }, [text, open]);

  const handleOpen = () => {
    setOpen(true);
    setUnread(0);
    markRead();
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const sendContent = async (raw) => {
    const content = String(raw || '').trim();
    if (!content || !conversation || sending) return;
    if (content.length > MAX_LENGTH) {
      setError(`Tin nhắn quá dài (tối đa ${MAX_LENGTH} ký tự)`);
      return;
    }

    setSending(true);
    setError('');
    const socket = getSocket();
    try {
      let message;
      if (socket.connected) {
        try {
          const ack = await emitWithAck(socket, 'send_message', { conversationId: conversation._id, content }, ACK_TIMEOUT_MS);
          if (!ack?.ok) throw Object.assign(new Error(ack?.error || 'Gửi tin nhắn thất bại'), { fromServer: true });
          message = ack.message;
        } catch (err) {
          if (err.fromServer) throw err;
          // Socket không phản hồi kịp -> gửi dự phòng qua REST
          const res = await axios.post(`/chat/conversations/${conversation._id}/messages`, { content });
          message = res.data;
        }
      } else {
        const res = await axios.post(`/chat/conversations/${conversation._id}/messages`, { content });
        message = res.data;
      }
      if (message?._id) {
        setMessages((prev) => (prev.some((m) => m._id === message._id) ? prev : [...prev, message]));
      }
      setText('');
    } catch (err) {
      setError(err.response?.data?.msg || err.message || 'Gửi tin nhắn thất bại, vui lòng thử lại');
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleSend = () => sendContent(text);

  const handleKeyDown = (e) => {
    // isComposing: đang gõ dấu tiếng Việt bằng bộ gõ (IME) thì Enter chưa được gửi
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!user) return null;

  const tooLong = text.trim().length > MAX_LENGTH;
  const canSend = Boolean(text.trim()) && !tooLong && !sending && Boolean(conversation);
  const waitingHuman = status.needsHuman;
  const humanMode = !status.aiEnabled;

  let subtitle = connected ? 'Trợ lý AI · Trực tuyến' : 'Đang kết nối lại...';
  if (connected && waitingHuman) subtitle = 'Đang chờ nhân viên hỗ trợ';
  else if (connected && humanMode) subtitle = 'Nhân viên hỗ trợ đang trò chuyện';

  return (
    <>
      {/* Nút nổi */}
      {!open && (
        <button
          type="button"
          id="chat-widget-toggle"
          onClick={handleOpen}
          style={{
            position: 'fixed',
            right: '24px',
            bottom: '24px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            background: '#0A1628',
            border: '1px solid rgba(201,168,76,0.4)',
            borderRadius: '999px',
            padding: '13px 20px',
            color: '#E8C97A',
            fontSize: '14px',
            fontWeight: 600,
            cursor: 'pointer',
            boxShadow: '0 12px 30px rgba(0,0,0,0.35)',
            zIndex: 1000,
          }}
        >
          <IconChat />
          Hỗ trợ trực tuyến
          {unread > 0 && (
            <span
              data-testid="chat-unread"
              style={{
                background: '#EF4444',
                color: '#fff',
                borderRadius: '999px',
                minWidth: '18px',
                height: '18px',
                fontSize: '11px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0 5px',
              }}
            >
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </button>
      )}

      {/* Cửa sổ chat */}
      {open && (
        <div
          id="chat-widget"
          style={{
            position: 'fixed',
            right: '24px',
            bottom: '24px',
            width: '360px',
            maxWidth: 'calc(100vw - 32px)',
            height: '520px',
            maxHeight: 'calc(100vh - 48px)',
            background: '#0F2138',
            border: '1px solid rgba(201,168,76,0.25)',
            borderRadius: '16px',
            boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            zIndex: 1000,
          }}
        >
          {/* Header */}
          <div
            style={{
              background: 'linear-gradient(135deg,#0A1628,#173355)',
              padding: '14px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid rgba(201,168,76,0.2)',
            }}
          >
            <div>
              <div style={{ color: '#fff', fontSize: '14.5px', fontWeight: 600 }}>Hỗ trợ trực tuyến</div>
              <div
                style={{
                  color: connected ? (waitingHuman ? '#FBBF24' : '#4ADE80') : 'rgba(255,255,255,0.4)',
                  fontSize: '11.5px',
                  marginTop: '2px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: connected ? (waitingHuman ? '#FBBF24' : '#4ADE80') : 'rgba(255,255,255,0.3)',
                  }}
                />
                {subtitle}
              </div>
            </div>
            <button
              type="button"
              aria-label="Đóng khung chat"
              onClick={() => setOpen(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'rgba(255,255,255,0.6)',
                cursor: 'pointer',
                padding: '4px',
              }}
            >
              <IconClose />
            </button>
          </div>

          {waitingHuman && (
            <div
              data-testid="chat-waiting-human"
              style={{
                background: 'rgba(251,191,36,0.12)',
                borderBottom: '1px solid rgba(251,191,36,0.25)',
                color: '#FDE68A',
                fontSize: '12px',
                padding: '8px 14px',
                lineHeight: 1.4,
              }}
            >
              Yêu cầu của bạn đã được chuyển tới nhân viên hỗ trợ. Bạn có thể nhắn thêm thông tin, nhân viên sẽ phản hồi sớm.
            </div>
          )}

          {/* Danh sách tin nhắn */}
          <div
            id="chat-messages"
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            {loadError && (
              <div style={{ color: '#FCA5A5', fontSize: '13px', textAlign: 'center', marginTop: '20px' }}>
                Không tải được cuộc trò chuyện.{' '}
                <button
                  type="button"
                  onClick={() => setReloadKey((k) => k + 1)}
                  style={{ background: 'none', border: 'none', color: '#E8C97A', textDecoration: 'underline', cursor: 'pointer', fontSize: '13px' }}
                >
                  Thử lại
                </button>
              </div>
            )}

            {!loadError && messages.length === 0 && !aiTyping && (
              <div style={{ marginTop: '12px' }}>
                <div style={{ color: 'rgba(255,255,255,0.75)', fontSize: '13px', lineHeight: 1.5, marginBottom: '12px' }}>
                  Xin chào {user?.fullName || 'bạn'}! Tôi là trợ lý AI, có thể giúp bạn về cách sử dụng ứng dụng. Bạn có thể chọn nhanh một câu hỏi:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {QUICK_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendContent(q)}
                      disabled={!conversation || sending}
                      style={{
                        textAlign: 'left',
                        background: 'rgba(201,168,76,0.08)',
                        border: '1px solid rgba(201,168,76,0.3)',
                        color: '#E8C97A',
                        borderRadius: '10px',
                        padding: '8px 12px',
                        fontSize: '12.5px',
                        cursor: conversation && !sending ? 'pointer' : 'not-allowed',
                      }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => {
              const isMe = !isSupportMessage(m);
              return (
                <div
                  key={m._id}
                  className={`chat-msg chat-msg-${m.sender}`}
                  style={{ alignSelf: isMe ? 'flex-end' : 'flex-start', maxWidth: '80%' }}
                >
                  <div
                    style={{
                      color: 'rgba(255,255,255,0.55)',
                      fontSize: '11px',
                      marginBottom: '3px',
                      textAlign: isMe ? 'right' : 'left',
                    }}
                  >
                    {getMessageLabel(m)}
                    {m.createdAt && <span style={{ opacity: 0.7 }}> · {formatTime(m.createdAt)}</span>}
                  </div>
                  <div
                    style={{
                      background: isMe
                        ? 'linear-gradient(135deg,#C9A84C,#E8C97A)'
                        : m.sender === 'admin'
                          ? 'rgba(74,222,128,0.12)'
                          : 'rgba(255,255,255,0.08)',
                      border: m.sender === 'admin' ? '1px solid rgba(74,222,128,0.25)' : 'none',
                      color: isMe ? '#0A1628' : '#fff',
                      padding: '9px 13px',
                      borderRadius: isMe ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                      fontSize: '13.5px',
                      lineHeight: 1.45,
                      wordBreak: 'break-word',
                      whiteSpace: 'pre-wrap', // giữ xuống dòng / gạch đầu dòng trong câu trả lời của AI
                    }}
                  >
                    {m.content}
                  </div>
                </div>
              );
            })}
            {aiTyping && <TypingIndicator />}
            <div ref={bottomRef} />
          </div>

          {/* Ô nhập */}
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', padding: '10px 12px 12px' }}>
            {error && (
              <div data-testid="chat-error" style={{ color: '#FCA5A5', fontSize: '12px', marginBottom: '6px' }}>
                {error}
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px' }}>
              <textarea
                id="chat-input"
                ref={textareaRef}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (error) setError('');
                }}
                onKeyDown={handleKeyDown}
                placeholder={conversation ? 'Nhập tin nhắn... (Enter để gửi)' : 'Đang tải...'}
                disabled={!conversation}
                rows={1}
                style={{
                  flex: 1,
                  resize: 'none',
                  background: 'rgba(255,255,255,0.06)',
                  border: `1px solid ${tooLong ? '#F87171' : 'rgba(255,255,255,0.12)'}`,
                  borderRadius: '10px',
                  color: '#fff',
                  padding: '10px 12px',
                  fontSize: '13.5px',
                  outline: 'none',
                  maxHeight: '96px',
                  fontFamily: 'inherit',
                }}
              />
              <button
                type="button"
                id="chat-send"
                aria-label="Gửi tin nhắn"
                onClick={handleSend}
                disabled={!canSend}
                style={{
                  background: canSend ? 'linear-gradient(135deg,#C9A84C,#E8C97A)' : 'rgba(201,168,76,0.25)',
                  border: 'none',
                  borderRadius: '10px',
                  width: '38px',
                  height: '38px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#0A1628',
                  cursor: canSend ? 'pointer' : 'not-allowed',
                  flexShrink: 0,
                  opacity: sending ? 0.6 : 1,
                }}
              >
                <IconSend />
              </button>
            </div>
            {text.length > MAX_LENGTH * 0.8 && (
              <div style={{ color: tooLong ? '#FCA5A5' : 'rgba(255,255,255,0.4)', fontSize: '11px', textAlign: 'right', marginTop: '4px' }}>
                {text.trim().length}/{MAX_LENGTH}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}