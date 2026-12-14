import './style.css';
import './app.css';
import { supabase } from './supabase.js';
import { esc, naira, fmt, planText, loadPlans } from './ui.js';

const app = document.getElementById('app');
const out = document.getElementById('out');
let plans = new Map(), rows = [], tab = 'pending';

out.addEventListener('click', async () => { await supabase.auth.signOut(); location.reload(); });

async function boot() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return showLogin();
  const { data: ok } = await supabase.rpc('sb_is_admin');
  if (!ok) { await supabase.auth.signOut(); return showLogin('This account is not an admin.'); }
  plans = await loadPlans(supabase);
  out.hidden = false;
  load();
}

function showLogin(err = '') {
  out.hidden = true;
  app.innerHTML = `<form class="auth-card" id="lf"><h1>Admin login</h1><p class="muted">Sign in to review payments.</p>
    <label class="fld">Email<input id="e" type="email" autocomplete="username" required></label>
    <label class="fld">Password<input id="p" type="password" autocomplete="current-password" required></label>
    <div class="alert err" id="m" ${err ? '' : 'hidden'}>${esc(err)}</div>
    <button class="btn primary block" type="submit">Sign in</button></form>`;
  document.getElementById('lf').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const m = document.getElementById('m');
    const { error } = await supabase.auth.signInWithPassword({ email: document.getElementById('e').value.trim(), password: document.getElementById('p').value });
    if (error) { m.hidden = false; m.textContent = 'Wrong email or password.'; return; }
    boot();
  });
}

async function load() {
  app.innerHTML = '<p class="muted">Loading…</p>';
  const { data, error } = await supabase.from('payment_submissions').select('*').order('created_at', { ascending: false });
  if (error) { app.innerHTML = `<div class="alert err">Could not load payments: ${esc(error.message)}</div>`; return; }
  rows = data;
  render();
}

function render() {
  const n = (s) => rows.filter((r) => r.status === s).length;
  const shown = rows.filter((r) => r.status === tab);
  app.innerHTML = `<div class="top"><h1>Payments</h1><button class="btn ghost sm" data-act="refresh">Refresh</button></div>
    <div class="tabs" role="tablist">${['pending', 'verified', 'rejected'].map((s) =>
      `<button class="tab" role="tab" data-tab="${s}" aria-selected="${s === tab}">${s[0].toUpperCase() + s.slice(1)} (${n(s)})</button>`).join('')}</div>
    <div class="list">${shown.map(card).join('') || '<p class="muted">Nothing here.</p>'}</div>`;
}

function card(r) {
  const p = plans.get(r.plan_id);
  const acts = r.status === 'pending'
    ? `<button class="btn primary" data-act="approve" data-id="${r.id}">Approve</button><button class="btn ghost danger" data-act="reject" data-id="${r.id}">Reject</button>`
    : r.status === 'verified'
      ? (r.registered_at ? '' : `<button class="btn primary" data-act="link" data-id="${r.id}">Get link</button><button class="btn ghost" data-act="approve" data-id="${r.id}">New link</button>`)
      : `<button class="btn ghost" data-act="approve" data-id="${r.id}">Approve instead</button>`;
  return `<article class="sub"><div><h3>${esc(r.full_name)}<span class="badge ${r.status}">${r.status}</span>${r.registered_at ? '<span class="badge reg">registered</span>' : ''}</h3>
    <div class="meta"><span>${esc(planText(p) || r.plan_id)}${p ? ' · ' + naira(p.price_kobo) : ''}</span><span>${fmt(r.created_at)}</span></div></div>
    <div class="meta"><span>${esc(r.email)}</span><span>WhatsApp ${esc(r.whatsapp_number)}</span><span>Telegram ${esc(r.telegram_number)}</span></div>
    ${r.admin_note ? `<div class="alert info">Note: ${esc(r.admin_note)}</div>` : ''}
    <div class="acts"><button class="btn ghost" data-act="receipt" data-id="${r.id}">View receipt</button>${acts}</div></article>`;
}

function showLink(r, url) {
  const d = document.createElement('dialog');
  const msg = `Hello ${r.full_name}, your ScholarsBridge payment has been confirmed. Use this link to create your account (valid for 7 days): ${url}`;
  d.innerHTML = `<h2>Activation link</h2><p class="muted">Send this to ${esc(r.full_name)}. It works once and expires in 7 days.</p>
    <textarea rows="4" readonly>${esc(url)}</textarea>
    <div class="acts"><button class="btn primary" id="cp">Copy link</button>
    <a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/${esc(r.whatsapp_number)}?text=${encodeURIComponent(msg)}">Send on WhatsApp</a>
    <button class="btn ghost" id="cl">Close</button></div>`;
  document.body.append(d);
  d.querySelector('textarea').addEventListener('focus', (e) => e.target.select());
  d.querySelector('#cp').onclick = async (e) => { try { await navigator.clipboard.writeText(url); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Press and hold to copy'; } };
  d.querySelector('#cl').onclick = () => d.close();
  d.addEventListener('close', () => d.remove());
  d.showModal();
}

app.addEventListener('click', async (ev) => {
  const t = ev.target.closest('[data-tab],[data-act]');
  if (!t) return;
  if (t.dataset.tab) { tab = t.dataset.tab; return render(); }
  const act = t.dataset.act, r = rows.find((x) => x.id === t.dataset.id);
  if (act === 'refresh') return load();
  if (act === 'link') return showLink(r, r.registration_url);
  if (act === 'receipt') {
    const w = window.open('', '_blank');
    const { data, error } = await supabase.storage.from('payment-receipts').createSignedUrl(r.receipt_path, 300);
    if (error) { w?.close(); return alert('Could not open receipt: ' + error.message); }
    return void (w ? (w.location = data.signedUrl) : (location.href = data.signedUrl));
  }
  if (act === 'approve') {
    t.disabled = true;
    const { data, error } = await supabase.rpc('sb_approve_submission', { p_id: r.id, p_base_url: location.origin });
    if (error) { t.disabled = false; return alert('Could not approve: ' + error.message); }
    await load();
    return showLink(r, data);
  }
  if (act === 'reject') {
    const note = prompt('Reason for rejecting (optional):');
    if (note === null) return;
    const { error } = await supabase.from('payment_submissions').update({ status: 'rejected', admin_note: note.trim() || null }).eq('id', r.id);
    if (error) return alert('Could not reject: ' + error.message);
    load();
  }
});

boot();
