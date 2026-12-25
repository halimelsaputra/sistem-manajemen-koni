# AGENTS.md — Panduan AI Coding Agent untuk SI-KONI Aceh

Dokumen ini adalah panduan kerja untuk AI coding agent yang beroperasi di repository **Sistem Informasi Manajemen Keolahragaan KONI Provinsi Aceh (SI-KONI Aceh)**.

Anggap file ini sebagai README untuk agent: baca sebelum mengubah kode, gunakan perintah yang sesuai dengan aplikasi yang dikerjakan, dan pertahankan arsitektur serta aturan bisnis yang sudah berjalan.

> **Aturan utama:** periksa implementasi aktual sebelum membuat asumsi. Jika instruksi ini, README, dan kode berbeda, verifikasi `package.json`, konfigurasi, route, service, repository, serta SQL yang relevan. Jangan melakukan perubahan berisiko hanya berdasarkan dokumentasi yang belum diverifikasi.

---

## 1. Gambaran Proyek

SI-KONI Aceh adalah aplikasi manajemen data terpusat untuk KONI Provinsi Aceh. Sistem mengelola data atlet, prestasi, cabang olahraga, kepengurusan dan dokumen SK, akun admin wilayah, serta dashboard analitik.

Peran utama:
- `superadmin`: mengelola data dan konfigurasi sesuai kewenangan pusat.
- `admin_wilayah`: mengelola atau melihat data dalam cakupan kabupaten/kota yang diberikan kepadanya.

Cakupan wilayah saat ini meliputi 23 kabupaten/kota di Aceh. Selalu ambil identitas dan cakupan wilayah dari sesi yang telah diverifikasi, bukan dari nilai yang dikirim browser.

Fitur domain utama:
- Dashboard statistik, tren medali, peta wilayah, dan informasi masa berlaku SK.
- Data atlet dan foto atlet.
- Cabang olahraga (`cabor`) dan cabang dari setiap cabor.
- Data prestasi dan medali atlet.
- Kepengurusan tingkat provinsi dan kabupaten/kota beserta dokumen SK.
- Manajemen akun Admin Wilayah.

Jangan menambah, menghapus, atau mengubah aturan bisnis domain tanpa memahami alur yang sudah ada.

## 2. Peta Repository

Repository ini adalah **monorepo dengan dua aplikasi Next.js terpisah**. Root repository bukan aplikasi Next.js tunggal.

```text
sistem-manajemen-koni/
├── AGENTS.md                 # Panduan untuk AI coding agent
├── README.md                 # Dokumentasi proyek dan setup
├── docs/security/            # Dokumentasi keamanan
├── backend/                  # Next.js API-only, port 3001
│   ├── app/api/              # REST API route handlers
│   ├── app/db/schema/        # SQL schema untuk referensi/fresh setup
│   ├── app/db/migrations/    # SQL migrations berurutan
│   ├── repositories/         # Akses/query Supabase
│   ├── services/             # Business logic dan validasi
│   ├── lib/                  # Auth, Supabase, Storage, helper
│   ├── middleware.ts         # Proteksi endpoint API
│   └── package.json
└── frontend/                 # Next.js UI, port 3000
    ├── src/app/              # Halaman dan routing App Router
    ├── src/components/       # Komponen dan halaman UI
    ├── src/lib/              # Utilitas/session frontend
    ├── src/middleware.ts     # Proteksi halaman frontend
    ├── next.config.ts        # Rewrite proxy /api/* ke backend
    └── package.json
```

Sebelum mengedit suatu area:
1. Baca `README.md` dan dokumentasi terkait di `docs/security/`.
2. Periksa `package.json` pada aplikasi yang akan diubah.
3. Cari implementasi yang sudah ada sebelum membuat file, helper, endpoint, tabel, atau komponen baru.
4. Periksa apakah ada `AGENTS.md` lain dalam direktori target atau parent directory yang memberi instruksi tambahan.

## 3. Petunjuk Environment Development

### Jalankan aplikasi dari direktori masing-masing

Gunakan dua terminal terpisah ketika frontend dan backend sama-sama diperlukan.

**Terminal backend:**

```bash
cd backend
npm install          # hanya jika dependency belum tersedia atau berubah
npm run dev          # http://localhost:3001
```

**Terminal frontend:**

```bash
cd frontend
npm install          # hanya jika dependency belum tersedia atau berubah
npm run dev          # http://localhost:3000
```

Frontend meneruskan request `/api/*` ke backend melalui rewrite di `frontend/next.config.ts`. Secara lokal, tujuan default backend adalah `http://localhost:3001`; konfigurasi dapat dioverride dengan `BACKEND_URL`.

Aturan development:
- Jalankan perintah npm dari `backend/` atau `frontend/` sesuai target. Jangan mengasumsikan ada script npm di root.
- Saat iterasi interaktif dengan agent, gunakan `npm run dev` agar HMR/hot reload tetap aktif.
- **Jangan menjalankan `npm run build` di dalam sesi interaktif AI Agent.** Build produksi dapat mengganti isi `.next` dan mengganggu HMR atau kondisi development server, termasuk ketika development server sedang berjalan.
- Jangan mengubah isi `.next` secara manual.
- Jika HMR tidak berjalan normal, periksa output terminal, port, dan proses development server terlebih dahulu. Restart server terkait jika diperlukan.
- Jika production build benar-benar diperlukan, lakukan di luar alur pengembangan interaktif agent. Jangan menjalankan build produksi sebagai pengganti pemeriksaan rutin saat mengerjakan fitur.
- Jika ragu ketika HMR bermasalah, periksa atau restart development server yang relevan; jangan mencoba memperbaikinya dengan menjalankan build produksi.

### Script yang tersedia

Periksa `package.json` terbaru sebelum menjalankan perintah. Pada konfigurasi repository saat panduan ini disusun:

| Direktori | Perintah | Fungsi |
|---|---|---|
| `backend/` | `npm run dev` | Backend API, port 3001 |
| `backend/` | `npm run lint` | Pemeriksaan ESLint |
| `backend/` | `npx tsc --noEmit` | Pemeriksaan tipe TypeScript |
| `frontend/` | `npm run dev` | Frontend, port 3000 |
| `frontend/` | `npm run lint` | Pemeriksaan ESLint |
| `frontend/` | `npx tsc --noEmit` | Pemeriksaan tipe TypeScript |
| Keduanya | `npm run build` | Production build; jalankan di luar sesi interaktif AI Agent |

Jangan mengasumsikan script `test` tersedia. Periksa `package.json` dan konfigurasi pengujian sebelum menyarankan atau menjalankannya.

## 4. Dependency dan Lockfile

Jika dependency ditambah, dihapus, atau diperbarui:
1. Pastikan dependency baru benar-benar diperlukan dan belum tersedia.
2. Periksa kompatibilitas dengan versi Next.js, React, TypeScript, dan Node.js yang digunakan aplikasi terkait.
3. Jalankan instalasi dari direktori aplikasi yang tepat.
4. Perbarui lockfile yang sesuai di direktori tersebut.
5. Restart development server jika perubahan dependency memerlukannya.
6. Jelaskan alasan dan dampak perubahan dependency.

Jangan memperbarui semua dependency sekaligus tanpa kebutuhan yang jelas.

## 5. Stack Teknologi

Gunakan konfigurasi aktual dalam `package.json` sebagai sumber versi yang paling mutakhir.

**Backend (`backend/`):**
- Next.js App Router sebagai API-only application.
- TypeScript.
- `@supabase/supabase-js` untuk PostgreSQL dan Supabase Storage.
- Node.js `crypto` untuk password hashing dengan Scrypt.
- Web Crypto API untuk token sesi HMAC-SHA256.

**Frontend (`frontend/`):**
- Next.js App Router dan React.
- TypeScript.
- Tailwind CSS.
- Leaflet/React-Leaflet untuk peta.
- Chart.js/`react-chartjs-2` untuk grafik.
- Lucide React untuk ikon.

Jangan mengganti framework, library inti, atau pendekatan autentikasi tanpa alasan teknis dan persetujuan pengguna.

## 6. Arsitektur Backend dan Alur Request

Pertahankan alur utama berikut:

```text
Browser
  → Frontend Next.js
  → rewrite proxy /api/*
  → Backend middleware (verifikasi sesi)
  → Route Handler
  → Service (business logic)
  → Repository (query Supabase)
  → PostgreSQL / Supabase Storage
  → Response
```

Tanggung jawab setiap layer:

- **Route Handler — `backend/app/api/`:** menangani HTTP request/response, memeriksa autentikasi dan otorisasi endpoint, memvalidasi input pada batas API, lalu memanggil service.
- **Service — `backend/services/`:** menjalankan business logic, validasi aturan domain, dan mengatur alur yang melibatkan beberapa repository.
- **Repository — `backend/repositories/`:** menjadi tempat utama query Supabase dan operasi data.
- **Lib — `backend/lib/`:** menyediakan helper bersama seperti autentikasi, Supabase client, Storage, pagination, delete guard, dan error handling.
- **Frontend — `frontend/`:** menampilkan UI dan berkomunikasi dengan backend melalui `/api/*`.

Jangan menaruh query Supabase langsung di komponen UI. Jangan memindahkan business logic kompleks ke route handler jika pola service/repository sudah sesuai. Jangan membuat jalur akses database langsung dari browser untuk melewati otorisasi backend.

Jika API berubah, telusuri seluruh pemanggil endpoint di frontend dan pertahankan kompatibilitas kontraknya.

## 7. Konvensi Coding

- Utamakan TypeScript (`.ts`/`.tsx`) untuk kode baru.
- Hindari `any`; gunakan tipe yang eksplisit atau `unknown` dengan narrowing jika sesuai.
- Ikuti pola penamaan dan struktur folder yang sudah ada.
- Gunakan komponen dan helper yang telah tersedia sebelum membuat duplikat.
- Letakkan style khusus komponen berdekatan dengan komponen tersebut jika proyek memang menggunakan file style terpisah; untuk styling Tailwind, ikuti pola utility class yang sudah ada.
- Pisahkan UI, business logic, dan akses data.
- Buat perubahan sekecil mungkin sesuai ruang lingkup tugas.
- Jangan melakukan refactor besar saat permintaan hanya menyentuh satu fitur kecil.
- Tangani loading, error, empty state, dan keberhasilan operasi di UI.
- Jangan menambahkan dependency atau abstraksi baru hanya untuk menghindari sedikit kode berulang.

Konvensi nama yang digunakan:

| Elemen | Konvensi | Contoh |
|---|---|---|
| Tabel/kolom database | `snake_case` | `kepengurusan_kabupaten` |
| API endpoint | `kebab-case` | `/api/kepengurusan-kabupaten` |
| File TypeScript | `kebab-case` | `cabang-cabor.repository.ts` |
| Komponen React | `PascalCase` | `DashboardStatCard` |
| Variabel/fungsi | `camelCase` | `showAtletModal` |
| CSS | Tailwind utility | `rounded-xl` |

Untuk komponen peta Leaflet, periksa pola dynamic import/non-SSR yang sudah diterapkan. Leaflet memerlukan objek browser dan tidak boleh dipaksa berjalan pada render server tanpa penanganan yang sesuai.

## 8. Autentikasi dan Otorisasi — Jangan Mengubah Tanpa Analisis

**Aplikasi saat ini memakai custom authentication, bukan Supabase Auth.** Jangan mengganti atau memigrasikan mekanisme ini ke Supabase Auth kecuali pengguna secara eksplisit meminta perubahan arsitektur autentikasi.

Implementasi yang didokumentasikan:
- Login dilakukan melalui `POST /api/auth/login` dengan username dan password.
- Kredensial Super Admin berasal dari environment backend.
- Akun Admin Wilayah berada di tabel `admin_users`.
- Password Admin Wilayah diverifikasi menggunakan Scrypt.
- Token sesi ditandatangani dengan HMAC-SHA256.
- Token disimpan dalam cookie `auth_token` dengan pengaturan keamanan sesuai implementasi.
- Payload sesi memuat identitas pengguna, role, region, dan waktu kedaluwarsa.
- Backend middleware memeriksa sesi untuk endpoint API; otorisasi peran juga harus diperiksa pada route/service yang relevan.

File yang perlu diperiksa ketika mengubah auth:
- `backend/lib/auth.ts`
- `backend/lib/password.ts`
- `backend/middleware.ts`
- `frontend/src/lib/session.ts`
- `frontend/src/middleware.ts`
- Route di `backend/app/api/auth/`

Aturan:
- Jangan mengubah nama cookie, format token, payload, masa berlaku, atau signature tanpa menelusuri semua pemakainya di frontend dan backend.
- `AUTH_SECRET` frontend dan backend harus sama karena digunakan untuk verifikasi token sesi.
- Jangan mengimpor helper yang menggunakan Node.js `crypto` ke kode Edge Runtime.
- Otorisasi harus berlaku di backend. Menyembunyikan menu atau tombol di frontend bukan pengamanan endpoint.
- `superadmin` dan `admin_wilayah` harus tetap dibedakan berdasarkan kewenangannya.
- Pastikan setiap endpoint baru memeriksa sesi dan role yang sesuai.

**Catatan keamanan yang harus diperhatikan:** kode `backend/lib/auth.ts` pada repository yang diperiksa memiliki nilai fallback untuk `AUTH_SECRET` apabila environment variable tidak tersedia. Jangan mengandalkan nilai fallback tersebut untuk deployment. Jangan menambah fallback secret baru. Jika tugas menyentuh autentikasi atau konfigurasi secret, usulkan penanganan fail-closed ketika `AUTH_SECRET` tidak tersedia dan jelaskan dampak kompatibilitas sebelum mengubah perilaku yang sudah berjalan.

## 9. Supabase, Database, dan Pengelolaan Secret

### Akses database

- Backend menggunakan Supabase client untuk mengakses PostgreSQL dan Storage.
- `SUPABASE_SECRET_KEY` adalah secret berhak akses tinggi dan hanya boleh berada di backend.
- Frontend tidak boleh mengakses database secara langsung untuk melewati backend dan otorisasi aplikasi.
- Karena backend memakai key dengan hak istimewa tinggi/service role, jangan menganggap RLS tabel sebagai satu-satunya pengaman row-level aplikasi. Pemeriksaan sesi, role, dan region wajib diterapkan pada backend.
- Kebijakan RLS Storage tetap harus diperiksa terpisah dari otorisasi route dan query database.

### Environment variables

Nama variable yang didokumentasikan:

**Backend (`backend/.env`):**
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY`
- `AUTH_SECRET`
- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`

**Frontend (`frontend/.env`):**
- `AUTH_SECRET`
- `BACKEND_URL`

Aturan secret:
- Gunakan `.env.example` untuk mengetahui nama variable yang dibutuhkan.
- Jangan membaca atau menampilkan nilai secret kecuali benar-benar diperlukan untuk diagnosis; jangan pernah memasukkannya ke jawaban, log, screenshot, source code, atau commit.
- Jangan mengekspos `SUPABASE_SECRET_KEY`, `ADMIN_PASSWORD`, atau credential server lainnya ke browser.
- Jangan menamai secret sebagai `NEXT_PUBLIC_*`.
- Jangan menyalin file `.env` ke lokasi lain atau mengubah isinya tanpa instruksi.
- Jangan mengubah nama environment variable tanpa memperbarui semua pemakai dan dokumentasinya.

### Database schema dan migration

- Entitas/tabel inti yang disebut dokumentasi meliputi `cabor`, `cabang_cabor`, `atlet`, `prestasi`, `kepengurusan`, `kepengurusan_kabupaten`, dan `admin_users`. Daftar ini bukan inventaris lengkap; verifikasi schema aktual sebelum mengubahnya.
- Periksa schema SQL, migration, dan repository sebelum mengubah struktur atau relasi tabel.
- Migration berada di `backend/app/db/migrations/` dan dikelola secara manual melalui Supabase SQL Editor menurut dokumentasi proyek.
- Buat migration baru dengan nomor urut berikutnya setelah memeriksa file migration terakhir.
- Jangan mengedit migration lama yang sudah pernah diterapkan.
- Jangan menganggap seluruh migration dalam Git sudah atau belum diterapkan di database. Verifikasi kondisi database melalui pengelola yang berwenang.
- Jangan menjalankan SQL langsung ke database produksi, melakukan reset, menghapus tabel/kolom/data, atau menerapkan migration destruktif tanpa persetujuan eksplisit.
- Agent boleh menyiapkan file SQL migration dan langkah verifikasinya.
- Sebelum perubahan schema, jelaskan tabel/kolom/constraint yang berubah, dampak terhadap data lama, dependensi foreign key/trigger, dan cara rollback atau pemulihan yang masuk akal.
- Pertahankan primary key, foreign key, unique constraint, index, trigger, dan aturan `ON DELETE` yang sudah ada kecuali perubahan memang diperlukan dan disetujui.

## 10. Aturan Supabase Storage

Bucket yang didokumentasikan:
- `sk-documents`: dokumen PDF SK kepengurusan.
- `atlet-photos`: foto atlet.

Aturan:
- Pertahankan bucket privat dan kebijakan akses yang berlaku.
- Gunakan backend untuk operasi Storage sesuai pola aplikasi saat ini.
- Untuk file privat, gunakan signed URL melalui backend sesuai mekanisme yang ada.
- Dokumentasi menyebut masa berlaku signed URL 5 menit; periksa implementasi aktual sebelum mengubahnya.
- Validasi tipe, ukuran, dan nama/path file.
- Tangani kegagalan upload, download, signed URL, dan penghapusan.
- Ketika data induk dihapus, periksa file terkait dan relasinya agar tidak meninggalkan file yatim atau menghapus file yang masih dipakai.
- Jangan mengubah bucket menjadi public, menghapus bucket, atau mengubah policy tanpa persetujuan eksplisit.

## 11. Aturan Bisnis yang Tidak Boleh Rusak

### Cakupan Admin Wilayah
- Data atlet untuk `admin_wilayah` harus dibatasi berdasarkan `region` pada sesi yang sudah diverifikasi.
- Data prestasi harus mengikuti wilayah atlet yang terkait.
- Jangan mempercayai region dari query string, body, atau parameter browser sebagai sumber otorisasi.
- Terapkan filter wilayah di backend/repository, bukan hanya pada UI.
- Cabor dapat memiliki aturan akses berbeda; periksa implementasi dan kewenangan yang berlaku sebelum mengubahnya.

### Atlet, NIK, prestasi, dan cabor
- Pertahankan validasi NIK 16 digit dan keunikannya.
- Pertahankan pemeriksaan duplikasi pada application layer dan constraint/index database yang relevan.
- Periksa foreign key/dependensi sebelum menghapus cabor, cabang cabor, atlet, atau data yang direferensikan.
- Jangan mengubah aturan medali, tingkat lomba, atau relasi prestasi tanpa memeriksa schema dan UI terkait.

### Kepengurusan dan SK
- Status kepengurusan `Aktif`/`Berakhir` dikelola oleh trigger database sesuai implementasi yang berlaku.
- Pembuatan SK baru dapat menyebabkan SK sebelumnya untuk pemprov atau kabupaten yang sama menjadi `Berakhir`.
- Jangan menduplikasi logika trigger di frontend.
- Periksa trigger dan migration sebelum mengubah alur kepengurusan.
- Jaga kompatibilitas data kepengurusan lama dan struktur terbaru; jangan mengasumsikan seluruh record memiliki bentuk yang sama.

### Penghapusan permanen
- Sistem menggunakan konfirmasi dua tahap untuk penghapusan permanen.
- Backend menghitung ulang frasa konfirmasi berdasarkan data aktual dari database.
- Jangan mempercayai frasa yang hanya dibentuk atau diverifikasi di frontend.
- Pertahankan penggunaan `backend/lib/delete-guard.ts` jika masih menjadi bagian dari alur tersebut.
- Jangan menghilangkan pemeriksaan dependensi atau konfirmasi demi menyederhanakan UI.

### Dashboard
- Statistik, tren medali, peta, dan EWS merupakan data turunan dari data utama.
- Periksa `dashboard.repository.ts` dan `dashboard.service.ts` sebelum mengubah penghitungan.
- Jangan menghidupkan kembali atau menghapus materialized view hanya berdasarkan nama file; telusuri apakah masih digunakan.

## 12. Kontrak API

Endpoint mengikuti pola response yang sudah digunakan aplikasi:

```json
// Sukses
{ "status": "success", "message": "...", "data": {} }

// Validasi gagal
{ "status": "fail", "message": "..." }

// Kesalahan server
{ "status": "error", "message": "..." }
```

Aturan:
- Gunakan status HTTP yang sesuai, seperti 400, 401, 403, 404, dan 500.
- Jangan mengirim stack trace, secret, query internal, atau detail sensitif ke browser.
- Pertahankan format response agar tidak merusak pemanggil frontend.
- Sebelum mengubah endpoint, telusuri seluruh pemanggil dan tipe response terkait.

Pagination:
- Endpoint daftar dapat mendukung `page` dan `pageSize`.
- Dokumentasi menyebut mode kompatibilitas: tanpa parameter pagination, endpoint tertentu mengembalikan daftar langsung; dengan parameter, response berisi `items` dan `pagination`.
- Periksa implementasi endpoint sebelum mengubah perilaku pagination karena beberapa dropdown atau pemanggil lama mungkin mengandalkan mode tanpa pagination.

## 13. Frontend dan UI/UX

- Pertahankan design system, komponen, navigasi, dan pola interaksi yang sudah ada.
- Gunakan komponen reusable yang tersedia sebelum membuat komponen baru.
- Jangan melakukan redesign menyeluruh jika tugas hanya meminta perubahan terbatas.
- Pertahankan responsivitas desktop dan mobile.
- Sediakan loading, error, empty, dan success state sesuai konteks.
- Validasi input sebelum mengirim request, tetapi tetap lakukan validasi otoritatif di backend.
- Sesuaikan menu/tombol dengan role untuk pengalaman pengguna, tanpa menggantikan pemeriksaan otorisasi backend.
- Ketika mengubah komponen halaman besar, telusuri section dan state yang bergantung padanya agar tidak menimbulkan regresi.

## 14. Instruksi Testing dan Validasi

Jalankan pemeriksaan sesuai aplikasi dan area yang diubah. Jangan mengklaim test berhasil jika tidak benar-benar dijalankan.

**Jika backend berubah, dari `backend/`:**

```bash
npx tsc --noEmit
npm run lint
```

Periksa juga:
- autentikasi dan otorisasi endpoint;
- filter region untuk Admin Wilayah;
- validasi input dan duplikasi;
- response HTTP dan format API;
- pagination dan delete guard jika terkait;
- query serta relasi database yang terdampak.

**Jika frontend berubah, dari `frontend/`:**

```bash
npx tsc --noEmit
npm run lint
```

Periksa juga:
- komunikasi API melalui rewrite proxy;
- loading/error/empty/success state;
- tampilan desktop dan mobile;
- perilaku komponen untuk kedua role;
- peta, grafik, dan interaksi yang terdampak.

**Jika database atau Storage berubah:**
- tinjau SQL secara statis terlebih dahulu;
- periksa foreign key, unique index, trigger, policy, dan relasi file;
- siapkan langkah verifikasi setelah migration dijalankan oleh pengelola;
- jangan mengaku sudah menguji Supabase produksi bila belum diizinkan dan belum benar-benar diuji.

Jika suatu pemeriksaan tidak bisa dijalankan, laporkan perintah yang dicoba dan alasan kegagalannya. Jika tidak ada test runner yang dikonfigurasi, jangan mengarang perintah test.

## 15. Git, Pull Request, dan Perlindungan Perubahan Pengguna

Sebelum mulai mengubah kode:
- Periksa `git status` dan perubahan lokal yang belum di-commit.
- Jangan menimpa, menghapus, atau mereset perubahan pengguna.
- Jangan melakukan `git reset --hard`, force push, rebase destruktif, atau penghapusan branch tanpa instruksi eksplisit.

Setelah perubahan:
- Tinjau diff untuk memastikan hanya file relevan yang berubah.
- Jangan melakukan commit, push, merge, atau deploy tanpa instruksi pengguna.
- Jangan memasukkan `.env`, credential, dump database, atau data pribadi ke repository.
- Jika menyiapkan Pull Request, gunakan judul yang menyebut area/fitur yang diubah dan ringkasan yang spesifik.
- Deskripsi Pull Request harus menjelaskan alasan perubahan, file/area terdampak, test yang dijalankan, perubahan database atau environment (jika ada), serta risiko atau langkah manual yang masih diperlukan.
- Jangan melakukan commit, push, merge, atau deploy tanpa instruksi pengguna.

## 16. Deployment

Dokumentasi proyek menunjukkan frontend dan backend dideploy sebagai dua project Vercel dari repository yang sama:
- Frontend: Root Directory `frontend`.
- Backend: Root Directory `backend`.

Jangan mengubah Root Directory, environment variables, domain, rewrite, atau pengaturan deployment tanpa instruksi eksplisit. Sebelum perubahan deployment, identifikasi aplikasi terdampak, variabel yang dibutuhkan, kontrak frontend-backend, serta langkah pemulihan jika deployment gagal.

## 17. Alur Kerja untuk Setiap Tugas

Gunakan alur berikut secara proporsional:

1. **Analisis:** pahami kebutuhan, periksa status Git, baca file terkait, dan telusuri alur dari UI → API → service → repository → database bila relevan.
2. **Rencana:** untuk perubahan menengah/besar, sebutkan pendekatan, file terdampak, dampak API/database/role, serta validasi yang akan dilakukan. Untuk perubahan kecil, jangan membuat rencana berlebihan.
3. **Implementasi:** ikuti arsitektur yang ada, ubah hanya bagian yang diperlukan, dan pertahankan kompatibilitas fitur lain.
4. **Validasi:** jalankan typecheck, lint, dan pemeriksaan fungsional yang relevan.
5. **Laporan:** rangkum file yang diubah, perilaku yang berubah, test yang benar-benar dijalankan, hasilnya, serta langkah manual yang masih diperlukan.

Jika menemukan masalah di luar ruang lingkup tugas—terutama masalah keamanan atau integritas data—laporkan dengan jelas. Jangan melakukan perubahan besar tambahan tanpa persetujuan.

## 18. Larangan Penting

Agent tidak boleh:
- mengganti custom authentication dengan Supabase Auth tanpa persetujuan;
- mengekspos `SUPABASE_SECRET_KEY`, `AUTH_SECRET`, password, atau secret lainnya;
- mengakses database langsung dari browser untuk melewati backend;
- mempercayai role/region dari browser tanpa verifikasi sesi;
- mengubah data produksi atau menjalankan migration destruktif tanpa persetujuan;
- mengedit migration lama yang sudah diterapkan;
- mengubah bucket privat menjadi publik tanpa persetujuan;
- menghapus delete guard, validasi duplikasi, atau pemeriksaan dependensi;
- mengubah trigger atau kontrak API tanpa menelusuri dampaknya;
- menggabungkan frontend dan backend tanpa persetujuan;
- menjalankan production build bersamaan dengan development server aplikasi yang sama;
- menimpa perubahan lokal atau melakukan operasi Git destruktif;
- mengklaim pekerjaan atau pengujian berhasil tanpa verifikasi.

---

## Prinsip Akhir

**Pahami sebelum mengubah. Jaga keamanan sebelum kemudahan. Pertahankan data dan kompatibilitas. Uji sebelum menyatakan selesai.**

Target setiap perubahan adalah menjaga SI-KONI Aceh tetap aman, stabil, konsisten, dan mudah dikembangkan tanpa merusak fitur maupun data yang sudah ada.
