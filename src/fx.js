// Shared motion helpers: scroll reveal, count-up numbers, nav shadow, progress bar, tilt, word rotator.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let revealIO, countIO;

function animateNumber(el) {
  const m = (el.textContent || '').trim().match(/^(\D*)([\d,]+)(\D*)$/);
  if (!m || (m[2].length > 1 && m[2][0] === '0') || el.dataset.done) return;
  el.dataset.done = '1';
  const [, pre, num, suf] = m, to = Number(num.replace(/,/g, ''));
  if (reduce || to < 2) return;
  const t0 = performance.now(), dur = 1100;
  el.textContent = pre + '0' + suf;
  const step = (t) => {
    const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.textContent = pre + Math.round(to * e).toLocaleString('en-NG') + suf;
    if (p < 1) requestAnimationFrame(step); else el.textContent = pre + to.toLocaleString('en-NG') + suf;
  };
  requestAnimationFrame(step);
}
export function countAll(root = document) {
  const els = [...root.querySelectorAll('[data-count], .num, .tile .n')];
  if (reduce || !('IntersectionObserver' in window)) return;
  countIO ||= new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { countIO.unobserve(e.target); animateNumber(e.target); } }), { threshold: 0.4 });
  els.forEach((e) => { if (!e.dataset.done) countIO.observe(e); });
}
export function reveal(root = document) {
  const items = [...root.querySelectorAll('.rv:not(.in)')];
  if (reduce || !('IntersectionObserver' in window)) { items.forEach((e) => e.classList.add('in')); return; }
  revealIO ||= new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  items.forEach((e, i) => { e.style.setProperty('--d', (i % 5) * 80 + 'ms'); revealIO.observe(e); });
}
// One-time staggered entrance for freshly loaded cards (does not replay on later re-renders)
export function stagger(root) {
  if (reduce) return;
  root.querySelectorAll('.tile,.band>div,.panel,.sub,.row,.stat,.mock-cta,.wa-card,.qk,.welcome,.mcx-banner,.mc-hero,.mc-row,.tip,.vcard').forEach((e, i) => {
    e.style.setProperty('--i', Math.min(i, 14)); e.classList.add('pop');
  });
  countAll(root);
}
export function rotator(sel = '.rot') {
  const el = document.querySelector(sel);
  if (!el || reduce) return;
  const words = el.dataset.words.split('|'); let i = 0;
  setInterval(() => {
    el.classList.add('out');
    setTimeout(() => { i = (i + 1) % words.length; el.textContent = words[i]; el.classList.remove('out'); }, 280);
  }, 2200);
}
function tilt(sel) {
  const card = document.querySelector(sel);
  if (!card || reduce || matchMedia('(hover: none)').matches) return;
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform = `perspective(900px) rotateY(${x * 9}deg) rotateX(${-y * 9}deg) translateZ(0)`;
  });
  card.addEventListener('pointerleave', () => { card.style.transform = ''; });
}
function scrollUI() {
  const bar = document.createElement('div'); bar.id = 'sp'; document.body.prepend(bar);
  const nav = document.querySelector('.nav');
  const on = () => {
    const h = document.documentElement, max = h.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    nav?.classList.toggle('scrolled', scrollY > 12);
  };
  addEventListener('scroll', on, { passive: true }); on();
}
export function initFx() {
  document.documentElement.classList.add('js');
  reveal(); countAll(); scrollUI(); rotator(); tilt('.hero-card');
}
