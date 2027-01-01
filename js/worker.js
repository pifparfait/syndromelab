importScripts('i18n.js?v=4a217f7d', 'engine.js?v=4a217f7d', 'qec.js?v=4a217f7d', 'net.js?v=4a217f7d', 'jobs.js?v=4a217f7d');
onmessage = e => { const m = e.data; let out; tr.set(m.lang); try { out = JOBS[m.job](m); } catch (er) { out = { error: er.message }; } postMessage({ id: m.id, out }); };
