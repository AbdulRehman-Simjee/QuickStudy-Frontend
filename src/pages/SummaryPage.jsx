import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Download,
  Lightbulb,
  Loader2,
  Search,
} from 'lucide-react';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import { videoService } from '../services/videoService.js';
import { summaryService } from '../services/summaryService.js';
import { downloadAuthenticatedFile } from '../utils/authDownload.js';

const GREEN = '#6F9F6B';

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

function formatDuration(seconds) {
  if (seconds == null || Number.isNaN(Number(seconds))) return null;
  const s = Math.max(0, Math.floor(Number(seconds)));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}h ${m}m ${r}s`;
  if (m > 0) return `${m}m ${r}s`;
  return `${r}s`;
}

function pickSummaryText(data) {
  if (!data || typeof data !== 'object') return '';
  return (
    data.summary_text ??
    data.summary ??
    data.text ??
    data.content ??
    data.body ??
    ''
  );
}

function extractTakeaways(fullText) {
  const text = String(fullText ?? '').trim();
  if (!text) return [];

  const bulletLines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l) => /^[-•*]\s+/.test(l) || /^\d+[.)]\s+/.test(l))
    .map((l) => l.replace(/^[-•*]\s+/, '').replace(/^\d+[.)]\s+/, ''));

  if (bulletLines.length >= 2) {
    return bulletLines.slice(0, 8);
  }

  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 24);
  if (sentences.length >= 2) {
    return sentences.slice(0, 6);
  }

  const chunks = text.split(/\n{2,}/).filter((c) => c.trim().length > 20);
  return chunks.slice(0, 5).map((c) => c.replace(/\s+/g, ' ').trim());
}

function pickVideoTitle(video) {
  if (!video || typeof video !== 'object') return 'Video';
  return video.title ?? video.name ?? video.video_title ?? 'Video';
}

function pickDurationSeconds(video) {
  if (!video || typeof video !== 'object') return null;
  return (
    video.duration_seconds ??
    video.duration ??
    video.length_seconds ??
    video.video_duration ??
    null
  );
}

export function SummaryPage() {
  const { videoId } = useParams();
  const [loading, setLoading] = useState(true);
  const [video, setVideo] = useState(null);
  const [summaryPayload, setSummaryPayload] = useState(null);
  /** @type {null | 'summary' | 'flashcards' | 'quiz'} */
  const [downloading, setDownloading] = useState(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    if (!videoId) return;
    setLoading(true);
    try {
      const [v, s] = await Promise.all([
        videoService.getById(videoId),
        summaryService.get(videoId),
      ]);
      setVideo(v);
      setSummaryPayload(s);
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not load summary';
      toast.error(typeof msg === 'string' ? msg : 'Could not load summary');
      setVideo(null);
      setSummaryPayload(null);
    } finally {
      setLoading(false);
    }
  }, [videoId]);

  useEffect(() => {
    load();
  }, [load]);

  const title = pickVideoTitle(video);
  const durationLabel = formatDuration(pickDurationSeconds(video));
  const summaryText = pickSummaryText(summaryPayload);
  const takeaways = useMemo(() => {
    const kt = summaryPayload?.key_takeaways ?? summaryPayload?.takeaways;
    if (Array.isArray(kt) && kt.length > 0) {
      return kt.slice(0, 10).map((x) => (typeof x === 'string' ? x : x?.text ?? String(x)));
    }
    return extractTakeaways(summaryText);
  }, [summaryText, summaryPayload]);

  const downloadPdf = useCallback(
    async (kind, path, baseName) => {
      if (!videoId || downloading) return;
      setDownloading(kind);
      try {
        await downloadAuthenticatedFile(path, `${baseName}-${videoId}.pdf`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Download failed';
        toast.error(msg);
      } finally {
        setDownloading(null);
      }
    },
    [videoId, downloading]
  );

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
            <p className="text-sm text-slate-600">Loading summary…</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
            <div className="min-w-0 space-y-8">
              <header>
                <Link
                  to={`/videos/${videoId}`}
                  className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-[#6F9F6B]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Video
                </Link>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {title}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                  <Clock className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>
                    {durationLabel ? (
                      <>Duration: {durationLabel}</>
                    ) : (
                      <>Duration not available</>
                    )}
                  </span>
                </div>
              </header>

              <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)] sm:p-8">
                <h2 className="text-lg font-bold text-slate-900">Summary</h2>
                <div className="relative mt-4">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search within summary…"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6F9F6B] focus:outline-none focus:ring-2 focus:ring-[#6F9F6B]/25"
                    aria-label="Search summary"
                  />
                </div>
                <div className="prose prose-slate mt-6 max-w-none">
                  <p className="whitespace-pre-wrap text-[15px] leading-7 text-slate-700 sm:text-base sm:leading-8">
                    {summaryText ? (
                      <HighlightedText text={summaryText} query={search} />
                    ) : (
                      'No summary text is available for this video yet.'
                    )}
                  </p>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)] sm:p-8">
                <h2 className="text-lg font-bold text-slate-900">Key Takeaways</h2>
                {takeaways.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">
                    Key points will appear here once the summary has enough structure to extract.
                  </p>
                ) : (
                  <ul className="mt-5 list-disc space-y-3 pl-5 text-[15px] leading-7 text-slate-700 marker:text-[#6F9F6B] sm:text-base sm:leading-8">
                    {takeaways.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <aside className="flex flex-col gap-6 lg:sticky lg:top-24">
              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
                <h3 className="text-base font-bold text-slate-900">Continue Learning</h3>
                <div className="mt-4 flex flex-col gap-3">
                  <Link
                    to={`/videos/${videoId}/quiz`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-95"
                    style={{ backgroundColor: GREEN }}
                  >
                    Take Quiz
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to={`/videos/${videoId}/flashcards`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-800 shadow-sm transition hover:border-[#6F9F6B]/40 hover:text-[#6F9F6B]"
                  >
                    Study Flashcards
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
                <h3 className="text-base font-bold text-slate-900">Study Materials</h3>
                <ul className="mt-4 space-y-3">
                  <li>
                    <button
                      type="button"
                      disabled={!videoId || downloading != null}
                      onClick={() =>
                        downloadPdf('summary', `/download/summary-pdf/${videoId}`, 'summary')
                      }
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2.5 text-left text-sm font-medium text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span>{downloading === 'summary' ? 'Downloading…' : 'Summary PDF'}</span>
                      {downloading === 'summary' ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#6F9F6B]" />
                      ) : (
                        <Download className="h-4 w-4 shrink-0 text-[#6F9F6B]" />
                      )}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      disabled={!videoId || downloading != null}
                      onClick={() =>
                        downloadPdf('flashcards', `/download/flashcards-pdf/${videoId}`, 'flashcards')
                      }
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2.5 text-left text-sm font-medium text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span>{downloading === 'flashcards' ? 'Downloading…' : 'Flashcards PDF'}</span>
                      {downloading === 'flashcards' ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#6F9F6B]" />
                      ) : (
                        <Download className="h-4 w-4 shrink-0 text-[#6F9F6B]" />
                      )}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      disabled={!videoId || downloading != null}
                      onClick={() => downloadPdf('quiz', `/download/quiz-pdf/${videoId}`, 'quiz')}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2.5 text-left text-sm font-medium text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span>{downloading === 'quiz' ? 'Downloading…' : 'Quiz Questions'}</span>
                      {downloading === 'quiz' ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#6F9F6B]" />
                      ) : (
                        <Download className="h-4 w-4 shrink-0 text-[#6F9F6B]" />
                      )}
                    </button>
                  </li>
                </ul>
              </div>

              <div
                className="rounded-2xl p-6 text-white shadow-lg"
                style={{ backgroundColor: GREEN }}
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
                    <Lightbulb className="h-5 w-5 text-white" strokeWidth={2} />
                  </div>
                  <div>
                    <h3 className="font-bold">Pro Tip</h3>
                    <p className="mt-2 text-sm leading-relaxed text-white/95">
                      Review the summary before taking the quiz to maximize your score!
                    </p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
