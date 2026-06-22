import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Video,
  ListChecks,
  Clock,
  Award,
  ChevronRight,
  Trophy,
  TrendingUp,
} from 'lucide-react';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import { dashboardService } from '../services/dashboardService.js';
import { resultsService } from '../services/resultsService.js';
import {
  buildWeeklyChartHours,
  formatDateTime,
  normalizeActivityItem,
  normalizeDashboard,
} from '../utils/dashboardData.js';

const GREEN = '#6F9F6B';
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function formatDeltaBadge(val, { asPercent = false } = {}) {
  if (val == null || val === '') return null;
  const n = Number(val);
  if (Number.isNaN(n)) return null;
  const sign = n >= 0 ? '+' : '';
  const abs = Math.abs(n);
  const num = Number.isInteger(n) ? n : Math.round(n * 10) / 10;
  return `${sign}${num}${asPercent ? '%' : ''}`;
}

function StatBadge({ children }) {
  if (children == null) return null;
  return (
    <span
      className="rounded-full px-2 py-0.5 text-xs font-bold text-white"
      style={{ backgroundColor: GREEN }}
    >
      {children}
    </span>
  );
}

export function ProgressPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mcqScoreByVideo, setMcqScoreByVideo] = useState({});

  const parsePctFromResults = (raw) => {
    if (!raw || typeof raw !== 'object') return null;
    const block = raw.mcq_attempts ?? {};
    const correct = Number(block.total_correct ?? 0);
    const total = Number(block.total_questions ?? 0);
    if (total > 0) return Math.round((correct / total) * 100);
    const txt = String(block.total_score_text ?? '').trim();
    const m = txt.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (m) {
      const c = Number(m[1]);
      const t = Number(m[2]);
      if (t > 0) return Math.round((c / t) * 100);
    }
    return null;
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const raw = await dashboardService.get();
      const normalized = normalizeDashboard(raw);
      setData(normalized);
      const recent = (normalized?.recent_activity ?? [])
        .map((r) => normalizeActivityItem(r))
        .filter((x) => x?.id);
      const ids = [...new Set(recent.map((x) => String(x.id)))];
      const rows = await Promise.all(
        ids.map(async (id) => {
          try {
            const res = await resultsService.get(id);
            return [id, parsePctFromResults(res)];
          } catch {
            return [id, null];
          }
        })
      );
      setMcqScoreByVideo(Object.fromEntries(rows));
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not load progress';
      toast.error(typeof msg === 'string' ? msg : 'Could not load progress');
      setData(normalizeDashboard({}));
      setMcqScoreByVideo({});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = data ?? {
    total_videos_uploaded: 0,
    total_quizzes_attempted: 0,
    average_mcq_score: 0,
    study_hours_this_week: 0,
    overall_progress_percentage: 0,
    recent_activity: [],
    delta_videos_week: null,
    delta_quizzes_week: null,
    delta_hours_week: null,
    delta_score_week: null,
    streak_days: 0,
  };

  const weeklyBars = useMemo(() => buildWeeklyChartHours(stats), [stats]);
  const weekTotal = useMemo(
    () => weeklyBars.reduce((a, b) => a + b, 0),
    [weeklyBars]
  );
  const maxBar = useMemo(() => Math.max(0.01, ...weeklyBars), [weeklyBars]);

  const goals = stats.goals ?? {};
  const studyTarget = Number(goals.study_hours_target ?? 40);
  const videosTarget = Number(goals.videos_target ?? 10);
  const quizzesTarget = Number(goals.quizzes_target ?? 5);
  const studyCurrent = Math.min(stats.study_hours_this_week, studyTarget);
  const videosCurrent = Math.min(stats.total_videos_uploaded, videosTarget);
  const quizzesCurrent = Math.min(stats.total_quizzes_attempted, quizzesTarget);

  const achievements = useMemo(() => {
    const q = stats.total_quizzes_attempted;
    const avg = stats.average_mcq_score;
    const streak = stats.streak_days ?? 0;
    return [
      {
        emoji: '🏆',
        title: 'Quiz Master',
        desc: 'Completed 20 quizzes',
        unlocked: q >= 20,
      },
      {
        emoji: '🎯',
        title: 'High Achiever',
        desc: 'Average score above 80%',
        unlocked: avg >= 80,
      },
      {
        emoji: '🔥',
        title: '7 Day Streak',
        desc: 'Studying everyday',
        unlocked: streak >= 7,
      },
    ];
  }, [stats]);

  const quizRows = stats.recent_activity.slice(0, 5);

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#F5F5F5] font-inter">
      <DashboardTopNav />

      <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3">
            <div
              className="h-12 w-12 animate-spin rounded-full border-2 border-slate-200 border-t-[#6F9F6B]"
              role="status"
              aria-label="Loading"
            />
            <p className="text-sm text-slate-600">Loading your progress…</p>
          </div>
        ) : (
          <>
            <header className="mb-8">
              <h1 className="text-3xl font-bold tracking-tight text-slate-900">Your Progress</h1>
              <p className="mt-1.5 text-slate-600">Track your learning journey and achievements</p>
            </header>

            <section className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <ProgressStatCard
                label="Videos Watched"
                value={stats.total_videos_uploaded}
                icon={Video}
                iconBg="bg-emerald-100"
                iconColor="text-[#6F9F6B]"
                badge={formatDeltaBadge(stats.delta_videos_week)}
              />
              <ProgressStatCard
                label="Quizzes Taken"
                value={stats.total_quizzes_attempted}
                icon={ListChecks}
                iconBg="bg-emerald-100"
                iconColor="text-[#6F9F6B]"
                badge={formatDeltaBadge(stats.delta_quizzes_week)}
              />
              <ProgressStatCard
                label="Study Hours"
                value={`${stats.study_hours_this_week.toFixed(1)}h`}
                icon={Clock}
                iconBg="bg-emerald-100"
                iconColor="text-[#6F9F6B]"
                badge={formatDeltaBadge(stats.delta_hours_week)}
              />
              <ProgressStatCard
                label="Average Score"
                value={`${Math.round(stats.average_mcq_score)}%`}
                icon={Award}
                iconBg="bg-amber-100"
                iconColor="text-[#F59E0B]"
                badge={formatDeltaBadge(stats.delta_score_week, { asPercent: true })}
              />
            </section>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
                  <div className="mb-5 flex items-center justify-between gap-2">
                    <h2 className="text-lg font-bold text-slate-900">Recent Quiz Results</h2>
                    <Link
                      to="/videos"
                      className="inline-flex items-center gap-0.5 text-sm font-semibold"
                      style={{ color: GREEN }}
                    >
                      View all
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </div>
                  <ul className="space-y-4">
                    {quizRows.length === 0 ? (
                      <li className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                        No quiz activity yet.
                      </li>
                    ) : (
                      quizRows.map((raw, idx) => {
                        const item = normalizeActivityItem(raw);
                        if (!item) return null;
                        const byVideo = mcqScoreByVideo[String(item.id)];
                        const score = byVideo != null ? byVideo : item.quizScore > 0 ? item.quizScore : null;
                        return (
                          <li
                            key={`${item.id ?? idx}-${idx}`}
                            className="rounded-xl border border-slate-100 bg-[#FAFAFA] p-4"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-semibold text-slate-900">{item.title}</p>
                                <p className="mt-1 text-xs text-slate-500">
                                  {formatDateTime(item.at)}
                                </p>
                              </div>
                              {score == null ? (
                                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">
                                  Not attempted
                                </span>
                              ) : (
                                <span
                                  className="shrink-0 text-lg font-bold tabular-nums"
                                  style={{ color: GREEN }}
                                >
                                  {Math.round(score)}%
                                </span>
                              )}
                            </div>
                            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${Math.min(100, Math.max(0, score ?? 0))}%`,
                                  backgroundColor: score == null ? '#cbd5e1' : GREEN,
                                }}
                              />
                            </div>
                          </li>
                        );
                      })
                    )}
                  </ul>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
                  <h2 className="text-lg font-bold text-slate-900">Weekly Study Hours</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Total this week:{' '}
                    <span className="font-semibold text-slate-800">{weekTotal.toFixed(1)} hours</span>
                  </p>
                  <div className="mt-6 flex h-40 items-end justify-between gap-1 sm:gap-2">
                    {weeklyBars.map((h, i) => (
                      <div key={DAYS[i]} className="flex flex-1 flex-col items-center gap-2">
                        <div className="flex h-32 w-full items-end justify-center">
                          <div
                            className="w-full max-w-[2.5rem] rounded-t-lg bg-[#6F9F6B]/80 transition-all"
                            style={{
                              height: `${Math.max(8, (h / maxBar) * 100)}%`,
                              minHeight: h > 0 ? '0.5rem' : '2px',
                              backgroundColor: h > 0 ? GREEN : '#e2e8f0',
                            }}
                            title={`${DAYS[i]}: ${h}h`}
                          />
                        </div>
                        <span className="text-[10px] font-medium text-slate-500 sm:text-xs">
                          {DAYS[i]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <div
                  className="overflow-hidden rounded-2xl p-6 text-white shadow-lg sm:p-8"
                  style={{ backgroundColor: GREEN }}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/20">
                      <Trophy className="h-7 w-7 text-white" />
                    </div>
                    <h2 className="text-xl font-bold">Achievements</h2>
                  </div>
                  <ul className="mt-6 space-y-4">
                    {achievements.map((a) => (
                      <li
                        key={a.title}
                        className={`flex gap-3 rounded-xl border border-white/20 p-4 ${
                          a.unlocked ? 'bg-white/10' : 'bg-black/10 opacity-70'
                        }`}
                      >
                        <span className="text-2xl" aria-hidden>
                          {a.emoji}
                        </span>
                        <div>
                          <p className="font-semibold">{a.title}</p>
                          <p className="mt-0.5 text-sm text-white/90">{a.desc}</p>
                          {a.unlocked ? (
                            <p className="mt-1 text-xs font-medium text-emerald-100">Unlocked</p>
                          ) : (
                            <p className="mt-1 text-xs text-white/70">Keep going…</p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
                  <h2 className="text-lg font-bold text-slate-900">Weekly Goals</h2>
                  <div className="mt-6 space-y-5">
                    <GoalRow
                      label="Study hours"
                      current={studyCurrent}
                      target={studyTarget}
                      suffix=" hrs"
                    />
                    <GoalRow
                      label="Videos Watched"
                      current={videosCurrent}
                      target={videosTarget}
                    />
                    <GoalRow
                      label="Quizzes Completed"
                      current={quizzesCurrent}
                      target={quizzesTarget}
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
                  <h2 className="text-lg font-bold text-slate-900">Continue Learning</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Add more material or return to your dashboard.
                  </p>
                  <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                    <Link
                      to="/videos/upload"
                      className="inline-flex flex-1 items-center justify-center rounded-xl py-3 text-sm font-bold text-white shadow-md transition hover:brightness-95"
                      style={{ backgroundColor: GREEN }}
                    >
                      Upload New Video
                    </Link>
                    <Link
                      to="/dashboard"
                      className="inline-flex flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
                    >
                      Back to Dashboard
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            <p className="mt-10 flex items-center justify-center gap-2 text-center text-xs text-slate-400">
              <TrendingUp className="h-3.5 w-3.5" />
              Overall progress: {Math.round(stats.overall_progress_percentage)}%
            </p>
          </>
        )}
      </main>
    </div>
  );
}

function ProgressStatCard({ label, value, icon: Icon, iconBg, iconColor, badge }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] sm:p-6">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium text-slate-500">{label}</p>
            <StatBadge>{badge}</StatBadge>
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-slate-900 sm:text-3xl">
            {value}
          </p>
        </div>
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
          <Icon className={`h-6 w-6 ${iconColor}`} strokeWidth={2} />
        </div>
      </div>
    </div>
  );
}

function GoalRow({ label, current, target, suffix = '' }) {
  const pct = target > 0 ? Math.min(100, (current / target) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="tabular-nums text-slate-600">
          {typeof current === 'number' && current % 1 !== 0
            ? current.toFixed(1)
            : current}
          {suffix} / {target}
          {suffix}
        </span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${pct}%`, backgroundColor: GREEN }}
        />
      </div>
    </div>
  );
}
