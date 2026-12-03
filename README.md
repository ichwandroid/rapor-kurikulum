# Sistem Rapor Kurikulum Merdeka (BYO-Firebase)

Aplikasi web manajemen **Rapor Kurikulum Merdeka** untuk jenjang Sekolah Dasar (Fase A, B, dan C) berbasis **React + TypeScript + Tailwind CSS + Firebase Modular SDK**.

Aplikasi ini menggunakan arsitektur **1 Hosting Pusat + Bring Your Own Firebase (BYO-Firebase)**:
- **1 Sumber Kode & 1 Hosting Pusat:** Memudahkan Anda merilis pembaruan fitur sekaligus untuk seluruh sekolah.
- **Database Milik Masing-Masing Sekolah:** Data siswa, nilai, guru, dan autentikasi disimpan di project Firebase milik tiap sekolah mitra sehingga beban kuota/biaya database ditanggung masing-masing sekolah.
- **Kontrol Lisensi Terpusat:** Super Admin memegang registri lisensi (`schoolTenants`) di database pusat untuk mengaktifkan, menangguhkan, atau mengatur masa berlaku akses tiap sekolah.

---

## Fitur Utama

### 1. Super Admin Pusat
- **Manajemen Sekolah Mitra (`schoolTenants`):** Daftarkan sekolah baru dengan menempelkan potongan `firebaseConfig` (ekstraksi otomatis).
- **Kontrol Lisensi Instan:** Aktifkan/nonaktifkan akses sekolah atau atur tanggal kedaluwarsa (`expiresAt`).
- **Tautan Akses Khusus:** Salin link portal sekolah (`https://domain-anda/?sekolah=kode_sekolah`).
- **Generator `firestore.rules`:** Hasilkan template aturan keamanan Firestore dan daftar *Authorized Domain* siap pakai untuk setiap sekolah mitra.
- **Buka Portal Sekolah:** Masuk langsung ke lingkungan sekolah mitra tertentu untuk pengujian atau pendampingan.

### 2. Administrator Sekolah
- **Data Siswa:** CRUD peserta didik, pencarian & filter kelas, serta modal **Import/Export Excel** lengkap dengan unduhan template resmi dan pratinjau data sebelum disimpan.
- **Kelas & Wali Kelas:** Pengaturan rombongan belajar lintas **Fase A (Kelas I–II), Fase B (Kelas III–IV), dan Fase C (Kelas V–VI)**.
- **Mapping Mata Pelajaran & TP:** Pengaturan 12 mata pelajaran Kurikulum Merdeka (PABP, Pendidikan Pancasila, Bahasa Indonesia, Matematika, IPAS, PJOK, Seni Musik/Rupa/Tari/Teater, Bahasa Inggris, Bahasa Jawa) beserta deskripsi Tujuan Pembelajaran.
- **Guru & Akses Peran:** Kelola data guru dan undangan hak akses (`admin`, `guru_kelas`, `guru_mapel`, `siswa`).
- **Inisialisasi Data Contoh:** Tombol cepat untuk mengisi data contoh lengkap di semua fase saat uji coba.

### 3. Guru Mata Pelajaran
- Form input nilai **Sumatif** dan **SAS** per kelas dan mata pelajaran, dengan kalkulasi nilai akhir dan deskripsi capaian kompetensi otomatis.

### 4. Wali Kelas
- Input **Ekstrakurikuler**, **Kehadiran (Sakit, Izin, Alpha)**, **Catatan Wali Kelas**, dan keputusan kenaikan kelas.
- Rekapitulasi **Leger Kelas** (dapat diunduh ke Excel).

### 5. Siswa / Orang Tua & Cetak Rapor PDF
- Pratinjau dan cetak/simpan **Rapor Hasil Belajar PDF (A4)** mencakup Sampul, Identitas Peserta Didik, Nilai & Capaian Kompetensi, Ekstrakurikuler, Kehadiran, serta kolom tanda tangan Wali Kelas & Kepala Sekolah.

---

## Prasyarat Lokal

- **Node.js** v20+ dan **npm**
- **Firebase CLI** (opsional, untuk `firebase serve` dan `firebase deploy`):
  ```bash
  npm install -g firebase-tools
  ```

---

## Menjalankan di Komputer Lokal

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Jalankan mode pengembangan (Vite Dev Server di port `3000`):**
   ```bash
   npm run dev
   ```
   Akses melalui browser di `http://localhost:3000`.

3. **Cek tipe TypeScript:**
   ```bash
   npm run lint
   ```

4. **Build produksi (output ke folder `dist/`):**
   ```bash
   npm run build
   ```

---

## Menggunakan `firebase serve` & `firebase deploy`

Konfigurasi hosting dan aturan Firestore sudah disiapkan pada `firebase.json` dan `.firebaserc`:

1. Login ke Firebase CLI:
   ```bash
   firebase login
   ```

2. Build aplikasi lalu jalankan pratinjau lokal via Firebase Hosting:
   ```bash
   npm run build && firebase serve --only hosting
   ```

3. Deploy aplikasi web ke Firebase Hosting:
   ```bash
   npm run build && firebase deploy --only hosting
   ```

4. *(Opsional)* Deploy aturan Firestore pusat setelah meninjau dan memverifikasi isi `firestore.rules`:
   ```bash
   firebase deploy --only firestore:rules
   ```

> **Catatan Autentikasi Google di Lokal / Domain Baru:**
> Pastikan `localhost` dan domain hosting Anda (misalnya `*.web.app` atau domain kustom) telah ditambahkan ke **Firebase Console → Authentication → Settings → Authorized domains** pada project pusat maupun project Firebase sekolah mitra.

---

## Alur Menambahkan Sekolah Mitra (BYO-Firebase)

1. **Sekolah membuat project Firebase sendiri** (paket Spark gratis), mengaktifkan **Cloud Firestore** serta **Authentication** (Google &/atau Email/Password), lalu mengirimkan `firebaseConfig` dan email admin utamanya.
2. **Super Admin mendaftarkan sekolah** di halaman **Super Admin Pusat → Daftarkan Sekolah Baru** dengan kode sekolah unik (misalnya `sdn01_malang`), masa berlaku lisensi, dan `firebaseConfig` sekolah.
3. **Sekolah memasang keamanan & domain:** Melalui tombol **Rules** pada baris sekolah, unduh/salin `firestore.rules` untuk dipublikasikan di Firestore sekolah dan tambahkan domain hosting pusat ke *Authorized domains* sekolah.
4. **Sekolah mulai mengakses aplikasi:** Kirimkan tautan `https://domain-anda/?sekolah=kode_sekolah` (atau pilih sekolah dari tombol **Pilih Sekolah** di halaman login).

> **Penting:** Sebelum menyebarkan aplikasi secara luas, selalu tinjau kembali `firestore.rules` pusat dan template `firestore.rules` sekolah mitra agar sesuai dengan kebijakan keamanan yang Anda butuhkan.

---

## Struktur Direktori Utama

```text
├── firebase.json                 # Konfigurasi Firebase Hosting (dist/) & Firestore rules
├── .firebaserc                   # Target project Firebase pusat
├── firebase-applet-config.json   # Konfigurasi koneksi Firebase pusat
├── firebase-blueprint.json       # Skema entitas & koleksi Firestore
├── firestore.rules               # Aturan keamanan Firestore pusat
├── index.html                    # Entry HTML & metadata aplikasi
└── src/
    ├── App.tsx                   # Routing peran & workspace utama
    ├── components/
    │   ├── admin/                # Dashboard Super Admin, Lisensi Sekolah & Admin Sekolah
    │   ├── auth/                 # Halaman login multi-peran & pemilih sekolah
    │   ├── homeroom/             # Dashboard Wali Kelas & Leger
    │   ├── layout/               # Sidebar & header aplikasi
    │   ├── report/               # Pratinjau & Cetak Rapor PDF
    │   ├── student/              # Dashboard Siswa / Orang Tua
    │   ├── teacher/              # Dashboard Guru Mata Pelajaran
    │   └── ui/                   # Komponen UI dasar
    ├── context/
    │   ├── AuthContext.tsx       # Manajemen sesi Firebase Auth & role profile
    │   └── TenantContext.tsx     # Validasi lisensi pusat & switching koneksi Firebase sekolah
    ├── lib/
    │   ├── firebase.ts           # Inisialisasi Firebase pusat & switch tenant dinamis
    │   ├── excel.ts              # Import/Export & template Excel
    │   ├── seedData.ts           # Data contoh Fase A, B, dan C
    │   └── utils.ts              # Kalkulasi nilai & deskripsi capaian kompetensi
    ├── services/
    │   ├── raporService.ts       # Operasi Firestore data akademik rapor
    │   └── tenantService.ts      # Operasi registri lisensi & generator rules sekolah
    └── types/
        └── rapor.ts              # Definisi tipe TypeScript
```
