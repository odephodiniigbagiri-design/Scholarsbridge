import { esc, naira, studentId, dt } from '../ui.js';

export default async function mount(box, ctx) {
  const { data: o, error } = await ctx.supabase.rpc('sb_admin_overview');
  if (error) { box.innerHTML = `<div class="alert err">Could not load: ${esc(error.message)}. Have you run 03-mocks.sql and 04-admin-panel.sql?</div>`; return; }
  ctx.badge('payments', o.pending_payments);
  const tile = (href, n, title, sub, hot) =>
    `<a class="tile${hot && n > 0 ? ' hot' : ''}" href="${href}"><span class="n">${n}</span><b>${title}</b><span>${sub}</span></a>`;
  box.innerHTML = `<div class="ph"><h1>Overview</h1><p class="muted">Everything at a glance.</p></div>
    <div class="attn">
      ${tile('#payments', o.pending_payments, 'Waiting for verification', 'Check your bank, then approve.', true)}
      ${tile('#payments?tab=verified', o.awaiting_activation, 'Approved, not yet activated', 'Students who have not used their link.', true)}
      ${tile('#students?filter=expiring', o.expiring_soon, 'Access ending in 7 days', 'Remind them to renew.', true)}
      ${tile('#students?filter=expired', o.students_expired, 'Expired access', 'Students who need to renew.', false)}
    </div>
    <div class="band">
      <div><div class="lab">Students admitted</div><div class="num">${o.students_total}</div></div>
      <div><div class="lab">Active now</div><div class="num">${o.students_active}</div></div>
      <div><div class="lab">New this week</div><div class="num">${o.new_this_week}</div></div>
      <div><div class="lab">Revenue this month</div><div class="num">${naira(o.revenue_month_kobo)}</div></div>
      <div><div class="lab">Total revenue</div><div class="num">${naira(o.revenue_total_kobo)}</div></div>
    </div>
    <div class="band light">
      <div><div class="lab">Online (active)</div><div class="num">${o.online_active}</div></div>
      <div><div class="lab">Online + Physical (active)</div><div class="num">${o.physical_active}</div></div>
      <div><div class="lab">Rejected payments</div><div class="num">${o.rejected_payments}</div></div>
      <div><div class="lab">Mock rounds live</div><div class="num">${o.mock_rounds_published}</div></div>
      <div><div class="lab">Mocks submitted</div><div class="num">${o.mock_submitted}</div></div>
    </div>
    <section class="panel"><h2>Latest students</h2>
      ${(o.recent_students || []).map((s) => `<a class="row" style="margin-bottom:.5rem" href="#students?open=${s.student_no}">
        <span><span class="nm">${esc(s.full_name)}</span><br><span class="sb">${studentId(s.student_no)}</span></span><span class="rt">${dt(s.created_at)}</span></a>`).join('') || '<p class="muted">No students yet.</p>'}
    </section>`;
}
