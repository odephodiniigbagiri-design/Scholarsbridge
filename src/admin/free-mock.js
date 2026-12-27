import { esc, fmt, toast, download, csv, localPhone, waLink, siteOrigin } from '../ui.js';

export default async function mount(box, ctx) {
  const { supabase } = ctx;
  const link = `${siteOrigin()}/free-mock.html`;
  let leads = [], q = '';
  box.innerHTML = `<div class="ph"><h1>Free mock</h1><p class="muted">A public mock for people who have not registered. They give their name, course and WhatsApp number before they start, and you get them as leads here.</p></div>
    <section class="panel"><h2>Share the free mock</h2><div class="frm"><input id="lk" readonly value="${esc(link)}"><div class="acts"><button class="btn primary sm" id="cp" type="button">Copy link</button>
      <a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(waLink('', `Take a free JAMB mock exam from ScholarsBridge Tutorial and see your score: ${link}`))}">Share on WhatsApp</a></div></div></section>
    <div id="cfg"><p class="muted">Loading…</p></div><section class="panel"><h2>People who took it</h2>
      <div class="toolbar"><input id="q" type="search" placeholder="Search name, course or phone"><button class="btn ghost sm" id="dl" type="button">Download CSV</button></div><div id="list" class="list"></div></section>`;
  const $ = (id) => box.querySelector('#' + id);
  $('lk').addEventListener('focus', (e) => e.target.select());
  $('cp').onclick = async (e) => { try { await navigator.clipboard.writeText(link); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Press and hold to copy'; } };

  async function loadCfg() {
    const { data, error } = await supabase.rpc('sb_admin_free_mock_config');
    if (error) { $('cfg').innerHTML = `<div class="alert err">${esc(error.message)}. Have you run 07-free-mock.sql?</div>`; return; }
    $('cfg').innerHTML = `<div class="band light"><div><div class="lab">Took it</div><div class="num">${data.takers}</div></div><div><div class="lab">Finished</div><div class="num">${data.submitted}</div></div>
      <div><div class="lab">Average score</div><div class="num">${data.avg_score ?? '–'}</div></div><div><div class="lab">Later registered</div><div class="num">${data.registered_after}</div></div></div>
      <section class="panel"><h2>Settings</h2><div class="frm"><label>Questions come from<select id="rs">${data.rounds.map((r) => `<option value="${r.id}" ${r.id === data.challenge_id ? 'selected' : ''}>Round ${r.round_no}: ${esc(r.title)}</option>`).join('')}</select></label>
      <label class="chk"><input id="en" type="checkbox" ${data.enabled ? 'checked' : ''}> Free mock is open</label>
      <p class="muted" style="font-size:.85rem">By default it uses <b>Round 1</b>, even while Round 1 is hidden from registered students. Pick another round for a fresh free mock. Changing the round does not affect people who already took it.</p>
      <div class="acts"><button class="btn primary sm" id="sv" type="button">Save settings</button></div></div></section>`;
    $('sv').onclick = async () => {
      const { error: e } = await supabase.rpc('sb_admin_free_mock_save_config', { p_enabled: $('en').checked, p_challenge: $('rs').value || null });
      if (e) return toast(e.message, 'err'); toast('Saved.'); loadCfg();
    };
  }
  function draw() {
    const needle = q.trim().toLowerCase(), digits = q.replace(/\D/g, '').replace(/^0+/, '');
    const rows = leads.filter((l) => !needle || l.full_name.toLowerCase().includes(needle) || l.course.toLowerCase().includes(needle) || (digits && l.whatsapp_number.includes(digits)));
    $('list').innerHTML = rows.map((l) => {
      const msg = l.submitted_at ? `Hello ${l.full_name}, thank you for taking the ScholarsBridge free mock. You scored ${l.score}/400. Register at ${siteOrigin()}/register.html to get full corrections, explanations, the leaderboard and live classes.`
        : `Hello ${l.full_name}, thank you for trying the ScholarsBridge free mock. Register at ${siteOrigin()}/register.html to join our JAMB classes and take the full Mock Challenge.`;
      return `<article class="sub"><div><h3>${esc(l.full_name)} ${l.registered ? '<span class="badge verified">Registered</span>' : ''}</h3>
        <div class="meta"><span>${esc(l.course)}</span><span>${esc(localPhone(l.whatsapp_number))}</span><span>${esc((l.subjects || []).join(', '))}</span><span>${fmt(l.started_at)}</span></div></div>
        <div class="meta"><b>${l.submitted_at ? `Score ${l.score}/400 (${l.correct_count} of ${l.total_questions} correct)` : 'Did not finish'}</b></div>
        <div class="acts"><a class="btn primary sm" target="_blank" rel="noopener" href="${esc(waLink(l.whatsapp_number, msg))}">Message on WhatsApp</a><button class="btn ghost danger sm" data-del="${l.id}" type="button">Delete</button></div></article>`;
    }).join('') || '<p class="muted">Nobody has taken the free mock yet.</p>';
  }
  async function loadLeads() {
    const { data, error } = await supabase.rpc('sb_admin_free_mock_leads');
    if (error) { $('list').innerHTML = `<div class="alert err">${esc(error.message)}</div>`; return; }
    leads = data || []; draw();
  }
  $('q').addEventListener('input', (e) => { q = e.target.value; draw(); });
  $('list').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    if (!confirm('Delete this entry? That number will be able to take the free mock again.')) return;
    const { error } = await supabase.rpc('sb_admin_free_mock_delete', { p_id: b.dataset.del });
    if (error) return toast(error.message, 'err'); toast('Deleted.'); loadLeads(); loadCfg();
  });
  $('dl').onclick = () => download(`free-mock-leads-${new Date().toISOString().slice(0, 10)}.csv`, csv(leads, [['Name', (r) => r.full_name], ['Course', (r) => r.course], ['WhatsApp', (r) => localPhone(r.whatsapp_number)],
    ['Subjects', (r) => (r.subjects || []).join(', ')], ['Score /400', (r) => r.score ?? ''], ['Finished', (r) => (r.submitted_at ? 'Yes' : 'No')], ['Registered', (r) => (r.registered ? 'Yes' : 'No')], ['Taken on', (r) => fmt(r.started_at)]]), 'text/csv');
  await Promise.all([loadCfg(), loadLeads()]);
}
