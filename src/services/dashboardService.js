import { api } from './api.js';

export const dashboardService = {
  get() {
    return api.get('/dashboard').then((r) => r.data);
  },
  getTeacher() {
    return api.get('/teacher/dashboard').then((r) => r.data);
  },
  getStudentProgress(studentId) {
    return api.get(`/teacher/student/${studentId}/progress`).then((r) => r.data);
  },
};
