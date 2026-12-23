import { esc, openDialog, ytEmbed } from './ui.js';

// Opens a video in a pop-up player. onWatched(boolean) is optional (students only).
export function openPlayer(v, { onWatched } = {}) {
  let watched = !!v.watched;
  const d = openDialog(`<div class="vframe"><iframe src="${ytEmbed(v.youtube_id, true)}" title="${esc(v.title)}"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
    <div class="vinfo"><span class="badge reg">${esc(v.subject)}</span><h2>${esc(v.title)}</h2>${v.description ? `<p class="muted">${esc(v.description)}</p>` : ''}
      <div class="acts" style="margin-top:.8rem">${onWatched ? '<button class="btn primary sm" id="vw" type="button"></button>' : ''}
      <a class="btn ghost sm" target="_blank" rel="noopener noreferrer" href="https://youtu.be/${esc(v.youtube_id)}">Open on YouTube</a><button class="btn ghost sm" id="vx" type="button">Close</button></div>
      <p class="muted" style="font-size:.8rem;margin-top:.6rem">Video not playing? Tap "Open on YouTube".</p></div>`, 'vmodal');
  d.querySelector('#vx').onclick = () => d.close();
  const w = d.querySelector('#vw');
  if (w) {
    const paint = () => { w.textContent = watched ? '✓ Watched (tap to undo)' : 'Mark as watched'; w.className = 'btn sm ' + (watched ? 'ghost' : 'primary'); };
    paint();
    w.onclick = async () => { w.disabled = true; const ok = await onWatched(!watched); if (ok !== false) watched = !watched; w.disabled = false; paint(); };
  }
  return d;
}
