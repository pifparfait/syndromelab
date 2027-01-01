// Editor de circuitos
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const num = tr.num, pc = tr.pct; // pc(0.5, 1) = 50%
const { G, span, mk } = MQ, CW = 54, RH = 54, LEFT = 58, TOP = 26, ALIVE = () => !$('v-circuito').hidden;
const simPool = makePool(1);

// ---------- ejemplos ----------
const cell = s => { if (!s) return null; const m = /^(\w+)(?:\(([^]*)\))?(?::(\d+))?$/.exec(s); return mk(m[1], m[2] ? m[2].split(';') : null, m[3] ? +m[3] : null); };
const ex = (n, ...cols) => { // celdas: 'H', 'RX(pi/2)', 'QFT:3', '' = vacía
  return { n, cols: cols.map(c => { const v = c.split(' ').map(x => cell(x === '.' ? '' : x)); while (v.length < n) v.push(null); return v; }) };
};
const EX = {
  'First steps': {
    'Bell pair': ex(2, 'H', 'c1 X'),
    '5-qubit GHZ state': ex(5, 'H', 'c1 X', '. c1 X', '. . c1 X', '. . . c1 X'),
    'Teleportation': ex(3, 'XP(t)', 'ZP(2t)', 'DB H', '. c1 X', 'c1 X', 'H', 'M M', '. c1 X', 'c1 . Z', '. . DB'),
    'Bell inequality test (CHSH)': ex(5, 'H', 'c1 . . . X', 'XP(-1/4) H . H', '. M . M', 'XP(1/2) c1', '. . . c1 XP(1/2)', 'M . . . M', '. c1 X c1', 'c1 . X', '. . X . c1', '. . X', '. . DP'),
    'Delayed-choice quantum eraser': ex(5, '. . H', 'X . c1', '. QFT:4', '. M M M M', 'H', 'PS0'),
    'Superdense coding (sends 11)': ex(2, 'H', 'c1 X', 'X', 'Z', 'c1 X', 'H', 'M M'),
  },
  'Algorithms': {
    'Bernstein-Vazirani (secret 1011)': ex(5, 'H H H H X', '. . . . H', 'c1 . . . X', '. c1 . . X', '. . . c1 X', 'H H H H H'),
    'Grover: search for |101⟩': ex(3, 'H H H', ...[1, 2].flatMap(() => ['c1 c0 Z', 'H H H', 'X X X', 'c1 c1 Z', 'X X X', 'H H H'])),
    'Fourier transform': ex(5, 'X . X', 'QFT:5'),
    'Fourier clock (animated)': ex(4, 'H H H H', 'ZP(2t) ZP(4t) ZP(8t) ZP(16t)', 'IQFT:4'),
    'Phase estimation (5/16)': ex(5, 'H H H H X', 'c1 . . . P(2pi*5/16)', '. c1 . . P(4pi*5/16)', '. . c1 . P(8pi*5/16)', '. . . c1 P(16pi*5/16)', 'IQFT:4'),
    'MaxCut on a square (QAOA)': ex(4, 'H H H H', ...[['pi/2', 'pi/4'], ['3pi/4', '-pi/2']].flatMap(([g, b]) => [`RZZ(${g}) RZZ(${g})`, `. RZZ(${g}) RZZ(${g})`, `. . RZZ(${g}) RZZ(${g})`, `RZZ(${g}) . . RZZ(${g})`, Array(4).fill(`RX(${b})`).join(' ')])),
    'H₂ molecule ground state (VQE)': ex(4, '. . RY(-0.2097)', '. . c1 X', 'X . c0', '. X c0'),
    'Magnetic chain in time (Ising)': ex(5, ...Array(4).fill(0).flatMap(() => ['RZZ(-pi*t/2) RZZ(-pi*t/2)', '. RZZ(-pi*t/2) RZZ(-pi*t/2)', '. . RZZ(-pi*t/2) RZZ(-pi*t/2)', '. . . RZZ(-pi*t/2) RZZ(-pi*t/2)', Array(5).fill('RX(-pi*t/2)').join(' ')])),
    'Reversible addition (3 + 6)': (() => { // sumador de Cuccaro: q0 acarreo, B en q1 q3 q5, A en q2 q4 q6, q7 acarreo final
      const n = 8, col = o => Array.from({ length: n }, (_, q) => o[q] || '.').join(' '), cx = (c, t) => col({ [c]: 'c1', [t]: 'X' }), T = (a, b, t) => col({ [a]: 'c1', [b]: 'c1', [t]: 'X' }), U = [[0, 1, 2], [2, 3, 4], [4, 5, 6]];
      return ex(n, col({ 2: 'X', 4: 'X', 3: 'X', 5: 'X' }), ...U.flatMap(([c, b, a]) => [cx(a, b), cx(a, c), T(c, b, a)]), cx(6, 7), ...U.reverse().flatMap(([c, b, a]) => [T(c, b, a), cx(a, c), cx(c, b)]));
    })(),
    'Multiplication in GF(8) (3 × 6)': (() => { // A en q0-q2, B en q3-q5, resultado en q6-q8, módulo x³ + x + 1
      const n = 9, col = o => Array.from({ length: n }, (_, q) => o[q] || '.').join(' '), red = [1, 2, 4, 3, 6], r = [col({ 0: 'X', 1: 'X', 4: 'X', 5: 'X' })];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let b = 0; b < 3; b++) if (red[i + j] >> b & 1) r.push(col({ [i]: 'c1', [3 + j]: 'c1', [6 + b]: 'X' }));
      return ex(n, ...r);
    })(),
    'Shor: period of 7ˣ mod 15': ex(7, 'H H H X', 'c1 . . MULM(7;15):4', '. c1 . MULM(4;15):4', 'IQFT:3', 'M M M'),
  },
  'Noise and correction': {
    'Bell pair with depolarizing noise': ex(2, 'H', 'c1 X', 'DEP(t/2) DEP(t/2)'),
    'Breaking symmetry without randomness': ex(4, 'H', '. . H', 'c1 X', '. . c1 X', '. SWAP . SWAP', 'c1 X', '. . c1 X', 'SX c0', '. . SX c0', '. SX . SX', 'M M M M'),
    'Bell pair from a parity check': ex(2, 'H H', 'PZZ PZZ', 'DB DB'),
    'Bell pair with a correction table': ex(5, 'H . H . H', 'c1 . . X', '. c1 . X', '. . c1 X', '. X . . c1', '. . . M H', '. . . . M', 'Z Z Z c0 c1', '. . X c1 c0', 'Z Z Y c1 c1', 'c1 . X', 'H H'),
    'Magic state distillation (15 to 1)': (() => { // q0 a q3 comprueban, q4 sale destilado, q5 es un estado sin destilar para comparar
      const o = ['H H H H H H']; let v = 0; for (let i = 1; i <= 16; i++) { const w = i === 16 ? 0 : i ^ i >> 1, b = Math.log2(v ^ w); v = w; o.push(Array.from({ length: 5 }, (_, q) => q === b ? 'c1' : q === 4 ? 'X' : '.').join(' ')); if (w) o.push(`. . . . Tdg${i === 1 ? ' T' : ''}`, `. . . . PF(0.05)${i === 1 ? ' PF(0.05)' : ''}`); }
      return ex(6, ...o, 'PSP PSP PSP PSP', '. . . . DB DB');
    })(),
    '3-qubit repetition with noise': ex(4, 'RY(pi/3) . . RY(pi/3)', 'DB . . DB', 'c1 X', 'c1 . X', 'BF(0.1) BF(0.1) BF(0.1) BF(0.1)', 'c1 X', 'c1 . X', 'X c1 c1', 'DB . . DB'),
  },
};
{ // las columnas con varios CNOT en paralelo comparten controles, así que el código de Shor se escribe CNOT a CNOT
  const cx = (a, b) => { const v = Array(9).fill('.'); v[a] = 'c1'; v[b] = 'X'; return v.join(' '); }, bl = (f) => [0, 3, 6].map(f), one = (g, q) => { const v = Array(9).fill('.'); v[q] = g; return v.join(' '); };
  EX['Noise and correction']['Shor code against a Y error'] = ex(9, 'RY(pi/3)', cx(0, 3), cx(0, 6), 'H . . H . . H', ...bl(b => cx(b, b + 1)), ...bl(b => cx(b, b + 2)), one('Y', 4),
    ...bl(b => cx(b, b + 1)), ...bl(b => cx(b, b + 2)), 'X c1 c1', '. . . X c1 c1', '. . . . . . X c1 c1', 'H . . H . . H', cx(0, 3), cx(0, 6), 'X . . c1 . . c1', 'DB');
}

// qué mirar en cada ejemplo
const ABOUT = {
  'Bell inequality test (CHSH)': 'Two players win 85.4% of the rounds. Without entanglement, no strategy passes 75%.',
  'Delayed-choice quantum eraser': 'The histogram shows interference fringes. Delete the H on q0 and they vanish, because q0 then tells the path.',
  'MaxCut on a square (QAOA)': 'Two rounds are enough here: only the two perfect cuts, 0101 and 1010, remain.',
  'H₂ molecule ground state (VQE)': 'The optimal angle gives −1.1362 hartree, the exact energy in this basis. It needs only 3 CNOTs.',
  'Magnetic chain in time (Ising)': 'Four Trotter steps. Move t to see the spins turn and get entangled.',
  'Multiplication in GF(8) (3 × 6)': 'Arithmetic used in cryptography. In this field 3 × 6 = 1, so 6 is the inverse of 3. The result is in q6 q7 q8, with the lowest bit in q6.',
  'Reversible addition (3 + 6)': 'Cuccaro adder. A = 3 stays in q2 q4 q6, and q1 q3 q5 q7 end with the sum, 9.',
  'Breaking symmetry without randomness': 'Both sides, q0 q1 and q2 q3, run the same steps, yet they always end up different.',
  'Bell pair with a correction table': 'Two measurements create the pair, and both results together decide the correction. The last CNOT and H undo it, so q0, q1 and q2 always end in 0.',
  'Bell pair from a parity check': 'No CNOT here: measuring only the ZZ parity leaves the two qubits entangled. Lattice surgery works this way.',
  'Magic state distillation (15 to 1)': 'Every T gate fails 5% of the time. The distilled qubit q4 fails about 0.5%, against 5% for q5.',
};
let about = null;

// ---------- estado del editor ----------
let C = EX['Algorithms']['Grover: search for |101⟩'], undo = [], redo = [], upto = null, sel = null, armed = null, R = null, T = 0, playing = !matchMedia('(prefers-reduced-motion:reduce)').matches, shots = null, busy = false, dirty = false;
const copy = c => JSON.parse(JSON.stringify(c));
const usesT = c => c.cols.some(col => col.some(g => g && g.p && g.p.some(MQ.usesT)));
let live = usesT(C), running = false, runTimer = 0;
const simHint = () => tr`Runs the circuit column by column and measures at the end.`;
const at = (k, q) => { // puerta que ocupa la celda, aunque empiece más arriba
  const col = C.cols[k]; if (!col) return null;
  for (let r = q; r >= 0; r--) if (col[r] && r + span(col[r]) > q) return { k, q: r, g: col[r] };
  return null;
};
function compact() { const keep = [], map = []; C.cols.forEach((c, i) => { map[i] = keep.length; if (c.some(Boolean)) keep.push(c); }); if (sel) sel.k = map[sel.k] == null ? keep.length : map[sel.k]; C.cols = keep; if (upto != null && upto >= C.cols.length) upto = null; }
function commit(f) { undo.push(JSON.stringify(C)); if (undo.length > 200) undo.shift(); redo = []; about = null; C = copy(C); f(); compact(); changed(); }
function changed() { stopRun(); $('simline').textContent = simHint(); simMsg = simHint; live = usesT(C); shots = null; $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; $('time').hidden = !live; draw(); inspector(); sim(); try { localStorage.setItem('mq-circ', JSON.stringify(MQ.toJson(C))); } catch (er) { /* sin almacenamiento */ } if (live) tick(); if (self.codeSync) codeSync(); }
function put(k, q, g, insert) {
  if (span(g) > C.n) g.s = C.n; q = Math.max(0, Math.min(q, C.n - span(g)));
  while (C.cols.length < k) C.cols.push(Array(C.n).fill(null));
  if (insert || k >= C.cols.length) C.cols.splice(k, 0, Array(C.n).fill(null));
  for (let j = q; j < q + span(g); j++) { const o = at(k, j); if (o) C.cols[k][o.q] = null; }
  C.cols[k][q] = g; sel = { k, q };
}
// Grupos de la paleta que colocan varias celdas de una vez
const PRE = { CX: ['CNOT', 'CNOT: flips the target if the control is |1⟩', 'c1 X'], CY: ['CY', 'Applies Y to the target if the control is |1⟩', 'c1 Y'], CZ: ['CZ', 'Flips the phase if both are |1⟩', 'c1 Z'], CCX: ['CCX', 'Toffoli: flips the target if both controls are |1⟩', 'c1 c1 X'],
  X4: ['X¼', 'Eighth turn about X', 'XP(1/4)'], X4dg: ['X⁻¼', 'Inverse eighth turn about X', 'XP(-1/4)'], Y4: ['Y¼', 'Eighth turn about Y', 'YP(1/4)'], Y4dg: ['Y⁻¼', 'Inverse eighth turn about Y', 'YP(-1/4)'], DEC: ['−k', 'Subtracts k from the register (mod 2ⁿ)', 'ADD(-1):3'],
  ADDA: ['+A', G.ADDA.d, 'INA:2 ADDA:2'], SUBA: ['−A', G.SUBA.d, 'INA:2 SUBA:2'], MAC: ['+AB', G.MAC.d, 'INA:2 INB:2 MAC:3'], MSC: ['−AB', G.MSC.d, 'INA:2 INB:2 MSC:3'],
  ...Object.fromEntries(['LT', 'GT', 'LE', 'GE', 'EQ', 'NE'].map(k => [k, [G[k].l, G[k].d, `INA:2 INB:2 ${k}`]])) };
const info_ = id => PRE[id] ? { l: PRE[id][0], d: PRE[id][1] } : id === 'SWAP' ? { l: 'SWAP', d: 'Swaps two qubits' } : G[id], pickG = id => PRE[id] ? { g: id } : mk(id);
const cellsOf = g => PRE[g.g] ? PRE[g.g][2].split(' ').map(cell) : G[g.g].two || G[g.g].many ? [copy(g), copy(g)] : null;
function place(k, q, g, insert) { // desde la paleta: si es un grupo, va en una columna propia
  const L = cellsOf(g), H = L && L.reduce((a, x) => a + span(x), 0), free = !C.cols[k] || !C.cols[k].some(Boolean); if (!L) return put(k, q, g, insert);
  if (L.length === 1) return put(k, q, L[0], insert); if (!insert && !free && G[g.g] && G[g.g].many && C.cols[k].some(x => x && x.g === g.g)) return put(k, q, copy(g)); // otra casilla para la misma paridad
  if (H > MQ.MAXN) return; while (C.n < H) { C.n++; C.cols.forEach(c => c.push(null)); }
  q = Math.max(0, Math.min(q, C.n - H)); if (!insert && !free) { k++; insert = k < C.cols.length && C.cols[k].some(Boolean); }
  let r = q; L.forEach((x, i) => { put(k, r, x, insert && !i); r += span(x); }); sel = { k, q: r - span(L[L.length - 1]) };
}
function load(c, keepHash, name) { undo.push(JSON.stringify(C)); redo = []; C = copy(c); about = name && ABOUT[name] ? name : null; upto = null; sel = null; T = 0; $('scroll').scrollLeft = 0; if (!keepHash) location.hash = 'circuito'; changed(); }

// ---------- dibujo ----------
const mixc = p => `color-mix(in oklab,var(--w0),var(--one) ${Math.round(Math.max(0, Math.min(1, p)) * 100)}%)`;
const FAM = {}; Object.entries({ f1: 'H S Sdg T Tdg GP', f2: 'X Y Z SX SXdg SY SYdg I X4 X4dg Y4 Y4dg', f8: 'CX CY CZ CCX SWAP RXX RYY RZZ ISWAP ISWAPdg SQSW SQSWdg', f3: 'c1 c0 cp cm cyp cym', f4: 'RX RY RZ P XP YP ZP U', f5: 'QFT IQFT ADD DEC MULM GRAD REV ROTL ROTR INA INB ADDA SUBA MAC MSC LT GT LE GE EQ NE', f6: 'BF YF PF DEP AD PD', f7: 'M MX MY R0 PS0 PS1 PSP PSM PSI PSJ PZZ PXX DB DP' }).forEach(([f, l]) => l.split(' ').forEach(g => FAM[g] = f)); // color de cada familia
const sub = g => g.p ? (g.g === 'MULM' ? '' : g.p.join(', ')) : '';
const lab = g => { if (g.g === 'MULM') return '×' + g.p[0] + ' mod ' + g.p[1]; if (g.g === 'ADD') return /^-/.test(g.p[0]) ? '−' + g.p[0].slice(1) : '+' + g.p[0]; return tr(info_(g.g).l); };
function sphere(cx, cy, r, v) { // esfera de Bloch: X hacia el lector (abajo-izquierda), Y a la derecha, Z arriba
  const px = cx + r * (v[1] - .38 * v[0]), py = cy + r * (-v[2] + .28 * v[0]), len = Math.hypot(...v);
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="var(--key)" stroke="var(--mute)"/><ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${r * .28}" fill="none" stroke="var(--line)"/><path d="M${cx} ${cy - r}V${cy + r}" stroke="var(--line)"/><path d="M${cx} ${cy}L${px.toFixed(1)} ${py.toFixed(1)}" stroke="var(--one)" stroke-width="2.5"/><circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${len < .02 ? 4 : 3.5}" fill="var(--one)"/>`;
}
function gateSvg(g, k, q, off, err) {
  const x = LEFT + k * CW + CW / 2, y = TOP + q * RH + RH / 2, d = G[g.g], s = span(g), t = esc(lab(g));
  let b = '';
  if (d.ctl && d.ax === 'Y') b = `<circle cx="${x}" cy="${y}" r="9" fill="var(--card)" stroke="var(--ink)" stroke-width="2"/><path d="M${x - 6.4} ${y + 6.4}l12.8-12.8${d.val ? `M${x - 6.4} ${y - 6.4}l12.8 12.8` : ''}" stroke="var(--ink)" stroke-width="2"/>`;
  else if (d.ctl) b = d.ax ? `<circle cx="${x}" cy="${y}" r="9" fill="var(--card)" stroke="var(--ink)" stroke-width="2"/><path d="M${x - 9} ${y}h18${d.val ? `M${x} ${y - 9}v18` : ''}" stroke="var(--ink)" stroke-width="2"/>` : `<circle cx="${x}" cy="${y}" r="7" fill="${d.val ? 'var(--ink)' : 'var(--card)'}" stroke="var(--ink)" stroke-width="2.5"/>`;
  else if (g.g === 'SWAP') b = `<path d="M${x - 8} ${y - 8}l16 16m0-16l-16 16" stroke="var(--ink)" stroke-width="3"/>`;
  else if (g.g === 'DB' || g.g === 'DP') {
    const v = R && R.wires && R.wires[k + 1] && R.wires[k + 1][q], p = v ? (1 - v[2]) / 2 : null; b = `<rect class="b" x="${x - 21}" y="${y - 21}" width="42" height="42" rx="4"/>`;
    b += v ? g.g === 'DB' ? sphere(x, y, 17, v) : `<rect x="${x - 21}" y="${y + 21 - 42 * p}" width="42" height="${42 * p}" fill="var(--one)" opacity=".35"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="13" font-weight="600">${num(p * 100, 1)}</text>` : `<text x="${x}" y="${y + 5}" text-anchor="middle" font-size="13">${t}</text>`;
  } else {
    const h = (s - 1) * RH + 40, L = lab(g).length, pr = g.g === 'ADD' ? '' : sub(g);
    b = `<rect class="b" x="${x - 21}" y="${y - 20}" width="42" height="${h}" rx="2"/>${g.g === 'M' ? '' : `<rect class="fb" x="${x - 21}" y="${y - 20}" width="5" height="${h}"/>`}`;
    if (s > 1 && L > 5) b += `<text transform="translate(${x + 5} ${y - 20 + h / 2})rotate(-90)" text-anchor="middle" font-size="15" font-weight="600">${t}</text>`;
    else b += `<text x="${x}" y="${y - 20 + h / 2 + (pr ? 0 : 6)}" text-anchor="middle" font-size="${L > 4 ? 11 : L > 3 ? 13 : 17}" font-weight="600"${L > 6 ? ' textLength="38" lengthAdjust="spacingAndGlyphs"' : ''}>${t}</text>`;
    if (pr) b += `<text x="${x}" y="${y - 20 + h / 2 + 14}" text-anchor="middle" font-size="11">${esc(pr.length > 7 ? pr.slice(0, 6) + '…' : pr)}</text>`;
  }
  return `<g class="gate ${FAM[g.g]}${d.nu && d.ps ? ' n' : ''}${d.disp ? ' d' : ''}${g.g === 'M' ? ' inv' : ''}${err ? ' badg' : ''}${off ? ' off' : ''}" data-k="${k}" data-q="${q}"><title>${esc(tr(d.d) + (err ? '. ' + err : ''))}</title><rect x="${x - 23}" y="${y - 23}" width="46" height="${(s - 1) * RH + 46}" fill="transparent"/>${b}</g>`;
}
function draw() {
  const n = C.n, sc = $('scroll'), W = Math.max(sc.clientWidth, LEFT + (C.cols.length + 2) * CW), H = TOP + n * RH + 8, nc = Math.floor((W - LEFT) / CW), end = upto == null ? C.cols.length : upto, X = k => LEFT + k * CW, out = [];
  const w = R && R.n === n ? R.wires : null, X0 = k => k ? X(k - 1) + CW / 2 : LEFT - 12;
  for (let q = 0; q < n; q++) {
    const y = TOP + q * RH + RH / 2; out.push(`<text x="4" y="${y + 5}" font-size="13">q${q}</text><text x="32" y="${y + 5}" font-size="13" style="fill:var(--mute)"> |0⟩</text>`);
    for (let k = 0; k <= C.cols.length; k++) {
      const x1 = k ? X0(k) : LEFT - 2, x2 = k === C.cols.length ? W : X(k) + CW / 2, off = k > end, v = !off && w && w[k] && w[k][q], ms = R && R.measAt && R.measAt[k] && R.measAt[k][q], c = v ? mixc((1 - v[2]) / 2) : 'var(--w0)';
      if (v && Math.hypot(...v) < .985) out.push(`<path d="M${x1} ${y}H${x2}" stroke="${c}" stroke-width="13" opacity=".2"/>`);
      out.push(ms && !off ? `<path d="M${x1} ${y - 2.5}H${x2}M${x1} ${y + 2.5}H${x2}" stroke="${c}" stroke-width="1.6"/>` : `<path d="M${x1} ${y}H${x2}" stroke="${c}" stroke-width="2.4"${off ? ' opacity=".3"' : ''}/>`);
    }
  }
  if (end && (upto != null || running)) out.push(`<rect x="${X(end - 1) + 1}" y="${TOP}" width="${CW - 2}" height="${n * RH}" rx="6" fill="var(--one)" opacity=".14"/>`);
  C.cols.forEach((col, k) => {
    const info = MQ.columnInfo(col, T), ctl = info.ctl, off = k >= end;
    const inp = col.some(g => g && G[g.g].input);
    [info.sw, ...info.pairs.map(p => p.slice(1)), ...info.par.map(([, qs]) => [qs[0], qs[qs.length - 1]])].forEach(p => { if (!ctl.length && !inp && p.length === 2) out.push(`<path d="M${X(k) + CW / 2} ${TOP + p[0] * RH + RH / 2}V${TOP + p[1] * RH + RH / 2}" stroke="var(--ink)" stroke-width="2"${off ? ' opacity=".3"' : ''}/>`); });
    if (ctl.length || inp) { const qs = []; col.forEach((g, q) => { if (g && !G[g.g].disp && (ctl.length || G[g.g].input || G[g.g].need || G[g.g].cmp)) { qs.push(q); } }); if (qs.length > 1) out.push(`<path d="M${X(k) + CW / 2} ${TOP + Math.min(...qs) * RH + RH / 2}V${TOP + Math.max(...qs) * RH + RH / 2}" stroke="var(--ink)" stroke-width="2"${off ? ' opacity=".3"' : ''}/>`); }
    col.forEach((g, q) => { if (g) out.push(gateSvg(g, k, q, off, info.bad[q] || (R && R.bad && R.bad[k + ',' + q]))); });
  });
  if (sel) { const g = C.cols[sel.k] && C.cols[sel.k][sel.q]; out.push(`<rect x="${X(sel.k) + 2}" y="${TOP + sel.q * RH + 2}" width="${CW - 4}" height="${span(g) * RH - 4}" rx="7" fill="none" stroke="var(--z)" stroke-width="2.5" pointer-events="none"/>`); }
  const hx = X(end); // cabezal de tiempo
  out.push(`<rect id="drop" fill="var(--one)" opacity=".3" rx="6" pointer-events="none" width="0" height="0"/><g id="head" style="cursor:ew-resize;touch-action:none"><title>${tr`Drag to see the state at another moment`}</title><rect x="${hx - 22}" y="0" width="44" height="24" fill="transparent"/><path d="M${hx} 20V${H}" stroke="var(--one)" stroke-width="2"/><path d="M${hx - 9} 2h18v11l-9 9l-9-9z" fill="var(--one)"/></g>`);
  const s = $('circ'); s.setAttribute('width', W); s.setAttribute('height', H); s.innerHTML = out.join(''); s._nc = nc;
  // finales de cable
  const e = $('ends'), ew = 118; e.setAttribute('width', ew); e.setAttribute('height', H); let o = `<text x="10" y="17" font-size="13" style="fill:var(--mute)">P(1)</text><text x="66" y="17" font-size="13" style="fill:var(--mute)">Bloch</text>`;
  if (R && R.n === n && R.bloch) R.bloch.forEach((v, q) => { const y = TOP + q * RH, p = (1 - v[2]) / 2; o += `<rect x="8" y="${y + 7}" width="46" height="40" rx="4" fill="var(--key)"/><rect x="8" y="${y + 47 - 40 * p}" width="46" height="${40 * p}" fill="var(--one)" opacity=".4"/><text x="31" y="${y + 32}" text-anchor="middle" font-size="13" font-weight="600">${num(p * 100, 1)}%</text>` + sphere(88, y + 27, 21, v); });
  e.innerHTML = o; $('qn').textContent = n + (n > 1 ? ' qubits' : ' qubit'); $('qless').disabled = n <= 1; $('qmore').disabled = n >= MQ.MAXN;
}

// ---------- simular (siempre gana la última petición) ----------
function sim() {
  if (busy) { dirty = true; return; } busy = true; dirty = false; const c = C, key = JSON.stringify(c.cols.length) + c.n;
  simPool.add({ job: 'run', circ: c, opt: { t: T, upto, mutual: true } }).then(r => { busy = false; if (r.error) $('stats').textContent = r.error; else if (c.n === C.n && key === JSON.stringify(C.cols.length) + C.n) { R = r; show(); } if (dirty) sim(); });
}
let raf = 0, last = 0;
function tick() { if (raf) return; last = performance.now(); const f = now => { raf = 0; if (!live || !ALIVE() || !playing) return; T = (T + (now - last) / 10000) % 1; last = now; $('tt').value = T; if (!busy && !drag) sim(); raf = requestAnimationFrame(f); }; if (playing) raf = requestAnimationFrame(f); $('play').textContent = playing ? tr`Pause` : tr`Animate`; }

// ---------- botón Simular: recorre el circuito ----------
const and = (a, b) => tr`${a} and ${b}`;
function describe(k) { // qué hizo la columna k (contando desde 1)
  if (!k) return tr`Start: all qubits in |0⟩.`; const col = C.cols[k - 1], when = [], what = [], sw = [], seen = {};
  col.forEach((g, q) => {
    if (!g) return; const s = span(g), qs = s > 1 ? tr`q${q} to q${q + s - 1}` : 'q' + q;
    if (G[g.g].ctl) when.push(tr`q${q} is ${{ c1: '|1⟩', c0: '|0⟩', cp: '|−⟩', cm: '|+⟩', cyp: '|−i⟩', cym: '|i⟩' }[g.g]}`); else if (g.g === 'SWAP') sw.push('q' + q); else if (G[g.g].two && seen[g.g] == null) seen[g.g] = q; else if (G[g.g].two) what.push(tr`${lab(g) + (g.p ? `(${g.p.join(', ')})` : '')} on ${and('q' + seen[g.g], 'q' + q)}`); else if (G[g.g].disp || G[g.g].input) return; else if (G[g.g].many) { if (!col.slice(q + 1).some(h => h && h.g === g.g)) what.push(tr`measure the ${G[g.g].ax} parity of ${col.map((h, r) => h && h.g === g.g ? 'q' + r : '').filter(Boolean).reduce(and)}`); }
    else if (g.g === 'M') what.push(tr`measure ${qs}`); else if (g.g === 'R0') what.push(tr`reset ${qs}`); else what.push(tr`${lab(g) + (g.p && !/^(ADD|MULM)$/.test(g.g) ? `(${g.p.join(', ')})` : '')} on ${qs}`);
  });
  if (sw.length) what.push(tr`swap ${sw.reduce(and)}`); return tr`Column ${k} of ${C.cols.length}: ${what.join(', ') || tr`only displays or controls`}` + (when.length ? tr`, if ${when.reduce(and)}` : '') + '.';
}
let simMsg = simHint; const say_ = f => { simMsg = f; $('simline').textContent = f(); }; // se guarda como función para poder cambiar de idioma
function goTo(k) {
  k = Math.max(0, Math.min(C.cols.length, k)); upto = k === C.cols.length ? null : k; shots = null; say_(() => describe(k)); draw(); sim();
  const s = $('scroll'), x = LEFT + k * CW; if (x > s.scrollLeft + s.clientWidth - CW || x < s.scrollLeft + LEFT) s.scrollLeft = Math.max(0, x - s.clientWidth / 2);
}
function stopRun() { if (!running) return; running = false; clearTimeout(runTimer); $('run').textContent = tr`Simulate`; }
function startRun() {
  if (!C.cols.length) { say_(() => tr`The circuit is empty: add a gate first.`); return; }
  playing = false; tick(); running = true; FL = []; $('run').textContent = tr`Stop`; let k = 0; goTo(0);
  const next = () => {
    if (!running) return; if (!ALIVE()) return stopRun(); if (busy) { runTimer = setTimeout(next, 20); return; }
    if (k < C.cols.length) { goTo(++k); runTimer = setTimeout(next, +$('speed').value); return; }
    stopRun(); draw(); if (R && !R.dead) { $('shoot').onclick(); const best = Object.entries(shots).sort((a, b) => b[1] - a[1])[0]; const at_ = ket(+best[0], C.n); say_(() => tr`Done. In 1024 measurements, the most frequent was ${at_}: ${best[1]} times.`); } else say_(() => tr`Done. There is no state to measure: postselection discards every case.`);
  };
  runTimer = setTimeout(next, +$('speed').value);
}
$('run').onclick = () => { if (running) stopRun(); else startRun(); };
const nudge = d => { stopRun(); goTo((upto == null ? C.cols.length : upto) + d); };
$('back').onclick = () => nudge(-1); $('fwd').onclick = () => nudge(1);

// ---------- paneles ----------
const ket = (i, n) => '|' + i.toString(2).padStart(n, '0') + '⟩', LUT = Array.from({ length: 256 }, (_, i) => { const a = i / 256 * 2 * Math.PI; return [0, 2.1, 4.2].map(s => Math.round(255 * (.52 + .4 * Math.cos(a - s)))); });
const hue = (re, im) => LUT[Math.floor((Math.atan2(im, re) / (2 * Math.PI) + 1) * 256) % 256];
let ampGeo = null;
function show() {
  draw(); inner(); $('ampread').textContent = ''; const r = R, cnt = C.cols.reduce((a, c) => a + c.filter((g, i) => g && !G[g.g].disp && !G[g.g].input && !((G[g.g].two || G[g.g].many) && c.slice(0, i).some(h => h && h.g === g.g))).length, 0), errs = Object.values(r.bad);
  if (errs.length) $('stats').innerHTML = `<span class="err">${esc(errs[0])}. ${r.dead ? tr`There is no state to show.` : tr`That gate is ignored.`}</span>`;
  else $('stats').innerHTML = tr`${`<b>${cnt}</b> ` + (cnt === 1 ? tr`operation` : tr`operations`)} in <b>${num(r.ms, 1)} ms</b>` + ' · ' + (r.pure ? tr`pure state` : tr`mixed state` + (r.branches > 1 ? tr` (${r.branches} branches)` : '')) + (r.sampled ? tr`, approximated by sampling` : '') + (r.wires.length ? '' : ' · ' + tr`wires are not coloured for circuits this large`) + (r.keep < .99999 ? ' · ' + tr`postselection keeps <b>${pc(r.keep, 2)}</b>` : '') + (upto != null ? ' · ' + tr`showing after column ${upto} of ${C.cols.length}` : '');
  if (r.dead) { formula(); $('top').innerHTML = $('hax').innerHTML = ''; $('mi').innerHTML = ''; const c = $('amp'); c.getContext('2d').clearRect(0, 0, c.width, c.height); ampGeo = null; $('shoot').disabled = true; return; }
  $('shoot').disabled = false; amps(); top_(); ent(); formula();
}
// fórmula del estado mostrado, y la lista de fórmulas que va dejando Simular
let FL = [], FK = '', ftex = '';
const fkey = () => JSON.stringify(C);
function formula() {
  const r = R, k = r.end, s = r.dead ? { none: true } : FORMULA.state(r, k, 16), key = fkey(); if (key !== FK) { FK = key; FL = []; } ftex = s.tex || ''; $('ftex').disabled = !ftex; $('ftex').textContent = tr`Copy LaTeX`;
  $('fnote').textContent = s.none ? '' : (k ? tr`After column ${k}` : tr`At the start`) + (r.n > 1 ? tr`. Bit order: ${`q${r.n - 1}${r.n > 2 ? '…' : ' '}q0`}` : '') + (s.ap ? tr`. Rounded decimals` : '') + (r.sampled ? tr`. Approximate mixture` : '') + '.';
  const body = s.mixed ? s.rows.map(x => `<div class="mxr"><b>${pc(x.p)}</b>${x.html}</div>`).join('') + (s.more > 0 ? `<div class="mxr"><b>${tr`and ${num(s.more, 0)} more, less likely cases`}</b></div>` : '') : s.html;
  $('fnow').innerHTML = s.none ? `<span class="note">${r.dead ? tr`Postselection discards every case: there is no state.` : tr`This state mixes too many cases to write down. The panels below show its probabilities.`}</span>` : s.mixed ? `<div class="note">${tr`Mixture: with each probability, the state is`}</div>${body}` : `<div>${body}</div>${s.prod ? `<div class="sep"><b>${tr`By qubit`}</b>${s.prod}</div>` : ''}`;
  if (running || FL.length) { FL[k] = s.none ? `<span class="note">${tr`no formula`}</span>` : s.mixed ? s.rows.slice(0, 3).map(x => `<span class="nb"><small>${pc(x.p)}</small> ${x.html}</span>`).join(' &nbsp; ') + (s.rows.length > 3 || s.more > 0 ? ' …' : '') : FORMULA.state(r, k, 8).short; }
  $('flog').innerHTML = FL.map((h, i) => h ? `<li><button data-k="${i}" aria-current="${i === k}"><small>${esc(describe(i))}</small><span class="f">${h}</span></button></li>` : '').join(''); const cur = $('flog').querySelector('[aria-current=true]'); if (cur && running) $('flog').scrollTop = cur.offsetTop - $('flog').offsetTop - $('flog').clientHeight + cur.offsetHeight + 8;
}
$('flog').onclick = e => { const b = e.target.closest('button'); if (b) { stopRun(); goTo(+b.dataset.k); } };
$('ftex').onclick = () => { const no = () => { $('fnow').innerHTML = `<textarea readonly rows="3" aria-label="LaTeX">${esc(ftex)}</textarea>`; $('fnow').firstChild.select(); $('ftex').textContent = tr`Use Ctrl+C`; }; try { navigator.clipboard.writeText(ftex).then(() => $('ftex').textContent = tr`Copied`, no); } catch (er) { no(); } };
function amps() {
  const r = R, n = r.n, cx = 1 << Math.ceil(n / 2), cy = 1 << Math.floor(n / 2), c = $('amp'), W = c.clientWidth, dpr = Math.min(2, devicePixelRatio || 1), s = Math.min(W / cx, n < 4 ? 120 : 74), H = s * cy, g = c.getContext('2d');
  $('ampnote').textContent = r.pure ? tr`Area: probability. Colour and needle: phase.` : tr`Mixed state: only probabilities are available.`;
  c.style.height = H + 'px'; c.width = W * dpr; c.height = H * dpr; ampGeo = { cx, cy, s, top: null }; g.setTransform(dpr, 0, 0, dpr, 0, 0); const cs = getComputedStyle(c), ink = cs.color, key = getComputedStyle($('lang')).getPropertyValue('--key') && getComputedStyle($('back')).backgroundColor;
  if (s >= 9) {
    for (let i = 0; i < 1 << n; i++) {
      const x = (i % cx + .5) * s, y = (Math.floor(i / cx) + .5) * s, R0 = s * .46, p = r.probs[i]; g.fillStyle = key; g.beginPath(); g.arc(x, y, R0, 0, 7); g.fill();
      if (p < 1e-7) continue; const m = Math.sqrt(p); g.fillStyle = r.pure ? `rgb(${hue(r.re[i], r.im[i])})` : ink; g.beginPath(); g.arc(x, y, Math.max(1, R0 * m), 0, 7); g.fill();
      if (r.pure && s > 14) { const a = Math.atan2(r.im[i], r.re[i]); g.strokeStyle = ink; g.lineWidth = Math.max(1, s / 30); g.beginPath(); g.moveTo(x, y); g.lineTo(x + R0 * Math.cos(a), y - R0 * Math.sin(a)); g.stroke(); }
    }
  } else {
    // con muchos qubits cada celda de pantalla enseña la amplitud mayor de su bloque
    const f = Math.max(1, cx / 64), gx = cx / f, gy = Math.max(1, cy / f), top = new Int32Array(gx * gy).fill(-1); let mx = 0;
    for (let i = 0; i < r.probs.length; i++) { const p = r.probs[i]; if (p > mx) mx = p; const b = Math.floor(Math.floor(i / cx) / f) * gx + Math.floor((i % cx) / f); if (top[b] < 0 || p > r.probs[top[b]]) top[b] = i; }
    const im = new ImageData(gx, gy), dark = matchMedia('(prefers-color-scheme:dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark', B0 = dark ? 48 : 236;
    for (let c2 = 0; c2 < top.length; c2++) { const i = top[c2], a = Math.sqrt(r.probs[i] / mx), q = r.pure ? hue(r.re[i], r.im[i]) : dark ? [240, 240, 240] : [10, 10, 10]; for (let j = 0; j < 3; j++) im.data[4 * c2 + j] = B0 + (q[j] - B0) * a; im.data[4 * c2 + 3] = 255; }
    const o = document.createElement('canvas'); o.width = gx; o.height = gy; o.getContext('2d').putImageData(im, 0, 0); ampGeo.top = top; ampGeo.f = f; ampGeo.gx = gx; g.imageSmoothingEnabled = false; g.drawImage(o, 0, 0, cx * s, cy * s);
  }
}
$('amp').addEventListener('pointermove', e => {
  if (!ampGeo || !R || !R.probs) return; const b = $('amp').getBoundingClientRect(), x = Math.floor((e.clientX - b.left) / ampGeo.s), y = Math.floor((e.clientY - b.top) / ampGeo.s), i = ampGeo.top ? ampGeo.top[Math.floor(y / ampGeo.f) * ampGeo.gx + Math.floor(x / ampGeo.f)] : y * ampGeo.cx + x; if (x < 0 || y < 0 || x >= ampGeo.cx || y >= ampGeo.cy) return;
  $('ampread').textContent = ket(i, R.n) + '  ' + pc(R.probs[i], 3) + (R.pure ? `  ${num(R.re[i], 4)} ${R.im[i] < 0 ? '−' : '+'} ${num(Math.abs(R.im[i]), 4)}i` : '');
});
let topBest = '';
function top_() {
  const p = R.probs, best = []; let min = 1e-6;
  for (let i = 0; i < p.length; i++) if (p[i] > min) { best.push(i); if (best.length > 64) { best.sort((a, b) => p[b] - p[a] || a - b); best.length = 10; min = p[best[9]]; } }
  best.sort((a, b) => p[b] - p[a] || a - b); const all = p.length <= 32, rest = all ? Array.from(p, (_, i) => i) : best.slice(0, 10).sort((a, b) => a - b);
  const top = Math.max(...rest.map(i => p[i]), shots ? Math.max(...rest.map(i => (shots[i] || 0) / 1024)) : 0), mx = $('hfull').checked ? 1 : [.02, .04, .1, .2, .4, .6, .8, 1].find(v => v >= top - 1e-9) || 1; // el eje acaba en un número redondo
  $('hax').innerHTML = [0, 1, 2, 3, 4].map(i => `<span style="bottom:${i * 25}%">${pc(mx * i / 4, mx < .04 ? 2 : mx < .3 ? 1 : 0)}</span>`).join(''); $('top').style.setProperty('--ow', Math.max(all && R.n > 4 ? 34 : 44, 8 * R.n + 26) + 'px');
  $('top').innerHTML = rest.map(i => `<div class="o"><code>${ket(i, R.n)}</code><span class="trk"><i style="height:${p[i] / mx * 100}%"></i>${shots ? `<u style="bottom:${(shots[i] || 0) / 1024 / mx * 100}%"></u>` : ''}</span><span>${shots ? (shots[i] || 0) + ' ×' : pc(p[i], p[i] > .9995 || !p[i] ? 0 : 1)}</span></div>`).join('');
  const best_ = best[0], id = R.n + ':' + best_, box = $('top'), el = box.children[rest.indexOf(best_)]; // si la barra mayor queda fuera de la vista, se desplaza hasta ella
  if (el && !(live && playing) && topBest !== id) { const a = el.offsetLeft - box.offsetLeft, w = el.offsetWidth; if (a < box.scrollLeft || a + w > box.scrollLeft + box.clientWidth) box.scrollLeft = a - (box.clientWidth - w) / 2; topBest = id; }
  $('shotnote').textContent = (all ? '' : tr`The 10 most likely outcomes. `) + (shots ? tr`The red mark is measured; the bar is exact.` : R.n > 1 ? tr`q${R.n - 1} on the left, q0 on the right.` : '');
}
$('hfull').onchange = () => { if (R && R.probs) top_(); };
$('shoot').onclick = () => { playing = false; tick(); const p = R.probs, u = Array.from({ length: 1024 }, Math.random).sort((a, b) => a - b); let a = 0, j = 0; shots = {}; for (let i = 0; i < p.length && j < 1024; i++) { a += p[i]; while (j < 1024 && u[j] < a) { shots[i] = (shots[i] || 0) + 1; j++; } } top_(); };
function ent() {
  const s = $('mi'), n = R.n, W = s.clientWidth || 300, H = Math.min(W, 320), r = H / 2 - 24; s.setAttribute('height', H); s.setAttribute('viewBox', `0 0 ${W} ${H}`);
  $('minote').textContent = R.mutual ? tr`Thickness: mutual information between two qubits. Node colour: its entropy.` : tr`The pair map is computed up to 14 qubits. Node colour: its entropy.`;
  if (R.mutual && n > 1 && !R.mutual.some(m => m[2] >= .004)) $('minote').textContent += ' ' + (R.bloch.every(v => MQ.entropy1(v) < .004) ? tr`No lines here: each qubit has its own separate state, so nothing links them.` : tr`No lines here: no two qubits are correlated as a pair. Links that only show among three or more qubits are not drawn.`);
  const P = q => [W / 2 + r * Math.sin(2 * Math.PI * q / n), H / 2 - r * Math.cos(2 * Math.PI * q / n)];
  let o = ''; (R.mutual || []).forEach(([a, b, m]) => { if (m < .004) return; const [x, y] = P(a), [u, v] = P(b); o += `<path d="M${x} ${y}L${u} ${v}" stroke="var(--one)" stroke-width="${(1 + 6 * m).toFixed(1)}" opacity="${(.25 + .375 * m).toFixed(2)}"><title>${tr`q${a} and q${b}: ${num(m, 3)} bits`}</title></path>`; });
  R.bloch.forEach((v, q) => { const [x, y] = P(q), e = MQ.entropy1(v); o += `<circle cx="${x}" cy="${y}" r="17" fill="color-mix(in oklab,var(--key),var(--one) ${Math.round(e * 60)}%)" stroke="var(--ink)" stroke-width="1.5"><title>${tr`Entropy of q${q}: ${num(e, 3)} bits`}</title></circle><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="13" font-weight="600">q${q}</text>`; });
  s.innerHTML = o;
}

// ---------- inspector ----------
function inspector() {
  inner();
  const g = sel && C.cols[sel.k] && C.cols[sel.k][sel.q], b = $('insp');
  if (armed) { b.innerHTML = `<span><b>${esc(tr(info_(armed.g).l))}</b> ${esc(tr(info_(armed.g).d))}. ${tr`Tap a circuit cell to place it.`}</span><button id="disarm">${tr`Release`}</button>`; $('disarm').onclick = () => arm(null); return; }
  if (!g && about) { b.innerHTML = `<span><b>${esc(tr(about))}</b> ${esc(tr(ABOUT[about]))}</span>`; return; }
  if (!g) { b.innerHTML = `<span>${tr`Drag a gate into the circuit, or tap it and then tap a cell. A wire turns red towards |1⟩ and widens when it is entangled or mixed.`}</span>`; return; }
  const d = G[g.g];
  b.innerHTML = `<span><b>${esc(tr(d.l))}</b> ${esc(tr(d.d))}</span>` + (d.ps || []).map((n, i) => `<label for="p${i}">${n}<input id="p${i}" value="${esc(g.p[i])}" autocomplete="off"></label>`).join('') + (d.span ? `<span class="step"><button id="sless" aria-label="${tr`Fewer qubits`}">−</button><output>${g.s} qubits</output><button id="smore" aria-label="${tr`More qubits`}">+</button></span>` : '') + `<button id="del">${tr`Delete`}</button><span class="err" id="perr" role="alert"></span>`;
  (d.ps || []).forEach((_, i) => $('p' + i).onchange = e => { const v = e.target.value.trim(), { k, q } = sel; try { MQ.evalExpr(v, T); commit(() => { const h = C.cols[k][q]; (G[h.g].two ? C.cols[k].filter(x => x && x.g === h.g) : [h]).forEach(x => x.p[i] = v); }); } catch (er) { $('perr').textContent = er.message + '. ' + tr`Use numbers, pi, t, sin, cos, sqrt.`; } });
  if (d.span) { const f = x => () => { const { k, q } = sel, s = g.s + x; if (s >= 1 && q + s <= C.n) commit(() => { const h = C.cols[k][q]; C.cols[k][q] = null; h.s = s; put(k, q, h); }); }; $('sless').onclick = f(-1); $('smore').onclick = f(1); $('sless').disabled = g.s <= 1; $('smore').disabled = sel.q + g.s >= C.n; }
  $('del').onclick = del;
}
// ---------- interior de un bloque ----------
let level = null;
const inCache = {};
function inner() {
  const g = sel && !armed && C.cols[sel.k] && C.cols[sel.k][sel.q], box = $('inner'); let A = null, B = null;
  if (g && !G[g.g].nu && !G[g.g].disp) try {
    const key = JSON.stringify([C.cols[sel.k], sel.q, C.n, live ? T : 0]); if (inCache.key !== key) { inCache.key = key; inCache.A = EXPORT.inside(C, sel.k, sel.q, 'ctl', T); inCache.B = EXPORT.inside(C, sel.k, sel.q, 'cx', T); } A = inCache.A; B = inCache.B;
  } catch (er) { inCache.key = null; A = B = null; }
  box.hidden = !A || (A.gates < 2 && B.gates < 2); if (box.hidden) return;
  const useA = A.gates > 1 && level !== 'cx', I = useA ? A : B; $('lv-ctl').hidden = A.gates < 2; $('lv-ctl').setAttribute('aria-pressed', useA); $('lv-cx').setAttribute('aria-pressed', !useA);
  $('innote').textContent = tr`${num(I.gates, 0)} gates, ${num(I.multi, 0)} ${useA ? tr`multi-qubit` : 'CNOT'}, depth ${num(I.depth, 0)}` + (I.whole ? tr`. This is the whole column, with its controls` : ''); $('inrep').disabled = I.cols.length > 400;
  const rows = I.hi - I.lo + 1, show = I.cols.slice(0, 250), W = LEFT + show.length * CW + 20, H = TOP + rows * RH, o = [];
  for (let q = 0; q < rows; q++) { const y = TOP + q * RH + RH / 2; o.push(`<text x="4" y="${y + 5}" font-size="13">q${q + I.lo}</text><path d="M34 ${y}H${W}" stroke="var(--w0)" stroke-width="2"/>`); }
  show.forEach((c, k) => { const u = c.map((x, q) => x ? q - I.lo : -1).filter(q => q >= 0), m = c.some(x => x && (G[x.g].ctl || x.g === 'SWAP')), x = LEFT + k * CW + CW / 2, y = q => TOP + q * RH + RH / 2; if (m) o.push(`<path d="M${x} ${y(Math.min(...u))}V${y(Math.max(...u))}" stroke="var(--ink)" stroke-width="2"/>`); c.forEach((h, q) => { if (h) o.push(gateSvg(h, k, q - I.lo, false, '')); }); });
  if (I.cols.length > show.length) $('innote').textContent += tr`. Only the first ${show.length} of ${num(I.cols.length, 0)} columns are drawn`;
  const s = $('insvg'); s.setAttribute('width', W); s.setAttribute('height', H); s.innerHTML = o.join('');
}
$('lv-ctl').onclick = () => { level = 'ctl'; inner(); }; $('lv-cx').onclick = () => { level = 'cx'; inner(); };
$('inrep').onclick = () => { const I = $('lv-cx').getAttribute('aria-pressed') === 'true' ? inCache.B : inCache.A, k = sel.k; commit(() => { C.cols.splice(k, 1, ...(I.rest.some(Boolean) ? [I.rest] : []), ...copy(I.cols)); sel = null; }); };
function del() { if (!sel) return; const o = at(sel.k, sel.q); if (o) commit(() => { const c = C.cols[o.k]; if (G[o.g.g].two || (G[o.g.g].many && c.filter(x => x && x.g === o.g.g).length < 3)) c.forEach((x, q) => { if (x && x.g === o.g.g) c[q] = null; }); else c[o.q] = null; }); }
function arm(g) { armed = g; document.querySelectorAll('#palette [data-g]').forEach(b => b.setAttribute('aria-pressed', !!g && b.dataset.g === g.g)); inspector(); }

// ---------- paleta ----------
const shut = new Set(); try { JSON.parse(localStorage.getItem('mq-shut') || '[]').forEach(i => shut.add(i)); } catch (er) { /* sin almacenamiento */ }
const groups = () => [[tr`Controls`, 'c1 c0 cp cm cyp cym'], [tr`Measure and reset`, 'M MX MY R0 PS0 PS1 PSP PSM PSI PSJ PZZ PXX'], [tr`Gates`, 'H X Y Z S Sdg T Tdg SX SXdg SY SYdg X4 X4dg Y4 Y4dg I GP'], [tr`Two and three qubits`, 'CX CY CZ CCX SWAP RXX RYY RZZ ISWAP ISWAPdg SQSW SQSWdg'], [tr`With parameter`, 'RX RY RZ P XP YP ZP U'], [tr`Registers`, 'QFT IQFT GRAD REV ROTL ROTR ADD DEC MULM'], [tr`Arithmetic with inputs`, 'INA INB ADDA SUBA MAC MSC LT GT LE GE EQ NE'], [tr`Noise`, 'BF YF PF DEP AD PD'], [tr`Displays`, 'DB DP']];
const palette = () => { $('palette').innerHTML = groups().map(([t, l], i) => `<section${shut.has(i) ? ' class="shut"' : ''}><h2><button type="button" data-s="${i}" aria-expanded="${!shut.has(i)}">${t}</button></h2><div class="g">${l.split(' ').map(g => `<button data-g="${g}" aria-pressed="false" title="${esc(tr(info_(g).d))}" aria-label="${esc(tr(info_(g).l) + ': ' + tr(info_(g).d))}"${` class="${FAM[g]}${tr(info_(g).l).length > 4 ? ' w' : ''}"`}>${esc(tr(info_(g).l))}</button>`).join('')}</div></section>`).join(''); }; palette();

// ---------- arrastrar ----------
let drag = null;
const where = e => { const b = $('circ').getBoundingClientRect(), vis = $('scroll').getBoundingClientRect(), x = e.clientX - b.left - LEFT, y = e.clientY - b.top - TOP; if (e.clientX < vis.left || e.clientX > vis.right || y < -TOP || y > C.n * RH + 20 || x < -20) return null; let k = Math.max(0, Math.floor(x / CW)); const q = Math.max(0, Math.min(C.n - 1, Math.floor(y / RH))), f = x / CW, near = Math.round(f), ins = near > 0 && near < C.cols.length && Math.abs(f - near) * CW < 9; if (ins) k = near; return { k: Math.min(k, C.cols.length), q, ins: ins || k >= C.cols.length }; };
function startDrag(e, g, from, off) { drag = { g, from, off: off || 0, x: e.clientX, y: e.clientY, on: false, id: e.pointerId, touch: e.pointerType === 'touch' }; }
$('palette').addEventListener('pointerdown', e => { const b = e.target.closest('[data-g]'); if (b && e.button === 0) startDrag(e, pickG(b.dataset.g), null); });
$('palette').addEventListener('click', e => { const h = e.target.closest('[data-s]'); if (h) { const i = +h.dataset.s, s = !shut.has(i); s ? shut.add(i) : shut.delete(i); h.closest('section').classList.toggle('shut', s); h.setAttribute('aria-expanded', !s); try { localStorage.setItem('mq-shut', JSON.stringify([...shut])); } catch (er) { /* sin almacenamiento */ } return; }
  const b = e.target.closest('[data-g]'); if (b && !(drag && drag.on)) arm(armed && armed.g === b.dataset.g ? null : pickG(b.dataset.g)); });
$('circ').addEventListener('pointerdown', e => {
  if (e.button) return; if (e.target.closest('#head')) { drag = { head: true, on: true, id: e.pointerId }; e.preventDefault(); return; }
  const h = e.target.closest('.gate'); if (h && !armed) { const k = +h.dataset.k, q = +h.dataset.q, w = where(e); startDrag(e, C.cols[k][q], { k, q }, w ? w.q - q : 0); }
});
$('circ').addEventListener('click', e => {
  if (drag && drag.on) return; if (e.target.closest('#head')) return; const w = where(e); if (!w) return;
  if (armed) return commit(() => place(w.k, w.q, copy(armed), w.ins && w.k < C.cols.length));
  const h = e.target.closest('.gate'); sel = h ? { k: +h.dataset.k, q: +h.dataset.q } : { k: w.k, q: w.q }; draw(); inspector();
});
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (drag.head) { const x = e.clientX - $('circ').getBoundingClientRect().left - LEFT, k = Math.max(0, Math.min(C.cols.length, Math.round(x / CW))), u = k === C.cols.length ? null : k; if (u !== upto) { stopRun(); upto = u; say_(() => describe(k)); shots = null; draw(); sim(); } return; }
  if (!drag.on) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return; drag.on = true; const gh = $('ghost'); gh.textContent = lab(drag.g); gh.hidden = false; }
  const gh = $('ghost'); gh.style.left = e.clientX + 'px'; gh.style.top = e.clientY - (drag.touch ? 40 : 0) + 'px';
  const w = where(e), d = $('drop'); drag.w = w; if (w) { const s = Math.min(!drag.from && cellsOf(drag.g) ? cellsOf(drag.g).reduce((a, x) => a + span(x), 0) : span(drag.g), C.n), q = Math.max(0, Math.min(w.q - drag.off, C.n - s)), mid = w.ins && w.k < C.cols.length; d.setAttribute('x', LEFT + w.k * CW + (mid ? -6 : 2)); d.setAttribute('y', TOP + q * RH + 2); d.setAttribute('width', mid ? 12 : CW - 4); d.setAttribute('height', s * RH - 4); } else d.setAttribute('width', 0);
});
const endDrag = e => {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; $('ghost').hidden = true;
  if (d.on && !d.head && e.type === 'pointerup') {
    const w = d.w; if (w) commit(() => { if (d.from) C.cols[d.from.k][d.from.q] = null; (d.from ? put : place)(w.k, w.q - d.off, copy(d.g), w.ins); }); else if (d.from) commit(() => { C.cols[d.from.k][d.from.q] = null; sel = null; });
  } else if (d.on && !d.head) draw();
  setTimeout(() => { if (drag === d) drag = null; }, 0); if (!d.on) drag = null;
};
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);

// ---------- teclado y botones ----------
const doUndo = () => { if (undo.length) { redo.push(JSON.stringify(C)); C = JSON.parse(undo.pop()); sel = null; upto = null; changed(); } }, doRedo = () => { if (redo.length) { undo.push(JSON.stringify(C)); C = JSON.parse(redo.pop()); sel = null; upto = null; changed(); } };
addEventListener('keydown', e => {
  if (!ALIVE() || $('dlg').open || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); k === 'y' || e.shiftKey ? doRedo() : doUndo(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return; if (k === 'escape') { arm(null); sel = null; draw(); inspector(); return; }
  if ((k === 'delete' || k === 'backspace') && sel) { e.preventDefault(); del(); return; }
  if (document.activeElement !== $('scroll')) return;
  const mv = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k], key = { h: 'H', x: 'X', y: 'Y', z: 'Z', s: 'S', t: 'T', m: 'M', c: 'c1', o: 'c0', w: 'SWAP' }[k];
  if (mv) { e.preventDefault(); sel = sel ? { k: Math.max(0, Math.min(C.cols.length, sel.k + mv[0])), q: Math.max(0, Math.min(C.n - 1, sel.q + mv[1])) } : { k: 0, q: 0 }; draw(); inspector(); $('scroll').scrollLeft = Math.max(0, LEFT + sel.k * CW - $('scroll').clientWidth / 2); }
  else if (sel && (key || (k === 'enter' && armed))) { e.preventDefault(); const g = key ? mk(key) : copy(armed); commit(() => place(sel.k, sel.q, g)); }
});
$('undo').onclick = doUndo; $('redo').onclick = doRedo; $('clear').onclick = () => commit(() => { C.cols = []; sel = null; });
$('qmore').onclick = () => commit(() => { C.n++; C.cols.forEach(c => c.push(null)); });
$('qless').onclick = () => commit(() => { const q = C.n - 1; for (let k = 0; k < C.cols.length; k++) { const o = at(k, q); if (o) C.cols[k][o.q] = null; } C.n--; C.cols.forEach(c => c.length = C.n); if (sel && sel.q >= C.n) sel = null; });
$('play').onclick = () => { playing = !playing; if (playing) shots = null; tick(); }; $('tt').oninput = e => { playing = false; T = +e.target.value; shots = null; tick(); sim(); };
const examples = () => { $('examples').innerHTML = `<option value="">${tr`Examples…`}</option>` + Object.entries(EX).map(([g, o]) => `<optgroup label="${esc(tr(g))}">${Object.keys(o).map(k => `<option value="${esc(k)}">${esc(tr(k))}</option>`).join('')}</optgroup>`).join(''); }; examples();
$('examples').onchange = e => { const v = e.target.value; for (const o of Object.values(EX)) if (o[v]) load(o[v], false, v); e.target.value = ''; };

// ---------- diálogo de texto ----------
function dialog(title, tabs, canLoad) {
  $('dlgt').textContent = title; $('dlgx').placeholder = tr`Paste OpenQASM, a Quirk link or JSON`; $('dlge').textContent = ''; $('dlgload').hidden = !canLoad; const many = tabs.length > 6; $('dlgfw').hidden = !many; const pick = i => { $('dlge').textContent = $('dlgw').textContent = ''; $('dlgcopy').textContent = tr`Copy`; $('dlgf').value = i; try { const v = tabs[i][1](); $('dlgx').value = v.text == null ? v : v.text; $('dlgw').textContent = v.warn ? v.warn.join(' ') : ''; } catch (er) { $('dlgx').value = ''; $('dlge').textContent = er.message; } [...$('dlgtabs').children].forEach((b, j) => b.setAttribute('aria-pressed', i === j)); };
  $('dlgtabs').replaceChildren(...(tabs.length > 1 && !many ? tabs.map(([t], i) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => pick(i); return b; }) : [])); $('dlgf').replaceChildren(...tabs.map(([t], i) => new Option(t, i))); $('dlgf').onchange = e => pick(+e.target.value); $('dlg').showModal(); pick(0);
}
$('io').onclick = () => dialog(tr`Import or export`, [...EXPORT.FORMATS.map(([id, nm]) => [nm, () => EXPORT.exportAs(id, C, T)]), [tr`Quirk link`, () => MQ.toQuirk(C)], ['JSON', () => JSON.stringify(MQ.toJson(C))], [tr`Paste a circuit…`, () => '']], true);
$('pbc').onclick = () => showPBC(C, T);
$('dlgload').onclick = () => { try { load(MQ.parse($('dlgx').value)); $('dlg').close(); } catch (er) { $('dlge').textContent = er.message; } };
$('dlgcopy').onclick = () => { const x = $('dlgx'), sel_ = () => { x.select(); $('dlgcopy').textContent = tr`Selected: use Ctrl+C`; }; try { navigator.clipboard.writeText(x.value).then(() => $('dlgcopy').textContent = tr`Copied`, sel_); } catch (er) { sel_(); } };
$('dlgclose').onclick = () => $('dlg').close();

// ---------- idioma ----------
$('lang').innerHTML = tr.LANGS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
function relang(l) {
  tr.set(l); $('lang').value = tr.lang(); tr.page(); palette(); examples(); if (armed) arm(armed); else inspector();
  $('run').textContent = running ? tr`Stop` : tr`Simulate`; $('play').textContent = playing ? tr`Pause` : tr`Animate`; $('simline').textContent = simMsg(); FL = []; draw(); if (R) { show(); sim(); } if (self.codeSync) codeSync(); if (self.qecLang) qecLang(); if (self.optLang) optLang(); if (self.guideLang) guideLang(); navIn();
}
$('lang').onchange = e => { relang(e.target.value); try { localStorage.setItem('mq-lang', tr.lang()); } catch (er) { /* sin almacenamiento */ } };

// ---------- secciones y arranque ----------
function navIn() { const a = document.querySelector('nav [aria-current]'), n = a && a.parentNode; if (!n) return; if (n.scrollWidth > n.clientWidth) n.scrollLeft = a.offsetLeft - n.offsetLeft - (n.clientWidth - a.offsetWidth) / 2; }
function route() { const h = ['#qec', '#codes', '#guide'].includes(location.hash) ? location.hash : '#circuito'; $('v-qec').hidden = h !== '#qec'; $('v-opt').hidden = h !== '#codes'; $('v-guide').hidden = h !== '#guide'; $('v-circuito').hidden = h !== '#circuito'; document.querySelectorAll('nav a').forEach(a => a.hash === h ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); navIn(); if (h === '#qec') self.qecShow && qecShow(); else if (h === '#codes') self.optShow && optShow(); else if (h === '#guide') self.guideShow && guideShow(); else { draw(); if (R) show(); if (live) tick(); } }
addEventListener('hashchange', route);
const roBoard = new ResizeObserver(() => { if (ALIVE()) { draw(); if (R && !R.dead && R.n === C.n) { amps(); ent(); } } }); roBoard.observe($('work'));
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { if (ALIVE() && R && !R.dead) amps(); });
new MutationObserver(() => { if (ALIVE() && R && !R.dead) amps(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
{ let s = null; try { s = localStorage.getItem('mq-circ'); if (s) C = MQ.parse(s); } catch (er) { /* circuito guardado ilegible: se usa el ejemplo */ } }
{ let l = null; try { l = localStorage.getItem('mq-lang'); } catch (er) { /* sin almacenamiento */ } changed(); relang(l || 'en'); }
