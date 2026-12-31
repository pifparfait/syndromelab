// Motor de simulación: ensamble de vectores de estado con ramas para mediciones y ruido.
// Convención (igual que Quirk): el cable de arriba, q0, es el bit menos significativo.
(function (root) {
  'use strict';
  const tr = root.tr || require('./i18n.js').tr, PI = Math.PI, R2 = Math.SQRT1_2;

  // ---------- expresiones de parámetros: números, pi, t, + - * / ^ ( ) sin cos sqrt ----------
  function evalExpr(src, t) {
    const s = String(src).toLowerCase().replace(/π/g, 'pi').replace(/\s+/g, '').replace(/,/g, '.');
    let i = 0;
    const fail = () => { throw new Error(tr`I can’t read “${src}”`); };
    function sum() { let v = prod(); while (s[i] === '+' || s[i] === '-') { const o = s[i++], w = prod(); v = o === '+' ? v + w : v - w; } return v; }
    function prod() {
      let v = unary();
      for (;;) {
        if (s[i] === '*') { i++; v *= unary(); } else if (s[i] === '/') { i++; v /= unary(); }
        else if (i < s.length && /[a-z(]/.test(s[i])) v *= unary(); // 2pi, 3t
        else return v;
      }
    }
    function unary() { if (s[i] === '-') { i++; return -unary(); } if (s[i] === '+') { i++; return unary(); } return pow(); }
    function pow() { const b = atom(); if (s[i] === '^') { i++; return Math.pow(b, unary()); } return b; }
    function atom() {
      if (s[i] === '(') { i++; const v = sum(); if (s[i++] !== ')') fail(); return v; }
      let m = /^(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/.exec(s.slice(i));
      if (m) { i += m[0].length; return +m[0]; }
      m = /^(pi|t|(?:sin|cos|sqrt)(?=\())/.exec(s.slice(i));
      if (!m) fail();
      i += m[0].length;
      if (m[0] === 'pi') return PI;
      if (m[0] === 't') return t || 0;
      return Math[m[0]](atom());
    }
    const v = sum();
    if (i !== s.length || !isFinite(v)) fail();
    return v;
  }
  const usesT = src => /(^|[^a-z])t([^a-z]|$)/i.test(String(src).replace(/pi|sqrt|sin|cos/gi, ' '));

  // ---------- catálogo de puertas ----------
  // m(p) devuelve [a,b,c,d] como [re,im] por filas.
  const c = (r, i) => [r, i || 0], e = a => [Math.cos(a), Math.sin(a)];
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const powM = (axis, k) => { // P^k con autovalores 1, e^{iπk}
    const w = e(PI * k), p = [(1 + w[0]) / 2, w[1] / 2], q = [(1 - w[0]) / 2, -w[1] / 2];
    if (axis === 'X') return [p, q, q, p];
    if (axis === 'Y') return [p, mul([0, -1], q), mul([0, 1], q), p];
    return [c(1), c(0), c(0), w];
  };
  const G = {
    H: { l: 'H', d: 'Hadamard: creates superposition', m: () => [c(R2), c(R2), c(R2), c(-R2)] },
    X: { l: 'X', d: 'Pauli X: flips the bit', m: () => powM('X', 1), perm: 1 },
    Y: { l: 'Y', d: 'Pauli Y: flips bit and phase', m: () => [c(0), c(0, -1), c(0, 1), c(0)], perm: 1 },
    Z: { l: 'Z', d: 'Pauli Z: flips the phase', m: () => [c(1), c(0), c(0), c(-1)], diag: 1 },
    S: { l: 'S', d: '90° phase', m: () => powM('Z', .5), diag: 1 },
    Sdg: { l: 'S†', d: '−90° phase', m: () => powM('Z', -.5), diag: 1 },
    T: { l: 'T', d: '45° phase (non-Clifford)', m: () => powM('Z', .25), diag: 1 },
    Tdg: { l: 'T†', d: '−45° phase', m: () => powM('Z', -.25), diag: 1 },
    SX: { l: '√X', d: 'Square root of X', m: () => powM('X', .5) },
    SXdg: { l: '√X†', d: 'Inverse of √X', m: () => powM('X', -.5) },
    SY: { l: '√Y', d: 'Square root of Y', m: () => powM('Y', .5) },
    SYdg: { l: '√Y†', d: 'Inverse of √Y', m: () => powM('Y', -.5) },
    RX: { l: 'Rx', d: 'X rotation, angle in radians', ps: ['θ'], def: ['pi/2'], m: a => { const C = Math.cos(a / 2), s = Math.sin(a / 2); return [c(C), c(0, -s), c(0, -s), c(C)]; } },
    RY: { l: 'Ry', d: 'Y rotation, angle in radians', ps: ['θ'], def: ['pi/2'], m: a => { const C = Math.cos(a / 2), s = Math.sin(a / 2); return [c(C), c(-s), c(s), c(C)]; } },
    RZ: { l: 'Rz', d: 'Z rotation, angle in radians', ps: ['θ'], def: ['pi/2'], m: a => [e(-a / 2), c(0), c(0), e(a / 2)], diag: 1 },
    P: { l: 'P', d: 'Arbitrary phase on |1⟩', ps: ['φ'], def: ['pi/4'], m: a => [c(1), c(0), c(0), e(a)], diag: 1 },
    U: { l: 'U', d: 'General one-qubit gate', ps: ['θ', 'φ', 'λ'], def: ['pi/2', '0', 'pi'], m: (a, f, l) => { const C = Math.cos(a / 2), s = Math.sin(a / 2), z = (k, w) => [k * w[0], k * w[1]]; return [c(C), z(-s, e(l)), z(s, e(f)), z(C, e(f + l))]; } },
    XP: { l: 'Xᵏ', d: 'Power of X; use t to animate it', ps: ['k'], def: ['t'], m: k => powM('X', k) },
    YP: { l: 'Yᵏ', d: 'Power of Y; use t to animate it', ps: ['k'], def: ['t'], m: k => powM('Y', k) },
    ZP: { l: 'Zᵏ', d: 'Power of Z; use t to animate it', ps: ['k'], def: ['t'], m: k => powM('Z', k), diag: 1 },
    I: { l: 'I', d: 'Identity: does nothing for one step', m: () => [c(1), c(0), c(0), c(1)], diag: 1 },
    SWAP: { l: '×', d: 'Swap: put two in the same column', two: 1 },
    // Puertas simétricas de dos qubits: dos celdas iguales en la columna. pair(θ) = [e0, e1, o0, o1]:
    // e mezcla |00⟩ y |11⟩, o mezcla |01⟩ y |10⟩ (diagonal, fuera de la diagonal).
    RXX: { l: 'Rxx', d: 'XX interaction: joint rotation of two qubits', two: 1, ps: ['θ'], def: ['pi/2'], pair: a => { const C = c(Math.cos(a / 2)), s = c(0, -Math.sin(a / 2)); return [C, s, C, s]; } },
    RYY: { l: 'Ryy', d: 'YY interaction: joint rotation of two qubits', two: 1, ps: ['θ'], def: ['pi/2'], pair: a => { const C = c(Math.cos(a / 2)), s = Math.sin(a / 2); return [C, c(0, s), C, c(0, -s)]; } },
    RZZ: { l: 'Rzz', d: 'ZZ interaction: phase that depends on whether two qubits agree', two: 1, ps: ['θ'], def: ['pi/2'], diag: 1, pair: a => [e(-a / 2), c(0), e(a / 2), c(0)] },
    ISWAP: { l: 'iSWAP', d: 'Swaps two qubits and adds a phase i', two: 1, pair: () => [c(1), c(0), c(0), c(0, 1)] },
    ISWAPdg: { l: 'iSWAP†', d: 'Inverse of iSWAP', two: 1, pair: () => [c(1), c(0), c(0), c(0, -1)] },
    SQSW: { l: '√SWAP', d: 'Half a swap: entangles two qubits', two: 1, pair: () => [c(1), c(0), c(.5, .5), c(.5, -.5)] },
    SQSWdg: { l: '√SWAP†', d: 'Inverse of √SWAP', two: 1, pair: () => [c(1), c(0), c(.5, -.5), c(.5, .5)] },
    c1: { l: '●', d: 'Control: acts if the qubit is |1⟩', ctl: 1, val: 1 },
    c0: { l: '○', d: 'Anticontrol: acts if it is |0⟩', ctl: 1, val: 0 },
    cp: { l: '⊕', d: 'X control: acts if it is |−⟩', ctl: 1, val: 1, ax: 'X' },
    cm: { l: '⊖', d: 'X control: acts if it is |+⟩', ctl: 1, val: 0, ax: 'X' },
    cyp: { l: '⊗', d: 'Y control: acts if it is |−i⟩', ctl: 1, val: 1, ax: 'Y' },
    cym: { l: '⊘', d: 'Y control: acts if it is |i⟩', ctl: 1, val: 0, ax: 'Y' },
    GP: { l: 'eⁱᵠ', d: 'Global phase: only matters with a control', ps: ['φ'], def: ['pi/2'], m: a => [e(a), c(0), c(0), e(a)], diag: 1 },
    QFT: { l: 'QFT', d: 'Quantum Fourier transform', span: 3 },
    IQFT: { l: 'QFT†', d: 'Inverse Fourier transform', span: 3 },
    ADD: { l: '+k', d: 'Adds k to the register (mod 2ⁿ)', span: 3, ps: ['k'], def: ['1'] },
    MULM: { l: '×k mod N', d: 'Multiplies by k modulo N', span: 4, ps: ['k', 'N'], def: ['2', '15'] },
    GRAD: { l: 'Grad', d: 'Phase gradient: turns value v by k·v/2ⁿ of a circle', span: 3, ps: ['k'], def: ['1'] },
    REV: { l: 'Rev', d: 'Reverses the order of the qubits', span: 3 },
    ROTL: { l: '≪', d: 'Rotates the bits one place up', span: 3 },
    ROTR: { l: '≫', d: 'Rotates the bits one place down', span: 3 },
    INA: { l: 'A', d: 'Input A: the number that other gates in the column read', span: 2, input: 1 },
    INB: { l: 'B', d: 'Input B: the number that other gates in the column read', span: 2, input: 1 },
    ADDA: { l: '+A', d: 'Adds input A (mod 2ⁿ)', span: 2, need: 'A', sg: 1 },
    SUBA: { l: '−A', d: 'Subtracts input A (mod 2ⁿ)', span: 2, need: 'A', sg: -1 },
    MAC: { l: '+AB', d: 'Adds the product of inputs A and B (mod 2ⁿ)', span: 3, need: 'AB', sg: 1 },
    MSC: { l: '−AB', d: 'Subtracts the product of inputs A and B (mod 2ⁿ)', span: 3, need: 'AB', sg: -1 },
    // Comparaciones: invierten el qubit si se cumple la condición entre las entradas A y B
    LT: { l: 'A<B', d: 'Flips the qubit if A < B', cmp: (a, b) => a < b }, GT: { l: 'A>B', d: 'Flips the qubit if A > B', cmp: (a, b) => a > b },
    LE: { l: 'A≤B', d: 'Flips the qubit if A ≤ B', cmp: (a, b) => a <= b }, GE: { l: 'A≥B', d: 'Flips the qubit if A ≥ B', cmp: (a, b) => a >= b },
    EQ: { l: 'A=B', d: 'Flips the qubit if A = B', cmp: (a, b) => a === b }, NE: { l: 'A≠B', d: 'Flips the qubit if A ≠ B', cmp: (a, b) => a !== b },
    M: { l: 'M', d: 'Measurement in the Z basis', nu: 1 },
    R0: { l: '|0⟩', d: 'Resets the qubit to |0⟩', nu: 1 },
    PS0: { l: '⟨0|', d: 'Postselection: keeps only |0⟩', nu: 1 },
    PS1: { l: '⟨1|', d: 'Postselection: keeps only |1⟩', nu: 1 },
    MX: { l: 'Mx', d: 'Measurement in the X basis', nu: 1, ax: 'X', mix: 1 },
    MY: { l: 'My', d: 'Measurement in the Y basis', nu: 1, ax: 'Y', mix: 1 },
    PSP: { l: '⟨+|', d: 'Postselection: keeps only |+⟩', nu: 1, ax: 'X', post: 0, mix: 1 },
    PSM: { l: '⟨−|', d: 'Postselection: keeps only |−⟩', nu: 1, ax: 'X', post: 1, mix: 1 },
    PSI: { l: '⟨i|', d: 'Postselection: keeps only |i⟩', nu: 1, ax: 'Y', post: 0, mix: 1 },
    PSJ: { l: '⟨−i|', d: 'Postselection: keeps only |−i⟩', nu: 1, ax: 'Y', post: 1, mix: 1 },
    PZZ: { l: 'ZZ?', d: 'Z parity: measures only whether the number of ones is even or odd', nu: 1, many: 1, ax: 'Z' },
    PXX: { l: 'XX?', d: 'X parity: measures the product of X without measuring each qubit', nu: 1, many: 1, ax: 'X', mix: 1 },
    BF: { l: 'X noise', d: 'Bit-flip channel', nu: 1, ps: ['p'], def: ['0.1'] },
    PF: { l: 'Z noise', d: 'Phase-flip channel', nu: 1, ps: ['p'], def: ['0.1'] },
    DEP: { l: 'Depol.', d: 'Depolarizing channel', nu: 1, ps: ['p'], def: ['0.1'] },
    AD: { l: 'Damping', d: 'Amplitude damping (T1)', nu: 1, ps: ['γ'], def: ['0.2'] },
    YF: { l: 'Y noise', d: 'Bit-and-phase-flip channel', nu: 1, ps: ['p'], def: ['0.1'] },
    PD: { l: 'Dephasing', d: 'Phase damping (T2): loses phase, not energy', nu: 1, ps: ['λ'], def: ['0.2'] },
    DB: { l: 'Bloch', d: 'Shows the Bloch sphere here', disp: 1 },
    DP: { l: '%', d: 'Shows P(1) here', disp: 1 },
  };
  const span = g => g && G[g.g].span ? g.s : 1;

  // ---------- operaciones sobre un vector ----------
  function apply1(st, n, q, m, cm, cv) {
    const { re, im } = st, N = 1 << n, b = 1 << q;
    const [[ar, ai], [br, bi], [cr, ci], [dr, di]] = m;
    const diag = !br && !bi && !cr && !ci, one = diag && ar === 1 && !ai;
    for (let h = 0; h < N; h += 2 * b) for (let i = h, E = h + b; i < E; i++) {
      if ((i & cm) !== cv) continue;
      const j = i | b, xr = re[i], xi = im[i], yr = re[j], yi = im[j];
      if (diag) {
        if (!one) { re[i] = ar * xr - ai * xi; im[i] = ar * xi + ai * xr; }
        re[j] = dr * yr - di * yi; im[j] = dr * yi + di * yr;
      } else {
        re[i] = ar * xr - ai * xi + br * yr - bi * yi; im[i] = ar * xi + ai * xr + br * yi + bi * yr;
        re[j] = cr * xr - ci * xi + dr * yr - di * yi; im[j] = cr * xi + ci * xr + dr * yi + di * yr;
      }
    }
  }
  function swap(st, n, a, b, cm, cv) {
    const { re, im } = st, N = 1 << n, A = 1 << a, B = 1 << b;
    for (let i = 0; i < N; i++) if ((i & A) && !(i & B) && (i & cm) === cv) {
      const j = i ^ A ^ B; let x = re[i]; re[i] = re[j]; re[j] = x; x = im[i]; im[i] = im[j]; im[j] = x;
    }
  }
  function pair2(st, n, a, b, [e0, e1, o0, o1], cm, cv) {
    const { re, im } = st, N = 1 << n, A = 1 << a, B = 1 << b;
    const mix = (i, j, [ar, ai], [br, bi]) => { const x = re[i], X = im[i], y = re[j], Y = im[j]; re[i] = ar * x - ai * X + br * y - bi * Y; im[i] = ar * X + ai * x + br * Y + bi * y; re[j] = ar * y - ai * Y + br * x - bi * X; im[j] = ar * Y + ai * y + br * X + bi * x; };
    for (let i = 0; i < N; i++) if (!(i & A) && !(i & B) && (i & cm) === cv) { mix(i, i | A | B, e0, e1); mix(i | A, i | B, o0, o1); }
  }
  function permute(st, n, q, s, f, cm, cv) { // |v⟩ → |f(v)⟩ en el registro q..q+s-1
    const N = 1 << n, mask = ((1 << s) - 1) << q, tab = new Int32Array(1 << s);
    for (let v = 0; v < tab.length; v++) tab[v] = f(v) << q;
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) { const j = (i & cm) === cv ? (i & ~mask) | tab[(i & mask) >>> q] : i; re[j] = st.re[i]; im[j] = st.im[i]; }
    st.re = re; st.im = im;
  }
  // QFT descompuesta: lista de ['h',q] ['p',a,b,ángulo] ['s',a,b]
  function qftOps(q, s, inv) {
    const o = [];
    for (let j = s - 1; j >= 0; j--) { o.push(['h', q + j]); for (let k = j - 1; k >= 0; k--) o.push(['p', q + k, q + j, PI / (1 << (j - k))]); }
    for (let j = 0; j < s >> 1; j++) o.push(['s', q + j, q + s - 1 - j]);
    return inv ? o.reverse().map(x => x[0] === 'p' ? ['p', x[1], x[2], -x[3]] : x) : o;
  }
  // registro → lista de operaciones, la misma para simular y para exportar
  const regOps = (id, q, s, p) => {
    if (id === 'QFT' || id === 'IQFT') return qftOps(q, s, id === 'IQFT');
    if (id === 'GRAD') return Array.from({ length: s }, (_, j) => ['z', q + j, 2 * PI * p[0] * (1 << j) / (1 << s)]);
    if (id === 'REV') return Array.from({ length: s >> 1 }, (_, j) => ['s', q + j, q + s - 1 - j]);
    const r = Array.from({ length: s - 1 }, (_, j) => ['s', q + s - 1 - j, q + s - 2 - j]); return id === 'ROTL' ? r : r.reverse();
  };
  const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
  const norm2 = st => { let s = 0; const { re, im } = st; for (let i = 0; i < re.length; i++) s += re[i] * re[i] + im[i] * im[i]; return s; };
  const clone = st => ({ re: st.re.slice(), im: st.im.slice() });

  // ---------- validación de una columna ----------
  function columnInfo(col, t) {
    const info = { ctl: [], bad: {}, ps: {} };
    const sw = [], two = {}, par = {}; info.in = {};
    col.forEach((g, q) => {
      if (!g) return;
      const d = G[g.g];
      if (d.ctl) info.ctl.push(q);
      if (g.g === 'SWAP') sw.push(q); else if (d.pair) (two[g.g] = two[g.g] || []).push(q); else if (d.many) (par[g.g] = par[g.g] || []).push(q);
      if (d.input) { if (info.in[d.l]) info.bad[q] = tr`Only one input ${d.l} per column`; else info.in[d.l] = [q, g.s]; }
      if (d.ps) {
        try {
          const v = info.ps[q] = g.p.map(x => evalExpr(x, t));
          if (d.nu && (v[0] < 0 || v[0] > 1)) info.bad[q] = tr`Probabilities go from 0 to 1`;
          if (g.g === 'ADD' && !Number.isInteger(v[0])) info.bad[q] = tr`k must be an integer`;
          if (g.g === 'MULM') {
            const [k, N] = v;
            if (![k, N].every(Number.isInteger) || N < 2 || k < 1) info.bad[q] = tr`k and N must be positive integers`;
            else if (N > 1 << g.s) info.bad[q] = tr`N does not fit in ${g.s} qubits`;
            else if (gcd(k, N) !== 1) info.bad[q] = tr`k and N must be coprime (otherwise it is not reversible)`;
          }
        } catch (er) { info.bad[q] = er.message; }
      }
    });
    if (sw.length && sw.length !== 2) sw.forEach(q => info.bad[q] = tr`A swap needs exactly two × in the column`);
    info.pairs = []; // [puerta, a, b]
    for (const k in two) if (two[k].length === 2) info.pairs.push([k, ...two[k]]); else two[k].forEach(q => info.bad[q] = tr`${G[k].l} needs exactly two cells in the column`);
    info.par = []; for (const k in par) if (par[k].length > 1) info.par.push([k, par[k]]); else info.bad[par[k][0]] = tr`Parity needs at least two cells in the column`;
    col.forEach((g, q) => { const w = g && (G[g.g].need || (G[g.g].cmp ? 'AB' : '')); if (w) for (const x of w) if (!info.in[x]) info.bad[q] = tr`This gate needs an input ${x} in the same column`; });
    if (info.ctl.length) col.forEach((g, q) => { if (g && G[g.g].nu) info.bad[q] = tr`This operation cannot be controlled`; });
    info.sw = sw;
    return info;
  }

  // ¿Puede la medición de q en la columna k tratarse como simple pérdida de coherencia?
  function deferrable(cols, k, q, end) {
    for (let j = k + 1; j < end; j++) {
      const col = cols[j], ctl = col.some(g => g && G[g.g].ctl);
      for (let r = 0; r < col.length; r++) {
        const g = col[r]; if (!g) continue;
        const d = G[g.g];
        if (q < r || q >= r + span(g)) continue;
        if (d.span) return false;
        if (d.disp || d.diag || g.g === 'M' || g.g === 'PS0' || g.g === 'PS1' || g.g === 'BF' || g.g === 'PF' || g.g === 'YF' || g.g === 'PD' || (d.ctl && !d.ax) || (d.perm && !ctl)) continue;
        return false;
      }
    }
    return true;
  }

  // ---------- magnitudes ----------
  function bloch(br, n, q, W, deph) {
    let p1 = 0, x = 0, y = 0; const b = 1 << q, N = 1 << n;
    for (const { re, im } of br) for (let h = 0; h < N; h += 2 * b) for (let i = h, E = h + b; i < E; i++) {
      const j = i | b, a = re[i], A = im[i], c = re[j], C = im[j];
      p1 += c * c + C * C; x += a * c + A * C; y += a * C - A * c;
    }
    const d = deph & b;
    return [d ? 0 : 2 * x / W, d ? 0 : 2 * y / W, 1 - 2 * p1 / W];
  }
  const Hb = l => l > 1e-12 ? -l * Math.log2(l) : 0;
  const entropy1 = v => { const r = Math.min(1, Math.hypot(v[0], v[1], v[2])); return Hb((1 + r) / 2) + Hb((1 - r) / 2); };
  function eigH(re, im) { // autovalores de hermítica 4×4 vía Jacobi de la real simétrica 8×8
    const n = re.length, N = 2 * n, a = [];
    for (let i = 0; i < N; i++) { a.push([]); for (let j = 0; j < N; j++) { const I = i % n, J = j % n; a[i].push(i < n === j < n ? re[I][J] : i < n ? -im[I][J] : im[I][J]); } }
    for (let sweep = 0; sweep < 30; sweep++) {
      let off = 0;
      for (let p = 0; p < N; p++) for (let q = p + 1; q < N; q++) {
        off += a[p][q] * a[p][q]; if (Math.abs(a[p][q]) < 1e-14) continue;
        const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = (th < 0 ? -1 : 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), C = 1 / Math.sqrt(t * t + 1), s = t * C;
        for (let k = 0; k < N; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = C * x - s * y; a[k][q] = s * x + C * y; }
        for (let k = 0; k < N; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = C * x - s * y; a[q][k] = s * x + C * y; }
      }
      if (off < 1e-20) break;
    }
    return a.map((r, i) => r[i]).sort((x, y) => x - y).filter((_, i) => i % 2 === 0);
  }
  function mutual(br, n, W, deph, bl) { // información mutua entre cada par, en bits
    const N = 1 << n, S = bl.map(entropy1), out = [];
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
      const A = 1 << a, B = 1 << b, re = [0, 1, 2, 3].map(() => [0, 0, 0, 0]), im = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
      for (const s of br) for (let i = 0; i < N; i++) if (!(i & A) && !(i & B)) {
        const ix = [i, i | A, i | B, i | A | B];
        for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
          const u = ix[r], v = ix[c]; if ((u ^ v) & deph) continue;
          re[r][c] += (s.re[u] * s.re[v] + s.im[u] * s.im[v]) / W; im[r][c] += (s.im[u] * s.re[v] - s.re[u] * s.im[v]) / W;
        }
      }
      out.push([a, b, Math.max(0, S[a] + S[b] - eigH(re, im).reduce((x, l) => x + Hb(l), 0))]);
    }
    return out;
  }

  // ---------- simulación completa ----------
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function dedupe(br) { // une ramas físicamente idénticas (iguales salvo fase global)
    const seen = new Map(), out = [];
    for (const s of br) {
      const w = norm2(s); if (w < 1e-14) continue;
      const k = 1 / Math.sqrt(w), L = s.re.length; let f = 0;
      while (Math.hypot(s.re[f], s.im[f]) * k < 1e-4 && f < L - 1) f++;
      const h = Math.hypot(s.re[f], s.im[f]), cr = s.re[f] / h * k, ci = -s.im[f] / h * k;
      let a = 0x811c9dc5, b = 5381;
      for (let i = 0; i < L; i++) {
        const u = Math.round((s.re[i] * cr - s.im[i] * ci) * 1e5 + .137), v = Math.round((s.re[i] * ci + s.im[i] * cr) * 1e5 + .137);
        a = Math.imul(a ^ u, 16777619); a = Math.imul(a ^ v, 16777619); b = Math.imul(b, 33) + u * 7 + v | 0;
      }
      const key = f + ':' + a + ':' + b, o = seen.get(key);
      if (o) o.w += w; else { const r = { s, w, w0: w }; seen.set(key, r); out.push(r); }
    }
    return out.map(({ s, w, w0 }) => { if (w !== w0) { const k = Math.sqrt(w / w0); for (let i = 0; i < s.re.length; i++) { s.re[i] *= k; s.im[i] *= k; } } return s; });
  }
  function resample(br, max, rnd) {
    const ws = br.map(norm2), W = ws.reduce((a, b) => a + b, 0), out = []; let u = rnd(), acc = 0;
    br.forEach((s, i) => {
      acc += ws[i] / W * max; let k = 0; while (u < acc) { k++; u++; }
      if (k) { const f = Math.sqrt(k * W / max / ws[i]); for (let j = 0; j < s.re.length; j++) { s.re[j] *= f; s.im[j] *= f; } out.push(s); }
    });
    return out;
  }

  function compress(br) { // mismo estado mixto con a lo sumo 2^n ramas: Cholesky de la matriz de densidad
    const N = br[0].re.length, a = new Float64Array(N * N), b = new Float64Array(N * N), out = [];
    for (const s of br) for (let i = 0; i < N; i++) { const x = s.re[i], y = s.im[i]; if (x || y) for (let j = 0; j <= i; j++) { a[i * N + j] += x * s.re[j] + y * s.im[j]; b[i * N + j] += y * s.re[j] - x * s.im[j]; } }
    for (let k = 0; k < N; k++) {
      const d = a[k * N + k]; if (d < 1e-14) continue; const r = Math.sqrt(d), s = { re: new Float64Array(N), im: new Float64Array(N) };
      for (let i = k; i < N; i++) { s.re[i] = a[i * N + k] / r; s.im[i] = i === k ? 0 : b[i * N + k] / r; } out.push(s);
      for (let i = k + 1; i < N; i++) for (let j = k + 1; j <= i; j++) { a[i * N + j] -= s.re[i] * s.re[j] + s.im[i] * s.im[j]; b[i * N + j] -= s.im[i] * s.re[j] - s.re[i] * s.im[j]; }
    }
    return out;
  }

  function mixture(br, N, deph, W) { // el estado mixto como lista de estados puros con su probabilidad (los 6 mayores)
    const L = []; for (const s of br) { const m = new Map(); for (let i = 0; i < N; i++) { const p = s.re[i] * s.re[i] + s.im[i] * s.im[i]; if (p < 1e-14) continue; const k = i & deph; let g = m.get(k); if (!g) m.set(k, g = { re: new Float64Array(N), im: new Float64Array(N) }); g.re[i] = s.re[i]; g.im[i] = s.im[i]; } L.push(...m.values()); if (L.length > 1024) return null; }
    const D = dedupe(L).map(s => { const w = norm2(s), f = 1 / Math.sqrt(w); return { w: w / W, re: Float32Array.from(s.re, v => v * f), im: Float32Array.from(s.im, v => v * f) }; }).sort((a, b) => Math.abs(b.w - a.w) > 1e-9 ? b.w - a.w : 0); return { total: D.length, list: D.slice(0, 6) };
  }
  function run(circ, opt) {
    opt = opt || {};
    const { n, cols } = circ, N = 1 << n, t = opt.t || 0, end = Math.min(opt.upto == null ? cols.length : opt.upto, cols.length);
    const maxB = Math.max(8, Math.min(256, (1 << 21) >> n)), rnd = mulberry(12345);
    let br = [{ re: new Float64Array(N), im: new Float64Array(N) }], deph = 0, sampled = false, keep = 1, dead = false;
    br[0].re[0] = 1;
    const wires = [], bad = {}, perCol = n <= 14 && end * n * N < 6e7;
    const meas = new Array(n).fill(false), measAt = [];
    const all = f => br.forEach(f);
    const branch = (q, ks) => branchF(ks.map(k => z => apply1(z, n, q, k, 0, 0)));
    const branchF = ks => {
      const out = [];
      for (const s of br) ks.forEach((k, i) => { const z = i === ks.length - 1 ? s : clone(s); k(z); if (norm2(z) > 1e-13) out.push(z); });
      br = out.length > 1 ? dedupe(out) : out;
      if (br.length > maxB && n <= 7) br = compress(br);
      if (br.length > maxB) { br = resample(br, maxB, rnd); sampled = true; }
    };
    const sc = (k, m) => m.map(z => [z[0] * k, z[1] * k]), P0 = [c(1), c(0), c(0), c(0)], P1 = [c(0), c(0), c(0), c(1)], I2 = [c(1), c(0), c(0), c(1)];
    const snap = () => { const W = br.reduce((a, s) => a + norm2(s), 0) || 1, r = []; for (let q = 0; q < n; q++) r.push(bloch(br, n, q, W, deph)); return r; };
    if (perCol) wires.push(snap());
    measAt.push(meas.slice());

    for (let k = 0; k < end; k++) {
      const col = cols[k], info = columnInfo(col, t);
      for (const q in info.bad) bad[k + ',' + q] = info.bad[q];
      if (!dead) {
        let cm = 0, cv = 0; const ax = [];
        for (const q of info.ctl) { const d = G[col[q].g]; cm |= 1 << q; if (d.val) cv |= 1 << q; if (d.ax) ax.push(q); }
        const H = G.H.m(), S = G.S.m(), Sd = G.Sdg.m(), into = (s, q, x) => { if (x === 'Y') apply1(s, n, q, Sd, 0, 0); if (x !== 'Z') apply1(s, n, q, H, 0, 0); }, back = (s, q, x) => { if (x !== 'Z') apply1(s, n, q, H, 0, 0); if (x === 'Y') apply1(s, n, q, S, 0, 0); };
        ax.forEach(q => all(s => into(s, q, G[col[q].g].ax)));
        if (info.sw.length === 2) { all(s => swap(s, n, info.sw[0], info.sw[1], cm, cv)); }
        for (const [id, a, b] of info.pairs) if (!info.bad[a] && !info.bad[b]) { const m = G[id].pair(...(info.ps[a] || [])); all(s => pair2(s, n, a, b, m, cm, cv)); }
        for (const [id, qs] of info.par) if (!qs.some(q => info.bad[q])) {
          const x = G[id].ax, mk_ = qs.reduce((a, q) => a | 1 << q, 0), odd = i => { let v = i & mk_, r = 0; while (v) { v &= v - 1; r ^= 1; } return r; };
          branchF([0, 1].map(want => z => { qs.forEach(q => into(z, q, x)); for (let i = 0; i < N; i++) if (odd(i) !== want) z.re[i] = z.im[i] = 0; qs.forEach(q => back(z, q, x)); }));
        }
        const IN = x => i => i >>> info.in[x][0] & (1 << info.in[x][1]) - 1;
        for (let q = 0; q < n; q++) {
          const g = col[q]; if (!g || info.bad[q]) continue;
          const d = G[g.g], p = info.ps[q] || [];
          if (d.m) { const m = d.m(...p); all(s => apply1(s, n, q, m, cm, cv)); }
          else if (/^(I?QFT|GRAD|REV|ROT[LR])$/.test(g.g)) for (const o of regOps(g.g, q, g.s, p)) {
            if (o[0] === 'h') all(s => apply1(s, n, o[1], H, cm, cv));
            else if (o[0] === 'z') { const m = G.P.m(o[2]); all(s => apply1(s, n, o[1], m, cm, cv)); }
            else if (o[0] === 'p') { const m = G.P.m(o[3]); all(s => apply1(s, n, o[2], m, cm | 1 << o[1], cv | 1 << o[1])); }
            else all(s => swap(s, n, o[1], o[2], cm, cv));
          }
          else if (g.g === 'ADD') { const D = 1 << g.s, a = ((p[0] % D) + D) % D; all(s => permute(s, n, q, g.s, v => (v + a) % D, cm, cv)); }
          else if (g.g === 'MULM') all(s => permute(s, n, q, g.s, v => v < p[1] ? v * p[0] % p[1] : v, cm, cv));
          else if (d.need || d.cmp) { // aritmética entre registros: |A,B,v⟩ → |A,B,f(v)⟩
            const A = IN('A'), B = d.need === 'A' ? () => 1 : IN('B'), D = 1 << span(g), mask = D - 1 << q;
            all(s => { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) { let j = i; if ((i & cm) === cv) { const v = (i & mask) >>> q, w = d.cmp ? v ^ +d.cmp(A(i), B(i)) : (((v + d.sg * A(i) * B(i)) % D) + D) % D; j = i & ~mask | w << q; } re[j] = s.re[i]; im[j] = s.im[i]; } s.re = re; s.im = im; });
          }
          else if (g.g === 'MX' || g.g === 'MY') { const P = G[d.ax].m(), pr = k => P.map((z, i) => [((i === 0 || i === 3 ? 1 : 0) + k * z[0]) / 2, k * z[1] / 2]); branch(q, [pr(1), pr(-1)]); }
          else if (g.g === 'M') { meas[q] = true; if (deferrable(cols, k, q, end)) deph |= 1 << q; else branch(q, [P0, P1]); }
          else if (g.g === 'R0') { branch(q, [P0, [c(0), c(1), c(0), c(0)]]); meas[q] = false; }
          else if (g.g === 'PS0' || g.g === 'PS1' || d.post != null) {
            const b0 = br.reduce((a, s) => a + norm2(s), 0), P = g.g === 'PS0' || d.post === 0 ? P0 : P1, x = d.ax || 'Z';
            all(s => { into(s, q, x); apply1(s, n, q, P, 0, 0); back(s, q, x); }); br = br.filter(s => norm2(s) > 1e-13);
            const w = br.reduce((a, s) => a + norm2(s), 0); keep *= w / b0;
            if (w < 1e-12) { dead = true; keep = 0; bad[k + ',' + q] = tr`This outcome never happens`; break; }
            const f = 1 / Math.sqrt(w); all(s => { for (let i = 0; i < N; i++) { s.re[i] *= f; s.im[i] *= f; } });
          }
          else if (g.g === 'BF') branch(q, [sc(Math.sqrt(1 - p[0]), I2), sc(Math.sqrt(p[0]), G.X.m())]);
          else if (g.g === 'PF') branch(q, [sc(Math.sqrt(1 - p[0]), I2), sc(Math.sqrt(p[0]), G.Z.m())]);
          else if (g.g === 'YF') branch(q, [sc(Math.sqrt(1 - p[0]), I2), sc(Math.sqrt(p[0]), G.Y.m())]);
          else if (g.g === 'PD') branch(q, [[c(1), c(0), c(0), c(Math.sqrt(1 - p[0]))], [c(0), c(0), c(0), c(Math.sqrt(p[0]))]]);
          else if (g.g === 'DEP') { const r = Math.sqrt(p[0] / 3); branch(q, [sc(Math.sqrt(1 - p[0]), I2), sc(r, G.X.m()), sc(r, G.Y.m()), sc(r, G.Z.m())]); }
          else if (g.g === 'AD') branch(q, [[c(1), c(0), c(0), c(Math.sqrt(1 - p[0]))], [c(0), c(Math.sqrt(p[0])), c(0), c(0)]]);
        }
        ax.forEach(q => all(s => back(s, q, G[col[q].g].ax)));
      }
      // una puerta que mezcla deja de ser un bit clásico
      col.forEach((g, r) => { if (!g) return; const d = G[g.g], ctl = info.ctl.length > 0; if (d.ctl ? d.ax : (d.m && !d.diag && !(d.perm && !ctl)) || (d.span && !d.input) || d.mix || d.cmp || (d.two && !d.diag) || g.g === 'AD' || g.g === 'DEP') for (let j = r; j < r + span(g); j++) meas[j] = false; });
      measAt.push(meas.slice());
      if (perCol) wires.push(dead ? wires[wires.length - 1] : snap());
    }
    if (dead) return { n, end, dead: true, bad, keep: 0, wires, measAt, bloch: null };
    const W = br.reduce((a, s) => a + norm2(s), 0), probs = new Float32Array(N);
    for (const s of br) for (let i = 0; i < N; i++) probs[i] += (s.re[i] * s.re[i] + s.im[i] * s.im[i]) / W;
    const bl = perCol ? wires[wires.length - 1] : snap(), pure = br.length === 1 && !deph;
    const res = { n, end, bad, keep, wires, measAt, bloch: bl, probs, pure, branches: br.length, sampled };
    if (pure) { res.re = Float32Array.from(br[0].re); res.im = Float32Array.from(br[0].im); }
    else if (n <= 10 && br.length <= 64) res.mix = mixture(br, N, deph, W);
    if (opt.mutual && n <= 14 && n * n / 2 * N * br.length * 4 < 1.2e8) res.mutual = mutual(br, n, W, deph, bl);
    return res;
  }

  // ---------- exportar / importar ----------
  const QK = { H: 'H', X: 'X', Y: 'Y', Z: 'Z', '•': 'c1', '◦': 'c0', /* Quirk dibuja estos dos al revés de como los guarda */ '⊕': 'cm', '⊖': 'cp', Swap: 'SWAP', Measure: 'M', '|0⟩⟨0|': 'PS0', '|1⟩⟨1|': 'PS1', 'Z^½': 'S', 'Z^-½': 'Sdg', 'Z^¼': 'T', 'Z^-¼': 'Tdg', 'X^½': 'SX', 'X^-½': 'SXdg', 'Y^½': 'SY', 'Y^-½': 'SYdg', Bloch: 'DB', Chance: 'DP' };
  const QKP = { 'X^t': ['XP', 't'], 'Y^t': ['YP', 't'], 'Z^t': ['ZP', 't'], 'X^-t': ['XP', '-t'], 'Y^-t': ['YP', '-t'], 'Z^-t': ['ZP', '-t'], 'X^¼': ['XP', '1/4'], 'X^-¼': ['XP', '-1/4'], 'Y^¼': ['YP', '1/4'], 'Y^-¼': ['YP', '-1/4'], 'X^⅛': ['XP', '1/8'], 'X^-⅛': ['XP', '-1/8'], 'Y^⅛': ['YP', '1/8'], 'Y^-⅛': ['YP', '-1/8'], 'Z^⅛': ['ZP', '1/8'], 'Z^-⅛': ['ZP', '-1/8'] };
  const MAXN = 20, MAXC = 400;
  function normalize(cols, n) {
    n = Math.max(1, Math.min(MAXN, n));
    return { n, cols: cols.map(c => { const o = new Array(n).fill(null); for (let q = 0; q < n; q++) { const g = c[q]; if (g && (q + span(g) <= n)) { if (G[g.g].span) for (let j = q + 1; j < q + g.s; j++) if (c[j]) throw new Error(tr`Some gates overlap`); o[q] = g; } else if (g) throw new Error(tr`A gate does not fit in the circuit`); } return o; }) };
  }
  const mk = (g, p, s) => { const o = { g }; if (G[g].ps) o.p = p || G[g].def.slice(); if (G[g].span) o.s = s || G[g].span; return o; };
  function fromQuirk(js) {
    if (js.gates) throw new Error(tr`That circuit uses custom Quirk gates, which cannot be imported yet`);
    const cols = [], miss = new Set(); let n = 1;
    if (js.init) { cols.push(js.init.map(v => { const s = String(v); if (s === '1') return mk('X'); if (s === '+') return mk('H'); if (s === '0') return null; miss.add('estado inicial ' + s); return null; })); n = js.init.length; }
    for (const qc of js.cols) {
      const col = [];
      qc.forEach((s, q) => {
        if (s === 1 || s === '…') return;
        const id = typeof s === 'object' ? s.id : s, arg = typeof s === 'object' && s.arg, m = /^(QFT†?|inc|dec)(\d+)$/.exec(id), r = /^R([xyz])ft$/.exec(id);
        if (QK[id]) col[q] = mk(QK[id]);
        else if (QKP[id]) col[q] = mk(QKP[id][0], [QKP[id][1]]);
        else if (r && arg) { const a = String(arg); evalExpr(a, 0); col[q] = mk('R' + r[1].toUpperCase(), [a]); }
        else if (m) col[q] = m[1] === 'inc' ? mk('ADD', ['1'], +m[2]) : m[1] === 'dec' ? mk('ADD', ['-1'], +m[2]) : mk(m[1] === 'QFT' ? 'QFT' : 'IQFT', null, +m[2]);
        else miss.add(id);
        n = Math.max(n, q + (col[q] ? span(col[q]) : 1));
      });
      cols.push(col);
    }
    if (miss.size) throw new Error(tr`Unknown Quirk gates: ${[...miss].slice(0, 5).join(', ')}`);
    if (n > MAXN) throw new Error(tr`The maximum is ${MAXN} qubits`);
    return normalize(cols, n);
  }
  function toQuirk(circ) {
    const inv = {}, invP = {}, miss = new Set();
    for (const k in QK) inv[QK[k]] = k; for (const k in QKP) invP[QKP[k].join()] = k;
    const cols = circ.cols.filter(c => c.some(Boolean)).map(col => {
      const o = col.map(g => {
        if (!g) return 1; if (inv[g.g]) return inv[g.g];
        if (g.p && invP[g.g + ',' + g.p[0]]) return invP[g.g + ',' + g.p[0]];
        if (/^R[XYZ]$/.test(g.g)) return { id: 'R' + g.g[1].toLowerCase() + 'ft', arg: g.p[0] };
        if (g.g === 'QFT') return 'QFT' + g.s; if (g.g === 'IQFT') return 'QFT†' + g.s;
        if (g.g === 'ADD' && g.p[0] === '1') return 'inc' + g.s; if (g.g === 'ADD' && g.p[0] === '-1') return 'dec' + g.s;
        miss.add(G[g.g].l); return 1;
      });
      while (o.length > 1 && o[o.length - 1] === 1) o.pop();
      return o;
    });
    if (miss.size) throw new Error(tr`Quirk does not have: ${[...miss].join(', ')}`);
    if (circ.n > 16) throw new Error(tr`Quirk allows 16 qubits at most`);
    return 'https://algassert.com/quirk#circuit=' + encodeURIComponent(JSON.stringify({ cols }));
  }
  function fromQasm(src) {
    const s = src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''), regs = {}, place = []; let n = 0;
    const depth = []; // primera columna libre por qubit
    const names = { h: 'H', x: 'X', y: 'Y', z: 'Z', s: 'S', sdg: 'Sdg', t: 'T', tdg: 'Tdg', sx: 'SX', sxdg: 'SXdg', rx: 'RX', ry: 'RY', rz: 'RZ', p: 'P', u1: 'P', phase: 'P', u: 'U', u3: 'U', swap: 'SWAP', id: 'I', rxx: 'RXX', ryy: 'RYY', rzz: 'RZZ', iswap: 'ISWAP' };
    const nctl = { cx: 1, cnot: 1, cy: 1, cz: 1, ch: 1, cs: 1, ct: 1, crx: 1, cry: 1, crz: 1, cp: 1, cu1: 1, ccx: 2, ccz: 2, cswap: 1 };
    const put = (qs, cells) => { // las puertas de varios qubits ocupan todo el rango de cables
      const lo = Math.min(...qs), hi = Math.max(...qs); let k = 0; for (let q = lo; q <= hi; q++) k = Math.max(k, depth[q] || 0);
      const multi = qs.length > 1; while (place[k] && (place[k].multi || (multi && place[k].some(Boolean)))) k++; // un control afectaría a toda la columna
      while (place.length <= k) place.push([]); place[k].multi = multi; cells.forEach(([q, g]) => place[k][q] = g); for (let q = lo; q <= hi; q++) depth[q] = k + 1;
    };
    const ref = r => { const m = /^\s*([a-z_]\w*)\s*(?:\[\s*(\d+)\s*\])?\s*$/i.exec(r); if (!m || !(m[1] in regs)) throw new Error(tr`Unknown qubit “${r.trim()}”`); const R = regs[m[1]]; if (m[2] == null) return Array.from({ length: R.n }, (_, i) => R.o + i); if (+m[2] >= R.n) throw new Error(tr`Qubit out of range: ${r.trim()}`); return [R.o + +m[2]]; };
    for (let st of s.split(';')) {
      st = st.trim(); if (!st || /^(openqasm|include|creg|bit|barrier)/i.test(st)) continue;
      let m = /^qreg\s+(\w+)\s*\[\s*(\d+)\s*\]$/.exec(st);
      if (!m) { m = /^qubit\s*(?:\[\s*(\d+)\s*\])?\s*(\w+)$/.exec(st); if (m) m = [0, m[2], m[1] || 1]; }
      if (m) { regs[m[1]] = { o: n, n: +m[2] }; n += +m[2]; if (n > MAXN) throw new Error(tr`The maximum is ${MAXN} qubits`); continue; }
      if ((m = /measure\s+([^-]+?)\s*(?:->.*)?$/.exec(st))) { ref(m[1]).forEach(q => put([q], [[q, mk('M')]])); continue; }
      if ((m = /^reset\s+(.+)$/.exec(st))) { ref(m[1]).forEach(q => put([q], [[q, mk('R0')]])); continue; }
      const ctl = []; while ((m = /^(ctrl|negctrl)\s*@\s*/.exec(st))) { ctl.push(m[1] === 'ctrl' ? 'c1' : 'c0'); st = st.slice(m[0].length); }
      m = /^([a-z]\w*)\s*(?:\((.*)\))?\s+([^()]+)$/i.exec(st);
      if (!m) throw new Error(tr`I can’t read the line “${st.slice(0, 60)}”`);
      let nm = m[1].toLowerCase(), k = nctl[nm] || 0;
      if (k) { for (let i = 0; i < k; i++) ctl.push('c1'); nm = nm === 'cnot' ? 'x' : nm.slice(k); }
      if (!(nm in names)) throw new Error(tr`Unknown gate “${m[1]}”`);
      const g = names[nm], ps = m[2] ? m[2].split(',').map(x => x.trim()) : null, qs = m[3].split(',').map(ref);
      if (G[g].ps && (!ps || ps.length !== G[g].ps.length)) throw new Error(tr`Missing parameters in “${m[1]}”`);
      if (ps) ps.forEach(x => evalExpr(x, 0));
      const need = ctl.length + (G[g].two ? 2 : 1);
      if (qs.length !== need) throw new Error(tr`“${m[1]}” needs ${need} qubits`);
      const L = Math.max(...qs.map(a => a.length));
      for (let i = 0; i < L; i++) {
        const a = qs.map(x => x.length === 1 ? x[0] : x[i]);
        if (new Set(a).size !== a.length || a.some(x => x == null)) throw new Error(tr`Repeated qubits in “${st.slice(0, 40)}”`);
        put(a, a.map((q, j) => [q, j < ctl.length ? mk(ctl[j]) : mk(g, ps && ps.slice())]));
      }
    }
    if (!n) throw new Error(tr`No qubit declaration found`);
    return normalize(place, n);
  }
  function fromJson(js) {
    if (!js || !Array.isArray(js.cols)) throw new Error(tr`The “cols” list is missing`);
    if (js.cols.length > MAXC) throw new Error(tr`The maximum is ${MAXC} columns`);
    if (js.app !== 'modern-quirk') return fromQuirk(js);
    if (!Number.isInteger(js.n) || js.n < 1 || js.n > MAXN) throw new Error(tr`The number of qubits goes from 1 to ${MAXN}`);
    return normalize(js.cols.map(c => { const o = []; for (const q in c) { const g = c[q], d = Object.hasOwn(G, g.g) && G[g.g]; if (!d) throw new Error(tr`Unknown gate: ${g.g}`); if (!(+q >= 0 && +q < js.n)) throw new Error(tr`Qubit out of range`); o[+q] = mk(g.g, d.ps && Array.isArray(g.p) && g.p.length === d.ps.length ? g.p.map(String) : null, d.span && Number.isInteger(g.s) && g.s > 0 ? g.s : null); } return o; }), js.n);
  }
  const toJson = circ => ({ app: 'modern-quirk', n: circ.n, cols: circ.cols.map(c => { const o = {}; c.forEach((g, q) => { if (g) o[q] = g; }); return o; }) });
  function parse(text) {
    text = text.trim(); if (!text) throw new Error(tr`Paste a circuit first`);
    const h = text.indexOf('#circuit=');
    if (h >= 0) { let j = text.slice(h + 9); try { j = decodeURIComponent(j); } catch (er) { /* ya estaba decodificado */ } return fromJson(readJson(j)); }
    if (text[0] === '{') return fromJson(readJson(text));
    return fromQasm(text);
  }
  function readJson(j) { try { return JSON.parse(j); } catch (er) { throw new Error(tr`The JSON is incomplete or malformed`); } }

  const api = { G, evalExpr, usesT, qftOps, regOps, run, span, mk, columnInfo, toQuirk, toJson, parse, normalize, entropy1, MAXN };
  root.MQ = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
