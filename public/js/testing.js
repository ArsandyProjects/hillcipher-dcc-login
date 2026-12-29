// ============================================================
// testing.js
// Logika UI halaman Pengujian
//   1. Validitas Dekripsi
//   2. Avalanche Effect  (mendukung flip 1 bit / 2 bit)
//   3. Sensitivitas Kunci
//   4. Waktu Komputasi
// Memakai fungsi dari /js/crypto.js
// ============================================================

(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  // ------------------------------------------------------------
  // UTILITAS UMUM
  // ------------------------------------------------------------

  /** Escape HTML sederhana. */
  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /** String → array byte (kode UTF-8). */
  function strToBytes(str) {
    return Array.from(str).map(c => c.charCodeAt(0) & 0xff);
  }

  /** Hitung jumlah bit berbeda antara dua string (berbasis byte). */
  function countDifferentBits(strA, strB) {
    const maxLen = Math.max(strA.length, strB.length);
    let totalBits = 0;
    let diffBits = 0;

    for (let i = 0; i < maxLen; i++) {
      const a = i < strA.length ? strA.charCodeAt(i) & 0xff : 0;
      const b = i < strB.length ? strB.charCodeAt(i) & 0xff : 0;
      const x = a ^ b;

      // hitung bit 1 pada x (Brian Kernighan)
      let n = x;
      while (n) { diffBits++; n &= (n - 1); }

      totalBits += 8;
    }
    return { diffBits, totalBits };
  }

  // ------------------------------------------------------------
  // UTILITAS RANDOM & FLIP BIT
  // ------------------------------------------------------------

  /** Cek printable ASCII 32..126. */
  function isPrintable(code) {
    return code >= 32 && code <= 126;
  }

  /** Ganti 1 karakter pada indeks tertentu. */
  function replaceChar(str, index, code) {
    return str.slice(0, index) + String.fromCharCode(code) + str.slice(index + 1);
  }

  /** Integer acak [min, max] inklusif. */
  function randInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  /** Fisher-Yates shuffle (tidak mengubah array asal). */
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /** Karakter printable acak (32..126). */
  function randomPrintable() {
    return randInt(32, 126);
  }

  /** Format byte jadi tampilan aman (printable atau \xHH). */
  function byteLabel(code) {
    if (code == null || code < 0) return '—';
    return isPrintable(code)
      ? String.fromCharCode(code)
      : `\\x${code.toString(16).padStart(2, '0')}`;
  }

  /**
   * Flip 1 bit pada string secara ACAK:
   *   - Kumpulkan SEMUA kandidat (charIndex, bitIndex) yang menghasilkan
   *     karakter printable & berbeda dari asal.
   *   - Pilih SATU kandidat secara acak.
   *   - Kalau tidak ada kandidat (sangat jarang), fallback ke karakter
   *     printable acak.
   *
   * Mengembalikan objek:
   *   { result, charIndex, bitIndex, from, to, viaBit }
   */
  function flipBitRandom(str) {
    if (!str || str.length === 0) {
      return { result: str, charIndex: -1, bitIndex: -1, from: null, to: null, viaBit: false };
    }

    // 1) Kumpulkan semua kandidat valid
    const candidates = [];
    for (let ci = 0; ci < str.length; ci++) {
      const code = str.charCodeAt(ci) & 0xff;
      for (let b = 0; b < 8; b++) {
        const flipped = code ^ (1 << b);
        if (isPrintable(flipped) && flipped !== code) {
          candidates.push({ ci, b, flipped, code });
        }
      }
    }

    // 2) Kalau ada kandidat → pilih SATU secara acak
    if (candidates.length > 0) {
      const pick = candidates[randInt(0, candidates.length - 1)];
      return {
        result: replaceChar(str, pick.ci, pick.flipped),
        charIndex: pick.ci,
        bitIndex: pick.b,
        from: pick.code,
        to: pick.flipped,
        viaBit: true
      };
    }

    // 3) Fallback: ganti 1 karakter acak dengan printable acak
    const ci = randInt(0, str.length - 1);
    const from = str.charCodeAt(ci) & 0xff;
    let to = randomPrintable();
    let guard = 0;
    while (to === from && guard < 20) { to = randomPrintable(); guard++; }

    return {
      result: replaceChar(str, ci, to),
      charIndex: ci,
      bitIndex: -1,
      from,
      to,
      viaBit: false
    };
  }

  /**
   * Flip N bit pada posisi ACAK (tanpa overlap posisi bit yang sama).
   * Setiap bit yang di-flip harus tetap menghasilkan karakter printable.
   * Jika kandidat tidak cukup, fallback ke penggantian karakter acak unik.
   *
   * @param {string} str  string sumber
   * @param {number} n    jumlah bit yang ingin di-flip (>= 1)
   * @returns {{result:string, flips:Array<{charIndex:number,bitIndex:number,from:number,to:number}>}}
   */
  function flipNBitsRandom(str, n) {
    if (!str || str.length === 0 || n <= 0) {
      return { result: str, flips: [] };
    }

    // 1) Kumpulkan semua kandidat (charIndex, bitIndex) yang valid
    const candidates = [];
    for (let ci = 0; ci < str.length; ci++) {
      const code = str.charCodeAt(ci) & 0xff;
      for (let b = 0; b < 8; b++) {
        const flipped = code ^ (1 << b);
        if (isPrintable(flipped) && flipped !== code) {
          candidates.push({ ci, b });
        }
      }
    }

    // 2) Jika kandidat cukup → pilih n secara acak TANPA duplikasi posisi
    if (candidates.length >= n) {
      const picked = shuffle(candidates).slice(0, n);
      const seen = new Set();
      const finalPicks = [];
      for (const p of picked) {
        const key = `${p.ci}:${p.b}`;
        if (!seen.has(key)) {
          seen.add(key);
          finalPicks.push(p);
        }
      }

      // Terapkan flip satu per satu (akumulatif pada char yang sama)
      let result = str;
      const flips = [];
      for (const p of finalPicks) {
        const codeBefore = result.charCodeAt(p.ci) & 0xff;
        const codeAfter = codeBefore ^ (1 << p.b);
        result = replaceChar(result, p.ci, codeAfter);
        flips.push({
          charIndex: p.ci,
          bitIndex: p.b,
          from: codeBefore,
          to: codeAfter
        });
      }
      return { result, flips };
    }

    // 3) Fallback: ganti n karakter acak (unik) dengan printable acak
    const indices = shuffle(
      Array.from({ length: str.length }, (_, i) => i)
    ).slice(0, Math.min(n, str.length));

    let result = str;
    const flips = [];
    for (const ci of indices) {
      const from = result.charCodeAt(ci) & 0xff;
      let to = randomPrintable();
      let guard = 0;
      while (to === from && guard < 20) { to = randomPrintable(); guard++; }
      result = replaceChar(result, ci, to);
      flips.push({ charIndex: ci, bitIndex: -1, from, to });
    }
    return { result, flips };
  }

  // ------------------------------------------------------------
  // STATISTIK & GENERATOR
  // ------------------------------------------------------------

  /** Hitung rata-rata. */
  function mean(arr) {
    if (!arr.length) return 0;
    return arr.reduce((a, b) => a + b, 0) / arr.length;
  }

    // ------------------------------------------------------------
  // GRAFIK CANVAS: KONVERGENSI AVALANCHE EFFECT (Hukum Bilangan Besar)
  // ------------------------------------------------------------
  /**
   * Gambar grafik garis multi-series: running average AE vs jumlah trial.
   *
   * @param {HTMLCanvasElement} canvas
   * @param {Array<{label:string, color:string, points:number[]}>} series
   *        points[i] = rata-rata kumulatif setelah (i+1) trial
   */

  // ------------------------------------------------------------
  // RUNNING AVERAGE (Hukum Bilangan Besar)
  // ------------------------------------------------------------
  /**
   * Hitung running average kumulatif dari array nilai.
   * points[i] = rata-rata dari values[0..i]
   *
   * @param {number[]} values   nilai AE per trial (0..100)
   * @returns {{ points: number[], finalAvg: number, n: number }}
   */
  function computeRunningAverage(values) {
    const points = [];
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
      sum += values[i];
      points.push(sum / (i + 1));
    }
    return {
      points,
      finalAvg: values.length ? sum / values.length : 0,
      n: values.length
    };
  }

  function drawConvergenceChart(canvas, series) {
    if (!canvas || !series || series.length === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.clientWidth || 720;
    const cssH = canvas.clientHeight || 340;
    canvas.width  = cssW * dpr;
    canvas.height = cssH * dpr;

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const padL = 52, padR = 16, padT = 28, padB = 44;
    const plotW = cssW - padL - padR;
    const plotH = cssH - padT - padB;

    const yMin = 0, yMax = 100;
    const maxN = Math.max(1, ...series.map(s => s.points.length));

    // ---- Grid horizontal + label Y (0%, 10%, ..., 100%) ----
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;

    for (let v = 0; v <= 100; v += 10) {
      const y = padT + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
      ctx.fillText(`${v}%`, 8, y + 4);
    }

    // ---- Grid vertikal + label X (jumlah trial) ----
    const xTicks = 10;
    for (let i = 0; i <= xTicks; i++) {
      const n = Math.round((maxN / xTicks) * i);
      const x = padL + (i / xTicks) * plotW;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      ctx.fillText(String(n), x - 8, padT + plotH + 16);
    }

    // ---- Garis target 50% (merah putus-putus) ----
    const y50 = padT + plotH - ((50 - yMin) / (yMax - yMin)) * plotH;
    ctx.save();
    ctx.strokeStyle = '#ef4444';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padL, y50);
    ctx.lineTo(padL + plotW, y50);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ef4444';
    ctx.fillText('Target 50%', padL + 4, y50 - 4);

    // ---- Label sumbu ----
    ctx.fillStyle = '#0f172a';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Rata-rata Avalanche Effect (%)', padL, padT - 10);
    ctx.fillText('Jumlah trial (n)', padL + plotW - 90, padT + plotH + 32);

    // ---- Plot setiap series ----
    series.forEach(s => {
      if (!s.points || s.points.length === 0) return;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      s.points.forEach((v, i) => {
        const x = padL + ((i + 1) / maxN) * plotW;
        const y = padT + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else         ctx.lineTo(x, y);
      });
      ctx.stroke();
    });

    // ---- Legend (kiri atas, dalam plot) ----
    let lx = padL + 8;
    const ly = padT + 8;
    series.forEach(s => {
      ctx.fillStyle = s.color;
      ctx.fillRect(lx, ly, 14, 10);
      ctx.fillStyle = '#0f172a';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(s.label, lx + 18, ly + 9);
      lx += 18 + ctx.measureText(s.label).width + 18;
    });
  }

  /** Hitung standar deviasi (sample). */
  function stdDev(arr) {
    if (arr.length < 2) return 0;
    const m = mean(arr);
    const varSum = arr.reduce((s, x) => s + (x - m) ** 2, 0);
    return Math.sqrt(varSum / (arr.length - 1));
  }

  /** Generate password random printable ASCII (panjang n, hindari spasi). */
  function randomPassword(n) {
    const min = 33, max = 126;
    let s = '';
    for (let i = 0; i < n; i++) {
      s += String.fromCharCode(min + Math.floor(Math.random() * (max - min + 1)));
    }
    return s;
  }

  /** Generate username random. */
  function randomUsername(n = 6) {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let s = '';
    for (let i = 0; i < n; i++) {
      s += chars[Math.floor(Math.random() * chars.length)];
    }
    return s;
  }

  // ------------------------------------------------------------
  // RENDER TABEL
  // ------------------------------------------------------------

  function renderTable(rows, headers) {
    let html = '<div class="table-wrapper"><table><thead><tr>';
    headers.forEach(h => { html += `<th>${h}</th>`; });
    html += '</tr></thead><tbody>';
    rows.forEach(r => {
      html += '<tr>';
      r.forEach(c => { html += `<td>${c}</td>`; });
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    return html;
  }

  /** Baca matriks dari 4 input. */
  function readMatrix(idA, idB, idC, idD) {
    return [
      [parseInt($(idA).value, 10), parseInt($(idB).value, 10)],
      [parseInt($(idC).value, 10), parseInt($(idD).value, 10)]
    ];
  }

  // ------------------------------------------------------------
  // TAB NAVIGASI
  // ------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {

    const tabs = {
      valid: { btn: $('tabValid'), panel: $('panelValid') },
      aval:  { btn: $('tabAval'),  panel: $('panelAval')  },
      sens:  { btn: $('tabSens'),  panel: $('panelSens')  },
      time:  { btn: $('tabTime'),  panel: $('panelTime')  }
    };

    function activateTab(name) {
      Object.keys(tabs).forEach(k => {
        const t = tabs[k];
        if (k === name) {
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
    }

    Object.keys(tabs).forEach(k => {
      tabs[k].btn.addEventListener('click', () => activateTab(k));
    });

    // ============================================================
    // A. VALIDITAS DEKRIPSI
    // ============================================================
    $('runValid').addEventListener('click', () => {
      const count = parseInt($('validCount').value, 10);
      const len = parseInt($('validLength').value, 10);
      const A = [[1, 2], [1, 3]];

      const rows = [];
      let success = 0;
      const t0 = performance.now();

      for (let i = 0; i < count; i++) {
        const username = randomUsername(6);
        const password = randomPassword(len);
        let ok = false;
        let cipher = '';

        try {
          const enc = Crypto.encrypt(username, password, A);
          cipher = enc.ciphertext;

          const dec = Crypto.decrypt(username, cipher, A, password);
          ok = (dec.plaintext === password);
        } catch (err) {
          ok = false;
        }

        if (ok) success++;
        rows.push([
          i + 1,
          `<code>${esc(username)}</code>`,
          `<code>${esc(password)}</code>`,
          `<code>${esc(cipher)}</code>`,
          ok ? '<span class="badge badge-success">✅ Berhasil</span>'
             : '<span class="badge badge-error">❌ Gagal</span>'
        ]);
      }

      const t1 = performance.now();
      const pct = (success / count * 100).toFixed(2);

      $('validResult').innerHTML = `
        <div class="alert ${success === count ? 'alert-success' : 'alert-warning'}">
          <strong>Hasil:</strong> ${success} / ${count} data berhasil didekripsi
          = <strong>${pct}%</strong>
          ${success === count ? '✅ (validitas sempurna)' : ''}
          <br /><small>Total waktu: ${(t1 - t0).toFixed(2)} ms</small>
        </div>
        ${renderTable(rows, ['No', 'Username', 'Password', 'Ciphertext', 'Status'])}`;
    });

      // ============================================================
    // B. AVALANCHE EFFECT — FINAL
    //    Multi-series 1..N bit + running average + grafik konvergensi
    //    + detail per trial (collapsible) + kolom Password Awal
    // ============================================================
    $('runAval').addEventListener('click', () => {
      // ---------------------------------------------
      // [A] Ambil input
      // ---------------------------------------------
      const username = $('avalUsername').value.trim();
      const password = $('avalPassword').value;
      const A        = readMatrix('avalA', 'avalB', 'avalC', 'avalD');
      const trials   = parseInt($('avalTrials').value, 10);
      const bitMax   = Math.min(8, Math.max(1,
        parseInt(($('avalBits') || {}).value, 10) || 1));

      // ---------------------------------------------
      // [B] Validasi
      // ---------------------------------------------
      const check = Crypto.isMatrixValid(A);
      if (!check.valid) {
        $('avalResult').innerHTML =
          `<div class="alert alert-error">Matriks tidak valid: ${check.reason}</div>`;
        return;
      }
      if (!password.length) {
        $('avalResult').innerHTML =
          `<div class="alert alert-error">Password tidak boleh kosong.</div>`;
        return;
      }
      if (!(trials > 0)) {
        $('avalResult').innerHTML =
          `<div class="alert alert-error">Jumlah trial harus > 0.</div>`;
        return;
      }

      // ---------------------------------------------
      // [C] Ciphertext dasar
      // ---------------------------------------------
      let baseCipher;
      try {
        baseCipher = Crypto.encrypt(username, password, A).ciphertext;
      } catch (err) {
        $('avalResult').innerHTML =
          `<div class="alert alert-error">${esc(err.message)}</div>`;
        return;
      }

      // ---------------------------------------------
      // [D] Palet warna (1..8 bit)
      // ---------------------------------------------
      const palette = [
        '#2563eb', '#0891b2', '#16a34a', '#ca8a04',
        '#ea580c', '#dc2626', '#9333ea', '#db2777'
      ];

      const series       = [];   // untuk grafik
      const summaryRows  = [];   // tabel ringkasan per bit
      const detailPanels = [];   // HTML <details> per bit
      const allAverages  = [];
      let   totalValid   = 0;
      let   totalSkipped = 0;

      // ---------------------------------------------
      // [E] Loop bits = 1 .. bitMax
      // ---------------------------------------------
      for (let bits = 1; bits <= bitMax; bits++) {
        const cumulative = [];   // running average per trial
        const detailRows = [];   // detail per trial untuk <details>
        let runningSum   = 0;
        let validN       = 0;
        let skippedBits  = 0;

        for (let t = 0; t < trials; t++) {
          const flip     = flipNBitsRandom(password, bits);
          const modified = flip.result;

          if (modified === password || flip.flips.length === 0) {
            skippedBits++; continue;
          }

          let modifiedCipher;
          try {
            modifiedCipher = Crypto.encrypt(username, modified, A).ciphertext;
          } catch (err) { skippedBits++; continue; }

          const { diffBits, totalBits } =
            countDifferentBits(baseCipher, modifiedCipher);
          if (totalBits === 0) { skippedBits++; continue; }

          const pct = (diffBits / totalBits) * 100;
          runningSum += pct;
          validN++;
          const runAvg = runningSum / validN;
          cumulative.push(runAvg);

          // Detail per trial — ringkas
          const posLabel = flip.flips
            .map(f => f.bitIndex >= 0
              ? `char ${f.charIndex}, bit ${f.bitIndex}`
              : `char ${f.charIndex} (fallback)`)
            .join('<br />');
          const changeLabel = flip.flips
            .map(f => `<code>${esc(byteLabel(f.from))} → ${esc(byteLabel(f.to))}</code>`)
            .join('<br />');

          // Data untuk tabel detail (termasuk Password Awal)
          detailRows.push([
            t + 1,
            posLabel,
            `<code>${esc(password)}</code>`,   // <-- Kolom Password Awal
            changeLabel,
            `<code>${esc(modified)}</code>`,   // <-- Password Termodifikasi
            `${diffBits} / ${totalBits}`,
            `${pct.toFixed(2)}%`,
            `${runAvg.toFixed(2)}%`
          ]);
        }

        if (validN === 0) continue;

        const avg = runningSum / validN;
        allAverages.push(avg);
        totalValid   += validN;
        totalSkipped += skippedBits;

        series.push({
          label: `${bits} bit`,
          color: palette[(bits - 1) % palette.length],
          points: cumulative
        });

        summaryRows.push([
          `${bits} bit`,
          validN,
          skippedBits,
          `<strong>${avg.toFixed(2)}%</strong>`,
          `${cumulative[cumulative.length - 1].toFixed(2)}%`
        ]);

        // <details> per bit (default tertutup)
        detailPanels.push(`
          <details style="margin:8px 0; border:1px solid #e2e8f0;
                          border-radius:6px; padding:8px;">
            <summary style="cursor:pointer; font-weight:600;">
              Detail ${bits} bit (${validN} trial valid)
            </summary>
            <div style="margin-top:8px;">
              ${renderTable(detailRows, [
                'No', 'Posisi Bit', 'Password Awal', 'Perubahan',
                'Password Termodifikasi', 'Bit Berbeda', 'AE', 'Running Avg'
              ])}
            </div>
          </details>`);
      }

      if (series.length === 0) {
        $('avalResult').innerHTML =
          `<div class="alert alert-error">Tidak ada trial valid. Periksa input.</div>`;
        return;
      }

      // ---------------------------------------------
      // [F] Ringkasan gabungan
      // ---------------------------------------------
      const avgAll = allAverages.reduce((s, x) => s + x, 0) / allAverages.length;
      const good   = avgAll >= 40 && avgAll <= 60;

      // ---------------------------------------------
      // [G] Render HTML lengkap
      // ---------------------------------------------
      $('avalResult').innerHTML = `
        <div class="alert ${good ? 'alert-success' : 'alert-warning'}">
          <strong>Hukum Bilangan Besar — Konvergensi Avalanche Effect</strong><br />
          Rata-rata AE gabungan (1–${bitMax} bit): <strong>${avgAll.toFixed(2)}%</strong>.
          Total trial valid: ${totalValid}, di-skip: ${totalSkipped}.
          <br /><small>
            Grafik menunjukkan <em>running average</em> tiap jumlah bit.
            Kurva seharusnya mendekati garis merah 50% bila cipher memiliki
            sifat avalanche yang baik.
          </small>
        </div>

        <div class="result-panel">
          <h4>Kurva Konvergensi (Running Average)</h4>
          <canvas id="aeChart"
                  style="width:100%; height:380px; background:#fff;
                         border:1px solid #e2e8f0; border-radius:8px;">
          </canvas>
          <p style="font-size:12px; color:#64748b; margin-top:8px;">
            Setiap garis mewakili jumlah bit yang di-flip (1–${bitMax}).
            Semakin banyak trial, garis makin stabil di sekitar 50%.
          </p>
        </div>

        <div class="result-panel">
          <h4>Ringkasan per Jumlah Bit</h4>
          ${renderTable(summaryRows, [
            'Jumlah Bit', 'Trial Valid', 'Di-skip',
            'AE Rata-rata', 'Nilai Akhir Kurva'
          ])}
        </div>

        <div class="result-panel">
          <h4>Detail per Trial (klik untuk buka)</h4>
          ${detailPanels.join('')}
        </div>`;

      // ---------------------------------------------
      // [H] Gambar grafik multi-series
      // ---------------------------------------------
      const canvas = $('aeChart');
      if (canvas) {
        requestAnimationFrame(() => {
          drawConvergenceChart(canvas, series);
        });
      }
    });
    // ============================================================
    // C. SENSITIVITAS KUNCI
    // ============================================================
    $('runSens').addEventListener('click', () => {
      const username = $('sensUsername').value.trim();
      const password = $('sensPassword').value;
      const A = readMatrix('sensA', 'sensB', 'sensC', 'sensD');

      const check = Crypto.isMatrixValid(A);
      if (!check.valid) {
        $('sensResult').innerHTML = `<div class="alert alert-error">Matriks awal tidak valid: ${check.reason}</div>`;
        return;
      }

      let baseCipher;
      try {
        baseCipher = Crypto.encrypt(username, password, A).ciphertext;
      } catch (err) {
        $('sensResult').innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
        return;
      }

      // 4 skenario: ubah elemen (0,0), (0,1), (1,0), (1,1)
      const positions = [[0,0],[0,1],[1,0],[1,1]];
      const rows = [];
      const percentages = [];

      positions.forEach(([r, c], idx) => {
        // Coba nilai baru: +1, +2, +3 ... sampai valid
        let newVal = A[r][c] + 1;
        let modifiedA, valid = false;
        let tries = 0;

        while (!valid && tries < 20) {
          const A2 = A.map(row => row.slice());
          A2[r][c] = newVal;
          const chk = Crypto.isMatrixValid(A2);
          if (chk.valid) {
            modifiedA = A2;
            valid = true;
          } else {
            newVal++;
            tries++;
          }
        }

        if (!valid) {
          rows.push([idx + 1, `(${r},${c})`, '—', '—', 'Tidak ditemukan matriks valid dalam 20 percobaan']);
          return;
        }

        let modifiedCipher;
        try {
          modifiedCipher = Crypto.encrypt(username, password, modifiedA).ciphertext;
        } catch (err) {
          rows.push([idx + 1, `(${r},${c})`, '—', '—', esc(err.message)]);
          return;
        }

        const { diffBits, totalBits } = countDifferentBits(baseCipher, modifiedCipher);
        const pct = (diffBits / totalBits * 100);
        percentages.push(pct);

        rows.push([
          idx + 1,
          `A[${r}][${c}]`,
          `${A[r][c]} → ${newVal}`,
          `<code>${esc(baseCipher)}</code>`,
          `<code>${esc(modifiedCipher)}</code>`,
          `${diffBits} / ${totalBits}`,
          `${pct.toFixed(2)}%`
        ]);
      });

      const avg = percentages.length ? mean(percentages) : 0;

      $('sensResult').innerHTML = `
        <div class="alert ${avg >= 40 && avg <= 60 ? 'alert-success' : 'alert-warning'}">
          <strong>Rata-rata Sensitivitas Kunci:</strong> ${avg.toFixed(2)}%
          <br /><small>Target ideal: ≈ 50%. Menunjukkan perubahan kecil pada kunci
          menghasilkan ciphertext yang sangat berbeda.</small>
        </div>
        ${renderTable(rows, ['No', 'Elemen', 'Perubahan', 'Cipher Asli', 'Cipher Baru', 'Bit Berbeda', 'SK'])}`;
    });

        // ============================================================
    // D. WAKTU KOMPUTASI  (versi batch / inner-loop)
    // ------------------------------------------------------------
    // Masalah versi lama:
    //   Operasi Hill Cipher 2x2 sangat cepat (< resolusi
    //   performance.now() ~0.1-1ms), sehingga mayoritas sampel
    //   tercatat 0.0000 ms -> std dev > mean, statistik tidak valid.
    //
    // Solusi:
    //   1) Warm-up JIT (buang 100 iterasi pertama)
    //   2) Setiap sampel = rata-rata dari INNER_REPS eksekusi
    //   3) Tampilkan dengan 6 desimal (nilai ~0.001-0.01 ms)
    // ============================================================
    $('runTime').addEventListener('click', () => {
      const username = $('timeUsername').value.trim();
      const reps = parseInt($('timeReps').value, 10);
      const lengths = $('timeLengths').value.split(',')
        .map(s => parseInt(s.trim(), 10)).filter(n => n > 0);
      const A = readMatrix('timeA', 'timeB', 'timeC', 'timeD');

      // ---- Validasi input ----
      const check = Crypto.isMatrixValid(A);
      if (!check.valid) {
        $('timeResult').innerHTML =
          `<div class="alert alert-error">Matriks tidak valid: ${check.reason}</div>`;
        return;
      }
      if (!(reps > 0) || lengths.length === 0) {
        $('timeResult').innerHTML =
          `<div class="alert alert-error">Jumlah pengulangan dan panjang password harus > 0.</div>`;
        return;
      }

      // Jumlah eksekusi per sampel (inner loop)
      const INNER_REPS = 1000;

      // ------------------------------------------------------------
      // WARM-UP: buang hasil untuk memicu JIT & cache
      // ------------------------------------------------------------
      {
        const warmPass = randomPassword(lengths[0] || 8);
        for (let w = 0; w < 100; w++) {
          try {
            const e = Crypto.encrypt(username, warmPass, A);
            Crypto.decrypt(username, e.ciphertext, A, warmPass);
          } catch (_) { /* abaikan */ }
        }
      }

      const rows     = [];
      const encTimes = [];
      const decTimes = [];

      lengths.forEach(len => {
        const eTimes = [];
        const dTimes = [];

        for (let r = 0; r < reps; r++) {
          const password = randomPassword(len);

          // --- Siapkan ciphertext (di LUAR pengukuran enkripsi) ---
          let enc;
          try {
            enc = Crypto.encrypt(username, password, A);
          } catch (err) {
            continue;
          }

          // --- ENKRIPSI: ukur INNER_REPS eksekusi, bagi hasilnya ---
          const t0 = performance.now();
          for (let k = 0; k < INNER_REPS; k++) {
            Crypto.encrypt(username, password, A);
          }
          const t1 = performance.now();
          eTimes.push((t1 - t0) / INNER_REPS);   // ms per operasi

          // --- DEKRIPSI: ukur INNER_REPS eksekusi, bagi hasilnya ---
          const t2 = performance.now();
          for (let k = 0; k < INNER_REPS; k++) {
            Crypto.decrypt(username, enc.ciphertext, A, password);
          }
          const t3 = performance.now();
          dTimes.push((t3 - t2) / INNER_REPS);   // ms per operasi
        }

        if (eTimes.length === 0) return;

        const em = mean(eTimes), es = stdDev(eTimes);
        const dm = mean(dTimes), ds = stdDev(dTimes);

        encTimes.push(em);
        decTimes.push(dm);

        // 6 desimal karena nilai khas ~0.001-0.01 ms
        rows.push([
          len,
          `${em.toFixed(6)} ms`,
          `± ${es.toFixed(6)} ms`,
          `${dm.toFixed(6)} ms`,
          `± ${ds.toFixed(6)} ms`
        ]);
      });

      if (rows.length === 0) {
        $('timeResult').innerHTML =
          `<div class="alert alert-error">Tidak ada sampel valid.</div>`;
        return;
      }

      // ------------------------------------------------------------
      // GRAFIK BATANG (CSS-only)
      // ------------------------------------------------------------
      let chartHtml = '<div class="result-panel"><h4>Grafik Waktu Komputasi</h4>';
      const maxAll = Math.max(...encTimes, ...decTimes, 1e-9);

      lengths.forEach((len, i) => {
        if (encTimes[i] == null) return;
        const encW = (encTimes[i] / maxAll) * 100;
        const decW = (decTimes[i] / maxAll) * 100;
        chartHtml += `
          <div style="margin:10px 0;">
            <strong>Panjang ${len}:</strong>
            <div style="display:flex; align-items:center; gap:8px; margin-top:4px;">
              <span style="width:70px; font-size:12px;">Enkripsi</span>
              <div style="background:#3b82f6; height:16px; width:${encW}%;
                          border-radius:4px; min-width:2px;"></div>
              <span style="font-size:12px;">${encTimes[i].toFixed(6)} ms</span>
            </div>
            <div style="display:flex; align-items:center; gap:8px; margin-top:2px;">
              <span style="width:70px; font-size:12px;">Dekripsi</span>
              <div style="background:#10b981; height:16px; width:${decW}%;
                          border-radius:4px; min-width:2px;"></div>
              <span style="font-size:12px;">${decTimes[i].toFixed(6)} ms</span>
            </div>
          </div>`;
      });
      chartHtml += '</div>';

      // ------------------------------------------------------------
      // Render hasil
      // ------------------------------------------------------------
      $('timeResult').innerHTML = `
        <div class="alert alert-info">
          Pengujian selesai: ${lengths.length} panjang × ${reps} pengulangan
          × <strong>${INNER_REPS}</strong> eksekusi/sampel.
          Nilai adalah rata-rata per operasi (ms).
          <br /><small>Warm-up 100 iterasi diterapkan sebelum pengukuran
          untuk memicu JIT & cache.</small>
        </div>
        ${renderTable(rows, [
          'Panjang',
          'Enkripsi (mean)', 'Std Dev',
          'Dekripsi (mean)', 'Std Dev'
        ])}
        ${chartHtml}`;
    });

  });

})();