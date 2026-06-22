import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bot, Send, X } from 'lucide-react';
import { chatService } from '../services/chatService.js';
import { TOKEN_KEY } from '../services/api.js';

const GREEN = '#6F9F6B';

function formatTime(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

/** Only numeric segments after /videos/ are video IDs (excludes /videos/upload, etc.). */
function parseVideoId(pathname) {
  const match = pathname.match(/^\/videos\/(\d+)/);
  return match?.[1] ?? null;
}

export function FloatingChatbot() {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [sessionKey, setSessionKey] = useState('');
  const [loadingSession, setLoadingSession] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const bottomRef = useRef(null);
  const token = localStorage.getItem(TOKEN_KEY);
  const videoId = useMemo(() => parseVideoId(location.pathname), [location.pathname]);
  const nextSessionKey = useMemo(() => (videoId ? `video:${videoId}` : 'general'), [videoId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  useEffect(() => {
    if (!isOpen) return;
    const shouldReset = sessionKey !== nextSessionKey;
    if (!sessionId || shouldReset) {
      setSessionId(null);
      setSessionKey(nextSessionKey);
      setMessages([]);
    }
  }, [isOpen, nextSessionKey, sessionId, sessionKey]);

  const openChat = async () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (!nextOpen || loadingSession) return;

    if (!token) {
      setMessages([
        {
          id: 'guest-welcome',
          role: 'assistant',
          content: 'Hi! Please sign in to use QuickStudy AI Assistant.',
          createdAt: new Date(),
        },
      ]);
      return;
    }

    if (sessionId && sessionKey === nextSessionKey) return;

    setLoadingSession(true);
    try {
      const { sessionId: sid } = await chatService.start(videoId || null);
      setSessionId(sid);
      setSessionKey(nextSessionKey);
      setMessages([
        {
          id: `welcome-${sid}`,
          role: 'assistant',
          content: "Hi! I'm your QuickStudy AI Assistant.\nHow can I help you today?",
          createdAt: new Date(),
        },
      ]);
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not start assistant';
      toast.error(typeof msg === 'string' ? msg : 'Could not start assistant');
      setMessages([
        {
          id: 'welcome-fallback',
          role: 'assistant',
          content: "Hi! I'm your QuickStudy AI Assistant.\nHow can I help you today?",
          createdAt: new Date(),
        },
      ]);
    } finally {
      setLoadingSession(false);
    }
  };

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || isTyping || loadingSession || !sessionId) return;
    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date(),
    };
    setInput('');
    setMessages((prev) => [...prev, userMsg]);
    setIsTyping(true);
    try {
      const { reply } = await chatService.sendMessage(sessionId, text);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: reply || 'I did not get a response. Please try again.',
          createdAt: new Date(),
        },
      ]);
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not send message';
      toast.error(typeof msg === 'string' ? msg : 'Could not send message');
      setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
      setInput(text);
    } finally {
      setIsTyping(false);
    }
  };

  const hideOnPages = ['/login', '/signup'];
  if (hideOnPages.includes(location.pathname)) {
    return null;
  }

  return (
    <>
      {isOpen ? (
        <section
          className="fixed z-[9999] overflow-hidden rounded-t-2xl rounded-b-xl border border-slate-200 bg-white shadow-2xl"
          style={{ width: '380px', height: '500px', right: '24px', bottom: '96px' }}
        >
          <header className="flex items-center justify-between px-4 py-3 text-white" style={{ backgroundColor: GREEN }}>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5" />
                <p className="truncate text-sm font-semibold">QuickStudy AI Assistant</p>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-white/95">
                <span className="h-2 w-2 rounded-full bg-emerald-300" />
                Online
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-md p-1 transition hover:bg-white/15"
              aria-label="Close assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="flex h-[calc(500px-64px)] flex-col">
            <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3">
              {messages.map((m) => {
                const isUser = m.role === 'user';
                return (
                  <div key={m.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[82%] ${isUser ? 'text-right' : ''}`}>
                      <div
                        className={[
                          'rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm',
                          isUser ? 'rounded-br-md text-white' : 'rounded-bl-md bg-slate-200 text-slate-800',
                        ].join(' ')}
                        style={isUser ? { backgroundColor: GREEN } : undefined}
                      >
                        {m.content}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">{formatTime(m.createdAt)}</p>
                    </div>
                  </div>
                );
              })}

              {loadingSession || isTyping ? (
                <div className="flex justify-start">
                  <div className="rounded-2xl rounded-bl-md bg-slate-200 px-3.5 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-slate-500 [animation-delay:-0.3s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-slate-500 [animation-delay:-0.15s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-slate-500" />
                    </div>
                  </div>
                </div>
              ) : null}

              <div ref={bottomRef} />
            </div>

            <div className="border-t border-slate-200 bg-white p-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder="Ask me anything..."
                  disabled={!sessionId || loadingSession || isTyping}
                  className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 outline-none transition focus:border-[#6F9F6B] focus:ring-2 focus:ring-[#6F9F6B]/20 disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={sendMessage}
                  disabled={!input.trim() || !sessionId || loadingSession || isTyping}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-white shadow-md transition hover:brightness-95 disabled:opacity-50"
                  style={{ backgroundColor: GREEN }}
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <button
        type="button"
        onClick={openChat}
        className="fixed z-[9999] flex h-[60px] w-[60px] items-center justify-center rounded-full text-white shadow-lg transition-transform duration-200 hover:scale-105 hover:brightness-90"
        style={{ right: '24px', bottom: '24px', backgroundColor: GREEN }}
        aria-label="Open AI assistant"
      >
        <Bot className="h-7 w-7" />
      </button>
    </>
  );
}
