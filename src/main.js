import { initFx } from './fx.js';
import { initFestive } from './festive.js';
import './style.css';

const links = document.getElementById('links');
document.getElementById('burger').addEventListener('click', () => links.classList.toggle('open'));
links.addEventListener('click', (e) => { if (e.target.tagName === 'A') links.classList.remove('open'); });

document.getElementById('copy').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  try { await navigator.clipboard.writeText(document.getElementById('acctNo').textContent); btn.textContent = 'Copied'; }
  catch { btn.textContent = 'Copy failed'; }
  setTimeout(() => (btn.textContent = 'Copy'), 1800);
});

// Tap a flyer to view it full screen
const lb = document.getElementById('lb'), lbImg = lb.querySelector('img');
document.querySelectorAll('.zoom').forEach((b) => b.addEventListener('click', () => {
  const i = b.querySelector('img'); lbImg.src = i.src; lbImg.alt = i.alt; lb.classList.add('on');
}));
const closeLb = () => lb.classList.remove('on');
lb.addEventListener('click', closeLb);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLb(); });

initFx();
initFestive();
