import './style.css';
import './app.css';
import { supabase } from './supabase.js';
import { esc } from './ui.js';
import { stagger } from './fx.js';
import { enhancePasswords } from './pw-ui.js';

const app = document.getElementById('app');
const out = document.getElementById('out');
const SECTIONS = [
  ['overview', 'Overview', () => import('./admin/overview.js')],
  ['payments', 'Payments', () => import('./admin/payments.js')],
  ['students', 'Students', () => import('./admin/students.js')],
  ['mocks', 'Mock Challenge', () => import('./admin/mocks.js')],
  ['free-mock', 'Free Mock', () => import('./admin/free-mock.js')],
  ['videos', 'Videos', () => import('./admin/videos.js')],
  ['plans', 'Packages', () => import('./admin/plans.js')],
  ['attendance', 'Attendance', () => import('./admin/attendance.js')],
];
let params = new URLSearchParams();

out.addEventListener('click', async () => { await supabase.auth.signOut(); location.reload(); });

function showLogin(err = '') {
  out.hidden = true;
  app.innerHTML = `<form class="auth-card" id="lf"><h1>Admin login</h1><p class="muted">Sign in to manage ScholarsBridge.</p>
    <label class="fld">Email<input id="e" type="email" autocomplete="username" required></label>
    <label class="fld">Password<input id="p" type="password" autocomplete="current-password" required></label>
    <p class="forgot"><a href="/forgot-password.html">Forgot password?</a></p>
    <div class="alert err" id="m" ${err ? '' : 'hidden'}>${esc(err)}</div>
    <button class="btn primary block" type="submit">Sign in</button><p class="xlink">Are you a student? <a href="/student-login.html">Student login</a></p></form>`;
  enhancePasswords(app);
  document.getElementById('lf').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const m = document.getElementById('m');
    const { error } = await supabase.auth.signInWithPassword({ email: document.getElementById('e').value.trim(), password: document.getElementById('p').value });
    if (error) { m.hidden = false; m.textContent = 'Wrong email or password.'; return; }
    boot();
  });
}

const ctx = {
  supabase,
  get params() { return params; },
  go(hash) { location.hash = hash; },
  badge(name, n) {
    const b = document.querySelector(`[data-badge="${name}"]`);
    if (b) b.textContent = n > 0 ? String(n) : '';
  },
};

async function route() {
  const [idRaw, qs = ''] = (location.hash || '#overview').slice(1).split('?');
  const id = SECTIONS.some((s) => s[0] === idRaw) ? idRaw : 'overview';
  params = new URLSearchParams(qs);
  document.querySelectorAll('.side a').forEach((a) => (a.dataset.id === id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const view = document.getElementById('view');
  const box = document.createElement('div');   // fresh container, so old listeners disappear
  view.replaceChildren(box);
  const sec = SECTIONS.find((s) => s[0] === id);
  if (!sec[2]) {
    box.innerHTML = `<div class="ph"><h1>Attendance</h1></div><div class="soon-card"><b>Class attendance is coming in the next step.</b><p>Tutor links, student sign-in and the 70% monthly rule will live here.</p></div>`;
    return;
  }
  box.innerHTML = '<p class="muted">Loading…</p>';
  try { await (await sec[2]()).default(box, ctx); stagger(box); }
  catch (e) { console.error(e); box.innerHTML = `<div class="alert err">Could not open this section: ${esc(e.message)}</div>`; }
}

async function boot() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return showLogin();
  const { data: ok } = await supabase.rpc('sb_is_admin');
  if (!ok) { await supabase.auth.signOut(); return showLogin('This account is not an admin.'); }
  out.hidden = false;
  app.innerHTML = `<div class="adm"><nav class="side" aria-label="Admin sections">${SECTIONS.map(([id, label]) =>
    `<a href="#${id}" data-id="${id}">${label}${id === 'payments' ? '<span class="cnt" data-badge="payments"></span>' : ''}</a>`).join('')}</nav>
    <main class="view" id="view"></main></div>`;
  addEventListener('hashchange', route);
  supabase.rpc('sb_admin_overview').then(({ data }) => data && ctx.badge('payments', data.pending_payments));
  route();
}

boot();
