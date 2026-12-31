importScripts('i18n.js', 'engine.js', 'qec.js', 'jobs.js');
onmessage = e => { const m = e.data; let out; tr.set(m.lang); try { out = JOBS[m.job](m); } catch (er) { out = { error: er.message }; } postMessage({ id: m.id, out }); };
