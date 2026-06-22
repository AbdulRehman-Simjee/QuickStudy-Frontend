import { api } from './api.js';

export const summaryService = {
  get(videoId) {
    return api.get(`/summaries/${videoId}`).then((r) => r.data);
  },

  generate(videoId) {
    return api.post(`/summaries/generate/${videoId}`).then((r) => r.data);
  },
};
