import { api } from './api.js';

export const transcriptService = {
  get(videoId) {
    return api.get(`/transcripts/${videoId}`).then((r) => r.data);
  },

  generate(videoId) {
    return api.post(`/transcripts/generate/${videoId}`).then((r) => r.data);
  },
};
