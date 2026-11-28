// Backend tiruan di browser (data fiktif). Aturan bisnisnya mengikuti Kode.js di Apps Script.
const Demo = (() => {
  const KEY = 'kb-demo-v1';
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const mk = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const add = (s, n) => { const d = mk(s); d.setDate(d.getDate() + n); return iso(d); };
  const nowIso = () => { const d = new Date(); return iso(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); };
  const r9 = x => Math.round(x * 1e9) / 1e9;
  const clone = x => JSON.parse(JSON.stringify(x));
  const uid = () => (self.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2);

  const BAHAN = [
    ['BHN-001', 'Ethyl Alcohol', 160], ['BHN-002', 'EDTA'], ['BHN-003', 'Surfactant Blend'],
    ['BHN-004', 'Calcium Chloride'], ['BHN-005', 'Gellan Gum'], ['BHN-006', 'Propylene Glycol', 215],
    ['BHN-007', 'Isopropyl Alcohol'], ['BHN-008', 'Jasmine Extract'], ['BHN-009', 'Fragrance Oil'], ['BHN-010', 'Carrier Solvent']
  ];
  const DRAFT_MSG = 'Resep berstatus DRAFT. Minta administrator menandainya SIAP DIGUNAKAN.';
  const mkVar = (kode, nama, siap, sizes, frac) => ({
    kode, nama, siap, masalah: siap ? [] : [DRAFT_MSG],
    batches: sizes.map(kg => ({ id: kg + ' kg', kg, komp: Object.fromEntries(Object.entries(frac).map(([k, f]) => [k, r9(f * kg)])) }))
  });
  const MASTER = {
    bahan: Object.fromEntries(BAHAN.map((b, i) => [b[0], { kode: b[0], nama: b[1], satuan: 'kg', urut: i + 1, kap: b[2] || null }])),
    varian: [
      mkVar('AF-101', 'Air Freshener · Jasmine Tea', true, [300, 450, 800], { 'BHN-001': .06, 'BHN-002': .002, 'BHN-003': .04, 'BHN-004': .001, 'BHN-005': .008, 'BHN-006': .09, 'BHN-007': .03, 'BHN-008': .07 }),
      mkVar('RD-201', 'Reed Diffuser · Ocean Mist', true, [120, 240], { 'BHN-001': .6, 'BHN-006': .05, 'BHN-009': .1, 'BHN-010': .2 }),
      mkVar('HS-301', 'Hand Sanitizer Gel', false, [500], { 'BHN-001': .7, 'BHN-005': .01, 'BHN-006': .04 })
    ],
    peringatan: []
  };
  const SETTINGS = { lead_days: 2, jam_batas: 11, hari_kerja: 'Senin-Sabtu', horizon_minggu: 4 };
  const HOL = { '2026-12-25': 'Hari Natal', '2027-01-01': 'Tahun Baru Masehi' };
  const isWork = s => { const w = mk(s).getDay(); return w >= 1 && w <= 6 && !HOL[s]; };
  const bonDate = (need, lead) => { let d = need, c = 0; while (c < lead) { d = add(d, -1); if (isWork(d)) c++; } return d; };

  function seed() {
    const t = iso(new Date()), stamp = nowIso();
    const work = s => { let d = s; while (mk(d).getDay() === 0 || HOL[d]) d = add(d, 1); return d; };
    let thu = t; while (mk(thu).getDay() !== 4) thu = add(thu, -1);
    const mon = add(thu, 4); // minggu rencana = Senin setelah snapshot Kamis
    const P = (off, kode, ukuran, n) => ({ id: uid(), tanggal: work(add(mon, off)), kode_varian: kode, ukuran_batch: ukuran, jumlah_batch: n, status: 'RENCANA', versi: 1, diubah_pada: stamp, batch_aktual: '', catatan: '' });
    const stock = { 'BHN-001': 120, 'BHN-002': 3, 'BHN-003': 90, 'BHN-004': 1.2, 'BHN-005': 12, 'BHN-006': 150, 'BHN-007': 70, 'BHN-008': 100, 'BHN-009': 40, 'BHN-010': 80 };
    return {
      planVersion: 1, bons: [],
      production: [P(0, 'AF-101', '800 kg', 1), P(2, 'RD-201', '240 kg', 1), P(4, 'AF-101', '450 kg', 2), P(7, 'RD-201', '120 kg', 2), P(10, 'AF-101', '300 kg', 3)],
      snapshots: Object.entries(stock).map(([k, v]) => ({ tanggal: thu, kode_bahan: k, jumlah: v, dicatat_oleh: 'demo', dicatat_pada: stamp }))
    };
  }
  let ST = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.production) return s; } catch (e) { } return seed(); })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) { } };
  const dateOf = v => String(v || '').slice(0, 10);

  function project(state, startDate, baselineDate) {
    const end = add(startDate, SETTINGS.horizon_minggu * 7 - 1);
    const cutoff = baselineDate && baselineDate <= startDate ? baselineDate : startDate;
    const baselines = {};
    state.snapshots.filter(s => s.tanggal <= cutoff).forEach(s => { if (!baselines[s.kode_bahan] || s.tanggal > baselines[s.kode_bahan].tanggal) baselines[s.kode_bahan] = s; });
    const bd = Object.values(baselines).map(b => b.tanggal);
    const from = bd.length ? bd.reduce((a, b) => a < b ? a : b) : startDate;
    const dates = []; for (let d = from; d <= end; d = add(d, 1)) dates.push(d);
    const snapAt = {};
    state.snapshots.forEach(s => { if (s.tanggal <= end && s.tanggal >= startDate) snapAt[s.tanggal + '|' + s.kode_bahan] = s.jumlah; });
    const ready = MASTER.varian.filter(v => v.siap);
    return Object.keys(MASTER.bahan).map(code => {
      const mat = MASTER.bahan[code], snap = baselines[code] || null;
      let stock = snap ? snap.jumlah : null; const daily = [];
      dates.forEach(date => {
        let need = 0, inbound = 0;
        state.production.filter(p => p.tanggal === date && p.status !== 'BATAL').forEach(p => {
          const v = ready.find(x => x.kode === p.kode_varian), b = v && v.batches.find(x => x.id === p.ukuran_batch);
          if (b && b.komp[code] != null) need += b.komp[code] * p.jumlah_batch;
        });
        state.bons.filter(b => b.kode_bahan === code && b.tanggal_kebutuhan === date && ['DIBUAT', 'DITERIMA'].includes(b.status)).forEach(b => { inbound += b.jumlah; });
        if (stock != null && (!snap || date > snap.tanggal)) stock = r9(stock - need + inbound);
        const ds = snapAt[date + '|' + code];
        if (ds !== undefined) stock = ds;
        if (date >= startDate) daily.push({ tanggal: date, kebutuhan: r9(Math.max(0, need)), bon_masuk: r9(inbound), stok_akhir: stock });
      });
      return { kode_bahan: code, nama: mat.nama, satuan: mat.satuan, kap: mat.kap, tanggal_snapshot: snap ? snap.tanggal : null, stok_snapshot: snap ? snap.jumlah : null, harian: daily };
    });
  }

  const api = {
    getMaster: () => ({ ...MASTER, serverNow: nowIso(), settings: SETTINGS, holidays: HOL, masterVersion: 'demo' }),
    refreshMaster: () => api.getMaster(),
    getLedger: () => ({ ...ST, settings: SETTINGS, holidays: HOL, serverNow: nowIso(), masterVersion: 'demo',
      planVersion: Math.max(ST.planVersion, ...ST.production.map(x => x.versi || 0), 0) }),
    saveProduction(items, expected) {
      if (!Array.isArray(items)) throw new Error('Daftar produksi tidak valid.');
      if (Number(expected) !== ST.planVersion) throw new Error('Rencana sudah diubah pengguna lain. Muat ulang data sebelum menyimpan.');
      items.forEach(it => {
        const v = MASTER.varian.find(x => x.kode === it.kode_varian);
        if (!v || !v.siap || !v.batches.some(b => b.id === it.ukuran_batch)) throw new Error('Varian atau ukuran batch tidak siap: ' + it.kode_varian);
        if (!/^[1-9]\d*$/.test(String(it.jumlah_batch))) throw new Error('Jumlah batch harus bilangan bulat positif.');
        if (!['RENCANA', 'SELESAI', 'BATAL'].includes(it.status || 'RENCANA')) throw new Error('Status produksi tidak valid.');
      });
      const next = ST.planVersion + 1, stamp = nowIso();
      ST.production = items.map(it => ({ id: String(it.id).startsWith('new-') ? uid() : it.id, tanggal: it.tanggal, kode_varian: it.kode_varian, ukuran_batch: it.ukuran_batch,
        jumlah_batch: Number(it.jumlah_batch), status: it.status || 'RENCANA', versi: next, diubah_pada: stamp, batch_aktual: it.batch_aktual || '', catatan: it.catatan || '' }));
      ST.planVersion = next; save();
      return { version: next };
    },
    saveSnapshot(snap) {
      if (!snap || !snap.tanggal || !Array.isArray(snap.items)) throw new Error('Data snapshot tidak lengkap.');
      const others = { ...ST, snapshots: ST.snapshots.filter(x => x.tanggal !== snap.tanggal) };
      const prev = {}; ST.snapshots.filter(x => x.tanggal === snap.tanggal).forEach(x => { prev[x.kode_bahan] = x.jumlah; });
      const projected = {};
      project(others, snap.tanggal).forEach(r => { const d = r.harian.find(x => x.tanggal === snap.tanggal); if (d && d.stok_akhir != null) projected[r.kode_bahan] = d.stok_akhir; });
      const stamp = nowIso();
      const add_ = snap.items.map(it => {
        if (!MASTER.bahan[it.kode_bahan]) throw new Error('Kode bahan tidak dikenal: ' + it.kode_bahan);
        const q = Number(it.jumlah); if (!Number.isFinite(q) || q < 0) throw new Error('Jumlah stok harus angka nol atau lebih.');
        return { tanggal: snap.tanggal, kode_bahan: it.kode_bahan, jumlah: q, dicatat_oleh: 'demo', dicatat_pada: stamp };
      });
      ST.snapshots = others.snapshots.concat(add_); save();
      return { saved: add_.length, deltas: add_.map(r => { const p = projected[r.kode_bahan]; return { kode_bahan: r.kode_bahan, fisik: r.jumlah, proyeksi: p == null ? null : p, selisih: p == null ? null : r.jumlah - p, sebelumnya: prev[r.kode_bahan] }; }) };
    },
    getProjection(startDate, baselineDate) {
      const start = startDate || iso(new Date()), rows = project(ST, start, baselineDate), serverNow = nowIso(), recs = [];
      rows.forEach(mat => {
        let carry = mat.stok_snapshot; if (carry == null) return;
        mat.harian.forEach(day => {
          const prev = carry, need = day.kebutuhan;
          const existing = ST.bons.find(b => b.kode_bahan === mat.kode_bahan && b.tanggal_kebutuhan === day.tanggal && ['DIBUAT', 'DITERIMA'].includes(b.status));
          if (day.tanggal > mat.tanggal_snapshot && need > 1e-9 && need > prev + 1e-9 && !existing) {
            const short = need - prev, pcs = mat.kap ? Math.ceil(short / mat.kap - 1e-9) : null, qty = mat.kap ? r9(pcs * mat.kap) : r9(short);
            const bd = bonDate(day.tanggal, SETTINGS.lead_days);
            const match = ST.bons.find(b => b.kode_bahan === mat.kode_bahan && b.tanggal_kebutuhan === day.tanggal);
            recs.push({ id: match ? match.id : null, kode_bahan: mat.kode_bahan, nama: mat.nama, satuan: mat.satuan, tanggal_bon: bd, tanggal_kebutuhan: day.tanggal,
              jumlah: qty, pcs, kurang: r9(short), status: match ? match.status : 'DIREKOMENDASIKAN',
              terlambat: bd < serverNow.slice(0, 10) || (bd === serverNow.slice(0, 10) && Number(serverNow.slice(11, 13)) >= SETTINGS.jam_batas),
              alasan: 'Stok sebelum produksi ' + r9(prev) + ' ' + mat.satuan + ', kebutuhan ' + r9(need) + ' ' + mat.satuan + '.' });
          }
          carry = day.stok_akhir;
        });
      });
      const endDate = rows.length && rows[0].harian.length ? rows[0].harian[rows[0].harian.length - 1].tanggal : start;
      return { rows, bonRecommendations: recs, bonTransactions: ST.bons.filter(b => ['DIBUAT', 'DITERIMA'].includes(b.status) && b.tanggal_kebutuhan >= start && b.tanggal_kebutuhan <= endDate),
        production: ST.production, snapshots: ST.snapshots, bons: ST.bons, settings: SETTINGS, holidays: HOL, serverNow, masterVersion: 'demo' };
    },
    ensureBonRecommendations(items) {
      const stamp = nowIso();
      items.forEach(it => {
        if (!ST.bons.some(b => b.kode_bahan === it.kode_bahan && b.tanggal_kebutuhan === it.tanggal_kebutuhan))
          ST.bons.push({ id: uid(), tanggal_dibuat: stamp.slice(0, 10), tanggal_bon: it.tanggal_bon || '', tanggal_kebutuhan: it.tanggal_kebutuhan, kode_bahan: it.kode_bahan, jumlah: Number(it.jumlah), status: 'DIREKOMENDASIKAN', catatan: it.alasan || '' });
      });
      save(); return true;
    },
    setBonStatus(id, status, note) {
      if (!['DIBUAT', 'DITERIMA'].includes(status)) throw new Error('Status Bon tidak valid.');
      const b = ST.bons.find(x => String(x.id) === String(id));
      if (!b) throw new Error('Bon tidak ditemukan. Muat ulang jadwal sebelum mengubah status.');
      b.status = status; b.catatan = note || b.catatan; save(); return { id, status };
    },
    saveRecommendedBon(data, status) {
      if (!data || !data.kode_bahan || !data.tanggal_kebutuhan) throw new Error('Data Bon tidak lengkap.');
      if (!(Number(data.jumlah) > 0)) throw new Error('Jumlah Bon harus lebih besar dari nol.');
      const old = ST.bons.find(b => b.kode_bahan === data.kode_bahan && b.tanggal_kebutuhan === data.tanggal_kebutuhan);
      if (old) { if (status && status !== old.status) { old.status = status; old.catatan = data.catatan || old.catatan; } save(); return { id: old.id, status: old.status }; }
      const b = { id: uid(), tanggal_dibuat: nowIso().slice(0, 10), tanggal_bon: data.tanggal_bon || '', tanggal_kebutuhan: data.tanggal_kebutuhan, kode_bahan: data.kode_bahan, jumlah: Number(data.jumlah), status: status || 'DIREKOMENDASIKAN', catatan: data.catatan || '' };
      ST.bons.push(b); save(); return { id: b.id, status: b.status };
    }
  };
  return {
    call: (fn, args) => new Promise((res, rej) => setTimeout(() => {
      try { if (!api[fn]) throw new Error('Fungsi tidak dikenal: ' + fn); res(clone(api[fn](...clone(args || [])))); } catch (e) { rej(e); }
    }, 60)),
    reset() { ST = seed(); save(); }
  };
})();
