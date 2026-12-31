// Panel de código: siempre al día con el circuito y, en OpenQASM, también editable
(function () {
  const t = $('kt'), box = $('kbox'); let timer = 0, typing = false, note = null;
  const KW = /(\/\/.*|#.*)|("[^"\n]*"|'[^'\n]*')|\b(OPENQASM|include|qubit|bit|qreg|creg|measure|reset|gate|ctrl|negctrl|inv|pow|if|for|in|let|import|from|as|def|return|operation|using|open|namespace|use|circuit)\b|(\b\d+(?:\.\d+)?(?:e[-+]?\d+)?\b)|\b([a-z_]\w*)(?=\s*[([]|\s+q\[)/gi;
  const paint = () => {
    const v = t.value; let o = '', i = 0; for (const m of v.matchAll(KW)) { o += esc(v.slice(i, m.index)); const c = m[1] ? 'hc' : m[2] ? 'hs' : m[3] ? 'hk' : m[4] ? 'hn' : 'hg'; o += `<span class="${c}">${esc(m[0])}</span>`; i = m.index + m[0].length; }
    $('kh').innerHTML = o + esc(v.slice(i)) + '\n'; $('kn').textContent = Array.from({ length: v.split('\n').length }, (_, k) => k + 1).join('\n');
  };
  const say = (s, bad) => { $('knote').textContent = s; $('knote').classList.toggle('err', !!bad); };
  const sync = () => {
    if (typing) return; const f = $('kf').value; let v = '', warn = [], bad = '';
    try { const r = EXPORT.exportAs(f, C, T); v = r.text == null ? r : r.text; warn = r.warn || []; } catch (er) { bad = er.message; }
    if (v.length > 60000) v = v.slice(0, 60000).replace(/\n[^\n]*$/, '\n') + '// …';
    const ed = /^qasm/.test(f) && !live && !warn.length && !bad && v.length < 60000; t.readOnly = !ed; t.value = v; paint(); $('kcopy').textContent = tr`Copy`;
    say(bad || (ed ? tr`Edit the code and the circuit follows.` : live ? tr`Read only: the circuit changes with t.` : [...warn, tr`Read only.`].join(' ')), !!bad);
  };
  self.codeSync = () => { clearTimeout(timer); timer = setTimeout(sync, 60); };
  $('kf').innerHTML = EXPORT.FORMATS.map(([id, n]) => `<option value="${id}">${esc(n)}</option>`).join(''); $('kf').onchange = () => { typing = false; sync(); box.scrollTop = box.scrollLeft = 0; };
  t.addEventListener('input', () => {
    paint(); typing = true; clearTimeout(timer); timer = setTimeout(() => {
      try { const c = MQ.parse(t.value); if (JSON.stringify(c) !== JSON.stringify(C)) { commit(() => { C = c; sel = null; upto = null; }); clearTimeout(timer); } say(tr`Circuit updated.`); } catch (er) { say(er.message, true); }
    }, 350);
  });
  t.addEventListener('blur', () => { if (typing && !$('knote').classList.contains('err')) { typing = false; sync(); } else typing = false; });
  $('kcopy').onclick = () => { const no = () => { t.select(); $('kcopy').textContent = tr`Use Ctrl+C`; }; try { navigator.clipboard.writeText(t.value).then(() => $('kcopy').textContent = tr`Copied`, no); } catch (er) { no(); } };
  for (const [b, p] of [['gtog', 'gpanel'], ['ktog', 'kpanel']]) { const set = m => { $(p).classList.toggle('min', m); $(b).setAttribute('aria-expanded', !m); }; try { set(localStorage.getItem('mq-' + p) === '1'); } catch (er) { /* sin almacenamiento */ } $(b).onclick = () => { const m = !$(p).classList.contains('min'); set(m); try { localStorage.setItem('mq-' + p, m ? '1' : '0'); } catch (er) { /* sin almacenamiento */ } }; }
  $('tt').addEventListener('change', codeSync); $('play').addEventListener('click', codeSync);
  sync();
})();
