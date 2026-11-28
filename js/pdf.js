// Pembuat PDF (jsPDF + autoTable). Menerima konteks data dari app.js, tidak menyentuh DOM.
const KBPDF = (() => {
  const INK = [20, 17, 15], MUTE = [96, 90, 80], LINE = [200, 194, 180], BAD = [179, 32, 15], BADBG = [251, 233, 229], ACC = [245, 196, 0], PAPER = [243, 240, 232];
  const company = () => ((window.KB_CONFIG || {}).COMPANY || 'Kalkulator Bahan').toUpperCase();
  const stamp = d => D.long(d.M.serverNow.slice(0, 10)) + ' · ' + d.M.serverNow.slice(11, 16) + ' WIB';

  function open(d, title, ref, summary, land) {
    const J = window.jspdf && window.jspdf.jsPDF;
    if (!J) throw new Error('Pustaka PDF belum termuat. Periksa koneksi lalu coba lagi.');
    const doc = new J({ unit: 'mm', format: 'a4', orientation: land ? 'l' : 'p' }), w = doc.internal.pageSize.getWidth();
    doc.setTextColor(...INK); doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    doc.text(company(), 14, 10); doc.text(ref, w - 14, 10, { align: 'right' });
    doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.text(title, 14, 20);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(stamp(d), w - 14, 20, { align: 'right' });
    doc.setFillColor(...ACC); doc.rect(14, 24, w - 28, 1.6, 'F');
    doc.setFontSize(10); doc.text(summary, 14, 33, { maxWidth: w - 28 });
    doc.setTextColor(...MUTE);
    doc.text(d.mode === 'calc' ? 'Kalkulator mandiri · tanpa snapshot stok'
      : 'Snapshot stok: ' + d.snapDate + ' (' + d.snapAt + ') · Rencana v' + d.L.planVersion + ' · Master v' + d.M.masterVersion, 14, 39, { maxWidth: w - 28 });
    doc.setTextColor(...INK);
    doc.autoTable({ startY: 44, head: [['Dibuat', 'Diperiksa PPIC', 'Diterima warehouse']], body: [['', '', '']], theme: 'grid',
      styles: { font: 'helvetica', fontSize: 9, minCellHeight: 13, lineColor: LINE, lineWidth: .1, textColor: INK },
      headStyles: { fillColor: [255, 255, 255], textColor: INK, fontStyle: 'normal' }, margin: { left: 14, right: 14 } });
    doc._ref = ref;
    return doc;
  }
  const table = (doc, head, body, startY, extra) => doc.autoTable({
    startY: startY || doc.lastAutoTable.finalY + 8, head: [head], body, theme: 'grid',
    styles: { font: 'helvetica', fontSize: 10, cellPadding: 2, lineColor: LINE, lineWidth: .1, textColor: INK },
    headStyles: { fillColor: INK, textColor: PAPER, fontStyle: 'bold' }, margin: { left: 14, right: 14, bottom: 15 }, ...(extra || {})
  });
  const page = (doc, text) => { doc.addPage('a4', 'l'); doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...INK); doc.text(text, 14, 18); };
  const range = P => { const h = P.rows[0] ? P.rows[0].harian : []; return [h.length ? h[0].tanggal : '', h.length ? h[h.length - 1].tanggal : '']; };

  function weeks(doc, rows, first) {
    const dates = rows[0] ? rows[0].harian.map(x => x.tanggal) : [];
    for (let w = 0; w < Math.ceil(dates.length / 7); w++) {
      if (first && !w) { doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text('Proyeksi stok per hari · Minggu 1', 14, doc.lastAutoTable.finalY + 8); }
      else page(doc, 'Proyeksi stok per hari · Minggu ' + (w + 1));
      const part = dates.slice(w * 7, w * 7 + 7);
      table(doc, ['Bahan', 'Satuan', ...part.map(D.short)],
        rows.map(m => [m.nama, m.satuan, ...m.harian.slice(w * 7, w * 7 + 7).map(x => x.stok_akhir == null ? '—' : fmt(x.stok_akhir))]),
        first && !w ? doc.lastAutoTable.finalY + 12 : 24, { styles: { font: 'helvetica', fontSize: 10, cellPadding: 1.5, lineColor: LINE, lineWidth: .1, textColor: INK } });
    }
  }
  const prodRows = (d, a, b) => d.P.production.filter(x => x.tanggal >= a && x.tanggal <= b && x.status !== 'BATAL')
    .map(x => [x.tanggal, x.kode_varian, (d.getV(x.kode_varian) || {}).nama || '', x.ukuran_batch, x.jumlah_batch, x.status]);

  function build(kind, d) {
    let doc, name;
    const ref = p => 'No. ' + p + '-' + Date.now();
    if (kind === 'calc-usage') {
      const use = d.usage, batches = d.items.reduce((a, x) => a + x.jumlah_batch, 0);
      doc = open(d, 'Rincian pemakaian bahan', ref('PB'), use.length + ' jenis bahan · ' + batches + ' batch');
      table(doc, ['No', 'Kode', 'Nama Bahan', 'Pemakaian', 'Satuan'], use.map((m, i) => [i + 1, m.kode, m.nama, fmt(m.total), m.satuan]));
      const rows = [];
      use.forEach(m => d.items.forEach(x => { const b = d.batchFor(d.getV(x.kode_varian), x.ukuran_batch), q = b && b.komp[m.kode];
        if (q != null) rows.push([m.nama, m.kode, d.getV(x.kode_varian).nama, x.ukuran_batch, x.jumlah_batch, fmt(q * x.jumlah_batch) + ' ' + m.satuan]); }));
      page(doc, 'Lampiran · Asal pemakaian');
      table(doc, ['Bahan', 'Kode', 'Varian', 'Ukuran batch', 'Jumlah', 'Pemakaian'], rows, 24);
      name = 'Rincian-Pemakaian.pdf';
    } else if (kind === 'calc-stock') {
      const use = d.usage;
      doc = open(d, 'Stok akhir bahan', ref('SA'), use.length + ' jenis bahan · kalkulator mandiri');
      table(doc, ['No', 'Bahan', 'Pemakaian', 'Stok awal', 'Bon masuk', 'Stok akhir', 'Status'], use.map((m, i) => {
        const s = d.stocks[m.kode] || {}, end = s.awal == null ? null : s.awal + (s.bon || 0) - m.total, neg = end != null && end < 0;
        return [i + 1, m.nama + ' / ' + m.kode, fmt(m.total) + ' ' + m.satuan, s.awal == null ? '—' : fmt(s.awal), fmt(s.bon || 0),
          { content: end == null ? '—' : fmt(end), styles: { fontStyle: 'bold', fillColor: neg ? BADBG : [255, 255, 255], textColor: neg ? BAD : INK } },
          { content: end == null ? 'Belum diisi' : neg ? 'Kurang' : 'Cukup', styles: neg ? { textColor: BAD, fontStyle: 'bold', fillColor: BADBG } : {} }];
      }));
      page(doc, 'Lampiran · Jadwal produksi');
      table(doc, ['Kode', 'Varian', 'Ukuran batch', 'Jumlah batch'], d.items.map(x => [x.kode_varian, (d.getV(x.kode_varian) || {}).nama || '', x.ukuran_batch, x.jumlah_batch]), 24);
      name = 'Stok-Akhir.pdf';
    } else if (kind === 'plan-proj') {
      doc = open(d, 'Proyeksi stok per hari', ref('PS'), d.P.rows.length + ' jenis bahan · horizon ' + d.P.settings.horizon_minggu + ' minggu', true);
      weeks(doc, d.P.rows, true);
      name = 'Proyeksi-Stok.pdf';
    } else if (kind === 'plan-prod') {
      const [a, b] = range(d.P);
      const rows = prodRows(d, a, b);
      doc = open(d, 'Jadwal produksi', ref('JP'), rows.length + ' baris produksi · ' + D.long(a) + ' sampai ' + D.long(b), true);
      table(doc, ['Tanggal', 'Kode', 'Varian', 'Batch', 'Jumlah', 'Status'], rows);
      name = 'Jadwal-Produksi.pdf';
    } else {
      const recs = d.P.bonRecommendations, late = recs.filter(x => x.terlambat).length, jam = d.P.settings.jam_batas;
      doc = open(d, 'Jadwal Bon · Form warehouse', ref('JB'), recs.length + ' kebutuhan Bon · ' + late + ' terlambat · buat sebelum ' + jam + '.00', true);
      let y = doc.lastAutoTable.finalY + 10;
      if (!recs.length) { doc.setFontSize(12); doc.text('Tidak ada rekomendasi Bon saat ini.', 14, y); }
      const by = {}; recs.forEach(x => (by[x.tanggal_bon] = by[x.tanggal_bon] || []).push(x));
      Object.keys(by).sort().forEach(date => {
        const isLate = by[date].some(x => x.terlambat);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...(isLate ? BAD : INK));
        doc.text('Tanggal Bon · ' + D.long(date) + ' · Sebelum ' + jam + '.00' + (isLate ? ' · Terlambat, Bon darurat hari ini' : ''), 14, y);
        table(doc, ['No', 'Kode', 'Nama Bahan', 'Jumlah', 'Untuk tanggal', 'Alasan', 'Centang', 'Catatan'],
          by[date].map((x, i) => [i + 1, x.kode_bahan, x.nama, (x.pcs == null ? '' : x.pcs + ' pcs / ') + fmt(x.jumlah) + ' ' + x.satuan, x.tanggal_kebutuhan, String(x.alasan || '').slice(0, 100), '[ ]', '']), y + 4);
        y = doc.lastAutoTable.finalY + 9; doc.setTextColor(...INK);
      });
      doc.addPage('a4', 'l'); weeks(doc, d.P.rows, false);
      const [a, b] = range(d.P);
      page(doc, 'Lampiran · Jadwal produksi');
      table(doc, ['Tanggal', 'Kode', 'Nama Varian', 'Ukuran batch', 'Jumlah batch', 'Status'], prodRows(d, a, b), 24);
      name = 'Jadwal-Bon-' + a + '.pdf';
    }
    const pages = doc.getNumberOfPages(), w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...MUTE);
      doc.text('Ref ' + doc._ref, 14, h - 7); doc.text('Halaman ' + i + ' dari ' + pages, w - 14, h - 7, { align: 'right' });
    }
    return { doc, name };
  }
  return { build };
})();
