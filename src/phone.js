// Turns 0801 234 5678 / +234 801... / 801... into 2348012345678. Returns '' if invalid.
export function normalizePhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('234')) d = d.slice(3);
  else if (d.startsWith('0')) d = d.slice(1);
  return /^[789][01]\d{8}$/.test(d) ? '234' + d : '';
}
