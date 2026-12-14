export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const naira = (k) => '₦' + (k / 100).toLocaleString('en-NG');
export const studentId = (n) => 'SB' + String(n).padStart(5, '0');
export const fmt = (d) => new Date(d).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' });
export const MODE = { online: 'Online', physical: 'Online + Physical' };
export const planText = (p) => (p ? `${MODE[p.mode]} · ${p.months === 1 ? '1 month' : p.months + ' months'}` : '');
export async function loadPlans(supabase) {
  const { data } = await supabase.rpc('sb_public_plans');
  return new Map((data || []).map((p) => [p.id, p]));
}
