importScripts('i18n.js?v=0ff44841', 'engine.js?v=0ff44841', 'qec.js?v=0ff44841', 'net.js?v=0ff44841', 'jobs.js?v=0ff44841');
onmessage = e => { const m = e.data; let out; tr.set(m.lang); try { out = JOBS[m.job](m); } catch (er) { out = { error: er.message }; } postMessage({ id: m.id, out }); };
