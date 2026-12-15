import '../mock.css';
import { esc, fmt, openDialog, toast, download, csv, studentId, localPhone } from '../ui.js';
import { parseText, normSubject } from './parse-questions.js';
import { mockImageUrl, fmtDuration } from '../mock-common.js';

const DEFAULT_SUBJECTS = ['English Language', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Government', 'Literature in English', 'CRS', 'Commerce', 'Accounting', 'Agricultural Science', 'Geography', 'Further Mathematics'];
const toLocal = (iso) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

export default async function mount(box, ctx) {
  const { supabase } = ctx;
  let rounds = [], tab = 'rounds', sel = null, qd = { locked: false, questions: [] }, parsed = null, img = { path: null, file: null, removed: false };

  box.innerHTML = `<div class="ph"><h1>Mock Challenge</h1><p class="muted">Create rounds, add questions, and see the leaderboard.</p></div>
    <div class="subtabs" id="tabs">${[['rounds', 'Rounds'], ['questions', 'Questions'], ['upload', 'Upload questions'], ['results', 'Leaderboard']].map(([k, l]) => `<button class="tab" data-t="${k}">${l}</button>`).join('')}</div><div id="pane"></div>`;
  const pane = box.querySelector('#pane');
  const $ = (id) => pane.querySelector('#' + id);
  box.querySelector('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; draw(); } });

  async function loadRounds() {
    const { data, error } = await supabase.rpc('sb_admin_mock_list');
    if (error) throw error;
    rounds = data || [];
    if (!sel || !rounds.some((r) => r.id === sel)) sel = rounds.length ? rounds[rounds.length - 1].id : null;
  }
  const roundSelect = (id = 'rs') => `<label>Round<select id="${id}">${rounds.map((r) => `<option value="${r.id}" ${r.id === sel ? 'selected' : ''}>Round ${r.round_no}: ${esc(r.title)}</option>`).join('')}</select></label>`;
  function draw() {
    box.querySelectorAll('#tabs .tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.t === tab)));
    ({ rounds: drawRounds, questions: drawQuestions, upload: drawUpload, results: drawResults })[tab]();
  }

  // ---------- Rounds ----------
  function drawRounds() {
    pane.innerHTML = `<div class="list">${rounds.map((r) => {
      const counts = Object.entries(r.question_counts || {}).map(([s, n]) => `${s} ${n}`).join(' · ') || 'No questions yet';
      return `<article class="sub"><div><h3>Round ${r.round_no}: ${esc(r.title)} <span class="badge ${r.published ? 'verified' : 'pending'}">${r.published ? 'Published' : 'Draft'}</span></h3>
        <div class="meta"><span>${fmt(r.starts_at)}</span><span>${r.duration_minutes} min</span><span>${r.submitted} submitted of ${r.attempts} started</span></div></div>
        <div class="meta"><span>${esc(counts)}</span></div>
        <div class="acts"><button class="btn ghost sm" data-edit="${r.id}">Edit</button><button class="btn ghost sm" data-qs="${r.id}">Questions</button><button class="btn ghost sm" data-lb="${r.id}">Leaderboard</button>
        <button class="btn ghost danger sm" data-del="${r.id}">Delete</button></div></article>`; }).join('') || '<p class="muted">No rounds yet. Create one below.</p>'}</div>
      <section class="panel" style="margin-top:1rem"><h2 id="ft">Create a round</h2><div class="frm"><input type="hidden" id="id">
        <div class="two"><label>Round number<input id="no" type="number" min="1"></label><label>Title<input id="ti" maxlength="120"></label></div>
        <div class="two"><label>Starts<input id="st" type="datetime-local"></label><label>Last time students can start<input id="cl" type="datetime-local"></label></div>
        <div class="two"><label>Exam length (minutes)<input id="du" type="number" min="5" max="300"></label><label>Results open (minutes after submitting)<input id="de" type="number" min="0" max="1440"></label></div>
        <label class="chk"><input id="pu" type="checkbox"> Published (students can see it)</label>
        <div class="acts"><button class="btn primary" id="sv">Save round</button><button class="btn ghost" id="rs" hidden>Cancel editing</button></div></div></section>`;
    const reset = () => {
      const next = Math.max(0, ...rounds.map((r) => r.round_no)) + 1, t = new Date(); t.setDate(t.getDate() + 1); t.setHours(10, 0, 0, 0);
      $('id').value = ''; $('ft').textContent = 'Create a round'; $('rs').hidden = true; $('no').value = next; $('ti').value = `Mock Challenge: Round ${next}`;
      $('st').value = toLocal(t.toISOString()); $('cl').value = toLocal(new Date(t.getTime() + 3 * 36e5).toISOString()); $('du').value = 45; $('de').value = 30; $('pu').checked = false;
    };
    reset();
    $('rs').onclick = reset;
    pane.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => {
      const r = rounds.find((x) => x.id === b.dataset.edit);
      $('id').value = r.id; $('ft').textContent = `Edit Round ${r.round_no}`; $('rs').hidden = false; $('no').value = r.round_no; $('ti').value = r.title;
      $('st').value = toLocal(r.starts_at); $('cl').value = toLocal(r.closes_at); $('du').value = r.duration_minutes; $('de').value = r.release_delay_minutes; $('pu').checked = r.published;
      $('ft').scrollIntoView({ behavior: 'smooth' });
    });
    pane.querySelectorAll('[data-qs]').forEach((b) => b.onclick = () => { sel = b.dataset.qs; tab = 'questions'; draw(); });
    pane.querySelectorAll('[data-lb]').forEach((b) => b.onclick = () => { sel = b.dataset.lb; tab = 'results'; draw(); });
    pane.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
      if (!confirm('Delete this round and all its questions?')) return;
      const { error } = await supabase.rpc('sb_admin_mock_delete', { p_id: b.dataset.del });
      if (error) return toast(error.message, 'err');
      toast('Round deleted.'); await loadRounds(); draw();
    });
    $('sv').onclick = async () => {
      if (!$('st').value || !$('cl').value) return toast('Set the start and closing times.', 'err');
      const { error } = await supabase.rpc('sb_admin_mock_save', { p_id: $('id').value || null, p_round_no: Number($('no').value), p_title: $('ti').value.trim(),
        p_starts_at: new Date($('st').value).toISOString(), p_closes_at: new Date($('cl').value).toISOString(), p_duration: Number($('du').value), p_release_delay: Number($('de').value), p_published: $('pu').checked });
      if (error) return toast(error.message, 'err');
      toast('Round saved.'); await loadRounds(); draw();
    };
  }

  // ---------- Questions (manual editor) ----------
  async function loadQuestions() {
    if (!sel) { qd = { locked: false, questions: [] }; return; }
    const { data, error } = await supabase.rpc('sb_admin_mock_questions', { p_challenge: sel });
    if (error) throw error;
    qd = data || { locked: false, questions: [] };
  }
  function drawQuestions() {
    if (!rounds.length) { pane.innerHTML = '<p class="muted">Create a round first.</p>'; return; }
    pane.innerHTML = `<div class="frm" style="margin-bottom:.8rem">${roundSelect()}</div>
      <p class="alert info" id="lock" hidden>Students have already started this round. You can fix wording, options, pictures and explanations, but you cannot add or delete questions or change a correct answer.</p>
      <div id="ql"><p class="muted">Loading…</p></div>
      <section class="panel"><h2 id="fh">Add a question</h2><div class="frm"><input type="hidden" id="qid">
        <label>Subject<input id="qs" list="subs" maxlength="60" placeholder="e.g. Physics" autocomplete="off"></label><datalist id="subs">${DEFAULT_SUBJECTS.map((s) => `<option value="${s}">`).join('')}</datalist>
        <label>Question<textarea id="qt" rows="4" maxlength="3000"></textarea></label>
        <label>Picture (optional)<input id="qf" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label>
        <div id="ib" hidden><img id="ip" alt="Preview" style="max-height:160px;border-radius:10px"><br><button class="btn ghost sm" id="ir" type="button">Remove picture</button></div>
        ${['A', 'B', 'C', 'D'].map((k) => `<label>Option ${k}<input id="o${k}" maxlength="500"></label>`).join('')}
        <label>Correct answer<select id="qc"><option>A</option><option>B</option><option>C</option><option>D</option></select></label>
        <label>Explanation (optional, shown after results)<textarea id="qe" rows="3" maxlength="1000"></textarea></label>
        <div class="acts"><button class="btn ghost" id="pv" type="button">Preview</button><button class="btn primary" id="qsv" type="button">Save question</button><button class="btn ghost" id="qcx" type="button" hidden>Cancel editing</button></div></div></section>`;
    $('rs').onchange = async (e) => { sel = e.target.value; await refreshQ(); };
    const showImg = () => {
      const i = $('ip');
      if (img.file) { i.src = URL.createObjectURL(img.file); $('ib').hidden = false; }
      else if (img.path && !img.removed) { i.src = mockImageUrl(img.path); $('ib').hidden = false; }
      else { i.removeAttribute('src'); $('ib').hidden = true; }
    };
    const resetForm = (keep) => {
      const subj = $('qs').value;
      $('qid').value = ''; $('fh').textContent = 'Add a question'; $('qcx').hidden = true;
      ['qt', 'oA', 'oB', 'oC', 'oD', 'qe'].forEach((i) => ($(i).value = '')); $('qc').value = 'A'; $('qf').value = ''; img = { path: null, file: null, removed: false }; showImg();
      $('qs').value = keep ? subj : '';
    };
    $('qf').onchange = (e) => { img.file = e.target.files[0] || null; if (img.file) img.removed = false; showImg(); };
    $('ir').onclick = () => { img.file = null; $('qf').value = ''; img.removed = true; showImg(); };
    $('qcx').onclick = () => resetForm(false);
    $('pv').onclick = () => preview();
    const edit = (q) => {
      $('qid').value = q.id; $('fh').textContent = 'Edit question'; $('qcx').hidden = false; $('qs').value = q.subject; $('qt').value = q.question;
      $('oA').value = q.a; $('oB').value = q.b; $('oC').value = q.c; $('oD').value = q.d; $('qc').value = q.correct; $('qe').value = q.explanation || '';
      $('qf').value = ''; img = { path: q.image_path || null, file: null, removed: false }; showImg(); $('fh').scrollIntoView({ behavior: 'smooth' });
    };
    function preview() {
      const q = { subject: normSubject($('qs').value) || 'Subject', question: $('qt').value.trim(), o: ['A', 'B', 'C', 'D'].map((k) => $('o' + k).value.trim()), c: $('qc').value, e: $('qe').value.trim(),
        img: img.file ? URL.createObjectURL(img.file) : (img.path && !img.removed ? mockImageUrl(img.path) : null) };
      if (!q.question && !q.o.some(Boolean)) return toast('Type the question and options first.', 'err');
      const wrong = q.c === 'A' ? 'B' : 'A';
      const d = openDialog(`<div class="dh"><h2>Preview</h2><button class="btn ghost sm" id="x">Close</button></div>
        <p class="muted">While taking the exam</p><div class="mx-q" style="margin:.5rem 0"><div class="mx-qpill" style="display:inline-block;margin-bottom:.6rem">${esc(q.subject)}</div><p class="mx-text">${esc(q.question)}</p>${q.img ? `<img class="mx-img" src="${q.img}" alt="">` : ''}
        <div class="mx-opts">${['A', 'B', 'C', 'D'].map((k, i) => `<div class="mx-opt"><b>${k}</b><span class="mx-opt__t">${esc(q.o[i] || '(empty)')}</span></div>`).join('')}</div></div>
        <p class="muted">In the corrections (example: student chose ${wrong})</p><div class="rv-opts">${['A', 'B', 'C', 'D'].map((k, i) => `<div class="rv-opt${k === q.c ? ' is-correct' : ''}${k === wrong ? ' is-wrong' : ''}"><b>${k}</b><span class="rv-opt__t">${esc(q.o[i] || '(empty)')}</span><span class="rv-mark">${k === q.c ? '✓' : k === wrong ? '✗' : ''}</span></div>`).join('')}</div>
        ${q.e ? `<div class="rv-exp"><h5>Explanation</h5><p>${esc(q.e)}</p></div>` : ''}`, 'wide');
      d.querySelector('#x').onclick = () => d.close();
    }
    async function prepareImage(file) {
      if (file.size > 12 * 1024 * 1024) throw new Error('That picture is too large. Choose one under 12 MB.');
      if (file.type === 'image/gif') { if (file.size > 3 * 1024 * 1024) throw new Error('A GIF must be under 3 MB.'); return { blob: file, ext: 'gif', type: 'image/gif' }; }
      const bmp = await createImageBitmap(file), scale = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88));
      if (!blob || blob.size > 3 * 1024 * 1024) throw new Error('That picture is still too large. Try a smaller one.');
      return { blob, ext: 'jpg', type: 'image/jpeg' };
    }
    $('qsv').onclick = async () => {
      const btn = $('qsv'), id = $('qid').value || null, subject = normSubject($('qs').value), question = $('qt').value.trim(), opts = ['A', 'B', 'C', 'D'].map((k) => $('o' + k).value.trim());
      if (!sel) return toast('Create a round first.', 'err');
      if (!subject) return toast('Enter the subject.', 'err');
      if (!question) return toast('Type the question.', 'err');
      if (opts.some((o) => !o)) return toast('Fill in all four options.', 'err');
      btn.disabled = true; btn.textContent = 'Saving…';
      let uploaded = null;
      try {
        let path = img.removed ? null : img.path;
        if (img.file) {
          const p = await prepareImage(img.file);
          uploaded = `${sel}/${crypto.randomUUID()}.${p.ext}`;
          const { error: ue } = await supabase.storage.from('mock-images').upload(uploaded, p.blob, { contentType: p.type, cacheControl: '31536000' });
          if (ue) { uploaded = null; throw ue; }
          path = uploaded;
        }
        const { data, error } = await supabase.rpc('sb_admin_mock_question_save', { p_id: id, p_challenge: sel, p_subject: subject, p_question: question,
          p_a: opts[0], p_b: opts[1], p_c: opts[2], p_d: opts[3], p_correct: $('qc').value, p_explanation: $('qe').value.trim() || null, p_image_path: path });
        if (error) throw error;
        if (data?.old_image_path && data.old_image_path !== path) await supabase.storage.from('mock-images').remove([data.old_image_path]);
        toast(id ? 'Question updated.' : 'Question added. Type the next one.'); resetForm(true); await refreshQ(); $('qt').focus();
      } catch (e) {
        if (uploaded) await supabase.storage.from('mock-images').remove([uploaded]);
        toast('Could not save: ' + e.message, 'err');
      }
      btn.disabled = false; btn.textContent = 'Save question';
    };
    async function refreshQ() {
      await loadRounds(); await loadQuestions();
      $('lock').hidden = !qd.locked;
      const by = new Map();
      for (const q of qd.questions) { if (!by.has(q.subject)) by.set(q.subject, []); by.get(q.subject).push(q); }
      $('ql').innerHTML = by.size ? [...by].map(([s, items]) => `<h4 class="mqs">${esc(s)} (${items.length})</h4>${items.map((q, i) => `<article class="mqc"><b>Question ${i + 1}</b><p>${esc(q.question)}</p>${q.image_path ? `<img src="${mockImageUrl(q.image_path)}" alt="">` : ''}
        <ul>${['a', 'b', 'c', 'd'].map((k) => `<li class="${q.correct === k.toUpperCase() ? 'ok' : ''}">${k.toUpperCase()}. ${esc(q[k])}${q.correct === k.toUpperCase() ? ' ✓' : ''}</li>`).join('')}</ul>
        ${q.explanation ? `<p class="muted">Explanation: ${esc(q.explanation)}</p>` : ''}
        <div class="acts"><button class="btn ghost sm" data-a="edit" data-id="${q.id}">Edit</button><button class="btn ghost sm" data-a="up" data-id="${q.id}" ${i === 0 ? 'disabled' : ''}>Up</button><button class="btn ghost sm" data-a="down" data-id="${q.id}" ${i === items.length - 1 ? 'disabled' : ''}>Down</button>
        <button class="btn ghost danger sm" data-a="del" data-id="${q.id}" ${qd.locked ? 'disabled' : ''}>Delete</button></div></article>`).join('')}`).join('') : '<p class="muted">No questions in this round yet. Add the first one below, or use Upload questions.</p>';
    }
    $('ql').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const q = qd.questions.find((x) => x.id === b.dataset.id);
      if (b.dataset.a === 'edit') return edit(q);
      if (b.dataset.a === 'del') {
        if (!confirm('Delete this question? This cannot be undone.')) return;
        const { data, error } = await supabase.rpc('sb_admin_mock_question_delete', { p_id: q.id });
        if (error) return toast(error.message, 'err');
        if (data?.image_path) await supabase.storage.from('mock-images').remove([data.image_path]);
        toast('Question deleted.');
      } else {
        const { error } = await supabase.rpc('sb_admin_mock_question_move', { p_id: q.id, p_direction: b.dataset.a });
        if (error) return toast(error.message, 'err');
      }
      refreshQ();
    });
    refreshQ().catch((e) => { $('ql').innerHTML = `<div class="alert err">${esc(e.message)}</div>`; });
  }

  // ---------- Upload / paste ----------
  function drawUpload() {
    if (!rounds.length) { pane.innerHTML = '<p class="muted">Create a round first.</p>'; return; }
    parsed = null;
    pane.innerHTML = `<section class="panel"><h2>Upload questions</h2><div class="frm">${roundSelect()}
      <label>Upload a .txt, .md or .json file, or paste the questions<input id="fl" type="file" accept=".txt,.md,.json,text/plain"></label>
      <textarea id="tx" rows="12" placeholder="### 1. PHYSICS&#10;1. Question text&#10;A. one B. two C. three D. four&#10;Answer: B. two&#10;Explanation: why"></textarea>
      <label class="chk"><input id="rp" type="checkbox"> Replace all existing questions in this round</label>
      <p class="muted">Format: a heading per subject, then numbered questions with options A to D, an Answer line and an optional Explanation line. A JSON list also works. English Language must be one of the subjects.</p>
      <div class="acts"><button class="btn ghost" id="ck">Check questions</button><button class="btn primary" id="im" hidden>Import these questions</button></div><div id="po" class="alert info" hidden></div></div></section>`;
    $('rs').onchange = (e) => (sel = e.target.value);
    $('fl').onchange = async (e) => { const f = e.target.files[0]; if (f) $('tx').value = await f.text(); };
    $('ck').onclick = () => {
      const out = $('po'); out.hidden = false; $('im').hidden = true; parsed = null;
      try {
        const qs = parseText($('tx').value);
        if (!qs.length) throw new Error('No questions found.');
        const bad = qs.map((q, i) => (!q.subject || !q.question || !q.a || !q.b || !q.c || !q.d || !['A', 'B', 'C', 'D'].includes(String(q.correct).toUpperCase()) ? i + 1 : 0)).filter(Boolean);
        if (bad.length) throw new Error(`Incomplete question(s) at position ${bad.slice(0, 10).join(', ')} (each needs options A-D and an Answer).`);
        const counts = {}; for (const q of qs) counts[q.subject] = (counts[q.subject] || 0) + 1;
        out.className = 'alert ok';
        out.textContent = `${qs.length} questions ready: ` + Object.entries(counts).map(([s, n]) => `${s} ${n}`).join(', ') + '.' + (counts['English Language'] ? '' : ' Warning: no English Language questions found.');
        parsed = qs; $('im').hidden = false;
      } catch (e) { out.className = 'alert err'; out.textContent = e.message; }
    };
    $('im').onclick = async () => {
      if (!parsed) return; $('im').disabled = true;
      const { data, error } = await supabase.rpc('sb_admin_mock_import', { p_challenge: sel, p_questions: parsed, p_replace: $('rp').checked });
      $('im').disabled = false;
      if (error) return toast('Import failed: ' + error.message, 'err');
      toast(`Imported ${data} questions.`); parsed = null; $('im').hidden = true; $('po').hidden = true; await loadRounds();
    };
  }

  // ---------- Leaderboard / results ----------
  function drawResults() {
    if (!rounds.length) { pane.innerHTML = '<p class="muted">Create a round first.</p>'; return; }
    pane.innerHTML = `<div class="frm" style="margin-bottom:.8rem">${roundSelect()}<div class="acts"><button class="btn primary" id="ld">Show leaderboard</button><button class="btn ghost" id="dl" hidden>Download CSV (with contacts)</button></div></div><div id="bd"></div>`;
    let rows = [];
    $('rs').onchange = (e) => (sel = e.target.value);
    $('ld').onclick = async () => {
      $('bd').innerHTML = '<p class="muted">Loading…</p>';
      const { data, error } = await supabase.rpc('sb_admin_mock_results', { p_challenge: sel });
      if (error) { $('bd').innerHTML = `<div class="alert err">${esc(error.message)}</div>`; return; }
      rows = data || []; $('dl').hidden = !rows.length;
      if (!rows.length) { $('bd').innerHTML = '<p class="muted">Nobody has submitted this round yet.</p>'; return; }
      $('bd').innerHTML = `<p class="muted">${rows.length} submitted. The top 3 are highlighted for the cash prizes.</p><div class="mc-table-wrap"><table class="mc-table"><thead><tr><th>#</th><th>Student</th><th>Track</th><th>Score</th><th>Time</th><th>WhatsApp</th></tr></thead><tbody>
        ${rows.map((x) => `<tr class="${x.rank <= 3 ? 'is-me' : ''}"><td><span class="lb-rank lb-rank--${x.rank <= 3 ? x.rank : 'n'}">${x.rank}</span></td>
        <td><b>${esc(x.full_name)}</b><small>${x.student_no ? studentId(x.student_no) + ' · ' : ''}${esc(x.course)} · ${esc((x.subjects || []).join(', '))}</small></td><td>${esc(x.track)}</td><td>${x.score}/400</td><td>${fmtDuration(x.time_taken_seconds)}</td>
        <td>${x.whatsapp_number ? `<a href="https://wa.me/${esc(x.whatsapp_number)}" target="_blank" rel="noopener">${esc(localPhone(x.whatsapp_number))}</a>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
    };
    $('dl').onclick = () => download(`mock-leaderboard-round.csv`, csv(rows, [['Rank', (r) => r.rank], ['Student ID', (r) => (r.student_no ? studentId(r.student_no) : '')], ['Name', (r) => r.full_name], ['Course', (r) => r.course],
      ['Track', (r) => r.track], ['Score /400', (r) => r.score], ['Time', (r) => fmtDuration(r.time_taken_seconds)], ['Email', (r) => r.email], ['WhatsApp', (r) => localPhone(r.whatsapp_number)]]), 'text/csv');
  }

  try { await loadRounds(); draw(); } catch (e) { pane.innerHTML = `<div class="alert err">${esc(e.message)}. Have you run 03-mocks.sql?</div>`; }
}
