import './style.css';
import './app.css';
import { supabase } from './supabase.js';
import { esc, ytThumb, toast } from './ui.js';
import { openPlayer } from './video-player.js';
import { stagger } from './fx.js';

const app = document.getElementById('app');
app.innerHTML = `<main class="mcx">
  <header class="mcx-banner"><span class="chip">Recorded lessons</span><h1>Video lessons</h1>
  <p class="lede">Watch lessons any time, on your phone or laptop. Tap a video to play it, and mark it as watched to track your progress.</p></header>
  <div id="vmsg" class="status">Loading videos…</div><div id="vbody" hidden>
    <div id="vwarn"></div>
    <div class="toolbar"><input id="vq" type="search" placeholder="Search videos" autocomplete="off"></div>
    <div id="vchips" class="vchips"></div><p id="vprog" class="muted" style="margin:.4rem 0 1rem"></p><div id="vgrid" class="vgrid"></div></div></main>`;
const $ = (id) => document.getElementById(id);
let videos = [], subject = 'All', q = '';

function renderGrid() {
  const needle = q.trim().toLowerCase();
  const shown = videos.filter((v) => (subject === 'All' || v.subject === subject) && (!needle || v.title.toLowerCase().includes(needle) || (v.description || '').toLowerCase().includes(needle)));
  const done = videos.filter((v) => v.watched).length;
  $('vprog').textContent = videos.length ? `You have watched ${done} of ${videos.length} videos.` : '';
  $('vgrid').innerHTML = shown.map((v) => `<button class="vcard" type="button" data-id="${v.id}">
    <span class="vthumb" style="background-image:url('${ytThumb(v.youtube_id)}')"><span class="vplay">▶</span>${v.watched ? '<span class="vcheck">✓ Watched</span>' : ''}</span>
    <span class="vbody"><span class="vsub">${esc(v.subject)}</span><b class="vtitle">${esc(v.title)}</b>${v.description ? `<span class="vdesc">${esc(v.description)}</span>` : ''}</span></button>`).join('')
    || `<p class="muted">${videos.length ? 'No videos match your search.' : 'No videos have been added yet. Check back soon.'}</p>`;
}
function renderChips() {
  const subs = ['All', ...new Set(videos.map((v) => v.subject))];
  $('vchips').innerHTML = subs.map((s) => `<button type="button" class="mc-tab${s === subject ? ' is-on' : ''}" data-s="${esc(s)}">${esc(s)}</button>`).join('');
}
function open(v) {
  openPlayer(v, { onWatched: async (w) => {
    const { error } = await supabase.rpc('sb_video_set_watched', { p_video: v.id, p_watched: w });
    if (error) { toast(error.message, 'err'); return false; }
    v.watched = w; renderGrid(); return true;
  } });
}
$('vgrid').addEventListener('click', (e) => { const c = e.target.closest('[data-id]'); if (c) open(videos.find((v) => v.id === c.dataset.id)); });
$('vchips').addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (b) { subject = b.dataset.s; renderChips(); renderGrid(); } });
$('vq').addEventListener('input', (e) => { q = e.target.value; renderGrid(); });

(async () => {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { $('vmsg').innerHTML = 'Please sign in to watch the video lessons. <a href="/student-login.html?next=%2Fvideos.html">Go to student login</a>'; return; }
  const { data, error } = await supabase.rpc('sb_videos_list');
  if (error) { console.error(error); $('vmsg').className = 'status error'; $('vmsg').textContent = /registered students/i.test(error.message) ? error.message : 'We could not load the videos. Please refresh, or contact us.'; return; }
  videos = data.videos || [];
  if (!data.access_active) $('vwarn').innerHTML = '<div class="mc-warn"><b>Your access has expired.</b> <span>Renew your payment to watch the video lessons. </span><a href="/register.html?renew=1">Renew now</a></div>';
  $('vmsg').hidden = true; $('vbody').hidden = false;
  renderChips(); renderGrid(); stagger(app);
  const want = new URLSearchParams(location.search).get('v');
  const target = want && videos.find((v) => v.id === want);
  if (target) open(target);
})();
