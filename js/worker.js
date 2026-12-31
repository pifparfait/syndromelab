importScripts('i18n.js?v=51c84f28', 'engine.js?v=51c84f28', 'qec.js?v=51c84f28', 'jobs.js?v=51c84f28');
onmessage = e => { const m = e.data; let out; tr.set(m.lang); try { out = JOBS[m.job](m); } catch (er) { out = { error: er.message }; } postMessage({ id: m.id, out }); };
