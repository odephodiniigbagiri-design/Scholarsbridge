// Festive season layer for the landing page. Switches itself on from 1 Dec to 10 Jan.
// Preview any time with ?festive=1 on the address, or turn off with ?festive=0.
export function isFestive(d = new Date(), override = null) {
  if (override === '1') return true;
  if (override === '0') return false;
  const m = d.getMonth(), day = d.getDate();
  return m === 11 || (m === 0 && day <= 10);
}

function snow() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  c.id = 'snow'; c.setAttribute('aria-hidden', 'true'); document.body.append(c);
  const x = c.getContext('2d'); let W, H, run = true;
  const size = () => { W = c.width = innerWidth; H = c.height = innerHeight; };
  size(); addEventListener('resize', size);
  const flakes = Array.from({ length: innerWidth < 700 ? 34 : 70 }, () => ({
    x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: 1.2 + Math.random() * 2.6,
    v: 0.4 + Math.random() * 1.1, d: Math.random() * 6.28, s: 0.4 + Math.random() * 0.8 }));
  x.fillStyle = 'rgba(255,255,255,.95)'; x.shadowColor = 'rgba(31,75,255,.55)'; x.shadowBlur = 5;
  const tick = () => {
    if (!run) return;
    x.clearRect(0, 0, W, H); x.beginPath();
    for (const f of flakes) {
      f.d += 0.01 * f.s; f.x += Math.sin(f.d) * 0.6; f.y += f.v;
      if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
      x.moveTo(f.x + f.r, f.y); x.arc(f.x, f.y, f.r, 0, 6.283);
    }
    x.fill(); requestAnimationFrame(tick);
  };
  document.addEventListener('visibilitychange', () => { run = !document.hidden; if (run) tick(); });
  tick();
}

function lights() {
  const nav = document.querySelector('.nav'); if (!nav) return;
  const wrap = document.createElement('div'); wrap.className = 'xlights'; wrap.setAttribute('aria-hidden', 'true');
  const colors = ['#ff4d5e', '#ffd34d', '#3ddc84', '#4da6ff'], n = Math.ceil(innerWidth / 40);
  for (let i = 0; i < n; i++) {
    const b = document.createElement('i');
    b.style.setProperty('--c', colors[i % 4]); b.style.setProperty('--n', i); b.style.marginTop = (i % 2 ? 8 : 3) + 'px';
    wrap.append(b);
  }
  nav.append(wrap);
}

function countdown() {
  const el = document.getElementById('xcount'); if (!el) return;
  const now = new Date(), year = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
  const days = Math.ceil((new Date(year, 0, 1) - now) / 864e5);
  el.textContent = now.getMonth() === 11 && days > 0
    ? `🎆 ${days} day${days === 1 ? '' : 's'} to ${year}`
    : `🎆 Happy New Year! Let's make ${year} count.`;
}

export function initFestive() {
  if (!isFestive(new Date(), new URLSearchParams(location.search).get('festive'))) return;
  document.documentElement.classList.add('festive');
  const bar = document.getElementById('xbar');
  if (bar && sessionStorage.getItem('xbar') === '0') bar.hidden = true;
  document.getElementById('xclose')?.addEventListener('click', () => { bar.hidden = true; try { sessionStorage.setItem('xbar', '0'); } catch { /* ignore */ } });
  countdown(); lights(); snow();
}
