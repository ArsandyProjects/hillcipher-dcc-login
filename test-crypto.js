// test-crypto.js — uji cepat fungsi crypto.js dari Terminal
const Crypto = require('./public/js/crypto.js');

console.log('==================================================');
console.log('  UJI FUNGSI INTI KRIPTOGRAFI');
console.log('==================================================\n');

// ---- Contoh dari proposal ----
console.log('▸ Contoh Proposal: fsmuksw / admin123 / A=[[1,2],[1,3]]');
console.log('  Target: k1=82, k2=100, ciphertext="~6a#4\'.T"\n');

const A = [[1, 2], [1, 3]];
const result = Crypto.encrypt('fsmuksw', 'admin123', A);

console.log('  k1           =', result.k1Info.k1, '(expected: 82)');
console.log('  k2           =', result.k2Info.k2, '(expected: 100)');
console.log('  ciphertext   =', JSON.stringify(result.ciphertext));
console.log('  expected     = "~6a#4\'.T"');
console.log('  MATCH        =', result.k1Info.k1 === 82
                          && result.k2Info.k2 === 100
                          && result.ciphertext === "~6a#4'.T");

// ---- Uji round-trip dekripsi ----
console.log('\n▸ Uji Dekripsi (round-trip):');
const dec = Crypto.decrypt('fsmuksw', result.ciphertext, A, 'admin123');
console.log('  plaintext    =', dec.plaintext);
console.log('  ROUND-TRIP OK =', dec.plaintext === 'admin123');

// ---- Uji padding (password ganjil) ----
console.log('\n▸ Uji Password Ganjil (padding X):');
const res2 = Crypto.encrypt('user', 'abc', A);
console.log('  password     =', res2.password);
console.log('  padded       =', res2.passwordPadded);
console.log('  ciphertext   =', res2.ciphertext);
const dec2 = Crypto.decrypt('user', res2.ciphertext, A, 'abc');
console.log('  dekripsi     =', dec2.plaintext);
console.log('  ROUND-TRIP OK =', dec2.plaintext === 'abc');