// Fewer T states: third-order polynomial elimination (TOHPE) and FastTODD, after Vandaele, "Lower T-count with faster algorithms", Quantum 9, 1860 (2025)
(function (root) {
  'use strict';
  const { commute, mul, ph, sign, same } = (root.PBC || require('./pbc.js')).alg, now = () => (typeof performance !== 'undefined' ? performance : Date).now();
  // A parity table is a list of integers below 2^31: one column per T rotation, one bit per independent operator. Equal columns cancel up to Clifford gates.
  const dedup = P => { const s = new Set(); for (const c of P) if (c) { if (s.has(c)) s.delete(c); else s.add(c); } return [...s]; };
  const pairs = n => { const r = []; for (let a = 0; a < n; a++) for (let b = a; b < n; b++) r.push([a, b]); return r; };
  // reduce [v | combination] by a basis kept by leading bit
  const lead = v => { for (let w = v.length - 1; w >= 0; w--) if (v[w]) return w * 32 + 31 - Math.clz32(v[w]); return -1; };
  const xr = (a, b) => { for (let i = 0; i < a.length; i++) a[i] ^= b[i]; };
  function reduce(v, y, B) { for (let l = lead(v); l >= 0; l = lead(v)) { const b = B.get(l); if (!b) return l; xr(v, b.v); xr(y, b.y); } return -1; }
  const odd = y => { let s = 0; for (const w of y) { let v = w; v ^= v >>> 16; v ^= v >>> 8; v ^= v >>> 4; s ^= (0x6996 >>> (v & 15)) & 1; } return s; };
  const bit = (y, i) => y[i >> 5] >>> (i & 31) & 1;
  function score(z, y, P, at) { // columns that disappear when z is added where y = 1
    const o = odd(y); let s = -o;
    for (let i = 0; i < P.length; i++) { const yi = bit(y, i); if (P[i] === z) s += yi ? 1 : 2 * o; else { const j = at.get(P[i] ^ z); if (j > i) s += 2 * (yi ^ bit(y, j)); } }
    return s;
  }
  const apply = (z, y, P) => { const Q = P.map((c, i) => bit(y, i) ? c ^ z : c); if (odd(y)) Q.push(z); return dedup(Q); };
  function setup(P, n) {
    const pr = pairs(n), W = (pr.length + 31) >> 5, M = (P.length + 31) >> 5, B = new Map(), N = [];
    P.forEach((c, i) => { const v = new Uint32Array(W), y = new Uint32Array(M); pr.forEach(([a, b], k) => { if (c >> a & 1 && c >> b & 1) v[k >> 5] |= 1 << (k & 31); }); y[i >> 5] |= 1 << (i & 31); const l = reduce(v, y, B); if (l < 0) N.push(y); else B.set(l, { v, y }); });
    return { pr, W, M, B, N, at: new Map(P.map((c, i) => [c, i])) };
  }
  const zs = P => { const Z = new Set(P); for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) Z.add(P[i] ^ P[j]); return [...Z]; };
  function tohpe(P, n, rnd, end) {
    for (;;) {
      const S = setup(P, n); if (!S.N.length || now() > end) return P;
      // one vector of the null space per round, a random combination if several exist
      let best = 0, pick = []; const Z = zs(P), Y = rnd ? [S.N.reduce((a, y) => { if (rnd() < .5) xr(a, y); return a; }, new Uint32Array(S.M))] : S.N.slice(0, 8);
      for (const y of Y) for (const z of Z) { const s = score(z, y, P, S.at); if (s > best) { best = s; pick = [[z, y]]; } else if (s === best && s > 0 && rnd) pick.push([z, y]); }
      if (!best) { if (!rnd) return P; rnd = null; continue; }
      const [z, y] = pick[rnd ? Math.floor(rnd() * pick.length) : 0]; P = apply(z, y, P);
    }
  }
  function todd(P, n, rnd, end) {
    for (;;) {
      P = tohpe(P, n, rnd, end); if (now() > end) return P;
      const S = setup(P, n); let best = 0, pick = [];
      for (const z of zs(P)) {
        if (now() > end) break;
        const B2 = new Map(), get = { get: l => S.B.get(l) || B2.get(l) };
        for (let g = -1; g < n; g++) { // v (g = -1) and the columns of X
          const v = new Uint32Array(S.W), y = new Uint32Array(S.M);
          S.pr.forEach(([a, b], k) => { const za = z >> a & 1, zb = z >> b & 1, t = g < 0 ? za & zb : a === b ? 0 : (a === g ? zb : 0) ^ (b === g ? za : 0); if (t) v[k >> 5] |= 1 << (k & 31); });
          const l = reduce(v, y, get); if (l >= 0) { B2.set(l, { v, y }); continue; }
          if (!y.some(w => w)) continue;
          const s = score(z, y, P, S.at); if (s > best) { best = s; pick = [[z, y]]; } else if (s === best && s > 0 && rnd) pick.push([z, y]);
        }
      }
      if (!best) return P;
      const [z, y] = pick[rnd ? Math.floor(rnd() * pick.length) : 0]; P = apply(z, y, P);
    }
  }
  const vec = (S, z, g) => { const v = new Uint32Array(S.W); S.pr.forEach(([a, b], k) => { const za = z >> a & 1, zb = z >> b & 1, t = g < 0 ? za & zb : a === b ? 0 : (a === g ? zb : 0) ^ (b === g ? za : 0); if (t) v[k >> 5] |= 1 << (k & 31); }); return v; };
  function shake(P, n, rnd, moves) { // equivalent tables of about the same size, to leave a local minimum
    for (let t = 0, tries = 0; t < moves && tries < 60; tries++) {
      const S = setup(P, n), i = Math.floor(rnd() * P.length), j = Math.floor(rnd() * P.length), z = i === j ? P[i] : P[i] ^ P[j], B2 = new Map(), get = { get: l => S.B.get(l) || B2.get(l) }, Y = [...S.N];
      for (let g = -1; g < n; g++) { const v = vec(S, z, g), y = new Uint32Array(S.M), l = reduce(v, y, get); if (l >= 0) B2.set(l, { v, y }); else if (y.some(w => w)) Y.push(y); }
      if (!Y.length) continue; const y = new Uint32Array(S.M); Y.forEach(u => { if (rnd() < .5) xr(y, u); }); if (!y.some(w => w)) continue;
      const s = score(z, y, P, S.at); if (s >= -1) { P = apply(z, y, P); t++; }
    }
    return P;
  }
  function table(P, n, ms) { // one fixed run, then short random walks from the best table found
    const end = now() + ms; let seed = 7, best = todd(dedup(P), n, null, end), cur = best; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647;
    for (let k = 0; best.length > 7 && k < 400 && now() < end; k++) { const Q = k % 8 === 7 ? todd(dedup(P), n, rnd, end) : todd(shake(cur, n, rnd, 1 + k % 5), n, rnd, end); if (Q.length <= cur.length) cur = Q; if (Q.length < best.length) best = cur = Q; }
    return best;
  }
  // phase polynomial of Σ s·(c·x) in units of π/4: linear terms mod 8, pair terms mod 4, triple terms mod 2
  function poly(T, n) {
    const l = Array(n).fill(0), q = new Map(), c = new Map(), add = (m, k, v, d) => m.set(k, ((m.get(k) || 0) + v + 8 * d) % d);
    for (const [p, s] of T) { const b = []; for (let i = 0; i < n; i++) if (p >> i & 1) b.push(i); b.forEach((i, u) => { l[i] = (l[i] + s + 8) % 8; for (let v = u + 1; v < b.length; v++) { add(q, i * 64 + b[v], s, 4); for (let w = v + 1; w < b.length; w++) add(c, (i * 64 + b[v]) * 64 + b[w], s, 2); } }); }
    return { l, q, c };
  }
  const identity = (a, b) => ({ ...ph(a, 0), x: a.x.map(() => 0), z: a.z.map(() => 0), k: 0, d: [] });
  // one set of commuting T rotations → fewer T rotations and Clifford rotations (quarter turns) with the same action
  function layer(E, ms) {
    const gens = [], B = []; // B: [x bits, z bits] reduced, with its combination of generators
    const key = P => [...P.x, ...P.z]; const cols = E.map(e => {
      let v = key(e.P), m = 0; for (const b of B) if (v[b.l]) { v = v.map((t, i) => t ^ b.v[i]); m ^= b.m; }
      const l = v.indexOf(1); if (l >= 0) { if (gens.length >= 30) return null; gens.push(e.P); const mm = m ^ (1 << (gens.length - 1)); B.push({ v, l, m: mm }); return 1 << (gens.length - 1); } return m;
    });
    if (cols.includes(null)) return null; const n = gens.length, op = c => { let P = identity(gens[0]); for (let i = 0; i < n; i++) if (c >> i & 1) P = mul(P, gens[i]); return P; };
    const src = E.map((e, i) => { const s = (e.a > 0 ? 1 : -1) * (sign(e.P) === sign(op(cols[i])) ? 1 : -1); return [cols[i], s]; });
    const Q = table(cols, n, ms); if (Q.length >= E.length) return null;
    const d = poly([...src, ...Q.map(c => [c, -1])], n), cl = new Map(), put = (c, k) => cl.set(c, ((cl.get(c) || 0) + k + 8) % 4);
    for (const v of d.c.values()) if (v) throw new Error('T optimiser: cubic terms differ');
    d.l.forEach((v, i) => { if (v & 1) throw new Error('T optimiser: linear terms differ'); put(1 << i, v / 2); });
    for (const [k, v] of d.q) { if (v & 1) throw new Error('T optimiser: pair terms differ'); if (v) { const a = k >> 6, b = k & 63; put(1 << a, 1); put(1 << b, 1); put(1 << a | 1 << b, -1); } } // 4·x·y = 2x + 2y − 2(x⊕y)
    return { rot: Q.map(c => ({ P: op(c), a: Math.PI / 4 })), cl: [...cl].filter(([, k]) => k).map(([c, k]) => ({ P: op(c), k })) };
  }
  const turn = (Q, P, k) => commute(Q, P) ? Q : k === 2 ? ph(Q, 2) : ph(mul(Q, P), k === 1 ? 3 : 1); // as in pbc.js
  const isT = e => e.type === 'rot' && Math.abs(Math.abs(e.a) - Math.PI / 4) < 1e-9;
  function optimize(list, ms = 2500) {
    let L = list.map(e => ({ ...e })), merged = 0, used = 0; const t0 = now();
    const flat = e => { if (e.type === 'rot' && sign(e.P) < 0) { e.P = ph(e.P, 2); e.a = -e.a; } return e; };
    const push = (out, rest, P, k) => { if (sign(P) < 0) { P = ph(P, 2); k = (4 - k) % 4; } rest.forEach(e => { e.P = turn(e.P, P, k); }); };
    for (let pass = 0; pass < 4 && now() - t0 < ms; pass++) {
      const n0 = L.length; L.forEach(flat); let out = [], i = 0;
      // merge equal rotations again: the Clifford corrections may have brought new pairs together
      for (let j = 0; j < L.length; j++) { const e = L[j]; if (e.type !== 'rot') continue; for (let b = j - 1; b >= 0; b--) { const f = L[b]; if (f.type === 'rot' && same(f.P, e.P)) { let r = f.a + e.a, k = Math.round(r / (Math.PI / 2)); r -= k * Math.PI / 2; if (Math.abs(r + Math.PI / 4) < 1e-9) { r += Math.PI / 2; k--; } const P = e.P; k = (k % 4 + 4) % 4; if (k) for (let t = b + 1; t < L.length; t++) if (t !== j) { L[t].P = turn(L[t].P, P, k); flat(L[t]); } L.splice(j, 1); if (Math.abs(r) < 1e-9) L.splice(b, 1); else f.a = r; merged++; j = Math.max(-1, b - 1); break; } if (!commute(f.P, e.P)) break; } }
      while (i < L.length) {
        if (L[i].type !== 'rot') { out.push(L[i++]); continue; }
        let j = i; while (j < L.length && L[j].type === 'rot') j++;
        const layers = []; for (let t = i; t < j; t++) { let k = layers.length; while (k > 0 && layers[k - 1].every(f => commute(f.P, L[t].P))) k--; (layers[k] = layers[k] || []).push(L[t]); }
        for (let k = 0; k < layers.length; k++) {
          const E = layers[k].filter(e => isT(e) && !e.P.d.length), r = E.length > 7 ? layer(E, Math.max(50, (ms - (now() - t0)) / (layers.length - k))) : null;
          if (!r) { out.push(...layers[k]); continue; }
          used++; out.push(...layers[k].filter(e => !E.includes(e)), ...r.rot.map(x => flat({ type: 'rot', ...x })));
          const rest = [...layers.slice(k + 1).flat(), ...L.slice(j)]; r.cl.forEach(c => push(out, rest, c.P, c.k)); rest.forEach(flat);
        }
        i = j;
      }
      L = out; if (pass && L.length === n0) break;
    }
    return { list: L, groups: used, merged };
  }
  // T count when every inner Hadamard is replaced by an extra qubit and a measurement, so that all T gates form one block
  function gadget(ops, n, ms) {
    let nv = n; const w = Array.from({ length: n }, (_, q) => 1 << q), P = [], last = Array(n).fill(null), born = [];
    for (const o of ops) {
      const q = o.t[0], g = o.g; if (g === 'measure') { w[q] = -1; continue; } if (g === 'reset') return null;
      if (w[q] === -1 || (o.c.length && w[o.c[0][0]] === -1)) { if (g === 'id') continue; return null; }
      if (o.c.length) { w[q] ^= w[o.c[0][0]]; continue; }
      if (g === 'h' || g === 'sx') { const v = nv++; if (nv > 30) return null; born[v] = P.length; w[q] = 1 << v; }
      else if (g === 'rx' || g === 'ry') return null;
      else { const a = { t: 1, tdg: -1, p: o.a / (Math.PI / 4), rz: o.a / (Math.PI / 4) }[g]; if (a != null) { const k = Math.round(a); if (Math.abs(a - k) > 1e-9) return null; if (k & 1) P.push(w[q]); } }
    }
    const h = born.filter((b, v) => v >= n && b > 0 && b < P.length).length; return { T: table(P, nv, ms).length, extra: h };
  }
  root.TOPT = { gadget, optimize, table, dedup, poly }; if (typeof module !== 'undefined') module.exports = root.TOPT;
})(typeof self !== 'undefined' ? self : globalThis);
