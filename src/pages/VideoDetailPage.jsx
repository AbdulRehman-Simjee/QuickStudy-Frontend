import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Bot,
  Check,
  CreditCard,
  FileText,
  HelpCircle,
  Layers,
  Loader2,
  Pencil,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { API_BASE_URL, api } from '../services/api.js';
import { videoService } from '../services/videoService.js';
import { resultsService } from '../services/resultsService.js';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { pickVideoTitle } from '../utils/quizNormalize.js';

const GREEN = '#6F9F6B';

/** Poll until all steps succeed, any step reports API failure, or max duration (no fake failures on timeout). */
const POLL_INTERVAL_MS = 5000;
const MAX_POLL_MS = 60 * 60 * 1000; // 20 minutes

/**
 * Status line while generating — follows completed steps (local-time, API-driven failed only).
 */
function getProcessingPhaseMessage(steps) {
  if (!steps) return 'Processing…';
  const vals = Object.values(steps);
  if (vals.every((s) => s === 'done')) return '';
  if (vals.some((s) => s === 'failed')) {
    return 'A step reported failed — see status below.';
  }
  if (steps.audio !== 'done') return 'Extracting audio…';
  if (steps.transcript !== 'done') return 'Transcribing audio…';
  if (steps.summary !== 'done') return 'Generating summary…';
  if (steps.mcq !== 'done') return 'Creating quiz questions…';
  if (steps.short !== 'done') return 'Creating short questions…';
  if (steps.flashcards !== 'done') return 'Creating flashcards…';
  return 'Processing…';
}

function formatDate(dateString) {
  if (dateString == null || dateString === '') return '—';
  // Parse UTC ISO timestamp directly and display in local timezone.
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function normalizeVideoStatus(video) {
  const s = String(video?.status ?? video?.processing_status ?? video?.state ?? '').toLowerCase();
  if (['done', 'completed', 'ready', 'processed', 'success'].includes(s)) return 'done';
  if (['processing', 'running', 'pending', 'in_progress'].includes(s)) return 'processing';
  return 'uploaded';
}

function pickVideoSrc(video, videoId) {
  if (!video || typeof video !== 'object') return '';
  const filename = video.filename ?? video.file_name ?? null;
  if (!filename) return '';
  const clean = String(filename).split(/[\\/]/).pop();
  return `${API_BASE_URL}/uploads/videos/${clean}`;
}

function pickUploadDate(video) {
  if (!video || typeof video !== 'object') return null;
  return (
    video.created_at ??
    video.uploaded_at ??
    video.upload_date ??
    video.createdAt ??
    null
  );
}

function normalizeStage(raw) {
  const s = String(raw ?? '').toLowerCase().trim();
  if (['done', 'completed', 'ready', 'processed', 'success'].includes(s)) return 'done';
  // Only treat explicit failure tokens from the API as failed (never infer from timeout).
  if (['failed', 'error'].includes(s)) return 'failed';
  if (['processing', 'running', 'in_progress', 'queued'].includes(s)) return 'loading';
  if (['pending'].includes(s)) return 'pending';
  return 'pending';
}

function normalizeCount(value) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function getStepStates(video) {
  const mcqCount = normalizeCount(video?.mcq_count);
  const shortCount = normalizeCount(video?.short_questions_count);
  const flashcardsCount = normalizeCount(video?.flashcards_count);
  return {
    audio: normalizeStage(video?.audio_status),
    transcript: normalizeStage(video?.transcript_status),
    summary: normalizeStage(video?.summary_status),
    mcq: mcqCount > 0 ? 'done' : normalizeStage(video?.mcq_status),
    short: shortCount > 0 ? 'done' : normalizeStage(video?.short_questions_status),
    flashcards: flashcardsCount > 0 ? 'done' : normalizeStage(video?.flashcards_status),
  };
}

export function VideoDetailPage() {
  const { videoId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isPro = useMemo(() => {
    if (String(user?.plan ?? '').toLowerCase() === 'pro') return true;
    try {
      const raw = localStorage.getItem('quickstudy_user');
      const u = raw ? JSON.parse(raw) : null;
      return String(u?.plan ?? '').toLowerCase() === 'pro';
    } catch {
      return false;
    }
  }, [user]);
  const [video, setVideo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [hasMcqAttempts, setHasMcqAttempts] = useState(false);
  const [regenMcq, setRegenMcq] = useState(false);
  const [regenFlashcards, setRegenFlashcards] = useState(false);
  const [regenShort, setRegenShort] = useState(false);
  const [steps, setSteps] = useState({
    audio: 'pending',
    transcript: 'pending',
    summary: 'pending',
    mcq: 'pending',
    short: 'pending',
    flashcards: 'pending',
  });

  const base = `/videos/${videoId ?? ''}`;

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!videoId) return;
    if (!silent) setLoading(true);
    try {
      const [v, resultsRaw] = await Promise.all([
        videoService.getById(videoId),
        resultsService.get(videoId).catch(() => null),
      ]);
      setVideo(v);
      setTitleInput(pickVideoTitle(v));
      setSteps(getStepStates(v));
      const mcqItems = resultsRaw?.mcq_attempts?.items;
      const totalQuestions = Number(resultsRaw?.mcq_attempts?.total_questions ?? 0);
      setHasMcqAttempts((Array.isArray(mcqItems) && mcqItems.length > 0) || totalQuestions > 0);
    } catch (err) {
      const msg =
        err.response?.data?.detail ?? err.response?.data?.message ?? err.message ?? 'Could not load video';
      toast.error(typeof msg === 'string' ? msg : 'Could not load video');
      setVideo(null);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [videoId]);

  useEffect(() => {
    load();
  }, [load]);

  const title = pickVideoTitle(video);
  const status = normalizeVideoStatus(video);
  const uploadDate = formatDate(pickUploadDate(video));
  const videoSrc = pickVideoSrc(video, videoId);

  const statusBadgeClass = useMemo(() => {
    if (status === 'done') return 'bg-emerald-100 text-emerald-800 ring-emerald-200';
    if (status === 'processing') return 'bg-amber-100 text-amber-900 ring-amber-200';
    return 'bg-slate-100 text-slate-700 ring-slate-200';
  }, [status]);

  const statusLabel = status === 'done' ? 'Done' : status === 'processing' ? 'Processing' : 'Uploaded';

  const pipelineRows = useMemo(() => ([
    { key: 'audio', emoji: '🎵', label: 'Audio Extraction', state: steps.audio },
    { key: 'transcript', emoji: '📝', label: 'Transcription', state: steps.transcript },
    { key: 'summary', emoji: '📄', label: 'Summary', state: steps.summary },
    { key: 'mcq', emoji: '❓', label: 'MCQ Generation', state: steps.mcq },
    { key: 'short', emoji: '✍️', label: 'Short Questions', state: steps.short },
    { key: 'flashcards', emoji: '🃏', label: 'Flashcards', state: steps.flashcards },
  ]), [steps]);

  const doneCount = useMemo(
    () => Object.values(steps).filter((s) => s === 'done').length,
    [steps]
  );
  const allDone = doneCount === 6;

  const hasStepFailed = useMemo(
    () => Object.values(steps).some((s) => s === 'failed'),
    [steps]
  );

  const processingPhaseMessage = useMemo(() => getProcessingPhaseMessage(steps), [steps]);

  const errMessage = (err) => {
    const d = err.response?.data?.detail;
    if (typeof d === 'string') return d;
    if (Array.isArray(d) && d[0]?.msg) return d.map((x) => x.msg).join(' ');
    return err.response?.data?.message ?? err.message ?? 'Request failed';
  };

  const generateAll = async () => {
    if (!videoId || generating) return;
    setGenerating(true);
    setProgressPct(doneCount * 16.6667);
    setSteps((prev) => ({
      ...prev,
      audio: prev.audio === 'done' ? 'done' : 'loading',
      transcript: prev.transcript === 'done' ? 'done' : 'loading',
      summary: prev.summary === 'done' ? 'done' : 'loading',
      mcq: prev.mcq === 'done' ? 'done' : 'loading',
      short: prev.short === 'done' ? 'done' : 'loading',
      flashcards: prev.flashcards === 'done' ? 'done' : 'loading',
    }));

    try {
      await videoService.processAll(videoId);

      const startedAt = Date.now();
      let finalVideo = null;
      let timedOut = false;

      while (true) {
        const v = await videoService.getById(videoId);
        finalVideo = v;
        setVideo(v);
        const next = getStepStates(v);
        setSteps(next);
        const nextDoneCount = Object.values(next).filter((s) => s === 'done').length;
        setProgressPct((nextDoneCount / 6) * 100);

        const allComplete = nextDoneCount === 6;
        const anyFailed = Object.values(next).some((s) => s === 'failed');
        if (allComplete || anyFailed) break;

        if (Date.now() - startedAt >= MAX_POLL_MS) {
          timedOut = true;
          break;
        }

        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      }

      await load({ silent: true });

      const terminalStates = getStepStates(finalVideo ?? {});
      if (timedOut) {
        toast(
          'Still processing — longer videos can take 10–15 minutes. Refresh this page in a bit to see the latest status.',
          { duration: 8000 }
        );
      } else if (Object.values(terminalStates).every((s) => s === 'done')) {
        setProgressPct(100);
        toast.success('🎉 All content generated successfully!');
      } else if (Object.values(terminalStates).some((s) => s === 'failed')) {
        toast.error('Processing finished with one or more failed steps.');
      }
    } catch (err) {
      toast.error(typeof errMessage(err) === 'string' ? errMessage(err) : 'Processing failed');
    } finally {
      setGenerating(false);
    }
  };

  const submitRename = async () => {
    if (!videoId) return;
    const next = titleInput.trim();
    if (!next) {
      toast.error('Title cannot be empty');
      return;
    }
    setRenaming(true);
    try {
      await videoService.rename(videoId, next);
      toast.success('Video renamed');
      setEditingTitle(false);
      await load({ silent: true });
    } catch (err) {
      toast.error(typeof errMessage(err) === 'string' ? errMessage(err) : 'Could not rename video');
    } finally {
      setRenaming(false);
    }
  };

  const handleRegenerateMcq = async () => {
    if (!videoId || regenMcq) return;
    setRegenMcq(true);
    try {
      await api.post(`/quiz/generate/mcq/${videoId}`);
      toast.success('New quiz ready');
      navigate(`${base}/quiz`);
    } catch (err) {
      toast.error(typeof errMessage(err) === 'string' ? errMessage(err) : 'Could not regenerate quiz');
    } finally {
      setRegenMcq(false);
    }
  };

  const handleRegenerateFlashcards = async () => {
    if (!videoId || regenFlashcards) return;
    setRegenFlashcards(true);
    try {
      await api.post(`/quiz/generate/flashcards/${videoId}`);
      toast.success('Flashcards regenerated');
      window.location.reload();
    } catch (err) {
      toast.error(
        typeof errMessage(err) === 'string' ? errMessage(err) : 'Could not regenerate flashcards'
      );
    } finally {
      setRegenFlashcards(false);
    }
  };

  const handleRegenerateShort = async () => {
    if (!videoId || regenShort) return;
    setRegenShort(true);
    try {
      await api.post(`/quiz/generate/short/${videoId}`);
      toast.success('Short questions regenerated');
      window.location.reload();
    } catch (err) {
      toast.error(
        typeof errMessage(err) === 'string' ? errMessage(err) : 'Could not regenerate short questions'
      );
    } finally {
      setRegenShort(false);
    }
  };

  const deleteVideo = async () => {
    if (!videoId || deleting) return;
    const ok = window.confirm(
      'Are you sure you want to delete this video?\nThis will delete all related data.'
    );
    if (!ok) return;
    setDeleting(true);
    try {
      await videoService.remove(videoId);
      toast.success('Video deleted');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(typeof errMessage(err) === 'string' ? errMessage(err) : 'Could not delete video');
    } finally {
      setDeleting(false);
    }
  };

  const transcriptReady = steps.transcript === 'done';
  const summaryReady = steps.summary === 'done';
  const mcqCount = normalizeCount(video?.mcq_count);
  const shortCount = normalizeCount(video?.short_questions_count);
  const flashcardsCount = normalizeCount(video?.flashcards_count);
  const quizReady = steps.mcq === 'done';
  const flashcardsReady = steps.flashcards === 'done';

  const regenOutlineClass =
    'inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#6F9F6B] bg-white px-4 py-2 text-xs font-semibold text-[#6F9F6B] transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60';

  const contentCards = [
    {
      id: 'transcript',
      title: 'View Transcript',
      action: 'View Transcript',
      desc: `Status: ${video?.transcript_status ?? 'pending'}`,
      to: `${base}/transcript`,
      icon: FileText,
      enabled: transcriptReady,
    },
    {
      id: 'summary',
      title: 'View Summary',
      action: 'View Summary',
      desc: `Status: ${video?.summary_status ?? 'pending'}`,
      to: `${base}/summary`,
      icon: Layers,
      enabled: summaryReady,
    },
    {
      id: 'quiz',
      title: 'Take Quiz',
      desc: `${mcqCount} MCQs ready`,
      icon: HelpCircle,
      enabled: hasMcqAttempts || quizReady,
      variant: 'mcq',
    },
    {
      id: 'short',
      title: 'Short Questions',
      action: 'Start Short Questions',
      desc: `${shortCount} short questions ready`,
      to: `${base}/short-questions`,
      icon: FileText,
      enabled: steps.short === 'done',
      variant: 'short',
    },
    {
      id: 'flashcards',
      title: 'Study Flashcards',
      action: 'Study Flashcards',
      desc: `${flashcardsCount} cards ready`,
      to: `${base}/flashcards`,
      icon: CreditCard,
      enabled: flashcardsReady,
      variant: 'flashcards',
    },
    {
      id: 'chatbot',
      title: 'AI Chatbot',
      action: 'Open Chatbot',
      desc: 'Ask questions about this video’s content.',
      to: `${base}/chatbot`,
      icon: Bot,
      enabled: true,
    },
  ];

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
            <p className="text-sm text-slate-600">Loading video…</p>
          </div>
        ) : (
          <>
            <header className="mb-8">
              <Link
                to="/dashboard"
                className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-[#6F9F6B]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Dashboard
              </Link>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {editingTitle ? (
                      <>
                        <input
                          type="text"
                          value={titleInput}
                          onChange={(e) => setTitleInput(e.target.value)}
                          className="w-full max-w-[520px] rounded-xl border border-slate-300 px-3 py-2 text-lg font-bold text-slate-900 focus:border-[#6F9F6B] focus:outline-none focus:ring-2 focus:ring-[#6F9F6B]/20 sm:text-2xl"
                        />
                        <button
                          type="button"
                          onClick={submitRename}
                          disabled={renaming}
                          className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
                          style={{ backgroundColor: GREEN }}
                        >
                          <Save className="h-3.5 w-3.5" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTitle(false);
                            setTitleInput(title);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
                        <button
                          type="button"
                          onClick={() => setEditingTitle(true)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
                          aria-label="Rename video"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">Uploaded {uploadDate}</p>
                </div>
                
              </div>
            </header>

            <section className="mb-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
                <div className="overflow-hidden rounded-xl bg-slate-900">
                  <video
                    controls
                    src={videoSrc}
                    poster="/favicon.png"
                    preload="metadata"
                    className="aspect-video w-full rounded-xl bg-black object-contain"
                  >
                    <track kind="captions" />
                  </video>
                </div>
                <dl className="mt-5 space-y-3 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Title</dt>
                    <dd className="max-w-[60%] truncate text-right font-medium text-slate-900">{title}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Upload date</dt>
                    <dd className="font-medium text-slate-900">{uploadDate}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Status</dt>
                    <dd className="font-medium text-slate-900">{statusLabel}</dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
                <h2 className="text-lg font-bold text-slate-900">AI Processing Status</h2>
                {generating ? (
                  <div className="mt-4 space-y-2">
                    <div className="mb-1.5 flex items-start justify-between gap-2 text-sm font-semibold text-slate-700">
                      <span className="min-w-0 leading-snug">
                        {allDone ? '✅ All Done!' : processingPhaseMessage || 'Processing…'}
                      </span>
                      <span className="shrink-0 tabular-nums">{Math.round(progressPct)}%</span>
                    </div>
                    {!allDone && !hasStepFailed ? (
                      <p className="text-xs font-medium leading-relaxed text-slate-600">
                        Processing longer videos may take 10-15 minutes. Please wait…
                      </p>
                    ) : null}
                    <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full transition-all duration-700 ease-out"
                        style={{ width: `${Math.max(0, Math.min(100, progressPct))}%`, backgroundColor: GREEN }}
                      />
                    </div>
                  </div>
                ) : null}
                <ul className="mt-5 space-y-4">
                  {pipelineRows.map((row) => (
                    <li key={row.key} className="flex items-center gap-3">
                      <span className="text-lg leading-none" aria-hidden>
                        {row.emoji}
                      </span>
                      <span className="min-w-0 flex-1 text-sm font-medium text-slate-800">{row.label}</span>
                      {row.state === 'done' ? (
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                          <Check className="h-4 w-4" strokeWidth={3} />
                        </span>
                      ) : row.state === 'failed' ? (
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-red-50 text-red-600">
                          <X className="h-4 w-4" strokeWidth={3} />
                        </span>
                      ) : row.state === 'loading' ? (
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-[#6F9F6B]">
                          <Loader2 className="h-4 w-4 animate-spin" />
                        </span>
                      ) : (
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                          <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={generating || !videoId}
                  onClick={generateAll}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white shadow-md transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
                  style={{ backgroundColor: GREEN }}
                >
                  {generating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Processing…
                    </>
                  ) : (
                    'Generate All'
                  )}
                </button>
                <button
                  type="button"
                  onClick={deleteVideo}
                  disabled={deleting}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-red-300 bg-white py-3 text-sm font-bold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                >
                  <Trash2 className="h-4 w-4" />
                  {deleting ? 'Deleting…' : 'Delete Video'}
                </button>
              </div>
            </section>

            <section>
              <h2 className="mb-4 text-lg font-bold text-slate-900">Continue learning</h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {contentCards.map((card) => {
                  const { title: cardTitle, desc, icon: Icon, enabled } = card;
                  const variant = card.variant;
                  return (
                    <div
                      key={card.id}
                      className="flex flex-col rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)]"
                    >
                      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#6F9F6B]/10">
                        <Icon className="h-5 w-5 text-[#6F9F6B]" />
                      </div>
                      <h3 className="text-base font-bold text-slate-900">{cardTitle}</h3>
                      <p className="mt-1 flex-1 text-sm leading-relaxed text-slate-600">{desc}</p>
                      {variant === 'mcq' ? (
                        enabled ? (
                          <div className="mt-4 flex flex-col gap-2">
                            {hasMcqAttempts ? (
                              <>
                                <Link
                                  to={`${base}/results`}
                                  className="inline-flex w-full items-center justify-center rounded-xl py-2.5 text-sm font-bold text-white transition hover:brightness-95"
                                  style={{ backgroundColor: GREEN }}
                                >
                                  View Results
                                </Link>
                                <Link
                                  to={`${base}/quiz`}
                                  className="inline-flex w-full items-center justify-center rounded-xl border-2 border-[#6F9F6B] bg-white py-2.5 text-sm font-bold text-[#6F9F6B] transition hover:bg-emerald-50"
                                >
                                  Retake Quiz
                                </Link>
                              </>
                            ) : (
                              <Link
                                to={`${base}/quiz`}
                                className="inline-flex w-full items-center justify-center rounded-xl py-2.5 text-sm font-bold text-white transition hover:brightness-95"
                                style={{ backgroundColor: GREEN }}
                              >
                                Take Quiz
                              </Link>
                            )}
                            {isPro && quizReady ? (
                              <button
                                type="button"
                                disabled={regenMcq}
                                onClick={handleRegenerateMcq}
                                className={regenOutlineClass}
                              >
                                {regenMcq ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    Regenerating…
                                  </>
                                ) : (
                                  '🔄 Regenerate'
                                )}
                              </button>
                            ) : null}
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className="mt-4 inline-flex w-full cursor-not-allowed items-center justify-center rounded-xl bg-slate-200 py-2.5 text-sm font-bold text-slate-500"
                          >
                            Take Quiz
                          </button>
                        )
                      ) : variant === 'flashcards' ? (
                        enabled ? (
                          <div className="mt-4 flex flex-col gap-2">
                            <Link
                              to={card.to}
                              className="inline-flex w-full items-center justify-center rounded-xl py-2.5 text-sm font-bold text-white transition hover:brightness-95"
                              style={{ backgroundColor: GREEN }}
                            >
                              {card.action}
                            </Link>
                            {isPro ? (
                              <button
                                type="button"
                                disabled={regenFlashcards}
                                onClick={handleRegenerateFlashcards}
                                className={regenOutlineClass}
                              >
                                {regenFlashcards ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    Regenerating…
                                  </>
                                ) : (
                                  '🔄 Regenerate'
                                )}
                              </button>
                            ) : null}
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className="mt-4 inline-flex w-full cursor-not-allowed items-center justify-center rounded-xl bg-slate-200 py-2.5 text-sm font-bold text-slate-500"
                          >
                            {card.action}
                          </button>
                        )
                      ) : variant === 'short' ? (
                        enabled ? (
                          <div className="mt-4 flex flex-col gap-2">
                            <Link
                              to={card.to}
                              className="inline-flex w-full items-center justify-center rounded-xl py-2.5 text-sm font-bold text-white transition hover:brightness-95"
                              style={{ backgroundColor: GREEN }}
                            >
                              {card.action}
                            </Link>
                            {isPro ? (
                              <button
                                type="button"
                                disabled={regenShort}
                                onClick={handleRegenerateShort}
                                className={regenOutlineClass}
                              >
                                {regenShort ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    Regenerating…
                                  </>
                                ) : (
                                  '🔄 Regenerate'
                                )}
                              </button>
                            ) : null}
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className="mt-4 inline-flex w-full cursor-not-allowed items-center justify-center rounded-xl bg-slate-200 py-2.5 text-sm font-bold text-slate-500"
                          >
                            {card.action}
                          </button>
                        )
                      ) : enabled ? (
                        <Link
                          to={card.to}
                          className="mt-4 inline-flex w-full items-center justify-center rounded-xl py-2.5 text-sm font-bold text-white transition hover:brightness-95"
                          style={{ backgroundColor: GREEN }}
                        >
                          {card.action}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="mt-4 inline-flex w-full cursor-not-allowed items-center justify-center rounded-xl bg-slate-200 py-2.5 text-sm font-bold text-slate-500"
                        >
                          {card.action}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
