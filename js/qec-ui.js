// Sección de corrección de errores: laboratorio y experimentos
{
  const { SMALL } = QEC, pct = (x, d) => tr.pct(x, d == null ? 2 : d), sci = x => { if (x >= .001) return num(x, 4); const e = Math.floor(Math.log10(x)); return num(x / 10 ** e, 1) + '·10' + String(e).replace(/./g, c => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]); };
  const COL = { X: 'var(--onet)', Z: 'var(--z)', Y: 'var(--y)' };

  const NN = { bb18: () => tr`Bicycle`, bb72: () => tr`Bicycle`, bb144: () => tr`Gross (bicycle)` }, netName = k => { const c = NET.netCode(k); return NN[k]() + ` [[${c.n},${c.k},${c.d}]]`; };
  // =============== laboratorio ===============
  const codes = () => { const v = $('lcode').value; $('lcode').innerHTML = [[tr`In use today`, [['surface', tr`Rotated surface`], ['color', tr`Colour`], ...['bb18', 'bb72', 'bb144'].map(k => [k, netName(k)]), ['tess', tr(SMALL.tess[0]) + ' [[16,6,4]]']]], [tr`To learn`, [['repetition', tr`Repetition`], ...Object.entries(SMALL).filter(([k]) => k !== 'tess').map(([k, [n]]) => [k, tr(n)]), ['custom', tr`Your own code…`]]]].map(([g, a]) => `<optgroup label="${g}">` + a.map(([k, n]) => `<option value="${k}">${n}</option>`).join('') + '</optgroup>').join(''); if (v) $('lcode').value = v; }; codes();
  let L = null, mode = 'free', own = null; // L: {lat, code, n, x, z (errores), ux, uz (corrección a mano)}; own: último código propio válido
  const zeros = n => Array(n).fill(0), P4 = (x, z) => 'IXZY'[x + 2 * z], name = e => e === 'I' ? tr`no error` : tr`${e} error`, pl = (n, a, b) => num(n, 0) + ' ' + (n === 1 || (n === 0 && tr.lang() === 'fr') ? a : b);
  const bits = a => a.reduce((s, v, i) => s | v << i, 0);
  const isLat = k => k === 'surface' || k === 'repetition' || k === 'color' || NET.isNet(k) && k !== 'tess';
  function latL(k, d) {
    if (k === 'color' || NET.isNet(k)) {
      const M = NET.netModel(k === 'color' ? k + d : k, 'depol'); M.graphs.forEach(g => NET.weighNet(g, .05)); const eq = [[], []], ix = { X: [], Z: [] }; M.locs.forEach(([[a], , [, b]], q) => { if (eq[0][a] == null) eq[0][a] = q; if (eq[1][b] == null) eq[1][b] = q; }); M.code.checks.forEach((c, i) => ix[c.t].push(i));
      return { lat: true, net: true, kind: M.code.kind, key: k, code: M.code, M, eq, ix, n: M.code.n, d: M.code.d, sel: -1 };
    }
    const M = QEC.buildModel(k, d, 'depol'); M.graphs.forEach(g => QEC.weigh(g, .05)); const eq = M.graphs.map(() => []); M.locs.forEach((l, q) => { l[1].forEach((e, gi) => { if (e >= 0 && eq[gi][e] == null) eq[gi][e] = q; }); });
    const ix = { X: [], Z: [] }; M.code.checks.forEach((c, i) => ix[c.t].push(i)); return { lat: true, kind: k, key: k, code: M.code, M, eq, ix, n: M.code.n, d };
  }
  function pick() {
    const k = $('lcode').value, lat = isLat(k); stopT(); $('ldw').hidden = !lat || NET.isNet(k) && k !== 'color'; $('custom').hidden = k !== 'custom'; $('custerr').textContent = '';
    if (lat) {
      L = latL(k, +$('ld').value);
      info();
    } else {
      try {
        const st = k === 'custom' ? $('cust').value.toUpperCase().split(/\n/).map(s => s.replace(/\s/g, '')).filter(Boolean) : SMALL[k][1]; if (!st.length) throw new Error(tr`Write at least one stabilizer`);
        const c = QEC.buildCode(k, st); L = { small: c, n: c.n, key: k }; if (k === 'custom') { own = c; ownBox(); }
        info();
      } catch (er) { $('custerr').textContent = er.message + '.'; return; }
    }
    for (const v of ['x', 'z', 'ux', 'uz']) L[v] = zeros(L.n); score = { you: 0, dec: 0, n: 0 };
    if (mode === 'time' && (!L.lat || L.net)) mode = 'free';
    const dec = $('ldec'), co = dec.querySelector('[value=corr]'); $('ldecw').hidden = !lat || !!L.net; co.disabled = k !== 'surface' || mode === 'time'; if (co.disabled && dec.value === 'corr') dec.value = 'mwpm';
    if (mode === 'free') { const e0 = L.net ? [[L.n >> 2, 1, 0], [3 * L.n >> 2, 0, 1]] : L.lat ? (k === 'surface' && L.n > 9 ? [[7, 1, 0], [12, 1, 0], [18, 0, 1]] : [[1, 1, 0]]) : [[1, 1, L.key === 'steane' ? 1 : 0]]; e0.forEach(([q, a, b]) => { L.x[q] = a; L.z[q] = b; }); }
    setMode(mode);
  }
  const lpv = () => $('lpv').textContent = $('lp').value + ' %';
  const NP = { free: 8, play: 8, time: 3 }; // ruido recordado en cada modo
  function info() {
    const k = L.key, d = L.d; if (L.net) {
      const c = L.code, nc = c.checks.length, a = tr`[[${c.n},${c.k},${c.d}]]: ${c.n} data qubits and ${nc} checks protect ${pl(c.k, tr`logical qubit`, tr`logical qubits`)}.`;
      $('linfo').textContent = a + ' ' + (k === 'color' ? tr`Each face carries one X and one Z check. Google and Quantinuum have tested this family, because Clifford gates are simple in it.` : k === 'bb18' ? tr`Measured in 2025 on the superconducting chip Kunlun. Every check touches six qubits, some of them far away.` : k === 'bb72' ? tr`The small sibling of the gross code. Every check touches six qubits, some of them far away. Opposite edges are joined.` : tr`The code IBM has chosen for its machines. With distance ${c.d}, the surface code needs about ten times more qubits to protect the same. Opposite edges are joined.`) + ' ' + tr`Decoder: belief propagation with ordered statistics (BP+OSD).`; return;
    } if (L.lat) { $('linfo').textContent = k === 'surface' ? tr`[[${d * d},1,${d}]]: ${d * d} data qubits and ${d * d - 1} measurement qubits protect 1 logical qubit. Corrects any combination of up to ${pl((d - 1) / 2, tr`error`, tr`errors`)}.` : tr`${d} data qubits in a line. Corrects up to ${pl((d - 1) / 2, tr`flip`, tr`flips`)} of the bit, but sees no Z errors.`; return; }
    const c = L.small, D = c.d || c.dMin, t = D - 1 >> 1; $('linfo').textContent = [`[[${c.n},${c.k},${c.d || '≥' + c.dMin}]]:`, k === 'custom' ? '' : tr(SMALL[k][2]), t < 1 ? '' : tr`Corrects up to ${pl(t, tr`error`, tr`errors`)}.`, tr`Logicals: X = ${QEC.pauliStr(c.lx[0], c.n)}, Z = ${QEC.pauliStr(c.lz[0], c.n)}.`].filter(Boolean).join(' ');
  }
  function modeText(m) {
    $('lrand').textContent = m === 'play' ? tr`New challenge` : m === 'time' ? tr`New history` : tr`Roll noise`; $('lclear').textContent = m === 'play' ? tr`Remove my correction` : tr`Clear errors`;
    $('lpl').firstChild.textContent = (m === 'time' ? tr`Data and measurement error` : tr`Noise per qubit`) + ' ';
  }
  function setMode(m) {
    stopT(); mode = m; $('lp').value = NP[m]; lpv(); for (const k of ['free', 'play', 'time']) $('m-' + k).setAttribute('aria-pressed', k === m); $('m-time').disabled = !L.lat || !!L.net;
    const co = $('ldec').querySelector('[value=corr]'); co.disabled = L.key !== 'surface' || m === 'time'; if (co.disabled && $('ldec').value === 'corr') $('ldec').value = 'mwpm';
    $('lshoww').hidden = m !== 'free'; $('lopen').hidden = m !== 'free'; $('lcheck').hidden = m !== 'play'; $('tbar').hidden = m !== 'time';
    modeText(m);
    L.done = false; if (m === 'play') challenge(); else if (m === 'time') { history(); } else { L.ux.fill(0); L.uz.fill(0); render(); }
  }
  const syndrome = (x, z) => { const s = new Set(); if (L.lat) L.code.checks.forEach((c, i) => { const e = c.t === 'Z' ? x : z; if (c.q.reduce((a, q) => a ^ e[q], 0)) s.add(i); }); else { const v = L.small.syn({ x: bits(x), z: bits(z) }); for (let i = 0; i < L.small.st.length; i++) if (v >> i & 1) s.add(i); } return s; };
  const logical = (x, z) => { if (L.net) { const any = (S, e) => S.some(l => l.reduce((a, q) => a ^ e[q], 0)); return [any(L.code.LZs, x) && 'X', any(L.code.LXs, z) && 'Z'].filter(Boolean); } if (L.lat) { const o = []; if (L.code.LZ.reduce((a, q) => a ^ x[q], 0)) o.push('X'); if (L.code.LX.reduce((a, q) => a ^ z[q], 0)) o.push('Z'); return o; } return L.small.lead({ x: bits(x), z: bits(z) }) ? ['lógico'] : []; };
  function autoFix(x, z, by) { // corrección del decodificador elegido para el error (x, z)
    const lit = syndrome(x, z), cx = zeros(L.n), cz = zeros(L.n);
    if (L.lat) {
      const v = by || $('ldec').value, defs = L.M.graphs.map((g, gi) => L.ix[gi ? 'X' : 'Z'].flatMap((c, j) => lit.has(c) ? [j] : [])), es = L.M.graphs.map(() => []);
      if (L.net) L.M.graphs.forEach((g, gi) => NET.bposd(g, defs[gi], es[gi])); else if (v === 'corr' && L.M.graphs.length > 1) { const o = []; QEC.correlated(L.M, defs, .05, o); es[0] = o[0]; es[1] = o[1]; } else L.M.graphs.forEach((g, gi) => (v === 'uf' ? QEC.unionFind : QEC.mwpm)(g, defs[gi], es[gi]));
      es.forEach((a, gi) => a.forEach(e => (gi ? cz : cx)[L.eq[gi][e]] ^= 1));
    } else { const f = L.small.table[L.small.syn({ x: bits(x), z: bits(z) })]; for (let i = 0; i < L.n; i++) { cx[i] = f.x >> i & 1; cz[i] = f.z >> i & 1; } }
    return { lit, cx, cz };
  }
  const xr = (a, b) => a.map((v, i) => v ^ b[i]);

  // ---------- dibujo ----------
  const btn = (q, x, y, r, V) => { const e = V.e[q], c = V.c[q]; return `<g class="dq" data-q="${q}" tabindex="0" role="button" aria-label="${tr`Qubit ${q}: ${name(e)}`}${c !== 'I' ? tr`, correction ${c}` : ''}"><circle cx="${x}" cy="${y}" r="${r * 1.45}" style="fill:transparent;stroke:none"/>${c !== 'I' ? `<circle cx="${x}" cy="${y}" r="${r * 1.32}" style="fill:none;stroke:${COL[c]};stroke-width:${r * .2};stroke-dasharray:${r * .5} ${r * .3}"/>` : ''}<circle cx="${x}" cy="${y}" r="${r}"${e === 'I' ? '' : ` style="fill:${COL[e]}"`}/><text x="${x}" y="${y + r * .38}" font-size="${r * 1.1}" text-anchor="middle" font-weight="600" style="fill:${e === 'I' ? c !== 'I' ? COL[c] : 'var(--mute)' : 'var(--card)'}">${e === 'I' ? c !== 'I' ? c : '' : e}</text></g>`; };
  function netPic(V) { // bicicleta: cuadrícula enrollada en un toro; color: caras hexagonales con un control X y otro Z
    const c = L.code, o = []; if (c.fam === 'bb') {
      c.checks.forEach((k, i) => { const lit = V.lit.has(i), on = L.sel === i; o.push(`<g class="ck" data-c="${i}" tabindex="0" role="button" aria-label="${tr`${k.t} on qubits ${k.q.join(', ')}`}"><title>${tr`${k.t} on qubits ${k.q.join(', ')}`}</title><rect x="${k.x - .5}" y="${k.y - .5}" width="1" height="1" fill="${lit ? COL[k.t] : k.t === 'X' ? 'var(--xq)' : 'var(--zq)'}"${on ? ' stroke="var(--ink)" stroke-width=".09"' : ''}/><text x="${k.x}" y="${k.y + .14}" font-size=".4" font-weight="600" text-anchor="middle" style="fill:${lit ? 'var(--card)' : 'var(--mute)'}">${k.t}</text></g>`); });
      const s = c.checks[L.sel]; if (s) s.q.forEach(q => { const [x, y] = c.data[q]; o.push(`<path d="M${s.x} ${s.y}L${x} ${y}" stroke="var(--ink)" stroke-width=".07" pointer-events="none"/><circle cx="${x}" cy="${y}" r=".47" fill="var(--ink)" pointer-events="none"/>`); });
      c.data.forEach(([x, y], q) => o.push(btn(q, x, y, .34, V)));
    } else {
      const F = ['var(--xq)', 'var(--zq)', 'var(--key)'], nf = c.checks.length / 2;
      for (let i = 0; i < nf; i++) { const k = { ...c.checks[i] }; if (k.q.length < 6) for (const v of [0, 1]) k[v ? 'y' : 'x'] = k.q.reduce((u, q) => u + c.data[q][v], 0) / k.q.length; o.push(`<path d="M${k.q.map(q => c.data[q]).join('L')}z" fill="${F[k.col]}" stroke="var(--ink)" stroke-width=".035"/>` + ['X', 'Z'].map((t, j) => { const lit = V.lit.has(i + j * nf); return `<g><title>${tr`${t} on qubits ${k.q.join(', ')}`}</title><rect x="${k.x - .36 + j * .38}" y="${k.y - .17}" width=".34" height=".34" rx=".06" fill="${lit ? COL[t] : 'var(--card)'}"/><text x="${k.x - .19 + j * .38}" y="${k.y + .09}" font-size=".25" font-weight="600" text-anchor="middle" style="fill:${lit ? 'var(--card)' : 'var(--mute)'}">${t}</text></g>`; }).join('')); }
      c.data.forEach(([x, y], q) => o.push(btn(q, x, y, .27, V)));
    }
    return `<svg viewBox="-.05 -.05 ${c.W + .1} ${c.H + .1}"${c.n > 100 ? ' style="min-width:640px"' : ''}>${o.join('')}</svg>`;
  }
  function lattice(V) { if (L.net) return netPic(V); // V: {lit, e, c, lie?, ev?, dim?}
    const o = [], d = L.code.d, sf = L.kind === 'surface';
    L.code.checks.forEach((c, i) => {
      const lit = V.lit.has(i), dim = V.dim && c.t === 'X', f = lit ? (c.t === 'X' ? 'var(--onet)' : 'var(--z)') : dim ? 'var(--key)' : c.t === 'X' ? 'var(--xq)' : 'var(--zq)', P = c.q.map(q => L.code.data[q]); let s;
      if (!sf) s = `<rect x="${c.x - 1}" y=".55" width="2" height=".9" fill="${f}" stroke="var(--card)" stroke-width=".06"/>`;
      else if (P.length === 4) s = `<rect x="${c.x - 1}" y="${c.y - 1}" width="2" height="2" fill="${f}"/>`;
      else { const [a, b] = P.sort((u, v) => u[0] - v[0] || u[1] - v[1]), sw = (c.y === 0 || c.x === 2 * d) ? 1 : 0; s = `<path d="M${a}A1 1 0 0 ${sw} ${b}z" fill="${f}"/>`; }
      const tx = c.x + (sf && c.x === 0 ? .45 : sf && c.x === 2 * d ? -.45 : 0), ty = c.y + .14 + (sf && c.y === 0 ? .5 : sf && c.y === 2 * d ? -.5 : 0), lie = V.lie && V.lie.has(i), ev = V.ev && V.ev.has(i);
      o.push(`<g${V.dim && c.t === 'Z' ? ` class="ck" data-c="${i}"` : ''}><title>${tr`${c.t} on qubits ${c.q.join(', ')}`}${lie ? tr`. This reading is false` : ''}</title>${s}${ev ? `<circle cx="${tx}" cy="${ty - .15}" r=".42" fill="none" stroke="${lit ? 'var(--card)' : 'var(--ink)'}" stroke-width=".07"/>` : ''}<text x="${tx}" y="${ty}" font-size="${lit ? .5 : .36}" font-weight="600" text-anchor="middle" style="fill:${lit ? 'var(--card)' : 'var(--mute)'}">${dim ? '' : c.t}</text>${lie ? `<text x="${tx}" y="${ty + .56}" font-size=".28" font-weight="600" text-anchor="middle" style="fill:${lit ? 'var(--card)' : 'var(--onet)'}">${tr`false`}</text>` : ''}</g>`);
    });
    L.code.data.forEach(([x, y], q) => o.push(btn(q, x, y, .37, V)));
    return sf ? `<svg viewBox="-.1 -.1 ${2 * d + .2} ${2 * d + .2}">${o.join('')}</svg>` : `<svg viewBox="0 -.2 ${2 * d} 2.4">${o.join('')}</svg>`;
  }
  function matrix(V) {
    const c = L.small, play = mode === 'play' && !L.done; let pre = '';
    if (L.key === 'steane') {
      const P = [[5, .8], [2.9, 4.4], [5, 5.6], [7.1, 4.4], [.8, 8], [5, 8], [9.2, 8]], F = [[0, 1, 2, 3], [1, 4, 5, 2], [2, 5, 6, 3]], C0 = [[5, 3.6], [3.4, 6.7], [6.6, 6.7]];
      pre = `<svg viewBox="0 0 10 8.8" style="max-height:340px;margin-bottom:12px">` + F.map((f, i) => `<path d="M${f.map(q => P[q]).join('L')}z" fill="var(--key)" stroke="var(--ink)" stroke-width=".05"/>` + ['X', 'Z'].map((t, j) => { const lit = V.lit.has(i + 3 * j), [x, y] = C0[i]; return `<rect x="${x - .62 + j * .64}" y="${y - .3}" width=".6" height=".6" rx=".1" fill="${lit ? COL[t] : t === 'X' ? 'var(--xq)' : 'var(--zq)'}"/><text x="${x - .32 + j * .64}" y="${y + .15}" font-size=".42" font-weight="600" text-anchor="middle" style="fill:${lit ? 'var(--card)' : 'var(--mute)'}">${t}</text>`; }).join('')).join('') + P.map(([x, y], q) => btn(q, x, y, .42, V)).join('') + '</svg>';
    }
    const top = play ? V.c : V.e, low = V.c;
    return pre + `<table class="mx"><tr><th>${play ? tr`Correct` : tr`Error`}</th>${top.map((e, q) => `<th><button class="mq e${e}" data-q="${q}" aria-label="${tr`Qubit ${q}: ${e === 'I' ? tr`nothing` : e}`}">${e === 'I' ? '·' : e}</button></th>`).join('')}<th></th></tr>${c.strs.map((s, i) => `<tr${V.lit.has(i) ? ' class="lit"' : ''}><th>S${i + 1}</th>${[...s].map(p => `<td class="${p}">${p === 'I' ? '' : p}</td>`).join('')}<th>${V.lit.has(i) ? 1 : 0}</th></tr>`).join('')}${!play && low.some(p => p !== 'I') ? `<tr><th>${mode === 'play' ? tr`Your correction` : tr`Correct`}</th>${low.map(p => `<td class="${p}">${p === 'I' ? '' : p}</td>`).join('')}<th></th></tr>` : ''}</table>`;
  }
  const say = (cls, t, s) => { const V = $('verdict'); V.className = cls; V.innerHTML = `${t}<small>${s}</small>`; };
  function render(foc) {
    if (mode === 'time') return drawT(); const pic = L.lat ? lattice : matrix, paulis = (a, b) => a.map((v, i) => P4(v, b[i]));
    if (mode === 'free') {
      const D = autoFix(L.x, L.z), show = $('lshow').checked, log = logical(xr(L.x, D.cx), xr(L.z, D.cz)), w = L.x.reduce((a, v, i) => a + (v | L.z[i]), 0), cw = D.cx.reduce((a, v, i) => a + (v | D.cz[i]), 0), al = pl(D.lit.size, tr`alarm`, tr`alarms`);
      $('lattice').innerHTML = pic({ lit: D.lit, e: paulis(L.x, L.z), c: show ? paulis(D.cx, D.cz) : zeros(L.n).map(() => 'I') });
      $('lathelp').textContent = L.net && L.code.fam === 'bb' ? tr`Tap a qubit to change its error: X, Z, Y, nothing. Tap a tile to see the six qubits it checks. Lit tiles are the syndrome.` : L.lat ? tr`Tap a qubit to change its error: X, Z, Y, nothing. Lit tiles are the syndrome. Dashed rings are the proposed correction.` : tr`Tap the top row to set an error: X, Z, Y, nothing. Each row is a stabilizer; the last column is the syndrome.`;
      if (!w) say('', tr`No errors`, tr`All stabilizers read 0.`); else if (log.length) say('bad', log[0].length === 1 ? tr`Logical ${log.reduce(and)} error` : tr`Logical error`, D.lit.size ? tr`${pl(w, tr`error`, tr`errors`)}, ${al}. The correction completes a chain across the code, and the information changes unnoticed.` : tr`${pl(w, tr`error`, tr`errors`)}, no alarm: the code cannot see it.`); else say('', tr`Corrected`, tr`${pl(w, tr`error`, tr`errors`)}, ${al}, correction on ${pl(cw, tr`qubit`, tr`qubits`)}. The logical information is intact.`);
      const nq = L.lat ? L.n + L.code.checks.length : L.n + L.small.st.length; $('lopen').disabled = nq > MQ.MAXN; $('lopen').textContent = $('lopen').disabled ? tr`Open as circuit (needs ${nq} qubits, maximum ${MQ.MAXN})` : tr`Open as circuit`;
    } else {
      const lit = syndrome(xr(L.x, L.ux), xr(L.z, L.uz)); $('lattice').innerHTML = pic({ lit: L.done ? syndrome(L.x, L.z) : lit, e: L.done ? paulis(L.x, L.z) : zeros(L.n).map(() => 'I'), c: paulis(L.ux, L.uz) }); $('lcheck').disabled = L.done || lit.size > 0;
      const tally = score.n ? ' ' + tr`Score: you ${score.you} of ${score.n}, the decoder ${score.dec} of ${score.n}.` : '';
      $('lathelp').textContent = L.done ? tr`Filled: the actual error. Ring or bottom row: your correction. They can differ and still be right.` : tr`Errors are hidden. Tap qubits to correct them (X, Z, Y, nothing) until every alarm is off.`;
      if (!L.done) say('', lit.size ? lit.size === 1 ? tr`1 alarm left` : tr`${lit.size} alarms left` : tr`No alarms: check it`, (lit.size ? tr`Look for the explanation with the fewest errors.` : tr`Turning the alarms off does not guarantee success: a logical error may remain.`) + tally);
      else say(L.win ? '' : 'bad', L.win ? tr`You got it` : tr`Logical error`, (L.win ? tr`The logical information is intact.` : tr`You turned the alarms off, but your correction and the error together cross the code.`) + ' ' + (L.dwin ? tr`The decoder got it right.` : tr`The decoder failed.`) + tally);
    }
    if (foc != null) { const el = $('lattice').querySelector(`[data-q="${foc}"]`); if (el) el.focus({ preventScroll: true }); }
  }

  // ---------- modo «Descodifica tú» ----------
  let score = { you: 0, dec: 0, n: 0 };
  const scatter = p => { for (let q = 0; q < L.n; q++) { const r = Math.random(), e = r < p ? L.kind === 'repetition' ? 1 : 1 + Math.floor(Math.random() * 3) : 0; L.x[q] = e & 1; L.z[q] = e >> 1; } };
  function challenge() { const p = $('lp').value / 100; L.ux.fill(0); L.uz.fill(0); L.done = false; let i = 0; do scatter(Math.max(p, .02)); while (!syndrome(L.x, L.z).size && ++i < 500); if (i >= 500) { L.x.fill(0); L.x[0] = 1; } render(); }
  $('lcheck').onclick = () => { const D = autoFix(L.x, L.z); L.done = true; L.win = !logical(xr(L.x, L.ux), xr(L.z, L.uz)).length; L.dwin = !logical(xr(L.x, D.cx), xr(L.z, D.cz)).length; score.n++; score.you += L.win; score.dec += L.dwin; render(); };

  // ---------- modo «En el tiempo»: d rondas con errores X y lecturas falsas ----------
  let H = null, hT = 0;
  function newH(p) {
    const d = L.d, zc = L.ix.Z, M = QEC.buildModel(L.kind, d, 'pheno'), g = M.graphs[0], src = []; QEC.weigh(g, Math.min(p, .3));
    M.locs.forEach((l, i) => { const r = Math.floor(i / (L.n + zc.length)), j = i % (L.n + zc.length), e = l[0][0]; if (src[e] == null) src[e] = j < L.n ? { r, q: j } : { r, c: j - L.n }; });
    H = { d, g, src, err: Array.from({ length: d }, () => zeros(L.n).map(() => +(Math.random() < p))), lie: Array.from({ length: d }, () => zeros(zc.length).map(() => +(Math.random() < p))), t: 0 };
  }
  function history() {
    newH($('lp').value / 100); $('tsteps').innerHTML = Array.from({ length: L.d + 2 }, (_, t) => `<button data-t="${t}"></button>`).join(''); drawT();
  }
  function solveT(by) {
    const d = H.d, zc = L.ix.Z, cum = [zeros(L.n)], m = []; for (let r = 0; r < d; r++) cum.push(xr(cum[r], H.err[r])); const par = (e, c) => L.code.checks[c].q.reduce((a, q) => a ^ e[q], 0);
    for (let r = 0; r <= d; r++) m.push(zc.map((c, j) => par(cum[Math.min(r + 1, d)], c) ^ (r < d ? H.lie[r][j] : 0)));
    const ev = m.map((row, r) => row.map((v, j) => v ^ (r ? m[r - 1][j] : 0))), def = []; ev.forEach((row, r) => row.forEach((v, j) => { if (v) def.push(r * zc.length + j); }));
    const es = []; ((by || $('ldec').value) === 'uf' ? QEC.unionFind : QEC.mwpm)(H.g, def, es); const fix = zeros(L.n); let nd = 0, nl = 0; es.forEach(e => { const s = H.src[e]; if (s.q != null) { fix[s.q] ^= 1; nd++; } else nl++; });
    return { cum, m, ev, fix, nd, nl, bad: L.code.LZ.reduce((a, q) => a ^ cum[d][q] ^ fix[q], 0) };
  }
  function drawT() {
    const S = solveT(), t = H.t, d = H.d, zc = L.ix.Z, r = t - 1, none = zeros(L.n).map(() => 'I'), end = t === d + 1, set = a => new Set(a.flatMap((v, j) => v ? [zc[j]] : []));
    $('lattice').innerHTML = lattice({ dim: true, lit: t ? set(S.m[r]) : new Set(), ev: t ? set(S.ev[r]) : null, lie: t && !end ? set(H.lie[r]) : null, e: S.cum[Math.min(t, d)].map(v => v ? 'X' : 'I'), c: end ? S.fix.map(v => v ? 'X' : 'I') : none });
    [...$('tsteps').children].forEach((b, i) => { b.textContent = !i ? tr`Start` : i > d ? tr`End` : i; b.setAttribute('aria-pressed', i === t); const n = i ? S.ev[i - 1].reduce((a, v) => a + v, 0) : 0; b.title = i ? pl(n, tr`change`, tr`changes`) : ''; b.classList.toggle('hot', n > 0 && i <= t); });
    $('lathelp').textContent = tr`Lit: the stabilizer reads 1. Circled: it changed since the previous round, and that is all the decoder sees. In a round, tap a qubit to add an X error, or a Z tile to falsify its reading.`;
    const sum = a => a.reduce((x, y) => x + y, 0), ch = t ? sum(S.ev[r]) : 0;
    if (!t) say('', tr`Round 0: all clean`, tr`${d} rounds follow. In each one a qubit can fail, and so can a measurement.`);
    else if (!end) { const a = sum(H.err[r]), b = sum(H.lie[r]); say('', tr`Round ${t} of ${d}: ${pl(ch, tr`change`, tr`changes`)}`, (a || b ? tr`What happened: ${[a && pl(a, tr`new error`, tr`new errors`), b && pl(b, tr`false reading`, tr`false readings`)].filter(Boolean).reduce(and)}.` : tr`Nothing new failed.`) + (ch ? '' : ' ' + tr`The decoder sees nothing new.`)); }
    else say(S.bad ? 'bad' : '', S.bad ? tr`Logical error` : tr`Information safe`, tr`From all the changes together, the decoder infers ${pl(S.nd, tr`data error`, tr`data errors`)} and ${pl(S.nl, tr`false reading`, tr`false readings`)}. There were ${sum(H.err.flat())} and ${sum(H.lie.flat())}.`);
    $('trun').textContent = hT ? tr`Stop` : tr`Simulate`;
  }
  function stopT() { if (!hT) return; clearTimeout(hT); hT = 0; $('trun').textContent = tr`Simulate`; }
  $('trun').onclick = () => { if (hT) return stopT(); if (H.t > H.d) H.t = 0; const step = () => { if (H.t > H.d || $('v-qec').hidden) { hT = 0; return drawT(); } H.t++; hT = H.t > H.d ? 0 : setTimeout(step, 1200); drawT(); }; hT = setTimeout(step, 300); drawT(); };
  $('tsteps').onclick = e => { const b = e.target.closest('button'); if (b) { stopT(); H.t = +b.dataset.t; drawT(); } };

  // ---------- controles ----------
  function cyc(q) {
    if (mode === 'time') { if (H.t && H.t <= H.d) { stopT(); H.err[H.t - 1][q] ^= 1; drawT(); } return; } if (mode === 'play' && L.done) return;
    const [a, b] = mode === 'play' ? [L.ux, L.uz] : [L.x, L.z], i = 'IXZY'.indexOf(P4(a[q], b[q])), n = [1, 2, 3, 0][i]; a[q] = n & 1; b[q] = n >> 1; render(q);
  }
  $('lattice').addEventListener('click', e => { const b = e.target.closest('[data-q]'), c = e.target.closest('[data-c]'); if (b) cyc(+b.dataset.q); else if (c && L.net) selC(+c.dataset.c); else if (c && H && H.t && H.t <= H.d) { stopT(); H.lie[H.t - 1][L.ix.Z.indexOf(+c.dataset.c)] ^= 1; drawT(); } });
  const selC = i => { L.sel = L.sel === i ? -1 : i; render(); const g = $('lattice').querySelector(`[data-c="${i}"]`); if (g) g.focus({ preventScroll: true }); };
  $('lattice').addEventListener('keydown', e => { const k = L.net && e.target.closest('g[data-c]'); if (k && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return selC(+k.dataset.c); } const b = e.target.closest('g[data-q]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); cyc(+b.dataset.q); } });
  $('lcode').onchange = $('ld').onchange = $('custgo').onclick = pick; $('ldec').onchange = $('lshow').onchange = () => render(); for (const k of ['free', 'play', 'time']) $('m-' + k).onclick = () => setMode(k);
  $('lp').oninput = () => { NP[mode] = +$('lp').value; lpv(); };
  $('lclear').onclick = () => { if (mode === 'time') { stopT(); H.err.concat(H.lie).forEach(a => a.fill(0)); return drawT(); } if (mode === 'play') { if (L.done) return; L.ux.fill(0); L.uz.fill(0); } else { L.x.fill(0); L.z.fill(0); } render(); };
  $('lrand').onclick = () => { if (mode === 'play') challenge(); else if (mode === 'time') { stopT(); history(); } else { scatter($('lp').value / 100); render(); } };
  $('lopen').onclick = () => { load(QEC.toCircuit(L.lat ? QEC.surfaceAsSmall(L.code) : L.small, { x: bits(L.x), z: bits(L.z) }, MQ.mk).circ); };

  // ---------- casos de la guía ---------- o: {k, d, st, x, z, mode, err, lie, at}
  const mark = o => { for (const v of ['x', 'z']) { L[v] = zeros(L.n); (o[v] || []).forEach(q => { L[v][q] = 1; }); } }, setT = o => { H.err.concat(H.lie).forEach(a => a.fill(0)); (o.err || []).forEach(([r, q]) => { H.err[r][q] = 1; }); (o.lie || []).forEach(([r, c]) => { H.lie[r][c] = 1; }); };
  self.qecPic = o => { // el dibujo del caso sin tocar el laboratorio: una imagen, o una por ronda
    const keep = [L, H, mode], P = (a, b) => a.map((v, i) => P4(v, b[i])); mode = 'free';
    try {
      if (o.st || SMALL[o.k]) { const c = QEC.buildCode(o.k || 'custom', o.st || SMALL[o.k][1]); L = { small: c, n: c.n, key: o.k || 'custom' }; } else L = latL(o.k, o.d); mark(o);
      if (o.mode === 'time') { newH(.03); setT(o); const S = solveT('mwpm'), set = a => new Set(a.flatMap((v, j) => v ? [L.ix.Z[j]] : [])); return S.m.slice(0, L.d).map((m, r) => lattice({ dim: true, lit: set(m), ev: set(S.ev[r]), lie: set(H.lie[r]), e: S.cum[r + 1].map(v => v ? 'X' : 'I'), c: zeros(L.n).map(() => 'I') })); }
      const D = autoFix(L.x, L.z, 'mwpm'); return [(L.lat ? lattice : matrix)({ lit: D.lit, e: P(L.x, L.z), c: P(D.cx, D.cz) })];
    } finally { [L, H, mode] = keep; }
  };
  self.qecDemo = o => {
    location.hash = 'qec'; route(); $('lcode').value = o.st ? 'custom' : o.k; if (o.st) $('cust').value = o.st.join('\n'); if (o.d) $('ld').value = o.d; $('ldec').value = 'mwpm'; $('lshow').checked = true; pick(); setMode(o.mode || 'free');
    if (mode === 'free') { mark(o); render(); } else if (mode === 'time') { setT(o); H.t = o.at || 0; drawT(); } scrollTo(0, 0);
  };
  // =============== experimentos ===============
  const DEF = { flip: [4, 20, 'Published MWPM threshold: about 10.3%.'], depol: [6, 25, 'Each qubit suffers X, Y or Z with probability p/3. X and Z are decoded separately.'], pheno: [1, 6, 'Measurements fail too: d rounds. Published MWPM threshold: about 2.9%.'], circuit: [.2, 1.5, 'Every gate, reset and measurement can fail, for d rounds. This is Stim’s uniform noise model.'], ncircuit: [.1, 1, 'Every gate, reset and measurement can fail, for d rounds.'], npheno: [.5, 5, 'Measurements fail too: d rounds.'], ndepol: [2, 15, 'Each qubit suffers X, Y or Z with probability p/3. X and Z are decoded separately.'], nflip: [1, 10, 'With perfect measurements.'], rcircuit: [1, 15, 'Every gate, reset and measurement can fail, for d rounds. Only protects against bit flips.'], rflip: [5, 60, 'With perfect measurements it is enough that p is below 50%.'], rpheno: [2, 20, 'Measurements fail too: d rounds.'], small: [.1, 30, 'Exact calculation: sums every possible error, no sampling. The optimal decoder knows the noise; the minimum-weight one only looks for the shortest error.'] };
  const pool = makePool(Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)));
  let E = null, run = 0, shown = false;
  $('edist').insertAdjacentHTML('beforeend', [3, 5, 7, 9, 11].map(d => `<label class="chk"><input type="checkbox" id="ed${d}" value="${d}"${d < 8 ? ' checked' : ''}>${d}</label>`).join(''));
  const NETS = [['bb18'], ['bb72', 1], ['bb144'], ['color5'], ['color7'], ['tess'], ['s5', 1], ['s7', 1], ['s11']], netP = k => k[0] === 's' ? { k: 1, n: k.slice(1) ** 2, m: k.slice(1) ** 2 - 1, d: +k.slice(1) } : (c => ({ k: c.k, n: c.n, m: c.checks.length, d: c.d }))(NET.netCode(k)), par3 = k => { const q = netP(k); return `[[${q.n},${q.k},${q.d}]]`; }, netLab = k => (k[0] === 's' ? tr`Surface` : k.startsWith('color') ? tr`Colour` : k === 'tess' ? tr(SMALL.tess[0]) : NN[k]()) + ' ' + par3(k);
  const netBox = () => { const on = new Set([...$('enets').querySelectorAll('input:checked')].map(i => i.value)), first = !$('enets').querySelector('input'); $('enets').querySelectorAll('label').forEach(x => x.remove()); $('enets').insertAdjacentHTML('beforeend', NETS.map(([k, c]) => `<label class="chk"><input type="checkbox" value="${k}"${(first ? c : on.has(k)) ? ' checked' : ''}>${netLab(k)}</label>`).join('')); }; netBox();
  function ownBox(keep) { $('ownw').hidden = !own; if (own) { const c = $('ec-custom'); c.disabled = own.n > 12 || own.k > 4; if (!keep) c.checked = !c.disabled; $('ownn').textContent = tr`Your code ${`[[${own.n},${own.k},${own.d || '≥' + own.dMin}]]`}` + (c.disabled ? tr` (maximum 12 qubits)` : ''); } }
  function defaults() {
    const c = $('ecode').value, sm = c === 'small', nt = c === 'net'; for (const i of ['enw', 'edw', 'edist', 'needw', 'stimw', 'eshw']) $(i).hidden = sm || nt && /edw|edist|needw/.test(i); $('enets').hidden = !nt; if (nt && +$('eshots').value > 2000) $('eshots').value = 2000; for (const i of ['ecodes', 'ebw', 'esdw']) $(i).hidden = !sm; const co = $('edec').querySelector('[value=corr]'); co.disabled = c !== 'surface' || $('enoise').value !== 'depol'; if (co.disabled && $('edec').value === 'corr') $('edec').value = 'mwpm'; const dep = $('enoise').querySelector('[value=depol]'); dep.hidden = dep.disabled = c === 'repetition'; if (c === 'repetition' && $('enoise').value === 'depol') $('enoise').value = 'flip';
    const k = DEF[sm ? 'small' : (nt ? 'n' : c === 'repetition' ? 'r' : '') + $('enoise').value]; $('emin').value = num(k[0], 2); $('emax').value = num(k[1], 2); note(k);
  }
  const note = k => { const c = $('ecode').value, n = $('enoise').value; k = k || DEF[c === 'small' ? c : (c === 'net' ? 'n' : c === 'repetition' ? 'r' : '') + n]; $('enote').textContent = c === 'net' ? tr(k[2]) + ' ' + tr`The chart shows the failure rate per logical qubit. The surface code is decoded by matching and the others with BP+OSD. The gross code is slow with full circuit noise.` : c === 'surface' && n === 'depol' && $('edec').value === 'corr' ? tr`Each qubit suffers X, Y or Z with probability p/3. What is inferred about X helps find Z, and vice versa. Slower.` : tr(k[2]); };
  $('edec').addEventListener('change', () => note());
  const redo = () => { defaults(); if ($('ecode').value === 'small') start(); else $('ego').textContent = E && E.on ? tr`Stop` : tr`Simulate`; };
  $('ecode').onchange = $('enoise').onchange = redo; $('ecodes').onchange = $('ebias').onchange = $('esdec').onchange = () => start();
  const val = id => parseFloat($(id).value.replace(',', '.'));
  const sn = s => s.k ? netLab(s.d) : typeof s.d === 'number' ? 'd = ' + s.d : s.d === 'custom' ? tr`Your code` : tr(SMALL[s.d][0]), sv = s => !s.v ? '' : s.v === 'ml' ? tr`, optimal` : tr`, minimum weight`;
  function start() {
    if (E && E.on) { const sm = $('ecode').value === 'small'; stop(); if (!sm) return; } $('eerr').textContent = ''; const kind = $('ecode').value, a = val('emin') / 100, b = val('emax') / 100, N = +$('eshots').value, noise = $('enoise').value, dec = $('edec').value;
    const ds = kind === 'net' ? [...$('enets').querySelectorAll('input:checked')].map(i => i.value).filter(k => k !== 'tess' || noise !== 'circuit') : kind === 'small' ? [...$('ecodes').querySelectorAll('input:checked')].filter(i => i.value !== 'custom' || own).map(i => i.value) : [...$('edist').querySelectorAll('input:checked')].map(i => +i.value);
    if (!(a > 0 && b > a && b <= .75)) return $('eerr').textContent = tr`Set a minimum above 0 and a maximum above the minimum (up to 75%).`; if (!ds.length) return $('eerr').textContent = kind === 'small' || kind === 'net' ? tr`Select at least one code.` : tr`Select at least one distance.`;
    const K = kind === 'small' ? 25 : 8, ps = Array.from({ length: K }, (_, i) => a * Math.pow(b / a, i / (K - 1))); const me = ++run; E = { on: true, kind, noise, dec, ps, a, b, N, S: ds.map(d => ({ d, k: kind === 'net' ? netP(d).k : 0, pt: ps.map(() => [0, 0]) })) };
    if (kind === 'small') return exact(); $('ego').textContent = tr`Stop`; pool.clear();
    let left = 0, tot = 0; const B = N > 2000 ? 10 : 2;
    for (let r = 0; r < B; r++) for (const s of E.S) ps.forEach((p, i) => { tot++; left++; const m = { job: 'mc', p, shots: N / B, noise, dec, kind, d: s.d }; if (kind === 'net' && s.d[0] === 's') { m.kind = 'surface'; m.d = +s.d.slice(1); m.dec = 'mwpm'; } if (kind === 'net') m.dec = 'mwpm'; pool.add(m).then(o => { if (me !== run) return; left--; if (o.error) { $('eerr').textContent = o.error; return stop(); } s.pt[i][0] += o.fails; s.pt[i][1] += o.shots; $('eprog').value = 1 - left / tot; if (!left) { E.on = false; $('ego').textContent = tr`Simulate`; } later(); }); });
    chart();
  }
  const EX = new Map(), BIG = 1e15;
  function exact() { // sin muestreo: cada punto se guarda como fallos sobre 10^15
    pool.clear(); E.on = false; E.exact = true; $('ego').textContent = tr`Calculate`; $('eprog').value = 1; const eta = +$('ebias').value, dec = $('esdec').value, both = dec === 'both', S = [];
    try {
      for (const s of E.S) { const c = s.d === 'custom' ? own : QEC.buildCode(s.d, SMALL[s.d][1]), key = c.strs.join(); if (!EX.has(key)) EX.set(key, QEC.enumerate(c)); for (const v of both ? ['mw', 'ml'] : [dec]) S.push({ ...s, dash: both && v === 'mw', group: s.d, v: both ? v : '', pt: E.ps.map(p => [QEC.exactRate(EX.get(key), p, eta, v) * BIG, BIG]) }); }
    } catch (er) { $('eerr').textContent = er.message + '.'; }
    E.S = S; E.groups = [...new Set(S.map(s => s.group))]; chart();
  }
  function stop() { run++; pool.clear(); if (E) E.on = false; $('ego').textContent = tr`Simulate`; chart(); // detener conserva lo ya simulado
  }
  let pend = false; const later = () => { if (!pend) { pend = true; requestAnimationFrame(() => { pend = false; chart(); }); } };
  $('ef').onsubmit = e => { e.preventDefault(); start(); };

  const cross = (A, B2) => { // cruce de dos curvas en escala logarítmica
    for (let i = E.ps.length - 2; i >= 0; i--) { const v = [A, B2].map(s => [i, i + 1].map(j => s.pt[j][0] >= 20 ? Math.log(s.pt[j][0] / s.pt[j][1]) : null)); if (v.flat().includes(null)) continue; const f = v[0][0] - v[1][0], g = v[0][1] - v[1][1]; if (f > 0 && g <= 0) { const t = f / (f - g); return Math.exp(Math.log(E.ps[i]) * (1 - t) + Math.log(E.ps[i + 1]) * t); } } return null; };
  function chart() {
    if (!E || $('v-qec').hidden) return; const s = $('chart'), W = s.clientWidth, H = s.clientHeight, l = 62, r = E.kind === 'net' ? 92 : 74, t = 14, b = 44, rate = (q, v) => NET.perQubit(v, q.k || 1), all = E.S.flatMap(q => q.pt.filter(p => p[0]).map(p => rate(q, p[0] / p[1])));
    const y1 = 1, y0 = Math.max(1e-7, Math.pow(10, Math.floor(Math.log10(Math.min(.05, ...all) * .8)))), X = p => l + (W - l - r) * Math.log(p / E.a) / Math.log(E.b / E.a), Y = v => t + (H - t - b) * (1 - Math.log(Math.max(v, y0) / y0) / Math.log(y1 / y0)), o = [];
    for (let v = y0; v < 1.01; v *= 10) o.push(`<path d="M${l} ${Y(v)}H${W - r}" stroke="var(--line)"/><text x="${l - 8}" y="${Y(v) + 5}" font-size="13" text-anchor="end">${v > .5 ? pct(1) : v > .005 ? pct(v) : '10' + String(Math.round(Math.log10(v))).replace(/./g, c => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[c])}</text>`);
    const Z = E.ps.length - 1, tk = (W < 520 ? [0, 3, 7] : [0, 2, 4, 7]).map(v => Math.round(v * Z / 7)); tk.forEach(i => o.push(`<text x="${X(E.ps[i])}" y="${H - b + 20}" font-size="13" text-anchor="middle">${pct(E.ps[i])}</text>`)); o.push(`<text x="${(l + W - r) / 2}" y="${H - 6}" font-size="13" text-anchor="middle" style="fill:var(--mute)">${tr`Physical error p`}</text>`);
    o.push(`<clipPath id="cl"><rect x="${l}" y="${t}" width="${W - l - r}" height="${H - t - b}"/></clipPath><path clip-path="url(#cl)" d="M${X(E.a)} ${Y(E.a)}L${X(E.b)} ${Y(E.b)}" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="5 5"/>`);
    const labs = [[Y(E.b), tr`No code`, 'var(--mute)']], m = E.exact ? E.groups.length : E.S.length;
    E.S.forEach((q, i0) => {
      const i = E.exact ? E.groups.indexOf(q.group) : i0;
      const c = `color-mix(in oklab,var(--z),var(--one) ${m > 1 ? Math.round(i / (m - 1) * 100) : 100}%)`, P = q.pt.map((p, j) => p[1] && p[0] ? [X(E.ps[j]), Y(rate(q, p[0] / p[1])), p, j] : null).filter(Boolean); if (!P.length) return;
      o.push(`<path d="M${P.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}" fill="none" stroke="${c}" stroke-width="2.5"${q.dash ? ' stroke-dasharray="3 5"' : ''}/>` + P.map(p => { if (E.exact) return `<circle cx="${p[0]}" cy="${p[1]}" r="10" fill="transparent" data-r="${esc(tr`${sn(q) + sv(q)}, p = ${pct(E.ps[p[3]])}: fails ${sci(p[2][0] / p[2][1])} (exact)`)}"/>`; const [lo, hi] = QEC.wilson(...p[2]).map(v => rate(q, v)); return `<path d="M${p[0]} ${Y(lo)}V${Y(hi)}" stroke="${c}" stroke-width="1.5"/><circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${c}"/><circle cx="${p[0]}" cy="${p[1]}" r="14" fill="transparent" data-r="${esc(q.k > 1 ? tr`${sn(q)}, p = ${pct(E.ps[p[3]])}: fails ${sci(rate(q, p[2][0] / p[2][1]))} per logical qubit (${num(p[2][0], 0)} of ${num(p[2][1], 0)} memories)` : tr`${sn(q)}, p = ${pct(E.ps[p[3]])}: fails ${sci(p[2][0] / p[2][1])} (${num(p[2][0], 0)} of ${num(p[2][1], 0)})`)}"/>`; }).join('')); if (!q.dash) labs.push([P[P.length - 1][1], q.k ? par3(q.d) : q.d === 'five' ? '5 qubits' : sn(q), c]);
    });
    labs.sort((a, b2) => a[0] - b2[0]); for (let i = 1; i < labs.length; i++) labs[i][0] = Math.max(labs[i][0], labs[i - 1][0] + 16); labs.forEach(([y, n, c]) => o.push(`<text x="${W - r + 8}" y="${y + 5}" font-size="13" font-weight="600" style="fill:${c}">${n}</text>`));
    s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.innerHTML = o.join(''); summary();
  }
  $('chart').addEventListener('pointerover', e => { const r = e.target.dataset && e.target.dataset.r; if (r) $('cread').textContent = r; });
  function summary() {
    const S = E.S, T0 = $('thr'); let x = null;
    if (E.exact) {
      $('thrh').textContent = tr`Break-even point`;
      T0.innerHTML = S.map(s => { for (let i = E.ps.length - 2; i >= 0; i--) { const [u, v] = [i, i + 1].map(j => Math.log(s.pt[j][0] / BIG / E.ps[j])); if (u < 0 && v >= 0) return `${sn(s)}${sv(s)}: <b>${pct(Math.exp(Math.log(E.ps[i]) + Math.log(E.ps[i + 1] / E.ps[i]) * u / (u - v)), 1)}</b>`; } return `${sn(s)}${sv(s)}: ${s.pt[0][0] / BIG < E.ps[0] ? tr`better across the whole range` : tr`no gain in this range`}`; }).join('<br>') + '<br>' + tr`Below that physical error, encoding beats a bare qubit.`; return;
    }
    if (E.kind === 'net') {
      $('thrh').textContent = tr`Physical qubits per logical qubit`;
      T0.innerHTML = `<table class="cost"><tr><th>${tr`Code`}</th><th>${tr`Data`}</th><th>${tr`With checks`}</th></tr>` + S.map(s => { const q = netP(s.d); return `<tr><td>${sn(s)}</td><td>${num(q.n / q.k, 1)}</td><td>${num((q.n + q.m) / q.k, 1)}</td></tr>`; }).join('') + '</table>' + tr`The fewer, the more logical qubits fit in the same machine. The chart shows what protection each one gives.`; return;
    }
    $('thrh').textContent = tr`Threshold`;
    if (S.length > 1) x = cross(S[S.length - 2], S[S.length - 1]);
    let ci = null; if (x && !E.on) { // remuestreo de los recuentos de fallos
      if (!E.ci) { const g = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()), v = []; for (let i = 0; i < 300; i++) { const [A, B2] = S.slice(-2).map(s => ({ pt: s.pt.map(([f, n]) => [Math.max(0, f + g() * Math.sqrt(f * (1 - f / n))), n]) })), c = cross(A, B2); if (c) v.push(c); } v.sort((a, b) => a - b); E.ci = v.length > 270 ? [v[Math.floor(v.length * .025)], v[Math.floor(v.length * .975)]] : 'no'; }
      if (E.ci !== 'no') ci = E.ci;
    }
    T0.innerHTML = x ? `<strong>≈ ${pct(x)}</strong>` + (ci ? tr`Between ${pct(ci[0])} and ${pct(ci[1])} with 95% confidence.` + ' ' : '') + tr`This is where ${sn(S[S.length - 2])} and ${sn(S[S.length - 1])} cross; at larger distances the crossing still moves.` : S.length < 2 ? tr`Select at least two distances to look for the crossing.` : E.on ? tr`Looking for the crossing…` : tr`The curves do not cross in this range, or more simulations are needed.`;
    // ajuste ln p_L = ln A + (d+1)/2 · (ln p − ln p_u) con los puntos bajo el umbral
    const pts = []; S.forEach(s => s.pt.forEach(([f, n], i) => { if (f >= 10 && f / n < .2 && E.ps[i] < (x ? x * .8 : E.b)) pts.push([(s.d + 1) / 2, Math.log(f / n) - (s.d + 1) / 2 * Math.log(E.ps[i])]); })); const O = $('need'), n = pts.length, p = val('np') / 100, tg = parseFloat($('nt').value.replace(',', '.'));
    if (new Set(pts.map(q => q[0])).size < 2) { O.textContent = tr`At least two distances with points below threshold are needed.`; return; }
    const mx = pts.reduce((a, q) => a + q[0], 0) / n, my = pts.reduce((a, q) => a + q[1], 0) / n, k = pts.reduce((a, q) => a + (q[0] - mx) * (q[1] - my), 0) / pts.reduce((a, q) => a + (q[0] - mx) ** 2, 0), A = my - k * mx, pu = Math.exp(-k);
    if (!(p > 0 && tg > 0 && tg < 1)) { O.textContent = tr`Enter a physical error and a target between 0 and 1.`; return; } if (p >= pu) { O.textContent = tr`At p = ${pct(p, 3)} you are above the fitted threshold (${pct(pu)}): a bigger code does not help.`; return; }
    let d = Math.ceil(2 * (Math.log(tg) - A) / Math.log(p / pu) - 1); d = Math.max(3, d + (d % 2 ? 0 : 1)); const q = E.kind === 'surface' ? 2 * d * d - 1 : 2 * d - 1;
    O.innerHTML = tr`<strong>Distance ${d}</strong>About ${num(q, 0)} physical qubits per logical qubit. Each step of 2 in distance divides the error by ${num(pu / p, 1)}. This extrapolates the fit to the chart, per memory of ${E.noise === 'circuit' || E.noise === 'pheno' ? tr`d rounds` : tr`1 round`}.`;
  }
  $('np').oninput = $('nt').oninput = () => E && summary();
  $('stim').onclick = () => { if ($('ecode').value === 'net') { const p = +(Math.sqrt(val('emin') * val('emax')) / 100).toPrecision(2) || .003, a = [...$('enets').querySelectorAll('input:checked')].map(i => i.value).filter(v => v !== 'tess'), u = a.length ? a : ['bb72']; return dialog(tr`Stim circuit: circuit noise, p = ${pct(p, 3)}`, u.map(v => [netLab(v), () => { const c = v[0] === 's' ? QEC.makeCode('surface', +v.slice(1)) : NET.netCode(v); return QEC.toStim(c, c.d, p); }]), false); } const k = $('ecode').value, ds = [...$('edist').querySelectorAll('input:checked')].map(i => +i.value), use = ds.length ? ds : [3], p = +(Math.sqrt(val('emin') * val('emax')) / 100).toPrecision(2) || .005; dialog(tr`Stim circuit: circuit noise, p = ${pct(p, 3)}`, use.map(d => ['d = ' + d, () => QEC.toStim(QEC.makeCode(k, d), d, p)]), false); };
  self.qecLang = () => {
    codes(); netBox(); shots_(); if (!L) return; info(); modeText(mode); ownBox(true); note(); $('ego').textContent = E && E.on ? tr`Stop` : $('ecode').value === 'small' ? tr`Calculate` : tr`Simulate`; $('cread').textContent = $('custerr').textContent = $('eerr').textContent = '';
    if (H || mode !== 'time') render(); chart(); for (const i of ['emin', 'emax']) $(i).value = num(val(i), 2);
  };
  const shots_ = () => { for (const o of $('eshots').options) o.textContent = num(+o.value, 0); };
  self.qecLoad = st => { $('lcode').value = 'custom'; $('cust').value = st.join('\n'); pick(); };
  self.expDemo = o => {
    location.hash = 'qec'; route(); if (E && E.on) stop(); $('ecode').value = o.code; if (o.nets) $('enets').querySelectorAll('input').forEach(i => { i.checked = o.nets.includes(i.value); }); if (o.bias) { $('ebias').value = o.bias; $('esdec').value = 'both'; } else { $('enoise').value = o.noise; $('edec').value = 'mwpm'; $('edist').querySelectorAll('input').forEach(i => { i.checked = +i.value < 8; }); }
    redo(); if (!o.bias) start(); document.querySelector('.exp').scrollIntoView();
  };
  self.qecShow = () => { if (!shown) { shown = true; pick(); defaults(); start(); } else chart(); };
  const roChart = new ResizeObserver(() => later()); roChart.observe($('chart'));
  route();
}
