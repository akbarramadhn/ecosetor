# EcoSetor Backend

Backend API untuk aplikasi **EcoSetor – Sistem Manajemen dan Bank Sampah Desa**, yang dikembangkan oleh Kelompok 5.

Backend ini berfungsi sebagai penghubung antara frontend EcoSetor dengan database PostgreSQL. Backend dibangun menggunakan Node.js dan Express.js, dengan Neon PostgreSQL sebagai layanan database cloud.

## 1. Teknologi yang Digunakan

- Node.js
- Express.js
- PostgreSQL
- Neon PostgreSQL
- JWT (JSON Web Token)
- Bcrypt untuk hashing password

## 2. Struktur Backend

```text
backend/
├── src/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   └── app.js
├── uploads/
├── package.json
├── package-lock.json
├── server.js
├── .gitignore
└── README.md
```

Keterangan:

- `config/`: konfigurasi koneksi database.
- `controllers/`: mengatur proses dan logika setiap API.
- `middleware/`: autentikasi dan pembatasan hak akses.
- `models/`: pengelolaan query dan interaksi dengan database.
- `routes/`: daftar endpoint API.
- `uploads/`: penyimpanan file yang diunggah melalui backend.
- `server.js`: menjalankan server backend.

## 3. Persyaratan Sistem

Sebelum menjalankan backend, pastikan perangkat sudah memiliki:

- Node.js
- npm
- Git
- Akses internet
- Akses koneksi ke database Neon yang diberikan oleh pengelola backend.

## 4. Cara Mendapatkan dan Menjalankan Backend

### A. Clone Repository

Clone repository backend EcoSetor dari GitHub:

```bash
git clone <URL_REPOSITORY>
```

Masuk ke folder backend:

```bash
cd <NAMA_REPOSITORY>/backend
```

Sesuaikan lokasi folder dengan struktur repository.

### B. Install Dependencies

Jalankan perintah:

```bash
npm install
```

Tunggu sampai seluruh dependencies berhasil diinstal.

### C. Konfigurasi Environment

Buat file `.env` di dalam folder backend, sejajar dengan `package.json` dan `server.js`.

Gunakan format berikut:

```env
PORT=3000
DB_DRIVER=neon
DATABASE_URL=ISI_CONNECTION_STRING_NEON
JWT_SECRET=ISI_JWT_SECRET
```

Keterangan:

| Variabel | Fungsi |
|---|---|
| `PORT` | Port untuk menjalankan server backend. |
| `DB_DRIVER` | Menentukan driver database yang digunakan. |
| `DATABASE_URL` | Connection string database Neon PostgreSQL. |
| `JWT_SECRET` | Secret key untuk autentikasi JWT. |

**Penting:**

- File `.env` tidak disertakan dalam repository GitHub.
- Connection string Neon diberikan secara privat oleh pengelola backend.
- JWT Secret juga diberikan secara privat jika diperlukan untuk menjalankan backend dan memverifikasi token yang sama.
- Jangan membagikan kredensial database melalui repository publik.

### D. Menjalankan Backend

Untuk menjalankan backend dalam mode pengembangan:

```bash
npm run dev
```

Jika menggunakan script production:

```bash
npm start
```

Pastikan script tersebut tersedia pada `package.json`.

Backend berjalan pada:

```text
http://localhost:3000
```

## 5. Database

EcoSetor menggunakan **Neon PostgreSQL** sebagai database cloud.

Database dikelola oleh pengembang backend dan digunakan bersama selama proses integrasi frontend dan backend.

Frontend tidak mengakses database Neon secara langsung. Seluruh komunikasi dengan database dilakukan melalui API backend.

### Ketentuan penggunaan database

1. Gunakan koneksi database yang diberikan oleh pengelola backend.
2. Jangan membuat database baru tanpa koordinasi.
3. Jangan mengubah struktur tabel, relasi, atau tipe data tanpa persetujuan pengelola backend.
4. Jangan menjalankan script reset database atau menghapus data tanpa koordinasi.
5. Gunakan data pengujian selama proses integrasi.
6. Semua perubahan data melalui backend akan tersimpan pada database Neon yang sama.

## 6. Autentikasi dan Hak Akses

Backend menggunakan JWT (JSON Web Token) untuk mengamankan endpoint yang membutuhkan autentikasi.

Pembagian role pengguna pada EcoSetor:

- `nasabah`
- `pengurus`
- `admin_pusat`

Setiap role memiliki hak akses yang berbeda sesuai dengan middleware pada masing-masing route.

Frontend perlu menyimpan dan mengirimkan token sesuai mekanisme autentikasi yang digunakan aplikasi.

## 7. Rencana Pengembangan Selanjutnya

Tahapan pekerjaan setelah backend dan frontend digabungkan:

1. Integrasi seluruh halaman frontend dengan API backend.
2. Pengujian login dan autentikasi berdasarkan role.
3. Pengujian seluruh fitur nasabah, pengurus, dan admin pusat.
4. Pengujian transaksi, saldo, voucher, pencairan, dan tarik tunai.
5. Perbaikan bug yang ditemukan selama integrasi.
6. Finalisasi pengujian backend dan frontend.
7. Deployment backend ke Render dan frontend ke layanan hosting.
8. Pengujian aplikasi setelah deployment.
9. Melanjutkan integrasi WhatsApp untuk aktivasi akun nasabah.

---

**EcoSetor – Kelompok 5**

Backend API untuk Sistem Manajemen dan Bank Sampah Desa.
