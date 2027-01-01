// "View as measurements": prepared states, joint Pauli measurements and how many are needed
(function () {
  'use strict';
  const $ = id => document.getElementById(id), LIM = 300; let R = null, O = null, circ = null; // R: list on screen, O: outcome of the optimiser
  const ang = a => { const v = a / Math.PI; for (const d of [2, 3, 4, 5, 6, 8, 12, 16, 32, 64, 128]) { const k = Math.round(v * d); if (k && Math.abs(v * d - k) < 1e-9) return (k < 0 ? '−' : '') + (Math.abs(k) > 1 ? Math.abs(k) : '') + 'π/' + d; } return tr.num(a, 4); };
  const sgn = e => e.sign < 0 ? '−' : '', state = e => e.type === 'meas' ? tr`Result` : e.type === 'reset' ? tr`Reset to 0` : e.isT ? tr`T state` : tr`State of angle ${ang(Math.abs(e.a))}`;
  const neg = e => (e.type === 'rot' && e.a < 0 ? -1 : 1) * e.sign < 0;
  function row(e, i, k) {
    const cells = [...e.word].map((c, q) => `<td>${c === 'I' ? '<i>·</i>' : `<b class="p${c}">${c}</b>`}</td>`).join('');
    return `<tr><th scope="row">${i + 1}</th>${cells}<td class="ms">${e.type === 'rot' ? `<span class="star">${state(e)}</span>` : state(e)}</td><td class="sg">${neg(e) ? '−' : '+'}${e.deps.length ? ' ' + tr`flips with ${e.deps.map(d => k[d] + 1).join(', ')}` : ''}</td></tr>`;
  }
  const tile = (v, t) => `<div><b>${tr.num(v, 0)}</b><span>${t}</span></div>`;
  function render() {
    const L = R.list, k = {}; L.forEach((e, i) => { if (e.type !== 'rot') k[e.m] = i; }); const S = PBC.SYN, free = R.angles;
    $('mbox').innerHTML = `<p>${tr`A machine with error correction does not apply these gates one by one. It prepares special states and measures them together with the data. Clifford gates (H, S, CNOT, X, Z) disappear: they only change what is measured later.`}</p>
      <div class="mtiles">${tile(R.T, tr`T states`)}${tile(free, tr`states with another angle`)}${tile(R.meas, tr`measurements of the data`)}${tile(R.cliff, tr`Clifford gates that disappear`)}</div>
      ${O ? `<p class="optres" role="status">${[O.from > R.T ? tr`Reduced from ${O.from} to ${R.T} T states, with the same result.` : tr`No shorter list was found with the same qubits.`, O.more && O.more.T < R.T ? tr`With ${O.more.extra} extra qubits, ${O.more.T} T states would be enough.` : ''].filter(Boolean).join(' ')}</p>` : R.T > 7 ? `<p class="optrow"><button id="mopt" class="go">${tr`Reduce the T states`}</button><span>${tr`Looks for a shorter list with the same result.`}</span></p>` : ''}
      <p class="note">${[R.T + free ? tr`Rounds needed if the states that commute are used at the same time, and the ones that depend on an earlier result wait for it: ${R.layers}.` : tr`This circuit needs no prepared states: with Clifford gates alone, an ordinary computer can simulate it efficiently.`, R.merged ? tr`Rotations joined with an equal one: ${R.merged}.` : '', free ? tr`If the other angles are built from T states instead, each one takes about ${S}, for an accuracy of 10⁻¹⁰.` : '', free ? tr`Half of the time such an angle comes out reversed and needs another state of twice the angle. The count is for the first attempt.` : '', R.implied ? tr`The circuit has no measurement, so all qubits are read at the end.` : ''].filter(Boolean).join(' ')}</p>
      <div class="mwrap" tabindex="0" role="region" aria-label="${tr`List of measurements`}"><table><thead><tr><th scope="col">${tr`Step`}</th>${Array.from({ length: R.n }, (_, q) => `<th scope="col">q${q}</th>`).join('')}<th scope="col">${tr`Measured with`}</th><th scope="col">${tr`Sign`}</th></tr></thead><tbody>${L.slice(0, LIM).map((e, i) => row(e, i, k)).join('')}</tbody></table></div>
      ${L.length > LIM ? `<p class="note">${tr`Showing ${LIM} of ${L.length} steps. Copy the list to see them all.`}</p>` : ''}<p class="note">${tr`Each row measures the product of the coloured operators at once. In the rows with a prepared state, that state takes part too and passes its rotation to the data. A T state is not a T gate: it is what the machine spends instead of one.`}</p>`;
  }
  function reduce() { // the work takes up to five seconds, so the label is painted first
    const b = $('mopt'); b.disabled = true; b.textContent = tr`Looking…`;
    setTimeout(() => {
      const from = R.T, L = EXPORT.lower(circ[0], circ[1] || 0); let more = null;
      try { const r = TOPT.optimize(R.list, 4000), f = PBC.finish(r.list); if (f.T < R.T) R = { ...R, ...f }; } catch (er) { console.error(er); }
      try { more = TOPT.gadget(EXPORT.basic(L), L.n, 900); } catch (er) { console.error(er); }
      O = { from, more }; render(); $('mbox').querySelector('.optres').scrollIntoView({ block: 'nearest' });
    }, 40);
  }
  const text = () => R.list.map((e, i) => `${i + 1}\t${neg(e) ? '-' : '+'}${e.word}\t${state(e)}${e.deps.length ? '\t' + tr`flips with ${e.deps.map(d => R.list.findIndex(x => x.m === d && x.type !== 'rot') + 1).join(', ')}` : ''}`).join('\n');
  window.showPBC = (C, T) => { $('mcopy').textContent = tr`Copy the list`; $('mppm').textContent = tr`File for PPM Playground`; $('mmsg').hidden = true; try { O = null; circ = [C, T]; R = PBC.convert(C, T); render(); $('mcopy').hidden = $('mppm').hidden = false; } catch (er) { R = null; $('mbox').innerHTML = '<p class="err" role="alert"></p>'; $('mbox').firstChild.textContent = er.message; $('mcopy').hidden = $('mppm').hidden = true; } $('mdlg').showModal(); };
  $('mbox').addEventListener('click', e => { if (e.target.id === 'mopt') reduce(); });
  $('mppm').onclick = () => { // the site opens the file with its own Import button
    const out = $('mmsg'); out.hidden = false;
    try {
      const f = PBC.playground(R), a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(f.json, null, 1)], { type: 'application/json' }));
      a.href = u; a.download = 'ppm-circuit.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
      out.innerHTML = '<a href="https://pauli-playground.pennylane.ai/" target="_blank" rel="noopener">PPM Playground</a> '; out.append(tr`opens it with its Import button: ppm-circuit.json.` + (f.flips ? ' ' + tr`The results that the list marks with “flips with” are written there without that flip.` : ''));
    } catch (er) { out.textContent = er.message; }
  };
  $('mclose').onclick = () => $('mdlg').close();
  $('mcopy').onclick = () => navigator.clipboard && navigator.clipboard.writeText(text()).then(() => $('mcopy').textContent = tr`Copied`, () => {});
})();
