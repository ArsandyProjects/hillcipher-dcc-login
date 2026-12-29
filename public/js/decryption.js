// ============================================================
// decryption.js
// Logika UI halaman Dekripsi
// Memakai fungsi dari /js/crypto.js
// ============================================================

(function () {
  'use strict';

  // ---------- Helper tampilan ----------
  const $ = (id) => document.getElementById(id);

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

  function nums(arr) {
    return `[${arr.join(', ')}]`;
  }

  // ---------- Event handlers ----------
  document.addEventListener('DOMContentLoaded', () => {

    const form = $('decryptForm');
    const resultArea = $('resultArea');

    // Isi contoh proposal
    $('exampleBtn').addEventListener('click', () => {
      $('username').value = 'fsmuksw';
      $('password').value = 'admin123';
      $('ciphertext').value = "~6a#4'.T";
      $('a').value = 1; $('b').value = 2;
      $('c').value = 1; $('d').value = 3;
    });

    // Reset
    $('resetBtn').addEventListener('click', () => {
      form.reset();
      resultArea.classList.add('hidden');
      $('matrixStatus').innerHTML = '';
      $('verificationBox').innerHTML = '';
    });

    // Submit → jalankan dekripsi
    form.addEventListener('submit', (e) => {
      e.preventDefault();

      const username     = $('username').value.trim();
      const password     = $('password').value;
      const ciphertext   = $('ciphertext').value;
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
          </div>`;
        resultArea.classList.add('hidden');
        return;
      } else {
        statusBox.innerHTML = `
          <div class="alert alert-success">
            ✅ Matriks valid — det(A) = <strong>${check.det}</strong>,
            gcd(|det|, 95) = 1.
          </div>`;
      }

      // ---- Jalankan dekripsi ----
      let result;
      try {
        result = Crypto.decrypt(username, ciphertext, A, password);
      } catch (err) {
        statusBox.innerHTML = `<div class="alert alert-error">${err.message}</div>`;
        resultArea.classList.add('hidden');
        return;
      }

      // ---- Tampilkan hasil ----
      resultArea.classList.remove('hidden');

      $('plaintextFinal').textContent = result.plaintext;
      $('plainLength').textContent = result.plaintext.length;

      // ============ Verifikasi round-trip ============
      // Bandingkan plaintext hasil dekripsi dengan password asli
      const match = (result.plaintext === password);
      const vBox = $('verificationBox');
      if (match) {
        vBox.innerHTML = `
          <div class="alert alert-success">
            <strong>✅ Verifikasi berhasil.</strong>
            Plaintext hasil dekripsi sama persis dengan password asli:
            <code>"${result.plaintext}"</code>
          </div>`;
      } else {
        vBox.innerHTML = `
          <div class="alert alert-warning">
            <strong>⚠️ Perhatian.</strong>
            Hasil dekripsi (<code>"${result.plaintext}"</code>) tidak sama persis
            dengan password asli (<code>"${password}"</code>).
            ${result.plaintextPadded !== result.plaintext
              ? `<br />Sebelum hapus padding: <code>"${result.plaintextPadded}"</code>`
              : ''}
            <br />Pastikan username, ciphertext, password, dan matriks sudah benar.
          </div>`;
      }

            // Ubah warna kotak plaintext sesuai hasil verifikasi
      const plainCard = $('plaintextFinal').closest('.card');
      if (plainCard) {
        plainCard.style.background = match
          ? 'linear-gradient(135deg,#10b981,#059669)'   // hijau
          : 'linear-gradient(135deg,#ef4444,#b91c1c)';  // merah
      }
      
      // ============ Step 1: Ciphertext → ASCII ============
      const ct = result.ciphertext;
      const cAscii = result.cipherAscii;
      const step1Rows = ct.split('').map((ch, i) => [
        i + 1,
        ch,
        `<code>${cAscii[i]}</code>`
      ]);
      $('step1').innerHTML = renderTable(step1Rows, ['i', 'Karakter', 'ASCII']);
      $('step1').innerHTML += `
        <div class="result-panel">
          <h4>Hasil Konversi</h4>
          <pre>ciphertext = "${ct}"
ASCII      = ${nums(cAscii)}</pre>
        </div>`;

      // ============ Step 2: Pembagian blok ============
      const step2Rows = result.blocks.map((b, i) => [
        i + 1,
        `"${b.cipherChars}"`,
        nums(b.Cj)
      ]);
      $('step2').innerHTML = renderTable(step2Rows, ['Blok', 'Karakter', 'ASCII']);
      $('step2').innerHTML += `
        <div class="result-panel">
          <h4>Jumlah Blok</h4>
          <pre>Total blok = ${result.blocks.length}
Setiap blok berisi 2 elemen (ciphertext ASCII).</pre>
        </div>`;

      // ============ Step 3: Regenerasi k1 & k2 ============
      const k1 = result.k1Info;
      const k2 = result.k2Info;
      $('step3').innerHTML = `
        <div class="result-panel">
          <h4>Kunci k₁ (dari username)</h4>
          <pre>username    = "${result.username}"
ASCII       = ${nums(k1.ascii)}
Σ (i × vᵢ)  = ${k1.sum}
Σ mod 95    = ${k1.modResult}
k₁          = ${k1.modResult} + 32 = <strong>${k1.k1}</strong></pre>
        </div>
        <div class="result-panel">
          <h4>Kunci k₂ (dari password asli)</h4>
          <pre>password    = "${result.passwordOriginal}"
ASCII       = ${nums(k2.ascii)}
Σ (Pᵢ × (n−i+1)) = ${k2.sum}
Σ mod 95         = ${k2.modResult}
k₂               = ${k2.modResult} + 32 = <strong>${k2.k2}</strong></pre>
        </div>
        <div class="result-panel">
          <h4>Vektor Awal Chaining</h4>
          <pre>Z₀ = [k₁, k₂] = ${nums(result.Z0)}</pre>
        </div>`;

      // ============ Step 4: Invers matriks ============
      const Ainv = result.matrixInverse;
      $('step4').innerHTML = `
        <div class="result-panel">
          <h4>Matriks A dan Inversnya</h4>
          <pre>A       = [[${A[0][0]}, ${A[0][1]}], [${A[1][0]}, ${A[1][1]}]]
det(A)  = ${check.det}

A⁻¹ (mod 95) = [[${Ainv[0][0]}, ${Ainv[0][1]}], [${Ainv[1][0]}, ${Ainv[1][1]}]]

Verifikasi: A × A⁻¹ ≡ I (mod 95)?</pre>
        </div>`;

      // ============ Step 5: Per blok ============
      let step5Html = '';
      result.blocks.forEach((b) => {
        step5Html += `
          <div class="result-panel" style="margin-bottom:14px;">
            <h4>Blok ${b.index}: "${b.cipherChars}"</h4>
            <pre>
C${b.index}      = ${nums(b.Cj)}

1) Z${b.index} = C${b.index} − 32
   Z${b.index} = ${nums(b.Zj)}

2) Hilangkan chaining: Y${b.index} = Z${b.index} − ${b.chainSource}
   Y${b.index} = ${nums(b.Yj)}

3) P${b.index}Raw = A⁻¹ × Y${b.index}
   P${b.index}Raw = ${nums(b.PjRaw)}

4) Normalisasi: P${b.index} = ((P${b.index}Raw − 32) mod 95) + 32
   P${b.index}    = ${nums(b.Pj)} → "${b.plainChars}"
            </pre>
          </div>`;
      });
      $('step5').innerHTML = step5Html;

      // ============ Step 6: Gabungan ============
      const plainAscii = result.blocks.flatMap(b => b.Pj);
      $('step6').innerHTML = `
        <div class="result-panel">
          <h4>Gabungan Seluruh Plaintext</h4>
          <pre>ASCII (setelah padding) = ${nums(plainAscii)}
Plaintext (setelah padding) = "${result.plaintextPadded}"
${result.plaintextPadded !== result.plaintext
  ? `Plaintext (setelah hapus padding '${Crypto.PADDING_CHAR}') = "${result.plaintext}"`
  : '(Tidak ada padding pada kasus ini)'}</pre>
        </div>`;
    });

    // Copy plaintext
    $('copyBtn').addEventListener('click', () => {
      const text = $('plaintextFinal').textContent;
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