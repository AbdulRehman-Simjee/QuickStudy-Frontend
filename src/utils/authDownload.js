import { API_BASE_URL, TOKEN_KEY } from '../services/api.js';

/**
 * GET a binary file with JWT, save as download (blob + temporary anchor).
 * @param {string} path - Absolute path on API host, e.g. `/download/summary-pdf/1`
 * @param {string} [fallbackFilename] - Used if Content-Disposition has no filename
 */
export async function downloadAuthenticatedFile(path, fallbackFilename = 'download') {
  const token = localStorage.getItem(TOKEN_KEY);
  const base = API_BASE_URL.replace(/\/$/, '');
  const p = path.startsWith('/') ? path : `/${path}`;
  const url = `${base}${p}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (res.status === 401) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('quickstudy_user');
    if (!window.location.pathname.startsWith('/login')) {
      window.location.assign('/login');
    }
    throw new Error('Session expired. Please sign in again.');
  }

  if (!res.ok) {
    let message = `Download failed (${res.status})`;
    const ct = res.headers.get('content-type') ?? '';
    try {
      if (ct.includes('application/json')) {
        const j = await res.json();
        const d = j?.detail ?? j?.message;
        if (typeof d === 'string') message = d;
        else if (Array.isArray(d) && d[0]?.msg) message = d.map((x) => x.msg).join(' ');
      } else {
        const t = await res.text();
        if (t && t.length < 500) message = t;
      }
    } catch {
      /* keep default message */
    }
    throw new Error(message);
  }

  const blob = await res.blob();

  let filename = fallbackFilename;
  const cd = res.headers.get('content-disposition');
  if (cd) {
    const star = /filename\*=(?:UTF-8'')?([^;\n]+)/i.exec(cd);
    const plain = /filename="?([^";\n]+)"?/i.exec(cd);
    if (star?.[1]) {
      try {
        filename = decodeURIComponent(star[1].trim());
      } catch {
        filename = star[1].trim();
      }
    } else if (plain?.[1]) {
      filename = plain[1].trim();
    }
  }
  if (!/\.pdf$/i.test(filename) && /\.pdf$/i.test(fallbackFilename)) {
    filename = fallbackFilename;
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
