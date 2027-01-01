importScripts('i18n.js?v=f0a7b2b5', 'engine.js?v=f0a7b2b5', 'qec.js?v=f0a7b2b5', 'net.js?v=f0a7b2b5', 'jobs.js?v=f0a7b2b5');
onmessage = e => { const m = e.data; let out; tr.set(m.lang); try { out = JOBS[m.job](m); } catch (er) { out = { error: er.message }; } postMessage({ id: m.id, out }); };
