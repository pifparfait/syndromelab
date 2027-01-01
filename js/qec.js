// Corrección de errores: códigos, grafos de detectores, decodificadores y Monte Carlo.
(function (root) {
  'use strict';
  const tr = root.tr || require('./i18n.js').tr;
  const pop = x => { let k = 0; while (x) { x &= x - 1; k++; } return k; };
  const par = x => pop(x) & 1;

  // =============== códigos estabilizadores pequeños (máscaras de bits x, z) ===============
  function parsePauli(s) { let x = 0, z = 0; [...s].forEach((c, i) => { if (c === 'X' || c === 'Y') x |= 1 << i; if (c === 'Z' || c === 'Y') z |= 1 << i; }); return { x, z }; }
  const pauliStr = (p, n) => Array.from({ length: n }, (_, i) => 'IXZY'[(p.x >> i & 1) + 2 * (p.z >> i & 1)]).join('');
  const anti = (a, b) => par(a.x & b.z) ^ par(a.z & b.x);
  const xor = (a, b) => ({ x: a.x ^ b.x, z: a.z ^ b.z });
  function reducer(n) { // base de F2^{2n} para saber si un operador es producto de los guardados
    const rows = [];
    const red = p => { let v = { x: p.x, z: p.z }; for (const r of rows) if (r.inX ? v.x >> r.b & 1 : v.z >> r.b & 1) v = xor(v, r.p); return v; };
    return { red, add(p) { const v = red(p); if (!v.x && !v.z) return false; const inX = !!v.x, b = 31 - Math.clz32(inX ? v.x : v.z); for (const r of rows) if (inX ? r.p.x >> b & 1 : r.p.z >> b & 1) r.p = xor(r.p, v); rows.push({ p: v, inX, b }); return true; }, get size() { return rows.length; } };
  }
  function buildCode(name, strs) {
    const n = strs[0].length;
    if (n > 16) throw new Error(tr`Your own code can have 16 qubits at most`);
    strs.forEach((s, i) => { if (!/^[IXYZ]+$/.test(s)) throw new Error(tr`Row ${i + 1} has letters other than I, X, Y, Z`); if (s.length !== n) throw new Error(tr`Row ${i + 1} is not as long as the first one`); });
    const st = strs.map(parsePauli);
    for (let i = 0; i < st.length; i++) for (let j = 0; j < i; j++) if (anti(st[i], st[j])) throw new Error(tr`Rows ${j + 1} and ${i + 1} do not commute, so they do not form a code`);
    const S = reducer(n); st.forEach((p, i) => { if (!S.add(p)) throw new Error(tr`Row ${i + 1} is a product of earlier ones: remove it`); });
    const k = n - st.length; if (k < 1) throw new Error(tr`No logical qubit is left (k = 0): there are too many stabilizers`);
    // normalizador: solución de anti(p, s_i) = 0
    let basis = []; for (let i = 0; i < n; i++) basis.push({ x: 1 << i, z: 0 }, { x: 0, z: 1 << i });
    for (const s of st) { const j = basis.findIndex(b => anti(b, s)); if (j < 0) continue; const b0 = basis[j]; basis = basis.filter((_, i) => i !== j).map(b => anti(b, s) ? xor(b, b0) : b); }
    const T = reducer(n); st.forEach(p => T.add(p)); let L = basis.filter(b => T.add(b));
    const lx = [], lz = []; // Gram-Schmidt simpléctico
    while (L.length) { const a = L.shift(), j = L.findIndex(b => anti(a, b)), b = L.splice(j, 1)[0]; if (!a.x && !b.z) { lx.push(b); lz.push(a); } else { lx.push(a); lz.push(b); } L = L.map(c => { let d = c; if (anti(c, b)) d = xor(d, a); if (anti(c, a)) d = xor(d, b); return d; }); }
    // representantes de menor peso cuando es barato
    const syn = p => { let s = 0; for (let i = 0; i < st.length; i++) if (anti(p, st[i])) s |= 1 << i; return s; };
    const lead = p => { let v = 0; for (let i = 0; i < k; i++) { if (anti(p, lz[i])) v |= 1 << 2 * i; if (anti(p, lx[i])) v |= 2 << 2 * i; } return v; };
    // tabla: para cada síndrome, un error de peso mínimo; de paso, la distancia
    const table = new Array(1 << st.length).fill(null); let left = table.length, dist = 0, minL = null;
    const visit = (p, w) => { const s = syn(p); if (!table[s]) { table[s] = p; left--; } if (!s && !dist && w && lead(p)) { dist = w; minL = p; } };
    const rec = (from, w, p, W) => { if (!w) return visit(p, W); for (let i = from; i <= n - w; i++) for (const [a, b] of [[1, 0], [0, 1], [1, 1]]) rec(i + 1, w - 1, { x: p.x | a << i, z: p.z | b << i }, W); };
    let w = 0; const cap = n > 12 ? 4 : n;
    for (; w <= n && (left || !dist) && w <= cap; w++) rec(0, w, { x: 0, z: 0 }, w);
    if (left) { // completar con combinaciones lineales (peso no necesariamente mínimo)
      const one = []; for (let i = 0; i < st.length; i++) one[i] = null;
      let R = []; for (let i = 0; i < n; i++) R.push({ x: 1 << i, z: 0 }, { x: 0, z: 1 << i }); R = R.map(p => [syn(p), p]);
      for (let i = 0; i < st.length; i++) { const j = R.findIndex(r => r[0] >> i & 1), P = R[j]; R = R.filter((_, m) => m !== j).map(r => r[0] >> i & 1 ? [r[0] ^ P[0], xor(r[1], P[1])] : r); for (let m = 0; m < i; m++) if (one[m][0] >> i & 1) one[m] = [one[m][0] ^ P[0], xor(one[m][1], P[1])]; one[i] = P; }
      for (let s = 0; s < table.length; s++) if (!table[s]) { let p = { x: 0, z: 0 }; for (let i = 0; i < st.length; i++) if (s >> i & 1) p = xor(p, one[i][1]); table[s] = p; }
    }
    return { name, n, k, d: dist, dMin: dist ? null : cap + 1, st, strs, lx, lz, minL, syn, lead, table, inStab: p => !syn(p) && !lead(p) };
  }
  const RM15 = (() => { // Reed-Muller cuántico [[15,1,3]]: X de peso 8; Z de peso 8 y de peso 4
    const f = (g, P) => Array.from({ length: 15 }, (_, i) => g(i + 1) ? P : 'I').join(''), r = [];
    for (let a = 0; a < 4; a++) r.push(f(v => v >> a & 1, 'X'));
    for (let a = 0; a < 4; a++) r.push(f(v => v >> a & 1, 'Z'));
    for (let a = 0; a < 4; a++) for (let b = 0; b < a; b++) r.push(f(v => (v >> a & 1) && (v >> b & 1), 'Z'));
    return r;
  })();
  const SMALL = {
    five: ['Five qubits', ['XZZXI', 'IXZZX', 'XIXZZ', 'ZXIXZ'], 'The smallest code that corrects any one-qubit error.'],
    steane: ['Steane', ['XXXXIII', 'IXXIXXI', 'IIXXIXX', 'ZZZZIII', 'IZZIZZI', 'IIZZIZZ'], 'Distance-3 colour code: Clifford gates are transversal.'],
    shor: ['Shor', ['ZZIIIIIII', 'IZZIIIIII', 'IIIZZIIII', 'IIIIZZIII', 'IIIIIIZZI', 'IIIIIIIZZ', 'XXXXXXIII', 'IIIXXXXXX'], 'The first one (1995): phase repetition on top of bit repetition.'],
    det4: ['4-qubit detection', ['XXXX', 'ZZZZ'], 'Distance 2: detects an error but cannot locate it. Stores two logical qubits. It is the smallest of the iceberg codes that Quantinuum uses.'],
    tess: ['Tesseract', [[...Array(16).keys()], ...[0, 1, 2, 3].map(b => [...Array(16).keys()].filter(v => v >> b & 1))].flatMap((q, _, a) => [q]).map(q => Array.from({ length: 16 }, (_, i) => q.includes(i) ? 'X' : 'I').join('')).flatMap((s, _, a) => s === a[0] ? a.concat(a.map(v => v.replace(/X/g, 'Z'))) : []), 'Six logical qubits in 16, used by Microsoft and Quantinuum on trapped ions. Corrects one error and detects two.'],
    rm15: ['Reed-Muller', RM15, 'Has a transversal T gate; used to distil magic states.'],
  };

  // =============== código de superficie rotado y de repetición ===============
  function surface(d) {
    const data = [], id = new Map(), checks = [];
    for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) { id.set((2 * x + 1) + ',' + (2 * y + 1), data.length); data.push([2 * x + 1, 2 * y + 1]); }
    const at = (x, y) => { const v = id.get(x + ',' + y); return v == null ? -1 : v; };
    for (let x = 0; x <= d; x++) for (let y = 0; y <= d; y++) {
      const ex = x === 0 || x === d, ey = y === 0 || y === d, odd = (x + y) % 2 === 1;
      if (ex && odd) continue; if (ey && !odd) continue;
      const X = 2 * x, Y = 2 * y, o = odd ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : [[1, 1], [1, -1], [-1, 1], [-1, -1]];
      const order = o.map(([a, b]) => at(X + a, Y + b));
      checks.push({ t: odd ? 'X' : 'Z', x: X, y: Y, order, q: order.filter(v => v >= 0) });
    }
    return { kind: 'surface', d, n: d * d, data, checks, LZ: data.map((_, i) => i).filter(i => data[i][1] === 1), LX: data.map((_, i) => i).filter(i => data[i][0] === 1) };
  }
  function repetition(d) {
    const data = Array.from({ length: d }, (_, i) => [2 * i + 1, 1]), checks = [];
    for (let i = 0; i < d - 1; i++) checks.push({ t: 'Z', x: 2 * i + 2, y: 1, order: [i, i + 1], q: [i, i + 1] });
    return { kind: 'repetition', d, n: d, data, checks, LZ: [0], LX: data.map((_, i) => i) };
  }
  const makeCode = (kind, d) => kind === 'surface' ? surface(d) : repetition(d);

  // =============== circuito de memoria con ruido (mismo modelo que los circuitos de Stim) ===============
  function memoryCircuit(code, rounds) {
    const ops = [], A = code.checks.map((_, i) => code.n + i), D = code.data.map((_, i) => i), xa = A.filter((_, i) => code.checks[i].t === 'X');
    const L = code.net ? code.checks[0].order.length : code.kind === 'surface' ? 4 : 2; let m = 0; const last = [], dets = [];
    const o = (n, t) => { if (t.length) ops.push([n, t]); };
    o('R', D.concat(A)); o('X_ERROR', D.concat(A));
    for (let r = 0; r < rounds; r++) {
      o('DEPOLARIZE1', D); o('H', xa); o('DEPOLARIZE1', xa);
      for (let l = 0; l < L; l++) {
        const cx = []; code.checks.forEach((c, i) => { const q = c.order[l]; if (q >= 0) c.t === 'X' ? cx.push(A[i], q) : cx.push(q, A[i]); });
        o('CX', cx); o('DEPOLARIZE2', cx);
      }
      o('H', xa); o('DEPOLARIZE1', xa); o('X_ERROR', A); ops.push(['MR', A, m]); o('X_ERROR', A);
      code.checks.forEach((c, i) => { if (r) dets.push({ t: c.t, r, i, m: [m + i, last[i]] }); else if (c.t === 'Z') dets.push({ t: 'Z', r, i, m: [m + i] }); last[i] = m + i; });
      m += A.length;
    }
    o('X_ERROR', D); ops.push(['M', D, m]);
    code.checks.forEach((c, i) => { if (c.t === 'Z') dets.push({ t: 'Z', r: rounds, i, m: [last[i], ...c.q.map(q => m + q)] }); });
    return { ops, dets, obs: code.LZ.map(q => m + q), obsL: (code.LZs || [code.LZ]).map(l => l.map(q => m + q)), nm: m + D.length };
  }
  function toStim(code, rounds, p) {
    const C = memoryCircuit(code, rounds), out = [];
    code.data.forEach((c, i) => out.push(`QUBIT_COORDS(${c}) ${i}`)); code.checks.forEach((c, i) => out.push(`QUBIT_COORDS(${c.x}, ${c.y}) ${code.n + i}`));
    let done = 0; const upTo = m => { while (done < C.dets.length && Math.max(...C.dets[done].m) < m) { const d = C.dets[done++], c = code.checks[d.i]; out.push(`DETECTOR(${c.x}, ${c.y}, ${d.r}) ` + d.m.map(v => `rec[${v - m}]`).join(' ')); } };
    let nxt = null;
    for (const [n, t, m0] of C.ops) {
      out.push((/ERROR|DEPOL/.test(n) ? `${n}(${p})` : n) + ' ' + t.join(' '));
      if (m0 != null) { nxt = m0 + t.length; upTo(nxt); }
      if (n !== 'M' && n !== 'MR' && /CX|H/.test(n)) out.push('TICK');
    }
    C.obsL.forEach((o, i) => out.push(`OBSERVABLE_INCLUDE(${i}) ` + o.map(v => `rec[${v - C.nm}]`).join(' ')));
    return out.join('\n');
  }

  // =============== modelo de errores → grafo de detectores ===============
  // Cada fuente de ruido (probabilidad p) elige uno de m resultados; cada resultado voltea aristas de uno o dos grafos.
  function buildModel(kind, d, noise) {
    const code = makeCode(kind, d), graphs = [], locs = [];
    const mkG = N => { const g = { N, edges: [], ix: new Map() }; graphs.push(g); return g; };
    const edge = (g, set) => { // set: detectores (y -1 si cambia el observable)
      const obs = set.includes(-1) ? 1 : 0, v = set.filter(x => x >= 0).sort((a, b) => a - b);
      if (!v.length) { if (obs) throw new Error(tr`undetectable logical error`); return -1; }
      if (v.length > 2) throw new Error(tr`mechanism with more than two detectors`);
      const a = v[0], b = v.length > 1 ? v[1] : g.N, key = a + ',' + b + ',' + obs; let e = g.ix.get(key);
      if (e == null) { e = g.edges.length; g.ix.set(key, e); g.edges.push({ a, b, obs, mult: new Map() }); } return e;
    };
    const X = [], ids = { X: [], Z: [] }; code.checks.forEach((c, i) => { X[i] = ids[c.t].length; ids[c.t].push(i); });
    const touch = (t, q) => code.checks.flatMap((c, i) => c.t === t && c.q.includes(q) ? [X[i]] : []);
    if (noise === 'flip' || noise === 'depol') {
      const g = mkG(ids.Z.length), h = noise === 'depol' && kind === 'surface' ? mkG(ids.X.length) : null;
      for (let q = 0; q < code.n; q++) {
        const ex = edge(g, touch('Z', q).concat(code.LZ.includes(q) ? [-1] : [])), ez = h ? edge(h, touch('X', q).concat(code.LX.includes(q) ? [-1] : [])) : -1;
        locs.push(noise === 'flip' ? [[ex]] : [[ex], [ex, ez], [-1, ez]]); // X, Y, Z
      }
    } else if (noise === 'pheno') {
      const nz = ids.Z.length, g = mkG(nz * (d + 1));
      for (let r = 0; r < d; r++) {
        for (let q = 0; q < code.n; q++) locs.push([[edge(g, touch('Z', q).map(c => c + r * nz).concat(code.LZ.includes(q) ? [-1] : []))]]);
        for (let c = 0; c < nz; c++) locs.push([[edge(g, [c + r * nz, c + (r + 1) * nz])]]);
      }
    } else { // circuito: propaga sensibilidades hacia atrás en el tiempo
      const C = memoryCircuit(code, d), Zd = C.dets.filter(x => x.t === 'Z'), g = mkG(Zd.length), mdet = Array.from({ length: C.nm }, () => []);
      Zd.forEach((x, i) => { x.m.forEach(m => mdet[m].push(i)); }); C.obs.forEach(m => mdet[m].push(-1));
      const tot = code.n + code.checks.length, xs = Array.from({ length: tot }, () => []), zs = xs.map(() => []);
      const sx = (a, b) => { const o = a.filter(v => !b.includes(v)); for (const v of b) if (!a.includes(v)) o.push(v); return o; };
      for (let k = C.ops.length - 1; k >= 0; k--) {
        const [n, t, m0] = C.ops[k];
        if (n === 'M') t.forEach((q, i) => { xs[q] = mdet[m0 + i].slice(); zs[q] = []; });
        else if (n === 'MR') t.forEach((q, i) => { xs[q] = mdet[m0 + i].slice(); zs[q] = []; });
        else if (n === 'R') t.forEach(q => { xs[q] = []; zs[q] = []; });
        else if (n === 'H') t.forEach(q => { [xs[q], zs[q]] = [zs[q], xs[q]]; });
        else if (n === 'CX') for (let i = t.length - 2; i >= 0; i -= 2) { const c = t[i], u = t[i + 1]; xs[c] = sx(xs[c], xs[u]); zs[u] = sx(zs[u], zs[c]); }
        else if (n === 'X_ERROR') t.forEach(q => { const e = edge(g, xs[q]); if (e >= 0) locs.push([[e]]); });
        else if (n === 'DEPOLARIZE1') t.forEach(q => { const o = [xs[q], sx(xs[q], zs[q]), zs[q]].map(s => [edge(g, s)]); if (o.some(v => v[0] >= 0)) locs.push(o); });
        else for (let i = 0; i < t.length; i += 2) {
          const P = q => [[], xs[q], sx(xs[q], zs[q]), zs[q]], a = P(t[i]), b = P(t[i + 1]), o = [];
          for (let u = 0; u < 4; u++) for (let v = 0; v < 4; v++) if (u || v) o.push([edge(g, sx(a[u], b[v]))]);
          if (o.some(v => v[0] >= 0)) locs.push(o);
        }
      }
    }
    for (const L of locs) { const seen = graphs.map(() => new Map()); for (const o of L) o.forEach((e, gi) => { if (e >= 0) seen[gi].set(e, (seen[gi].get(e) || 0) + 1 / L.length); }); seen.forEach((m, gi) => m.forEach((f, e) => { const M = graphs[gi].edges[e].mult; f = +f.toFixed(9); M.set(f, (M.get(f) || 0) + 1); })); }
    return { code, graphs, locs };
  }
  function weigh(g, p) { // peso ln((1-q)/q) de cada arista, en enteros pares
    g.w = g.edges.map(e => { let s = 1; e.mult.forEach((k, f) => { s *= Math.pow(1 - 2 * p * f, k); }); const q = Math.min(.49999, (1 - s) / 2); return Math.max(2, 2 * Math.round(Math.log((1 - q) / q) * 500)); });
    g.adj = Array.from({ length: g.N + 1 }, () => []); g.edges.forEach((e, i) => { g.adj[e.a].push([e.b, i]); g.adj[e.b].push([e.a, i]); });
    g.rows = []; const mn = Math.min(...g.w); g.uw = g.w.map(w => Math.max(1, Math.round(4 * w / mn)));
    return g;
  }

  // =============== emparejamiento perfecto de peso mínimo (blossom, O(n³)) ===============
  const B = (() => {
    let M = 0, U, V, W, lab, match, slack, st, pa, S, vis, ff, fl, n, nx, q, stamp = 0;
    const alloc = m => { M = m; U = new Int32Array(M * M); V = new Int32Array(M * M); W = new Int32Array(M * M); ff = new Int32Array(M * M); [lab, match, slack, st, pa, S, vis] = Array.from({ length: 7 }, () => new Int32Array(M)); };
    const ed = (a, b) => { const k = a * M + b, u = U[k], v = V[k]; return lab[u] + lab[v] - W[u * M + v] * 2; };
    const upS = (u, x) => { if (!slack[x] || ed(u, x) < ed(slack[x], x)) slack[x] = u; };
    const setS = x => { slack[x] = 0; for (let u = 1; u <= n; u++) if (W[u * M + x] > 0 && st[u] !== x && S[st[u]] === 0) upS(u, x); };
    const push = x => { if (x <= n) q.push(x); else for (const y of fl[x]) push(y); };
    const setSt = (x, b) => { st[x] = b; if (x > n) for (const y of fl[x]) setSt(y, b); };
    const rev = a => { let i = 1, j = a.length - 1; while (i < j) { const t = a[i]; a[i++] = a[j]; a[j--] = t; } };
    const getPr = (b, x) => { const p = fl[b].indexOf(x); if (p % 2) { rev(fl[b]); return fl[b].length - p; } return p; };
    const setM = (u, v) => { const k = u * M + v; match[u] = V[k]; if (u > n) { const x = ff[u * M + U[k]], p = getPr(u, x); for (let i = 0; i < p; i++) setM(fl[u][i], fl[u][i ^ 1]); setM(x, v); fl[u] = fl[u].slice(p).concat(fl[u].slice(0, p)); } };
    const aug = (u, v) => { for (;;) { const x = st[match[u]]; setM(u, v); if (!x) return; setM(x, st[pa[x]]); u = st[pa[x]]; v = x; } };
    const lca = (u, v) => { ++stamp; while (u || v) { if (u) { if (vis[u] === stamp) return u; vis[u] = stamp; u = st[match[u]]; if (u) u = st[pa[u]]; } const t = u; u = v; v = t; } return 0; };
    const addB = (u, l, v) => {
      let b = n + 1; while (b <= nx && st[b]) b++; if (b > nx) nx++;
      lab[b] = 0; S[b] = 0; match[b] = match[l]; const f = [l]; fl[b] = f;
      for (let x = u, y; x !== l; x = st[pa[y]]) { f.push(x, y = st[match[x]]); push(y); } rev(f);
      for (let x = v, y; x !== l; x = st[pa[y]]) { f.push(x, y = st[match[x]]); push(y); }
      setSt(b, b); for (let x = 1; x <= nx; x++) W[b * M + x] = W[x * M + b] = 0; for (let x = 1; x <= n; x++) ff[b * M + x] = 0;
      for (const s of f) {
        for (let x = 1; x <= nx; x++) if (W[b * M + x] === 0 || ed(s, x) < ed(b, x)) { let a = b * M + x, c = s * M + x; U[a] = U[c]; V[a] = V[c]; W[a] = W[c]; a = x * M + b; c = x * M + s; U[a] = U[c]; V[a] = V[c]; W[a] = W[c]; }
        for (let x = 1; x <= n; x++) if (ff[s * M + x]) ff[b * M + x] = s;
      }
      setS(b);
    };
    const expand = b => {
      for (const y of fl[b]) setSt(y, y); const x = ff[b * M + U[b * M + pa[b]]], p = getPr(b, x), f = fl[b];
      for (let i = 0; i < p; i += 2) { const a = f[i], c = f[i + 1]; pa[a] = U[c * M + a]; S[a] = 1; S[c] = 0; slack[a] = 0; setS(c); push(c); }
      S[x] = 1; pa[x] = pa[b]; for (let i = p + 1; i < f.length; i++) { S[f[i]] = -1; setS(f[i]); } st[b] = 0;
    };
    const found = (a, b) => {
      const k = a * M + b, eu = U[k], ev = V[k], u = st[eu], v = st[ev];
      if (S[v] === -1) { pa[v] = eu; S[v] = 1; const y = st[match[v]]; slack[v] = slack[y] = 0; S[y] = 0; push(y); }
      else if (S[v] === 0) { const l = lca(u, v); if (!l) { aug(u, v); aug(v, u); return true; } addB(u, l, v); }
      return false;
    };
    const phase = () => {
      for (let x = 1; x <= nx; x++) { S[x] = -1; slack[x] = 0; } q = [];
      for (let x = 1; x <= nx; x++) if (st[x] === x && !match[x]) { pa[x] = 0; S[x] = 0; push(x); }
      if (!q.length) return false;
      for (;;) {
        for (let h = 0; h < q.length; h++) { const u = q[h]; if (S[st[u]] === 1) continue; for (let v = 1; v <= n; v++) if (W[u * M + v] > 0 && st[u] !== st[v]) { if (ed(u, v) === 0) { if (found(u, v)) return true; } else upS(u, st[v]); } }
        let d = 1e9;
        for (let b = n + 1; b <= nx; b++) if (st[b] === b && S[b] === 1) d = Math.min(d, lab[b] / 2);
        for (let x = 1; x <= nx; x++) if (st[x] === x && slack[x]) { if (S[x] === -1) d = Math.min(d, ed(slack[x], x)); else if (S[x] === 0) d = Math.min(d, ed(slack[x], x) / 2); }
        for (let u = 1; u <= n; u++) { if (S[st[u]] === 0) { if (lab[u] <= d) return false; lab[u] -= d; } else if (S[st[u]] === 1) lab[u] += d; }
        for (let b = n + 1; b <= nx; b++) if (st[b] === b) { if (S[b] === 0) lab[b] += d * 2; else if (S[b] === 1) lab[b] -= d * 2; }
        q = [];
        for (let x = 1; x <= nx; x++) if (st[x] === x && slack[x] && st[slack[x]] !== x && ed(slack[x], x) === 0) if (found(slack[x], x)) return true;
        for (let b = n + 1; b <= nx; b++) if (st[b] === b && S[b] === 1 && lab[b] === 0) expand(b);
      }
    };
    return (k, cost) => { // cost(i,j) entero; devuelve pareja de cada nodo 0..k-1
      if (!k) return []; if (k === 2) return [1, 0];
      if (2 * k + 2 > M) alloc(2 * k + 32); n = nx = k; fl = []; let hi = 0; const cs = [];
      for (let i = 0; i < k; i++) for (let j = 0; j < i; j++) { const c = cost(i, j); cs.push(c); if (c > hi) hi = c; }
      const big = hi * (k + 1) + 2; let z = 0, wm = 0;
      st.fill(0); match.fill(0); vis.fill(0); stamp = 0; lab.fill(0);
      for (let i = 1; i <= k; i++) { st[i] = i; for (let j = 1; j <= k; j++) { const a = i * M + j; U[a] = i; V[a] = j; W[a] = 0; ff[a] = i === j ? i : 0; } }
      for (let i = 1; i <= k; i++) for (let j = 1; j < i; j++) { const w = big - cs[z++]; W[i * M + j] = W[j * M + i] = w; if (w > wm) wm = w; }
      for (let i = 1; i <= k; i++) lab[i] = wm;
      while (phase());
      return Array.from({ length: k }, (_, i) => match[i + 1] - 1);
    };
  })();

  // =============== decodificadores ===============
  function row(g, s) { // Dijkstra desde el nodo s (el borde es el nodo N y no se atraviesa)
    if (g.rows[s]) return g.rows[s];
    const n = g.N + 1, dist = new Int32Array(n).fill(1e8), prev = new Int32Array(n).fill(-1), obs = new Uint8Array(n), heap = [[0, s]]; dist[s] = 0;
    const up = x => { let i = heap.push(x) - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= x[0]) break; heap[i] = heap[p]; i = p; } heap[i] = x; };
    const popH = () => { const r = heap[0], x = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= x[0]) break; heap[i] = heap[c]; i = c; } heap[i] = x; } return r; };
    while (heap.length) { const [d, u] = popH(); if (d > dist[u] || u === g.N) continue; for (const [v, e] of g.adj[u]) { const nd = d + g.w[e]; if (nd < dist[v]) { dist[v] = nd; prev[v] = e; obs[v] = obs[u] ^ g.edges[e].obs; up([nd, v]); } } }
    return g.rows[s] = { dist, prev, obs };
  }
  function path(g, s, t, out) { const r = row(g, s); let v = t; while (v !== s) { const e = r.prev[v]; out.push(e); v = g.edges[e].a === v ? g.edges[e].b : g.edges[e].a; } }
  function mwpm(g, def, edges) { // devuelve la paridad del observable predicha; si se pide, también las aristas
    const k = def.length; if (!k) return 0;
    const R = def.map(s => row(g, s)), N = g.N, K = k + (k & 1);
    const cost = (i, j) => { if (i < j) { const t = i; i = j; j = t; } if (i === k) return R[j].dist[N]; return Math.min(R[i].dist[def[j]], R[i].dist[N] + R[j].dist[N]); };
    const m = B(K, cost); let o = 0;
    for (let i = 0; i < k; i++) {
      const j = m[i]; if (j < i && j >= 0) continue;
      const direct = j < k && R[i].dist[def[j]] <= R[i].dist[N] + R[j].dist[N];
      if (direct) { o ^= R[i].obs[def[j]]; if (edges) path(g, def[i], def[j], edges); }
      else { o ^= R[i].obs[N]; if (edges) path(g, def[i], N, edges); if (j < k) { o ^= R[j].obs[N]; if (edges) path(g, def[j], N, edges); } }
    }
    return o;
  }
  function unionFind(g, def, edges) {
    if (!def.length) return 0;
    const N = g.N, T = N + g.edges.length, P = new Int32Array(T), odd = new Uint8Array(T), bd = new Uint8Array(T), grow = new Int32Array(g.edges.length), mem = new Map(), syn = new Uint8Array(T);
    for (let i = 0; i < T; i++) P[i] = i; for (let i = N; i < T; i++) bd[i] = 1;
    const find = x => { while (P[x] !== x) x = P[x] = P[P[x]]; return x; };
    for (const s of def) { odd[s] = syn[s] = 1; mem.set(s, [s]); }
    const full = [];
    for (;;) {
      const act = [...mem.keys()].filter(r => P[r] === r && odd[r] && !bd[r]); if (!act.length) break;
      const fuse = [];
      for (const r of act) for (const v of mem.get(r)) if (v < N) for (const [, e] of g.adj[v]) if (grow[e] < g.uw[e]) { if (++grow[e] >= g.uw[e]) fuse.push(e); }
      for (const e of fuse) {
        const a = find(g.edges[e].a), y = g.edges[e].b === N ? N + e : g.edges[e].b, b = find(y); if (a === b) continue;
        full.push(e); const ma = mem.get(a) || [a], mb = mem.get(b) || [b], [r, s, mr, ms] = ma.length >= mb.length ? [a, b, ma, mb] : [b, a, mb, ma];
        P[s] = r; odd[r] ^= odd[s]; bd[r] |= bd[s]; for (const v of ms) mr.push(v); mem.set(r, mr); mem.delete(s);
      }
    }
    // pelado: «full» ya es un bosque
    const adj = new Map(), put = (a, b, e) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push([b, e]); };
    for (const e of full) { const a = g.edges[e].a, b = g.edges[e].b === N ? N + e : g.edges[e].b; put(a, b, e); put(b, a, e); }
    const seen = new Set(); let o = 0; const starts = [...adj.keys()].sort((a, b) => b - a); // primero los bordes
    for (const s of starts) {
      if (seen.has(s)) continue; const ord = [[s, -1, -1]]; seen.add(s);
      for (let i = 0; i < ord.length; i++) for (const [v, e] of adj.get(ord[i][0])) if (!seen.has(v)) { seen.add(v); ord.push([v, ord[i][0], e]); }
      for (let i = ord.length - 1; i > 0; i--) { const [v, u, e] = ord[i]; if (syn[v]) { syn[v] = 0; syn[u] ^= 1; o ^= g.edges[e].obs; if (edges) edges.push(e); } }
    }
    return o;
  }

  // =============== emparejamiento correlacionado (ruido despolarizante en los datos) ===============
  // Un error Y enciende los dos grafos: lo que se corrige en uno abarata las mismas aristas en el otro.
  function correlated(M, defs, p, edgesOut) {
    if (!M.pair) { M.pair = M.graphs.map(() => new Map()); M.locs.forEach(l => { const [a, b] = l[1]; if (a >= 0 && b >= 0) { for (const [g, e, f] of [[0, a, b], [1, b, a]]) { if (!M.pair[g].has(e)) M.pair[g].set(e, []); M.pair[g].get(e).push(f); } } }); }
    const cheap = 2, go = (gi, hint) => { const g = M.graphs[gi], es = []; let o; if (!hint.length) o = mwpm(g, defs[gi], es); else { const h = Object.assign({}, g, { w: g.w.slice(), rows: [] }); for (const e of hint) for (const f of M.pair[1 - gi].get(e) || []) h.w[f] = cheap; o = mwpm(h, defs[gi], es); } return [o, es]; };
    const a = go(0, []), b = go(1, a[1]), c = b[1].length ? go(0, b[1]) : a; // ida y vuelta
    if (edgesOut) edgesOut.push(c[1], b[1]); return [c[0], b[0]];
  }

  // =============== códigos pequeños: tasa de error lógico exacta ===============
  // Cuenta los 4^n errores por síndrome, clase lógica, nº de X/Y y nº de Z; con eso cualquier p sale sin muestreo.
  function enumerate(code) {
    const { n, k } = code, r = code.st.length; if (n > 12 || k > 4) throw new Error(tr`The exact calculation reaches 12 physical and 4 logical qubits`);
    const K = 1 << 2 * k, D = n + 1, cnt = new Float64Array((1 << r) * K * D * D), P = [];
    for (let i = 0; i < n; i++) P.push([[1, 0], [1, 1], [0, 1]].map(([x, z]) => { const e = { x: x << i, z: z << i }; return code.syn(e) * K + code.lead(e); }));
    const rec = (i, key, a, b) => { if (i === n) { cnt[(key * D + a) * D + b]++; return; } rec(i + 1, key, a, b); rec(i + 1, key ^ P[i][0], a + 1, b); rec(i + 1, key ^ P[i][1], a + 1, b); rec(i + 1, key ^ P[i][2], a, b + 1); };
    rec(0, 0, 0, 0); return { code, cnt, K, D, r };
  }
  function exactRate(E, p, eta, dec) { // eta = p_Z / (p_X + p_Y); 0,5 es despolarizante
    const { code, cnt, K, D, r } = E, pxy = p / (2 * (1 + eta)), pz = p * eta / (1 + eta), W = new Float64Array(D * D); let ok = 0;
    for (let a = 0; a < D; a++) for (let b = 0; a + b < D; b++) W[a * D + b] = Math.pow(pxy, a) * Math.pow(pz, b) * Math.pow(1 - p, code.n - a - b);
    let fail = 0; const pr = new Float64Array(K);
    for (let s = 0; s < 1 << r; s++) {
      let best = 0; for (let l = 0; l < K; l++) { let t = 0; const o = (s * K + l) * D * D; for (let j = 0; j < D * D; j++) if (cnt[o + j]) t += cnt[o + j] * W[j]; pr[l] = t; if (t > pr[best]) best = l; }
      if (dec === 'mw') best = code.lead(code.table[s]); for (let l = 0; l < K; l++) if (l !== best) fail += pr[l]; // sumar fallos evita restar números casi iguales
    }
    return fail;
  }

  // =============== Monte Carlo ===============
  function sampler(kind, d, noise, decoder) { // devuelve f(p, disparos, rnd) → fallos
    const M = buildModel(kind, d, noise), corr = decoder === 'corr'; if (corr && M.graphs.length < 2) throw new Error(tr`The correlated decoder needs depolarizing noise on the data`);
    const dec = decoder === 'uf' ? unionFind : mwpm; let at = null;
    const flip = M.graphs.map(g => new Uint8Array(g.N)), touched = M.graphs.map(() => []);
    return (p, shots, rnd) => {
      if (at !== p) { M.graphs.forEach(g => weigh(g, p)); at = p; }
      const q = Math.log(1 - p), L = M.locs, nl = L.length, ob = M.graphs.map(() => 0); let fails = 0;
      for (let s = 0; s < shots; s++) {
        ob.fill(0);
        for (let i = Math.floor(Math.log(1 - rnd()) / q); i < nl; i += 1 + Math.floor(Math.log(1 - rnd()) / q)) {
          const o = L[i][L[i].length > 1 ? Math.floor(rnd() * L[i].length) : 0];
          for (let gi = 0; gi < o.length; gi++) if (o[gi] >= 0) { const g = M.graphs[gi], e = g.edges[o[gi]]; ob[gi] ^= e.obs; flip[gi][e.a] ^= 1; touched[gi].push(e.a); if (e.b < g.N) { flip[gi][e.b] ^= 1; touched[gi].push(e.b); } }
        }
        let bad = false; const defs = [];
        for (let gi = 0; gi < ob.length; gi++) { const def = []; for (const v of touched[gi]) if (flip[gi][v]) { flip[gi][v] = 0; def.push(v); } touched[gi].length = 0; if (corr) defs.push(def); else if (!bad && dec(M.graphs[gi], def) !== ob[gi]) bad = true; }
        if (corr && (defs[0].length || defs[1].length || ob[0] || ob[1])) { const o = correlated(M, defs, p); bad = o[0] !== ob[0] || o[1] !== ob[1]; }
        if (bad) fails++;
      }
      return fails;
    };
  }
  function smallSampler(code) {
    return (p, shots, rnd) => {
      let f = 0;
      for (let s = 0; s < shots; s++) { let x = 0, z = 0; for (let i = 0; i < code.n; i++) { const r = rnd(); if (r < p) { if (r < 2 * p / 3) x |= 1 << i; if (r >= p / 3) z |= 1 << i; } } if (x | z) { const e = { x, z }; if (code.lead(xor(e, code.table[code.syn(e)]))) f++; } }
      return f;
    };
  }
  const wilson = (k, n) => { const z = 1.96, p = k / n, D = 1 + z * z / n, c = (p + z * z / 2 / n) / D, h = z * Math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / D; return [Math.max(0, c - h), c + h]; };

  // =============== del código al circuito ===============
  const mulS = (a, b) => { const c = xor(a, b), e = pop(a.x & a.z) + pop(b.x & b.z) + 2 * pop(a.z & b.x) - pop(c.x & c.z); c.s = (a.s || 0) ^ (b.s || 0) ^ ((e & 3) === 2 ? 1 : 0); return c; }; // producto con signo
  function toCircuit(code, err, mk) { // codifica |0…0⟩ lógico, aplica err y mide todos los estabilizadores
    const n = code.n, r = code.st.length, cols = [], blank = () => new Array(n + r).fill(null);
    let X = code.st.map(p => ({ ...p })); const gens = [];
    for (let b = 0; b < n; b++) { const j = X.findIndex(p => p.x >> b & 1); if (j < 0) continue; const P = X[j]; X.splice(j, 1); X = X.map(p => p.x >> b & 1 ? mulS(p, P) : p); gens.forEach(g => { if (g.p.x >> b & 1) g.p = mulS(g.p, P); }); gens.push({ b, p: P }); }
    const pg = (p, i) => mk('IXZY'[(p.x >> i & 1) + 2 * (p.z >> i & 1)]);
    const h = blank(); gens.forEach(g => h[g.b] = mk('H')); cols.push(h);
    const later = new Set(gens.map(g => g.b)); // los pivotes aún sin usar valen |0⟩: ahí Z no hace nada y H ya está puesta
    for (const g of gens) {
      later.delete(g.b);
      const c = blank(); let any = false; for (let i = 0; i < n; i++) if (i !== g.b && !later.has(i) && (g.p.x | g.p.z) >> i & 1) { c[i] = pg(g.p, i); any = true; } c[g.b] = mk('c1'); if (any) cols.push(c);
      const Y = g.p.z >> g.b & 1; if (Y || g.p.s) { const s = blank(); s[g.b] = mk(Y ? g.p.s ? 'Sdg' : 'S' : 'Z'); cols.push(s); }
    }
    const e = blank(); let has = false; for (let i = 0; i < n; i++) if ((err.x | err.z) >> i & 1) { e[i] = pg(err, i); has = true; } const errCol = cols.length; if (has) cols.push(e);
    const a = blank(); for (let j = 0; j < r; j++) a[n + j] = mk('H'); cols.push(a);
    code.st.forEach((p, j) => { const c = blank(); for (let i = 0; i < n; i++) if ((p.x | p.z) >> i & 1) c[i] = pg(p, i); c[n + j] = mk('c1'); cols.push(c); });
    cols.push(a.map(g => g && { ...g })); const m = blank(); for (let j = 0; j < r; j++) m[n + j] = mk('M'); cols.push(m);
    return { circ: { n: n + r, cols }, errCol: has ? errCol : -1 };
  }
  function surfaceAsSmall(c) { const m = q => q.reduce((a, i) => a | 1 << i, 0); return { n: c.n, st: c.checks.map(k => k.t === 'X' ? { x: m(k.q), z: 0 } : { x: 0, z: m(k.q) }) }; }

  const api = { SMALL, buildCode, parsePauli, pauliStr, xor, anti, makeCode, buildModel, memoryCircuit, weigh, mwpm, unionFind, correlated, enumerate, exactRate, sampler, smallSampler, wilson, toStim, toCircuit, surfaceAsSmall, blossom: B };
  root.QEC = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
