import { api } from './api.js';

export const quizService = {
  /** @deprecated legacy paths */
  getForVideo(videoId) {
    return api.get(`/videos/${videoId}/quiz`).then((r) => r.data);
  },

  submitAttempt(videoId, answers) {
    return api.post(`/videos/${videoId}/quiz/submit`, { answers }).then((r) => r.data);
  },

  /** GET /quiz/mcq/video/{videoId} */
  getMCQs(videoId) {
    return api.get(`/quiz/mcq/video/${videoId}`).then((response) => {
      console.log('[quizService] GET /quiz/mcq/video response:', response.data);
      return response.data;
    });
  },

  /** POST /assessment/submit/mcq/{videoId} body: { answers: [{ question_id, selected_option }] } */
  submitMcq(videoId, payload) {
    return api.post(`/assessment/submit/mcq/${videoId}`, payload).then((r) => r.data);
  },

  /** GET /quiz/short/video/{videoId} */
  getShortQuestions(videoId) {
    return api.get(`/quiz/short/video/${videoId}`).then((response) => {
      console.log('[quizService] GET /quiz/short/video response:', response.data);
      return response.data;
    });
  },

  /** POST /assessment/submit/short/{videoId} body: { answers: [{ question_id, student_answer }] } */
  submitShort(videoId, payload) {
    return api.post(`/assessment/submit/short/${videoId}`, payload).then((r) => r.data);
  },

  /** GET /quiz/flashcards/video/{videoId} */
  getFlashcards(videoId) {
    return api.get(`/quiz/flashcards/video/${videoId}`).then((response) => {
      console.log('[quizService] GET /quiz/flashcards/video response:', response.data);
      return response.data;
    });
  },

  // Backward-compatible aliases
  getMcq(videoId) {
    return this.getMCQs(videoId);
  },

  getShortQuiz(videoId) {
    return this.getShortQuestions(videoId);
  },

  getFlashcardsDeck(videoId) {
    return this.getFlashcards(videoId);
  },

  getProgress() {
    return api.get('/progress').then((r) => r.data);
  },

  generateMcq(videoId) {
    return api.post(`/quiz/generate/mcq/${videoId}`).then((r) => r.data);
  },

  generateShort(videoId) {
    return api.post(`/quiz/generate/short/${videoId}`).then((r) => r.data);
  },

  generateFlashcards(videoId) {
    return api.post(`/quiz/generate/flashcards/${videoId}`).then((r) => r.data);
  },
};
