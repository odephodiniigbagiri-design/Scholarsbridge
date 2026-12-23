import './style.css';
import './app.css';
import { supabase } from './supabase.js';
import { esc, naira, planText, studentId, loadPlans, dt, daysLeft, localPhone, toast, monthStats, ATT, ATT_TARGET, ytThumb } from './ui.js';
import { normalizePhone } from './phone.js';
import { stagger } from './fx.js';

const TIPS = [
  'Do 20 past questions today, then read every explanation, even for the ones you got right.',
  'Study in 45-minute blocks with a 10-minute break. Your brain keeps more that way.',
  'English is compulsory for every UTME student, so give it a little time every single day.',
  'Write down every mistake from a mock and revise that topic within 48 hours.',
  'Sleep at least 7 hours. Tired students forget what they studied.',
  'Remember the 70% attendance rule. Join every live class this month.',
  'Teach a topic out loud to a friend. If you can explain it, you know it.',
  'Take your mock like the real exam: phone on silent, timer on, no help.',
  'Start with your weakest subject while your mind is fresh.',
  'Small daily progress beats last-minute cramming. Do something today.',
];
const WA_GROUP = 'https://chat.whatsapp.com/G1CzYFmKIGRIQXhROeITRz?s=cl&amp;p=a&amp;iam=2';
const app = document.getElementById('app');
document.getElementById('out').addEventListener('click', async () => { await supabase.auth.signOut(); location.href = '/student-login.html'; });

async function boot() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return void (location.href = '/student-login.html');
  const { data: s } = await supabase.from('students').select('*').eq('user_id', session.user.id).maybeSingle();
  if (!s) { await supabase.auth.signOut(); return void (location.href = '/student-login.html'); }
  const [plans, pay, mocks, att, vids] = await Promise.all([
    loadPlans(supabase),
    supabase.from('student_payments').select('*').eq('user_id', s.user_id).order('paid_at', { ascending: false }),
    supabase.rpc('sb_mock_list'),
    supabase.rpc('sb_student_attendance'),
    supabase.rpc('sb_videos_list'),
  ]);
  const left = daysLeft(s.access_expires_at), plan = plans.get(s.plan_id);
  const list = Array.isArray(mocks.data) ? mocks.data : [];
  const now = Date.now() + (list[0] ? Date.parse(list[0].server_now) - Date.now() : 0);
  const open = list.filter((r) => !r.attempt_id && now >= Date.parse(r.starts_at) && now <= Date.parse(r.closes_at));
  const prog = list.filter((r) => r.attempt_id && !r.submitted_at && now < Date.parse(r.attempt_ends_at));
  const live = prog.length || open.length;
  const mockText = prog.length ? `Round ${prog[0].round_no} is in progress. Tap to continue.` : open.length ? `Round ${open[0].round_no} is open now. Tap to start.` : list.length ? 'Tap to see your rounds, results and the leaderboard.' : 'Tap to see upcoming mocks and your results.';
  const recs = Array.isArray(att.data) ? att.data : [], ms = monthStats(recs);
  const monthName = new Date().toLocaleDateString('en-NG', { month: 'long', timeZone: 'Africa/Lagos' });
  const row = (r) => { const [k, t] = ATT[r.status] || ['', r.status]; return `<div class="li"><b>${esc(r.title)}</b><span>${dt(r.session_date)} <span class="badge ${k}">${t}</span></span></div>`; };
  const attHtml = `<section class="panel"><h2>Class attendance</h2><div class="attsum">
      <div class="ring ${ms.pct == null ? '' : ms.pct >= ATT_TARGET ? 'ok' : 'low'}" data-pct="${ms.pct ?? 0}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="trk" cx="50" cy="50" r="42"></circle><circle class="val" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="0 100"></circle></svg><b>${ms.pct == null ? '–' : ms.pct + '%'}</b></div>
      <div><b>${ms.held ? `${monthName}: present for ${ms.present} of ${ms.held} classes` : `No finished classes in ${monthName} yet`}</b>
      <p class="muted">${ms.pct == null ? `You need at least ${ATT_TARGET}% attendance every month.` : ms.pct >= ATT_TARGET ? `You are above the ${ATT_TARGET}% monthly target. Keep it up!` : `Below the ${ATT_TARGET}% monthly target. Attend the upcoming classes to bring it up.`}</p></div></div>
      <p class="muted" style="margin-bottom:.6rem">To mark attendance, open the link your tutor posts in class.</p>
      ${recs.slice(0, 8).map(row).join('') || '<p class="muted">No classes recorded yet. Your attendance will show here after your first class.</p>'}
      ${recs.length > 8 ? `<details><summary class="muted" style="cursor:pointer;margin-top:.5rem">Show earlier classes (${recs.length - 8})</summary>${recs.slice(8).map(row).join('')}</details>` : ''}</section>`;
  const vdata = vids.data || {}, vlist = (vdata.videos || []).slice().sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const watchedN = vlist.filter((v) => v.watched).length;
  const videoHtml = `<section class="panel vsec"><div class="vh"><h2>Video lessons</h2><a class="btn primary sm" href="/videos.html">See all videos →</a></div>
    ${vdata.access_active === false ? '<p class="muted">Renew your access to watch the video lessons.</p>' : vlist.length ? `<p class="muted" style="margin-bottom:.7rem">Watched ${watchedN} of ${vlist.length}. Tap a video to play it.</p>
    <div class="vscroll">${vlist.slice(0, 8).map((v) => `<a class="vcard vmini" href="/videos.html?v=${v.id}"><span class="vthumb" style="background-image:url('${ytThumb(v.youtube_id)}')"><span class="vplay">▶</span>${v.watched ? '<span class="vcheck">✓</span>' : ''}</span><span class="vbody"><span class="vsub">${esc(v.subject)}</span><b class="vtitle">${esc(v.title)}</b></span></a>`).join('')}</div>` : '<p class="muted">Video lessons will appear here soon.</p>'}</section>`;
  const hour = new Date().getHours(), greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const tipI = Math.floor(Date.now() / 864e5) % TIPS.length;
  app.innerHTML = `<section class="welcome"><span class="glow"></span><span class="spark sp1">✦</span><span class="spark sp2">✦</span><span class="spark sp3">★</span>
      <div class="wtxt"><h1><span class="wave">👋</span> ${greet}, ${esc(s.full_name.split(' ')[0])}</h1>
      <p>${studentId(s.student_no)} · ${esc(planText(plan))}</p>
      <div class="wchips"><span>📚 Keep learning</span><span>🎯 Aim for 320+</span></div></div>
      <img class="kids" src="/images/students.webp" width="740" height="487" alt="Smiling students holding their books" fetchpriority="high" decoding="async"></section>
    ${left <= 0 ? `<div class="alert err">Your access has expired. <a href="/register.html?renew=1" style="text-decoration:underline">Renew now</a> to keep learning and taking mocks.</div>`
      : left <= 7 ? `<div class="alert info">Your access ends in ${left} day${left === 1 ? '' : 's'}. <a href="/register.html?renew=1" style="text-decoration:underline">Renew now</a>.</div>` : ''}
    <a class="mock-cta" href="/mocks.html" aria-label="Open Mock Challenge"><span class="ic">🏆</span>
      <span><h2>Mock Challenge${live ? '<span class="live">LIVE</span>' : ''}</h2><p>${esc(mockText)}</p></span>
      <span class="go">Open <i>→</i></span></a>
    <a class="wa-card" href="${WA_GROUP}" target="_blank" rel="noopener noreferrer"><span class="ic">💬</span>
      <span><h2>Join the class WhatsApp group</h2><p>Get announcements, class links and updates from your tutors.</p></span><span class="go">Join group</span></a>
    <div class="grid3">
      <div class="stat s1"><i class="si">🎓</i><span>Student ID</span><b>${studentId(s.student_no)}</b></div>
      <div class="stat s2"><i class="si">📦</i><span>Package</span><b style="font-size:1.1rem">${esc(planText(plan))}</b></div>
      <div class="stat s3"><i class="si">⏳</i><span>Access</span><b ${left > 0 ? 'data-count' : ''}>${left > 0 ? left + ' days left' : 'Expired'}</b><span>${left > 0 ? 'until ' + dt(s.access_expires_at) : ''}</span></div>
    </div>
    <div class="tip"><span class="tb">💡</span><div><b>Tip of the day</b><p id="tipTxt">${esc(TIPS[tipI])}</p></div><button type="button" id="tipNext" class="btn light sm">Another tip</button></div>
    ${videoHtml}
    <div class="quick">
      <a class="qk" href="/videos.html"><span class="qi">🎬</span><b>Video lessons</b><span>Watch recorded classes</span></a>
      <a class="qk" href="/images/timetable.jpg" target="_blank" rel="noopener"><span class="qi">🗓️</span><b>Class timetable</b><span>See this week's classes</span></a>
      <a class="qk" href="/mocks.html"><span class="qi">📝</span><b>My mock results</b><span>Scores, corrections, leaderboard</span></a>
      <a class="qk" href="/register.html?renew=1"><span class="qi">🔄</span><b>Renew access</b><span>Send a new payment receipt</span></a>
    </div>
    ${attHtml}
    <section class="panel"><h2>My details</h2><form class="frm" id="pf">
      <label>Full name<input id="n" value="${esc(s.full_name)}" maxlength="120" required></label>
      <div class="two"><label>WhatsApp number<input id="w" value="${esc(localPhone(s.whatsapp_number))}" required></label><label>Telegram number<input id="t" value="${esc(localPhone(s.telegram_number))}" required></label></div>
      <p class="muted">Email: ${esc(s.email)}</p><div class="acts"><button class="btn primary sm" type="submit">Save changes</button></div></form></section>
    <section class="panel"><h2>My payments</h2>${(pay.data || []).map((p) => `<div class="li"><b>${dt(p.paid_at)}</b><span>${p.amount_kobo ? naira(p.amount_kobo) : '—'}${p.months ? ' · ' + p.months + ' month' + (p.months > 1 ? 's' : '') : ''}</span></div>`).join('') || '<p class="muted">No payments yet.</p>'}</section>`;
  stagger(app);
  let ti = tipI;
  document.getElementById('tipNext').addEventListener('click', () => {
    ti = (ti + 1) % TIPS.length; const el = document.getElementById('tipTxt');
    el.style.opacity = 0; setTimeout(() => { el.textContent = TIPS[ti]; el.style.opacity = 1; }, 180);
  });
  requestAnimationFrame(() => requestAnimationFrame(() => { const r = app.querySelector('.ring'); if (r) r.querySelector('.val').setAttribute('stroke-dasharray', `${r.dataset.pct} 100`); }));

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
