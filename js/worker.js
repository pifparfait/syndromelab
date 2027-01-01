importScripts('i18n.js?v=db0b7c13', 'engine.js?v=db0b7c13', 'qec.js?v=db0b7c13', 'net.js?v=db0b7c13', 'jobs.js?v=db0b7c13');
onmessage = e => { const m = e.data; let out; tr.set(m.lang); try { out = JOBS[m.job](m); } catch (er) { out = { error: er.message }; } postMessage({ id: m.id, out }); };
