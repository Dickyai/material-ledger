# Kalkulator Bahan — Prep Room

Aplikasi web statis untuk menghitung kebutuhan bahan baku produksi, memproyeksikan kecukupan stok harian, dan menjadwalkan permintaan barang (**Bon**) ke gudang secara otomatis.

> **Mode Demo aktif secara bawaan.** Seluruh varian, resep, stok, dan jadwal yang tampil pada mode demo adalah **data simulasi fiktif** yang berjalan sepenuhnya di browser (`localStorage`), sehingga aman untuk dieksplorasi tanpa memerlukan server atau mengekspos data produksi asli.

---

## Fitur Utama

1. **Kalkulator Harian**
   - Menghitung total kebutuhan tiap bahan baku dari daftar varian, ukuran batch, dan jumlah batch yang dipilih.
   - Membandingkan kebutuhan produksi dengan stok fisik dan Bon masuk untuk mendeteksi kekurangan sebelum produksi berjalan.
   - Mendukung ekspor daftar kebutuhan menjadi dokumen PDF siap cetak/tanda tangan.

2. **Rencana & Jadwal Bon (Horizon 4 Minggu)**
   - **Langkah 1 — Rencana Produksi:** Menyusun jadwal produksi harian pada kalender kerja (Senin–Sabtu) dengan mempertimbangkan hari libur.
   - **Langkah 2 — Snapshot Stok:** Mencatat stok fisik aktual per tanggal snapshot dan menghitung selisih terhadap proyeksi sistem.
   - **Langkah 3 — Proyeksi & Jadwal Bon:** Memproyeksikan saldo stok harian, merekomendasikan pembuatan Bon mundur sesuai *lead time* hari kerja dan batas jam operasional, membulatkan jumlah ke kapasitas kemasan (`pcs`), serta menandai Bon yang terlambat/darurat.
   - Mendukung ekspor PDF untuk **Form Permintaan Warehouse (Bon)**, **Proyeksi Stok**, dan **Jadwal Produksi**.

3. **Mode Demo & Mode Live**
   - **Demo:** Berjalan langsung di browser tanpa backend. Data dapat diubah, disimulasikan, dan di-reset kapan saja melalui menu *Pengaturan*.
   - **Live:** Terhubung ke backend **Google Apps Script Web App** yang menggunakan **Google Sheets** sebagai database dan diamankan dengan kunci akses API.

---

## Arsitektur & Teknologi

- **Frontend:** Vanilla JavaScript (ES6+), HTML5, CSS3 tanpa *build step* atau *framework* eksternal.
- **Konsep Desain:** *Technical Ledger* — antarmuka bergaya buku besar produksi editorial-industri dengan tipografi tabular (`IBM Plex Mono`, `IBM Plex Sans`, `Instrument Serif`) dan tata letak responsif (desktop *rail* + mobile *bottom tabs*).
- **Ekspor PDF:** `jsPDF` dan `jsPDF-AutoTable` untuk menghasilkan formulir siap tanda tangan langsung di sisi klien.
- **Komunikasi Backend (Mode Live):** `fetch` dengan `Content-Type: text/plain` untuk menghindari *CORS preflight* pada Google Apps Script Web App.

---

## Struktur Folder

```text
frontend/
├── index.html          # Kerangka halaman utama & pemuatan font/pustaka
├── .nojekyll            # Menonaktifkan pemrosesan Jekyll di GitHub Pages
├── css/
│   └── style.css       # Gaya antarmuka Technical Ledger & responsivitas
└── js/
    ├── config.js       # Konfigurasi publik (nama perusahaan, API_URL, mode bawaan)
    ├── utils.js        # Utilitas format angka, tanggal, dan helper DOM
    ├── demo.js         # Simulasi backend & data fiktif di browser
    ├── api.js          # Adaptor data (beralih antara mode Demo dan Live)
    ├── pdf.js          # Generator dokumen PDF (kebutuhan, Bon, proyeksi, jadwal)
    └── app.js          # State management, routing tampilan, dan interaksi UI
```

---

## Menjalankan Secara Lokal

Karena seluruh frontend bersifat statis, Anda dapat membukanya langsung menggunakan *static file server* apa saja, misalnya:

```bash
npx serve frontend
```

atau dengan Python:

```bash
python -m http.server 8080 --directory frontend
```

Lalu buka `http://localhost:8080` di browser.

---

## Menghubungkan ke Backend Live (Opsional)

1. Deploy backend Google Apps Script sebagai **Web App** (*Execute as: Me*, *Who has access: Anyone*) dan salin URL yang berakhiran `/exec`.
2. Isi properti `API_URL` pada `js/config.js` dengan URL `/exec` tersebut.
3. Buka aplikasi > **Pengaturan** > pilih **Live** > masukkan kunci akses API yang dibuat dari menu Google Sheets.
