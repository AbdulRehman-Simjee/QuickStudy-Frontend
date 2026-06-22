const LETTERS = ['A', 'B', 'C', 'D'];

export function normalizeMcqQuestions(raw) {
  const list = Array.isArray(raw) ? raw : raw?.questions ?? raw?.mcqs ?? raw?.data ?? [];
  return list.map((q, i) => {
    const id = q.id ?? q.question_id ?? `q-${i}`;
    const text = q.question ?? q.question_text ?? q.text ?? '';
    let options = [];
    if (Array.isArray(q.options) && q.options.length) {
      options = q.options.slice(0, 4).map((o) => (typeof o === 'string' ? o : o?.text ?? String(o)));
    } else {
      options = [q.option_a, q.option_b, q.option_c, q.option_d].map((x) =>
        x != null ? String(x) : ''
      );
    }
    while (options.length < 4) options.push('');
    return { id, text, options };
  });
}

export function letterFromIndex(idx) {
  return LETTERS[idx] ?? String(idx);
}

export function normalizeFlashcards(raw) {
  const list = Array.isArray(raw) ? raw : raw?.flashcards ?? raw?.cards ?? raw?.data ?? [];
  return list.map((c, i) => ({
    id: c.id ?? c.flashcard_id ?? `fc-${i}`,
    term: c.term ?? c.front ?? c.title ?? c.keyword ?? '',
    definition: c.definition ?? c.back ?? c.explanation ?? c.description ?? '',
  }));
}

export function pickVideoTitle(video) {
  if (!video || typeof video !== 'object') return 'Video';
  return video.title ?? video.name ?? video.video_title ?? 'Video';
}
