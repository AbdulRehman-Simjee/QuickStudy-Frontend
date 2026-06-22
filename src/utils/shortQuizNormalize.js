export function normalizeShortQuestions(raw) {
  const list = Array.isArray(raw) ? raw : raw?.questions ?? raw?.short_questions ?? raw?.data ?? [];
  return list.map((q, i) => ({
    id: String(q.id ?? q.question_id ?? `sq-${i}`),
    text: String(q.question ?? q.question_text ?? q.text ?? '').trim(),
  }));
}
