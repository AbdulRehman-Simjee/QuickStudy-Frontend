export function formatPlanDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

/** Estimated end of Pro access when cancelling (one month from today). */
export function getNextMonthDate(from = new Date()) {
  const d = new Date(from);
  d.setMonth(d.getMonth() + 1);
  return d;
}

export function readProExpiresAt(source) {
  if (!source || typeof source !== 'object') return null;
  const v = source.pro_expires_at ?? source.proExpiresAt ?? null;
  return v != null && String(v).trim() !== '' ? v : null;
}
