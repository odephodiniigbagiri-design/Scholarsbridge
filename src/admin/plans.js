import { esc, naira, openDialog, toast, MODE } from '../ui.js';

export default async function mount(box, ctx) {
  const { supabase } = ctx;
  async function load() {
    const { data, error } = await supabase.rpc('sb_admin_plans');
    if (error) { box.innerHTML = `<div class="alert err">${esc(error.message)}</div>`; return; }
    box.innerHTML = `<div class="ph"><h1>Packages</h1><p class="muted">These are the plans students choose on the registration page. The flyers on the landing page are pictures, so update those separately if a price changes.</p></div>
      <div class="acts" style="margin-bottom:1rem"><button class="btn primary" data-act="new">Add a package</button></div>
      <div class="list">${data.map((p) => `<button class="row" data-id="${esc(p.id)}"><span><span class="nm">${esc(p.name)}</span><br><span class="sb">${esc(MODE[p.mode])} · ${p.months} month${p.months > 1 ? 's' : ''} · ${p.students} student${p.students === 1 ? '' : 's'}</span></span>
        <span class="rt"><b>${naira(p.price_kobo)}</b><span class="badge ${p.is_active ? 'verified' : 'rejected'}">${p.is_active ? 'Shown' : 'Hidden'}</span></span></button>`).join('')}</div>`;
    box.querySelectorAll('.row').forEach((b) => b.addEventListener('click', () => edit(data.find((p) => p.id === b.dataset.id))));
    box.querySelector('[data-act=new]').addEventListener('click', () => edit(null));
  }
  function edit(p) {
    const d = openDialog(`<h2>${p ? 'Edit package' : 'New package'}</h2><div class="frm">
      <label>Id (letters, numbers, dashes. Cannot change later)<input id="id" value="${esc(p?.id || '')}" ${p ? 'readonly' : ''} placeholder="e.g. online-2m"></label>
      <label>Name<input id="nm" value="${esc(p?.name || '')}" maxlength="80"></label>
      <div class="two"><label>Type<select id="md"><option value="online">Online</option><option value="physical">Online + Physical</option></select></label>
      <label>Months of access<input id="mo" type="number" min="1" max="24" value="${p?.months || 1}"></label></div>
      <label>Price (₦)<input id="pr" type="number" min="1" step="1" value="${p ? p.price_kobo / 100 : ''}"></label>
      <label class="chk"><input id="ac" type="checkbox" ${!p || p.is_active ? 'checked' : ''}> Show this package on the registration page</label>
      <div class="acts"><button class="btn primary" id="sv">Save</button><button class="btn ghost" id="cl">Cancel</button></div></div>`);
    if (p) d.querySelector('#md').value = p.mode;
    d.querySelector('#cl').onclick = () => d.close();
    d.querySelector('#sv').onclick = async () => {
      const { error } = await supabase.rpc('sb_admin_plan_save', {
        p_id: d.querySelector('#id').value.trim(), p_name: d.querySelector('#nm').value, p_mode: d.querySelector('#md').value,
        p_months: Number(d.querySelector('#mo').value), p_price_kobo: Math.round(Number(d.querySelector('#pr').value) * 100), p_active: d.querySelector('#ac').checked });
      if (error) return toast(error.message, 'err');
      d.close(); toast('Package saved.'); load();
    };
  }
  await load();
}
