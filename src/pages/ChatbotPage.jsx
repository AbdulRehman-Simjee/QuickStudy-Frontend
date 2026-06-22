import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Bot, Send } from 'lucide-react';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import { videoService } from '../services/videoService.js';
import { chatService } from '../services/chatService.js';

const GREEN = '#6F9F6B';

const WELCOME_TEXT =
  "Hi! I'm your QuickStudy AI Assistant. I'm here to help you understand this lecture better. Ask me anything!";

const QUICK_QUESTIONS = [
  'Summarize this lecture',
  'What are the key concepts?',
  'Create a study plan',
  'Explain the main topic',
];

function storageKey(videoId) {
  return `qs_chat_sessions_${videoId}`;
}

function loadStoredSessions(videoId) {
  try {
    const raw = localStorage.getItem(storageKey(videoId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
}
}

function saveSessions(videoId, sessions) {
  try {
    localStorage.setItem(storageKey(videoId), JSON.stringify(sessions.slice(0, 25)));
  } catch {
    /* ignore quota */
  }
}

function upsertSession(videoId, { sessionId, preview, date }) {
  const list = loadStoredSessions(videoId).filter((s) => s.sessionId !== sessionId);
  list.unshift({
    sessionId,
    preview: preview || 'New chat',
    date: date ?? new Date().toISOString(),
  });
  saveSessions(videoId, list);
  return list;
}

function formatMsgTime(d) {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function formatSessionDate(dateString) {
  try {
    // Parse backend UTC ISO string directly; this renders in local timezone.
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function ChatbotPage() {
  const { videoId } = useParams();
  const [videoTitle, setVideoTitle] = useState('Video');
  const [sessionId, setSessionId] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loadingSession, setLoadingSession] = useState(false);
  const [sending, setSending] = useState(false);
  const [startingNew, setStartingNew] = useState(false);

  const scrollRef = useRef(null);
  const bottomRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, sending, scrollToBottom]);

  const welcomeMessage = useMemo(
    () => ({
      id: 'welcome',
      role: 'assistant',
      content: WELCOME_TEXT,
      createdAt: new Date(),
      isWelcome: true,
    }),
    []
  );

  const bootstrap = useCallback(
    async (signal) => {
      if (!videoId) return;
      setLoadingSession(true);
      try {
        const video = await videoService.getById(videoId);
        if (signal?.aborted) return;
        setVideoTitle(video?.title ?? video?.name ?? video?.video_title ?? 'Video');

        const { sessionId: sid } = await chatService.start(videoId);
        if (signal?.aborted) return;
        setSessionId(sid);

        let hist = [];
        try {
          hist = await chatService.getHistory(sid);
        } catch (e) {
          const msg =
            e.response?.data?.detail ?? e.response?.data?.message ?? e.message ?? 'Could not load history';
          toast.error(typeof msg === 'string' ? msg : 'Could not load history');
        }
        if (signal?.aborted) return;

        const withIds = hist.map((m, i) => ({
          ...m,
          id: m.id ?? `m-${i}`,
          createdAt: m.createdAt instanceof Date ? m.createdAt : new Date(m.createdAt ?? Date.now()),
        }));

        if (withIds.length === 0) {
          setMessages([welcomeMessage]);
        } else {
          setMessages(withIds);
        }

        const preview =
          withIds.find((m) => m.role === 'user')?.content?.slice(0, 80) || 'New chat';
        const list = upsertSession(videoId, { sessionId: sid, preview });
        setSessions(list);
      } catch (err) {
        if (signal?.aborted) return;
        const msg =
          err.response?.data?.detail ??
          err.response?.data?.message ??
          err.message ??
          'Could not start chat';
        toast.error(typeof msg === 'string' ? msg : 'Could not start chat');
        setMessages([welcomeMessage]);
      } finally {
        if (!signal?.aborted) setLoadingSession(false);
      }
    },
    [videoId, welcomeMessage]
  );

  useEffect(() => {
    if (!videoId) return undefined;
    const ac = new AbortController();
    setSessions(loadStoredSessions(videoId));
    bootstrap(ac.signal);
    return () => ac.abort();
  }, [videoId, bootstrap]);

  const handleSend = async (textOverride) => {
    const raw = textOverride != null ? String(textOverride) : input;
    const text = raw.trim();
    if (!videoId || !sessionId || !text || sending) return;

    setInput('');
    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date(),
    };
    setMessages((prev) => [...prev.filter((m) => !m.isWelcome), userMsg]);

    setSending(true);
    try {
      const { reply } = await chatService.sendMessage(sessionId, text);
      const assistantMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: reply || '—',
        createdAt: new Date(),
      };
      setMessages((prev) => [...prev, assistantMsg]);

      upsertSession(videoId, {
        sessionId,
        preview: text.slice(0, 80),
        date: new Date().toISOString(),
      });
      setSessions(loadStoredSessions(videoId));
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
      setSending(false);
    }
  };

  const handleNewChat = async () => {
    if (!videoId || startingNew) return;
    setStartingNew(true);
    try {
      const { sessionId: sid } = await chatService.start(videoId);
      setSessionId(sid);
      setMessages([welcomeMessage]);
      upsertSession(videoId, { sessionId: sid, preview: 'New chat' });
      setSessions(loadStoredSessions(videoId));
      toast.success('Started new chat');
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not start chat';
      toast.error(typeof msg === 'string' ? msg : 'Could not start chat');
    } finally {
      setStartingNew(false);
    }
  };

  const openSession = async (sid) => {
    if (!videoId || sid === sessionId || loadingSession) return;
    setLoadingSession(true);
    setSessionId(sid);
    setMessages([]);
    try {
      const hist = await chatService.getHistory(sid);
      const withIds = hist.map((m, i) => ({
        ...m,
        id: m.id ?? `m-${i}`,
        createdAt: m.createdAt instanceof Date ? m.createdAt : new Date(m.createdAt ?? Date.now()),
      }));
      setMessages(withIds.length ? withIds : [welcomeMessage]);
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not load chat';
      toast.error(typeof msg === 'string' ? msg : 'Could not load chat');
    } finally {
      setLoadingSession(false);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!videoId) {
    return (
      <div className="min-h-screen min-h-[100dvh] bg-[#F5F5F5] font-inter">
        <DashboardTopNav />
        <main className="mx-auto max-w-lg px-4 py-16 text-center">
          <p className="text-slate-700">Open the assistant from a video to chat in context.</p>
          <Link
            to="/dashboard"
            className="mt-6 inline-block font-semibold text-[#6F9F6B] hover:underline"
          >
            Back to Dashboard
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#F5F5F5] font-inter">
      <DashboardTopNav />

      <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-6 lg:flex-row lg:items-stretch lg:gap-8 lg:px-8 lg:py-8">
        {/* Left sidebar */}
        <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-[300px] xl:w-[320px]">
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Chatting about:</p>
            <p className="mt-2 line-clamp-3 text-base font-bold leading-snug text-slate-900">{videoTitle}</p>
            <Link
              to={`/videos/${videoId}`}
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#6F9F6B] transition hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to video
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)]">
            <h2 className="text-sm font-bold text-slate-900">Quick Questions</h2>
            <ul className="mt-3 space-y-2">
              {QUICK_QUESTIONS.map((q) => (
                <li key={q}>
                  <button
                    type="button"
                    onClick={() => setInput(q)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-sm font-medium text-slate-800 transition hover:border-[#6F9F6B]/50 hover:bg-emerald-50/50"
                  >
                    {q}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)]">
            <h2 className="text-sm font-bold text-slate-900">Chat History</h2>
            {sessions.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No previous sessions yet.</p>
            ) : (
              <ul className="mt-3 max-h-[240px] space-y-2 overflow-y-auto pr-1">
                {sessions.map((s) => (
                  <li key={s.sessionId}>
                    <button
                      type="button"
                      onClick={() => openSession(s.sessionId)}
                      disabled={loadingSession}
                      className={[
                        'w-full rounded-xl border px-3 py-2.5 text-left text-sm transition',
                        s.sessionId === sessionId
                          ? 'border-[#6F9F6B] bg-emerald-50/80'
                          : 'border-slate-100 bg-slate-50/80 hover:border-slate-200',
                      ].join(' ')}
                    >
                      <p className="text-xs font-medium text-slate-500">{formatSessionDate(s.date)}</p>
                      <p className="mt-0.5 line-clamp-2 text-slate-800">{s.preview}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        {/* Main chat */}
        <section className="flex min-h-[70vh] min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-[0_4px_24px_-4px_rgba(15,23,42,0.1)]">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white shadow-sm"
                style={{ backgroundColor: GREEN }}
              >
                <Bot className="h-6 w-6" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <p className="truncate font-bold text-slate-900">QuickStudy AI Assistant</p>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                  <span className="text-xs font-medium text-emerald-700">Online</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleNewChat}
              disabled={startingNew || loadingSession}
              className="shrink-0 rounded-xl border-2 border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
            >
              {startingNew ? 'Starting…' : 'New Chat'}
            </button>
          </div>

          <div
            ref={scrollRef}
            className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#F5F5F5] px-4 py-5 sm:px-6"
          >
            {loadingSession && messages.length === 0 ? (
              <div className="flex min-h-[200px] items-center justify-center py-12">
                <div
                  className="h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-[#6F9F6B]"
                  aria-label="Loading"
                />
              </div>
            ) : (
              messages.map((m) => {
                const isUser = m.role === 'user';
                return (
                  <div
                    key={m.id}
                    className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                  >
                    {!isUser ? (
                      <div
                        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
                        style={{ backgroundColor: GREEN }}
                      >
                        <Bot className="h-4 w-4" />
                      </div>
                    ) : (
                      <div className="w-9 shrink-0" aria-hidden />
                    )}
                    <div className={`max-w-[85%] sm:max-w-[75%] ${isUser ? 'text-right' : ''}`}>
                      <div
                        className={[
                          'inline-block rounded-2xl px-4 py-3 text-left text-sm leading-relaxed shadow-sm',
                          isUser ? 'rounded-br-md text-white' : 'rounded-bl-md bg-slate-100 text-slate-800',
                        ].join(' ')}
                        style={isUser ? { backgroundColor: GREEN } : undefined}
                      >
                        {m.content}
                      </div>
                      <p className={`mt-1 text-[11px] text-slate-500 ${isUser ? 'text-right' : 'text-left'}`}>
                        {formatMsgTime(m.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}

            {sending ? (
              <div className="flex gap-3">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: GREEN }}
                >
                  <Bot className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3">
                  <span className="sr-only">Assistant is typing</span>
                  <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.3s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" />
                </div>
              </div>
            ) : null}

            <div ref={bottomRef} />
          </div>

          <div className="shrink-0 border-t border-slate-100 bg-white p-4 sm:p-5">
            <div className="flex gap-2 sm:gap-3">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Ask anything about this lecture..."
                disabled={sending || loadingSession || !sessionId}
                className="min-h-[48px] flex-1 rounded-xl border-2 border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6F9F6B] focus:outline-none focus:ring-2 focus:ring-[#6F9F6B]/20 disabled:opacity-60"
                aria-label="Message"
              />
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={sending || loadingSession || !sessionId || !input.trim()}
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white shadow-md transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 sm:h-auto sm:w-auto sm:px-6"
                style={{ backgroundColor: GREEN }}
                aria-label="Send"
              >
                <Send className="h-5 w-5 sm:mr-2" />
                <span className="hidden font-bold sm:inline">Send</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
