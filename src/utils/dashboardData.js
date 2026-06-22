export function formatTimeAgo(dateString) {
  if (!dateString) return '—';
  // Backend sends UTC timestamps without a "Z" suffix; JS treats them as local time
  // unless we explicitly mark them as UTC. Add "Z" if no timezone marker is present.
  let normalized = String(dateString);
  if (!/[Zz]|[+-]\d{2}:?\d{2}$/.test(normalized)) {
    normalized = `${normalized}Z`;
  }
  const t = new Date(normalized).getTime();
  if (Number.isNaN(t)) return '—';
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  const w = Math.floor(d / 7);
  return `${w}w ago`;
}

export function formatDateTime(dateString) {
  if (!dateString) return '—';
  let normalized = String(dateString);
  if (!/[Zz]|[+-]\d{2}:?\d{2}$/.test(normalized)) {
    normalized = `${normalized}Z`;
  }
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function normalizeTeacherStudent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = raw.student_id ?? raw.id ?? raw.user_id;
  if (id == null) return null;
  const name = raw.name ?? raw.full_name ?? 'Unknown';
  const email = raw.email ?? '';
  const videosUploaded = Number(raw.videos_uploaded ?? raw.videosUploaded ?? 0);
  const quizzesTaken = Number(
    raw.quizzes_attempted ?? raw.quizzes_taken ?? raw.quizzesTaken ?? 0
  );
  const averageScore = Math.round(Number(raw.average_score ?? raw.averageScore ?? 0));
  const lastActivityRaw = raw.last_activity ?? raw.lastActivity ?? null;
  const lastActivity = lastActivityRaw ? formatTimeAgo(lastActivityRaw) : '—';
  return { id: String(id), name, email, videosUploaded, quizzesTaken, averageScore, lastActivity };
}

export function normalizeTeacherDashboard(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const studentsRaw = Array.isArray(raw.students_list)
    ? raw.students_list
    : Array.isArray(raw.students)
      ? raw.students
      : [];
  const students = studentsRaw.map(normalizeTeacherStudent).filter(Boolean);
  return {
    total_students: Number(raw.total_students ?? students.length),
    total_videos_in_system: Number(raw.total_videos_in_system ?? 0),
    total_quizzes_attempted: Number(raw.total_quizzes_attempted ?? 0),
    average_class_score: Math.round(Number(raw.average_class_score ?? 0)),
    students,
  };
}

export function normalizeTeacherStudentProgress(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const studentId = raw.student_id ?? raw.id ?? raw.user_id;
  if (studentId == null) return null;

  const student = {
    name: raw.name ?? raw.full_name ?? 'Unknown',
    email: raw.email ?? '',
  };

  const videosRaw = Array.isArray(raw.videos) ? raw.videos : [];
  const videos = videosRaw.map((video) => ({
    id: String(video.video_id ?? video.id),
    title: video.title ?? 'Untitled video',
    completionPct: Number(video.completion_percentage ?? video.completionPct ?? 0),
    updatedAt: video.last_activity ?? video.updated_at ?? video.updatedAt ?? null,
  }));

  const quizzes = videosRaw
    .filter(
      (video) =>
        Number(video.quizzes_attempted ?? 0) > 0 ||
        video.mcq_attempted ||
        video.short_questions_attempted
    )
    .map((video) => ({
      label: `Quiz — ${video.title ?? 'Untitled video'}`,
      scorePct: Number(video.average_score ?? video.scorePct ?? 0),
      takenAt: video.last_activity ?? video.taken_at ?? video.takenAt ?? null,
    }));

  return {
    student,
    detail: { videos, quizzes },
  };
}

export function normalizeDashboard(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const summaries =
    raw.summaries_generated ??
    raw.total_summaries_generated ??
    raw.total_summaries ??
    raw.summaries_count ??
    0;
  const weeklyHours =
    raw.study_hours_this_week ??
    raw.weekly_hours ??
    raw.hours_this_week ??
    raw.this_week_hours ??
    0;
  const recent = Array.isArray(raw.recent_activity)
    ? raw.recent_activity
    : Array.isArray(raw.recent_videos)
      ? raw.recent_videos
      : [];

  let weeklyByDay = null;
  if (Array.isArray(raw.weekly_hours_by_day) && raw.weekly_hours_by_day.length === 7) {
    weeklyByDay = raw.weekly_hours_by_day.map((n) => Number(n) || 0);
  } else if (Array.isArray(raw.weekly_study_hours) && raw.weekly_study_hours.length === 7) {
    weeklyByDay = raw.weekly_study_hours.map((n) => Number(n) || 0);
  }

  return {
    total_videos_uploaded: Number(raw.total_videos_uploaded ?? 0),
    total_summaries_generated: Number(summaries),
    total_quizzes_attempted: Number(raw.total_quizzes_attempted ?? 0),
    average_mcq_score: Number(raw.average_mcq_score ?? 0),
    average_short_question_score: Number(raw.average_short_question_score ?? 0),
    overall_progress_percentage: Math.min(
      100,
      Math.max(0, Number(raw.overall_progress_percentage ?? 0))
    ),
    study_hours_this_week: Number(weeklyHours),
    recent_activity: recent.slice(0, 10),
    weekly_hours_by_day: weeklyByDay,
    delta_videos_week: raw.delta_videos_week ?? raw.videos_week_delta ?? null,
    delta_quizzes_week: raw.delta_quizzes_week ?? raw.quizzes_week_delta ?? null,
    delta_hours_week: raw.delta_hours_week ?? raw.hours_week_delta ?? null,
    delta_score_week: raw.delta_score_week ?? raw.score_week_delta ?? null,
    goals: raw.goals ?? null,
    streak_days: Number(raw.streak_days ?? raw.study_streak ?? 0),
  };
}

export function normalizeActivityItem(item) {
  if (!item || typeof item !== 'object') return null;
  const id = item.video_id ?? item.id ?? item.video_uuid;
  const title = item.title ?? item.video_title ?? 'Untitled video';
  const at =
    item.updated_at ?? item.completed_at ?? item.last_accessed_at ?? item.created_at ?? null;
  const pct = Math.min(
    100,
    Math.max(0, Number(item.completion_percentage ?? item.progress_percentage ?? item.progress ?? 0))
  );
  const quizScore = Number(
    item.quiz_score ?? item.last_quiz_score ?? item.score ?? item.mcq_score ?? item.pct_score ?? 0
  );
  return { id, title, at, pct, quizScore };
}

export function buildWeeklyChartHours(normalized) {
  if (normalized?.weekly_hours_by_day?.length === 7) {
    return normalized.weekly_hours_by_day;
  }
  const total = normalized?.study_hours_this_week ?? 0;
  const v = total / 7;
  return Array.from({ length: 7 }, () => Math.round(v * 10) / 10);
}
