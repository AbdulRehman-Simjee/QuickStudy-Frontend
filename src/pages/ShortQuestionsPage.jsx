import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft } from 'lucide-react';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import { videoService } from '../services/videoService.js';
import { quizService } from '../services/quizService.js';
import { normalizeShortQuestions } from '../utils/shortQuizNormalize.js';
import { pickVideoTitle } from '../utils/quizNormalize.js';

const GREEN = '#6F9F6B';
const DARK_GREEN = '#3d6b3f';

function wordCount(text) {
  const t = String(text ?? '').trim();
  if (!t) return 0;
  return t.split(/\s+/).filter(Boolean).length;
}

export function ShortQuestionsPage() {
  const { videoId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [videoTitle, setVideoTitle] = useState('Video');
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  /** @type {Record<string, string>} */
  const [answers, setAnswers] = useState({});

  const load = useCallback(async () => {
    if (!videoId) return;
    setLoading(true);
    try {
      const [video, raw] = await Promise.all([
        videoService.getById(videoId),
        quizService.getShortQuestions(videoId),
      ]);
      setVideoTitle(pickVideoTitle(video));
      console.log('Full response:', raw);
      console.log('Items:', raw?.items);
      const qs = normalizeShortQuestions(Array.isArray(raw?.items) ? raw.items : raw);
      if (qs.length === 0) {
        toast.error('No short questions were returned for this video.');
      }
      setQuestions(qs);
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not load short questions';
      toast.error(typeof msg === 'string' ? msg : 'Could not load short questions');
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
  const positionPct = total > 0 ? Math.round(((currentIndex + 1) / total) * 100) : 0;

  const setAnswer = (qid, value) => {
    setAnswers((prev) => ({ ...prev, [qid]: value }));
  };

  const goPrev = () => setCurrentIndex((i) => Math.max(0, i - 1));
  const goNext = () => setCurrentIndex((i) => Math.min(total - 1, i + 1));

  const isAnswered = (qid) => {
    const a = answers[qid];
    return a != null && String(a).trim().length > 0;
  };

  const handleSubmit = async () => {
    if (!videoId || total === 0) return;
    const missing = questions.filter((q) => !isAnswered(q.id));
    if (missing.length > 0) {
      const confirmed = window.confirm(
        `You have answered ${total - missing.length}/${total} questions.\nUnanswered questions will be marked as 0.\nAre you sure you want to submit?`
      );
      if (!confirmed) return;
    }

    const payload = {
      answers: questions.map((q) => {
        const raw = String(answers[q.id] ?? '').trim();
        return {
          question_id: q.id,
          student_answer: raw.length > 0 ? raw : 'Not attempted',
        };
      }),
    };

    setSubmitting(true);
    try {
      await quizService.submitShort(videoId, payload);
      toast.success('Answers submitted');
      navigate(`/videos/${videoId}/results`, { replace: true });
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not submit answers';
      toast.error(typeof msg === 'string' ? msg : 'Could not submit answers');
    } finally {
      setSubmitting(false);
    }
  };

  const isLast = total > 0 && currentIndex === total - 1;

  const dots = useMemo(
    () =>
      questions.map((q, i) => ({
        id: q.id,
        i,
        answered: isAnswered(q.id),
        current: i === currentIndex,
      })),
    [questions, answers, currentIndex]
  );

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
            <p className="text-sm text-slate-600">Loading short questions…</p>
          </div>
        ) : total === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-600 shadow-sm">
            <p>No short questions available.</p>
            <Link
              to={`/videos/${videoId}`}
              className="mt-4 inline-block font-semibold text-[#6F9F6B] hover:underline"
            >
              Back to Video
            </Link>
          </div>
        ) : (
          <>
            <header className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <Link
                  to={`/videos/${videoId}`}
                  className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-[#6F9F6B]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Video
                </Link>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {videoTitle} - Short Questions
                </h1>
              </div>
              <span className="inline-flex w-fit shrink-0 items-center rounded-full bg-white px-3 py-1.5 text-xs font-bold text-slate-800 ring-1 ring-slate-200">
                {total} Questions
              </span>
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
                    <p className="text-lg font-bold leading-snug text-slate-900 sm:text-xl">{current.text}</p>
                    <label className="mt-6 block">
                      <span className="sr-only">Your answer</span>
                      <textarea
                        value={answers[current.id] ?? ''}
                        onChange={(e) => setAnswer(current.id, e.target.value)}
                        placeholder="Type your answer here..."
                        rows={6}
                        className="min-h-[150px] w-full resize-y rounded-xl border-2 border-slate-200 bg-white px-4 py-3 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-[#6F9F6B] focus:outline-none focus:ring-2 focus:ring-[#6F9F6B]/25 sm:text-base"
                      />
                    </label>
                    <p className="mt-2 text-xs font-medium text-slate-500">
                      {wordCount(answers[current.id])} words
                    </p>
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
              <button
                type="button"
                onClick={goNext}
                disabled={currentIndex >= total - 1}
                className="rounded-xl px-6 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 sm:ml-auto"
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
                {submitting ? 'Submitting…' : 'Submit Answers'}
              </button>
            </div>

            <div className="mt-10">
              <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                Quick navigation
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {dots.map(({ id, i, answered, current: isCur }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCurrentIndex(i)}
                    className={[
                      'flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition',
                      isCur
                        ? 'text-white shadow-md ring-2 ring-[#6F9F6B]/40'
                        : answered
                          ? 'text-white'
                          : 'border border-slate-300 bg-slate-100 text-slate-500 hover:bg-slate-200',
                    ].join(' ')}
                    style={
                      isCur
                        ? { backgroundColor: DARK_GREEN }
                        : answered && !isCur
                          ? { backgroundColor: GREEN }
                          : undefined
                    }
                    aria-label={`Question ${i + 1}`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
