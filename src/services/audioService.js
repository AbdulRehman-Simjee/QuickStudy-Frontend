import { api } from './api.js';

export const audioService = {
  get(videoId) {
    return api.get(`/audio/${videoId}`).then((r) => r.data);
  },

  extract(videoId) {
    return api.post(`/audio/extract/${videoId}`).then((r) => r.data);
  },
};
