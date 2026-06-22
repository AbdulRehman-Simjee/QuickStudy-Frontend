import { api } from './api.js';

export const videoService = {
  list() {
    return api.get('/videos/').then((r) => r.data);
  },

  getById(videoId) {
    return api.get(`/videos/${videoId}`).then((r) => r.data);
  },

  processAll(videoId) {
    return api.post(`/videos/process-all/${videoId}`).then((r) => r.data);
  },

  rename(videoId, title) {
    return api
      .patch(`/videos/${videoId}/rename`, { title }, {
        headers: {
          'Content-Type': 'application/json',
        },
      })
      .then((r) => r.data);
  },

  remove(videoId) {
    return api.delete(`/videos/${videoId}`).then((r) => r.data);
  },

  upload(formData, onProgress) {
    return api
      .post('/videos/upload', formData, {
        onUploadProgress: onProgress,
        timeout: 600000,
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
      })
      .then((r) => r.data);
  },

  /** POST /videos/upload-youtube — body: { url, title } */
  uploadFromYoutube({ url, title }) {
    return api
      .post(
        '/videos/upload-youtube',
        { url, title },
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 600000,
        }
      )
      .then((r) => r.data);
  },

  getTranscript(videoId) {
    return api.get(`/videos/${videoId}/transcript`).then((r) => r.data);
  },

  getSummary(videoId) {
    return api.get(`/videos/${videoId}/summary`).then((r) => r.data);
  },
};
