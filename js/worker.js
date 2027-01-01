importScripts('i18n.js?v=1866fb01', 'engine.js?v=1866fb01', 'qec.js?v=1866fb01', 'net.js?v=1866fb01', 'jobs.js?v=1866fb01');
onmessage = e => { const m = e.data; let out; tr.set(m.lang); try { out = JOBS[m.job](m); } catch (er) { out = { error: er.message }; } postMessage({ id: m.id, out }); };
