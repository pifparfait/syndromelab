// Circuit → Pauli measurements: Clifford gates are absorbed in the frame, every other rotation consumes one prepared state.
(function (root) {
  'use strict';
  const { lower, basic } = root.EXPORT || require('./export.js'), tr = root.tr || require('./i18n.js').tr, PI = Math.PI, EPS = 1e-9;
  // Pauli = { x, z: bit arrays, k: power of i in i^k · X^x Z^z, d: outcomes (indices) that flip the sign }
  const P0 = n => ({ x: Array(n).fill(0), z: Array(n).fill(0), k: 0, d: [] });
  const xor = (a, b) => [...a.filter(v => !b.includes(v)), ...b.filter(v => !a.includes(v))].sort((p, q) => p - q);
  const mul = (a, b) => { let k = a.k + b.k; for (let i = 0; i < a.x.length; i++) if (a.z[i] && b.x[i]) k += 2; return { x: a.x.map((v, i) => v ^ b.x[i]), z: a.z.map((v, i) => v ^ b.z[i]), k: k & 3, d: xor(a.d, b.d) }; };
  const ph = (a, k) => ({ ...a, k: (a.k + k) & 3 });
  // a sign can also depend on products of outcomes ("result 1 and result 2"): each product gets its own index from BIG on
  const BIG = 1e6, prods = [], pkey = new Map(), parts = d => d >= BIG ? prods[d - BIG] : [d];
  const prod = (a, b) => { const v = [...new Set([...parts(a), ...parts(b)])].sort((p, q) => p - q), k = v.join(); if (v.length === 1) return v[0]; if (!pkey.has(k)) { pkey.set(k, BIG + prods.length); prods.push(v); } return pkey.get(k); };
  const times = (A, B) => { let r = { c: A.c & B.c, d: [] }; if (A.c) r.d = xor(r.d, B.d); if (B.c) r.d = xor(r.d, A.d); for (const a of A.d) for (const b of B.d) r.d = xor(r.d, [prod(a, b)]); return r; }; // bits written as c ⊕ outcomes and products
  const wait = (d, m) => d.some(v => parts(v).includes(m));
  const commute = (a, b) => { let s = 0; for (let i = 0; i < a.x.length; i++) s ^= (a.x[i] & b.z[i]) ^ (a.z[i] & b.x[i]); return !s; };
  const same = (a, b) => a.x.every((v, i) => v === b.x[i] && a.z[i] === b.z[i]) && a.d.join() === b.d.join();
  const sign = a => { let y = 0; a.x.forEach((v, i) => y += v & a.z[i]); return ((a.k - y) & 3) === 0 ? 1 : -1; }; // X^x Z^z = (−i)^y · Pauli string
  const word = a => a.x.map((v, i) => v ? (a.z[i] ? 'Y' : 'X') : a.z[i] ? 'Z' : 'I').join('');
  function finish(list) { // layers (a step waits for those it does not commute with and for the results that flip its sign), words and counts of a list of rotations and measurements
    const out = []; for (const e of list) { let l = 1; for (const f of out) if (!commute(f.P, e.P) || (e.type !== 'meas' && f.type !== 'rot' && wait(e.P.d, f.m))) l = Math.max(l, f.layer + 1); out.push({ ...e, layer: l, sign: sign(e.P), word: word(e.P), deps: e.P.d, isT: e.type === 'rot' && Math.abs(Math.abs(e.a) - PI / 4) < EPS }); }
    const R = out.filter(e => e.type === 'rot'), nT = R.filter(e => e.isT).length;
    return { list: out, T: nT, angles: R.length - nT, layers: Math.max(0, ...R.map(e => e.layer)), meas: out.length - R.length };
  }
  function convert(circ, t) {
    const L = lower(circ, t || 0), n = L.n;
    if (L.ops.some(o => /^(nx|nz|dep|ad)$/.test(o.g))) throw new Error(tr`Remove the noise first: only ideal circuits can be written as measurements.`);
    if (L.ops.some(o => o.g === 'post')) throw new Error(tr`Remove the post-selection first: it is not a measurement you can always carry out.`);
    let Z = [], X = [], cliff = 0, gates = 0, merged = 0; for (let q = 0; q < n; q++) { const a = P0(n), b = P0(n); a.z[q] = 1; b.x[q] = 1; Z.push(a); X.push(b); }
    const list = [], seen = new Set();
    const H = q => { [Z[q], X[q]] = [X[q], Z[q]]; }, S = q => { X[q] = ph(mul(X[q], Z[q]), 3); }, flip = (A, q) => { A[q] = ph(A[q], 2); };
    const turn = (P, k) => { // Clifford rotation by kπ/2 about P, moved to the end of the list
      const f = Q => commute(Q, P) ? Q : k === 2 ? ph(Q, 2) : ph(mul(Q, P), k === 1 ? 3 : 1); Z = Z.map(f); X = X.map(f);
    };
    const red = a => { let k = Math.round(a / (PI / 2)), r = a - k * PI / 2; if (Math.abs(r + PI / 4) < EPS) { r += PI / 2; k--; } return [((k % 4) + 4) % 4, Math.abs(r) < EPS ? 0 : r]; };
    const rot = (P, a) => { // exp(−i a/2 P) with P of sign ±1
      if (sign(P) < 0) { P = ph(P, 2); a = -a; }
      let [k, r] = red(a);
      if (r) for (let j = list.length - 1; j >= 0; j--) { const e = list[j]; if (e.type === 'rot' && same(e.P, P)) { merged++; const [k2, r2] = red(e.a + r); k = (k + k2) % 4; if (r2) e.a = r2; else list.splice(j, 1); r = 0; break; } if (!commute(e.P, P)) break; }
      if (k) turn(P, k); if (r) list.push({ type: 'rot', P, a: r });
    };
    const rz = (q, a) => rot(Z[q], a), axis = (g, q, a) => { if (g === 'y') { S(q); S(q); S(q); } if (g !== 'z') H(q); rz(q, a); if (g !== 'z') H(q); if (g === 'y') S(q); };
    let mi = 0; const measure = (q, type) => { const e = { type, P: Z[q], q, m: mi++ }; list.push(e); return e; };
    // X, Y and Z that depend on two or more measured qubits are not gates of the machine: an ordinary computer decides them and they only change signs
    const bit = [], jobs = []; let run = [], mm = 0; const cut = () => { if (run.length) jobs.push(...basic({ ...L, ops: run })); run = []; }; // bit[q] = { c, d }: value of a qubit that was measured and has not been rotated since
    for (const o of L.ops) {
      const q = o.t[0], all = o.c.every(([c]) => bit[c]), f = all && o.c.length ? o.c.map(([c, v]) => ({ c: bit[c].c ^ (v ? 0 : 1), d: bit[c].d })).reduce(times) : all ? { c: 1, d: [] } : null;
      if (f && o.c.length > 1 && /^[xyz]$/.test(o.g)) { cut(); jobs.push({ g: 'ff', p: o.g, t: o.t, c: o.c, f }); } else run.push(o);
      if (o.g === 'measure') bit[q] = { c: 0, d: [mm++] }; else if (o.g === 'reset') { bit[q] = { c: 0, d: [] }; mm++; }
      else if (/^[xy]$/.test(o.g) && f) { if (bit[q]) bit[q] = { c: bit[q].c ^ f.c, d: xor(bit[q].d, f.d) }; } else if (!/^(z|s|sdg|t|tdg|p|rz|id)$/.test(o.g)) o.t.forEach(t => bit[t] = null);
    }
    cut();
    for (const o of jobs) {
      const q = o.t[0], g = o.g; if (g === 'id') continue;
      if (g === 'ff') { const on = A => { A[q] = { ...A[q], d: xor(A[q].d, o.f.d) }; if (o.f.c) flip(A, q); }; gates++; cliff++; if (o.p !== 'z') on(Z); if (o.p !== 'x') on(X); seen.delete(q); o.c.forEach(([c]) => seen.delete(c)); continue; }
      if (g === 'measure') { measure(q, 'meas'); seen.add(q); continue; }
      if (g === 'reset') { const e = measure(q, 'reset'); Z[q] = { ...Z[q], d: xor(Z[q].d, [e.m]) }; seen.delete(q); continue; }
      gates++; seen.delete(q); if (o.c.length) seen.delete(o.c[0][0]);
      if (o.c.length) { const c = o.c[0][0]; if (g !== 'x') throw new Error(g); cliff++; X[c] = mul(X[c], X[q]); Z[q] = mul(Z[c], Z[q]); continue; }
      const a = { t: PI / 4, tdg: -PI / 4, p: o.a, rz: o.a, rx: o.a, ry: o.a }[g];
      if (a != null) { if (!red(a)[1]) cliff++; axis(g === 'rx' ? 'x' : g === 'ry' ? 'y' : 'z', q, a); continue; }
      cliff++;
      if (g === 'h') H(q); else if (g === 's') S(q); else if (g === 'sdg') { S(q); S(q); S(q); } else if (g === 'x') flip(Z, q); else if (g === 'z') flip(X, q);
      else if (g === 'y') { flip(Z, q); flip(X, q); } else if (g === 'sx') { H(q); S(q); H(q); } else throw new Error(g);
    }
    const implied = !list.some(e => e.type === 'meas'); if (implied) for (let q = 0; q < n; q++) measure(q, 'meas');
    return { n, ...finish(list), cliff, gates, merged, implied, warn: [...L.warn] };
  }
  // file that PPM Playground imports: rotations exp(−iπP/r), measurements with outcome 0 or 1, and one operation per qubit and column
  function playground(R) {
    const raw = {}, ops = [], id = m => 'm' + m, used = []; // raw[m]: outcomes of the file (and products of them) whose parity is our outcome m
    for (const e of R.list) {
      let d = []; for (const v of e.deps) d = xor(d, parts(v).map(m => ({ c: 0, d: raw[m] })).reduce(times).d); const mv = [...new Set(d.flatMap(parts))].sort((p, q) => p - q);
      if (e.type !== 'rot') { raw[e.m] = xor(d, [e.m]); ops.push({ e, id: id(e.m), type: 'PPM', r: e.sign, d: [], flip: d.length > 0 }); continue; }
      if (mv.length > 8) throw new Error(tr`Too many steps depend on earlier results to write this file.`);
      const a = e.a * e.sign; ops.push({ e, type: 'PPR', r: 2 * Math.PI / a, d: [] }); // the sign flip is a second turn of −2a when the parity is odd
      if (d.length) ops.push({ e, type: 'PPR', r: -Math.PI / a, d: mv, f: d });
    }
    const near = r => Math.abs(r - Math.round(r)) < 1e-9 ? Math.round(r) : r, odd = (d, f) => { const t = []; for (let b = 0; b < 1 << d.length; b++) { const s = f.reduce((x, v) => x ^ parts(v).every(m => b >> d.indexOf(m) & 1), 0); if (s) t.push(d.length < 2 ? { measurementId: id(d[0]), outcome: 1 } : { operator: 'and', conditions: d.map((m, i) => ({ measurementId: id(m), outcome: b >> i & 1 })) }); } return t.length < 2 ? t[0] : { operator: 'or', conditions: t }; };
    const circuit = ops.map((o, i) => {
      const w = o.e.word, q = [...w].map((c, j) => c === 'I' ? -1 : j).filter(j => j >= 0), lo = q[0], hi = q[q.length - 1]; let c = 0;
      for (let j = 0; j < i; j++) if (!commute(ops[j].e.P, o.e.P) || o.d.some(m => ops[j].id === id(m))) c = Math.max(c, ops[j].col + 1);
      const free = k => { for (let j = lo; j <= hi; j++) if (used[k] && used[k][j]) return false; return true; }; while (!free(c)) c++;
      used[c] = used[c] || {}; for (let j = lo; j <= hi; j++) used[c][j] = 1; o.col = c; o.lo = lo;
      return { id: o.id || 'r' + i, gate: { labels: [...w.slice(lo, hi + 1)], type: o.type, rotation: near(o.r) }, sourcePosition: { colIdx: c, qubitIndices: Array.from({ length: hi - lo + 1 }, (_, j) => lo + j) }, ...(o.d.length ? { condition: odd(o.d, o.f) } : {}) };
    });
    return { json: { circuit, numQubits: R.n }, raw, flips: ops.some(o => o.flip), reads: ops.filter(o => o.type === 'PPM').sort((a, b) => a.col - b.col || a.lo - b.lo).map(o => o.e.type === 'meas' ? o.e.q : -1) }; // reads: qubit of the circuit that each m of the site reads
  }
  const SYN = 22; // T gates per free rotation at accuracy 1e-10: 0.53·log2(1/2δ) + 4.86 (Kliuchnikov et al., Quantum 7, 1208)
  root.PBC = { convert, finish, playground, SYN, parts, alg: { commute, mul, ph, sign, same } }; if (typeof module !== 'undefined') module.exports = root.PBC;
})(typeof self !== 'undefined' ? self : globalThis);
