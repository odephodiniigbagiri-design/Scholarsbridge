import './style.css';
import './mock.css';
import './app.css';
import { supabase } from './supabase.js';
import { esc } from './ui.js';
import { normalizePhone } from './phone.js';
import { fmtDuration } from './mock-common.js';

const WA = 'https://wa.me/2347017840583';
const box = document.getElementById('fm');
const KEY = 'sb_free_attempt';
const store = { get: () => { try { return localStorage.getItem(KEY); } catch { return null; } }, set: (v) => { try { localStorage.setItem(KEY, v); } catch { /* ignore */ } } };
const params = new URLSearchParams(location.search);
const isId = (s) => /^[0-9a-f-]{36}$/i.test(s || '');

function cta(text = 'Want more?') {
  return `<section class="fm-cta"><h2>${text}</h2><p>Registered students get full corrections with explanations, a leaderboard with cash prizes for the top 3, live classes, notes and video lessons.</p>
    <div class="cta center"><a class="btn primary" href="/register.html">Register now</a><a class="btn ghost" target="_blank" rel="noopener" href="${WA}?text=${encodeURIComponent('Hello, I just took the free mock on your website and I would like to register.')}">Chat on WhatsApp</a></div></section>`;
}

async function showResult(id) {
  box.innerHTML = '<p class="status">Loading your result…</p>';
  const { data: r, error } = await supabase.rpc('sb_free_mock_result', { p_attempt: id });
  if (error) { console.error(error); box.innerHTML = `<p class="status error">We could not load your result. ${esc(error.message)}</p><a class="btn ghost" href="/free-mock.html">Back</a>`; return; }
  store.set(id);
  const rows = Object.entries(r.subject_scores || {});
  box.innerHTML = `<div class="mc-score"><div class="mc-score__k">${esc(r.full_name)}, your score</div><div class="mc-score__n">${r.score}<small style="font-size:.4em;opacity:.7">/${r.out_of}</small></div>
      <div class="mc-stats"><span class="mc-stat">${r.correct_count} of ${r.total_questions} correct</span><span class="mc-stat">Time: ${fmtDuration(r.time_taken_seconds)}</span>${r.better_than != null ? `<span class="mc-stat">Better than ${r.better_than}% of free takers</span>` : ''}</div></div>
    <div class="mc-bars">${rows.map(([s, v]) => `<div class="mc-bar"><span>${esc(s)}</span><div class="mc-bar__track"><div class="mc-bar__fill" style="width:${v.score}%"></div></div><b>${v.score}</b></div>`).join('')}</div>
    ${cta('Want to see where you went wrong?')}<p class="muted" style="text-align:center;margin-top:1rem;font-size:.85rem">The free mock can be taken once per WhatsApp number.</p>`;
}

async function showForm() {
  const savedId = store.get();
  if (isId(savedId)) {
    const { data } = await supabase.rpc('sb_free_mock_get', { p_attempt: savedId });
    if (data?.status === 'in_progress') {
      box.innerHTML = `<div class="mc-hero"><p class="mc-hero__k">You have a free mock in progress</p><p class="mc-hero__s">Your timer is still running.</p><a class="btn primary" href="/free-mock-exam.html?attempt=${savedId}">Continue your mock</a></div>`;
      return;
    }
    if (data?.status === 'submitted') return showResult(savedId);
  }
  const { data: info, error } = await supabase.rpc('sb_free_mock_info');
  if (error) { console.error(error); box.innerHTML = '<p class="status error">We could not load the free mock right now. Check your internet and refresh the page.</p>'; return; }
  if (!info?.enabled) { box.innerHTML = `<div class="mc-hero"><p class="mc-hero__k">The free mock is not open right now</p><p class="mc-hero__s">Check back soon, or register to join the full Mock Challenge.</p><a class="btn primary" href="/register.html">Register now</a></div>`; return; }
  const subjects = info.subjects || [];
  box.innerHTML = `<form class="mc-form" id="ff" novalidate onsubmit="return false"><h3>${esc(info.title)}: your details</h3>
    <p class="lede">${info.duration_minutes} minutes. The timer starts as soon as you tap Start.</p>
    <label class="field-label" for="n">Full name</label><input class="input" id="n" maxlength="120" autocomplete="name" placeholder="Your full name">
    <label class="field-label" for="c">Course you want to study</label><input class="input" id="c" maxlength="120" placeholder="e.g. Medicine and Surgery">
    <label class="field-label" for="w">WhatsApp number</label><input class="input" id="w" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="e.g. 08012345678">
    <label class="field-label">Choose 3 subjects (English is compulsory)</label>
    <div class="mc-checks"><label class="mc-check"><input type="checkbox" checked disabled><span>English Language (compulsory)</span></label>
      ${subjects.map((s) => `<label class="mc-check"><input type="checkbox" name="s" value="${esc(s)}"><span>${esc(s)}</span></label>`).join('')}</div>
    <div style="position:absolute;left:-9999px" aria-hidden="true"><input id="web" tabindex="-1" autocomplete="off"></div>
    <p class="muted" style="font-size:.8rem">We use your WhatsApp number to send your result and tell you about our classes.</p>
    <p class="status error" id="err" hidden></p><button class="btn primary block" id="go" type="submit">Start free mock</button></form>`;
  const $ = (id) => document.getElementById(id), checks = [...box.querySelectorAll('input[name=s]')];
  const showErr = (t) => { $('err').textContent = t; $('err').hidden = false; };
  checks.forEach((c) => c.addEventListener('change', () => { const full = checks.filter((x) => x.checked).length >= 3; checks.forEach((o) => (o.disabled = full && !o.checked)); }));
  $('ff').addEventListener('submit', async () => {
    $('err').hidden = true;
    if ($('web').value) return;
    const picked = checks.filter((c) => c.checked).map((c) => c.value), phone = normalizePhone($('w').value);
    if ($('n').value.trim().length < 2) return showErr('Enter your full name.');
    if ($('c').value.trim().length < 2) return showErr('Enter the course you want to study.');
    if (!phone) return showErr('Enter a valid Nigerian WhatsApp number, e.g. 08012345678.');
    if (picked.length !== 3) return showErr('Choose exactly 3 subjects. English is already included.');
    $('go').disabled = true; $('go').textContent = 'Starting…';
    const { data, error: e } = await supabase.rpc('sb_free_mock_start', { p_full_name: $('n').value, p_course: $('c').value, p_whatsapp: phone, p_subjects: picked });
    if (e) { $('go').disabled = false; $('go').textContent = 'Start free mock'; return showErr(/fetch|network/i.test(e.message) ? 'We could not reach the server. Check your internet and try again.' : e.message); }
    store.set(data.attempt_id);
    location.href = `/free-mock-exam.html?attempt=${data.attempt_id}`;
  });
}

const resultId = params.get('result');
(isId(resultId) ? showResult(resultId) : showForm()).catch((e) => { console.error(e); box.innerHTML = '<p class="status error">Something went wrong. Please refresh the page.</p>'; });
