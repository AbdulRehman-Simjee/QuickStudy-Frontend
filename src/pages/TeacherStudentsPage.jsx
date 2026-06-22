import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Search } from 'lucide-react';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import { TeacherStudentsTable } from '../components/TeacherStudentsTable.jsx';
import { dashboardService } from '../services/dashboardService.js';
import { normalizeTeacherDashboard } from '../utils/dashboardData.js';

export function TeacherStudentsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const raw = await dashboardService.getTeacher();
      const normalized = normalizeTeacherDashboard(raw);
      setStudents(normalized?.students ?? []);
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not load students';
      toast.error(typeof msg === 'string' ? msg : 'Could not load students');
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return students;
    return students.filter(
      (student) =>
        student.name.toLowerCase().includes(query) || student.email.toLowerCase().includes(query)
    );
  }, [search, students]);

  const handleViewProgress = (studentId) => {
    navigate(`/teacher/student/${studentId}/progress`);
  };

  const emptyMessage =
    search.trim() && filteredStudents.length === 0
      ? 'No students found matching your search'
      : null;

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#F5F5F5] font-inter">
      <DashboardTopNav />

      <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8">
        <section className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">All Students</h1>
        </section>

        <section className="mb-6">
          <label htmlFor="student-search" className="sr-only">
            Search students
          </label>
          <div className="relative max-w-xl">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              id="student-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or email..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-[#6F9F6B] focus:outline-none focus:ring-2 focus:ring-[#6F9F6B]/20"
            />
          </div>
        </section>

        {loading ? (
          <div className="flex min-h-[30vh] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-100 bg-white shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
            <div
              className="h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-[#6F9F6B]"
              role="status"
              aria-label="Loading"
            />
            <p className="text-sm text-slate-600">Loading students…</p>
          </div>
        ) : (
          <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
            <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
              <p className="text-sm font-medium text-slate-600">
                Showing {filteredStudents.length} student{filteredStudents.length === 1 ? '' : 's'}
              </p>
            </div>
            <TeacherStudentsTable
              students={filteredStudents}
              onViewProgress={handleViewProgress}
              emptyMessage={emptyMessage}
            />
          </section>
        )}
      </main>
    </div>
  );
}
