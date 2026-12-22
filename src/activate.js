import './style.css';
import './app.css';
import { supabase } from './supabase.js';
import { esc, planText, studentId } from './ui.js';
import { enhancePasswords } from './pw-ui.js';

const app = document.getElementById('app');
const token = new URLSearchParams(location.search).get('token');
const card = (html) => (app.innerHTML = `<div class="auth-card">${html}</div>`);
const problem = (t) => card(`<h1>Link problem</h1><div class="alert err">${esc(t)}</div>
  <a class="btn ghost block" href="/student-login.html">Student login</a>
  <a class="btn primary block" style="margin-top:.6rem" target="_blank" rel="noopener" href="https://wa.me/2347017840583">WhatsApp us for a new link</a>`);

async function start() {
  if (!token) return problem('No activation token found. Please open the full link we sent you.');
  card('<p class="muted">Checking your link…</p>');
  const { data, error } = await supabase.rpc('sb_check_invitation', { p_token: token });
  if (error) return problem('We could not check your link right now. Please try again shortly.');
  if (!data?.valid) return problem('This link is invalid, expired or already used. If you already registered, go to Student login. Otherwise ask us for a new link.');
  form(data);
}

function form(inv) {
  card(`<h1>Welcome, ${esc(inv.full_name.split(' ')[0])}</h1><p class="muted">Your payment is confirmed. Create a password to activate your account.</p>
    <div class="sum"><div><span>Name</span><b>${esc(inv.full_name)}</b></div><div><span>Email (your login)</span><b>${esc(inv.email)}</b></div><div><span>Package</span><b>${esc(planText(inv))}</b></div></div>
    <form id="f" novalidate>
      <label class="fld">Create password<input id="pw" type="password" autocomplete="new-password" minlength="8" required></label>
      <label class="fld">Confirm password<input id="pw2" type="password" autocomplete="new-password" required></label>
      <ul class="rules"><li>At least 8 characters. Mix letters and numbers.</li></ul>
      <div class="alert err" id="m" hidden></div>
      <button class="btn primary block" type="submit">Create my account</button></form>`);
  enhancePasswords(app);
  document.getElementById('f').addEventListener('submit', (e) => { e.preventDefault(); submit(inv); });
}

async function submit(inv) {
  const m = document.getElementById('m'), b = document.querySelector('#f button');
  const err = (t) => { m.hidden = false; m.textContent = t; };
  const pw = document.getElementById('pw').value;
  m.hidden = true;
  if (pw.length < 8) return err('Your password must be at least 8 characters.');
  if (pw !== document.getElementById('pw2').value) return err('The two passwords do not match.');
  b.disabled = true; b.textContent = 'Creating account…';
  try {
    const email = inv.email.trim().toLowerCase();
    const { data: s } = await supabase.auth.getSession();
    if (s.session && s.session.user.email?.toLowerCase() !== email) await supabase.auth.signOut({ scope: 'local' });
    let session = (await supabase.auth.getSession()).data.session;
    if (!session) {
      const { data, error } = await supabase.auth.signUp({ email, password: pw, options: { data: { full_name: inv.full_name } } });
      if (error && /already (been )?registered/i.test(error.message)) {
        const r = await supabase.auth.signInWithPassword({ email, password: pw });
        if (r.error) throw new Error('An account with this email already exists and the password does not match it. Use the password you set before, or contact us.');
        session = r.data.session;
      } else if (error) throw error;
      else session = data.session;
      if (!session) throw new Error('Your account was created but no session started. Please contact us; do not pay again.');
    }
    const { data: res, error: rErr } = await supabase.rpc('sb_complete_registration', { p_token: token });
    if (rErr) throw new Error(/invalid_invitation/.test(rErr.message) ? 'This link was already used or has expired.' : /email_mismatch/.test(rErr.message) ? 'This link belongs to a different email address.' : rErr.message);
    card(`<h1>You are in!</h1><div class="alert ok">Your student ID is ${studentId(res.student_no)}. Redirecting to your dashboard…</div>`);
    setTimeout(() => (location.href = '/student-dashboard.html'), 1500);
  } catch (e) {
    err(/password|weak|short/i.test(e.message) ? 'That password is too weak. Try a longer one with letters and numbers.' : e.message || 'Something went wrong. Please try again.');
    b.disabled = false; b.textContent = 'Create my account';
  }
}

start();
