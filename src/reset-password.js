import './style.css';
import './app.css';
import { supabase } from './supabase.js';
import { enhancePasswords } from './pw-ui.js';

const app = document.getElementById('app');
// Read the link markers now: the Supabase client clears them from the address.
const marks = location.hash + location.search;
const linkError = /error=|error_code=/.test(marks);
const looksLikeRecovery = /type=recovery|access_token=|[?&]code=/.test(marks);
app.innerHTML = `<div class="auth-card"><span class="pill">Password help</span><h1 style="margin-top:.6rem">Choose a new password</h1>
  <p class="muted" id="lede">Checking your reset link…</p>
  <form id="f" novalidate hidden onsubmit="return false">
    <label class="fld">New password<input id="p1" type="password" autocomplete="new-password" required></label>
    <label class="fld">Confirm new password<input id="p2" type="password" autocomplete="new-password" required></label>
    <ul class="pw-rules"><li id="r1">At least 8 characters</li><li id="r2">Both passwords match</li></ul>
    <div class="alert err" id="m" hidden></div><button class="btn primary block" id="go" type="submit">Save new password</button></form>
  <div id="bad" hidden><a class="btn primary block" href="/forgot-password.html">Get a new link</a><a class="btn ghost block" style="margin-top:.6rem" href="/student-login.html">Back to sign in</a></div></div>`;
enhancePasswords(app);
const $ = (id) => document.getElementById(id);
let state = 'checking';
const err = (t) => { $('m').hidden = false; $('m').textContent = t; };
function showForm() { if (state !== 'checking') return; state = 'ready'; $('lede').textContent = 'Type a new password you will remember, then confirm it.'; $('f').hidden = false; $('p1').focus(); }
function showInvalid(t) {
  if (state !== 'checking') return; state = 'invalid';
  $('lede').textContent = t || 'This reset link is not valid. It may have expired or already been used. Request a new one and open the newest email.';
  $('bad').hidden = false;
}
function rules() {
  $('r1').dataset.ok = $('p1').value ? String($('p1').value.length >= 8) : '';
  $('r2').dataset.ok = $('p2').value ? String($('p1').value === $('p2').value) : '';
  $('m').hidden = true;
}
function friendly(e) {
  const m = String(e?.message || '');
  if (/different from the old|same as the old/i.test(m)) return 'Your new password must be different from your old one. Please choose another.';
  if (/weak|easy to guess|pwned|compromised/i.test(m)) return 'That password is too easy to guess. Try a longer one that mixes letters and numbers.';
  if (/at least \d+ char|too short/i.test(m)) return 'Your password must contain at least 8 characters.';
  if (/session|jwt|expired|not authenticated/i.test(m)) return 'Your reset link has expired. Please request a new one.';
  if (/failed to fetch|network|load failed/i.test(m)) return "We couldn't reach the server. Check your internet connection and try again.";
  return m || "We couldn't save your new password. Please try again.";
}
$('p1').addEventListener('input', rules); $('p2').addEventListener('input', rules);
supabase.auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY') showForm(); });
$('f').addEventListener('submit', async (ev) => {
  ev.preventDefault(); $('m').hidden = true;
  const a = $('p1').value, b = $('p2').value;
  if (a.length < 8) return err(`Your password needs at least 8 characters${a ? ` (it has ${a.length})` : ''}.`);
  if (a !== b) return err('The two passwords do not match. Tap the eye icon to check what you typed.');
  $('go').disabled = true; $('go').textContent = 'Saving…';
  try {
    const { error } = await supabase.auth.updateUser({ password: a });
    if (error) throw error;
    await supabase.auth.signOut();
    $('f').hidden = true; $('lede').textContent = 'Your password has been changed. Taking you to sign in…';
    setTimeout(() => location.replace('/student-login.html?reset=true'), 1500);
  } catch (e) {
    console.error('reset-password error:', e);
    err(friendly(e)); $('go').disabled = false; $('go').textContent = 'Save new password';
  }
});
if (linkError) showInvalid('This reset link has expired or was already used. Request a new one and open the newest email.');
else setTimeout(async () => {
  if (state !== 'checking') return;
  const { data } = await supabase.auth.getSession();
  if (looksLikeRecovery && data?.session) showForm(); else showInvalid();
}, 2500);
