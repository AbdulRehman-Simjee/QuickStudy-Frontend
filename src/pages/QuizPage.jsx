import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft } from 'lucide-react';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import { videoService } from '../services/videoService.js';
import { quizService } from '../services/quizService.js';
import { letterFromIndex, normalizeMcqQuestions, pickVideoTitle } from '../utils/quizNormalize.js';

const GREEN = '#6F9F6B';

export function QuizPage() {
  const { videoId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [videoTitle, setVideoTitle] = useState('Video');
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  /** @type {Record<string, string>} questionId -> 'A'|'B'|'C'|'D' */
  const [selected, setSelected] = useState({});

  const load = useCallback(async () => {
    if (!videoId) return;
    console.log('videoId:', videoId);
    setLoading(true);
    try {
      const [video, quizRaw] = await Promise.all([
        videoService.getById(videoId),
        quizService.getMCQs(videoId),
      ]);
      console.log('Full response:', quizRaw);
      console.log('Items:', quizRaw?.items);
      setVideoTitle(pickVideoTitle(video));
      const qs = normalizeMcqQuestions(Array.isArray(quizRaw?.items) ? quizRaw.items : quizRaw);
      if (qs.length === 0) {
        toast.error('No quiz questions were returned for this video.');
      }
      setQuestions(qs);
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not load quiz';
      toast.error(typeof msg === 'string' ? msg : 'Could not load quiz');
      setQuestions([]);
    } finally {
      setLoading(false);
    }
  }, [videoId]);

  useEffect(() => {
    load();
  }, [load]);

  const total = questions.length;
  const current = questions[currentIndex];
  const answeredCount = useMemo(
    () => questions.filter((q) => selected[q.id] != null).length,
    [questions, selected]
  );

  const positionPct =
    total > 0 ? Math.round(((currentIndex + 1) / total) * 100) : 0;

  const selectOption = (letter) => {
    if (!current) return;
    setSelected((prev) => ({ ...prev, [current.id]: letter }));
  };

  const goPrev = () => setCurrentIndex((i) => Math.max(0, i - 1));
  const goNext = () => setCurrentIndex((i) => Math.min(total - 1, i + 1));

  const handleSubmit = async () => {
    if (!videoId || total === 0) return;
    if (answeredCount < total) {
      const confirmed = window.confirm(
        `You have answered ${answeredCount}/${total} questions.\nUnanswered questions will be marked as 0.\nAre you sure you want to submit?`
      );
      if (!confirmed) return;
    }

    const answers = questions
      .filter((q) => selected[q.id] != null)
      .map((q) => ({
        question_id: q.id,
        selected_option: selected[q.id],
      }));

    setSubmitting(true);
    try {
      const data = await quizService.submitMcq(videoId, { answers });
      const scorePct =
        data.score_percentage ??
        data.percentage ??
        data.percent ??
        (data.correct != null && data.total != null
          ? Math.round((data.correct / data.total) * 100)
          : null);
      const score = data.correct ?? data.score ?? data.points ?? 0;
      const totalQ = data.total ?? data.total_questions ?? total;

      navigate(`/videos/${videoId}/results`, {
        replace: true,
        state: {
          fromQuiz: true,
          title: videoTitle,
          scorePct: scorePct ?? 0,
          score,
          total: totalQ,
          raw: data,
        },
      });
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not submit quiz';
      toast.error(typeof msg === 'string' ? msg : 'Could not submit quiz');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#F5F5F5] font-inter">
      <DashboardTopNav />

      <main className="mx-auto max-w-[900px] px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
            <div
              className="h-12 w-12 animate-spin rounded-full border-2 border-slate-200 border-t-[#6F9F6B]"
              role="status"
              aria-label="Loading"
            />
            <p className="text-sm text-slate-600">Loading quiz…</p>
          </div>
        ) : total === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-600 shadow-sm">
            <p>No questions available.</p>
            <Link
              to={`/videos/${videoId}`}
              className="mt-4 inline-block font-semibold text-[#6F9F6B] hover:underline"
            >
              Back to Video
            </Link>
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
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {videoTitle} Quiz
              </h1>
            </header>

            <div className="mb-6">
              <div className="mb-2 flex items-center justify-between text-sm font-medium text-slate-700">
                <span>
                  Question {currentIndex + 1} of {total}
                </span>
                <span className="tabular-nums text-slate-600">{positionPct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${positionPct}%`,
                    backgroundColor: GREEN,
                  }}
                />
              </div>
            </div>

            {current ? (
              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.1)] sm:p-8">
                <div className="flex gap-4">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                    style={{ backgroundColor: GREEN }}
                  >
                    {currentIndex + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-bold leading-snug text-slate-900 sm:text-xl">
                      {current.text}
                    </p>
                    <ul className="mt-6 space-y-3">
                      {current.options.map((opt, idx) => {
                        const letter = letterFromIndex(idx);
                        const isOn = selected[current.id] === letter;
                        return (
                          <li key={letter}>
                            <button
                              type="button"
                              onClick={() => selectOption(letter)}
                              className={[
                                'flex w-full items-start gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm transition sm:text-base',
                                isOn
                                  ? 'border-[#6F9F6B] bg-emerald-50/90 shadow-sm'
                                  : 'border-slate-200 bg-white hover:border-[#6F9F6B]/40 hover:bg-slate-50',
                              ].join(' ')}
                            >
                              <span
                                className={[
                                  'mt-0.5 flex h-5 w-5 shrink-0 rounded-full border-2',
                                  isOn
                                    ? 'border-[#6F9F6B] bg-[#6F9F6B]'
                                    : 'border-slate-300 bg-white',
                                ].join(' ')}
                                aria-hidden
                              >
                                {isOn ? (
                                  <span className="m-0.5 block h-3 w-3 rounded-full bg-white" />
                                ) : null}
                              </span>
                              <span>
                                <span className="font-bold text-slate-800">{letter}.</span>{' '}
                                <span className="text-slate-700">{opt}</span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={goPrev}
                disabled={currentIndex === 0}
                className="rounded-xl border-2 border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end sm:ml-auto">
                <button
                  type="button"
                  onClick={goNext}
                  disabled={currentIndex >= total - 1}
                  className="rounded-xl px-6 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
                  style={{ backgroundColor: GREEN }}
                >
                  Next Question &gt;
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="rounded-xl px-6 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-95 disabled:opacity-60"
                  style={{ backgroundColor: GREEN }}
                >
                  {submitting ? 'Submitting…' : 'Submit Quiz'}
                </button>
              </div>
            </div>

            <div className="mt-10">
              <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                Quick navigation
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {questions.map((q, i) => {
                  const answered = selected[q.id] != null;
                  const isCur = i === currentIndex;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIndex(i)}
                      className={[
                        'flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition',
                        isCur
                          ? 'bg-[#3d6b3f] text-white shadow-md ring-2 ring-[#6F9F6B]/30'
                          : answered
                            ? 'bg-[#6F9F6B]/35 text-slate-900 ring-1 ring-[#6F9F6B]/40'
                            : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300',
                      ].join(' ')}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
