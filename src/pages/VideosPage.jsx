import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Calendar, Pencil, Video, X } from 'lucide-react';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import { videoService } from '../services/videoService.js';

const GREEN = '#6F9F6B';

function formatDate(dateString) {
  if (!dateString) return '—';
  // Backend returns UTC ISO strings (e.g. 2026-04-14T08:30:00+00:00).
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function pickDate(video) {
  return video?.created_at ?? video?.uploaded_at ?? video?.upload_date ?? null;
}

function pickTitle(video) {
  return video?.title ?? video?.name ?? video?.video_title ?? 'Untitled video';
}

function pickId(video) {
  return video?.id ?? video?.video_id ?? video?.uuid ?? null;
}

function pickStatus(video) {
  const s = String(video?.status ?? video?.processing_status ?? video?.state ?? 'uploaded').toLowerCase();
  if (['done', 'completed', 'ready', 'processed', 'success'].includes(s)) return 'done';
  if (['processing', 'running', 'pending', 'in_progress'].includes(s)) return 'processing';
  return 'uploaded';
}

function statusBadgeClass(status) {
  if (status === 'done') return 'bg-emerald-100 text-emerald-800 ring-emerald-200';
  if (status === 'processing') return 'bg-amber-100 text-amber-800 ring-amber-200';
  return 'bg-slate-100 text-slate-700 ring-slate-200';
}

function completenessRank(video) {
  const s = pickStatus(video);
  if (s === 'done') return 2;
  if (s === 'processing') return 1;
  return 0;
}

export function VideosPage() {
  const [loading, setLoading] = useState(true);
  const [videos, setVideos] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [savingId, setSavingId] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await videoService.list();
      setVideos(Array.isArray(list) ? list : list?.videos ?? list?.items ?? []);
    } catch (err) {
      const msg = err.response?.data?.detail ?? err.response?.data?.message ?? err.message;
      toast.error(typeof msg === 'string' ? msg : 'Could not load videos');
      setVideos([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openRename = (video) => {
    setRenameTarget(video);
    setRenameValue(pickTitle(video));
  };

  const saveRename = async () => {
    const id = pickId(renameTarget);
    if (!id) return;
    const title = renameValue.trim();
    if (!title) {
      toast.error('Title cannot be empty');
      return;
    }
    setSavingId(String(id));
    try {
      await videoService.rename(id, title);
      toast.success('Video renamed');
      setRenameTarget(null);
      await load();
    } catch (err) {
      const msg = err.response?.data?.detail ?? err.response?.data?.message ?? err.message;
      toast.error(typeof msg === 'string' ? msg : 'Could not rename video');
    } finally {
      setSavingId(null);
    }
  };

  const confirmDelete = async () => {
    const id = pickId(deleteTarget);
    if (!id) return;
    setSavingId(String(id));
    try {
      await videoService.remove(id);
      toast.success('Video deleted');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      const msg = err.response?.data?.detail ?? err.response?.data?.message ?? err.message;
      toast.error(typeof msg === 'string' ? msg : 'Could not delete video');
    } finally {
      setSavingId(null);
    }
  };

  const filteredAndSortedVideos = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = videos.filter((video) => pickTitle(video).toLowerCase().includes(query));

    const byDate = (a, b, newestFirst) => {
      const dateA = new Date(pickDate(a) ?? 0).getTime();
      const dateB = new Date(pickDate(b) ?? 0).getTime();
      return newestFirst ? dateB - dateA : dateA - dateB;
    };

    const byTitle = (a, b, asc) => {
      const titleA = pickTitle(a).toLowerCase();
      const titleB = pickTitle(b).toLowerCase();
      return asc ? titleA.localeCompare(titleB) : titleB.localeCompare(titleA);
    };

    const byCompleteness = (a, b) => {
      const diff = completenessRank(b) - completenessRank(a);
      if (diff !== 0) return diff;
      return new Date(pickDate(b) ?? 0).getTime() - new Date(pickDate(a) ?? 0).getTime();
    };

    const sorted = [...filtered];
    if (sortBy === 'oldest') sorted.sort((a, b) => byDate(a, b, false));
    if (sortBy === 'title_asc') sorted.sort((a, b) => byTitle(a, b, true));
    if (sortBy === 'title_desc') sorted.sort((a, b) => byTitle(a, b, false));
    if (sortBy === 'most_complete') sorted.sort(byCompleteness);
    if (sortBy === 'newest') sorted.sort((a, b) => byDate(a, b, true));
    return sorted;
  }, [videos, searchQuery, sortBy]);

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#F5F5F5] font-inter">
      <DashboardTopNav />
      <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">My Videos</h1>
          <p className="mt-1 text-sm text-slate-600">Manage your uploaded lecture videos.</p>
        </header>

        {loading ? (
          <div className="flex min-h-[45vh] flex-col items-center justify-center gap-3">
            <div className="h-12 w-12 animate-spin rounded-full border-2 border-slate-200 border-t-[#6F9F6B]" />
            <p className="text-sm text-slate-600">Loading videos…</p>
          </div>
        ) : videos.length === 0 ? (
          <div className="rounded-2xl border border-slate-100 bg-white p-12 text-center shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
            <p className="text-lg font-semibold text-slate-900">No videos uploaded yet</p>
            <Link
              to="/videos/upload"
              className="mt-5 inline-flex rounded-xl px-5 py-2.5 text-sm font-bold text-white"
              style={{ backgroundColor: GREEN }}
            >
              Upload Video
            </Link>
          </div>
        ) : (
          <>
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search lectures..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#6F9F6B] focus:ring-2 focus:ring-[#6F9F6B]/20 sm:max-w-md sm:flex-1"
              />
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-end sm:justify-end sm:gap-3">
                <div className="w-full sm:w-auto sm:min-w-[180px]">
                  <label htmlFor="videos-sort" className="mb-1 block text-xs font-semibold text-slate-600">
                    Sort by:
                  </label>
                  <select
                    id="videos-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#6F9F6B] focus:ring-2 focus:ring-[#6F9F6B]/20"
                  >
                    <option value="newest">Newest First</option>
                    <option value="oldest">Oldest First</option>
                    <option value="title_asc">Title A-Z</option>
                    <option value="title_desc">Title Z-A</option>
                    <option value="most_complete">Most Complete</option>
                  </select>
                </div>
                <Link
                  to="/videos/upload"
                  className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:brightness-95"
                  style={{ backgroundColor: GREEN }}
                >
                  Upload Video
                </Link>
              </div>
            </div>

            <p className="mb-4 text-sm text-slate-600">
              Showing {filteredAndSortedVideos.length} of {videos.length} lectures
            </p>

            {filteredAndSortedVideos.length === 0 ? (
              <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
                <p className="text-sm font-medium text-slate-700">No lectures match your search.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredAndSortedVideos.map((video, idx) => {
              const id = pickId(video);
              if (!id) return null;
              const status = pickStatus(video);
              const disabled = savingId === String(id);
              return (
                <article
                  key={`${id}-${idx}`}
                  className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100">
                      <Video className="h-5 w-5 text-[#8B5CF6]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-slate-900">{pickTitle(video)}</p>
                      <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDate(pickDate(video))}
                      </p>
                    </div>
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${statusBadgeClass(status)}`}>
                      {status}
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-2">
                    <Link
                      to={`/videos/${id}`}
                      className="inline-flex items-center justify-center rounded-lg border border-[#6F9F6B]/50 bg-white px-2 py-2 text-xs font-bold text-[#6F9F6B] transition hover:bg-emerald-50"
                    >
                      View
                    </Link>
                    <button
                      type="button"
                      onClick={() => openRename(video)}
                      disabled={disabled}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Rename
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(video)}
                      disabled={disabled}
                      className="inline-flex items-center justify-center rounded-lg border border-red-300 bg-white px-2 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              );
                })}
              </div>
            )}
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
                disabled={savingId === String(pickId(renameTarget))}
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
                disabled={savingId === String(pickId(deleteTarget))}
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
