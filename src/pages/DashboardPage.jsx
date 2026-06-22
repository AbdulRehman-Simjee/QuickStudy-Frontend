import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Video, FileText, ListChecks, Award, Clock, ChevronRight, MoreVertical, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { authService } from '../services/authService.js';
import { dashboardService } from '../services/dashboardService.js';
import { videoService } from '../services/videoService.js';
import { progressService } from '../services/progressService.js';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import {
  formatTimeAgo,
  normalizeActivityItem,
  normalizeDashboard,
} from '../utils/dashboardData.js';
import { formatPlanDate, readProExpiresAt } from '../utils/planUtils.js';

const GREEN = '#6F9F6B';
const WEEK_GOAL_HRS = 25;

export function DashboardPage() {
  const { user } = useAuth();
  const [storedUser, setStoredUser] = useState(() => authService.getStoredUser());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [menuOpenFor, setMenuOpenFor] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [savingActionId, setSavingActionId] = useState(null);
  const [videoMetaById, setVideoMetaById] = useState({});

  useEffect(() => {
    setStoredUser(authService.getStoredUser());
  }, [user]);

  const displayName = useMemo(() => {
    const u = user ?? storedUser;
    const name = u?.full_name ?? u?.name ?? u?.username;
    if (name && String(name).trim()) return String(name).trim();
    return 'there';
  }, [user, storedUser]);
  const role = useMemo(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('quickstudy_user'));
      return String(stored?.role ?? '').toLowerCase();
    } catch {
      return String((user ?? storedUser)?.role ?? '').toLowerCase();
    }
  }, [user, storedUser]);
  const plan = useMemo(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('quickstudy_user'));
      return String(stored?.plan ?? 'free').toLowerCase();
    } catch {
      return String((user ?? storedUser)?.plan ?? 'free').toLowerCase();
    }
  }, [user, storedUser]);

  const proExpiresAt = useMemo(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('quickstudy_user'));
      return readProExpiresAt(stored ?? user ?? storedUser);
    } catch {
      return readProExpiresAt(user ?? storedUser);
    }
  }, [user, storedUser]);

  const pickProgressPct = (raw) => {
    if (!raw || typeof raw !== 'object') return null;
    const v =
      raw.completion_percentage ??
      raw.progress_percentage ??
      raw.progress ??
      raw.overall_progress_percentage ??
      null;
    const n = Number(v);
    if (Number.isNaN(n)) return null;
    return Math.min(100, Math.max(0, n));
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [raw, videosRaw] = await Promise.all([
        dashboardService.get(),
        videoService.list().catch(() => []),
      ]);
      const normalized = normalizeDashboard(raw);
      setData(normalized);

      const videos = Array.isArray(videosRaw) ? videosRaw : videosRaw?.videos ?? videosRaw?.items ?? [];
      const videoMap = Object.fromEntries(
        videos.map((v) => [String(v.id ?? v.video_id ?? v.uuid), v]).filter(([id]) => Boolean(id))
      );
      const recentIds = (normalized?.recent_activity ?? [])
        .map((r) => normalizeActivityItem(r)?.id)
        .filter(Boolean);
      const uniqIds = [...new Set(recentIds.map(String))];
      const progressRows = await Promise.all(
        uniqIds.map(async (id) => {
          try {
            const p = await progressService.getByVideo(id);
            return [id, p];
          } catch {
            return [id, null];
          }
        })
      );
      const nextMeta = {};
      for (const id of uniqIds) {
        const v = videoMap[id];
        const pRaw = progressRows.find(([pid]) => pid === id)?.[1];
        nextMeta[id] = {
          createdAt:
            v?.created_at ??
            v?.uploaded_at ??
            v?.upload_date ??
            null,
          progressPct: pickProgressPct(pRaw),
        };
      }
      setVideoMetaById(nextMeta);
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not load dashboard';
      toast.error(typeof msg === 'string' ? msg : 'Could not load dashboard');
      setData(normalizeDashboard({}));
      setVideoMetaById({});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = data ?? {
    total_videos_uploaded: 0,
    total_summaries_generated: 0,
    total_quizzes_attempted: 0,
    average_mcq_score: 0,
    average_short_question_score: 0,
    overall_progress_percentage: 0,
    study_hours_this_week: 0,
    recent_activity: [],
  };

  const weekProgressPct = Math.min(100, (stats.study_hours_this_week / WEEK_GOAL_HRS) * 100);

  const openDelete = (item) => {
    setDeleteTarget(item);
    setMenuOpenFor(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget?.id) return;
    setSavingActionId(String(deleteTarget.id));
    try {
      await videoService.remove(deleteTarget.id);
      toast.success('Video deleted');
      await load();
    } catch (err) {
      const msg = err.response?.data?.detail ?? err.response?.data?.message ?? err.message;
      toast.error(typeof msg === 'string' ? msg : 'Could not delete video');
    } finally {
      setSavingActionId(null);
      setDeleteTarget(null);
    }
  };

  const openRename = (item) => {
    setRenameTarget(item);
    setRenameValue(item?.title ?? '');
    setMenuOpenFor(null);
  };

  const saveRename = async () => {
    if (!renameTarget?.id) return;
    const next = renameValue.trim();
    if (!next) {
      toast.error('Title cannot be empty');
      return;
    }
    setSavingActionId(String(renameTarget.id));
    try {
      await videoService.rename(renameTarget.id, next);
      toast.success('Video renamed');
      setRenameTarget(null);
      setRenameValue('');
      await load();
    } catch (err) {
      const msg = err.response?.data?.detail ?? err.response?.data?.message ?? err.message;
      toast.error(typeof msg === 'string' ? msg : 'Could not rename video');
    } finally {
      setSavingActionId(null);
    }
  };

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
            <p className="text-sm text-slate-600">Loading your dashboard…</p>
          </div>
        ) : (
          <>
            <section className="mb-8">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Welcome back, {displayName}! 👋
              </h1>
              <p className="mt-1.5 text-slate-600">Ready to continue your learning journey?</p>
              {role === 'teacher' ? (
                <span className="mt-3 inline-flex items-center rounded-full bg-blue-600 px-3 py-1 text-sm font-semibold text-white">
                  👨‍🏫 Teacher Portal
                </span>
              ) : (
                <span className="mt-3 inline-flex items-center rounded-full bg-emerald-600 px-3 py-1 text-sm font-semibold text-white">
                  🎓 Student Portal
                </span>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {plan === 'pro' ? (
                  <>
                    <span className="inline-flex items-center rounded-full bg-emerald-600 px-3 py-1 text-sm font-semibold text-white">
                      ⭐ Pro Plan
                    </span>
                    {proExpiresAt ? (
                      <span className="inline-flex items-center rounded-full bg-orange-100 px-3 py-1 text-sm font-semibold text-orange-700 ring-1 ring-orange-200">
                        ⚠️ Expires {formatPlanDate(proExpiresAt)}
                      </span>
                    ) : null}
                  </>
                ) : (
                  <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700 ring-1 ring-slate-200">
                    <span>🆓 Free Plan</span>
                    <Link to="/pricing" className="font-bold text-[#6F9F6B] hover:underline">
                      Upgrade →
                    </Link>
                  </div>
                )}
              </div>
            </section>

            <section className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Videos Processed"
                value={stats.total_videos_uploaded}
                icon={Video}
                iconBg="bg-violet-100"
                iconColor="text-[#8B5CF6]"
              />
              <StatCard
                label="Summaries Generated"
                value={stats.total_summaries_generated}
                icon={FileText}
                iconBg="bg-violet-100"
                iconColor="text-[#8B5CF6]"
              />
              <StatCard
                label="Quiz Taken"
                value={stats.total_quizzes_attempted}
                icon={ListChecks}
                iconBg="bg-emerald-100"
                iconColor="text-[#6F9F6B]"
              />
              <StatCard
                label="Average Score"
                value={`${Math.round(stats.average_mcq_score)}%`}
                sub="MCQ average"
                icon={Award}
                iconBg="bg-amber-100"
                iconColor="text-[#F59E0B]"
              />
            </section>

            <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
                <div className="mb-5 flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-slate-900">My Videos</h2>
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
                  {stats.recent_activity.length === 0 ? (
                    <li className="rounded-xl border border-dashed border-slate-200 bg-slate-50/80 py-10 text-center text-sm text-slate-500">
                      No recent videos yet. Upload one to get started.
                    </li>
                  ) : (
                    stats.recent_activity.slice(0, 5).map((raw, idx) => {
                      const item = normalizeActivityItem(raw);
                      if (!item?.id) return null;
                      const meta = videoMetaById[String(item.id)] ?? {};
                      const at = item.at ?? meta.createdAt ?? null;
                      const pct = meta.progressPct != null ? meta.progressPct : item.pct;
                      return (
                        <li
                          key={`${item.id}-${idx}`}
                          className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-100 bg-[#FAFAFA] p-4 sm:flex-nowrap"
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100">
                              <Video className="h-5 w-5 text-[#8B5CF6]" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold text-slate-900">{item.title}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3.5 w-3.5" />
                                  {formatTimeAgo(at)}
                                </span>
                                <span className="text-slate-400">·</span>
                                <span>{Math.round(Math.max(0, pct || 0))}% complete</span>
                              </div>
                            </div>
                          </div>
                          <div className="relative shrink-0">
                            <button
                              type="button"
                              aria-label="Open video actions"
                              onClick={() =>
                                setMenuOpenFor((prev) => (prev === String(item.id) ? null : String(item.id)))
                              }
                              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 shadow-sm transition hover:bg-slate-50"
                            >
                              <MoreVertical className="h-4 w-4" />
                            </button>
                            {menuOpenFor === String(item.id) ? (
                              <div className="absolute right-0 z-10 mt-2 w-36 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
                                <Link
                                  to={`/videos/${item.id}`}
                                  onClick={() => setMenuOpenFor(null)}
                                  className="block px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50"
                                >
                                  View
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => openRename(item)}
                                  className="block w-full px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-50"
                                >
                                  Rename
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openDelete(item)}
                                  disabled={savingActionId === String(item.id)}
                                  className="block w-full px-3 py-2 text-left text-sm text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                                >
                                  Delete
                                </button>
                              </div>
                            ) : null}
                          </div>
                        </li>
                      );
                    })
                  )}
                </ul>
              </div>

              <div className="flex flex-col gap-6">
                <div
                  className="overflow-hidden rounded-2xl p-6 text-white shadow-lg sm:p-8"
                  style={{ backgroundColor: GREEN }}
                >
                  <h3 className="text-xl font-bold">Upload New Video</h3>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-white/95">
                    Add a lecture and get AI summaries, quizzes, and flashcards tailored to your
                    course.
                  </p>
                  <Link
                    to="/videos/upload"
                    className="mt-6 inline-flex items-center justify-center rounded-xl bg-white px-5 py-2.5 text-sm font-bold shadow-md transition hover:bg-slate-50"
                    style={{ color: GREEN }}
                  >
                    Upload Video
                  </Link>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)] sm:p-8">
                  <h3 className="text-lg font-bold text-slate-900">Learning Progress</h3>
                  <div className="mt-6 flex items-end justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        This Week
                      </p>
                      <p className="mt-1 text-3xl font-bold tabular-nums text-slate-900">
                        {stats.study_hours_this_week.toFixed(1)}
                        <span className="ml-1 text-lg font-semibold text-slate-500">hrs</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Overall</p>
                      <p className="text-lg font-bold tabular-nums text-slate-900">
                        {Math.round(stats.overall_progress_percentage)}%
                      </p>
                    </div>
                  </div>
                  <div className="mt-6">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${weekProgressPct}%`,
                          backgroundColor: GREEN,
                        }}
                      />
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      Goal: {WEEK_GOAL_HRS} hrs/week
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {stats.average_short_question_score > 0 ? (
              <p className="mt-8 text-center text-xs text-slate-400">
                Short-answer average: {Math.round(stats.average_short_question_score)}%
              </p>
            ) : null}
          </>
        )}
      </main>

      {renameTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <h3 className="text-lg font-bold text-slate-900">Rename Video</h3>
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#6F9F6B] focus:outline-none focus:ring-2 focus:ring-[#6F9F6B]/20"
              placeholder="Enter new video title"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveRename}
                disabled={savingActionId === String(renameTarget.id)}
                className="rounded-lg px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
                style={{ backgroundColor: GREEN }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Delete Video</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Are you sure you want to delete this video? This will delete all related data.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={savingActionId === String(deleteTarget.id)}
                className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-bold text-red-700 disabled:opacity-60"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function StatCard({ label, value, sub, icon: Icon, iconBg, iconColor }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-slate-900 sm:text-3xl">
            {value}
          </p>
          {sub ? <p className="mt-1 text-xs text-slate-400">{sub}</p> : null}
        </div>
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
          <Icon className={`h-6 w-6 ${iconColor}`} strokeWidth={2} />
        </div>
      </div>
    </div>
  );
}
