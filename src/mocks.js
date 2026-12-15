import './style.css';
import './mock.css';
import { supabase } from './supabase.js';
import { stagger } from './fx.js';
import { el, fmtDate, fmtCountdown, clockOffset, requireStudent } from './mock-common.js';

const app = document.getElementById('app');
app.innerHTML = `
  <main class="mcx">
    <header class="mcx-banner">
      <span class="chip">Mock Challenge</span>
      <h1>Mock Challenge</h1>
      <p class="lede">Standard JAMB-style mocks you can write on your phone or laptop. Everyone is ranked on one leaderboard, and the top 3 win cash prizes.</p>
    </header>
    <section id="mcMsg" class="status">Loading…</section>
    <section id="mcBody" class="mcx-body" hidden>
      <div id="mcAccess"></div>
      <div id="mcNext"></div>
      <div id="mcForm"></div>
      <div class="mcx-cols">
        <div><h3 class="section-title">All rounds</h3><div id="mcRounds" class="mc-list"></div></div>
        <div><h3 class="section-title">My history</h3><div id="mcHistory" class="mc-list"></div></div>
      </div>
    </section>
  </main>`;
const msg = document.getElementById('mcMsg');
const body = document.getElementById('mcBody');
let rows = [], offset = 0, reloading = false, myName = '';
const nowMs = () => Date.now() + offset;

function stateOf(ch) {
  const start = Date.parse(ch.starts_at), closes = Date.parse(ch.closes_at), now = nowMs();
  if (ch.attempt_id) {
    if (ch.submitted_at) return 'submitted';
    return now < Date.parse(ch.attempt_ends_at) ? 'inprogress' : 'submitted';
  }
  if (now < start) return 'upcoming';
  return now <= closes ? 'open' : 'missed';
}
function countdownSpan(targetMs, cls = 'mc-cd') {
  const s = el('strong', { class: cls });
  s.dataset.cd = String(targetMs);
  s.textContent = fmtCountdown(targetMs - nowMs());
  return s;
}
const pill = (k, t) => el('span', { class: 'mc-pill', 'data-k': k, text: t });
function resultsText(ch) {
  const at = Date.parse(ch.results_at);
  if (nowMs() >= at) return ch.score != null ? `Score: ${ch.score}/400` : 'Results ready';
  return `Results at ${new Date(at).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}`;
}

function renderAccess() {
  const box = document.getElementById('mcAccess');
  box.replaceChildren();
  if (rows.length && rows[0].access_active === false) {
    box.append(el('div', { class: 'mc-warn' },
      el('b', { text: 'Your access has expired.' }),
      el('span', { text: ' You can still see your past results, but you need to renew to start new mocks. ' }),
      el('a', { href: '/register.html?renew=1', text: 'Renew now' })));
  }
}
function renderNext() {
  const box = document.getElementById('mcNext');
  box.replaceChildren();
  const prog = rows.find((r) => stateOf(r) === 'inprogress');
  if (prog) {
    box.append(el('div', { class: 'mc-hero' },
      el('p', { class: 'mc-hero__k', text: `Round ${prog.round_no} is in progress` }),
      el('a', { class: 'btn primary', href: `/mock-exam.html?attempt=${prog.attempt_id}`, text: 'Continue your mock' })));
    return;
  }
  const open = rows.find((r) => stateOf(r) === 'open');
  if (open) {
    const b = el('button', { class: 'btn primary', type: 'button', text: 'Start Mock' });
    b.addEventListener('click', () => openForm(open));
    box.append(el('div', { class: 'mc-hero' },
      el('p', { class: 'mc-hero__k', text: `Round ${open.round_no} is open now` }),
      el('p', { class: 'mc-hero__s', text: `${open.duration_minutes} minutes. The timer starts as soon as you begin.` }), b));
    return;
  }
  const up = rows.filter((r) => stateOf(r) === 'upcoming').sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))[0];
  if (up) {
    box.append(el('div', { class: 'mc-hero' },
      el('p', { class: 'mc-hero__k', text: `Round ${up.round_no} starts in` }),
      countdownSpan(Date.parse(up.starts_at), 'mc-cd mc-big'),
      el('p', { class: 'mc-hero__s', text: fmtDate(Date.parse(up.starts_at)) })));
    return;
  }
  box.append(el('div', { class: 'mc-hero' },
    el('p', { class: 'mc-hero__k', text: 'No mock is scheduled right now' }),
    el('p', { class: 'mc-hero__s', text: 'We will announce the next round on Telegram. Check back soon.' })));
}
function renderRounds() {
  const list = document.getElementById('mcRounds');
  list.replaceChildren();
  if (!rows.length) { list.textContent = 'No rounds have been published yet.'; return; }
  for (const ch of rows) {
    const st = stateOf(ch);
    const left = el('div', {}, el('h4', { text: `Round ${ch.round_no}` }),
      el('p', { text: fmtDate(Date.parse(ch.starts_at)) }),
      el('p', { class: 'mc-note', text: `${ch.duration_minutes} minutes` }));
    const right = el('div', { class: 'mc-right' });
    if (st === 'upcoming') right.append(pill('upcoming', 'Upcoming'), el('p', { class: 'mc-note' }, 'Starts in ', countdownSpan(Date.parse(ch.starts_at))));
    else if (st === 'open') {
      const b = el('button', { class: 'btn primary sm', type: 'button', text: 'Start' });
      b.addEventListener('click', () => openForm(ch));
      right.append(pill('open', 'Open now'), b);
    } else if (st === 'inprogress') right.append(pill('open', 'In progress'), el('a', { class: 'btn primary sm', href: `/mock-exam.html?attempt=${ch.attempt_id}`, text: 'Continue' }));
    else if (st === 'submitted') right.append(pill('done', 'Submitted'), el('p', { class: 'mc-note', text: resultsText(ch) }));
    else right.append(pill('missed', 'Closed'));
    list.append(el('div', { class: 'mc-row' }, left, right));
  }
}
function renderHistory() {
  const list = document.getElementById('mcHistory');
  list.replaceChildren();
  const done = rows.filter((r) => stateOf(r) === 'submitted');
  if (!done.length) { list.textContent = 'You have not taken a mock yet. Your results and corrections will stay here.'; return; }
  for (const ch of done.sort((a, b) => b.round_no - a.round_no)) {
    const released = ch.results_at && nowMs() >= Date.parse(ch.results_at);
    list.append(el('div', { class: 'mc-row' },
      el('div', {}, el('h4', { text: `Round ${ch.round_no}` }), el('p', { text: released && ch.score != null ? `Score: ${ch.score}/400` : resultsText(ch) })),
      el('a', { class: 'btn ghost sm', href: `/mock-review.html?attempt=${ch.attempt_id}`, text: released ? 'Results & corrections' : 'Open' })));
  }
}
function render() { renderAccess(); renderNext(); renderRounds(); renderHistory(); }

async function openForm(ch) {
  const box = document.getElementById('mcForm');
  box.replaceChildren(el('p', { class: 'status', text: 'Loading subjects…' }));
  const { data, error } = await supabase.rpc('sb_mock_subjects', { p_challenge: ch.id });
  if (error) { box.replaceChildren(el('p', { class: 'status error', text: error.message })); return; }
  const subjects = Array.isArray(data) ? data : [];
  const name = el('input', { class: 'input', maxlength: '120', placeholder: 'Your full name', autocomplete: 'name' });
  name.value = myName;
  const course = el('input', { class: 'input', maxlength: '120', placeholder: 'e.g. Medicine and Surgery' });
  const checks = subjects.map((s) => {
    const cb = el('input', { type: 'checkbox', value: s });
    return { s, cb, label: el('label', { class: 'mc-check' }, cb, el('span', { text: s })) };
  });
  const err = el('p', { class: 'status error', hidden: '' });
  const go = el('button', { class: 'btn primary block', type: 'button', text: `Start now (${ch.duration_minutes} min)` });
  const chosen = () => checks.filter((c) => c.cb.checked);
  const showErr = (t) => { err.textContent = t; err.hidden = false; };
  for (const c of checks) {
    c.cb.addEventListener('change', () => {
      const full = chosen().length >= 3;
      for (const o of checks) o.cb.disabled = full && !o.cb.checked;
    });
  }
  go.addEventListener('click', async () => {
    err.hidden = true;
    if (name.value.trim().length < 2) return showErr('Enter your full name.');
    if (course.value.trim().length < 2) return showErr('Enter the course you are applying for.');
    if (chosen().length !== 3) return showErr('Choose exactly 3 subjects. English is already included.');
    go.disabled = true;
    const { data: res, error: e } = await supabase.rpc('sb_mock_start', {
      p_challenge: ch.id, p_full_name: name.value.trim(), p_course: course.value.trim(), p_subjects: chosen().map((c) => c.s),
    });
    if (e) { go.disabled = false; return showErr(e.message); }
    location.href = `/mock-exam.html?attempt=${res.attempt_id}`;
  });
  box.replaceChildren(el('div', { class: 'mc-form' },
    el('h3', { text: `Round ${ch.round_no}: your details` }),
    el('p', { class: 'lede', text: 'These appear on the leaderboard so everyone can see who is who.' }),
    el('label', { class: 'field-label', text: 'Full name' }), name,
    el('label', { class: 'field-label', text: 'Course you are applying for' }), course,
    el('label', { class: 'field-label', text: 'Choose 3 subjects (English is compulsory)' }),
    el('div', { class: 'mc-checks' },
      el('label', { class: 'mc-check' }, el('input', { type: 'checkbox', checked: '', disabled: '' }), el('span', { text: 'English Language (compulsory)' })),
      ...checks.map((c) => c.label)),
    err, go));
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function load() {
  const { data, error } = await supabase.rpc('sb_mock_list');
  if (error) throw error;
  rows = Array.isArray(data) ? data : [];
  offset = rows.length ? clockOffset(rows[0].server_now) : 0;
  render();
}
setInterval(() => {
  let due = false;
  for (const n of document.querySelectorAll('[data-cd]')) {
    const left = Number(n.dataset.cd) - nowMs();
    n.textContent = fmtCountdown(left);
    if (left <= 0) due = true;
  }
  if (due && !reloading) { reloading = true; load().catch(console.error).finally(() => setTimeout(() => (reloading = false), 3000)); }
}, 1000);

(async () => {
  const user = await requireStudent(msg);
  if (!user) return;
  try {
    const { data: me } = await supabase.from('students').select('full_name').eq('user_id', user.id).maybeSingle();
    myName = me?.full_name || '';
    await load();
    msg.hidden = true; body.hidden = false; stagger(document.getElementById('app'));
  } catch (e) {
    console.error('Mock Challenge error:', e);
    msg.className = 'status error';
    msg.textContent = /registered students/i.test(e.message || '') ? e.message : 'We could not load the Mock Challenge. Please refresh, or contact us.';
  }
})();
