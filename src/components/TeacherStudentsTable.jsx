export function TeacherStudentsTable({ students, onViewProgress, emptyMessage }) {
  if (students.length === 0 && emptyMessage) {
    return (
      <div className="px-5 py-12 text-center text-sm text-slate-500 sm:px-6">{emptyMessage}</div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-5 py-3 font-semibold sm:px-6">Student Name</th>
            <th className="px-5 py-3 font-semibold sm:px-6">Email</th>
            <th className="px-5 py-3 font-semibold sm:px-6">Videos Uploaded</th>
            <th className="px-5 py-3 font-semibold sm:px-6">Total Quiz Questions</th>
            <th className="px-5 py-3 font-semibold sm:px-6">Average Score</th>
            <th className="px-5 py-3 font-semibold sm:px-6">Last Activity</th>
            <th className="px-5 py-3 font-semibold sm:px-6">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-700">
          {students.map((student) => (
            <tr key={student.id}>
              <td className="px-5 py-3.5 font-semibold text-slate-900 sm:px-6">{student.name}</td>
              <td className="px-5 py-3.5 sm:px-6">{student.email}</td>
              <td className="px-5 py-3.5 sm:px-6">{student.videosUploaded}</td>
              <td className="px-5 py-3.5 sm:px-6">{student.quizzesTaken}</td>
              <td className="px-5 py-3.5 sm:px-6">{student.averageScore}%</td>
              <td className="px-5 py-3.5 sm:px-6">{student.lastActivity}</td>
              <td className="px-5 py-3.5 sm:px-6">
                <button
                  type="button"
                  onClick={() => onViewProgress(student.id)}
                  className="rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-50"
                >
                  View Progress
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
