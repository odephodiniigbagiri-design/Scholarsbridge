import './style.css';
import './app.css';
import { supabase } from './supabase.js';
import { esc, siteOrigin } from './ui.js';

const WA = 'https://wa.me/2347017840583';
const app = document.getElementById('app');
app.innerHTML = `<div class="auth-card"><span class="pill">Password help</span><h1 style="margin-top:.6rem">Forgot your password?</h1>
  <p class="muted">Enter the email you registered with. We will email you a link to choose a new password.</p>
  <form id="f" novalidate onsubmit="return false"><label class="fld">Email address<input id="e" type="email" autocomplete="email" inputmode="email" required placeholder="Your registered email"></label>
    <div class="alert err" id="m" hidden></div><button class="btn primary block" id="go" type="submit">Send reset link</button></form>
  <div id="sent" hidden><div class="alert ok" id="st"></div>
    <p class="muted" style="font-size:.88rem">Nothing in your inbox after a few minutes? Check your spam or junk folder. The link works once.</p>
    <button class="btn ghost block" id="again" type="button" disabled>Send again</button>
    <a class="btn ghost block" style="margin-top:.6rem" target="_blank" rel="noopener" href="${WA}">WhatsApp the administrator</a></div>
  <p class="xlink"><a href="/student-login.html">Back to sign in</a></p></div>`;
const $ = (id) => document.getElementById(id);
let timer;

function friendly(e) {
  const m = String(e?.message || '');
  if (e?.status === 429 || /rate limit|too many|security purposes|seconds/i.test(m)) return 'Too many requests. Please wait a few minutes, then try again.';
  if (/failed to fetch|network|load failed/i.test(m)) return "We couldn't reach the server. Check your internet connection and try again.";
  if (e?.code === 'email_address_not_authorized' || /not authorized|sending (recovery|reset)? ?email|smtp/i.test(m)) return "Our email service is not fully set up yet, so the reset email could not be sent. Please WhatsApp the administrator and we will reset your password for you.";
  return "We couldn't send the email right now. Please try again in a moment, or WhatsApp the administrator for help.";
}
function cooldown() {
  let left = 60; $('again').disabled = true; clearInterval(timer);
  const tick = () => { $('again').textContent = left > 0 ? `Send again in ${left}s` : 'Send again'; if (left <= 0) { $('again').disabled = false; clearInterval(timer); } left -= 1; };
  timer = setInterval(tick, 1000); tick();
}
async function send(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${siteOrigin()}/reset-password.html` });
  if (error) throw error;
}
$('f').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const m = $('m'); m.hidden = true;
  const email = $('e').value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { m.hidden = false; m.textContent = 'Please enter a valid email address.'; return; }
  $('go').disabled = true; $('go').textContent = 'Sending…';
  try {
    await send(email);
    // Same message whether or not the email has an account, so nobody can use this page to find out who is registered.
    $('st').textContent = `If an account exists for ${email}, we have sent a link to it. Open the email and tap the link to choose a new password.`;
    $('f').hidden = true; $('sent').hidden = false; cooldown();
    $('again').onclick = async () => {
      $('again').disabled = true;
      try { await send(email); cooldown(); } catch (e) { $('st').textContent = friendly(e); $('st').className = 'alert err'; $('again').disabled = false; }
    };
  } catch (e) {
    console.error('forgot-password error:', e);
    m.hidden = false; m.textContent = friendly(e);
    const d = [e?.status, e?.code, e?.message].filter(Boolean).join(' · ');
    if (d) { const sm = document.createElement('small'); sm.style.cssText = 'display:block;margin-top:.5rem;font-weight:500;opacity:.85'; sm.textContent = 'Details for the administrator: ' + d; m.append(sm); }
  }
  $('go').disabled = false; $('go').textContent = 'Send reset link';
});
