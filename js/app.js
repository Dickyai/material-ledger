(() => {
  const CFG = window.KB_CONFIG || {};
  const S = {
    tool: 'home', step: 1, prevTool: 'home', seq: 0, M: null, L: null, P: null, diff: null,
    draft: [], planVersion: 0, activeDate: '', calStart: '', calWeek: 0,
    snapDate: '', snapDraft: {}, snapDraftDate: '', search: '',
    calc: { items: [], stocks: {} }, sel: { plan: { v: '', b: '' }, calc: { v: '', b: '' } }, qty: { plan: 1, calc: 1 }, last: {}
  };
  const IC = {
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', back: '<path d="M19 12H5M11 6l-6 6 6 6"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3"/>', print: '<path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/>', check: '<path d="m5 12 5 5 9-10"/>'
  };
  const ic = (n, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>`;
  const LOGO = '<svg viewBox="0 0 32 32" width="40" height="40" aria-hidden="true"><rect width="32" height="32" fill="#14110F"/><rect x="6" y="6" width="9" height="20" fill="#F5C400"/><rect x="18" y="14" width="8" height="12" fill="#F3F0E8"/></svg>';

  const getV = k => S.M.varian.find(v => v.kode === k), getMat = k => S.M.bahan[k];
  const batchFor = (v, id) => v && v.batches.find(b => b.id === id);
  const today = () => String(S.M.serverNow).slice(0, 10);
  const defaultPlanDate = () => {
    const t = today();
    if (API.mode === 'demo') return D.add(D.lastThursday(t), 4); // Senin setelah snapshot Kamis, sesuai data contoh
    return D.dow(t) === 0 ? D.add(t, 1) : t;
  };
  const stepsFor = t => t === 'calc' ? ['Produksi', 'Pemakaian', 'Stok akhir'] : t === 'plan' ? ['Produksi', 'Stok', 'Jadwal Bon'] : null;
  const toolName = t => t === 'calc' ? 'Kalkulator Stok' : t === 'plan' ? 'Penjadwalan Bon' : 'Kalkulator Bahan';
  const loadingView = msg => `<div class="loading" role="status"><span>${msg || 'Memuat data'}</span><i></i></div>`;

  /* ---------- feedback ---------- */
  let toastT, undoFn;
  function toast(text, undo) {
    $('#toastText').textContent = text; $('#undoBtn').hidden = !undo; undoFn = undo || null;
    $('#toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('#toast').hidden = true, 6500);
  }
  function ask(title, text, buttons) {
    return new Promise(res => {
      $('#dt').textContent = title; $('#dp').textContent = text;
      $('#dacts').innerHTML = buttons.map(b => `<button class="btn ${b.cls || ''}" value="${b.value}">${esc(b.label)}</button>`).join('');
      const d = $('#dlg'); d.returnValue = ''; d.onclose = () => res(d.returnValue); d.showModal();
    });
  }
  const confirmBox = (t, p, yes = 'Lanjut') => ask(t, p, [{ label: 'Batal', value: 'no' }, { label: yes, value: 'yes', cls: 'pri' }]).then(v => v === 'yes');

  /* ---------- shell ---------- */
  function railView() {
    const steps = stepsFor(S.tool);
    const tools = [['calc', 'A', 'Kalkulator Stok'], ['plan', 'B', 'Penjadwalan Bon']];
    return `<button class="brand" data-act="home">${LOGO}<span><b>Kalkulator Bahan</b><small>${esc(CFG.COMPANY || 'Material planning')}</small></span></button>
    <div class="rail-sec"><p class="eyebrow">Alat</p>${tools.map(([t, k, n]) => `<button class="navbtn${S.tool === t ? ' on' : ''}" data-act="open" data-tool="${t}"><span class="k">${k}</span>${n}</button>`).join('')}</div>
    ${steps ? `<div class="rail-sec"><p class="eyebrow">Langkah</p><div class="steps">${steps.map((s, i) => `<button data-act="step" data-step="${i + 1}" class="${S.step === i + 1 ? 'on' : S.step > i + 1 ? 'done' : ''}"><span class="n">0${i + 1}</span>${s}</button>`).join('')}</div></div>` : ''}
    <div class="rail-foot"><span class="badge ${API.mode}">${API.mode === 'live' ? 'LIVE' : 'DEMO'}</span><button class="link" data-act="settings">Pengaturan</button></div>`;
  }
  const barView = () => `<button class="brand" data-act="home">${S.tool === 'home' ? LOGO.replace('width="40" height="40"', 'width="34" height="34"') : `<span class="icon" aria-label="Beranda">${ic('back')}</span>`}<span><b>${S.tool === 'home' ? 'Kalkulator Bahan' : toolName(S.tool)}</b></span></button>
    <div class="rt"><span class="badge ${API.mode}">${API.mode === 'live' ? 'LIVE' : 'DEMO'}</span><button class="icon" data-act="settings" aria-label="Pengaturan">${ic('gear')}</button></div>`;
  const tabsView = () => (stepsFor(S.tool) || []).map((s, i) => `<button data-act="step" data-step="${i + 1}" class="${S.step === i + 1 ? 'on' : ''}"><span class="n">0${i + 1}</span><span>${s}</span></button>`).join('');
  const head = (eb, title, lead) => `<header class="phead"><p class="eyebrow">${eb}</p><h1>${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}</header>`;
  const pager = (prev, next) => `<div class="pager">${prev ? `<button class="btn" data-act="step" data-step="${prev.step}">${ic('back')}${prev.label}</button>` : '<span></span>'}${next ? `<button class="btn pri" data-act="step" data-step="${next.step}"${next.dis ? ' disabled' : ''}>${next.label}${ic('arrow')}</button>` : ''}</div>`;
  const stepper = (act, data, val) => `<div class="stepper"><button data-act="${act}" ${data} data-delta="-1" aria-label="Kurangi">${ic('minus')}</button><input type="number" min="1" step="1" inputmode="numeric" value="${Number(val)}" data-act="${act}-input" ${data} aria-label="Jumlah batch"><button data-act="${act}" ${data} data-delta="1" aria-label="Tambah">${ic('plus')}</button></div>`;

  function render() {
    $('#rail').innerHTML = railView(); $('#bar').innerHTML = barView(); $('#tabs').innerHTML = tabsView(); $('#tabs').hidden = !stepsFor(S.tool);
    document.title = (S.tool === 'home' ? '' : toolName(S.tool) + ' · ') + 'Kalkulator Bahan';
    const app = $('#app');
    if (!S.M && S.tool !== 'settings') { app.innerHTML = loadingView(); return; }
    const views = { home: homeView, settings: settingsView, calc: [0, calcStep1, calcStep2, calcStep3], plan: [0, planStep1, planStep2, planStep3] };
    const v = views[S.tool]; app.innerHTML = (Array.isArray(v) ? v[S.step] : v)();
  }
  function go(tool, step = 1) {
    if (tool !== 'settings') S.prevTool = tool;
    S.tool = tool; S.step = step; S.diff = null;
    history.replaceState(null, '', '#/' + (tool === 'home' ? '' : tool + (stepsFor(tool) ? '/' + step : '')));
    render(); window.scrollTo(0, 0);
  }

  /* ---------- home / settings ---------- */
  function homeView() {
    const nc = S.calc.items.length, np = (S.L.production || []).filter(x => x.status !== 'BATAL').length;
    return `<section class="hero"><p class="eyebrow">Production planning · ${API.mode === 'live' ? 'data langsung' : 'data demo'}</p>
      <h1>Hitung bahan.<br><em>Jadwalkan Bon</em> tepat waktu.</h1>
      <p class="lead">Dari rencana batch sampai daftar Bon yang harus dibuat, dengan lead time hari kerja, kelipatan kemasan, dan cetak PDF untuk warehouse.</p></section>
    <section class="tools">
      <button class="tool" data-act="open" data-tool="calc"><span class="tn">ALAT A</span><h2>Kalkulator Stok</h2><p>Pilih varian dan batch, lihat total pemakaian tiap bahan, lalu cek kecukupan stok.</p><span class="meta">${nc ? 'Tersimpan · ' + nc + ' baris' : 'Mulai kalkulasi'}</span>${ic('arrow', 26)}</button>
      <button class="tool" data-act="open" data-tool="plan"><span class="tn">ALAT B</span><h2>Penjadwalan Bon</h2><p>Susun rencana 4 minggu, catat snapshot stok, dapatkan rekomendasi Bon per tanggal.</p><span class="meta">${np ? 'Rencana · ' + np + ' baris' : 'Mulai merencanakan'}</span>${ic('arrow', 26)}</button>
    </section>
    <section class="facts" aria-label="Tentang proyek">
      <div class="fact"><span class="eyebrow">01 · Frontend</span><b>Statis, tanpa build</b><p>Vanilla JS, HTML, CSS. Di-host di GitHub Pages, bukan iframe.</p></div>
      <div class="fact"><span class="eyebrow">02 · Backend</span><b>Apps Script + Sheets</b><p>Web App JSON API, Google Sheets sebagai database, akses dengan kunci.</p></div>
      <div class="fact"><span class="eyebrow">03 · Aturan</span><b>Hari kerja & libur</b><p>Bon dihitung mundur dari tanggal kebutuhan, dibulatkan ke kemasan.</p></div>
      <div class="fact"><span class="eyebrow">04 · Output</span><b>PDF siap tanda tangan</b><p>Form warehouse, proyeksi, dan jadwal produksi.</p></div>
    </section>`;
  }
  function settingsView() {
    const live = API.mode === 'live', curUrl = API.getUrl();
    const hol = S.M ? Object.entries(S.M.holidays || {}).sort((a, b) => a[0].localeCompare(b[0])) : [], st = S.M && S.M.settings;
    return head('Pengaturan', 'Sumber data & aturan') + `<div class="grid2"><section class="panel"><header class="ph"><span>Sumber data</span><span class="badge ${API.mode}">${live ? 'LIVE' : 'DEMO'}</span></header><div class="pb">
      <div class="chips"><button class="chip-btn${!live ? ' on' : ''}" data-act="setmode" data-mode="demo">Demo</button><button class="chip-btn${live ? ' on' : ''}" data-act="setmode" data-mode="live">Live</button></div>
      ${live ? `<label class="lbl" for="urlin">URL Web App Apps Script</label><input class="in mono" id="urlin" type="url" autocomplete="off" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(API.isValidUrl(curUrl) ? curUrl : '')}">
        ${API.hasInvalidUrl ? '<p class="warn" style="margin-top:6px">URL di konfigurasi sebelumnya tidak valid. Tempel URL Web App berakhiran <span class="mono">/exec</span>.</p>' : '<p class="hint">Salin URL dari Deploy &gt; Web app di Google Apps Script.</p>'}
        <label class="lbl" for="keyin">Kunci akses</label><input class="in" id="keyin" type="password" autocomplete="off" placeholder="${API.hasKey() ? 'Tersimpan di perangkat ini (kosongkan jika tetap)' : 'Tempel kunci dari Apps Script'}">
        <div class="actions"><button class="btn pri" data-act="savekey">Simpan & hubungkan</button></div>`
        : '<p class="hint" style="margin-top:12px">Data demo fiktif, tersimpan di browser ini saja.</p><div class="actions"><button class="btn" data-act="resetdemo">Reset data demo</button></div>'}
    </div></section>
    <section class="panel"><header class="ph"><span>Aturan Bon</span></header><div class="pb">
      ${st ? `<div class="lrow"><span>Lead time Bon</span><b class="num">${Number(st.lead_days)} hari kerja</b></div>
      <div class="lrow"><span>Batas waktu</span><b class="num">${esc(st.jam_batas)}.00 WIB</b></div>
      <div class="lrow"><span>Hari kerja</span><b class="num">Senin–Sabtu</b></div>
      <div class="lrow"><span>Horizon</span><b class="num">${Number(st.horizon_minggu)} minggu</b></div>
      <details><summary>Hari libur (${hol.length})</summary>${hol.map(([d, n]) => `<div class="lrow"><span>${D.long(d)}</span><small>${esc(n)}</small></div>`).join('') || '<p class="hint">Tidak ada hari libur terdaftar.</p>'}</details>
      <details><summary>Versi data</summary><div class="lrow"><span>Master</span><b class="num">${esc(S.M.masterVersion)}</b></div><div class="lrow"><span>Rencana</span><b class="num">${S.L ? S.L.planVersion : 0}</b></div><div class="lrow"><span>Waktu server</span><b class="num">${esc(S.M.serverNow)}</b></div></details>
      <div class="actions"><button class="btn" data-act="reload">Muat ulang data</button></div>`
      : '<p class="hint">Data belum dimuat. Isi URL Web App dan kunci akses lalu klik <b>Simpan &amp; hubungkan</b>, atau kembali ke mode <b>Demo</b>.</p>'}
    </div></section></div>`;
  }

  /* ---------- entry form (dipakai kalkulator & rencana) ---------- */
  function entryForm(ctx) {
    const s = S.sel[ctx], v = s.v ? getV(s.v) : null, q = Number(S.qty[ctx]);
    const opts = S.M.varian.map(x => `<option value="${esc(x.kode)}"${x.kode === s.v ? ' selected' : ''}${x.siap ? '' : ' disabled'}>${esc(x.kode)} · ${esc(x.nama)}${x.siap ? '' : ' (resep belum siap)'}</option>`).join('');
    const chips = (v && v.siap ? v.batches : []).map(b => `<button class="chip-btn${b.id === s.b ? ' on' : ''}" data-act="pickbatch" data-ctx="${ctx}" data-id="${esc(b.id)}" aria-pressed="${b.id === s.b}">${esc(b.id)}</button>`).join('');
    const bad = S.M.varian.filter(x => !x.siap), ok = v && v.siap && s.b && Number.isInteger(q) && q >= 1;
    return `<label class="lbl" for="sel-${ctx}">Varian</label><select class="sel" id="sel-${ctx}" data-sel="${ctx}"><option value="">Pilih varian</option>${opts}</select>
    <span class="lbl">Ukuran batch</span><div class="chips">${chips || '<small>Pilih varian dahulu.</small>'}</div>
    <label class="lbl" for="qty-${ctx}">Jumlah batch</label><div class="stepper"><button data-act="fq" data-ctx="${ctx}" data-delta="-1" aria-label="Kurangi">${ic('minus')}</button><input id="qty-${ctx}" data-qty="${ctx}" type="number" min="1" step="1" inputmode="numeric" value="${q || 1}" aria-label="Jumlah batch"><button data-act="fq" data-ctx="${ctx}" data-delta="1" aria-label="Tambah">${ic('plus')}</button></div>
    <button class="btn pri block" data-act="add" data-ctx="${ctx}" id="add-${ctx}"${ok ? '' : ' disabled'}>${ic('plus')}Tambahkan</button>
    ${bad.length ? `<details><summary>Resep belum siap (${bad.length})</summary>${bad.map(x => `<p class="warn">${esc(x.kode)} · ${esc(x.masalah.join(' '))}</p>`).join('')}</details>` : ''}`;
  }
  const refreshAdd = ctx => {
    const b = $('#add-' + ctx); if (!b) return; const s = S.sel[ctx], v = s.v && getV(s.v), q = Number(S.qty[ctx]);
    b.disabled = !(v && v.siap && s.b && Number.isInteger(q) && q >= 1);
  };

  /* ---------- kalkulator ---------- */
  const calcRow = (x, i, edit) => {
    const v = getV(x.kode_varian), b = batchFor(v, x.ukuran_batch), kg = b ? b.kg : 0;
    return `<div class="lrow"><span><b>${esc(v ? v.nama : x.kode_varian)}</b><small>${esc(x.ukuran_batch)} · total <span class="num">${fmt(kg * x.jumlah_batch)} kg</span></small></span>${edit ? `<div class="ctrl">${stepper('calc-qty', `data-i="${i}"`, x.jumlah_batch)}<button class="btn sm" data-act="delcalc" data-i="${i}" aria-label="Hapus">${ic('trash')}</button></div>` : `<b class="num">× ${x.jumlah_batch}</b>`}</div>`;
  };
  function usageFor(items) {
    const res = {};
    items.forEach(x => {
      const v = getV(x.kode_varian), b = batchFor(v, x.ukuran_batch); if (!v || !v.siap || !b) return;
      Object.keys(b.komp).forEach(code => { const m = getMat(code); if (!m) return;
        res[code] = res[code] || { kode: code, nama: m.nama, satuan: m.satuan, kap: m.kap, total: 0 }; res[code].total += b.komp[code] * x.jumlah_batch; });
    });
    return Object.values(res).sort((a, b) => getMat(a.kode).urut - getMat(b.kode).urut);
  }
  function calcStep1() {
    const n = S.calc.items.length;
    return head('Kalkulator Stok · 01 / 03', 'Pilih produksi', 'Tambahkan varian, ukuran batch, dan jumlahnya. Total bahan dihitung di langkah berikutnya.') +
      `<div class="grid2"><section class="panel"><header class="ph"><span>Tambah produksi</span></header><div class="pb">${entryForm('calc')}</div></section>
      <section class="panel"><header class="ph"><span>Produksi dipilih · ${n}</span>${n ? '<button class="link" data-act="calc-new">Mulai baru</button>' : ''}</header><div class="pb">${S.calc.items.map((x, i) => calcRow(x, i, true)).join('') || '<div class="empty"><b>Belum ada produksi</b>Pilih varian di sebelah kiri untuk mulai.</div>'}</div></section></div>` +
      pager(null, { step: 2, label: 'Lihat pemakaian', dis: !n });
  }
  function origins(code) {
    return S.calc.items.map(x => { const v = getV(x.kode_varian), b = batchFor(v, x.ukuran_batch), q = b && b.komp[code];
      return q == null ? '' : `<div class="lrow"><span>${esc(v.nama)} · ${esc(x.ukuran_batch)} × ${x.jumlah_batch}</span><b class="num">${fmt(q * x.jumlah_batch)} ${esc(getMat(code).satuan)}</b></div>`; }).join('');
  }
  function calcStep2() {
    const used = usageFor(S.calc.items);
    return head('Kalkulator Stok · 02 / 03', 'Pemakaian bahan', 'Total kebutuhan tiap bahan untuk seluruh produksi terpilih.') +
      `<div class="grid2"><section class="panel"><header class="ph"><span>${used.length} bahan</span></header><div class="pb"><ul class="ledger">${used.map(m => `<li><div class="lrow"><span><b>${esc(m.nama)}</b><small class="mono">${esc(m.kode)}</small></span><span class="big">${fmt(m.total)} <small>${esc(m.satuan)}</small></span></div><details><summary>Rincian</summary>${origins(m.kode)}</details></li>`).join('') || '<li class="empty">Tidak ada bahan aktif pada resep ini. Periksa Master_Resep.</li>'}</ul>
      <div class="actions"><button class="btn" data-act="pdf" data-kind="calc-usage">${ic('print')}Cetak PDF</button></div></div></section>
      <section class="panel"><header class="ph"><span>Produksi</span></header><div class="pb">${S.calc.items.map((x, i) => calcRow(x, i, false)).join('')}</div></section></div>` +
      pager({ step: 1, label: 'Ubah produksi' }, { step: 3, label: 'Cek stok akhir' });
  }
  function calcResult(used) {
    return '<ul class="ledger">' + used.map(m => {
      const s = S.calc.stocks[m.kode] || {}, ok = Number.isFinite(s.awal), end = ok ? s.awal + (s.bon || 0) - m.total : null, neg = end != null && end < 0;
      return `<li class="${neg ? 'short' : ''}"><div class="lrow"><span><b>${esc(m.nama)}</b><small class="mono">${esc(m.kode)}</small></span><span class="big">${end == null ? '<small>Belum diisi</small>' : `${fmt(end)} <small>${esc(m.satuan)}</small>`}</span></div>${neg ? `<p class="warn">Kurang ${fmt(-end)} ${esc(m.satuan)}${m.kap ? ' · Bon ' + Math.ceil(-end / m.kap) + ' pcs' : ''}</p>` : ''}</li>`;
    }).join('') + '</ul>';
  }
  function calcStep3() {
    const used = usageFor(S.calc.items), val = (c, f) => raw(S.calc.stocks[c] && S.calc.stocks[c][f]);
    return head('Kalkulator Stok · 03 / 03', 'Stok akhir', 'Isi stok awal dan Bon yang masuk. Sisa stok dihitung otomatis.') +
      `<div class="grid2"><section class="panel"><header class="ph"><span>Input stok</span></header><div class="pb">${used.map(m => `<div class="stockrow"><label><b>${esc(m.nama)}</b><small class="mono">${esc(m.kode)} · pakai ${fmt(m.total)} ${esc(m.satuan)}</small></label><div>
        <input class="in calcstock" data-code="${esc(m.kode)}" inputmode="decimal" placeholder="Stok awal" aria-label="Stok awal ${esc(m.nama)}" value="${val(m.kode, 'awal')}"><div class="hint" id="cr-awal-${esc(m.kode)}"></div>
        <input class="in calcbon" data-code="${esc(m.kode)}" inputmode="decimal" placeholder="Bon masuk" aria-label="Bon masuk ${esc(m.nama)}" value="${val(m.kode, 'bon')}" style="margin-top:6px"><div class="hint" id="cr-bon-${esc(m.kode)}"></div></div></div>`).join('')}</div></section>
      <section class="panel"><header class="ph"><span>Hasil</span></header><div class="pb"><div id="calcresult">${calcResult(used)}</div><div class="actions"><button class="btn pri" data-act="pdf" data-kind="calc-stock">${ic('print')}Cetak PDF</button></div></div></section></div>` +
      pager({ step: 2, label: 'Pemakaian' }, null);
  }

  /* ---------- penjadwalan: langkah 1 ---------- */
  const planChanged = () => {
    const n = a => a.map(x => [x.id, x.tanggal, x.kode_varian, x.ukuran_batch, Number(x.jumlah_batch), x.status || 'RENCANA'].join('|')).sort().join('\n');
    return n(S.draft) !== n(S.L.production);
  };
  const planRow = x => {
    const b = batchFor(getV(x.kode_varian), x.ukuran_batch), st = { RENCANA: 'Rencana', SELESAI: 'Selesai', BATAL: 'Dibatalkan' }[x.status] || x.status, id = `data-id="${esc(x.id)}"`;
    return `<div class="lrow"><span><b>${D.long(x.tanggal)}</b><small>${b ? fmt(b.kg) + ' kg' : esc(x.ukuran_batch)} · ${st}</small></span><div class="ctrl">${stepper('row-qty', id, x.jumlah_batch)}
      <button class="btn sm" data-act="prodstatus" ${id} data-status="${x.status === 'SELESAI' ? 'RENCANA' : 'SELESAI'}">${x.status === 'SELESAI' ? 'Rencana' : 'Selesai'}</button><button class="btn sm" data-act="prodstatus" ${id} data-status="BATAL">Batal</button><button class="btn sm" data-act="delprod" ${id} aria-label="Hapus">${ic('trash')}</button></div></div>`;
  };
  function planStep1() {
    const start = S.calStart, weekStart = D.add(start, S.calWeek * 7), vis = Array.from({ length: 6 }, (_, i) => D.add(weekStart, i));
    const active = S.draft.filter(x => x.status !== 'BATAL'), t = today();
    const tiles = vis.map(d => { const q = active.filter(x => x.tanggal === d).reduce((a, x) => a + Number(x.jumlah_batch || 0), 0), hol = S.M.holidays[d];
      return `<button class="daytab${d === S.activeDate ? ' on' : ''}${d < t ? ' past' : ''}${hol ? ' hol' : ''}" data-act="setday" data-date="${d}" aria-pressed="${d === S.activeDate}" aria-label="${D.long(d)}"><small>${DOW[D.dow(d)]}</small><b>${D.d(d).getDate()}</b><span>${q ? q + ' batch' : hol ? 'Libur' : '—'}</span></button>`; }).join('');
    const upcoming = active.filter(x => x.tanggal >= t).sort((a, b) => a.tanggal.localeCompare(b.tanggal)), past = active.filter(x => x.tanggal < t), cancelled = S.draft.filter(x => x.status === 'BATAL');
    const grouped = {}; upcoming.forEach(x => (grouped[x.kode_varian] = grouped[x.kode_varian] || []).push(x));
    const groups = Object.entries(grouped).map(([c, rows]) => `<section class="vgroup"><header><b>${esc((getV(c) || {}).nama || c)}</b><button class="btn sm" data-act="delvariant" data-code="${esc(c)}">${ic('trash')}Hapus varian</button></header><div>${rows.map(planRow).join('')}</div></section>`).join('');
    return head('Penjadwalan Bon · 01 / 03', 'Rencana produksi', 'Pilih hari, lalu tambahkan batch. Rencana tersimpan otomatis saat lanjut ke langkah Stok.') +
      `<div class="grid2"><section class="panel"><header class="ph"><span>Kalender · ${D.short(start)}</span></header><div class="pb">
        <details><summary>Ubah awal kalender</summary><input class="in" type="date" id="planstart" value="${start}" aria-label="Awal kalender"></details>
        <div class="weektabs" role="group" aria-label="Minggu">${[0, 1, 2, 3].map(i => `<button class="${S.calWeek === i ? 'on' : ''}" data-act="week" data-week="${i}" aria-pressed="${S.calWeek === i}">MGG ${i + 1}<br>${D.short(D.add(start, i * 7))}</button>`).join('')}</div>
        <div class="daytabs" role="group" aria-label="Hari">${tiles}</div>
        <div class="meta-strip"><span>${D.long(S.activeDate)}</span></div>${entryForm('plan')}</div></section>
      <section class="panel"><header class="ph"><span>Produksi · ${upcoming.length}</span><span>Rencana v${S.planVersion}</span></header><div class="pb">
        ${groups || '<div class="empty"><b>Belum ada produksi</b>Pilih varian di kalender untuk mulai.</div>'}
        ${past.length ? `<details style="margin-top:14px"><summary>Rencana lewat (${past.length})</summary>${past.map(planRow).join('')}</details>` : ''}
        ${cancelled.length ? `<details><summary>Dibatalkan (${cancelled.length})</summary>${cancelled.map(planRow).join('')}</details>` : ''}</div></section></div>` +
      pager(null, { step: 2, label: 'Lanjut ke stok' });
  }

  /* ---------- penjadwalan: langkah 2 ---------- */
  function ensureSnapDraft(date) {
    if (S.snapDraftDate === date) return; S.snapDraftDate = date; S.snapDraft = {};
    S.L.snapshots.filter(s => s.tanggal === date).forEach(s => { S.snapDraft[s.kode_bahan] = raw(s.jumlah); });
  }
  const snapRecorded = () => S.L.snapshots.filter(s => s.tanggal === S.snapDate).map(s => s.dicatat_pada).sort().pop() || 'belum disimpan';
  function planStep2() {
    const date = S.snapDate; ensureSnapDraft(date);
    const rows = Object.values(S.M.bahan).sort((a, b) => a.urut - b.urut), saved = [...new Set(S.L.snapshots.map(x => x.tanggal))].sort().reverse(), has = saved.includes(date);
    const diff = S.diff ? (() => { const c = S.diff.filter(x => x.selisih != null), ch = c.filter(x => Math.abs(x.selisih) > 1e-8);
      return `<div class="note"><b>${ch.length ? 'Selisih fisik vs proyeksi' : c.length ? 'Semua bahan cocok dengan proyeksi sebelumnya.' : 'Belum ada snapshot terdahulu untuk dibandingkan.'}</b>${ch.map(x => `<p class="num">${esc(x.kode_bahan)}: ${fmt(x.selisih)}</p>`).join('')}</div>`; })() : '';
    return head('Penjadwalan Bon · 02 / 03', 'Stok fisik', 'Catat posisi stok pada satu tanggal. Proyeksi dan Bon dihitung dari snapshot ini.') +
      `<div class="grid2"><section class="panel"><header class="ph"><span>Snapshot stok</span></header><div class="pb">
        <label class="lbl" for="snapdate">Tanggal snapshot</label><input class="in" type="date" id="snapdate" value="${date}">
        <div class="meta-strip"><span>${D.long(date)}</span><span>${has ? 'dicatat ' + esc(snapRecorded()) : 'belum disimpan'}</span></div>
        <div class="search" style="position:relative"><span style="position:absolute;left:12px;top:14px;color:var(--ink2)">${ic('search')}</span><input class="in" id="stocksearch" type="search" placeholder="Cari nama atau kode bahan" aria-label="Cari bahan" style="padding-left:40px" value="${esc(S.search)}"></div>
        <div id="stocklist" style="margin-top:8px">${rows.map(m => { const cur = S.snapDraft[m.kode] == null ? '' : S.snapDraft[m.kode];
          return `<div class="stockrow"><label for="stock-${esc(m.kode)}"><b>${esc(m.nama)}</b><small class="mono">${esc(m.kode)} · ${esc(m.satuan)}</small></label><div><input class="in stockinput" id="stock-${esc(m.kode)}" data-stock="${esc(m.kode)}" inputmode="decimal" enterkeyhint="next" autocomplete="off" placeholder="0" value="${esc(cur)}"><div class="hint" id="read-${esc(m.kode)}">${cur === '' ? '' : 'Terbaca: ' + esc(cur)}</div><div class="warn" id="warn-${esc(m.kode)}"></div></div></div>`; }).join('')}</div>
        <div class="actions"><button class="btn pri" data-act="savesnap">${ic('check')}Simpan stok</button></div>${diff}</div></section>
      <section class="panel"><header class="ph"><span>Snapshot tersimpan · ${saved.length}</span></header><div class="pb"><div class="chips">${saved.map(d => `<button class="chip-btn${d === date ? ' on' : ''}" data-act="usesnap" data-date="${d}">${D.short(d)}</button>`).join('') || '<small>Belum ada snapshot tersimpan.</small>'}</div></div></section></div>` +
      pager({ step: 1, label: 'Rencana' }, { step: 3, label: 'Lihat jadwal Bon', dis: !has });
  }

  /* ---------- penjadwalan: langkah 3 ---------- */
  function planStep3() {
    const P = S.P;
    if (!P) return loadingView('Memuat proyeksi stok');
    const tx = (P.bonTransactions || []).map(x => { const m = getMat(x.kode_bahan) || {};
      return { id: x.id, kode_bahan: x.kode_bahan, nama: m.nama || x.kode_bahan, satuan: m.satuan || '', jumlah: x.jumlah, pcs: null, tanggal_bon: x.tanggal_bon || x.tanggal_dibuat, tanggal_kebutuhan: x.tanggal_kebutuhan, status: x.status, terlambat: false, alasan: x.catatan || 'Bon berstatus ' + x.status + '.' }; });
    const uniq = {}; P.bonRecommendations.concat(tx).forEach(x => { uniq[x.kode_bahan + '|' + x.tanggal_kebutuhan] = x; });
    const by = {}; Object.values(uniq).forEach(b => (by[b.tanggal_bon] = by[b.tanggal_bon] || []).push(b));
    const groups = Object.keys(by).sort((a, b) => Number(by[b].some(x => x.terlambat)) - Number(by[a].some(x => x.terlambat)) || a.localeCompare(b)).map(date => {
      const list = by[date].sort((a, b) => Number(b.terlambat) - Number(a.terlambat) || a.nama.localeCompare(b.nama)), late = list.some(x => x.terlambat);
      return `<section class="bon${late ? ' late' : ''}"><header><b>Bon · ${D.long(date)}</b><span><span class="tag">Sebelum ${esc(P.settings.jam_batas)}.00</span> ${late ? '<span class="tag">Terlambat</span>' : ''}</span></header>${list.map(b => `<article class="bon-item"><div class="lrow"><span><b>${esc(b.nama)}</b><small class="mono">${esc(b.kode_bahan)} · untuk ${D.long(b.tanggal_kebutuhan)}</small></span><span class="big">${b.pcs != null ? `${b.pcs} pcs<br>` : ''}${fmt(b.jumlah)} <small>${esc(b.satuan)}</small></span></div>
        <div style="margin-top:6px">${b.status === 'DIREKOMENDASIKAN' ? '<span class="tag acc">Rekomendasi</span>' : `<span class="tag mute">${b.status === 'DIBUAT' ? 'Sudah dibuat' : 'Diterima'}</span>`} ${b.terlambat ? '<span class="warn">Perlu Bon darurat hari ini</span>' : ''}</div>
        <details><summary>Rincian</summary><p class="why">${esc(b.alasan)}</p></details>
        <div class="actions" style="margin-top:0">${b.status === 'DIREKOMENDASIKAN' ? `<button class="btn pri sm" data-act="bonmade" data-code="${esc(b.kode_bahan)}" data-need="${b.tanggal_kebutuhan}">Sudah dibuat</button>` : ''}${b.status === 'DIBUAT' ? `<button class="btn sm" data-act="bonreceived" data-code="${esc(b.kode_bahan)}" data-need="${b.tanggal_kebutuhan}">Sudah diterima</button>` : ''}</div></article>`).join('')}</section>`;
    }).join('');
    const recCodes = new Set(P.bonRecommendations.map(x => x.kode_bahan)), endOf = m => m.harian.length ? m.harian[m.harian.length - 1].stok_akhir : null;
    const safe = P.rows.filter(m => { const e = endOf(m); return e != null && e >= 0 && !recCodes.has(m.kode_bahan); });
    const mats = P.rows.map(m => { const e = endOf(m), neg = e != null && e < 0;
      return `<div class="lrow${neg ? ' short' : ''}"><span><b>${esc(m.nama)}</b><small class="mono">${esc(m.kode_bahan)} · snapshot ${m.tanggal_snapshot ? D.short(m.tanggal_snapshot) + ' · ' + fmt(m.stok_snapshot) : 'belum ada'}</small></span><span class="big">${e == null ? '—' : fmt(e)} <small>${esc(m.satuan)}</small>${neg ? '<br><span class="tag bad">Kurang</span>' : ''}</span></div>`; }).join('');
    const daily = P.rows.map(m => `<b>${esc(m.nama)} · ${esc(m.satuan)}</b><div class="daily">${m.harian.map(d => `<div class="${d.stok_akhir != null && d.stok_akhir < 0 ? 'neg' : ''}"><b>${DOW[D.dow(d.tanggal)]} ${D.short(d.tanggal)}</b>Butuh ${fmt(d.kebutuhan)}<br>Sisa ${d.stok_akhir == null ? '—' : fmt(d.stok_akhir)}</div>`).join('')}</div>`).join('');
    const snaps = S.L.snapshots.filter(s => s.tanggal === S.snapDate).map(s => { const r = P.rows.find(x => x.kode_bahan === s.kode_bahan), p = r && r.harian.find(x => x.tanggal === S.snapDate);
      return `<div class="lrow"><span>${esc(r ? r.nama : s.kode_bahan)}</span><b class="num">Fisik ${fmt(s.jumlah)} · Proyeksi ${p && p.stok_akhir != null ? fmt(p.stok_akhir) : '—'}</b></div>`; }).join('');
    const late = P.bonRecommendations.some(x => x.terlambat);
    return head('Penjadwalan Bon · 03 / 03', 'Jadwal Bon', P.bonRecommendations.length ? P.bonRecommendations.length + ' kebutuhan Bon' + (late ? ', ada yang terlambat.' : ', semua masih sempat.') : 'Tidak ada Bon yang perlu dibuat.') +
      `<div class="grid2"><div class="stack"><section class="panel"><header class="ph"><span>Bon yang harus dibuat</span></header><div class="pb">
        <div class="meta-strip"><span>Snapshot ${D.short(S.snapDate)}</span><span>Rencana v${P.production.reduce((n, x) => Math.max(n, x.versi || 0), 0)}</span><span>Master ${esc(P.masterVersion)}</span></div>
        ${groups || '<div class="empty"><b>Semua aman</b>Tidak ada Bon yang perlu dibuat.</div>'}
        <details style="margin-top:14px"><summary>${safe.length} bahan aman</summary>${safe.map(m => `<div class="lrow"><span>${esc(m.nama)}</span><b class="num">${fmt(endOf(m))} ${esc(m.satuan)}</b></div>`).join('') || '<p class="hint">Belum ada bahan dengan stok terproyeksi.</p>'}</details>
        <div class="actions"><button class="btn pri" data-act="pdf" data-kind="plan-bon">${ic('print')}Cetak PDF</button><button class="btn" data-act="refreshproj">Hitung ulang</button></div></div></section></div>
      <div class="stack"><section class="panel"><header class="ph"><span>Stok akhir horizon</span></header><div class="pb">${mats || '<div class="empty">Tidak ada bahan aktif di Master_Bahan.</div>'}
        <details><summary>Rincian proyeksi harian</summary>${daily}<div class="actions"><button class="btn sm" data-act="pdf" data-kind="plan-proj">PDF proyeksi</button><button class="btn sm" data-act="pdf" data-kind="plan-prod">PDF produksi</button></div></details>
        <details><summary>Selisih snapshot</summary>${snaps || '<p class="hint">Belum ada snapshot pada tanggal ini.</p>'}</details></div></section></div></div>
      <div class="pager"><button class="btn" data-act="step" data-step="1">${ic('back')}Ubah planning</button><button class="btn dark" data-act="newperiod">Mulai periode baru</button></div>`;
  }

  /* ---------- data ---------- */
  async function loadAll(force) {
    const seq = ++S.seq;
    if (!S.M) $('#app').innerHTML = loadingView('Memuat data varian');
    try {
      const [m, l] = await Promise.all([API.call(force ? 'refreshMaster' : 'getMaster'), API.call('getLedger')]);
      if (seq !== S.seq) return false;
      S.M = m; S.L = l; S.planVersion = l.planVersion || 0; S.draft = l.production.map(x => ({ ...x }));
      [...l.production].filter(x => x.status !== 'BATAL').sort((a, b) => String(b.diubah_pada || '').localeCompare(String(a.diubah_pada || '')))
        .forEach(x => { if (!S.last[x.kode_varian]) S.last[x.kode_varian] = x.ukuran_batch; });
      S.activeDate = S.activeDate || defaultPlanDate(); S.calStart = S.calStart || D.monday(S.activeDate); S.snapDate = S.snapDate || D.lastThursday(today());
      render(); return true;
    } catch (e) {
      if (seq !== S.seq) return false;
      $('#rail').innerHTML = railView(); $('#bar').innerHTML = barView();
      $('#app').innerHTML = `<div class="note bad"><b>Data gagal dimuat</b><p>${esc(e.message || e)}</p><div class="actions"><button class="btn pri" data-act="reload">Coba lagi</button><button class="btn" data-act="settings">Pengaturan</button>${API.mode === 'live' ? '<button class="btn" data-act="setmode" data-mode="demo">Kembali ke Demo</button>' : ''}</div></div>`;
      return false;
    }
  }
  async function loadProjection() {
    try {
      const start = D.monday(S.activeDate);
      S.P = await API.call('getProjection', start, S.snapDate);
      await API.call('ensureBonRecommendations', S.P.bonRecommendations);
      S.P = await API.call('getProjection', start, S.snapDate);
      render(); return true;
    } catch (e) { toast('Proyeksi gagal dimuat: ' + e.message); return false; }
  }
  async function savePlan() {
    try {
      const r = await API.call('saveProduction', S.draft, S.planVersion); S.planVersion = r.version;
      if (!(await loadAll())) { toast('Rencana tersimpan, tetapi data terbaru gagal dimuat. Muat ulang data.'); return false; }
      toast('Rencana tersimpan · versi ' + S.planVersion); return true;
    } catch (e) { toast('Rencana gagal disimpan: ' + e.message); return false; }
  }
  async function saveSnap() {
    const date = $('#snapdate').value; if (!date) return toast('Pilih tanggal snapshot.');
    $$('.stockinput').forEach(i => { S.snapDraft[i.dataset.stock] = i.value; });
    const items = [];
    for (const [code, value] of Object.entries(S.snapDraft)) {
      const p = parseNum(value);
      if (p && p.ambiguous) return toast('Angka ' + value + ' ambigu. Gunakan koma untuk desimal, contoh 2,835.');
      if (Number.isNaN(p)) return toast('Jumlah stok harus angka nol atau lebih.');
      if (p !== null) items.push({ kode_bahan: code, jumlah: p });
    }
    if (!items.length) return toast('Isi stok fisik minimal satu bahan.');
    try {
      const r = await API.call('saveSnapshot', { tanggal: date, items });
      S.snapDate = date; S.snapDraftDate = '';
      if (!(await loadAll())) return;
      S.diff = r.deltas; render(); toast('Snapshot tersimpan (' + r.saved + ' bahan).');
    } catch (e) { toast('Snapshot gagal disimpan: ' + e.message); }
  }
  function bonAction(code, need, status) {
    const P = S.P, rec = P.bonRecommendations.find(x => x.kode_bahan === code && x.tanggal_kebutuhan === need), tx = (P.bonTransactions || []).find(x => x.kode_bahan === code && x.tanggal_kebutuhan === need);
    const done = async msg => { if (await loadProjection()) toast(msg); }, fail = e => toast('Status Bon gagal diperbarui: ' + e.message);
    if (status === 'DITERIMA' && tx) return API.call('setBonStatus', tx.id, status, 'Diterima Warehouse').then(() => done('Bon ditandai DITERIMA.')).catch(fail);
    if (!rec) return toast('Rekomendasi Bon tidak ditemukan. Hitung ulang.');
    API.call('saveRecommendedBon', { kode_bahan: code, tanggal_bon: rec.tanggal_bon, tanggal_kebutuhan: need, jumlah: rec.jumlah, pcs: rec.pcs, satuan: rec.satuan, catatan: rec.alasan }, status).then(() => done('Status Bon diperbarui: ' + status)).catch(fail);
  }
  async function nav(n) {
    if (S.tool === 'calc') { if (n >= 2 && !S.calc.items.length) return toast('Pilih produksi dahulu.'); return go('calc', n); }
    if (n >= 2) {
      if (!S.draft.some(x => x.status !== 'BATAL')) return toast('Tambahkan minimal satu rencana produksi.');
      if (planChanged() && !(await savePlan())) return;
      if (n === 3) {
        if (!S.L.snapshots.some(x => x.tanggal === S.snapDate)) return toast('Simpan snapshot stok dahulu sebelum menghitung proyeksi.');
        if (!(await loadProjection())) return;
      }
    }
    go('plan', n);
  }

  /* ---------- aksi ---------- */
  function addItem(ctx) {
    const s = S.sel[ctx], qty = Number(S.qty[ctx]), v = getV(s.v);
    if (!v || !v.siap || !s.b || !Number.isInteger(qty) || qty < 1) return toast('Pilih varian, ukuran batch, dan jumlah batch minimal 1.');
    const list = ctx === 'plan' ? S.draft : S.calc.items;
    const match = list.find(x => x.kode_varian === s.v && x.ukuran_batch === s.b && (ctx === 'calc' || (x.tanggal === S.activeDate && x.status !== 'BATAL')));
    const commit = () => { S.last[s.v] = s.b; render(); toast('Produksi ditambahkan.'); };
    if (match) {
      return ask('Produksi sudah ada', 'Varian dan ukuran batch ini sudah dipilih. Ganti jumlahnya atau tambahkan?', [{ label: 'Batal', value: 'no' }, { label: 'Ganti jumlah', value: 'replace' }, { label: 'Tambah jumlah', value: 'inc', cls: 'pri' }])
        .then(c => { if (c === 'replace') match.jumlah_batch = qty; else if (c === 'inc') match.jumlah_batch += qty; else return; S.last[s.v] = s.b; render(); toast('Jumlah diperbarui.'); });
    }
    if (ctx === 'plan') S.draft.push({ id: 'new-' + Date.now() + '-' + Math.random().toString(36).slice(2), tanggal: S.activeDate, kode_varian: s.v, ukuran_batch: s.b, jumlah_batch: qty, status: 'RENCANA' });
    else S.calc.items.push({ kode_varian: s.v, ukuran_batch: s.b, jumlah_batch: qty });
    commit();
  }
  const setQty = (item, n) => { if (item) { item.jumlah_batch = Math.max(1, n); render(); } };
  const resetPeriod = () => { S.P = null; S.snapDraftDate = ''; S.snapDate = D.lastThursday(today()); };

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act, d = b.dataset;
    if (a.endsWith('-input')) return;
    if (a === 'home') go('home');
    else if (a === 'open') go(d.tool, 1);
    else if (a === 'settings') go('settings');
    else if (a === 'step') nav(Number(d.step));
    else if (a === 'reload') { if (await loadAll(true)) toast('Data terbaru dimuat.'); }
    else if (a === 'setmode') { API.setMode(d.mode); S.M = null; S.P = null; S.snapDraftDate = ''; S.activeDate = ''; S.calStart = ''; S.snapDate = ''; if (API.mode === 'live' && (!API.canLive || !API.hasKey())) { go('settings'); toast('Isi URL Web App dan kunci akses lalu klik Simpan & hubungkan.'); } else { render(); if (await loadAll(true)) { go('settings'); toast(API.mode === 'live' ? 'Terhubung ke Apps Script.' : 'Mode demo aktif.'); } } }
    else if (a === 'savekey') { const u = ($('#urlin') ? $('#urlin').value : '').trim(), k = ($('#keyin') ? $('#keyin').value : '').trim(); if (!API.isValidUrl(u)) return toast('Masukkan URL Web App Apps Script yang valid (https://.../exec).'); if (!k && !API.hasKey()) return toast('Tempel kunci akses dahulu.'); API.setUrl(u); if (k) API.setKey(k); S.M = null; $('#app').innerHTML = loadingView('Menghubungkan ke Apps Script'); if (await loadAll(true)) { go('settings'); toast('Terhubung ke Apps Script. Data live dimuat.'); } }
    else if (a === 'resetdemo') { if (await confirmBox('Reset data demo?', 'Rencana, snapshot, dan Bon demo dikembalikan ke contoh awal.', 'Reset')) { API.resetDemo(); S.calc = { items: [], stocks: {} }; S.M = null; S.activeDate = ''; S.calStart = ''; S.snapDate = ''; resetPeriod(); render(); await loadAll(true); go('settings'); toast('Data demo direset.'); } }
    else if (a === 'pickbatch') { S.sel[d.ctx].b = d.id; S.last[S.sel[d.ctx].v] = d.id; render(); }
    else if (a === 'fq') { S.qty[d.ctx] = Math.max(1, (Number(S.qty[d.ctx]) || 1) + Number(d.delta)); const i = $('#qty-' + d.ctx); if (i) i.value = S.qty[d.ctx]; refreshAdd(d.ctx); }
    else if (a === 'add') addItem(d.ctx);
    else if (a === 'row-qty') { const x = S.draft.find(r => r.id === d.id); if (x) setQty(x, Number(x.jumlah_batch) + Number(d.delta)); }
    else if (a === 'calc-qty') { const x = S.calc.items[Number(d.i)]; if (x) setQty(x, Number(x.jumlah_batch) + Number(d.delta)); }
    else if (a === 'delcalc') { const i = Number(d.i), r = S.calc.items.splice(i, 1)[0]; render(); toast('Baris kalkulasi dihapus.', () => { S.calc.items.splice(i, 0, r); render(); }); }
    else if (a === 'calc-new') { S.calc = { items: [], stocks: {} }; S.sel.calc = { v: '', b: '' }; render(); toast('Kalkulator baru siap.'); }
    else if (a === 'week') { S.calWeek = Number(d.week); const mon = D.add(S.calStart, S.calWeek * 7); if (D.monday(S.activeDate) !== mon) S.activeDate = mon; render(); }
    else if (a === 'setday') { S.activeDate = d.date; const idx = Array.from({ length: 28 }, (_, i) => D.add(S.calStart, i)).indexOf(D.monday(d.date)); if (idx >= 0) S.calWeek = Math.floor(idx / 7); render(); }
    else if (a === 'prodstatus') { const x = S.draft.find(r => r.id === d.id); if (x) { x.status = d.status; render(); } }
    else if (a === 'delprod') { const i = S.draft.findIndex(x => x.id === d.id); if (i < 0) return; const r = S.draft.splice(i, 1)[0]; render(); toast('Baris rencana dihapus.', () => { S.draft.splice(i, 0, r); render(); }); }
    else if (a === 'delvariant') {
      const idx = S.draft.map((x, i) => ({ x, i })).filter(({ x }) => x.kode_varian === d.code && x.tanggal >= today() && x.status !== 'BATAL'); if (!idx.length) return;
      const ids = new Set(idx.map(({ x }) => x.id)); S.draft = S.draft.filter(x => !ids.has(x.id)); render();
      toast('Produksi varian dihapus.', () => { idx.forEach(({ x, i }) => S.draft.splice(Math.min(i, S.draft.length), 0, x)); render(); });
    }
    else if (a === 'savesnap') await saveSnap();
    else if (a === 'usesnap') { S.snapDate = d.date; S.snapDraftDate = ''; render(); }
    else if (a === 'refreshproj') await loadProjection();
    else if (a === 'bonmade') bonAction(d.code, d.need, 'DIBUAT');
    else if (a === 'bonreceived') bonAction(d.code, d.need, 'DITERIMA');
    else if (a === 'newperiod') {
      if (S.L.snapshots.length && !(await confirmBox('Periode baru', 'Snapshot lama tetap tersimpan. Lanjut ke periode berikutnya?'))) return;
      S.calStart = D.add(S.calStart, 28); S.activeDate = S.calStart; S.calWeek = 0; resetPeriod(); go('plan', 1);
    }
    else if (a === 'pdf') makePdf(d.kind);
  });
  $('#undoBtn').addEventListener('click', () => { if (undoFn) undoFn(); undoFn = null; $('#toast').hidden = true; });

  document.addEventListener('change', async e => {
    const t = e.target, a = t.dataset.act;
    if (t.dataset.sel) {
      const ctx = t.dataset.sel, v = getV(t.value), s = S.sel[ctx]; s.v = t.value;
      s.b = v && v.siap ? (v.batches.some(b => b.id === S.last[v.kode]) ? S.last[v.kode] : v.batches.length === 1 ? v.batches[0].id : '') : '';
      render();
    } else if (a === 'row-qty-input' || a === 'calc-qty-input') {
      const x = a === 'row-qty-input' ? S.draft.find(r => r.id === t.dataset.id) : S.calc.items[Number(t.dataset.i)], q = Number(t.value);
      if (x && Number.isInteger(q) && q > 0) { x.jumlah_batch = q; render(); } else if (x) t.value = x.jumlah_batch;
    } else if (t.id === 'planstart') {
      if (!t.value) return;
      if (S.L.snapshots.length && !(await confirmBox('Ubah awal kalender?', 'Snapshot yang sudah ada tetap tersimpan. Pilih tanggal snapshot secara terpisah di langkah Stok.'))) { t.value = S.calStart; return; }
      S.calStart = D.monday(t.value); S.activeDate = S.calStart; S.calWeek = 0; resetPeriod(); render();
    } else if (t.id === 'snapdate') { if (!t.value) return; S.snapDate = t.value; S.snapDraftDate = ''; render(); }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.qty) { S.qty[t.dataset.qty] = t.value; refreshAdd(t.dataset.qty); }
    else if (t.id === 'stocksearch') { S.search = t.value.toLowerCase(); $$('#stocklist .stockrow').forEach(r => { r.hidden = !r.textContent.toLowerCase().includes(S.search) && !$('input', r).value.toLowerCase().includes(S.search); }); }
    else if (t.classList.contains('stockinput')) {
      const p = parseNum(t.value), c = CSS.escape(t.dataset.stock), read = $('#read-' + c), warn = $('#warn-' + c); S.snapDraft[t.dataset.stock] = t.value;
      t.setAttribute('aria-invalid', String(Number.isNaN(p) || !!(p && p.ambiguous)));
      if (p && p.ambiguous) { read.textContent = 'Terbaca: ambigu'; warn.textContent = 'Gunakan koma untuk desimal (2,835) atau angka utuh (2835).'; }
      else if (Number.isNaN(p)) { read.textContent = 'Terbaca: tidak valid'; warn.textContent = 'Masukkan angka nol atau lebih.'; }
      else { read.textContent = p === null ? '' : 'Terbaca: ' + fmt(p); warn.textContent = ''; }
    } else if (t.classList.contains('calcstock') || t.classList.contains('calcbon')) {
      const p = parseNum(t.value), f = t.classList.contains('calcstock') ? 'awal' : 'bon', code = t.dataset.code, read = document.getElementById('cr-' + f + '-' + code);
      if ((p && p.ambiguous) || Number.isNaN(p)) { t.setAttribute('aria-invalid', 'true'); read.textContent = p && p.ambiguous ? 'Ambigu · pakai koma untuk desimal' : 'Tidak valid'; return; }
      t.removeAttribute('aria-invalid'); read.textContent = p === null ? '' : 'Terbaca: ' + fmt(p);
      S.calc.stocks[code] = S.calc.stocks[code] || { awal: null, bon: 0 };
      if (f === 'awal') S.calc.stocks[code].awal = p; else S.calc.stocks[code].bon = p == null ? 0 : p;
      $('#calcresult').innerHTML = calcResult(usageFor(S.calc.items));
    }
  });
  document.addEventListener('keydown', e => {
    if (e.target.classList.contains('stockinput') && e.key === 'Enter') {
      e.preventDefault(); const ins = $$('.stockinput').filter(x => !x.closest('.stockrow').hidden), i = ins.indexOf(e.target); if (ins[i + 1]) ins[i + 1].focus();
    }
  });

  /* ---------- PDF ---------- */
  async function savePdf(doc, name) {
    const blob = doc.output('blob');
    try {
      if (navigator.share && navigator.canShare) { const f = new File([blob], name, { type: 'application/pdf' }); if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: name }); return true; } }
      doc.save(name); return true;
    } catch (e) {
      if (e && e.name === 'AbortError') return false;
      const url = URL.createObjectURL(blob), w = window.open(url, '_blank');
      if (!w) throw new Error('Unduhan gagal dan browser memblokir tab PDF. Izinkan pop-up lalu coba lagi.');
      setTimeout(() => URL.revokeObjectURL(url), 60000); return true;
    }
  }
  async function makePdf(kind) {
    try {
      const { doc, name } = KBPDF.build(kind, { mode: S.tool, M: S.M, L: S.L, P: S.P, items: S.calc.items, stocks: S.calc.stocks, usage: usageFor(S.calc.items), getV, batchFor, snapDate: S.snapDate, snapAt: snapRecorded() });
      if (await savePdf(doc, name)) toast('PDF siap dicetak.');
    } catch (e) { toast('PDF gagal dibuat: ' + (e.message || e)); }
  }

  /* ---------- start ---------- */
  render();
  loadAll().then(ok => {
    if (!ok) return;
    const m = location.hash.match(/^#\/(calc|plan|settings)(?:\/(\d))?$/);
    if (m && (m[1] === 'settings' || Number(m[2] || 1) === 1)) go(m[1], 1);
  });
})();
