// SyndromeLab — fórmula del estado en notación de Dirac, como MathML y LaTeX
(function (root, factory) { const m = factory(); if (typeof module === 'object') module.exports = m; else root.FORMULA = m; })(typeof self !== 'undefined' ? self : this, function () {
  const mn = v => `<mn>${v}</mn>`, mo = v => `<mo stretchy="false" lspace="0" rspace="0">${v}</mo>`, tr = typeof self !== 'undefined' ? self.tr : require('./i18n.js').tr, dec = v => tr.dec((+v.toPrecision(3)).toString()), dtex = v => (+v.toPrecision(3)).toString();
  const root = q => { let k = 1; for (let i = 2; i * i <= q; i++) while (q % (i * i) === 0) { q /= i * i; k *= i; } return [k, q]; }; // √q = k√r
  const surd = ([k, r]) => r === 1 ? [mn(k), '' + k] : [(k > 1 ? mn(k) : '') + `<msqrt>${mn(r)}</msqrt>`, (k > 1 ? k : '') + `\\sqrt{${r}}`];
  function mag(a) { // |a| como √p/√q si es una fracción sencilla
    const s = a * a; let P = 0, Q = 0;
    for (let q = 1; q <= 64 && !Q; q++) { const p = Math.round(s * q); if (p && Math.abs(s - p / q) < 4e-7 * Math.max(s, .05)) { P = p; Q = q; } }
    for (let q = 128; q <= 1 << 20 && !Q; q *= 2) { const p = Math.round(s * q); if (p && p < 100 && Math.abs(s * q / p - 1) < 2e-6) { P = p; Q = q; } }
    if (!Q) return { v: a, ml: mn(dec(a)), tex: dtex(a), ap: true };
    const n = root(P), d = root(Q), v = Math.sqrt(P / Q); if (Q === 1) { const x = surd(n); return { v, ml: v === 1 ? '' : x[0], tex: v === 1 ? '' : x[1] }; }
    const x = surd(n), y = surd(d); return { v, ml: `<mfrac><mrow>${x[0]}</mrow><mrow>${y[0]}</mrow></mfrac>`, tex: `\\frac{${x[1]}}{${y[1]}}` };
  }
  function phase(f) { // e^{if}: signo aparte para poder escribir a − b
    const t = f / Math.PI;
    for (const b of [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 32, 64, 128]) {
      const a = Math.round(t * b); if (Math.abs(t * b - a) > 2e-5 * b) continue; const v = a / b * Math.PI;
      if (b === 1) return { neg: a % 2 !== 0, ml: '', tex: '', v }; if (b === 2) return { neg: a < 0, ml: '<mi>i</mi>', tex: 'i', v };
      const s = a < 0, n = Math.abs(a); return { neg: false, v, ml: `<msup><mi>e</mi><mrow>${s ? mo('−') : ''}<mi>i</mi>${n > 1 ? mn(n) : ''}<mi>π</mi>${mo('/')}${mn(b)}</mrow></msup>`, tex: `e^{${s ? '-' : ''}i${n > 1 ? n : ''}\\pi/${b}}` };
    }
    return { neg: false, v: f, ap: true, ml: `<msup><mi>e</mi><mrow>${f < 0 ? mo('−') : ''}${mn(dec(Math.abs(f)))}<mi>i</mi></mrow></msup>`, tex: `e^{${dtex(f)}i}` };
  }
  const ket = s => [`<mrow>${mo('|')}<mtext>${s}</mtext>${mo('⟩')}</mrow>`, `|${s}\\rangle`], wrap = x => `<math><mrow>${x}</mrow></math>`;
  // terms: [[etiqueta, re, im]] ya ordenados; total: cuántos hay en realidad; mags: [mín, todas múltiplos enteros del mín, misma fase]
  function sum(terms, total, facts) {
    const fz = v => v < -Math.PI + 1e-5 ? Math.PI : v, P = terms.map(t => ({ k: t[0], m: Math.hypot(t[1], t[2]), f: fz(Math.atan2(t[2], t[1])) }));
    const pull = total > 1 && facts.whole, F = pull ? mag(facts.min) : null, G = facts.same && total > 1 ? phase(P[0].f) : null; let ap = F && F.ap || G && G.ap, chunks = [], tex = '', val = [];
    P.forEach((t, i) => {
      const m = pull ? { v: Math.round(t.m / facts.min), ml: '', tex: '' } : mag(t.m), f = G ? { neg: false, ml: '', tex: '', v: 0 } : phase(t.f), K = ket(t.k); if (pull && m.v > 1) { m.ml = mn(m.v); m.tex = '' + m.v; } ap = ap || m.ap || f.ap;
      const s = f.neg ? '−' : i ? '+' : ''; chunks.push(wrap((s ? `<mo form="infix" lspace="${i ? '.12em' : '0'}" rspace="${i ? '.28em' : '0'}">${s}</mo>` : '') + m.ml + f.ml + K[0])); tex += (f.neg ? '-' : i ? '+' : '') + m.tex + f.tex + K[1];
      const r = m.v * (F ? F.v : 1), a = f.v + (G ? G.v : 0); val.push([t.k, r * Math.cos(a), r * Math.sin(a)]);
    });
    if (total > terms.length) { chunks.push(`<span>+ … ${tr.num(total - terms.length, 0)} ${tr`more terms`}</span>`); tex += '+\\cdots'; }
    const pre = (G && G.neg ? mo('−') : '') + (F ? F.ml : '') + (G ? G.ml : ''), ptex = (G && G.neg ? '-' : '') + (F ? F.tex : '') + (G ? G.tex : ''); const par = !!pre;
    if (par) { chunks[0] = `<span class="nb">${wrap(pre)}<span class="par">(</span>${chunks[0]}</span>`; chunks[chunks.length - 1] = `<span class="nb">${chunks[chunks.length - 1]}<span class="par">)</span></span>`; tex = ptex + '\\left(' + tex + '\\right)'; }
    return { chunks, tex, ap: !!ap, val, par, more: total - terms.length };
  }
  // amplitudes → términos (en orden de etiqueta si caben; si no, los más probables)
  function vector(re, im, label, max) {
    let total = 0, min = Infinity, same = true, f0 = null, keep = []; const N = re.length;
    for (let i = 0; i < N; i++) { const m = Math.hypot(re[i], im[i]); if (m < 1e-5) continue; total++; if (m < min) min = m; if (keep.length <= max) keep.push(i); if (f0 === null) f0 = [re[i] / m, im[i] / m]; else if (same && Math.hypot(re[i] / m - f0[0], im[i] / m - f0[1]) > 2e-4) same = false; }
    let whole = true; const w = i => re[i] * re[i] + im[i] * im[i];
    for (let i = 0; i < N && whole; i++) { const r = Math.sqrt(w(i)) / min; if (r > .5 && (Math.abs(r - Math.round(r)) > 1e-4 || r > 99.5)) whole = false; }
    if (total > max) { keep = []; let lo = 0; for (let i = 0; i < N; i++) { const p = w(i); if (p > Math.max(lo * (1 + 1e-6), 1e-10)) { keep.push(i); if (keep.length >= max * 8) { keep.sort((a, b) => w(b) - w(a) || a - b); keep.length = max; lo = w(keep[max - 1]); } } } keep.sort((a, b) => (Math.abs(w(b) - w(a)) > 1e-6 * w(a) ? w(b) - w(a) : 0) || a - b); keep.length = Math.min(max, keep.length); }
    return sum(keep.map(i => [label(i), re[i], im[i]]), total, { min, whole, same });
  }
  const bin = n => i => i.toString(2).padStart(n, '0'), NAMED = [['0', 1, 0, 0], ['1', 0, 1, 0], ['+', Math.SQRT1_2, Math.SQRT1_2, 0], ['−', Math.SQRT1_2, -Math.SQRT1_2, 0], ['i', Math.SQRT1_2, 0, Math.SQRT1_2], ['−i', Math.SQRT1_2, 0, -Math.SQRT1_2]];
  // separa los qubits que no están entrelazados: [{q:[...], html, tex}], o null si no aporta nada
  function product(re, im, n, bloch) {
    if (n < 2 || n > 12) return null; const free = []; bloch.forEach((b, q) => { if (Math.hypot(b[0], b[1], b[2]) > 1 - 1e-5) free.push(q); }); if (!free.length) return null;
    let i0 = 0, terms = 0; for (let i = 0; i < re.length; i++) { const p = re[i] ** 2 + im[i] ** 2; if (p > 1e-10) terms++; if (p > (re[i0] ** 2 + im[i0] ** 2) * (1 + 1e-6)) i0 = i; } if (terms < 2) return null;
    const out = []; let cr = 1, ci = 0; // divisor: producto de los factores en i0
    for (const q of free) {
      const a = i0 & ~(1 << q), b = a | 1 << q, W = Math.hypot(re[a], im[a], re[b], im[b]), z = Math.hypot(re[a], im[a]) / W > 1e-5 ? a : b, m = Math.hypot(re[z], im[z]), ur = re[z] / m, ui = im[z] / m, rot = i => [(re[i] * ur + im[i] * ui) / W, (im[i] * ur - re[i] * ui) / W];
      const A = rot(a), B = rot(b), nm = NAMED.find(v => Math.hypot(A[0] - v[1], A[1], B[0] - v[2], B[1] - v[3]) < 1e-4), s = i0 >> q & 1 ? B : A; [cr, ci] = [cr * s[0] - ci * s[1], cr * s[1] + ci * s[0]];
      if (nm) { const K = ket(nm[0]); out.push({ q: [q], vec: [A, B], chunks: [wrap(K[0])], tex: K[1].replace('−', '-') + `_{${q}}` }); } else { const v = vector([A[0], B[0]], [A[1], B[1]], bin(1), 2); out.push({ q: [q], vec: [A, B], chunks: v.par ? v.chunks : ['<span class="par">(</span>', ...v.chunks, '<span class="par">)</span>'], tex: v.par ? `${v.tex}_{${q}}` : `\\left(${v.tex}\\right)_{${q}}`, ap: v.ap }); }
    }
    const rest = []; for (let q = 0; q < n; q++) if (!free.includes(q)) rest.push(q); const base = free.reduce((a, q) => a | i0 & 1 << q, 0), M = 1 << rest.length, r = new Float64Array(M), m = new Float64Array(M), D = cr * cr + ci * ci;
    for (let k = 0; k < M; k++) { let i = base; rest.forEach((q, j) => { if (k >> j & 1) i |= 1 << q; }); r[k] = (re[i] * cr + im[i] * ci) / D; m[k] = (im[i] * cr - re[i] * ci) / D; }
    let lead = null; if (rest.length) { const v = vector(r, m, bin(rest.length), 8); out.push({ q: rest.slice().reverse(), vec: null, r, m, chunks: v.par ? v.chunks : ['<span class="par">(</span>', ...v.chunks, '<span class="par">)</span>'], tex: (v.par ? v.tex : `\\left(${v.tex}\\right)`) + `_{${rest.slice().reverse().join(',')}}`, ap: v.ap }); }
    else { const f = phase(Math.atan2(m[0], r[0])); lead = { v: [r[0], m[0]], html: f.neg || f.ml ? wrap((f.neg ? mo('−') : '') + f.ml) : '', tex: (f.neg ? '-' : '') + f.tex }; }
    out.sort((a, b) => b.q[0] - a.q[0]); return { parts: out, lead };
  }
  // r: resultado del motor. Devuelve {html, tex, prod, ap}
  function state(r, k, max) {
    const name = `<math><mrow>${mo('|')}<msub><mi>ψ</mi>${mn(k)}</msub>${mo('⟩')}<mo lspace=".28em" rspace=".1em">=</mo></mrow></math>`, box = (a) => a.join(' ');
    if (r.pure) {
      const v = vector(r.re, r.im, bin(r.n), max), p = product(r.re, r.im, r.n, r.bloch), join = p && p.parts.map(x => `<span class="fac">${box(x.chunks)}<sub>${x.q.map(q => 'q' + q).join(' ')}</sub></span>`).join('<span class="ot">⊗</span>');
      const sep = p && p.parts.length > 1 ? (p.lead ? p.lead.html : '') + join : '';
      return { html: name + ' ' + box(v.chunks), short: name + ' ' + (v.more > 0 && sep ? sep : box(v.chunks)), tex: `|\\psi_{${k}}\\rangle = ${v.tex}`, prod: sep, ptex: p && p.parts.length > 1 ? (p.lead ? p.lead.tex : '') + p.parts.map(x => x.tex).join(' \\otimes ') : '', ap: v.ap, v, p };
    }
    if (!r.mix) return { none: true };
    const rows = r.mix.list.map(b => { const v = vector(b.re, b.im, bin(r.n), Math.min(max, 8)); return { p: b.w, v }; });
    return { mixed: true, more: r.mix.total - rows.length, rows: rows.map(x => ({ p: x.p, html: box(x.v.chunks), v: x.v })), tex: `\\rho_{${k}}:\\ \\left\\{` + rows.map(x => `${dtex(x.p)}:\\ ${x.v.tex}`).join(',\\ ') + (r.mix.total > rows.length ? ',\\ \\dots' : '') + '\\right\\}', ap: rows.some(x => x.v.ap) };
  }
  return { state, vector, product, mag, phase };
});
