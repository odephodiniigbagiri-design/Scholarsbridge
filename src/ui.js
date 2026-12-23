export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const naira = (k) => '₦' + (k / 100).toLocaleString('en-NG');
export const studentId = (n) => 'SB' + String(n).padStart(5, '0');
export const fmt = (d) => new Date(d).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' });
export const MODE = { online: 'Online', physical: 'Online + Physical' };
export const planText = (p) => (p ? `${MODE[p.mode]} · ${p.months === 1 ? '1 month' : p.months + ' months'}` : '');
export async function loadPlans(supabase) {
  const { data } = await supabase.rpc('sb_public_plans');
  return new Map((data || []).map((p) => [p.id, p]));
}

// ---------- admin helpers ----------
export const dt = (d) => new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
export const daysLeft = (iso) => Math.ceil((new Date(iso) - Date.now()) / 864e5);
export const localPhone = (n) => (n ? '0' + String(n).replace(/^234/, '') : '');
export const waLink = (n, text) => `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
export function accessPill(iso) {
  const d = daysLeft(iso);
  if (d <= 0) return '<span class="badge rejected">Expired</span>';
  if (d <= 7) return `<span class="badge pending">${d} day${d === 1 ? '' : 's'} left</span>`;
  return `<span class="badge verified">Active · ${d} days</span>`;
}
export function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function csv(rows, cols) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [cols.map((c) => q(c[0])).join(','), ...rows.map((r) => cols.map((c) => q(c[1](r))).join(','))].join('\n');
}
export function toast(text, kind = 'ok') {
  const t = document.createElement('div');
  t.className = 'toast ' + kind; t.textContent = text; document.body.append(t);
  setTimeout(() => t.remove(), 3500);
}
export function openDialog(html, cls = '') {
  const d = document.createElement('dialog');
  if (cls) d.className = cls;
  d.innerHTML = html; document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.showModal();
  return d;
}

// ---------- attendance helpers ----------
export const lagosMonth = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' }).slice(0, 7);
export function monthStats(records, month = lagosMonth(Date.now())) {
  const held = records.filter((r) => lagosMonth(r.session_date) === month && (r.status === 'present' || r.status === 'absent'));
  const present = held.filter((r) => r.status === 'present').length;
  return { held: held.length, present, pct: held.length ? Math.round((present * 100) / held.length) : null };
}
export const ATT = { present: ['verified', 'Present'], absent: ['rejected', 'Absent'], open: ['pending', 'Link open'], upcoming: ['reg', 'Upcoming'] };
export const ATT_TARGET = 70;

// The public website address used in links we send to students (activation + attendance links).
// Set VITE_SITE_URL in your hosting settings; falls back to the address you are on.
export const siteOrigin = () => String(import.meta.env.VITE_SITE_URL || location.origin).replace(/\/+$/, '');

// ---------- YouTube helpers ----------
export function parseYouTubeId(input) {
  const s = String(input || '').trim();
  if (!s) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  let u;
  try { u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch { return null; }
  const h = u.hostname.replace(/^(www|m)\./, '');
  let id = null;
  if (h === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (h.endsWith('youtube.com') || h.endsWith('youtube-nocookie.com')) {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else { const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([^/?]+)/); if (m) id = m[2]; }
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}
export const ytThumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
export const ytEmbed = (id, autoplay = false) => `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1${autoplay ? '&autoplay=1' : ''}`;
export const VIDEO_SUBJECTS = ['Use of English', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Literature in English', 'Oral English', 'Past Questions', 'Other'];
