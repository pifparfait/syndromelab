// Footer: citation of the simulator and of the optimal codes, ready to copy.
(() => {
  const url = 'https://pifparfait.github.io/syndromelab/', C = {
    app: { t: `P. Atchade-Adelomou, SyndromeLab: quantum circuits and error correction in the browser (2026). ${url}`,
      b: `@software{atchadeadelomou2026syndromelab,\n  author = {Atchade-Adelomou, Parfait},\n  title  = {{SyndromeLab}: quantum circuits and error correction in the browser},\n  year   = {2026},\n  url    = {${url}}\n}` },
    map: { t: 'P. Atchade-Adelomou, Certified optimal small quantum codes for biased noise, manuscript (2026).',
      b: `@unpublished{atchadeadelomou2026certified,\n  author = {Atchade-Adelomou, Parfait},\n  title  = {Certified optimal small quantum codes for biased noise},\n  year   = {2026},\n  note   = {Manuscript. Interactive map: ${url}#codes}\n}` } };
  let k = 'app';
  const show = () => { $('ctext').textContent = C[k].t; $('cbox').hidden = true; for (const b of document.querySelectorAll('[data-cite]')) b.setAttribute('aria-pressed', b.dataset.cite === k); };
  const copy = (id, x, label) => { const b = $(id), say = s => { b.textContent = s; setTimeout(() => b.textContent = tr(label), 2000); }, no = () => { const t = $('cbox'); t.value = x; t.hidden = false; t.select(); say(tr`Use Ctrl+C`); }; try { navigator.clipboard.writeText(x).then(() => say(tr`Copied`), no); } catch (er) { no(); } };
  document.querySelectorAll('[data-cite]').forEach(b => b.onclick = () => { k = b.dataset.cite; show(); });
  $('cbib').onclick = () => copy('cbib', C[k].b, 'Copy BibTeX'); $('ctxt').onclick = () => copy('ctxt', C[k].t, 'Copy citation');
  document.querySelector('footer.site').addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) scrollTo(0, 0); });
  show();
})();
