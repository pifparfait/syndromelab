// Códigos CSS que no se dejan emparejar: bicicleta bivariante, color y teseracto. Decodificador BP + OSD.
(function (root) {
  'use strict';
  const tr = root.tr || require('./i18n.js').tr, Q = root.QEC || require('./qec.js');
  const BB = { bb18: [3, 3, 4, 4, [[1, 0], [0, 0], [0, 2]], [[0, 1], [0, 0], [2, 0]]], bb72: [6, 6, 12, 6, [[3, 0], [0, 1], [0, 2]], [[0, 3], [1, 0], [2, 0]]], bb144: [12, 6, 12, 12, [[3, 0], [0, 1], [0, 2]], [[0, 3], [1, 0], [2, 0]]] };
  const SX = [-1, 1, 4, 3, 5, 0, 2], SZ = [3, 5, 0, 1, 2, 4, -1]; // orden de las CNOT de Bravyi et al., Nature 627, 778 (2024)

  // ---------- álgebra en F2 con BigInt ----------
  const mask = q => q.reduce((a, i) => a ^ 1n << BigInt(i), 0n), list = (v, n) => { const o = []; for (let i = 0; i < n; i++) if (v >> BigInt(i) & 1n) o.push(i); return o; };
  const par = v => { let k = 0; while (v) { v &= v - 1n; k ^= 1; } return k; }, wt = v => { let k = 0; while (v) { v &= v - 1n; k++; } return k; };
  const low = v => v & -v;
  function span() { const B = []; return { red(v) { for (const [p, b] of B) if (v & p) v ^= b; return v; }, add(v) { v = this.red(v); if (!v) return false; const p = low(v); for (const e of B) if (e[1] & p) e[1] ^= v; B.push([p, v]); return true; }, B }; }
  function kernel(rows, n) { const S = span(); rows.forEach(r => S.add(r)); const piv = new Map(S.B.map(([p, b]) => [p, b])), o = []; for (let i = 0; i < n; i++) { const f = 1n << BigInt(i); if (piv.has(f)) continue; let v = f; for (const [p, b] of S.B) if (b & f) v |= p; o.push(v); } return o; }
  function logicals(checks, n) { // k parejas X̄, Z̄ con X̄i y Z̄j anticonmutando solo si i = j
    const rows = t => checks.filter(c => c.t === t).map(c => mask(c.q)), quot = (a, b) => { const S = span(); rows(a).forEach(r => S.add(r)); return kernel(rows(b), n).filter(v => S.add(v)); };
    const X = quot('X', 'Z'); let Z = quot('Z', 'X'); const lx = [], lz = [];
    X.forEach((x0, i) => { let x = x0; lx.forEach((a, j) => { if (par(x & lz[j])) x ^= a; }); const j = Z.findIndex(z => par(x & z)), z = Z[j]; Z = Z.filter((_, m) => m !== j).map(v => par(v & x) ? v ^ z : v); lx.forEach((a, m) => { if (par(a & z)) lx[m] ^= x; }); lx.push(x); lz.push(z); });
    return [lx, lz].map(L => L.map(v => list(v, n)));
  }

  // ---------- los códigos ----------
  function bicycle(key) {
    const [l, m, k, d, A, B] = BB[key], N = l * m, data = [], checks = [], at = (i, j) => ((i % l + l) % l) * m + (j % m + m) % m;
    for (let s = 0; s < 2; s++) for (let i = 0; i < l; i++) for (let j = 0; j < m; j++) data.push([2 * i + 1.5 - s, 2 * j + .5 + s]);
    for (const t of ['X', 'Z']) for (let i = 0; i < l; i++) for (let j = 0; j < m; j++) {
      const nb = t === 'X' ? [...A.map(([a, b]) => at(i + a, j + b)), ...B.map(([a, b]) => N + at(i + a, j + b))] : [...B.map(([a, b]) => at(i - a, j - b)), ...A.map(([a, b]) => N + at(i - a, j - b))];
      checks.push({ t, x: 2 * i + (t === 'X' ? .5 : 1.5), y: 2 * j + (t === 'X' ? .5 : 1.5), order: (t === 'X' ? SX : SZ).map(s => s < 0 ? -1 : nb[s]), q: nb });
    }
    return { fam: 'bb', l, m, n: 2 * N, k, d, W: 2 * l, H: 2 * m, data, checks };
  }
  function colour(d) { // teselado hexagonal en un triángulo; cada cara es a la vez un control X y uno Z
    const R = 3 * (d - 1) / 2, id = new Map(), data = [], faces = [], h = .9, P = (r, c) => [R / 2 + c - r / 2 + .7, r * h + .7], D6 = [[-1, -1], [-1, 0], [0, 1], [1, 1], [1, 0], [0, -1]];
    for (let r = 0; r <= R; r++) for (let c = 0; c <= r; c++) if ((r + c) % 3 === 1) faces.push([r, c]); else { id.set(r + ',' + c, data.length); data.push(P(r, c)); }
    const checks = ['X', 'Z'].flatMap((t, s) => faces.map(([r, c]) => { const o = D6.map(([a, b]) => { const v = id.get((r + a) + ',' + (c + b)); return v == null ? -1 : v; }), no = Array(6).fill(-1), [x, y] = P(r, c); return { t, x, y, col: r % 3, order: s ? no.concat(o) : o.concat(no), q: o.filter(v => v >= 0) }; }));
    return { fam: 'color', n: data.length, k: 1, d, W: R + 1.4, H: R * h + 1.4, data, checks };
  }
  function tesseract() {
    const all = Array.from({ length: 16 }, (_, i) => i), sets = [all, ...[0, 1, 2, 3].map(b => all.filter(v => v >> b & 1))], data = all.map(i => [i % 4 + .5, (i >> 2) + .5]);
    return { fam: 'tess', n: 16, k: 6, d: 4, W: 4, H: 4, data, checks: ['X', 'Z'].flatMap(t => sets.map(q => ({ t, x: 0, y: 0, q, order: [] }))) };
  }
  const memo = new Map();
  function netCode(key) { // bb18, bb72, bb144, color3, color5…, tess
    if (!memo.has(key)) { const c = key === 'tess' ? tesseract() : key.startsWith('color') ? colour(+key.slice(5)) : bicycle(key); [c.LXs, c.LZs] = logicals(c.checks, c.n); c.LX = c.LXs[0]; c.LZ = c.LZs[0]; c.kind = key; c.net = true; memo.set(key, c); }
    return memo.get(key);
  }
  const isNet = k => /^(bb|color|tess)/.test(k);

  // ---------- mecanismos de error ----------
  // Cada gráfico lleva columnas: los detectores que enciende un fallo y los lógicos que cambia.
  function netModel(key, noise) {
    const code = netCode(key), graphs = [], locs = [], mk = N => { const g = { N, cols: [], ix: new Map() }; graphs.push(g); return g; };
    const col = (g, det, obs) => { if (!det.length) { if (obs) throw new Error(tr`undetectable logical error`); return -1; } det = det.slice().sort((a, b) => a - b); const id = det.join() + '|' + obs; let e = g.ix.get(id); if (e == null) { g.ix.set(id, e = g.cols.length); g.cols.push({ det, obs, mult: new Map() }); } return e; };
    const no = [], cnt = { X: 0, Z: 0 }; code.checks.forEach((c, i) => { no[i] = cnt[c.t]++; }); const nz = cnt.Z, touch = (t, q) => code.checks.flatMap((c, i) => c.t === t && c.q.includes(q) ? [no[i]] : []), ob = (L, q) => L.reduce((a, s, i) => a | (s.includes(q) ? 1 << i : 0), 0);
    if (noise === 'flip' || noise === 'depol') {
      const g = mk(nz), h = noise === 'depol' ? mk(cnt.X) : null;
      for (let q = 0; q < code.n; q++) { const ex = col(g, touch('Z', q), ob(code.LZs, q)), ez = h ? col(h, touch('X', q), ob(code.LXs, q)) : -1; locs.push(h ? [[ex, -1], [ex, ez], [-1, ez]] : [[ex]]); }
    } else if (noise === 'pheno') {
      const g = mk(nz * (code.d + 1));
      for (let r = 0; r < code.d; r++) { for (let q = 0; q < code.n; q++) locs.push([[col(g, touch('Z', q).map(c => c + r * nz), ob(code.LZs, q))]]); for (let c = 0; c < nz; c++) locs.push([[col(g, [c + r * nz, c + (r + 1) * nz], 0)]]); }
    } else {
      if (code.fam === 'tess') throw new Error(tr`The tesseract code is only available with noise on the data or on data and measurements`);
      const C = Q.memoryCircuit(code, code.d), Zd = C.dets.filter(x => x.t === 'Z'), g = mk(Zd.length), F = Zd.length, md = Array.from({ length: C.nm }, () => []);
      Zd.forEach((x, i) => x.m.forEach(m => md[m].push(i))); C.obsL.forEach((o, j) => o.forEach(m => md[m].push(F + j)));
      const tot = code.n + code.checks.length, xs = Array.from({ length: tot }, () => []), zs = xs.map(() => []), sx = (a, b) => { const o = a.filter(v => !b.includes(v)); for (const v of b) if (!a.includes(v)) o.push(v); return o; };
      const put = s => col(g, s.filter(v => v < F), s.reduce((a, v) => v >= F ? a | 1 << v - F : a, 0)), push = o => { if (o.some(v => v[0] >= 0)) locs.push(o); };
      for (let i = C.ops.length - 1; i >= 0; i--) {
        const [n, t, m0] = C.ops[i];
        if (n === 'M' || n === 'MR') t.forEach((q, j) => { xs[q] = md[m0 + j].slice(); zs[q] = []; }); else if (n === 'R') t.forEach(q => { xs[q] = []; zs[q] = []; });
        else if (n === 'H') t.forEach(q => { [xs[q], zs[q]] = [zs[q], xs[q]]; });
        else if (n === 'CX') for (let j = t.length - 2; j >= 0; j -= 2) { const c = t[j], u = t[j + 1]; xs[c] = sx(xs[c], xs[u]); zs[u] = sx(zs[u], zs[c]); }
        else if (n === 'X_ERROR') t.forEach(q => push([[put(xs[q])]]));
        else if (n === 'DEPOLARIZE1') t.forEach(q => push([xs[q], sx(xs[q], zs[q]), zs[q]].map(s => [put(s)])));
        else for (let j = 0; j < t.length; j += 2) { const P = q => [[], xs[q], sx(xs[q], zs[q]), zs[q]], a = P(t[j]), b = P(t[j + 1]), o = []; for (let u = 0; u < 4; u++) for (let v = 0; v < 4; v++) if (u || v) o.push([put(sx(a[u], b[v]))]); push(o); }
      }
    }
    for (const L of locs) graphs.forEach((g, gi) => { const s = new Map(); for (const o of L) if (o[gi] >= 0) s.set(o[gi], (s.get(o[gi]) || 0) + 1 / L.length); s.forEach((f, e) => { const M = g.cols[e].mult; f = +f.toFixed(9); M.set(f, (M.get(f) || 0) + 1); }); });
    graphs.forEach(compile); return { code, graphs, locs };
  }
  function compile(g) { // matriz por filas para BP
    const rows = Array.from({ length: g.N }, () => []); g.cols.forEach((c, j) => c.det.forEach(r => rows[r].push(j)));
    g.start = new Int32Array(g.N + 1); rows.forEach((r, i) => { g.start[i + 1] = g.start[i] + r.length; }); g.to = Int32Array.from(rows.flat()); g.n = g.cols.length;
    g.R = new Float64Array(g.to.length); g.L = new Float64Array(g.n); g.T = new Float64Array(Math.max(...rows.map(r => r.length), 1)); g.par = new Uint8Array(g.N); g.syn = new Uint8Array(g.N); g.W = g.N + 31 >> 5;
  }
  function weighNet(g, p) { g.L0 = Float64Array.from(g.cols, c => { let s = 1; c.mult.forEach((k, f) => { s *= Math.pow(1 - 2 * p * f, k); }); const q = Math.min(.49999, (1 - s) / 2); return Math.log((1 - q) / q); }); }

  // ---------- BP (mínimo-suma por capas) y, si no converge, OSD de orden 0 ----------
  function bposd(g, def, out) { // def: detectores encendidos; devuelve los lógicos que cambia la corrección
    if (!def.length) return 0; const { N, n, start, to, R, L, T, par: P, syn } = g; syn.fill(0); for (const d of def) syn[d] = 1; R.fill(0); L.set(g.L0);
    for (let it = 0; it < 30; it++) {
      for (let r = 0; r < N; r++) {
        const a = start[r], b = start[r + 1]; let m1 = Infinity, m2 = Infinity, at = -1, sg = syn[r];
        for (let e = a; e < b; e++) { const q = L[to[e]] - R[e], v = Math.abs(q); T[e - a] = q; if (q < 0) sg ^= 1; if (v < m1) { m2 = m1; m1 = v; at = e; } else if (v < m2) m2 = v; }
        if (m2 === Infinity) m2 = 50; for (let e = a; e < b; e++) { const q = T[e - a], v = .75 * Math.min(50, e === at ? m2 : m1), x = (q < 0 ? 1 : 0) ^ sg ? -v : v; R[e] = x; L[to[e]] = q + x; }
      }
      let ok = true; for (let r = 0; r < N && ok; r++) { let s = syn[r]; for (let e = start[r]; e < start[r + 1]; e++) if (L[to[e]] < 0) s ^= 1; if (s) ok = false; }
      if (ok) { let o = 0; for (let j = 0; j < n; j++) if (L[j] < 0) { o ^= g.cols[j].obs; if (out) out.push(j); } return o; }
    }
    return osd(g, def, out);
  }
  function osd(g, def, out) { // columnas de más a menos probable hasta generar el síndrome
    const W = g.W, ord = Array.from({ length: g.n }, (_, i) => i).sort((a, b) => g.L[a] - g.L[b]), V = [], C = [], piv = [], use = [], s = new Int32Array(W), sc = new Int32Array(W); let left = def.length; for (const d of def) s[d >> 5] |= 1 << (d & 31);
    for (const j of ord) {
      const v = new Int32Array(W), c = new Int32Array(W), r = use.length; for (const d of g.cols[j].det) v[d >> 5] |= 1 << (d & 31);
      for (let i = 0; i < r; i++) if (v[piv[i] >> 5] >>> (piv[i] & 31) & 1) { const a = V[i], b = C[i]; for (let w = 0; w < W; w++) { v[w] ^= a[w]; c[w] ^= b[w]; } }
      let p = -1; for (let w = 0; w < W; w++) if (v[w]) { p = w * 32 + 31 - Math.clz32(v[w] & -v[w]); break; } if (p < 0) continue;
      c[r >> 5] |= 1 << (r & 31); V.push(v); C.push(c); piv.push(p); use.push(j);
      if (s[p >> 5] >>> (p & 31) & 1) { left = 0; for (let w = 0; w < W; w++) { s[w] ^= v[w]; sc[w] ^= c[w]; left |= s[w]; } if (!left) break; }
    }
    let o = 0; for (let i = 0; i < use.length; i++) if (sc[i >> 5] >>> (i & 31) & 1) { o ^= g.cols[use[i]].obs; if (out) out.push(use[i]); } return o;
  }
  function netSampler(key, noise) { // f(p, disparos, rnd) → memorias en las que falla algún qubit lógico
    const M = netModel(key, noise), flip = M.graphs.map(g => new Uint8Array(g.N)), tch = M.graphs.map(() => []), ob = M.graphs.map(() => 0); let at = null;
    return (p, shots, rnd) => {
      if (at !== p) { M.graphs.forEach(g => weighNet(g, p)); at = p; } const q = Math.log(1 - p), L = M.locs, nl = L.length; let fails = 0;
      for (let s = 0; s < shots; s++) {
        ob.fill(0); for (let i = Math.floor(Math.log(1 - rnd()) / q); i < nl; i += 1 + Math.floor(Math.log(1 - rnd()) / q)) { const o = L[i][L[i].length > 1 ? Math.floor(rnd() * L[i].length) : 0]; for (let gi = 0; gi < o.length; gi++) if (o[gi] >= 0) { const c = M.graphs[gi].cols[o[gi]]; ob[gi] ^= c.obs; for (const d of c.det) { flip[gi][d] ^= 1; tch[gi].push(d); } } }
        let bad = false; for (let gi = 0; gi < ob.length; gi++) { const def = []; for (const v of tch[gi]) if (flip[gi][v]) { flip[gi][v] = 0; def.push(v); } tch[gi].length = 0; if (!bad && bposd(M.graphs[gi], def) !== ob[gi]) bad = true; }
        if (bad) fails++;
      }
      return fails;
    };
  }
  const api = { BB, netCode, isNet, netModel, weighNet, bposd, netSampler, perQubit: (P, k) => k === 1 ? P : -Math.expm1(Math.log1p(-Math.min(P, 1 - 1e-12)) / k) };
  root.NET = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
