import { esc, naira, fmt, dt, planText, loadPlans, openDialog, toast, waLink, studentId, localPhone, siteOrigin } from '../ui.js';

export default async function mount(box, ctx) {
  const { supabase } = ctx;
  let plans = new Map(), rows = [], tab = ['pending', 'verified', 'rejected'].includes(ctx.params.get('tab')) ? ctx.params.get('tab') : 'pending', q = '';
  plans = await loadPlans(supabase);

  async function load() {
    const { data, error } = await supabase.from('payment_submissions').select('*').order('created_at', { ascending: false });
    if (error) { box.innerHTML = `<div class="alert err">Could not load payments: ${esc(error.message)}</div>`; return; }
    rows = data;
    ctx.badge('payments', rows.filter((r) => r.status === 'pending').length);
    render();
  }

  function render() {
    const n = (s) => rows.filter((r) => r.status === s).length;
    const needle = q.trim().toLowerCase(), digits = q.replace(/\D/g, '').replace(/^0+/, '');
    const shown = rows.filter((r) => r.status === tab && (!needle || r.full_name.toLowerCase().includes(needle) || r.email.toLowerCase().includes(needle) || (digits && (r.whatsapp_number.includes(digits) || r.telegram_number.includes(digits)))));
    box.innerHTML = `<div class="ph"><h1>Payments</h1><p class="muted">Verify receipts, then send the student their link. Returning students are renewed automatically.</p></div>
      <div class="toolbar"><input id="q" type="search" placeholder="Search name, email or phone" value="${esc(q)}"><button class="btn ghost sm" data-act="refresh">Refresh</button></div>
      <div class="subtabs" role="tablist">${[['pending', 'Waiting'], ['verified', 'Approved'], ['rejected', 'Rejected']].map(([s, l]) =>
        `<button class="tab" role="tab" data-tab="${s}" aria-selected="${s === tab}">${l} (${n(s)})</button>`).join('')}</div>
      <div class="list">${shown.map(card).join('') || '<p class="muted">Nothing here.</p>'}</div>`;
    const input = box.querySelector('#q');
    input.addEventListener('input', () => { q = input.value; const pos = input.selectionStart; render(); const i2 = box.querySelector('#q'); i2.focus(); i2.setSelectionRange(pos, pos); });
  }

  function card(r) {
    const p = plans.get(r.plan_id);
    const exp = r.invitation_expires_at && new Date(r.invitation_expires_at) < new Date();
    let acts;
    if (r.status === 'pending') acts = `<button class="btn primary" data-act="approve" data-id="${r.id}">Approve</button><button class="btn ghost danger" data-act="reject" data-id="${r.id}">Reject</button>`;
    else if (r.status === 'verified') acts = r.registered_at ? '' : `<button class="btn primary" data-act="link" data-id="${r.id}">Get link</button><button class="btn ghost" data-act="approve" data-id="${r.id}">New link</button>`;
    else acts = `<button class="btn ghost" data-act="approve" data-id="${r.id}">Approve instead</button>`;
    const state = r.status === 'verified' ? (r.registered_at ? '<span class="badge reg">activated</span>' : exp ? '<span class="badge rejected">link expired</span>' : '<span class="badge pending">waiting to activate</span>') : '';
    return `<article class="sub"><div><h3>${esc(r.full_name)}<span class="badge ${r.status}">${r.status}</span>${state}</h3>
      <div class="meta"><span>${esc(planText(p) || r.plan_id)}${p ? ' · ' + naira(p.price_kobo) : ''}</span><span>${fmt(r.created_at)}</span></div></div>
      <div class="meta"><span>${esc(r.email)}</span><span>WhatsApp ${esc(localPhone(r.whatsapp_number))}</span><span>Telegram ${esc(localPhone(r.telegram_number))}</span></div>
      ${r.admin_note ? `<div class="alert info">Note: ${esc(r.admin_note)}</div>` : ''}
      <div class="acts"><button class="btn ghost" data-act="receipt" data-id="${r.id}">View receipt</button>${acts}</div></article>`;
  }

  function showLink(r, url) {
    const msg = `Hello ${r.full_name}, your ScholarsBridge payment has been confirmed. Use this link to create your account (valid for 7 days): ${url}`;
    const d = openDialog(`<h2>Activation link</h2><p class="muted">Send this to ${esc(r.full_name)}. It works once and expires in 7 days.</p>
      <textarea rows="4" readonly>${esc(url)}</textarea>
      <div class="acts"><button class="btn primary" id="cp">Copy link</button>
      <a class="btn ghost" target="_blank" rel="noopener" href="${esc(waLink(r.whatsapp_number, msg))}">Send on WhatsApp</a>
      <button class="btn ghost" id="cl">Close</button></div>`);
    d.querySelector('textarea').addEventListener('focus', (e) => e.target.select());
    d.querySelector('#cp').onclick = async (e) => { try { await navigator.clipboard.writeText(url); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Press and hold to copy'; } };
    d.querySelector('#cl').onclick = () => d.close();
  }
  function showRenewed(r, res) {
    const until = dt(res.expires_at);
    const msg = `Hello ${r.full_name}, your ScholarsBridge payment has been confirmed. Your access now runs until ${until}. Thank you!`;
    const d = openDialog(`<h2>Access extended</h2><p>${esc(r.full_name)} (${studentId(res.student_no)}) already has an account, so no link is needed. Their access now runs until <b>${until}</b>.</p>
      <div class="acts" style="margin-top:1rem"><a class="btn primary" target="_blank" rel="noopener" href="${esc(waLink(r.whatsapp_number, msg))}">Tell them on WhatsApp</a><button class="btn ghost" id="cl">Close</button></div>`);
    d.querySelector('#cl').onclick = () => d.close();
  }

  box.addEventListener('click', async (ev) => {
    const t = ev.target.closest('[data-tab],[data-act]');
    if (!t) return;
    if (t.dataset.tab) { tab = t.dataset.tab; return render(); }
    const act = t.dataset.act, r = rows.find((x) => x.id === t.dataset.id);
    if (act === 'refresh') return load();
    if (act === 'link') return showLink(r, r.registration_url);
    if (act === 'receipt') {
      const w = window.open('', '_blank');
      const { data, error } = await supabase.storage.from('payment-receipts').createSignedUrl(r.receipt_path, 300);
      if (error) { w?.close(); return toast('Could not open receipt: ' + error.message, 'err'); }
      return void (w ? (w.location = data.signedUrl) : (location.href = data.signedUrl));
    }
    if (act === 'approve') {
      t.disabled = true;
      const { data, error } = await supabase.rpc('sb_approve_submission', { p_id: r.id, p_base_url: siteOrigin() });
      if (error) { t.disabled = false; return toast('Could not approve: ' + error.message, 'err'); }
      await load();
      return data.kind === 'renewed' ? showRenewed(r, data) : showLink(r, data.url);
    }
    if (act === 'reject') {
      const d = openDialog(`<h2>Reject payment</h2><div class="frm"><label>Reason (optional, only you see this)<textarea id="why" rows="3" maxlength="300"></textarea></label>
        <div class="acts"><button class="btn danger ghost" id="go">Reject</button><button class="btn ghost" id="no">Cancel</button></div></div>`);
      d.querySelector('#no').onclick = () => d.close();
      d.querySelector('#go').onclick = async () => {
        const { error } = await supabase.from('payment_submissions').update({ status: 'rejected', admin_note: d.querySelector('#why').value.trim() || null }).eq('id', r.id);
        if (error) return toast('Could not reject: ' + error.message, 'err');
        d.close(); load();
      };
    }
  });
  await load();
}
