// ============================================================
// crypto.js
// Fungsi inti algoritma:
//   Modifikasi Hill Cipher dengan Dynamic Ciphertext Chaining
// ------------------------------------------------------------
// Tugas Akhir: Pengamanan Data Login Menggunakan Metode
//              Modifikasi Hill Cipher dengan Dynamic Ciphertext Chaining
// Penulis: Arsandy Jati Pratama (662023003)
// ============================================================
//
// CATATAN NOTASI (mengikuti proposal):
//   U  = username (string)
//   V  = array nilai ASCII username
//   k1 = kunci pertama (dari username)
//   P  = password (string) -> juga plaintext
//   k2 = kunci kedua (dari password)
//   A  = matriks kunci 2x2 [[a,b],[c,d]]
//   Pj = vektor plaintext blok ke-j  (2 elemen)
//   Yj = A x Pj                       (hasil perkalian matriks)
//   Zj = vektor setelah chaining      (Yj + Z(j-1))
//   Cj = vektor ciphertext printable  (normalisasi Zj)
// ============================================================

(function (global) {
  'use strict';

  // ------------------------------------------------------------
  // KONSTANTA
  // ------------------------------------------------------------
  const ASCII_MIN = 32;   // spasi
  const ASCII_MAX = 126;  // tilde ~
  const MODULUS   = 95;   // 126 - 32 + 1
  const PADDING_CHAR = 'X'; // padding untuk panjang ganjil

  // ------------------------------------------------------------
  // MODULO AMAN
  // ------------------------------------------------------------
  // JavaScript: (-1) % 95 === -1  (tanda ikut yang dibagi)
  // Matematika: -1 mod 95 === 94   (selalu positif)
  //
  // Rumus: mod(n, m) = ((n % m) + m) % m
  //
  // Fungsi ini KRUSIAL untuk normalisasi printable ASCII
  // karena nilai hasil chaining bisa negatif.
  // ------------------------------------------------------------
  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  // ------------------------------------------------------------
  // 1. KONVERSI ASCII
  // ------------------------------------------------------------
  /**
   * Ubah string menjadi array nilai ASCII.
   * @param {string} str
   * @returns {number[]}
   */
  function asciiEncode(str) {
    return Array.from(str).map(ch => ch.charCodeAt(0));
  }

  /**
   * Ubah array nilai ASCII menjadi string.
   * @param {number[]} codes
   * @returns {string}
   */
  function asciiDecode(codes) {
    return codes.map(c => String.fromCharCode(c)).join('');
  }

  // ------------------------------------------------------------
  // 2. PEMBENTUKAN KUNCI PERTAMA (k1) DARI USERNAME
  // ------------------------------------------------------------
  // Rumus proposal:
  //   k1 = ( Σ (i × v_i) ) mod 95 + 32
  //
  // dengan:
  //   i   = indeks posisi (mulai dari 1)
  //   v_i = nilai ASCII karakter ke-i username
  // ------------------------------------------------------------
  function generateK1(username) {
    const v = asciiEncode(username);
    const terms = v.map((vi, idx) => (idx + 1) * vi);
    const sum = terms.reduce((a, b) => a + b, 0);
    const modResult = mod(sum, MODULUS);
    const k1 = modResult + ASCII_MIN;

    return {
      username,
      ascii: v,
      terms,       // [ (1*v1), (2*v2), ... ]
      sum,         // Σ (i × v_i)
      modResult,   // sum mod 95   (0..94)
      k1           // modResult + 32 (32..126)
    };
  }

  // ------------------------------------------------------------
  // 3. PEMBENTUKAN KUNCI KEDUA (k2) DARI PASSWORD
  // ------------------------------------------------------------
  // Rumus proposal:
  //   k2 = ( Σ (P_i × (n - i + 1)) ) mod 95 + 32
  //
  // dengan:
  //   n   = panjang password
  //   P_i = nilai ASCII karakter ke-i password
  //   (n - i + 1) = bobot menurun
  // ------------------------------------------------------------
  function generateK2(password) {
    const P = asciiEncode(password);
    const n = P.length;
    const weights = P.map((_, idx) => n - (idx + 1) + 1); // [n, n-1, ..., 1]
    const terms = P.map((Pi, idx) => Pi * weights[idx]);
    const sum = terms.reduce((a, b) => a + b, 0);
    const modResult = mod(sum, MODULUS);
    const k2 = modResult + ASCII_MIN;

    return {
      password,
      ascii: P,
      weights,
      terms,
      sum,
      modResult,
      k2
    };
  }

  // ------------------------------------------------------------
  // 4. OPERASI MATRIKS 2x2
  // ------------------------------------------------------------
  /**
   * Hitung determinan matriks 2x2: det = ad - bc
   * @param {number[][]} A
   */
  function determinant2x2(A) {
    return A[0][0] * A[1][1] - A[0][1] * A[1][0];
  }

  /**
   * Cek apakah matriks valid untuk Hill Cipher modulo 95.
   * Syarat: det(A) != 0  dan  gcd(det(A), 95) == 1
   */
  function isMatrixValid(A) {
    const det = determinant2x2(A);
    const d = Math.abs(det);
    if (d === 0) return { valid: false, det, reason: 'Determinan = 0 (matriks singular).' };
    if (gcd(d, MODULUS) !== 1) {
      return { valid: false, det, reason: `gcd(|det|, 95) = ${gcd(d, MODULUS)} ≠ 1.` };
    }
    return { valid: true, det };
  }

  /**
   * Euclidean algorithm untuk GCD.
   */
  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { [a, b] = [b, a % b]; }
    return a;
  }

  /**
   * Extended Euclidean Algorithm: cari x, y sehingga a*x + b*y = gcd(a,b).
   */
  function extendedGcd(a, b) {
    if (b === 0) return { g: a, x: 1, y: 0 };
    const { g, x: x1, y: y1 } = extendedGcd(b, a % b);
    return { g, x: y1, y: x1 - Math.floor(a / b) * y1 };
  }

  /**
   * Invers modular: cari x sehingga (a * x) mod m == 1.
   */
  function modInverse(a, m) {
    a = mod(a, m);
    const { g, x } = extendedGcd(a, m);
    if (g !== 1) {
      throw new Error(`Invers modular tidak ada: gcd(${a}, ${m}) = ${g}`);
    }
    return mod(x, m);
  }

  /**
   * Invers matriks 2x2 dalam modulo 95.
   * Rumus: A^-1 = (1/det) * [[d, -b], [-c, a]]  (semua dalam mod 95)
   */
  function inverseMatrix(A) {
    const det = determinant2x2(A);
    const detMod = mod(det, MODULUS);
    const invDet = modInverse(detMod, MODULUS);

    const a = A[0][0], b = A[0][1];
    const c = A[1][0], d = A[1][1];

    // Matriks adjoin: [[d, -b], [-c, a]]
    const adj = [
      [ d, mod(-b, MODULUS)],
      [mod(-c, MODULUS), a]
    ];

    // Kalikan dengan invDet, semua mod 95
    return [
      [mod(adj[0][0] * invDet, MODULUS), mod(adj[0][1] * invDet, MODULUS)],
      [mod(adj[1][0] * invDet, MODULUS), mod(adj[1][1] * invDet, MODULUS)]
    ];
  }

  /**
   * Perkalian matriks 2x2 dengan vektor kolom 2x1 (TANPA mod).
   * Dipakai untuk Hill Cipher: Y = A × P.
   */
  function multiplyMatrix(A, vec) {
    return [
      A[0][0] * vec[0] + A[0][1] * vec[1],
      A[1][0] * vec[0] + A[1][1] * vec[1]
    ];
  }

  // ------------------------------------------------------------
  // 5. PADDING
  // ------------------------------------------------------------
  // Password harus panjang genap (karena diproses 2 karakter / blok).
  // Jika ganjil, tambahkan karakter 'X' di akhir.
  function padPassword(password) {
    const padded = password.length % 2 === 0 ? password : password + PADDING_CHAR;
    return {
      original: password,
      padded,
      paddedLength: padded.length,
      wasPadded: password.length !== padded.length,
      paddingChar: PADDING_CHAR
    };
  }

  // ------------------------------------------------------------
  // 6. NORMALISASI PRINTABLE ASCII
  // ------------------------------------------------------------
  // Rumus proposal: Cj = ((Zj mod 95) + 32)
  // Setiap elemen dijamin berada di rentang 32..126.
  function normalizePrintableASCII(vec) {
    return vec.map(z => mod(z, MODULUS) + ASCII_MIN);
  }

  // ------------------------------------------------------------
  // 7. ENKRIPSI
  // ------------------------------------------------------------
  /**
   * Enkripsi password dengan username + matriks A.
   *
   * @param {string} username
   * @param {string} password
   * @param {number[][]} A  matriks 2x2
   * @returns {object} detail lengkap semua langkah
   */
  function encrypt(username, password, A) {
    // ---- Validasi matriks ----
    const check = isMatrixValid(A);
    if (!check.valid) {
      throw new Error(`Matriks tidak valid: ${check.reason}`);
    }

    // ---- Langkah 1: k1 dari username ----
    const k1Info = generateK1(username);

    // ---- Langkah 2: k2 dari password ASLI (sebelum padding) ----
    // PENTING: k2 dihitung dari password asli, sesuai proposal.
    const k2Info = generateK2(password);

    // ---- Langkah 3: padding password ----
    const padInfo = padPassword(password);
    const plainAscii = asciiEncode(padInfo.padded);

    // ---- Langkah 4: pecah menjadi blok 2 elemen ----
    const blocks = [];
    for (let i = 0; i < plainAscii.length; i += 2) {
      blocks.push([plainAscii[i], plainAscii[i + 1]]);
    }

    // ---- Vektor awal chaining: Z0 = [k1, k2] ----
    const Z0 = [k1Info.k1, k2Info.k2];

    // ---- Langkah 5: proses per blok ----
    const blockDetails = [];
    let prevCipher = null; // ciphertext blok sebelumnya (setelah normalisasi)

    for (let j = 0; j < blocks.length; j++) {
      const Pj = blocks[j];

      // 5a. Perkalian matriks: Yj = A × Pj  (TANPA mod)
      const Yj = multiplyMatrix(A, Pj);

      // 5b. Chaining:
      //     j = 0 -> Zj = Yj + Z0
      //     j > 0 -> Zj = Yj + C(j-1)
      const chainKey = (j === 0) ? Z0 : prevCipher;
      const Zj = [Yj[0] + chainKey[0], Yj[1] + chainKey[1]];

      // 5c. Normalisasi ke printable ASCII: Cj = ((Zj mod 95) + 32)
      const Cj = normalizePrintableASCII(Zj);

      // 5d. Karakter ciphertext hasil blok ini
      const cipherChars = asciiDecode(Cj);

      blockDetails.push({
        index: j + 1,
        plainChars: asciiDecode(Pj),
        Pj,
        Yj,
        chainKey,      // Z0 atau C(j-1)
        chainSource:   (j === 0) ? 'Z0 = [k1, k2]' : `C${j}`,
        Zj,
        Cj,
        cipherChars
      });

      // simpan untuk blok berikutnya
      prevCipher = Cj;
    }

    // ---- Gabungkan seluruh ciphertext ----
    const cipherAscii = blockDetails.flatMap(b => b.Cj);
    const ciphertext = asciiDecode(cipherAscii);

    return {
      username,
      password,
      passwordPadded: padInfo.padded,
      wasPadded: padInfo.wasPadded,
      matrix: A,
      det: check.det,

      k1Info,
      k2Info,
      padInfo,

      plainAscii,     // ASCII dari password (setelah padding)
      plainChars: padInfo.padded,

      Z0,
      blocks: blockDetails,

      cipherAscii,
      ciphertext
    };
  }

     // ------------------------------------------------------------
  // 8. DEKRIPSI (FINAL v2)
  // ------------------------------------------------------------
  // Alur sesuai proposal Bab 4 halaman 32-33:
  //   Blok 1:  Y₁ = (C₁ - 32) - Z₀
  //   Blok j:  Yⱼ = (Cⱼ - 32) - Cⱼ₋₁     ← chainKey = Cⱼ₋₁ (cipher ASLI)
  //   PⱼRaw = A⁻¹ × Yⱼ
  //   Pⱼ    = ((PⱼRaw - 32) mod 95) + 32
  //
  // CATATAN KRUSIAL:
  //   chainKey untuk blok j>1 adalah CIPHERTEXT blok sebelumnya
  //   (nilai setelah normalisasi, dalam rentang 32..126),
  //   BUKAN Cⱼ₋₁ - 32.
  // ------------------------------------------------------------
  function decrypt(username, ciphertext, A, passwordOriginal) {
    // ---- Validasi matriks ----
    const check = isMatrixValid(A);
    if (!check.valid) {
      throw new Error(`Matriks tidak valid: ${check.reason}`);
    }

    // ---- Regenerasi k1 dan k2 ----
    const k1Info = generateK1(username);
    const k2Info = generateK2(passwordOriginal);
    const Z0 = [k1Info.k1, k2Info.k2];

    // ---- Invers matriks ----
    const Ainv = inverseMatrix(A);

    // ---- Konversi ciphertext ke ASCII ----
    const cipherAscii = asciiEncode(ciphertext);
    if (cipherAscii.length % 2 !== 0) {
      throw new Error('Panjang ciphertext harus genap.');
    }

    // ---- Bagi menjadi blok 2 elemen ----
    const blocks = [];
    for (let i = 0; i < cipherAscii.length; i += 2) {
      blocks.push([cipherAscii[i], cipherAscii[i + 1]]);
    }

    // ---- Proses dekripsi per blok ----
    const blockDetails = [];
    const plainAsciiResult = [];
    let prevCipher = null;  // ciphertext ASLI blok sebelumnya (32..126)

    for (let j = 0; j < blocks.length; j++) {
      const Cj = blocks[j];

      // 8a. Zj = Cj - 32 (bisa 0..94)
      const Zj = [Cj[0] - ASCII_MIN, Cj[1] - ASCII_MIN];

      // 8b. Hilangkan chaining: Yj = Zj - chainKey
      //     Blok 1:  chainKey = Z0 = [k1, k2]
      //     Blok j:  chainKey = C(j-1)  ← ciphertext ASLI, BUKAN Zj-nya
      const chainKey = (j === 0) ? Z0 : prevCipher;
      const Yj = [Zj[0] - chainKey[0], Zj[1] - chainKey[1]];

      // 8c. PjRaw = A^-1 × Yj (tanpa mod, bisa negatif/besar)
      const PjRaw = [
        Ainv[0][0] * Yj[0] + Ainv[0][1] * Yj[1],
        Ainv[1][0] * Yj[0] + Ainv[1][1] * Yj[1]
      ];

      // 8d. Normalisasi: Pj = ((PjRaw - 32) mod 95) + 32
      const Pj = [
        mod(PjRaw[0] - ASCII_MIN, MODULUS) + ASCII_MIN,
        mod(PjRaw[1] - ASCII_MIN, MODULUS) + ASCII_MIN
      ];

      const plainChars = asciiDecode(Pj);
      plainAsciiResult.push(...Pj);

      blockDetails.push({
        index: j + 1,
        cipherChars: asciiDecode(Cj),
        Cj,
        Zj,
        chainKey,
        chainSource: (j === 0) ? 'Z0 = [k1, k2]' : `C${j}`,
        Yj,
        PjRaw,
        Pj,
        plainChars
      });

      // ⚠️ PENTING: simpan Cj (ciphertext ASLI, 32..126),
      // BUKAN Zj (ciphertext - 32).
      prevCipher = Cj;
    }

    const plaintextPadded = asciiDecode(plainAsciiResult);

    // ---- Hapus padding ----
    let plaintext = plaintextPadded;
    if (passwordOriginal && plaintextPadded.length === passwordOriginal.length + 1
        && plaintextPadded.endsWith(PADDING_CHAR)) {
      plaintext = plaintextPadded.slice(0, -1);
    }

    return {
      username,
      ciphertext,
      passwordOriginal,
      matrix: A,
      matrixInverse: Ainv,
      det: check.det,

      k1Info,
      k2Info,
      Z0,

      cipherAscii,
      blocks: blockDetails,

      plaintextPadded,
      plaintext
    };
  }
  // ------------------------------------------------------------
  // 9. WRAPPER: enkripsi + verifikasi ke proposal (contoh)
  // ------------------------------------------------------------
  /**
   * Fungsi bantu untuk mengecek contoh dari proposal Bab 4:
   *   username = 'fsmuksw', password = 'admin123', A = [[1,2],[1,3]]
   *   => k1 = 82, k2 = 100, ciphertext = "~6a#4'.T"
   */
  function verifyProposalExample() {
    const A = [[1, 2], [1, 3]];
    const result = encrypt('fsmuksw', 'admin123', A);
    return {
      expectedK1: 82,
      expectedK2: 100,
      expectedCipher: "~6a#4'.T",
      actualK1: result.k1Info.k1,
      actualK2: result.k2Info.k2,
      actualCipher: result.ciphertext,
      match:
        result.k1Info.k1 === 82 &&
        result.k2Info.k2 === 100 &&
        result.ciphertext === "~6a#4'.T"
    };
  }

  // ------------------------------------------------------------
  // 10. EKSPOR
  // ------------------------------------------------------------
  const Crypto = {
    // konstanta
    ASCII_MIN, ASCII_MAX, MODULUS, PADDING_CHAR,
    // utilitas
    mod, gcd, modInverse, extendedGcd,
    // konversi
    asciiEncode, asciiDecode,
    // pembentukan kunci
    generateK1, generateK2,
    // matriks
    determinant2x2, isMatrixValid, inverseMatrix, multiplyMatrix,
    // padding
    padPassword,
    // normalisasi
    normalizePrintableASCII,
    // utama
    encrypt, decrypt,
    // uji proposal
    verifyProposalExample
  };

  // Ekspor ke browser (window.Crypto) atau Node (module.exports)
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Crypto;
  } else {
    global.Crypto = Crypto;
  }

})(typeof window !== 'undefined' ? window : globalThis);