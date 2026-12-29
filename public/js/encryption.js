// ============================================================
// encryption.js
// Logika UI halaman Enkripsi
// Memakai fungsi dari /js/crypto.js
// ============================================================

(function () {
  'use strict';

  // ---------- Helper tampilan ----------
  const $ = (id) => document.getElementById(id);

  /** Buat tabel HTML dari array of objects. */
  function renderTable(rows, headers) {
    let html = '<div class="table-wrapper"><table><thead><tr>';
    headers.forEach(h => { html += `<th>${h}</th>`; });
    html += '</tr></thead><tbody>';
    rows.forEach(row => {
      html += '<tr>';
      row.forEach(cell => { html += `<td>${cell}</td>`; });
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    return html;
  }

  /** Tampilkan array sebagai list angka. */
  function nums(arr) {
    return `[${arr.join(', ')}]`;
  }

  // ---------- Event handlers ----------
  document.addEventListener('DOMContentLoaded', () => {

    const form = $('encryptForm');
    const resultArea = $('resultArea');

    // Isi contoh proposal
    $('exampleBtn').addEventListener('click', () => {
      $('username').value = 'fsmuksw';
      $('password').value = 'admin123';
      $('a').value = 1; $('b').value = 2;
      $('c').value = 1; $('d').value = 3;
    });

    // Reset
    $('resetBtn').addEventListener('click', () => {
      form.reset();
      resultArea.classList.add('hidden');
      $('matrixStatus').innerHTML = '';
    });

    // Submit → jalankan enkripsi
    form.addEventListener('submit', (e) => {
      e.preventDefault();

      const username = $('username').value.trim();
      const password = $('password').value;
      const A = [
        [parseInt($('a').value, 10), parseInt($('b').value, 10)],
        [parseInt($('c').value, 10), parseInt($('d').value, 10)]
      ];

      // ---- Validasi matriks ----
      const check = Crypto.isMatrixValid(A);
      const statusBox = $('matrixStatus');
      if (!check.valid) {
        statusBox.innerHTML = `
          <div class="alert alert-error">
            <strong>❌ Matriks tidak valid.</strong> ${check.reason}
            <br />Pastikan determinan ≠ 0 dan gcd(|det|, 95) = 1.
          </div>`;
        resultArea.classList.add('hidden');
        return;
      } else {
        statusBox.innerHTML = `
          <div class="alert alert-success">
            ✅ Matriks valid — det(A) = <strong>${check.det}</strong>,
            gcd(|det|, 95) = 1. Invers matriks dapat dihitung.
          </div>`;
      }

      // ---- Jalankan enkripsi ----
      let result;
      try {
        result = Crypto.encrypt(username, password, A);
      } catch (err) {
        statusBox.innerHTML = `<div class="alert alert-error">${err.message}</div>`;
        resultArea.classList.add('hidden');
        return;
      }

      // ---- Tampilkan hasil ----
      resultArea.classList.remove('hidden');

      // Ciphertext akhir
      $('ciphertextFinal').textContent = result.ciphertext;
      $('cipherLength').textContent = result.ciphertext.length;

      // ============ Step 1: Username → ASCII ============
      const step1Rows = result.k1Info.username.split('').map((ch, i) => [
        i + 1,
        ch,
        `<code>${result.k1Info.ascii[i]}</code>`
      ]);
      $('step1').innerHTML = renderTable(step1Rows, ['i', 'Karakter', 'ASCII']);
      $('step1').innerHTML += `
        <div class="result-panel">
          <h4>Hasil Konversi</h4>
          <pre>username = "${result.username}"
ASCII    = ${nums(result.k1Info.ascii)}</pre>
        </div>`;

      // ============ Step 2: k1 ============
      const k1 = result.k1Info;
      const step2Rows = k1.terms.map((t, i) => [
        i + 1,
        k1.ascii[i],
        (i + 1),
        `${(i + 1)} × ${k1.ascii[i]} = <strong>${t}</strong>`
      ]);
      $('step2').innerHTML = renderTable(step2Rows, ['i', 'vᵢ (ASCII)', 'i', 'i × vᵢ']);
      $('step2').innerHTML += `
        <div class="result-panel">
          <h4>Perhitungan k₁</h4>
          <pre>Σ (i × vᵢ)  = ${k1.sum}
Σ mod 95    = ${k1.modResult}
k₁          = ${k1.modResult} + 32 = <strong>${k1.k1}</strong>
Karakter k₁ = '${String.fromCharCode(k1.k1)}' (ASCII ${k1.k1})</pre>
        </div>`;

      // ============ Step 3: Password → ASCII ============
      const step3Rows = result.k2Info.password.split('').map((ch, i) => [
        i + 1,
        ch,
        `<code>${result.k2Info.ascii[i]}</code>`
      ]);
      $('step3').innerHTML = renderTable(step3Rows, ['i', 'Karakter', 'ASCII']);
      $('step3').innerHTML += `
        <div class="result-panel">
          <h4>Hasil Konversi</h4>
          <pre>password = "${result.password}"
ASCII    = ${nums(result.k2Info.ascii)}
${result.wasPadded ? `Padding  : "${result.password}" → "${result.passwordPadded}" (ditambah '${Crypto.PADDING_CHAR}' karena panjang ganjil)` : ''}</pre>
        </div>`;

      // ============ Step 4: k2 ============
      const k2 = result.k2Info;
      const step4Rows = k2.terms.map((t, i) => [
        i + 1,
        k2.ascii[i],
        k2.weights[i],
        `${k2.ascii[i]} × ${k2.weights[i]} = <strong>${t}</strong>`
      ]);
      $('step4').innerHTML = renderTable(step4Rows, ['i', 'Pᵢ (ASCII)', '(n−i+1)', 'Pᵢ × (n−i+1)']);
      $('step4').innerHTML += `
        <div class="result-panel">
          <h4>Perhitungan k₂</h4>
          <pre>Σ (Pᵢ × (n−i+1)) = ${k2.sum}
Σ mod 95         = ${k2.modResult}
k₂               = ${k2.modResult} + 32 = <strong>${k2.k2}</strong>
Karakter k₂      = '${String.fromCharCode(k2.k2)}' (ASCII ${k2.k2})</pre>
        </div>`;

      // ============ Step 5: Pembagian blok ============
      const step5Rows = result.blocks.map((b, i) => [
        i + 1,
        `"${b.plainChars}"`,
        nums(b.Pj)
      ]);
      $('step5').innerHTML = renderTable(step5Rows, ['Blok', 'Karakter', 'Nilai ASCII']);
      $('step5').innerHTML += `
        <div class="result-panel">
          <h4>Vektor Awal Chaining</h4>
          <pre>Z₀ = [k₁, k₂] = ${nums(result.Z0)}</pre>
        </div>`;

      // ============ Step 6: Transformasi + Chaining + Normalisasi ============
      let step6Html = '';
      result.blocks.forEach((b) => {
        step6Html += `
          <div class="result-panel" style="margin-bottom:14px;">
            <h4>Blok ${b.index}: "${b.plainChars}"</h4>
            <pre>
P${b.index}      = ${nums(b.Pj)}

1) Y${b.index} = A × P${b.index}
   Y${b.index} = ${nums(b.Yj)}

2) Chaining: Z${b.index} = Y${b.index} + ${b.chainSource}
   Z${b.index} = ${nums(b.Zj)}

3) Normalisasi: C${b.index} = ((Z${b.index} mod 95) + 32)
   C${b.index} = ${nums(b.Cj)} → "${b.cipherChars}"
            </pre>
          </div>`;
      });
      $('step6').innerHTML = step6Html;

      // ============ Step 7: Gabungan ============
      $('step7').innerHTML = `
        <div class="result-panel">
          <h4>Gabungan Seluruh Ciphertext</h4>
          <pre>ASCII      = ${nums(result.cipherAscii)}
Ciphertext = "${result.ciphertext}"</pre>
        </div>`;
    });

    // Copy ciphertext
    $('copyBtn').addEventListener('click', () => {
      const text = $('ciphertextFinal').textContent;
      navigator.clipboard.writeText(text).then(() => {
        const btn = $('copyBtn');
        const original = btn.textContent;
        btn.textContent = '✅ Tersalin!';
        setTimeout(() => { btn.textContent = original; }, 1500);
      }).catch(err => {
        alert('Gagal menyalin: ' + err.message);
      });
    });
  });
})();