import { api } from './api.js';

export const progressService = {
  getByVideo(videoId) {
    return api.get(`/progress/${videoId}`).then((r) => r.data);
  },
};
