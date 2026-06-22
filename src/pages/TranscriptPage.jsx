import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Search } from 'lucide-react';
import { transcriptService } from '../services/transcriptService.js';
import { videoService } from '../services/videoService.js';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import { pickVideoTitle } from '../utils/quizNormalize.js';

const GREEN = '#6F9F6B';

function formatDateTime(dateString) {
  if (dateString == null || dateString === '') return '—';
  // Keep original timezone offset from backend; browser renders local time.
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function pickTranscriptBody(data) {
  if (!data || typeof data !== 'object') return '';
  return String(data.transcript_text ?? data.text ?? data.transcript ?? '').trim();
}

function pickLanguage(data) {
  if (!data || typeof data !== 'object') return '—';
  const lang = data.language_detected ?? data.language ?? data.detected_language;
  if (lang == null || lang === '') return '—';
  return String(lang);
}

function pickGeneratedAt(transcript, video) {
  const t =
    transcript?.generated_at ??
    transcript?.created_at ??
    transcript?.updated_at ??
    transcript?.createdAt;
  if (t) return t;
  return video?.created_at ?? video?.uploaded_at ?? null;
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function splitParagraphs(text) {
  const t = String(text ?? '').trim();
  if (!t) return [];
  const blocks = t.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);
  if (blocks.length > 1) return blocks;
  return t.split(/\n/).map((line) => line.trim()).filter(Boolean);
}

function HighlightedText({ text, query }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  try {
    const re = new RegExp(`(${escapeRegExp(q)})`, 'gi');
    const parts = String(text).split(re);
    return (
      <>
        {parts.map((part, i) =>
          i % 2 === 1 ? (
            <mark key={i} className="rounded bg-amber-200/90 px-0.5 text-slate-900">
              {part}
            </mark>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </>
    );
  } catch {
    return <>{text}</>;
  }
}

export function TranscriptPage() {
  const { videoId } = useParams();
  const [loading, setLoading] = useState(true);
  const [video, setVideo] = useState(null);
  const [transcript, setTranscript] = useState(null);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    if (!videoId) return;
    setLoading(true);
    setError(null);
    try {
      const v = await videoService.getById(videoId);
      setVideo(v);
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not load video';
      const message = typeof msg === 'string' ? msg : 'Could not load video';
      setError(message);
      toast.error(message);
      setVideo(null);
      setTranscript(null);
      return;
    }
    try {
      const tr = await transcriptService.get(videoId);
      setTranscript(tr);
    } catch (err) {
      const status = err.response?.status;
      if (status === 404) {
        setTranscript(null);
      } else {
        const msg =
          err.response?.data?.detail ??
          err.response?.data?.message ??
          err.message ??
          'Could not load transcript';
        const message = typeof msg === 'string' ? msg : 'Could not load transcript';
        toast.error(message);
        setTranscript(null);
      }
    } finally {
      setLoading(false);
    }
  }, [videoId]);

  useEffect(() => {
    load();
  }, [load]);

  const title = pickVideoTitle(video);
  const fullText = pickTranscriptBody(transcript);
  const languageRaw = pickLanguage(transcript);
  const languageBadge = languageRaw === '—' ? 'Unknown' : languageRaw;
  const generatedLabel = formatDateTime(pickGeneratedAt(transcript, video));

  const wordCount = useMemo(() => {
    if (!fullText) return 0;
    return fullText.trim().split(/\s+/).filter(Boolean).length;
  }, [fullText]);

  const paragraphs = useMemo(() => splitParagraphs(fullText), [fullText]);

  const filteredParagraphs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return paragraphs;
    return paragraphs.filter((p) => p.toLowerCase().includes(q));
  }, [paragraphs, search]);

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#F5F5F5] font-inter">
      <DashboardTopNav />

      <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
            <div
              className="h-12 w-12 animate-spin rounded-full border-2 border-slate-200 border-t-[#6F9F6B]"
              role="status"
              aria-label="Loading"
            />
            <p className="text-sm text-slate-600">Loading transcript…</p>
          </div>
        ) : error ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-red-100 bg-white p-8 text-center shadow-sm">
            <p className="text-sm font-medium text-red-700">{error}</p>
            <button
              type="button"
              onClick={load}
              className="mt-4 rounded-xl px-4 py-2 text-sm font-semibold text-white"
              style={{ backgroundColor: GREEN }}
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <header className="mb-8">
              <Link
                to={`/videos/${videoId}`}
                className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-[#6F9F6B]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Video
              </Link>
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                    {title} - Transcript
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">Generated {generatedLabel}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                    {languageBadge}
                  </span>
                </div>
              </div>
            </header>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)] sm:p-8">
                <h2 className="text-lg font-bold text-slate-900">Full Transcript</h2>
                <div className="relative mt-4">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search within transcript…"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6F9F6B] focus:outline-none focus:ring-2 focus:ring-[#6F9F6B]/25"
                    aria-label="Search transcript"
                  />
                </div>
                <div className="prose prose-slate mt-6 max-w-none">
                  {fullText ? (
                    <div className="space-y-5 text-[15px] leading-[1.75] text-slate-800">
                      {filteredParagraphs.length === 0 ? (
                        <p className="text-slate-500">No paragraphs match your search.</p>
                      ) : (
                        filteredParagraphs.map((para, idx) => (
                          <p key={idx} className="text-justify">
                            <HighlightedText text={para} query={search} />
                          </p>
                        ))
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">No transcript text available yet.</p>
                  )}
                </div>
              </div>

              <aside className="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
                <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)]">
                  <h3 className="text-base font-bold text-slate-900">Continue Learning</h3>
                  <div className="mt-4 flex flex-col gap-3">
                    <Link
                      to={`/videos/${videoId}/summary`}
                      className="flex w-full items-center justify-center rounded-xl py-2.5 text-sm font-bold text-white shadow-sm transition hover:brightness-95"
                      style={{ backgroundColor: GREEN }}
                    >
                      View Summary →
                    </Link>
                    <Link
                      to={`/videos/${videoId}/quiz`}
                      className="flex w-full items-center justify-center rounded-xl border-2 border-slate-200 bg-white py-2.5 text-sm font-bold text-slate-800 shadow-sm transition hover:border-[#6F9F6B]/40 hover:text-[#6F9F6B]"
                    >
                      Take Quiz →
                    </Link>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)]">
                  <h3 className="text-base font-bold text-slate-900">Transcript Info</h3>
                  <dl className="mt-4 space-y-3 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt className="text-slate-500">Language</dt>
                      <dd className="font-medium text-slate-900">{languageRaw}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-slate-500">Word count</dt>
                      <dd className="font-medium tabular-nums text-slate-900">{wordCount.toLocaleString()}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-slate-500">Generated</dt>
                      <dd className="text-right font-medium text-slate-900">{generatedLabel}</dd>
                    </div>
                  </dl>
                </div>

                <div
                  className="rounded-2xl p-6 text-white shadow-md"
                  style={{ backgroundColor: GREEN }}
                >
                  <h3 className="text-base font-bold">💡 Pro Tip</h3>
                  <p className="mt-3 text-sm leading-relaxed text-white/95">
                    Read the transcript to understand the lecture before taking the quiz.
                  </p>
                </div>
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
