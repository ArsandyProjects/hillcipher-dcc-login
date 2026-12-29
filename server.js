// ============================================================
// server.js
// Backend Express untuk website simulasi kriptografi
// Tugas Akhir: Pengamanan Data Login Menggunakan Metode
//              Modifikasi Hill Cipher dengan Dynamic Ciphertext Chaining
// Penulis: Arsandy Jati Pratama (662023003)
// ============================================================

const express = require('express');
const path = require('path');

// ------------------------------------------------------------
// Inisialisasi aplikasi Express
// ------------------------------------------------------------
const app = express();
const PORT = 3000;

// ------------------------------------------------------------
// Konfigurasi View Engine (EJS)
// ------------------------------------------------------------
// Semua file .ejs ada di folder /views
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ------------------------------------------------------------
// Middleware untuk file statis (CSS, JS, gambar)
// ------------------------------------------------------------
// Semua file di folder /public dapat diakses langsung dari browser
// Contoh: /css/style.css -> public/css/style.css
app.use(express.static(path.join(__dirname, 'public')));

// ------------------------------------------------------------
// Middleware untuk parsing body (kalau nanti ada form POST)
// ------------------------------------------------------------
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// ============================================================
// ROUTING
// ============================================================

// ---------- Beranda ----------
app.get('/', (req, res) => {
  res.render('index', {
    title: 'Beranda',
    active: 'home'
  });
});

// ---------- Halaman Enkripsi ----------
app.get('/encrypt', (req, res) => {
  res.render('encrypt', {
    title: 'Enkripsi',
    active: 'encrypt'
  });
});

// ---------- Halaman Dekripsi ----------
app.get('/decrypt', (req, res) => {
  res.render('decrypt', {
    title: 'Dekripsi',
    active: 'decrypt'
  });
});

// ---------- Halaman Simulasi Login ----------
app.get('/simulation', (req, res) => {
  res.render('simulation', {
    title: 'Simulasi Login',
    active: 'simulation'
  });
});

// ---------- Halaman Pengujian ----------
app.get('/testing', (req, res) => {
  res.render('testing', {
    title: 'Pengujian',
    active: 'testing'
  });
});

// ---------- Halaman Tentang Algoritma ----------
app.get('/about', (req, res) => {
  res.render('about', {
    title: 'Tentang Algoritma',
    active: 'about'
  });
});

// ============================================================
// JALANKAN SERVER
// ============================================================
app.listen(PORT, () => {
  console.log('============================================================');
  console.log('  Website Simulasi Kriptografi - Tugas Akhir');
  console.log('  Modifikasi Hill Cipher + Dynamic Ciphertext Chaining');
  console.log('============================================================');
  console.log(`  Server berjalan di: http://localhost:${PORT}`);
  console.log(`  Tekan Ctrl + C untuk menghentikan server`);
  console.log('============================================================');
})