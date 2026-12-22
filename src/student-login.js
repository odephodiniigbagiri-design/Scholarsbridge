import './style.css';
import './app.css';
import { supabase } from './supabase.js';
import { enhancePasswords } from './pw-ui.js';

enhancePasswords();
const f = document.getElementById('f'), m = document.getElementById('m');
const err = (t) => { m.hidden = false; m.textContent = t; };
f.addEventListener('submit', async (e) => {
  e.preventDefault(); m.hidden = true;
  const b = f.querySelector('button'); b.disabled = true; b.textContent = 'Signing in…';
  const { data, error } = await supabase.auth.signInWithPassword({ email: document.getElementById('e').value.trim().toLowerCase(), password: document.getElementById('p').value });
  if (!error) {
    const { data: st } = await supabase.from('students').select('user_id').eq('user_id', data.user.id).maybeSingle();
    if (st) {
      const next = new URLSearchParams(location.search).get('next');
      const safe = next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\');
      return (location.href = safe ? next : '/student-dashboard.html');
    }
    await supabase.auth.signOut();
    err('No student account found for this email. Use the activation link we sent you, or contact us.');
  } else err('Wrong email or password.');
  b.disabled = false; b.textContent = 'Sign in';
});

if (new URLSearchParams(location.search).get('reset') === 'true') {
  const d = document.createElement('div'); d.className = 'alert ok';
  d.textContent = 'Your password has been changed. Sign in with your new password.';
  f.querySelector('.muted').after(d);
}
