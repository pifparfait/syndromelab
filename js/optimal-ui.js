// Sección «Códigos óptimos»: mapa interactivo del resultado certificado
(() => { // función y no bloque suelto: en un bloque, «function show» taparía la de app.js
  'use strict';
  const { CODES, N, P0, P1, E0, E1 } = OPT, COL = ['#2a78d6', '#eda100', '#8a8983', '#1baa7a', '#4a3aa7', '#e34948', '#e87ba4', '#eb6834', '#52514e'], cv = $('ocv'), box = $('omap');
  const short = i => tr(CODES[i].name), nm = i => CODES[i].name.length > 1 ? short(i) : tr`Code ${CODES[i].name}`, X = p => Math.log(p / P0) / Math.log(P1 / P0), Y = e => 1 - Math.log(e / E0) / Math.log(E1 / E0);
  const sci = x => { if (x >= .01) return num(x, 4); const e = Math.floor(Math.log10(x)); return (x / 10 ** e).toLocaleString(tr.lang(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' × 10' + String(e).replace(/./g, c => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]); };
  const fold = x => num(x, x < 10 ? 1 : 0), eta = x => num(x, x < 10 ? 2 : x < 100 ? 1 : 0);
  const LAB = [[-2.45, 1.7, 0], [-2, .33, 1], [-2.12, 3.2, 5], [-1.75, 2.98, 3], [-1.49, 2.83, 6], [-1.36, 2.87, 7], [-1.27, 3.6, 4], [-2, -.1, 2]];
  let p = .01, e = 100, ready = false;
  function paint() { // los colores pálidos se mezclan con el fondo de la tarjeta
    const g = OPT.cells(), c = cv.getContext('2d'), im = c.createImageData(N, N), rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), th = document.documentElement.dataset.theme;
    const bg = rgb((th ? th === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches) ? '#20252a' : '#ffffff'), T = new Uint32Array(18), pack = a => (255 << 24 | a[2] << 16 | a[1] << 8 | a[0]) >>> 0;
    COL.forEach((s, i) => { const a = rgb(s); T[2 * i] = pack(a); T[2 * i + 1] = pack(a.map((v, k) => Math.round(.45 * v + .55 * bg[k]))); });
    const d = new Uint32Array(im.data.buffer); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) d[(N - 1 - j) * N + i] = T[g[j * N + i]]; c.putImageData(im, 0, 0); minis();
  }
  const minis = () => document.querySelectorAll('.omini canvas').forEach(c => { const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.clearRect(0, 0, c.width, c.height); g.drawImage(cv, 0, 0, c.width, c.height); });
  self.optPic = (W, H, a, b) => { const g = frame(W, H, a, b); return `<div class="omini" style="width:${W}px;height:${H}px"><canvas width="${2 * g.w}" height="${2 * g.h}" style="left:${g.l}px;top:${g.t}px;width:${g.w}px;height:${g.h}px"></canvas><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${g.o.join('')}</svg></div>`; };
  self.optPaint = () => { if (ready) minis(); else { ready = true; paint(); } };
  self.optDemo = (a, b) => { p = a; e = b; location.hash = 'codes'; route(); scrollTo(0, 0); };
  function axes() {
    const W = box.clientWidth, H = box.clientHeight; if (W < 100) return; const g = frame(W, H, p, e), s = $('osvg');
    Object.assign(cv.style, { left: g.l + 'px', top: g.t + 'px', width: g.w + 'px', height: g.h + 'px' }); s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.innerHTML = g.o.join(''); s._g = g;
  }
  let nf = 0;
  function frame(W, H, p, e) { // ejes, fronteras, letras y marcador
    const id = 'ocl' + nf++, l = 62, r = 12, t = 10, b = 46, w = W - l - r, h = H - t - b, o = [], x = v => l + w * X(v), y = v => t + h * Y(v);
    for (const v of W < 420 ? [.001, .01, .1] : [.001, .003, .01, .03, .1]) o.push(`<path d="M${x(v)} ${t + h}v5" stroke="var(--mute)"/><text x="${x(v)}" y="${t + h + 20}" font-size="13" text-anchor="${v === .1 ? 'end' : 'middle'}">${pc(v, 1)}</text>`);
    for (const v of [.5, 10, 100, 1000, 10000]) o.push(`<path d="M${l - 5} ${y(v)}h5" stroke="var(--mute)"/><text x="${l - 9}" y="${y(v) + 5}" font-size="13" text-anchor="end">${num(v, 1)}</text>`);
    o.push(`<text x="${l + w / 2}" y="${H - 6}" font-size="13" text-anchor="middle" style="fill:var(--mute)">${tr`Physical error p`}</text><text transform="translate(13 ${t + h / 2}) rotate(-90)" font-size="13" text-anchor="middle" style="fill:var(--mute)">${tr`Bias η: Z errors per X or Y error`}</text><clipPath id="${id}"><rect x="${l}" y="${t}" width="${w}" height="${h}"/></clipPath>`);
    for (const k of [1 / 18, 1 / 6, 1 / 2, 1, 2]) o.push(`<path clip-path="url(#${id})" d="M${x(P0)} ${y(k / P0 / P0)}L${x(P1)} ${y(k / P1 / P1)}" class="olim"/>`);
    for (const k of [(1 + 17 ** .5) / 4, 2 + 42 ** .5 / 4]) o.push(`<path d="M${l} ${y(k)}H${l + w}" class="olim"/>`);
    for (const [a, c, i] of LAB) o.push(`<text x="${l + w * (a + 3) / 2}" y="${y(10 ** c) + 5}" font-size="14" font-weight="600" text-anchor="middle" class="olab">${short(i)}</text>`);
    o.push(`<g transform="translate(${x(p)} ${y(e)})"><circle r="9" fill="none" stroke="#fff" stroke-width="5"/><circle r="9" fill="none" stroke="#0b0c0d" stroke-width="2.5"/><circle r="2.5" fill="#0b0c0d" stroke="#fff"/></g>`);
    return { l, t, w, h, o };
  }
  function show() {
    const { code: i, unique } = OPT.lookup(p, e), C = CODES[i], r = OPT.rate(QEC, C.st, p, e), S = OPT.adapted(QEC, 'steane', p, e).r, Y7 = OPT.adapted(QEC, 'cyclic', p, e).r, best = Math.min(S, Y7);
    $('opv').textContent = pc(p, 2); $('oev').textContent = eta(e); $('op').value = Math.round(X(p) * 1000); $('oe').value = Math.round((1 - Y(e)) * 1000); $('op').setAttribute('aria-valuetext', pc(p, 2)); $('oe').setAttribute('aria-valuetext', eta(e));
    $('ores').innerHTML = `<span class="osw" style="background:${COL[i]}"></span>${nm(i)}<small>${unique ? tr`Proven: every other code of up to seven qubits fails more often here.` : tr`Proven: no code of up to seven qubits beats it by more than 1% here.`}</small>`;
    $('otab').innerHTML = `<tr><th>${tr`Code`}</th><th>${tr`Failure rate`}</th><th>${tr`Compared with the best`}</th></tr>` + [[nm(i), r, 1], [tr`Steane, adapted to the noise`, S], [tr`Cyclic, adapted to the noise`, Y7], [tr`Bare qubit, no code`, p]].map(([n, v, me]) => `<tr${me ? ' class="me"' : ''}><td>${n}</td><td>${sci(v)}</td><td>${me ? '' : v / r < 1.05 ? tr`about the same` : tr`fails ${fold(v / r)} times as often`}</td></tr>`).join('');
    $('ogain').textContent = best / r < 1.05 ? tr`Here a standard code is practically as good.` : tr`Gain over the better standard code: ${fold(best / r)} times.`;
    $('ochk').textContent = C.st.join(' '); $('odist').textContent = tr`Distance ${C.d}. The shortest logical operator made only of Z acts on ${C.dz} qubits.`; $('oopen').dataset.i = i;
    document.querySelectorAll('#olist tr[data-i]').forEach(q => q.classList.toggle('me', +q.dataset.i === i)); axes();
  }
  function list() {
    $('olist').innerHTML = `<tr><th>${tr`Code`}</th><th>${tr`Share of the map`}</th><th>${tr`Distance`}</th><th>${tr`Shortest Z logical`}</th><th>${tr`Stabilizers`}</th><th><span class="vh">${tr`Open in the lab`}</span></th></tr>` + CODES.map((C, i) => `<tr data-i="${i}"><td><span class="osw" style="background:${COL[i]}"></span>${nm(i)}</td><td>${pc(C.share / 100, 2)}</td><td>${C.d}</td><td>${C.dz}</td><td><code>${C.st.join(' ')}</code></td><td><button data-i="${i}" aria-label="${esc(tr`Open in the lab: ${nm(i)}`)}">${tr`Open`}</button></td></tr>`).join('');
  }
  const open = i => { location.hash = 'qec'; route(); qecLoad(CODES[i].st); scrollTo(0, 0); };
  const move = ev => { const g = $('osvg')._g, b = box.getBoundingClientRect(), c = v => Math.min(1, Math.max(0, v)); p = P0 * (P1 / P0) ** c((ev.clientX - b.left - g.l) / g.w); e = E0 * (E1 / E0) ** (1 - c((ev.clientY - b.top - g.t) / g.h)); show(); };
  box.addEventListener('pointerdown', ev => { if (ev.button || ev.pointerType === 'touch') return; box.setPointerCapture(ev.pointerId); ev.preventDefault(); move(ev); });
  box.addEventListener('pointermove', ev => { if (box.hasPointerCapture(ev.pointerId) && ev.pointerType !== 'touch') move(ev); }); box.addEventListener('click', ev => { if (ev.pointerType === 'touch') move(ev); }); // con el dedo, tocar; arrastrar desplaza la página
  $('op').oninput = () => { p = P0 * (P1 / P0) ** ($('op').value / 1000); show(); }; $('oe').oninput = () => { e = E0 * (E1 / E0) ** ($('oe').value / 1000); show(); };
  $('oopen').onclick = ev => open(+ev.currentTarget.dataset.i); $('olist').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) open(+b.dataset.i); });
  self.optShow = () => { if (!ready) { ready = true; paint(); } list(); show(); }; self.optLang = () => { if (ready && !$('v-opt').hidden) { list(); show(); } };
  new ResizeObserver(() => { if (ready && !$('v-opt').hidden) axes(); }).observe(box);
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => ready && paint()); new MutationObserver(() => ready && paint()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (location.hash === '#codes') route();
})();
