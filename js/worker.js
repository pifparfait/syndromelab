importScripts('i18n.js?v=b7c3e6e8', 'engine.js?v=b7c3e6e8', 'qec.js?v=b7c3e6e8', 'jobs.js?v=b7c3e6e8');
onmessage = e => { const m = e.data; let out; tr.set(m.lang); try { out = JOBS[m.job](m); } catch (er) { out = { error: er.message }; } postMessage({ id: m.id, out }); };
