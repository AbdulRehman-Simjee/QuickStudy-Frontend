import { api } from './api.js';

function pickSessionId(data) {
  if (!data || typeof data !== 'object') return null;
  return data.session_id ?? data.sessionId ?? data.id ?? data.chat_session_id ?? null;
}

function pickAssistantReply(data) {
  if (!data || typeof data !== 'object') return '';
  return String(
    data.reply ??
      data.response ??
      data.assistant_message ??
      data.answer ??
      data.content ??
      data.message ??
      ''
  ).trim();
}

function normalizeHistoryPayload(data) {
  const raw = Array.isArray(data) ? data : data?.messages ?? data?.history ?? data?.items ?? [];
  if (!Array.isArray(raw)) return [];
  return raw.map((item, i) => {
    const roleRaw = String(item.role ?? item.sender ?? item.from ?? '').toLowerCase();
    const role =
      roleRaw === 'user' || roleRaw === 'human'
        ? 'user'
        : roleRaw === 'assistant' || roleRaw === 'bot' || roleRaw === 'ai' || roleRaw === 'model'
          ? 'assistant'
          : item.user != null
            ? 'user'
            : 'assistant';
    const content = String(
      item.content ?? item.text ?? item.message ?? item.body ?? ''
    ).trim();
    const ts = item.created_at ?? item.timestamp ?? item.at ?? item.time;
    return {
      id: String(item.id ?? `hist-${i}`),
      role,
      content,
      createdAt: ts ? new Date(ts) : new Date(),
    };
  });
}

function postChatStart(path) {
  return api.post(path).then((r) => {
    const id = pickSessionId(r.data);
    if (!id) throw new Error('Invalid chat start response: missing session id');
    return { sessionId: String(id), raw: r.data };
  });
}

async function pickFirstVideoIdFromList() {
  const data = await api.get('/videos').then((r) => r.data);
  const videos = Array.isArray(data) ? data : data?.videos ?? data?.items ?? [];
  const first = videos[0];
  if (!first) return null;
  const id = first.id ?? first.video_id ?? first.uuid ?? null;
  return id != null ? String(id) : null;
}

export const chatService = {
  async start(videoId) {
    if (videoId) {
      return postChatStart(`/chat/start/${videoId}`);
    }
    let generalErr;
    try {
      return await postChatStart('/chat/general/start');
    } catch (e) {
      generalErr = e;
    }
    const fallbackId = await pickFirstVideoIdFromList();
    if (!fallbackId) {
      throw generalErr;
    }
    return postChatStart(`/chat/start/${fallbackId}`);
  },

  sendMessage(sessionId, message) {
    return api.post(`/chat/message/${sessionId}`, { message }).then((r) => ({
      reply: pickAssistantReply(r.data),
      raw: r.data,
    }));
  },

  getHistory(sessionId) {
    return api.get(`/chat/history/${sessionId}`).then((r) => normalizeHistoryPayload(r.data));
  },
};
