import './style.css';
import './app.css';
import { supabase } from './supabase.js';
import { esc, dt } from './ui.js';

const app = document.getElementById('app');
const code = new URLSearchParams(location.search).get('code');
app.innerHTML = `<div class="auth-card">
  <span class="pill">Class attendance</span><h1 style="margin-top:.6rem">Mark your attendance</h1>
  <div id="msg" class="alert info" role="status" aria-live="polite">Checking your attendance link…</div>
  <div id="info" class="sum" hidden></div>
  <button class="btn primary block" id="mark" type="button" hidden>Mark me present</button>
  <a class="btn primary block" id="login" href="/student-login.html" hidden>Sign in to continue</a>
  <a class="btn ghost block" id="renew" href="/register.html?renew=1" style="margin-top:.6rem" hidden>Renew my access</a>
  <a class="btn ghost block" id="dash" href="/student-dashboard.html" style="margin-top:.6rem" hidden>Go to my dashboard</a></div>`;
const $ = (id) => document.getElementById(id);
const say = (t, kind = 'info') => { $('msg').className = 'alert ' + kind; $('msg').textContent = t; };
const time = (iso) => new Date(iso).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' });

function showClass(i) {
  $('info').hidden = false;
  $('info').innerHTML = `<div><span>Class</span><b>${esc(i.title || 'Class')}</b></div><div><span>When</span><b>${i.session_date ? new Date(i.session_date).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : ''}</b></div>${i.audience === 'physical' ? '<div><span>For</span><b>Online + Physical students</b></div>' : ''}`;
}
function marked(at) {
  say('You are marked present for this class' + (at ? ` (${new Date(at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}).` : '.'), 'ok');
  $('mark').hidden = true; $('dash').hidden = false;
}

async function start() {
  if (!code) { say('No attendance link found. Open the link your tutor posts in the class group when class starts.', 'err'); $('dash').hidden = false; return; }
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    say('Please sign in with your student account to mark your attendance.');
    $('login').href = `/student-login.html?next=${encodeURIComponent(`/attend.html?code=${code}`)}`;
    $('login').hidden = false; return;
  }
  const { data: i, error } = await supabase.rpc('sb_attendance_link_info', { p_code: code });
  if (error) { console.error(error); return say(error.message || 'We could not check this link.', 'err'); }
  if (i.reason === 'invalid') return say('This attendance link is not valid. Please use the latest link from your tutor.', 'err');
  showClass(i);
  if (i.already_marked) return marked(i.marked_at);
  if (!i.valid) return say('This attendance link has expired. Ask your tutor for a new one.', 'err');
  if (!i.enrolled) {
    if (i.access_expired) { $('renew').hidden = false; return say('Your access has expired. Renew your payment to join class and mark attendance.', 'err'); }
    if (!i.is_student) return say('Only registered students can mark attendance.', 'err');
    return say('This class is only for Online + Physical students.', 'err');
  }
  say(`Check that this is your class, then tap the button. This link expires at ${time(i.expires_at)}.`);
  $('mark').hidden = false;
}

$('mark').addEventListener('click', async () => {
  const b = $('mark'); b.disabled = true; b.textContent = 'Marking…';
  const { data, error } = await supabase.rpc('sb_mark_attendance', { p_code: code });
  if (error) { console.error(error); say(error.message || 'We could not mark your attendance. Please try again.', 'err'); b.textContent = 'Mark me present'; b.disabled = false; return; }
  marked(data.marked_at);
});
start().catch((e) => { console.error(e); say('Something went wrong. Please refresh the page or contact us.', 'err'); });
