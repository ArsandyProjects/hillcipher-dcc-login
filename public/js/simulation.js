// ============================================================
// simulation.js
// Logika Simulasi Login (Registrasi + Login + Daftar User)
// Penyimpanan: localStorage browser
// ============================================================

(function () {
  'use strict';

  const STORAGE_KEY = 'crypto_sim_users_v1';

  const $ = (id) => document.getElementById(id);

  // ---------- Penyimpanan localStorage ----------
  function loadUsers() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      console.error('Gagal membaca localStorage:', e);
      return {};
    }
  }

  function saveUsers(users) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
  }

  function clearUsers() {
    localStorage.removeItem(STORAGE_KEY);
  }

  // ---------- Helper tampilan ----------
  function esc(str) {
    // escape HTML sederhana untuk mencegah XSS saat menampilkan input user
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ---------- Event handlers ----------
  document.addEventListener('DOMContentLoaded', () => {

    // ============ TAB NAVIGASI ============
    const tabs = {
      regist: { btn: $('tabRegist'), panel: $('panelRegist') },
      login:  { btn: $('tabLogin'),  panel: $('panelLogin')  },
      users:  { btn: $('tabUsers'),  panel: $('panelUsers')  }
    };

    function activateTab(name) {
      Object.keys(tabs).forEach(key => {
        const t = tabs[key];
        if (key === name) {
          t.panel.classList.remove('hidden');
          t.btn.classList.add('btn-blue');
          t.btn.style.background = '';
          t.btn.style.color = '';
        } else {
          t.panel.classList.add('hidden');
          t.btn.classList.remove('btn-blue');
          t.btn.style.background = '#e2e8f0';
          t.btn.style.color = '#0f172a';
        }
      });
      if (name === 'users') refreshUsersList();
    }

    tabs.regist.btn.addEventListener('click', () => activateTab('regist'));
    tabs.login.btn.addEventListener('click',  () => activateTab('login'));
    tabs.users.btn.addEventListener('click',  () => activateTab('users'));

    // ============ REGISTRASI ============
    $('registForm').addEventListener('submit', (e) => {
      e.preventDefault();

      const username = $('regUsername').value.trim();
      const password = $('regPassword').value;
      const A = [
        [parseInt($('regA').value, 10), parseInt($('regB').value, 10)],
        [parseInt($('regC').value, 10), parseInt($('regD').value, 10)]
      ];

      const out = $('registResult');

      // ---- Validasi ----
      if (username.length < 3) {
        out.innerHTML = `<div class="alert alert-error">Username minimal 3 karakter.</div>`;
        return;
      }
      if (password.length < 3) {
        out.innerHTML = `<div class="alert alert-error">Password minimal 3 karakter.</div>`;
        return;
      }

      const check = Crypto.isMatrixValid(A);
      if (!check.valid) {
        out.innerHTML = `<div class="alert alert-error">
          <strong>❌ Matriks tidak valid.</strong> ${check.reason}
        </div>`;
        return;
      }

      const users = loadUsers();
      if (users[username]) {
        out.innerHTML = `<div class="alert alert-error">
          Username <code>${esc(username)}</code> sudah terdaftar.
          Gunakan username lain atau hapus di tab "Daftar Akun Tersimpan".
        </div>`;
        return;
      }

      // ---- Enkripsi password ----
      let result;
      try {
        result = Crypto.encrypt(username, password, A);
      } catch (err) {
        out.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
        return;
      }

      // ---- Simpan record ----
      // CATATAN: k1, k2, matrix, ciphertext disimpan. k1 dan k2 sebenarnya
      // bisa diregenerasi dari username & password, tapi kita simpan untuk
      // memudahkan demo/pengujian.
      users[username] = {
        username,
        ciphertext: result.ciphertext,
        matrix: A,
        k1: result.k1Info.k1,
        k2: result.k2Info.k2,
        registeredAt: new Date().toISOString()
      };
      saveUsers(users);

      // ---- Tampilkan hasil ----
      out.innerHTML = `
        <div class="alert alert-success">
          ✅ Akun <strong>${esc(username)}</strong> berhasil terdaftar.
        </div>
        <div class="result-panel">
          <h4>Yang Disimpan di "Database"</h4>
          <pre>username    = "${esc(username)}"
ciphertext  = "${esc(result.ciphertext)}"
k₁          = ${result.k1Info.k1}
k₂          = ${result.k2Info.k2}
matriks A   = [[${A[0][0]}, ${A[0][1]}], [${A[1][0]}, ${A[1][1]}]]

⚠️ Password asli ("${esc(password)}") TIDAK disimpan.</pre>
        </div>`;

      // Kosongkan form
      $('regUsername').value = '';
      $('regPassword').value = '';
    });

    // ============ LOGIN ============
    $('loginForm').addEventListener('submit', (e) => {
      e.preventDefault();

      const username = $('logUsername').value.trim();
      const password = $('logPassword').value;
      const out = $('loginResult');

      const users = loadUsers();
      const record = users[username];

      if (!record) {
        out.innerHTML = `<div class="alert alert-error">
          Username <code>${esc(username)}</code> tidak terdaftar.
          Silakan registrasi terlebih dahulu.
        </div>`;
        return;
      }

      // ---- Regenerasi k1, k2 dari input ----
      const k1Info = Crypto.generateK1(username);
      const k2Info = Crypto.generateK2(password);

      // ---- Enkripsi ulang password dengan matriks tersimpan ----
      let recomputed;
      try {
        recomputed = Crypto.encrypt(username, password, record.matrix);
      } catch (err) {
        out.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
        return;
      }

      // ---- Bandingkan ciphertext ----
      const match = (recomputed.ciphertext === record.ciphertext);

      if (match) {
        out.innerHTML = `
          <div class="alert alert-success">
            <strong>✅ Login berhasil.</strong> Selamat datang, <strong>${esc(username)}</strong>!
          </div>
          <div class="result-panel">
            <h4>Proses Verifikasi</h4>
            <pre>username               = "${esc(username)}"
k₁ (regenerasi)        = ${k1Info.k1}
k₂ (regenerasi)        = ${k2Info.k2}
Ciphertext di database = "${esc(record.ciphertext)}"
Ciphertext dihitung    = "${esc(recomputed.ciphertext)}"

Status: <strong>COCOK ✅ — password benar</strong></pre>
          </div>`;
      } else {
        out.innerHTML = `
          <div class="alert alert-error">
            <strong>❌ Login gagal.</strong> Password salah untuk
            username <code>${esc(username)}</code>.
          </div>
          <div class="result-panel">
            <h4>Detail Perbandingan</h4>
            <pre>username               = "${esc(username)}"
k₁ (regenerasi)        = ${k1Info.k1}
k₂ (regenerasi)        = ${k2Info.k2}
Ciphertext di database = "${esc(record.ciphertext)}"
Ciphertext dihitung    = "${esc(recomputed.ciphertext)}"

Status: <strong>TIDAK COCOK ❌</strong></pre>
          </div>`;
      }

      $('logPassword').value = '';
    });

    // ============ DAFTAR USER ============
    function refreshUsersList() {
      const users = loadUsers();
      const keys = Object.keys(users);
      const container = $('usersList');

      if (keys.length === 0) {
        container.innerHTML = `
          <div class="alert alert-info">
            Belum ada akun terdaftar. Silakan registrasi terlebih dahulu.
          </div>`;
        return;
      }

      let html = '<div class="table-wrapper"><table><thead><tr>';
      html += '<th>Username</th><th>Ciphertext</th><th>k₁</th><th>k₂</th><th>Terdaftar</th>';
      html += '</tr></thead><tbody>';
      keys.forEach(u => {
        const r = users[u];
        const tgl = new Date(r.registeredAt).toLocaleString('id-ID');
        html += `<tr>
          <td><code>${esc(r.username)}</code></td>
          <td><code>${esc(r.ciphertext)}</code></td>
          <td>${r.k1}</td>
          <td>${r.k2}</td>
          <td>${tgl}</td>
        </tr>`;
      });
      html += '</tbody></table></div>';
      container.innerHTML = html;
    }

    // Reset semua user
    $('clearUsersBtn').addEventListener('click', () => {
      if (confirm('Yakin ingin menghapus SEMUA akun simulasi?')) {
        clearUsers();
        refreshUsersList();
        $('registResult').innerHTML = '';
        $('loginResult').innerHTML = '';
      }
    });
  });
})();