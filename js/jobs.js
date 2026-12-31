// Trabajos que se ejecutan en segundo plano (o en la página si el navegador no permite workers).
(function (root) {
  'use strict';
  const cache = new Map();
  const get = m => {
    const key = [m.kind, m.d, m.noise, m.dec].join();
    if (!cache.has(key)) cache.set(key, m.kind === 'small' ? QEC.smallSampler(QEC.buildCode('', m.strs)) : QEC.sampler(m.kind, m.d, m.noise, m.dec));
    return cache.get(key);
  };
  root.JOBS = {
    run: m => { const t0 = performance.now(), r = MQ.run(m.circ, m.opt); r.ms = performance.now() - t0; return r; },
    mc: m => ({ fails: (m.kind === 'small' ? QEC.smallSampler(m.code || (cache.get(m.strs.join()) || cache.set(m.strs.join(), QEC.buildCode('', m.strs)).get(m.strs.join()))) : get(m))(m.p, m.shots, Math.random), shots: m.shots }),
  };
  // grupo de workers con cola
  root.makePool = size => {
    const ws = [], queue = []; let seq = 0, local = false;
    const pump = () => {
      if (local) { if (queue.length && !pump.on) { pump.on = true; setTimeout(() => { pump.on = false; const j = queue.shift(); if (j) { let o; try { o = JOBS[j.m.job](j.m); } catch (er) { o = { error: er.message }; } j.done(o); } pump(); }, 0); } return; }
      for (const w of ws) if (!w.cur && queue.length) { w.cur = queue.shift(); w.w.postMessage(Object.assign({ id: ++seq }, w.cur.m)); }
    };
    const goLocal = () => { if (local) return; local = true; ws.forEach(w => { if (w.cur) queue.unshift(w.cur); w.cur = null; w.w.terminate(); }); pump(); };
    try {
      for (let i = 0; i < size; i++) { const w = { w: new Worker('js/worker.js?v=51c84f28'), cur: null }; w.w.onmessage = e => { const j = w.cur; w.cur = null; if (j) j.done(e.data.out); pump(); }; w.w.onerror = e => { e.preventDefault && e.preventDefault(); goLocal(); }; ws.push(w); }
    } catch (er) { local = true; }
    return { add: m => new Promise(done => { m.lang = tr.lang(); queue.push({ m, done }); pump(); }), clear: () => { queue.length = 0; } };
  };
})(self);
