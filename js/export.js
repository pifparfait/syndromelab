// Exportadores. El circuito se traduce a una lista común de operaciones y cada plataforma la escribe a su manera.
(function (root) {
  'use strict';
  const { G, columnInfo, span, qftOps, regOps } = root.MQ, PI = Math.PI;
  const LIM = 20000, tr = root.tr || require('./i18n.js').tr;

  // ---------- 1. lista común: {g, a, c:[[qubit, valor]], t:[qubits]} ----------
  const FIX = { S: 's', Sdg: 'sdg', T: 't', Tdg: 'tdg', H: 'h', X: 'x', Y: 'y', Z: 'z', P: 'p', RX: 'rx', RY: 'ry', RZ: 'rz' };
  function lower(circ, t) {
    const out = [], warn = new Set();
    const add = (g, tt, c, a) => { if (out.length > LIM) throw new Error(tr`The translated circuit is too long (more than ${LIM} operations)`); out.push({ g, t: [].concat(tt), c: c || [], a }); };
    // P^k = V · fase(πk) · V†; solo la fase necesita los controles
    const pow = (ax, q, k, c) => { const pre = ax === 'X' ? ['h'] : ax === 'Y' ? ['sdg', 'h'] : [], post = ax === 'X' ? ['h'] : ax === 'Y' ? ['h', 's'] : []; pre.forEach(g => add(g, q)); add('p', q, c, PI * k); post.forEach(g => add(g, q)); };
    const qft = (q, s, inv) => qftOps(q, s, inv).forEach(o => o[0] === 'h' ? add('h', o[1]) : o[0] === 's' ? add('swap', [o[1], o[2]]) : add('p', o[2], [[o[1], 1]], o[3]));
    const pair = (id, a, b, v, c) => {
      const cx = () => add('x', b, [[a, 1]]), both = (g, x) => { add(g, a, [], x); add(g, b, [], x); };
      if (id === 'ISWAP' || id === 'ISWAPdg') { const s = id === 'ISWAP' ? 's' : 'sdg'; add(s, a, c); add(s, b, c); add('z', b, [...c, [a, 1]]); add('swap', [a, b], c); return; }
      if (id === 'SQSW' || id === 'SQSWdg') { cx(); pow('X', a, id === 'SQSW' ? .5 : -.5, [...c, [b, 1]]); cx(); return; }
      if (id === 'RXX') both('h'); if (id === 'RYY') both('rx', PI / 2); cx(); add('rz', b, c, v); cx(); if (id === 'RXX') both('h'); if (id === 'RYY') both('rx', -PI / 2);
    };
    circ.cols.forEach((col, k) => {
      const info = columnInfo(col, t), bad = Object.values(info.bad); if (bad.length) throw new Error(tr`Column ${k + 1}: ${bad[0]}`);
      const c = info.ctl.map(q => [q, G[col[q].g].val]), ax = info.ctl.filter(q => G[col[q].g].ax);
      const into = (q, x) => { if (x === 'Y') add('sdg', q); if (x !== 'Z') add('h', q); }, back = (q, x) => { if (x !== 'Z') add('h', q); if (x === 'Y') add('s', q); };
      ax.forEach(q => into(q, G[col[q].g].ax));
      info.par.forEach(([id, qs]) => { const x = G[id].ax, z = qs[qs.length - 1], r = qs.slice(0, -1); qs.forEach(q => into(q, x)); r.forEach(q => add('x', z, [[q, 1]])); add('measure', z); r.forEach(q => add('x', z, [[q, 1]])); qs.forEach(q => back(q, x)); }); // la paridad se reúne en un qubit, se mide y se deshace
      if (info.sw.length === 2) add('swap', info.sw, c);
      info.pairs.forEach(([id, a, b]) => pair(id, a, b, (info.ps[a] || [])[0], c));
      col.forEach((g, q) => {
        if (!g || G[g.g].ctl || G[g.g].disp || G[g.g].two || G[g.g].many || G[g.g].input) return;
        const p = info.ps[q] || [], n = g.g;
        if (FIX[n]) add(FIX[n], q, c, p[0]);
        else if (n === 'I') add('id', q);
        else if (n === 'SX' && !c.length) add('sx', q);
        else if (/^S[XY]/.test(n)) pow(n[1], q, /dg/.test(n) ? -.5 : .5, c);
        else if (/^[XYZ]P$/.test(n)) pow(n[0], q, p[0], c);
        else if (n === 'U') { add('p', q, c, p[2]); add('ry', q, c, p[0]); add('p', q, c, p[1]); }
        else if (n === 'GP') { if (c.length) { const [r, v] = c[c.length - 1], w = c.slice(0, -1); if (!v) add('x', r); add('p', r, w, p[0]); if (!v) add('x', r); } } // sin control no se puede observar
        else if (/^(I?QFT|GRAD|REV|ROT[LR])$/.test(n)) regOps(n, q, g.s, p).forEach(o => o[0] === 'z' ? add('p', o[1], c, o[2]) : o[0] === 'h' ? add('h', o[1], c) : o[0] === 's' ? add('swap', [o[1], o[2]], c) : add('p', o[2], [...c, [o[1], 1]], o[3]));
        else if (n === 'ADD') { qft(q, g.s, false); for (let j = 0; j < g.s; j++) add('p', q + j, c, 2 * PI * (((p[0] % (1 << g.s)) * (1 << j)) % (1 << g.s)) / (1 << g.s)); qft(q, g.s, true); } // sumador de Draper
        else if (G[n].need) { // sumador de Draper con las fases controladas por A (y B)
          const [a, sa] = info.in.A, [b, sb] = G[n].need === 'A' ? [0, 1] : info.in.B; qft(q, g.s, false);
          for (let i = 0; i < sa; i++) for (let j = 0; j < sb; j++) for (let m = 0; i + j + m < g.s; m++) add('p', q + m, [...c, [a + i, 1], ...(G[n].need === 'A' ? [] : [[b + j, 1]])], G[n].sg * 2 * PI * 2 ** (i + j + m - g.s));
          qft(q, g.s, true);
        }
        else if (G[n].cmp) { // el bit más alto en que A y B difieren decide; B guarda A⊕B mientras tanto
          const [a, sa] = info.in.A, [b, sb] = info.in.B, S = Math.max(sa, sb), both = Math.min(sa, sb), swap = n === 'GT' || n === 'LE'; if (/^(LE|GE|NE)$/.test(n)) add('x', q, c);
          const fold = () => { for (let j = 0; j < both; j++) add('x', b + j, [[a + j, 1]]); }, diff = j => j < sb ? b + j : a + j; fold(); const same = (from) => Array.from({ length: S - from }, (_, i) => [diff(from + i), 0]);
          if (n === 'EQ' || n === 'NE') add('x', q, [...c, ...same(0)]);
          else for (let j = S - 1; j >= 0; j--) { const hi = same(j + 1); if (j < both) add('x', q, [...c, ...hi, [b + j, 1], [a + j, swap ? 1 : 0]]); else if ((j < sb) !== swap) add('x', q, [...c, ...hi, [diff(j), 1]]); }
          fold();
        }
        else if (n === 'MULM') {
          if (g.s > 6) throw new Error(tr`“×k mod N” can only be exported up to 6 qubits`);
          const f = v => v < p[1] ? v * p[0] % p[1] : v, seen = new Set(), D = 1 << g.s;
          const trans = (a, b) => { // intercambia |a⟩ y |b⟩ con X multicontroladas a lo largo de un camino de Gray
            const path = [a]; let v = a; for (let j = 0; j < g.s; j++) if ((a ^ b) >> j & 1) path.push(v ^= 1 << j);
            const st = i => { const j = Math.log2(path[i] ^ path[i + 1]); add('x', q + j, [...c, ...Array.from({ length: g.s }, (_, m) => m).filter(m => m !== j).map(m => [q + m, path[i] >> m & 1])]); };
            for (let i = 0; i < path.length - 1; i++) st(i); for (let i = path.length - 3; i >= 0; i--) st(i);
          };
          for (let v = 0; v < D; v++) { if (seen.has(v)) continue; const cy = [v]; seen.add(v); for (let w = f(v); w !== v; w = f(w)) { cy.push(w); seen.add(w); } for (let i = 1; i < cy.length; i++) trans(cy[0], cy[i]); }
        }
        else if (n === 'M') add('measure', q);
        else if (n === 'MX' || n === 'MY') { into(q, G[n].ax); add('measure', q); back(q, G[n].ax); }
        else if (G[n].post != null) { into(q, G[n].ax); add('post', q, [], G[n].post); back(q, G[n].ax); }
        else if (n === 'R0') add('reset', q);
        else if (n === 'PS0' || n === 'PS1') add('post', q, [], +n[2]);
        else if (n === 'YF') { add('sdg', q); add('nx', q, [], p[0]); add('s', q); } // S·X·S† = Y
        else if (n === 'PD') add('nz', q, [], (1 - Math.sqrt(1 - p[0])) / 2); // el mismo canal, escrito como cambio de fase
        else add({ BF: 'nx', PF: 'nz', DEP: 'dep', AD: 'ad' }[n], q, [], p[0]);
      });
      ax.forEach(q => back(q, G[col[q].g].ax));
    });
    if (circ.cols.some(col => col.some(g => g && g.p && g.p.some(root.MQ.usesT)))) warn.add(tr`Parameters that depend on t are exported with their current value.`);
    return { n: circ.n, ops: out, warn };
  }

  // ---------- 2. sin controles múltiples: solo puertas de 1 qubit, cx, cz, cy, ch, ccx, cu1 ----------
  function elementary(L) {
    const out = [], add = (g, t, a, c) => { if (out.length > LIM) throw new Error(tr`With this many controls OpenQASM 2 needs more than ${LIM} gates. Use OpenQASM 3.`); out.push({ g, t: [].concat(t), a, c: (c || []).map(q => [q, 1]) }); };
    const mcx = (c, t) => { if (!c.length) add('x', t); else if (c.length < 3) add('x', t, null, c); else { add('h', t); mcp(PI, c, t); add('h', t); } };
    const mcp = (a, c, t) => { if (!c.length) return add('p', t, a); if (c.length === 1) return add('p', t, a, c); if (c.length === 2 && Math.abs(Math.abs(a) - PI) < 1e-10) { add('h', t); add('x', t, null, c); add('h', t); return; } const l = c[c.length - 1], r = c.slice(0, -1); add('p', t, a / 2, [l]); mcx(r, l); add('p', t, -a / 2, [l]); mcx(r, l); mcp(a / 2, r, t); };
    const mcrz = (a, c, t) => { mcp(a, c, t); mcp(-a / 2, c.slice(0, -1), c[c.length - 1]); };
    for (const o of L.ops) {
      if (!o.c.length) { if (o.g === 'swap') { const [a, b] = o.t; add('x', b, null, [a]); add('x', a, null, [b]); add('x', b, null, [a]); } else out.push(o); continue; }
      const neg = o.c.filter(x => !x[1]).map(x => x[0]), c = o.c.map(x => x[0]), t = o.t[0]; neg.forEach(q => add('x', q));
      const ph = { z: PI, s: PI / 2, sdg: -PI / 2, t: PI / 4, tdg: -PI / 4, p: o.a }[o.g];
      if (c.length === 1 && /^[yzh]$/.test(o.g)) add(o.g, t, null, c);
      else if (ph != null) mcp(ph, c, t); else if (o.g === 'x') mcx(c, t);
      else if (o.g === 'y') { add('sdg', t); mcx(c, t); add('s', t); }
      else if (o.g === 'h') { add('ry', t, -PI / 4); mcp(PI, c, t); add('ry', t, PI / 4); }
      else if (o.g === 'swap') { const [a, b] = o.t; add('x', a, null, [b]); mcx([...c, a], b); add('x', a, null, [b]); }
      else if (o.g === 'rz') mcrz(o.a, c, t);
      else if (o.g === 'rx') { add('h', t); mcrz(o.a, c, t); add('h', t); }
      else if (o.g === 'ry') { add('sdg', t); add('h', t); mcrz(o.a, c, t); add('h', t); add('s', t); }
      neg.forEach(q => add('x', q));
    }
    return out;
  }

  // ---------- 2b. solo puertas de un qubit y CNOT ----------
  function basic(L) {
    const out = [], g1 = (g, t, a) => out.push({ g, t: [t], c: [], a }), cx = (c, t) => out.push({ g: 'x', t: [t], c: [[c, 1]] });
    for (const o of elementary(L)) {
      const t = o.t[0], c = o.c.map(x => x[0]); if (!c.length) { out.push(o); continue; }
      if (c.length === 2) { const [a, b] = c; g1('h', t); cx(b, t); g1('tdg', t); cx(a, t); g1('t', t); cx(b, t); g1('tdg', t); cx(a, t); g1('t', b); g1('t', t); g1('h', t); cx(a, b); g1('t', a); g1('tdg', b); cx(a, b); }
      else if (o.g === 'x') cx(c[0], t);
      else if (o.g === 'z') { g1('h', t); cx(c[0], t); g1('h', t); }
      else if (o.g === 'y') { g1('sdg', t); cx(c[0], t); g1('s', t); }
      else if (o.g === 'h') { g1('s', t); g1('h', t); g1('t', t); cx(c[0], t); g1('tdg', t); g1('h', t); g1('sdg', t); }
      else if (Math.abs(Math.abs(o.a) - PI) < 1e-10) { g1('h', t); cx(c[0], t); g1('h', t); }
      else { g1('p', c[0], o.a / 2); cx(c[0], t); g1('p', t, -o.a / 2); cx(c[0], t); g1('p', t, o.a / 2); }
      if (out.length > LIM) throw new Error(tr`The decomposition exceeds ${LIM} gates`);
    }
    // nombres cortos para fases conocidas y cancelación de parejas H·H y X·X contiguas
    const res = [], last = []; // last[q]: índice de la última operación que toca q
    for (const o of out) {
      if (o.g === 'p') { const k = Math.round(o.a / (PI / 4)); if (Math.abs(o.a / (PI / 4) - k) < 1e-10) { const m = ((k % 8) + 8) % 8, nm = { 1: 't', 2: 's', 4: 'z', 6: 'sdg', 7: 'tdg' }[m]; if (!m) continue; if (nm) { o.g = nm; o.a = undefined; } } }
      const qs2 = [...o.c.map(x => x[0]), ...o.t], i = last[qs2[0]], p = i != null && res[i];
      if (p && (o.g === 'h' || o.g === 'x') && p.g === o.g && p.c.length === o.c.length && qs2.every(q => last[q] === i) && p.t[0] === o.t[0]) { res[i] = null; qs2.forEach(q => { let j = i - 1; while (j >= 0 && !(res[j] && [...res[j].c.map(x => x[0]), ...res[j].t].includes(q))) j--; last[q] = j < 0 ? null : j; }); continue; }
      qs2.forEach(q => last[q] = res.length); res.push(o);
    }
    return res.filter(Boolean);
  }
  // lista de operaciones → circuito del editor, lo más compacto posible
  const CELL = { id: 'I', h: 'H', x: 'X', y: 'Y', z: 'Z', s: 'S', sdg: 'Sdg', t: 'T', tdg: 'Tdg', sx: 'SX', p: 'P', rx: 'RX', ry: 'RY', rz: 'RZ', swap: 'SWAP' };
  function toCols(ops, n) {
    const cols = [], free = Array(n).fill(0);
    for (const o of ops) {
      const all = [...o.c.map(x => x[0]), ...o.t], lo = Math.min(...all), hi = Math.max(...all), multi = all.length > 1; let k = 0; for (let q = lo; q <= hi; q++) k = Math.max(k, free[q]);
      const busy = c => c.multi || (multi && c.cells.some(Boolean)); while (cols[k] && busy(cols[k])) k++; // un control afecta a toda la columna
      while (cols.length <= k) cols.push({ cells: Array(n).fill(null) }); const C = cols[k]; C.multi = multi;
      o.c.forEach(([q, v]) => C.cells[q] = root.MQ.mk(v ? 'c1' : 'c0')); o.t.forEach(q => C.cells[q] = root.MQ.mk(CELL[o.g], o.a != null ? [num(o.a, 'pi')] : null)); for (let q = lo; q <= hi; q++) free[q] = k + 1;
    }
    return cols.map(c => c.cells);
  }
  // interior de la columna k: nivel 'ctl' (puertas controladas) o 'cx' (un qubit + CNOT)
  function inside(circ, k, q, level, t) {
    const col = circ.cols[k], whole = col.some(g => g && (G[g.g].ctl)) || G[col[q].g].two || col.some(g => g && G[g.g].input), keep = col.map((g, r) => g && (whole ? !G[g.g].disp : r === q) ? g : null);
    const L = lower({ n: circ.n, cols: [keep] }, t || 0), ops = level === 'cx' ? basic(L) : L.ops, used = ops.flatMap(o => [...o.c.map(x => x[0]), ...o.t]);
    const depth = Array(circ.n).fill(0); ops.forEach(o => { const a = [...o.c.map(x => x[0]), ...o.t], d = Math.max(...a.map(r => depth[r])) + 1; a.forEach(r => depth[r] = d); });
    return { cols: toCols(ops, circ.n), rest: col.map((g, r) => keep[r] ? null : g), whole, gates: ops.length, multi: ops.filter(o => o.c.length + o.t.length > 1).length, depth: Math.max(0, ...depth), lo: used.length ? Math.min(...used) : q, hi: used.length ? Math.max(...used) : q };
  }

  // ---------- utilidades ----------
  function num(x, pi) { // múltiplos sencillos de pi se escriben como fracción
    x = x || 0; if (Math.abs(x) < 1e-12) return pi === 'Q' ? '0.0' : '0';
    for (const d of [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 32, 64, 128]) { const k = x / PI * d, r = Math.round(k); if (r && Math.abs(k - r) < 1e-10) { if (pi === 'Q') return `${r}.0 * PI() / ${d}.0`; return (r === 1 ? '' : r === -1 ? '-' : r + '*') + pi + (d > 1 ? '/' + d : ''); } }
    const s = String(+x.toPrecision(15)); return pi === 'Q' && !/[.e]/.test(s) ? s + '.0' : s;
  }
  const prob = x => { const s = String(+x.toPrecision(12)); return /[.e]/.test(s) ? s : s + '.0'; };
  const NOISE = { nx: 'bit flip', nz: 'phase flip', dep: 'depolarizing', ad: 'amplitude damping' };
  const skipNoise = (L, who) => { if (L.ops.some(o => NOISE[o.g])) L.warn.add(tr`${who} does not store noise channels in the circuit: they are written as comments.`); };
  const skipPost = (L, who) => { if (L.ops.some(o => o.g === 'post')) L.warn.add(tr`${who} has no postselection: it is written as a comment and the result changes. Discard the shots with the other value yourself.`); };
  const note = (o, m) => o.g === 'post' ? `${m} postselection: keep only q${o.t[0]} = ${o.a}` : `${m} noise (${NOISE[o.g]}) p=${prob(o.a)} on q${o.t[0]}`;
  const vals = c => c.map(x => x[1]).join(', '), qs = c => c.map(x => `q[${x[0]}]`).join(', '), allOn = c => c.every(x => x[1]);

  // ---------- 3. plataformas ----------
  const F = {};
  F.qasm3 = L => {
    skipNoise(L, 'OpenQASM'); skipPost(L, 'OpenQASM');
    return ['OPENQASM 3.0;', 'include "stdgates.inc";', `qubit[${L.n}] q;`, `bit[${L.n}] c;`, ...L.ops.map(o => {
      const t = o.t[0]; if (o.g === 'measure') return `c[${t}] = measure q[${t}];`; if (o.g === 'reset') return `reset q[${t}];`; if (NOISE[o.g] || o.g === 'post') return note(o, '//');
      const std = allOn(o.c) && (o.c.length === 1 && /^([xyzhp]|r[xyz]|swap)$/.test(o.g) || o.c.length === 2 && o.g === 'x'), mods = std ? 'c'.repeat(o.c.length) : o.c.map(x => x[1] ? 'ctrl @ ' : 'negctrl @ ').join(''); // nombres de stdgates.inc cuando existen
      return `${mods}${o.g}${o.a != null ? `(${num(o.a, 'pi')})` : ''} ${[...o.c.map(x => x[0]), ...o.t].map(q => `q[${q}]`).join(', ')};`;
    })].join('\n');
  };
  F.qasm2 = L => {
    skipNoise(L, 'OpenQASM'); skipPost(L, 'OpenQASM'); const N = { p: 'u1' };
    return ['OPENQASM 2.0;', 'include "qelib1.inc";', `qreg q[${L.n}];`, `creg c[${L.n}];`, ...elementary(L).map(o => {
      const t = o.t[0]; if (o.g === 'measure') return `measure q[${t}] -> c[${t}];`; if (o.g === 'reset') return `reset q[${t}];`; if (NOISE[o.g] || o.g === 'post') return note(o, '//');
      const nm = o.g === 'sx' ? 'rx' : N[o.g] || o.g, a = o.g === 'sx' ? PI / 2 : o.a;
      return `${'c'.repeat(o.c.length)}${nm}${a != null ? `(${num(a, 'pi')})` : ''} ${[...o.c.map(x => x[0]), t].map(q => `q[${q}]`).join(',')};`;
    })].join('\n');
  };
  F.qiskit = L => {
    skipPost(L, 'Qiskit'); const C = { h: 'HGate', x: 'XGate', y: 'YGate', z: 'ZGate', s: 'SGate', sdg: 'SdgGate', t: 'TGate', tdg: 'TdgGate', p: 'PhaseGate', rx: 'RXGate', ry: 'RYGate', rz: 'RZGate', swap: 'SwapGate' }, use = new Set(), nz = new Set();
    const body = L.ops.map(o => {
      const t = o.t.join(', '), a = o.a != null ? num(o.a, 'pi') : ''; if (o.g === 'measure') return `qc.measure(${t}, ${t})`; if (o.g === 'reset') return `qc.reset(${t})`; if (o.g === 'post') return note(o, '#');
      if (NOISE[o.g]) { const f = { nx: `pauli_error([("X", ${prob(o.a)}), ("I", ${prob(1 - o.a)})])`, nz: `pauli_error([("Z", ${prob(o.a)}), ("I", ${prob(1 - o.a)})])`, dep: `depolarizing_error(${prob(o.a * 4 / 3)}, 1)`, ad: `amplitude_damping_error(${prob(o.a)})` }[o.g]; nz.add(f.split('(')[0]); return `qc.append(${f}, [${t}])`; }
      if (!o.c.length) return `qc.${o.g}(${a ? a + ', ' : ''}${t})`;
      if (o.c.length === 1 && allOn(o.c) && 'xyzhp'.includes(o.g)) return `qc.c${o.g}(${a ? a + ', ' : ''}${o.c[0][0]}, ${t})`;
      use.add(C[o.g]); return `qc.append(${C[o.g]}(${a}).control(${o.c.length}, ctrl_state="${o.c.map(x => x[1]).reverse().join('')}"), [${o.c.map(x => x[0]).join(', ')}, ${t}])`;
    });
    if (nz.size) L.warn.add(tr`Noise uses qiskit-aer: simulate with AerSimulator, not on a real computer.`);
    return ['# pip install qiskit' + (nz.size ? ' qiskit-aer' : ''), 'from math import pi', 'from qiskit import QuantumCircuit', use.size ? 'from qiskit.circuit.library import ' + [...use].sort().join(', ') : null, nz.size ? 'from qiskit_aer.noise import ' + [...nz].sort().join(', ') : null, '', `qc = QuantumCircuit(${L.n}, ${L.n})`, ...body, '', 'print(qc)'].filter(x => x !== null).join('\n');
  };
  F.cirq = L => {
    skipPost(L, 'Cirq'); let m = 0;
    const N = { id: 'cirq.I', h: 'cirq.H', x: 'cirq.X', y: 'cirq.Y', z: 'cirq.Z', s: 'cirq.S', sdg: '(cirq.S**-1)', t: 'cirq.T', tdg: '(cirq.T**-1)', sx: '(cirq.X**0.5)', swap: 'cirq.SWAP' }, half = a => String(+(a / PI).toPrecision(14));
    const body = L.ops.map(o => {
      const t = o.t.map(q => `q[${q}]`).join(', '); if (o.g === 'measure') return `    cirq.measure(${t}, key="m${o.t[0]}_${m++}"),`; if (o.g === 'reset') return `    cirq.reset(${t}),`; if (o.g === 'post') return '    ' + note(o, '#');
      if (NOISE[o.g]) return `    cirq.${{ nx: 'bit_flip', nz: 'phase_flip', dep: 'depolarize', ad: 'amplitude_damp' }[o.g]}(${prob(o.a)})(${t}),`;
      const g = N[o.g] || (o.g === 'p' ? `(cirq.Z**${half(o.a)})` : `cirq.${o.g}(${num(o.a, 'pi')})`);
      return `    ${g}(${t})${o.c.length ? `.controlled_by(${qs(o.c)}${allOn(o.c) ? '' : `, control_values=[${vals(o.c)}]`})` : ''},`;
    });
    return ['# pip install cirq', 'from math import pi', 'import cirq', '', `q = cirq.LineQubit.range(${L.n})`, '# In Cirq q[0] is the most significant bit; in SyndromeLab it is the least significant.', 'circuit = cirq.Circuit([', ...body, '])', '', 'print(circuit)'].join('\n');
  };
  F.pennylane = L => {
    const N = { id: 'Identity', h: 'Hadamard', x: 'PauliX', y: 'PauliY', z: 'PauliZ', s: 'S', t: 'T', sx: 'SX', p: 'PhaseShift', rx: 'RX', ry: 'RY', rz: 'RZ', swap: 'SWAP' }, noisy = L.ops.some(o => NOISE[o.g]);
    const body = L.ops.map(o => {
      const w = o.t.length > 1 ? `[${o.t.join(', ')}]` : o.t[0]; if (o.g === 'measure') return `    qml.measure(${w})`; if (o.g === 'reset') return `    qml.measure(${w}, reset=True)`; if (o.g === 'post') return `    qml.measure(${w}, postselect=${o.a})`;
      if (NOISE[o.g]) return `    qml.${{ nx: 'BitFlip', nz: 'PhaseFlip', dep: 'DepolarizingChannel', ad: 'AmplitudeDamping' }[o.g]}(${prob(o.a)}, wires=${w})`;
      let g = o.g, a = o.a; if (g === 'sdg' || g === 'tdg') { a = g === 'sdg' ? -PI / 2 : -PI / 4; g = 'p'; } const A = a != null ? num(a, 'pi') + ', ' : '';
      return o.c.length ? `    qml.ctrl(qml.${N[g]}, control=[${o.c.map(x => x[0]).join(', ')}], control_values=[${vals(o.c)}])(${A}wires=${w})` : `    qml.${N[g]}(${A}wires=${w})`;
    });
    return ['# pip install pennylane', 'from math import pi', 'import pennylane as qml', '', `dev = qml.device("${noisy ? 'default.mixed' : 'default.qubit'}")`, '', '@qml.qnode(dev)', 'def circuit():', ...body, '    # Wire 0 is the most significant bit; in SyndromeLab it is the least significant.', `    return qml.probs(wires=range(${L.n}))`, '', 'print(circuit())'].join('\n');
  };
  F.braket = L => {
    skipPost(L, 'Braket'); if (L.ops.some(o => o.g === 'reset')) throw new Error(tr`The Amazon Braket SDK cannot reset qubits mid-circuit. Use OpenQASM 3 or Qiskit`);
    const N = { id: 'i', sdg: 'si', tdg: 'ti', sx: 'v', p: 'phaseshift' }, end = [], diag = /^(id|z|s|sdg|t|tdg|p|rz|nz|measure)$/;
    // Se usan cnot, cz, ccnot…: con «control=» el SDK puede reordenar puertas que tocan el qubit de control.
    const ops = elementary(L).flatMap(o => o.g === 'h' && o.c.length ? [{ g: 'ry', t: o.t, c: [], a: -PI / 4 }, { g: 'z', t: o.t, c: o.c }, { g: 'ry', t: o.t, c: [], a: PI / 4 }] : [o]), C1 = { x: 'cnot', y: 'cy', z: 'cz', p: 'cphaseshift' };
    const body = ops.map((o, i) => {
      const t = o.t.join(', ');
      if (o.g === 'measure') { if (ops.slice(i + 1).some(u => u.t.includes(o.t[0]) && !diag.test(u.g))) throw new Error(tr`Amazon Braket does not allow operations on q${t} after measuring it`); if (!end.includes(o.t[0])) end.push(o.t[0]); if (ops.slice(i + 1).some(u => u.t.concat(u.c.map(x => x[0])).includes(o.t[0]) && u.g !== 'measure')) L.warn.add(tr`Braket only measures at the end: those measurements were moved there, which gives the same statistics.`); return null; }
      if (o.g === 'post') return note(o, '#'); if (NOISE[o.g]) { L.warn.add(tr`Noise only runs on density-matrix simulators: LocalSimulator("braket_dm") or DM1.`); return `circ.${{ nx: 'bit_flip', nz: 'phase_flip', dep: 'depolarizing', ad: 'amplitude_damping' }[o.g]}(${t}, probability=${prob(o.a)})`.replace(/(amplitude_damping\(\d+, )probability/, '$1gamma'); }
      return `circ.${o.c.length === 2 ? 'ccnot' : o.c.length ? C1[o.g] : N[o.g] || o.g}(${[...o.c.map(x => x[0]), t].join(', ')}${o.a != null ? ', ' + num(o.a, 'pi') : ''})`;
    }).filter(x => x !== null);
    return ['# pip install amazon-braket-sdk', 'from math import pi', 'from braket.circuits import Circuit', '', 'circ = Circuit()', `circ.i(range(${L.n}))  # allocate every qubit`, '# In Braket qubit 0 is the most significant bit; in SyndromeLab it is the least significant.', ...body, ...(end.length ? [`circ.measure([${end.join(', ')}])`] : []), '', 'print(circ)'].join('\n');
  };
  const viaX = (o, x, line) => { const neg = o.c.filter(y => !y[1]).map(y => x(y[0])); return [...neg, line, ...neg]; };
  F.qsharp = L => {
    skipNoise(L, 'Q#'); skipPost(L, 'Q#'); const N = { id: 'I', h: 'H', x: 'X', y: 'Y', z: 'Z', s: 'S', t: 'T', swap: 'SWAP' };
    const body = L.ops.flatMap(o => {
      const t = o.t.map(q => `q[${q}]`).join(', '); if (o.g === 'measure') return `    let _ = M(${t});`; if (o.g === 'reset') return `    Reset(${t});`; if (NOISE[o.g] || o.g === 'post') return '    ' + note(o, '//');
      if (o.g === 'sx') return ['H', 'S', 'H'].map(g => `    ${g}(${t});`); let g = o.g, a = o.a, f = N[g]; if (g === 'sdg' || g === 'tdg') f = 'Adjoint ' + g[0].toUpperCase();
      if (g === 'p') f = 'R1'; if (/^r[xyz]$/.test(g)) f = 'R' + g[1]; const args = (a != null ? num(a, 'Q') + ', ' : '') + t;
      if (!o.c.length) return `    ${f}(${args});`; return viaX(o, q => `    X(q[${q}]);`, `    Controlled ${f}([${qs(o.c)}], ${a != null || o.t.length > 1 ? `(${args})` : t});`);
    });
    return ['// Q# (Azure Quantum). In Python: pip install qsharp', 'import Std.Math.*;', 'import Std.Measurement.*;', '', 'operation Circuit(q : Qubit[]) : Unit {', ...body, '}', '', '@EntryPoint()', 'operation Main() : Result[] {', `    use q = Qubit[${L.n}];`, '    Circuit(q);', '    return MResetEachZ(q);', '}'].join('\n');
  };
  F.cudaq = L => {
    skipPost(L, 'CUDA-Q'); skipNoise(L, 'CUDA-Q'); const mid = L.ops.some(o => o.g === 'measure' || o.g === 'reset');
    const body = L.ops.flatMap(o => {
      const t = o.t.map(q => `q[${q}]`).join(', '); if (o.g === 'measure') return `    mz(${t})`; if (o.g === 'reset') return `    reset(${t})`; if (NOISE[o.g] || o.g === 'post') return '    ' + note(o, '#');
      if (o.g === 'id') return []; if (o.g === 'sx') return ['h', 's', 'h'].map(g => `    ${g}(${t})`); let g = o.g, a = o.a; if (g === 'sdg' || g === 'tdg') { a = g === 'sdg' ? -PI / 2 : -PI / 4; g = 'p'; } if (g === 'p') g = 'r1';
      const A = a != null ? num(a, 'np.pi') + ', ' : ''; if (!o.c.length) return `    ${g}(${A}${t})`; return viaX(o, q => `    x(q[${q}])`, `    ${g}.ctrl(${A}${qs(o.c)}, ${t})`);
    });
    return ['# pip install cudaq', 'import numpy as np', 'import cudaq', '', '@cudaq.kernel', mid ? 'def circuit() -> list[bool]:' : 'def circuit():', `    q = cudaq.qvector(${L.n})`, ...body, ...(mid ? ['    return cudaq.to_bools(mz(q))', '', '# run keeps mid-circuit measurements; sample ignores them', 'print(cudaq.run(circuit, shots_count=1000)[:10])'] : ['', 'print(cudaq.sample(circuit, shots_count=1000))'])].join('\n');
  };
  F.stim = L => {
    skipPost(L, 'Stim'); const nope = w => { throw new Error(tr`Stim only simulates Clifford circuits, and this one uses ${w}`); };
    const N = { id: 'I', h: 'H', x: 'X', y: 'Y', z: 'Z', s: 'S', sdg: 'S_DAG', sx: 'SQRT_X', swap: 'SWAP' }, R = { rx: ['SQRT_X', 'X', 'SQRT_X_DAG'], ry: ['SQRT_Y', 'Y', 'SQRT_Y_DAG'], rz: ['S', 'Z', 'S_DAG'], p: ['S', 'Z', 'S_DAG'] };
    const quarter = a => { const k = a / (PI / 2), r = Math.round(k); if (Math.abs(k - r) > 1e-9) nope(tr`angles that are not multiples of 90°`); return ((r % 4) + 4) % 4; };
    return L.ops.flatMap(o => {
      const t = o.t.join(' '); if (o.g === 'measure') return `M ${t}`; if (o.g === 'reset') return `R ${t}`; if (o.g === 'post') return note(o, '#'); if (o.g === 'ad') nope(tr`amplitude damping`);
      if (NOISE[o.g]) return `${{ nx: 'X_ERROR', nz: 'Z_ERROR', dep: 'DEPOLARIZE1' }[o.g]}(${prob(o.a)}) ${t}`;
      if (!o.c.length) { if (R[o.g]) { const k = quarter(o.a); return k ? `${R[o.g][k - 1]} ${t}` : []; } return N[o.g] ? `${N[o.g]} ${t}` : nope(tr`T gates`); }
      if (o.c.length > 1) nope(tr`gates with several controls`); let g = o.g; if (g === 'p') { const k = quarter(o.a); if (!k) return []; if (k !== 2) nope(tr`controlled phases`); g = 'z'; } if (!/^[xyz]$/.test(g)) nope(tr`a controlled gate other than X, Y or Z`);
      return viaX(o, q => `X ${q}`, `C${g.toUpperCase()} ${o.c[0][0]} ${t}`);
    }).join('\n');
  };

  const FORMATS = [
    ['qasm3', 'OpenQASM 3', 'IBM Quantum and other platforms that read OpenQASM 3'], ['qasm2', 'OpenQASM 2', 'The most compatible version: almost every tool reads it'],
    ['qiskit', 'Qiskit (IBM)', 'Python'], ['cirq', 'Cirq (Google)', 'Python'], ['braket', 'Amazon Braket', 'Python'], ['qsharp', 'Q# (Microsoft Azure)', 'Q#'], ['cudaq', 'CUDA-Q (NVIDIA)', 'Python'], ['pennylane', 'PennyLane (Xanadu)', 'Python'], ['stim', 'Stim', 'Clifford circuits only'],
  ];
  const exportAs = (id, circ, t) => { const L = lower(circ, t || 0), text = F[id](L); return { text, warn: [...L.warn] }; };
  root.EXPORT = { FORMATS, exportAs, lower, basic, inside }; if (typeof module !== 'undefined') module.exports = root.EXPORT;
})(typeof self !== 'undefined' ? self : globalThis);
