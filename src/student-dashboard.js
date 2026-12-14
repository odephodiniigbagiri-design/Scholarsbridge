import './style.css';
import './app.css';
import { supabase } from './supabase.js';
import { esc, planText, studentId, loadPlans } from './ui.js';

const app = document.getElementById('app');
document.getElementById('out').addEventListener('click', async () => { await supabase.auth.signOut(); location.href = '/student-login.html'; });

const { data: { session } } = await supabase.auth.getSession();
if (!session) location.href = '/student-login.html';
else {
  const { data: s } = await supabase.from('students').select('*').eq('user_id', session.user.id).maybeSingle();
  if (!s) { await supabase.auth.signOut(); location.href = '/student-login.html'; }
  else {
    const plan = (await loadPlans(supabase)).get(s.plan_id);
    const left = Math.ceil((new Date(s.access_expires_at) - Date.now()) / 864e5);
    app.innerHTML = `<div class="top"><h1>Hello, ${esc(s.full_name.split(' ')[0])}</h1></div>
      <div class="grid3">
        <div class="stat"><span>Student ID</span><b>${studentId(s.student_no)}</b></div>
        <div class="stat"><span>Package</span><b style="font-size:1.1rem">${esc(planText(plan))}</b></div>
        <div class="stat"><span>Access</span><b>${left > 0 ? left + ' days left' : 'Expired'}</b></div>
      </div>
      <div class="alert info">Mock exams, timetable reminders and attendance will appear here in the next steps.</div>`;
  }
}
