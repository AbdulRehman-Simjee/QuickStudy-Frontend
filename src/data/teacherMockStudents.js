/** Mock class roster & progress until teacher analytics API exists. */

export const TEACHER_MOCK_STUDENTS = [
  {
    id: 's-1',
    name: 'Ayesha Khan',
    email: 'ayesha.khan@iqra.edu.pk',
    videosUploaded: 6,
    quizzesTaken: 14,
    averageScore: 82,
    lastActivity: '2 hours ago',
  },
  {
    id: 's-2',
    name: 'Ahmed Raza',
    email: 'ahmed.raza@iqra.edu.pk',
    videosUploaded: 4,
    quizzesTaken: 10,
    averageScore: 76,
    lastActivity: 'Yesterday',
  },
  {
    id: 's-3',
    name: 'Fatima Noor',
    email: 'fatima.noor@iqra.edu.pk',
    videosUploaded: 8,
    quizzesTaken: 18,
    averageScore: 89,
    lastActivity: '30 mins ago',
  },
];

/** Per-student detail for StudentProgressPage */
export const TEACHER_MOCK_STUDENT_PROGRESS = {
  's-1': {
    videos: [
      { id: 'v1', title: 'Introduction to ML', completionPct: 100, updatedAt: '2026-04-28T10:00:00Z' },
      { id: 'v2', title: 'Neural Networks Basics', completionPct: 72, updatedAt: '2026-04-27T14:30:00Z' },
      { id: 'v3', title: 'Data Preprocessing', completionPct: 45, updatedAt: '2026-04-26T09:15:00Z' },
    ],
    quizzes: [
      { label: 'Quiz — Introduction to ML', scorePct: 88, takenAt: '2026-04-28T11:00:00Z' },
      { label: 'Quiz — Neural Networks Basics', scorePct: 76, takenAt: '2026-04-27T16:00:00Z' },
    ],
  },
  's-2': {
    videos: [
      { id: 'v4', title: 'Python Fundamentals', completionPct: 90, updatedAt: '2026-04-25T08:00:00Z' },
      { id: 'v5', title: 'OOP in Python', completionPct: 55, updatedAt: '2026-04-24T12:00:00Z' },
    ],
    quizzes: [{ label: 'Quiz — Python Fundamentals', scorePct: 71, takenAt: '2026-04-25T10:00:00Z' }],
  },
  's-3': {
    videos: [
      { id: 'v6', title: 'Linear Algebra Review', completionPct: 100, updatedAt: '2026-04-29T09:00:00Z' },
      { id: 'v7', title: 'Calculus for ML', completionPct: 92, updatedAt: '2026-04-28T13:20:00Z' },
      { id: 'v8', title: 'Probability', completionPct: 68, updatedAt: '2026-04-27T10:00:00Z' },
    ],
    quizzes: [
      { label: 'Quiz — Linear Algebra Review', scorePct: 94, takenAt: '2026-04-29T10:30:00Z' },
      { label: 'Quiz — Calculus for ML', scorePct: 85, takenAt: '2026-04-28T15:00:00Z' },
    ],
  },
};

export function getTeacherMockProgress(studentId) {
  return TEACHER_MOCK_STUDENT_PROGRESS[studentId] ?? null;
}

export function getTeacherMockStudent(studentId) {
  return TEACHER_MOCK_STUDENTS.find((s) => s.id === studentId) ?? null;
}
