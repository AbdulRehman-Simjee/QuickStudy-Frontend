import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft } from 'lucide-react';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import { dashboardService } from '../services/dashboardService.js';
import { normalizeTeacherStudentProgress } from '../utils/dashboardData.js';

const GREEN = '#6F9F6B';

function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function StudentProgressPage() {
  const { studentId } = useParams();
  const navigate = useNavigate();
  const [student, setStudent] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!studentId) {
      setStudent(null);
      setDetail(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const raw = await dashboardService.getStudentProgress(studentId);
      const normalized = normalizeTeacherStudentProgress(raw);
      if (!normalized) {
        setStudent(null);
        setDetail(null);
      } else {
        setStudent(normalized.student);
        setDetail(normalized.detail);
      }
    } catch (err) {
      if (err.response?.status !== 404) {
        const msg =
          err.response?.data?.detail ??
          err.response?.data?.message ??
          err.message ??
          'Could not load student progress';
        toast.error(typeof msg === 'string' ? msg : 'Could not load student progress');
      }
      setStudent(null);
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="min-h-screen min-h-[100dvh] bg-[#F5F5F5] font-inter">
        <DashboardTopNav />
        <main className="mx-auto max-w-[720px] px-4 py-12 text-center sm:px-6">
          <div
            className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-[#6F9F6B]"
            role="status"
            aria-label="Loading"
          />
          <p className="mt-4 text-sm text-slate-600">Loading student progress…</p>
        </main>
      </div>
    );
  }

  if (!student || !detail) {
    return (
      <div className="min-h-screen min-h-[100dvh] bg-[#F5F5F5] font-inter">
        <DashboardTopNav />
        <main className="mx-auto max-w-[720px] px-4 py-12 text-center sm:px-6">
          <p className="text-slate-700">Student not found.</p>
          <button
            type="button"
            onClick={() => navigate('/teacher/dashboard')}
            className="mt-6 text-sm font-semibold text-[#6F9F6B] hover:underline"
          >
            Back to Teacher Dashboard
          </button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#F5F5F5] font-inter">
      <DashboardTopNav />
      <main className="mx-auto max-w-[900px] px-4 py-8 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => navigate('/teacher/dashboard')}
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-[#6F9F6B]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Teacher Dashboard
        </button>

        <header className="mb-8 rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{student.name}</h1>
          <p className="mt-1 text-sm text-slate-600">{student.email}</p>
        </header>

        <section className="mb-8 rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
          <h2 className="text-lg font-bold text-slate-900">Videos</h2>
          <p className="mt-1 text-sm text-slate-600">Completion progress per lecture.</p>
          <ul className="mt-4 divide-y divide-slate-100">
            {detail.videos.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{v.title}</p>
                  <p className="text-xs text-slate-500">Updated {formatShortDate(v.updatedAt)}</p>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold tabular-nums text-emerald-800 ring-1 ring-emerald-200">
                  {Math.round(v.completionPct)}%
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
          <h2 className="text-lg font-bold text-slate-900">Quiz scores</h2>
          <ul className="mt-4 divide-y divide-slate-100">
            {detail.quizzes.map((q, i) => (
              <li key={`${q.label}-${i}`} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">{q.label}</p>
                  <p className="text-xs text-slate-500">{formatShortDate(q.takenAt)}</p>
                </div>
                <span className="shrink-0 font-bold tabular-nums text-[#6F9F6B]">{Math.round(q.scorePct)}%</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-8 flex justify-center">
          <Link
            to="/teacher/dashboard"
            className="inline-flex rounded-xl px-6 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-95"
            style={{ backgroundColor: GREEN }}
          >
            Back to Teacher Dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}
