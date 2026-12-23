import { esc, openDialog, toast, parseYouTubeId, ytThumb, VIDEO_SUBJECTS } from '../ui.js';
import { openPlayer } from '../video-player.js';

export default async function mount(box, ctx) {
  const { supabase } = ctx;
  let videos = [];
  box.innerHTML = `<div class="ph"><h1>Video lessons</h1><p class="muted">Add YouTube videos for students to watch inside the site. Unlisted or public videos both work.</p></div>
    <section class="panel"><h2 id="ft">Add a video</h2><div class="frm"><input type="hidden" id="id">
      <label>YouTube link<input id="lk" placeholder="Paste the YouTube link, e.g. https://youtu.be/abc123XYZ_0" autocomplete="off"></label>
      <div id="pv" class="alert info">Paste a YouTube link to see the video here.</div>
      <label>Title<input id="ti" maxlength="140" placeholder="e.g. Motion: Speed and Velocity (Lesson 1)"></label>
      <label>Subject<input id="su" list="subs" maxlength="60" placeholder="e.g. Physics" autocomplete="off"></label>
      <datalist id="subs">${VIDEO_SUBJECTS.map((s) => `<option value="${s}">`).join('')}</datalist>
      <label>Short description (optional)<textarea id="de" rows="2" maxlength="1000"></textarea></label>
      <label class="chk"><input id="pu" type="checkbox" checked> Visible to students</label>
      <div class="acts"><button class="btn primary" id="sv" type="button">Save video</button><button class="btn ghost" id="cx" type="button" hidden>Cancel editing</button></div>
      <p class="muted" style="font-size:.82rem">In YouTube Studio, set the video to <b>Unlisted</b> (or Public) and keep <b>Allow embedding</b> switched on. <b>Private</b> videos will not play for students.</p></div></section>
    <div id="list"><p class="muted">Loading…</p></div>`;
  const $ = (id) => box.querySelector('#' + id);

  const showPreview = () => {
    const id = parseYouTubeId($('lk').value);
    $('pv').className = 'alert ' + (id ? 'ok' : 'info');
    $('pv').innerHTML = id ? `<img src="${ytThumb(id)}" alt="" style="width:160px;border-radius:10px;display:block;margin-bottom:.4rem">Video found (${id}).` : ($('lk').value.trim() ? 'That does not look like a YouTube video link.' : 'Paste a YouTube link to see the video here.');
  };
  const reset = () => { $('id').value = ''; $('ft').textContent = 'Add a video'; $('cx').hidden = true; ['lk', 'ti', 'de'].forEach((i) => ($(i).value = '')); $('pu').checked = true; showPreview(); };
  $('lk').addEventListener('input', showPreview);
  $('cx').onclick = reset;

  async function load() {
    const { data, error } = await supabase.rpc('sb_admin_videos');
    if (error) { $('list').innerHTML = `<div class="alert err">${esc(error.message)}. Have you run 06-videos.sql?</div>`; return; }
    videos = data || [];
    const by = new Map();
    for (const v of videos) { if (!by.has(v.subject)) by.set(v.subject, []); by.get(v.subject).push(v); }
    $('list').innerHTML = by.size ? [...by].map(([s, items]) => `<h3 class="mqs">${esc(s)} (${items.length})</h3><div class="list">${items.map((v, i) => `<article class="sub vadm">
      <div class="vrow"><img src="${ytThumb(v.youtube_id)}" alt="" loading="lazy"><div><h3>${esc(v.title)} <span class="badge ${v.published ? 'verified' : 'pending'}">${v.published ? 'Visible' : 'Hidden'}</span></h3>
      <div class="meta"><span>Watched by ${v.watched_by} student${v.watched_by === 1 ? '' : 's'}</span></div></div></div>
      <div class="acts"><button class="btn ghost sm" data-a="play" data-id="${v.id}">Preview</button><button class="btn ghost sm" data-a="edit" data-id="${v.id}">Edit</button>
      <button class="btn ghost sm" data-a="up" data-id="${v.id}" ${i === 0 ? 'disabled' : ''}>Up</button><button class="btn ghost sm" data-a="down" data-id="${v.id}" ${i === items.length - 1 ? 'disabled' : ''}>Down</button>
      <button class="btn ghost sm" data-a="pub" data-id="${v.id}">${v.published ? 'Hide' : 'Show'}</button><button class="btn ghost danger sm" data-a="del" data-id="${v.id}">Delete</button></div></article>`).join('')}</div>`).join('')
      : '<p class="muted">No videos yet. Add the first one above.</p>';
  }

  $('sv').onclick = async () => {
    const yt = parseYouTubeId($('lk').value);
    if (!yt) return toast('Paste a valid YouTube link first.', 'err');
    $('sv').disabled = true;
    const { error } = await supabase.rpc('sb_admin_video_save', { p_id: $('id').value || null, p_title: $('ti').value, p_subject: $('su').value, p_description: $('de').value, p_youtube_id: yt, p_published: $('pu').checked });
    $('sv').disabled = false;
    if (error) return toast(error.message, 'err');
    toast($('id').value ? 'Video updated.' : 'Video added. Add the next one.'); const keep = $('su').value; reset(); $('su').value = keep; load();
  };
  $('list').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const v = videos.find((x) => x.id === b.dataset.id), a = b.dataset.a;
    if (a === 'play') return openPlayer(v);
    if (a === 'edit') {
      $('id').value = v.id; $('ft').textContent = 'Edit video'; $('cx').hidden = false; $('lk').value = `https://youtu.be/${v.youtube_id}`; $('ti').value = v.title; $('su').value = v.subject; $('de').value = v.description || ''; $('pu').checked = v.published;
      showPreview(); return $('ft').scrollIntoView({ behavior: 'smooth' });
    }
    if (a === 'del') { if (!confirm('Delete this video from the site? (The YouTube video itself is not affected.)')) return; const { error } = await supabase.rpc('sb_admin_video_delete', { p_id: v.id }); if (error) return toast(error.message, 'err'); toast('Video deleted.'); return load(); }
    const { error } = a === 'pub' ? await supabase.rpc('sb_admin_video_publish', { p_id: v.id, p_published: !v.published }) : await supabase.rpc('sb_admin_video_move', { p_id: v.id, p_direction: a });
    if (error) return toast(error.message, 'err'); load();
  });
  showPreview(); await load();
}
