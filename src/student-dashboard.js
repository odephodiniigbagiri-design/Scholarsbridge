import './style.css';
import './app.css';
import { supabase } from './supabase.js';
import { esc, naira, planText, studentId, loadPlans, dt, daysLeft, localPhone, toast } from './ui.js';
import { normalizePhone } from './phone.js';
import { stagger } from './fx.js';

const WA_GROUP = 'https://chat.whatsapp.com/G1CzYFmKIGRIQXhROeITRz?s=cl&amp;p=a&amp;iam=2';
const app = document.getElementById('app');
document.getElementById('out').addEventListener('click', async () => { await supabase.auth.signOut(); location.href = '/student-login.html'; });

async function boot() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return void (location.href = '/student-login.html');
  const { data: s } = await supabase.from('students').select('*').eq('user_id', session.user.id).maybeSingle();
  if (!s) { await supabase.auth.signOut(); return void (location.href = '/student-login.html'); }
  const [plans, pay, mocks] = await Promise.all([
    loadPlans(supabase),
    supabase.from('student_payments').select('*').eq('user_id', s.user_id).order('paid_at', { ascending: false }),
    supabase.rpc('sb_mock_list'),
  ]);
  const left = daysLeft(s.access_expires_at), plan = plans.get(s.plan_id);
  const list = Array.isArray(mocks.data) ? mocks.data : [];
  const now = Date.now() + (list[0] ? Date.parse(list[0].server_now) - Date.now() : 0);
  const open = list.filter((r) => !r.attempt_id && now >= Date.parse(r.starts_at) && now <= Date.parse(r.closes_at));
  const prog = list.filter((r) => r.attempt_id && !r.submitted_at && now < Date.parse(r.attempt_ends_at));
  const live = prog.length || open.length;
  const mockText = prog.length ? `Round ${prog[0].round_no} is in progress. Tap to continue.` : open.length ? `Round ${open[0].round_no} is open now. Tap to start.` : list.length ? 'Tap to see your rounds, results and the leaderboard.' : 'Tap to see upcoming mocks and your results.';
  const hour = new Date().getHours(), greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  app.innerHTML = `<section class="welcome"><h1><span class="wave">👋</span> ${greet}, ${esc(s.full_name.split(' ')[0])}</h1>
      <p>${studentId(s.student_no)} · ${esc(planText(plan))}</p></section>
    ${left <= 0 ? `<div class="alert err">Your access has expired. <a href="/register.html?renew=1" style="text-decoration:underline">Renew now</a> to keep learning and taking mocks.</div>`
      : left <= 7 ? `<div class="alert info">Your access ends in ${left} day${left === 1 ? '' : 's'}. <a href="/register.html?renew=1" style="text-decoration:underline">Renew now</a>.</div>` : ''}
    <a class="mock-cta" href="/mocks.html" aria-label="Open Mock Challenge"><span class="ic">🏆</span>
      <span><h2>Mock Challenge${live ? '<span class="live">LIVE</span>' : ''}</h2><p>${esc(mockText)}</p></span>
      <span class="go">Open <i>→</i></span></a>
    <a class="wa-card" href="${WA_GROUP}" target="_blank" rel="noopener noreferrer"><span class="ic">💬</span>
      <span><h2>Join the class WhatsApp group</h2><p>Get announcements, class links and updates from your tutors.</p></span><span class="go">Join group</span></a>
    <div class="grid3">
      <div class="stat"><span>Student ID</span><b>${studentId(s.student_no)}</b></div>
      <div class="stat"><span>Package</span><b style="font-size:1.1rem">${esc(planText(plan))}</b></div>
      <div class="stat"><span>Access</span><b ${left > 0 ? 'data-count' : ''}>${left > 0 ? left + ' days left' : 'Expired'}</b><span>${left > 0 ? 'until ' + dt(s.access_expires_at) : ''}</span></div>
    </div>
    <div class="quick">
      <a class="qk" href="/images/timetable.jpg" target="_blank" rel="noopener"><span class="qi">🗓️</span><b>Class timetable</b><span>See this week's classes</span></a>
      <a class="qk" href="/mocks.html"><span class="qi">📝</span><b>My mock results</b><span>Scores, corrections, leaderboard</span></a>
      <a class="qk" href="/register.html?renew=1"><span class="qi">🔄</span><b>Renew access</b><span>Send a new payment receipt</span></a>
    </div>
    <section class="panel"><h2>My details</h2><form class="frm" id="pf">
      <label>Full name<input id="n" value="${esc(s.full_name)}" maxlength="120" required></label>
      <div class="two"><label>WhatsApp number<input id="w" value="${esc(localPhone(s.whatsapp_number))}" required></label><label>Telegram number<input id="t" value="${esc(localPhone(s.telegram_number))}" required></label></div>
      <p class="muted">Email: ${esc(s.email)}</p><div class="acts"><button class="btn primary sm" type="submit">Save changes</button></div></form></section>
    <section class="panel"><h2>My payments</h2>${(pay.data || []).map((p) => `<div class="li"><b>${dt(p.paid_at)}</b><span>${p.amount_kobo ? naira(p.amount_kobo) : '—'}${p.months ? ' · ' + p.months + ' month' + (p.months > 1 ? 's' : '') : ''}</span></div>`).join('') || '<p class="muted">No payments yet.</p>'}</section>`;
  stagger(app);

  document.getElementById('pf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const w = normalizePhone(document.getElementById('w').value), t = normalizePhone(document.getElementById('t').value);
    if (!w || !t) return toast('Enter valid Nigerian phone numbers.', 'err');
    const { error } = await supabase.rpc('sb_update_my_profile', { p_full_name: document.getElementById('n').value, p_whatsapp: w, p_telegram: t });
    if (error) return toast(error.message, 'err');
    toast('Details saved.');
  });
}
boot().catch((e) => { console.error(e); app.innerHTML = `<div class="alert err">Could not load your dashboard: ${esc(e.message)}</div>`; });
