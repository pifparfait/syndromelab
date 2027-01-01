importScripts('i18n.js?v=fb57eba6', 'engine.js?v=fb57eba6', 'qec.js?v=fb57eba6', 'net.js?v=fb57eba6', 'jobs.js?v=fb57eba6');
onmessage = e => { const m = e.data; let out; tr.set(m.lang); try { out = JOBS[m.job](m); } catch (er) { out = { error: er.message }; } postMessage({ id: m.id, out }); };
