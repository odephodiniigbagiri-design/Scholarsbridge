import { supabase } from './supabase.js';

export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids);
  return n;
}
export function fmtDate(ms) {
  return new Date(ms).toLocaleString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}
export function fmtCountdown(ms) {
  let s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  const p = (x) => String(x).padStart(2, '0');
  return d > 0 ? `${d}d ${p(h)}h ${p(m)}m ${p(s)}s` : `${p(h)}h ${p(m)}m ${p(s)}s`;
}
export function fmtDuration(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}
// Difference between the server clock and this phone's clock, so timers cannot be cheated by changing the phone time.
export const clockOffset = (serverNowIso) => Date.parse(serverNowIso) - Date.now();

export async function requireStudent(messageEl) {
  let user = null;
  try { user = (await supabase.auth.getUser()).data?.user || null; } catch { user = null; }
  if (!user) {
    messageEl.textContent = 'Please sign in to continue. ';
    messageEl.append(el('a', { href: '/student-login.html', text: 'Go to student login' }));
  }
  return user;
}
// Public address of a question picture (stored in the "mock-images" bucket).
export function mockImageUrl(path) {
  return path ? supabase.storage.from('mock-images').getPublicUrl(path).data.publicUrl : null;
}
// A Google search that asks for an explanation of one question.
export function explainUrl(q) {
  const o = q.options || {};
  const text = [
    `Explain why the correct answer is ${q.correct}. ${o[q.correct] ?? ''} for this JAMB ${q.subject || ''} question:`,
    q.question, `A. ${o.A ?? ''}`, `B. ${o.B ?? ''}`, `C. ${o.C ?? ''}`, `D. ${o.D ?? ''}`,
  ].join(' ').replace(/\s+/g, ' ').trim().slice(0, 1500);
  return 'https://www.google.com/search?q=' + encodeURIComponent(text);
}
