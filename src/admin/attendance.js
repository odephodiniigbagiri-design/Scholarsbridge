import { esc, fmt, openDialog, toast, download, csv, studentId, localPhone, waLink, MODE, ATT_TARGET, siteOrigin } from '../ui.js';

const nowLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const monthNow = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' }).slice(0, 7);

export default async function mount(box, ctx) {
  const { supabase } = ctx;
  let tab = 'sessions';
  box.innerHTML = `<div class="ph"><h1>Class attendance</h1><p class="muted">Make a 30-minute link for each class. Students open it, sign in and tap "Mark me present".</p></div>
    <div class="subtabs"><button class="tab" data-t="sessions">Classes</button><button class="tab" data-t="report">Monthly report (${ATT_TARGET}% rule)</button></div><div id="pane"></div>`;
  const pane = box.querySelector('#pane'), $ = (id) => pane.querySelector('#' + id);
  box.querySelector('.subtabs').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; draw(); } });
  const draw = () => { box.querySelectorAll('.subtabs .tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.t === tab))); (tab === 'sessions' ? sessions : report)(); };

  function showLink(title, res) {
    const url = `${siteOrigin()}/attend.html?code=${encodeURIComponent(res.token)}`;
    const until = new Date(res.expires_at).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' });
    const msg = `Class attendance for "${title}". Tap to mark yourself present (link works until ${until}): ${url}`;
    const d = openDialog(`<h2>Attendance link</h2><p class="muted">Post this in the class group. It expires at <b>${until}</b> (30 minutes).</p>
      <textarea rows="3" readonly>${esc(url)}</textarea><div class="acts"><button class="btn primary" id="cp">Copy link</button>
      <a class="btn ghost" target="_blank" rel="noopener" href="${esc(waLink('', msg))}">Share on WhatsApp</a><button class="btn ghost" id="cl">Close</button></div>`);
    d.querySelector('textarea').addEventListener('focus', (e) => e.target.select());
    d.querySelector('#cp').onclick = async (e) => { try { await navigator.clipboard.writeText(url); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Press and hold to copy'; } };
    d.querySelector('#cl').onclick = () => d.close();
  }

  async function sessions() {
    pane.innerHTML = `<section class="panel"><h2>Start a class</h2><form class="frm" id="f"><label>Class title<input id="t" maxlength="120" required placeholder="e.g. Physics: Motion and Forces"></label>
      <div class="two"><label>Class date and time<input id="d" type="datetime-local" value="${nowLocal()}"></label>
      <label>Who is it for?<select id="a"><option value="all">All students</option><option value="physical">Online + Physical students only</option></select></label></div>
      <div class="acts"><button class="btn primary" type="submit">Generate 30-minute link</button></div></form></section>
      <div class="acts" style="margin-bottom:.8rem"><button class="btn ghost sm" id="rf">Refresh</button></div><div id="ov" class="list"><p class="muted">Loading…</p></div>`;
    $('f').addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = $('t').value.trim();
      const { data, error } = await supabase.rpc('sb_admin_create_attendance_session', { p_title: title, p_session_date: $('d').value ? new Date($('d').value).toISOString() : null, p_audience: $('a').value });
      if (error) return toast(error.message, 'err');
      $('t').value = ''; toast('Class created.'); showLink(title, data); load();
    });
    $('rf').onclick = load;
    async function load() {
      const { data, error } = await supabase.rpc('sb_admin_attendance_overview');
      if (error) { $('ov').innerHTML = `<div class="alert err">${esc(error.message)}. Have you run 05-attendance.sql?</div>`; return; }
      $('ov').innerHTML = data.map((s) => `<article class="sub"><div><h3>${esc(s.title)} ${s.audience === 'physical' ? '<span class="badge reg">Physical only</span>' : ''}</h3>
        <div class="meta"><span>${fmt(s.session_date)}</span><span>Present ${s.present_count} of ${s.enrolled_count}</span>
        <span>${s.link_active ? `Link active until ${new Date(s.link_expires_at).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}` : 'Link expired'}</span></div></div>
        <details><summary class="muted" style="cursor:pointer">Present (${s.present.length})</summary>${s.present.map((x) => `<div class="li"><b>${esc(x.full_name)}</b><span>${studentId(x.student_no)}</span></div>`).join('') || '<p class="muted">Nobody yet.</p>'}</details>
        <details><summary class="muted" style="cursor:pointer">Absent (${s.absent.length})</summary>${s.absent.map((x) => `<div class="li"><b>${esc(x.full_name)}</b><span>${studentId(x.student_no)} · <a href="${esc(waLink(x.whatsapp_number))}" target="_blank" rel="noopener">WhatsApp</a></span></div>`).join('') || '<p class="muted">No absent students.</p>'}</details>
        <div class="acts"><button class="btn ghost sm" data-renew="${s.session_id}" data-title="${esc(s.title)}">${s.link_active ? 'Renew link' : 'Generate new link'}</button>
        <button class="btn ghost danger sm" data-del="${s.session_id}">Delete</button></div></article>`).join('') || '<p class="muted">No classes yet. Start one above.</p>';
    }
    $('ov').addEventListener('click', async (e) => {
      const r = e.target.closest('[data-renew]'), d = e.target.closest('[data-del]');
      if (r) { const { data, error } = await supabase.rpc('sb_admin_renew_attendance_link', { p_session_id: r.dataset.renew }); if (error) return toast(error.message, 'err'); showLink(r.dataset.title, data); load(); }
      if (d) { if (!confirm('Delete this class and its attendance records?')) return; const { error } = await supabase.rpc('sb_admin_attendance_delete', { p_session_id: d.dataset.del }); if (error) return toast(error.message, 'err'); toast('Class deleted.'); load(); }
    });
    load();
  }

  function report() {
    pane.innerHTML = `<div class="toolbar"><input id="m" type="month" value="${monthNow()}" style="flex:0 1 12rem"><button class="btn primary sm" id="go">Show report</button><button class="btn ghost sm" id="dl" hidden>Download CSV</button></div><div id="out"></div>`;
    let rows = [], monthLabel = '';
    const run = async () => {
      $('out').innerHTML = '<p class="muted">Loading…</p>';
      const { data, error } = await supabase.rpc('sb_admin_attendance_report', { p_month: `${$('m').value}-01` });
      if (error) { $('out').innerHTML = `<div class="alert err">${esc(error.message)}</div>`; return; }
      rows = data.rows || []; $('dl').hidden = !rows.length;
      monthLabel = new Date(data.month + 'T12:00:00').toLocaleDateString('en-NG', { month: 'long', year: 'numeric' });
      const low = rows.filter((r) => r.pct < ATT_TARGET);
      $('out').innerHTML = `<div class="band light"><div><div class="lab">Classes held</div><div class="num">${data.classes_held}</div></div><div><div class="lab">Students counted</div><div class="num">${rows.length}</div></div>
        <div><div class="lab">Below ${ATT_TARGET}%</div><div class="num" style="color:${low.length ? '#b42318' : '#067647'}">${low.length}</div></div></div>
        ${rows.length ? `<div class="mc-table-wrap"><table class="mc-table"><thead><tr><th>Student</th><th>Present</th><th>%</th><th>Status</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr><td><b>${esc(r.full_name)}</b><small>${studentId(r.student_no)} · ${esc(MODE[r.plan_id?.startsWith('physical') ? 'physical' : 'online'])}</small></td>
        <td>${r.present} of ${r.held}</td><td><b>${r.pct}%</b><div class="lb-bar"><i style="width:${r.pct}%"></i></div></td>
        <td><span class="badge ${r.pct >= ATT_TARGET ? 'verified' : 'rejected'}">${r.pct >= ATT_TARGET ? 'On track' : 'Below target'}</span></td>
        <td>${r.pct < ATT_TARGET ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(waLink(r.whatsapp_number, `Hello ${r.full_name}, your ScholarsBridge attendance for ${monthLabel} is ${r.pct}% (${r.present} of ${r.held} classes). Students must have at least ${ATT_TARGET}% attendance every month, so please make sure you attend the upcoming classes.`))}">Remind</a>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No finished classes in this month yet. A class counts once its link has expired.</p>'}`;
    };
    $('go').onclick = run;
    $('dl').onclick = () => download(`attendance-${$('m').value}.csv`, csv(rows, [['Student ID', (r) => studentId(r.student_no)], ['Name', (r) => r.full_name], ['WhatsApp', (r) => localPhone(r.whatsapp_number)], ['Classes held', (r) => r.held], ['Present', (r) => r.present], ['Percent', (r) => r.pct], [`Meets ${ATT_TARGET}%`, (r) => (r.pct >= ATT_TARGET ? 'Yes' : 'No')]]), 'text/csv');
    run();
  }
  draw();
}
