import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, CreditCard } from 'lucide-react';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import { videoService } from '../services/videoService.js';
import { quizService } from '../services/quizService.js';
import { normalizeFlashcards, pickVideoTitle } from '../utils/quizNormalize.js';

const GREEN = '#6F9F6B';

export function FlashcardsPage() {
  const { videoId } = useParams();
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('Video');
  const [cards, setCards] = useState([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knownIds, setKnownIds] = useState(() => new Set());
  const [reviewIds, setReviewIds] = useState(() => new Set());

  const load = useCallback(async () => {
    if (!videoId) return;
    console.log('videoId:', videoId);
    setLoading(true);
    try {
      const [video, deck] = await Promise.all([
        videoService.getById(videoId),
        quizService.getFlashcards(videoId),
      ]);
      console.log('Full response:', deck);
      console.log('Items:', deck?.items);
      setTitle(pickVideoTitle(video));
      const list = normalizeFlashcards(Array.isArray(deck?.items) ? deck.items : deck);
      if (list.length === 0) {
        toast.error('No flashcards were returned for this video.');
      }
      setCards(list);
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not load flashcards';
      toast.error(typeof msg === 'string' ? msg : 'Could not load flashcards');
      setCards([]);
    } finally {
      setLoading(false);
    }
  }, [videoId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setFlipped(false);
  }, [index]);

  const total = cards.length;
  const current = cards[index];
  const pct = total > 0 ? Math.round(((index + 1) / total) * 100) : 0;

  const markKnown = () => {
    if (!current) return;
    setReviewIds((prev) => {
      const n = new Set(prev);
      n.delete(current.id);
      return n;
    });
    setKnownIds((prev) => new Set(prev).add(current.id));
    toast.success('Marked as known');
  };

  const markReview = () => {
    if (!current) return;
    setKnownIds((prev) => {
      const n = new Set(prev);
      n.delete(current.id);
      return n;
    });
    setReviewIds((prev) => new Set(prev).add(current.id));
    toast('Flagged for review');
  };

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#F5F5F5] font-inter">
      <DashboardTopNav />

      <main className="mx-auto max-w-[720px] px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
            <div
              className="h-12 w-12 animate-spin rounded-full border-2 border-slate-200 border-t-[#6F9F6B]"
              role="status"
              aria-label="Loading"
            />
            <p className="text-sm text-slate-600">Loading flashcards…</p>
          </div>
        ) : total === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-600 shadow-sm">
            <p>No flashcards available.</p>
            <Link
              to={`/videos/${videoId}`}
              className="mt-4 inline-block font-semibold text-[#6F9F6B] hover:underline"
            >
              Back to Video
            </Link>
          </div>
        ) : (
          <>
            <header className="mb-8 text-center sm:text-left">
              <Link
                to={`/videos/${videoId}`}
                className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-[#6F9F6B]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Video
              </Link>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {title} Flashcards
              </h1>
              <p className="mt-2 text-sm font-medium text-slate-600">
                {index + 1} of {total}
              </p>
            </header>

            <div className="mx-auto w-full max-w-xl [perspective:1400px]">
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className={`relative min-h-[320px] w-full cursor-pointer text-left transition-transform duration-500 [transform-style:preserve-3d] sm:min-h-[360px] ${
                  flipped ? '[transform:rotateY(180deg)]' : ''
                } `}
              >
                {/* Front */}
                <div
                  className="absolute inset-0 flex flex-col rounded-2xl border border-emerald-100 p-6 shadow-[0_8px_40px_-8px_rgba(15,23,42,0.12)] [backface-visibility:hidden] sm:p-8"
                  style={{
                    background: `linear-gradient(145deg, #e8f5e9 0%, #c8e6c9 45%, #a5d6a7 100%)`,
                  }}
                >
                  <div className="flex justify-end">
                    <span className="rounded-lg bg-white/40 p-2 text-[#2e7d32]">
                      <CreditCard className="h-5 w-5" />
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col items-center justify-center px-2 text-center">
                    <p className="text-xl font-bold leading-snug text-slate-900 sm:text-2xl">
                      {current.term}
                    </p>
                  </div>
                  <p className="text-center text-xs font-medium text-slate-600/90">
                    Click to flip
                  </p>
                </div>

                {/* Back */}
                <div
                  className="absolute inset-0 flex flex-col rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_8px_40px_-8px_rgba(15,23,42,0.12)] [backface-visibility:hidden] [transform:rotateY(180deg)] sm:p-8"
                >
                  <div className="flex flex-1 flex-col justify-center">
                    <p className="text-base leading-7 text-slate-700 sm:text-lg sm:leading-8">
                      {current.definition || '—'}
                    </p>
                  </div>
                  <p className="text-center text-xs font-medium text-slate-500">
                    Click to flip back
                  </p>
                </div>
              </button>
            </div>

            <div className="mt-8 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
                disabled={index === 0}
                className="rounded-xl border-2 border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ← Previous
              </button>
              <span className="text-sm font-semibold tabular-nums text-slate-600">
                {index + 1} / {total}
              </span>
              <button
                type="button"
                onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}
                disabled={index >= total - 1}
                className="rounded-xl border-2 border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next →
              </button>
            </div>

            <div className="mt-8 flex justify-center gap-2">
              {cards.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Go to card ${i + 1}`}
                  className={[
                    'h-2.5 w-2.5 rounded-full transition',
                    i === index ? 'scale-125 bg-[#6F9F6B]' : 'border border-slate-300 bg-transparent',
                  ].join(' ')}
                />
              ))}
            </div>

            <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={markKnown}
                className="rounded-xl px-8 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-95"
                style={{ backgroundColor: GREEN }}
              >
                I Know This ✓
              </button>
              <button
                type="button"
                onClick={markReview}
                className="rounded-xl border-2 border-red-400 bg-white px-8 py-3 text-sm font-bold text-red-600 shadow-sm transition hover:bg-red-50"
              >
                Need Review ✗
              </button>
            </div>

            <p className="mt-6 text-center text-xs text-slate-400">
              {knownIds.size} known · {reviewIds.size} need review · {pct}% through deck
            </p>

            <div className="mt-8 flex justify-center">
              <Link
                to={`/videos/${videoId}`}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Video
              </Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
