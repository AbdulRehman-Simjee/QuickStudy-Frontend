import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Check,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import { resultsService } from '../services/resultsService.js';

const GREEN = '#6F9F6B';

function badgeFromPct(pct) {
  if (pct == null || Number.isNaN(pct)) return '—';
  if (pct >= 90) return 'Excellent!';
  if (pct >= 75) return 'Great!';
  if (pct >= 60) return 'Good Job!';
  if (pct >= 40) return 'Keep going!';
  return 'Keep practicing';
}

function parseScoreText(scoreText) {
  const text = String(scoreText ?? '').trim();
  const match = text.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (!match) return { earned: 0, max: 0 };
  return { earned: Number(match[1]) || 0, max: Number(match[2]) || 0 };
}

function normalizeResultsPayload(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      title: 'Video',
      mcq: { earned: 0, max: 0, pct: 0, badge: '—', rows: [] },
      short: { earned: 0, max: 0, pct: 0, badge: '—', rows: [] },
    };
  }

  const title =
    raw.video_title ?? raw.title ?? raw.video?.title ?? raw.name ?? 'Video';

  const mcqBlock = raw.mcq_attempts ?? raw.mcq ?? raw.mcq_summary ?? raw.mcq_results ?? raw.mcqs ?? {};
  const parsedMcqText = parseScoreText(mcqBlock.total_score_text);
  const mcqEarned = Number(
    mcqBlock.total_correct ??
      mcqBlock.correct ??
      mcqBlock.score ??
      mcqBlock.earned ??
      mcqBlock.correct_count ??
      raw.mcq_correct ??
      parsedMcqText.earned ??
      0
  );
  const mcqMax = Number(
    mcqBlock.total_questions ??
      mcqBlock.total ??
      mcqBlock.max ??
      raw.mcq_total ??
      parsedMcqText.max ??
      0
  );
  let mcqPct = Number(
    mcqBlock.percentage ?? mcqBlock.percent ?? mcqBlock.score_pct ?? raw.mcq_percentage ?? NaN
  );
  if (Number.isNaN(mcqPct) && mcqMax > 0) {
    mcqPct = Math.round((mcqEarned / mcqMax) * 100);
  }
  if (Number.isNaN(mcqPct)) mcqPct = 0;

  const shortBlock =
    raw.short_question_attempts ?? raw.short ?? raw.short_summary ?? raw.short_results ?? {};
  const shortEarned = Number(
    shortBlock.score ??
      shortBlock.earned ??
      shortBlock.total_score ??
      shortBlock.points ??
      shortBlock.correct ??
      raw.short_score ??
      0
  );
  const shortMax = Number(
    shortBlock.total ??
      shortBlock.max ??
      shortBlock.max_points ??
      shortBlock.max_total_score ??
      raw.short_total ??
      0
  );
  let shortPct = Number(
    shortBlock.percentage ?? shortBlock.percent ?? shortBlock.score_pct ?? raw.short_percentage ?? NaN
  );
  if (Number.isNaN(shortPct) && shortMax > 0) {
    shortPct = Math.round((shortEarned / shortMax) * 100);
  }
  if (Number.isNaN(shortPct)) shortPct = 0;

  const mcqList =
    mcqBlock.items ??
    raw.mcq_details ??
    raw.mcq_questions ??
    raw.mcq_items ??
    mcqBlock.questions ??
    raw.mcq_attempts ??
    [];

  const shortList =
    shortBlock.items ??
    raw.short_details ??
    raw.short_questions ??
    shortBlock.questions ??
    raw.short_attempts ??
    [];

  const mcqRows = (Array.isArray(mcqList) ? mcqList : []).map((row, idx) => {
    const displayNum = idx + 1;
    const q = row.question ?? row.question_text ?? row.text ?? `Question ${displayNum}`;
    const yours =
      row.selected_option ??
      row.your_answer ??
      row.user_answer ??
      row.selected ??
      row.student_answer ??
      row.given_answer ??
      '—';
    const correct =
      row.correct_answer_letter ??
      row.correct_option_letter ??
      row.correct_answer ??
      row.answer ??
      row.expected ??
      row.correct_option ??
      '—';
    const correctText =
      row.correct_option_text ?? row.correct_text ?? row.correct_option_label ?? row.correct_option ?? '';
    const isCorrect =
      row.is_correct ??
      row.correct ??
      (String(yours).trim().toLowerCase() === String(correct).trim().toLowerCase());
    const explanation =
      row.explanation ?? row.rationale ?? row.reason ?? row.detail ?? '';
    return {
      key: `mcq-${row.id ?? idx}`,
      num: displayNum,
      question: String(q),
      yourAnswer: String(yours),
      correctAnswer: String(correct),
      correctOptionText: String(correctText),
      isCorrect: Boolean(isCorrect),
      explanation: String(explanation),
    };
  });

  const shortRows = (Array.isArray(shortList) ? shortList : []).map((row, idx) => {
    const q = row.question ?? row.question_text ?? row.text ?? `Question ${idx + 1}`;
    const yours = row.your_answer ?? row.student_answer ?? row.answer ?? '—';
    const scoreVal = Number(
      row.ai_score ?? row.score ?? row.points_earned ?? row.rating ?? row.stars ?? 0
    );
    const scoreMax = Number(row.max_score ?? row.score_max ?? row.stars_max ?? 5) || 5;
    const feedback = row.ai_feedback ?? row.feedback ?? row.comment ?? row.notes ?? '';
    return {
      key: `short-${row.id ?? idx}`,
      question: String(q),
      yourAnswer: String(yours),
      scoreValue: scoreVal,
      scoreMax,
      feedback: String(feedback),
    };
  });

  return {
    title,
    mcq: {
      earned: mcqEarned,
      max: mcqMax,
      pct: mcqPct,
      badge: mcqBlock.badge ?? badgeFromPct(mcqPct),
      rows: mcqRows,
    },
    short: {
      earned: shortEarned,
      max: shortMax,
      pct: shortPct,
      badge: shortBlock.badge ?? badgeFromPct(shortPct),
      rows: shortRows,
    },
  };
}

function StarsRow({ value, max }) {
  const v = Math.max(0, Math.min(Math.round(Number(value) || 0), max));
  const stars = [];
  for (let i = 0; i < max; i += 1) {
    stars.push(
      <Star
        key={i}
        className={`h-4 w-4 ${i < v ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
        aria-hidden
      />
    );
  }
  return (
    <span className="inline-flex items-center gap-1" title={`${v}/${max}`}>
      {stars}
      <span className="ml-1 text-sm font-semibold tabular-nums text-slate-700">
        {v}/{max}
      </span>
    </span>
  );
}

export function ResultsPage() {
  const { videoId } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);

  const load = useCallback(async () => {
    if (!videoId) return;
    setLoading(true);
    setError(null);
    try {
      const raw = await resultsService.get(videoId);
      setData(normalizeResultsPayload(raw));
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not load results';
      const message = typeof msg === 'string' ? msg : 'Could not load results';
      setError(message);
      toast.error(message);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [videoId]);

  useEffect(() => {
    load();
  }, [load]);

  const displayTitle = typeof data?.title === 'string' && data.title.trim() ? data.title.trim() : 'Video';

  const mcq = data?.mcq;
  const short = data?.short;

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#F5F5F5] font-inter">
      <DashboardTopNav />

      <main className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
            <div
              className="h-12 w-12 animate-spin rounded-full border-2 border-slate-200 border-t-[#6F9F6B]"
              role="status"
              aria-label="Loading"
            />
            <p className="text-sm text-slate-600">Loading results…</p>
          </div>
        ) : error ? (
          <div className="mx-auto max-w-md rounded-2xl border border-red-100 bg-white p-8 text-center shadow-sm">
            <p className="text-sm font-medium text-red-700">{error}</p>
            <button
              type="button"
              onClick={load}
              className="mt-4 rounded-xl px-4 py-2 text-sm font-bold text-white"
              style={{ backgroundColor: GREEN }}
            >
              Try again
            </button>
            <Link
              to="/dashboard"
              className="mt-4 block text-sm font-semibold text-[#6F9F6B] hover:underline"
            >
              Back to Dashboard
            </Link>
          </div>
        ) : data ? (
          <>
            <header className="mb-8">
              <Link
                to={`/videos/${videoId}`}
                className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-[#6F9F6B]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Video
              </Link>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Assessment Results
              </h1>
              <p className="mt-1 text-lg font-semibold text-slate-700">{displayTitle}</p>
            </header>

            <section className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)] sm:p-8">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50">
                    <Trophy className="h-6 w-6 text-[#6F9F6B]" strokeWidth={2} />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">MCQ Score</h2>
                </div>
                <p className="text-4xl font-bold tabular-nums" style={{ color: GREEN }}>
                  {mcq.max > 0 ? `${mcq.earned}/${mcq.max}` : '—'}
                </p>
                <p className="mt-1 text-lg font-semibold text-slate-600">{Math.round(mcq.pct)}%</p>
                <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${Math.min(100, mcq.pct)}%`, backgroundColor: GREEN }}
                  />
                </div>
                <span className="mt-4 inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                  {mcq.badge}
                </span>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)] sm:p-8">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50">
                    <Star className="h-6 w-6 text-[#6F9F6B]" strokeWidth={2} />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">Short Questions</h2>
                </div>
                <p className="text-4xl font-bold tabular-nums" style={{ color: GREEN }}>
                  {short.max > 0 ? `${short.earned}/${short.max}` : '—'}
                </p>
                <p className="mt-1 text-lg font-semibold text-slate-600">{Math.round(short.pct)}%</p>
                <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${Math.min(100, short.pct)}%`, backgroundColor: GREEN }}
                  />
                </div>
                <span className="mt-4 inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                  {short.badge}
                </span>
              </div>
            </section>

            <section className="mb-8 rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)] sm:p-8">
              <h2 className="text-lg font-bold text-slate-900">MCQ Results</h2>
              {mcq.rows.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No MCQ attempt data returned.</p>
              ) : (
                <ul className="mt-6 space-y-4">
                  {mcq.rows.map((row) => (
                    <li
                      key={row.key}
                      className={`rounded-xl border-2 p-4 ${
                        row.isCorrect ? 'border-emerald-200 bg-emerald-50/40' : 'border-red-200 bg-red-50/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-start gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-slate-800 ring-1 ring-slate-200">
                          {row.num}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-slate-900">{row.question}</p>
                          <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                            <p>
                              <span className="font-medium text-slate-500">Your answer: </span>
                              <span className={row.isCorrect ? 'font-semibold text-emerald-800' : 'font-semibold text-red-800'}>
                                {row.yourAnswer}
                              </span>
                            </p>
                          {!row.isCorrect ? (
                              <p>
                                <span className="font-medium text-slate-500">Correct: </span>
                                <span className="font-semibold text-slate-800">
                                  {row.correctAnswer}
                                  {row.correctOptionText ? ` - ${row.correctOptionText}` : ''}
                                </span>
                              </p>
                            ) : null}
                          </div>
                          <div className="mt-2 flex items-center gap-2">
                            {row.isCorrect ? (
                              <span className="inline-flex items-center gap-1 text-sm font-bold text-emerald-700">
                                <Check className="h-4 w-4" /> Correct
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-sm font-bold text-red-700">
                                <X className="h-4 w-4" /> Wrong
                              </span>
                            )}
                          </div>
                          {!row.isCorrect && row.explanation ? (
                            <div className="mt-3 border-t border-slate-200/80 pt-3">
                              <p className="text-sm font-semibold text-[#6F9F6B]">Explanation</p>
                              <p className="mt-1 text-sm leading-relaxed text-slate-700">{row.explanation}</p>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="mb-10 rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)] sm:p-8">
              <h2 className="text-lg font-bold text-slate-900">Short Question Results</h2>
              {short.rows.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No short-question data returned.</p>
              ) : (
                <ul className="mt-6 space-y-6">
                  {short.rows.map((row) => (
                    <li key={row.key} className="rounded-xl border border-slate-100 bg-slate-50/50 p-5">
                      <p className="font-semibold text-slate-900">{row.question}</p>
                      <p className="mt-3 text-sm text-slate-700">
                        <span className="font-medium text-slate-500">Your answer: </span>
                        {row.yourAnswer}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-slate-600">AI Score:</span>
                        <StarsRow value={row.scoreValue} max={row.scoreMax} />
                      </div>
                      {row.feedback ? (
                        <div
                          className="mt-4 rounded-xl border border-emerald-100 px-4 py-3 text-sm leading-relaxed text-emerald-950"
                          style={{ backgroundColor: 'rgba(111, 159, 107, 0.12)' }}
                        >
                          <span className="font-semibold text-emerald-900">AI Feedback: </span>
                          {row.feedback}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center">
              <Link
                to={`/videos/${videoId}/flashcards`}
                className="inline-flex flex-1 items-center justify-center rounded-xl px-6 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-95 sm:min-w-[180px] sm:flex-none"
                style={{ backgroundColor: GREEN }}
              >
                Study Flashcards
              </Link>
              <Link
                to={`/videos/${videoId}/quiz`}
                className="inline-flex flex-1 items-center justify-center rounded-xl border-2 border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 sm:min-w-[180px] sm:flex-none"
              >
                Retake Quiz
              </Link>
              <Link
                to={`/videos/${videoId}/short-questions`}
                className="inline-flex flex-1 items-center justify-center rounded-xl border-2 border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 sm:min-w-[180px] sm:flex-none"
              >
                Attempt Short Questions
              </Link>
              <Link
                to={`/videos/${videoId}`}
                className="inline-flex flex-1 items-center justify-center rounded-xl border-2 border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 sm:min-w-[180px] sm:flex-none"
              >
                Back to Video
              </Link>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
