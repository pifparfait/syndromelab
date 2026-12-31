importScripts('i18n.js?v=7aadc4a0', 'engine.js?v=7aadc4a0', 'qec.js?v=7aadc4a0', 'jobs.js?v=7aadc4a0');
onmessage = e => { const m = e.data; let out; tr.set(m.lang); try { out = JOBS[m.job](m); } catch (er) { out = { error: er.message }; } postMessage({ id: m.id, out }); };
