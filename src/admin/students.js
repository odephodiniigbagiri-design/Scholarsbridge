import { esc, naira, dt, fmt, studentId, planText, loadPlans, accessPill, localPhone, waLink, openDialog, toast, download, csv, MODE, monthStats, ATT, ATT_TARGET } from '../ui.js';

export default async function mount(box, ctx) {
  const { supabase } = ctx;
  const st = { q: '', sort: 'newest', filter: ['all', 'active', 'expired', 'expiring'].includes(ctx.params.get('filter')) ? ctx.params.get('filter') : 'all', off: 0, total: 0, rows: [] };
  const plans = await loadPlans(supabase);
  box.innerHTML = `<div class="ph"><h1>Students</h1><p class="muted">Every admitted student. Search by name, student ID, email or phone, then open a profile.</p></div>
    <div class="toolbar"><input id="q" type="search" placeholder="Search name, ID, email or phone" autocomplete="off">
      <select id="f"><option value="all">All students</option><option value="active">Active</option><option value="expiring">Ending in 7 days</option><option value="expired">Expired</option></select>
      <select id="s"><option value="newest">Newest first</option><option value="name">Name A to Z</option><option value="expiry">Access ending soonest</option></select></div>
    <div class="acts" style="margin-bottom:.8rem"><button class="btn ghost sm" id="csv">Download list (CSV)</button><button class="btn ghost sm" id="json">Backup (JSON)</button></div>
    <p class="muted" id="cnt"></p><div class="list" id="list"></div><div class="acts" style="margin-top:1rem"><button class="btn ghost" id="more" hidden>Load more</button></div>`;
  const $ = (id) => box.querySelector('#' + id);
  $('f').value = st.filter;

  async function search(append) {
    if (!append) { st.off = 0; st.rows = []; }
    const { data, error } = await supabase.rpc('sb_admin_search_students', { p_query: st.q, p_sort: st.sort, p_filter: st.filter, p_limit: 40, p_offset: st.off });
    if (error) { $('list').innerHTML = `<div class="alert err">${esc(error.message)}. Have you run 04-admin-panel.sql?</div>`; return; }
    st.total = data.total; st.rows = st.rows.concat(data.rows); st.off = st.rows.length;
    $('cnt').textContent = `${st.total} student${st.total === 1 ? '' : 's'}`;
    $('list').innerHTML = st.rows.map((s) => `<button class="row" data-no="${s.student_no}"><span><span class="nm">${esc(s.full_name)}</span><br><span class="sb">${studentId(s.student_no)} · ${esc(planText(plans.get(s.plan_id)))}</span></span>
      <span class="rt">${accessPill(s.access_expires_at)}<span class="sb">Joined ${dt(s.created_at)}</span></span></button>`).join('') || '<p class="muted">No students match.</p>';
    $('more').hidden = st.rows.length >= st.total;
  }
  let timer;
  $('q').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { st.q = e.target.value; search(false); }, 300); });
  $('f').addEventListener('change', (e) => { st.filter = e.target.value; search(false); });
  $('s').addEventListener('change', (e) => { st.sort = e.target.value; search(false); });
  $('more').addEventListener('click', () => search(true));
  $('list').addEventListener('click', (e) => { const r = e.target.closest('[data-no]'); if (r) openProfile(Number(r.dataset.no)); });

  async function exportAll() {
    const { data, error } = await supabase.rpc('sb_admin_export_students');
    if (error) { toast(error.message, 'err'); return null; }
    return data;
  }
  $('csv').addEventListener('click', async () => {
    const d = await exportAll(); if (!d) return;
    download(`scholarsbridge-students-${new Date().toISOString().slice(0, 10)}.csv`, csv(d, [
      ['Student ID', (r) => studentId(r.student_no)], ['Name', (r) => r.full_name], ['Email', (r) => r.email],
      ['WhatsApp', (r) => localPhone(r.whatsapp_number)], ['Telegram', (r) => localPhone(r.telegram_number)],
      ['Package', (r) => planText(plans.get(r.plan_id))], ['Access until', (r) => dt(r.access_expires_at)],
      ['Joined', (r) => dt(r.joined_at)], ['Total paid (NGN)', (r) => r.total_paid_kobo / 100]]), 'text/csv');
  });
  $('json').addEventListener('click', async () => {
    const d = await exportAll(); if (!d) return;
    download(`scholarsbridge-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(d, null, 2), 'application/json');
  });

  async function openProfile(no) {
    const d = openDialog('<p class="muted">Loading…</p>', 'wide');
    const { data, error } = await supabase.rpc('sb_admin_student_profile', { p_student_no: no });
    if (error) { d.innerHTML = `<div class="alert err">${esc(error.message)}</div><button class="btn ghost" id="x">Close</button>`; d.querySelector('#x').onclick = () => d.close(); return; }
    const s = data.student, plan = data.plan;
    const att = (await supabase.rpc('sb_admin_student_attendance', { p_student_no: no })).data || [], am = monthStats(att);
    const kv = (pairs) => `<div class="kv">${pairs.map(([k, v]) => `<span>${k}</span><b>${esc(v || 'Not set')}</b>`).join('')}</div>`;
    const li = (arr, f) => arr.map((x) => `<div class="li">${f(x)}</div>`).join('');
    const active = [...plans.values()];
    d.innerHTML = `<div class="dh"><div><h2>${esc(s.full_name)}</h2><p class="muted">${studentId(s.student_no)} · ${accessPill(s.access_expires_at)}</p></div><button class="btn ghost sm" id="x">Close</button></div>
      <div class="acts"><a class="btn primary sm" target="_blank" rel="noopener" href="${esc(waLink(s.whatsapp_number))}">WhatsApp</a>
      <a class="btn ghost sm" href="mailto:${esc(s.email)}">Email</a></div>
      <div class="box"><h3>Contact and package</h3>${kv([['Email', s.email], ['WhatsApp', localPhone(s.whatsapp_number)], ['Telegram', localPhone(s.telegram_number)],
        ['Package', planText(plan)], ['Price', plan ? naira(plan.price_kobo) : ''], ['Access until', dt(s.access_expires_at)], ['Joined', dt(s.created_at)]])}</div>
      <div class="box"><h3>Manage access</h3><div class="frm">
        <div class="two"><label>Add months<select id="em">${[1, 2, 3, 4, 6, 12].map((n) => `<option>${n}</option>`).join('')}</select></label>
        <label>Amount received (₦)<input id="ea" type="number" min="0" placeholder="0"></label></div>
        <label>Note (optional)<input id="en" maxlength="120" placeholder="e.g. cash payment"></label>
        <div class="acts"><button class="btn primary sm" id="ext">Extend access</button></div>
        <div class="two"><label>Change package<select id="cp">${active.map((p) => `<option value="${esc(p.id)}" ${p.id === s.plan_id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
        <label>Or set access end date<input id="sd" type="date" value="${new Date(s.access_expires_at).toISOString().slice(0, 10)}"></label></div>
        <div class="acts"><button class="btn ghost sm" id="chg">Change package</button><button class="btn ghost sm" id="setd">Set end date</button></div></div></div>
      <div class="box"><h3>Payment history</h3>${li(data.payments, (x) => `<b>${dt(x.paid_at)}</b><span>${x.amount_kobo ? naira(x.amount_kobo) : '—'} · ${x.months ? x.months + ' mo · ' : ''}${esc(x.source)}${x.note ? ' · ' + esc(x.note) : ''}</span>`) || '<p class="muted">No payments yet.</p>'}</div>
      ${data.plan_changes.length ? `<div class="box"><h3>Package changes</h3>${li(data.plan_changes, (x) => `<b>${dt(x.changed_at)}</b><span>${esc(x.from_plan)} → ${esc(x.to_plan)}${x.note ? ' · ' + esc(x.note) : ''}</span>`)}</div>` : ''}
      ${data.history.length ? `<div class="box"><h3>Profile edits (kept permanently)</h3>${li(data.history, (x) => `<b>${dt(x.changed_at)}</b><span>${esc(x.field)}: ${esc(x.old_value)} → ${esc(x.new_value)}</span>`)}</div>` : ''}
      <div class="box"><h3>Attendance</h3><p class="muted" style="margin-bottom:.4rem">${am.held ? `This month: ${am.present} of ${am.held} classes (${am.pct}%) · ${am.pct >= ATT_TARGET ? 'on track' : 'below the ' + ATT_TARGET + '% target'}` : 'No finished classes this month yet.'}</p>${li(att.slice(0, 10), (x) => `<b>${esc(x.title)}</b><span>${dt(x.session_date)} · ${(ATT[x.status] || ['', x.status])[1]}</span>`) || '<p class="muted">No classes recorded.</p>'}</div>
      <div class="box"><h3>Mock results</h3>${li(data.mocks, (x) => `<b>Round ${x.round_no}</b><span>${x.submitted_at ? `${x.score}/400 · ${esc((x.subjects || []).join(', '))}` : 'Not submitted'}</span>`) || '<p class="muted">No mocks taken yet.</p>'}</div>
      <div class="box"><h3>Receipts (${data.receipts.length})</h3>${data.receipts.map((r) => `<div class="li"><b>${dt(r.created_at)} · ${esc(r.status)}</b><span>${esc(r.plan_id)} <button class="btn ghost sm" data-rc="${esc(r.receipt_path)}">Open</button></span></div>`).join('') || '<p class="muted">None.</p>'}</div>`;
    d.querySelector('#x').onclick = () => d.close();
    const act = async (fn, okText) => { const { error: e } = await fn; if (e) return toast(e.message, 'err'); toast(okText); d.close(); search(false); openProfile(no); };
    d.querySelector('#ext').onclick = () => act(supabase.rpc('sb_admin_extend_access', { p_student_no: no, p_months: Number(d.querySelector('#em').value), p_amount_kobo: Math.round(Number(d.querySelector('#ea').value || 0) * 100), p_note: d.querySelector('#en').value }), 'Access extended.');
    d.querySelector('#chg').onclick = () => act(supabase.rpc('sb_admin_change_plan', { p_student_no: no, p_plan_id: d.querySelector('#cp').value, p_note: d.querySelector('#en').value }), 'Package changed.');
    d.querySelector('#setd').onclick = () => { const v = d.querySelector('#sd').value; if (!v) return toast('Pick a date.', 'err'); act(supabase.rpc('sb_admin_set_expiry', { p_student_no: no, p_expires_at: new Date(v + 'T23:59:00+01:00').toISOString(), p_note: d.querySelector('#en').value }), 'End date set.'); };
    d.querySelectorAll('[data-rc]').forEach((b) => b.addEventListener('click', async () => {
      const w = window.open('', '_blank');
      const { data: u, error: e } = await supabase.storage.from('payment-receipts').createSignedUrl(b.dataset.rc, 300);
      if (e) { w?.close(); return toast('Could not open receipt.', 'err'); }
      w ? (w.location = u.signedUrl) : (location.href = u.signedUrl);
    }));
  }

  await search(false);
  const open = Number(ctx.params.get('open'));
  if (open) openProfile(open);
}
