import './style.css';
import './app.css';
import { supabase } from './supabase.js';
import { esc, naira, planText, studentId, loadPlans, dt, daysLeft, localPhone, toast } from './ui.js';
import { normalizePhone } from './phone.js';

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
  const mockText = prog.length ? `Round ${prog[0].round_no} is in progress` : open.length ? `Round ${open[0].round_no} is open now` : list.length ? 'See your rounds and results' : 'No mock published yet';

  app.innerHTML = `<div class="top"><h1>Hello, ${esc(s.full_name.split(' ')[0])}</h1></div>
    ${left <= 0 ? `<div class="alert err">Your access has expired. <a href="/register.html?renew=1" style="text-decoration:underline">Renew now</a> to keep learning and taking mocks.</div>`
      : left <= 7 ? `<div class="alert info">Your access ends in ${left} day${left === 1 ? '' : 's'}. <a href="/register.html?renew=1" style="text-decoration:underline">Renew now</a>.</div>` : ''}
    <div class="grid3">
      <div class="stat"><span>Student ID</span><b>${studentId(s.student_no)}</b></div>
      <div class="stat"><span>Package</span><b style="font-size:1.1rem">${esc(planText(plan))}</b></div>
      <div class="stat"><span>Access</span><b>${left > 0 ? left + ' days left' : 'Expired'}</b><span>${left > 0 ? 'until ' + dt(s.access_expires_at) : ''}</span></div>
    </div>
    <a class="tile" href="/mocks.html" style="margin-bottom:1rem"><span class="n" style="font-size:1.3rem">Mock Challenge</span><b>${esc(mockText)}</b><span>Write mocks, see corrections and the leaderboard. Top 3 win cash prizes.</span></a>
    <section class="panel"><h2>My details</h2><form class="frm" id="pf">
      <label>Full name<input id="n" value="${esc(s.full_name)}" maxlength="120" required></label>
      <div class="two"><label>WhatsApp number<input id="w" value="${esc(localPhone(s.whatsapp_number))}" required></label><label>Telegram number<input id="t" value="${esc(localPhone(s.telegram_number))}" required></label></div>
      <p class="muted">Email: ${esc(s.email)}</p><div class="acts"><button class="btn primary sm" type="submit">Save changes</button></div></form></section>
    <section class="panel"><h2>My payments</h2>${(pay.data || []).map((p) => `<div class="li"><b>${dt(p.paid_at)}</b><span>${p.amount_kobo ? naira(p.amount_kobo) : '—'}${p.months ? ' · ' + p.months + ' month' + (p.months > 1 ? 's' : '') : ''}</span></div>`).join('') || '<p class="muted">No payments yet.</p>'}
      <div class="acts" style="margin-top:.8rem"><a class="btn ghost sm" href="/register.html?renew=1">Renew or pay again</a></div></section>`;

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
