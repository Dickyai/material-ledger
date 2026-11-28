const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: 4 });
const raw = n => n == null ? '' : String(Number(n).toFixed(6)).replace('.', ',').replace(/,?0+$/, '');
const parseNum = text => {
  const t = String(text).replace(/\s/g, '');
  if (!t) return null;
  if (!/^\d+(?:[.,]\d+)*$/.test(t)) return NaN;
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return { ambiguous: true, value: NaN };
  const n = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
  const v = Number(n);
  return Number.isFinite(v) ? v : NaN;
};
const DOW = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const DOWL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const D = {
  d: s => new Date(String(s).slice(0, 10) + 'T12:00:00'),
  iso: d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'),
  add(s, n) { const d = D.d(s); d.setDate(d.getDate() + n); return D.iso(d); },
  monday(s) { const d = D.d(s); d.setDate(d.getDate() - (d.getDay() === 0 ? 6 : d.getDay() - 1)); return D.iso(d); },
  dow: s => D.d(s).getDay(),
  short(s) { const d = D.d(s); return d.getDate() + ' ' + MON[d.getMonth()]; },
  long(s) { const d = D.d(s); return DOWL[d.getDay()] + ', ' + d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear(); },
  lastThursday(s) { let d = s; while (D.dow(d) !== 4) d = D.add(d, -1); return d; }
};
