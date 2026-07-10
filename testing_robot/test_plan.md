# Rencana Pengujian (Test Plan) - Sistem Pengaduan Masyarakat

Dokumen ini menjelaskan strategi pengujian otomatis untuk aplikasi Hybrid Pengaduan Masyarakat beserta microservices pendukungnya.

## 1. Tujuan Pengujian
Tujuan dari pengujian otomatis ini adalah:
1. Memastikan seluruh fungsionalitas kritis di backend (registrasi, login, pembuatan pengaduan, balasan admin, dan penghapusan pengaduan) berfungsi dengan benar.
2. Memastikan API Gateway dapat melakukan validasi token JWT dan menyalurkan header identitas pengguna ke service internal secara aman.
3. Mensimulasikan alur pengguna (Hybrid App Client) secara otomatis menggunakan Robot Framework.
4. Menjaga kualitas kode dengan target **Code Coverage minimal 70%** untuk seluruh service backend.

---

## 2. Ruang Lingkup Pengujian (Scope)
Sistem pengujian dibagi menjadi tiga tingkat utama:

### A. Unit Testing (Jest)
Menguji logika internal service secara terisolasi tanpa memerlukan database nyata (MongoDB) atau broker pesan (ActiveMQ).
* **Auth Service**:
  * Pendaftaran User baru (success).
  * Pendaftaran User dengan email duplikat (fail).
  * Login User dengan kredensial valid dan pembuatan JWT token (success).
  * Login User dengan email salah atau password salah (fail).
* **Complaint Service**:
  * Pembuatan pengaduan baru dengan autentikasi lengkap (success).
  * Pembuatan pengaduan tanpa token/user-id (fail).
  * Pembuatan pengaduan dengan data kurang lengkap (fail).
  * Mengambil seluruh daftar pengaduan (success).
  * Admin membalas laporan pengaduan (success).
  * Pengguna non-admin membalas laporan pengaduan (fail).
  * Admin menghapus pengaduan (success).
  * Pengguna non-admin menghapus pengaduan (fail).

### B. Integration Testing (Jest + Supertest)
Menguji alur komunikasi antar service dan pemrosesan middleware di **API Gateway**:
* Memastikan request tanpa header `Authorization` ditolak dengan status `401 Unauthorized`.
* Memastikan request dengan token invalid ditolak dengan status `403 Forbidden`.
* Memastikan token JWT valid didekode oleh API Gateway dan informasi `x-user-id` serta `x-user-role` diteruskan dengan benar ke downstream service.

### C. UI/Client Flow Automation (Robot Framework)
Mensimulasikan flow lengkap dari sisi Hybrid App Client secara otomatis dengan memanggil API Gateway:
1. Registrasi Masyarakat
2. Login Masyarakat (menyimpan token JWT)
3. Membuat Pengaduan Baru (mengirim data lokasi & foto base64)
4. Registrasi Admin
5. Login Admin (menyimpan token admin JWT)
6. Admin Membalas Pengaduan yang baru dibuat
7. Admin Menghapus Pengaduan tersebut

---

## 3. Teknologi & Alat Pengujian
* **Framework Test Unit/Integrasi**: Jest (versi 29) dengan dukungan Native ES Modules (`--experimental-vm-modules`).
* **HTTP Assertion**: Supertest & RequestsLibrary.
* **UI Automation**: Robot Framework dengan `RequestsLibrary` untuk mensimulasikan panggilan API client hybrid.
* **Coverage Reporter**: Jest Coverage (HTML report via Istanbul).
* **Execution Reporter**: `jest-html-reporter` untuk unit & integration test, dan default HTML logger untuk Robot Framework.

---

## 4. Struktur Folder Testing
```text
testing_robot/
├── jest.config.js          # Konfigurasi Jest (rootDir, moduleNameMapper, coverage)
├── package.json            # Script pengujian dan dependensi Node.js
├── test_plan.md            # Dokumen rencana pengujian ini
├── run_tests.ps1           # Script PowerShell utama untuk menjalankan semua pengujian
├── unit/                   # Folder test case Unit Testing
│   ├── auth.test.js
│   └── complaint.test.js
├── integration/            # Folder test case Integration Testing
│   └── flow.test.js
└── ui/                     # Folder test case UI/API Client Automation
    └── admin_flow.robot
```

---

## 5. Cara Menjalankan Pengujian

### A. Menjalankan Unit & Integration Test (Jest)
Masuk ke direktori `testing_robot` dan jalankan:
```bash
npm install
npm run test:html
```
Hasil laporan pengujian akan otomatis dibuat di file:
* **Test Execution Report**: `testing_robot/test-report.html`
* **Code Coverage Report**: `testing_robot/coverage_report/index.html` (Laporannya berupa interaktif HTML).

### B. Menjalankan UI Automation (Robot Framework)
Pastikan server backend (`api-gateway`, `auth-service`, `complaint-service`) sedang berjalan di latar belakang (port 3000, 3001, 3002). Kemudian jalankan perintah berikut dari root folder atau folder `testing_robot`:
```bash
python -m robot --outputdir reports/ui_report/ ui/admin_flow.robot
```
Laporan pengujian Robot Framework akan disimpan di:
* **Log Hasil Pengujian**: `testing_robot/reports/ui_report/log.html`
* **Laporan Ringkas**: `testing_robot/reports/ui_report/report.html`
