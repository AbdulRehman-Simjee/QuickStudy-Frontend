import { api } from './api.js';

export const resultsService = {
  get(videoId) {
    return api.get(`/results/${videoId}`).then((r) => r.data);
  },
};
