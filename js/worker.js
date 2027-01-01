importScripts('i18n.js?v=a08ec91c', 'engine.js?v=a08ec91c', 'qec.js?v=a08ec91c', 'net.js?v=a08ec91c', 'jobs.js?v=a08ec91c');
onmessage = e => { const m = e.data; let out; tr.set(m.lang); try { out = JOBS[m.job](m); } catch (er) { out = { error: er.message }; } postMessage({ id: m.id, out }); };
