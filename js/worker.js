importScripts('i18n.js?v=f1d03220', 'engine.js?v=f1d03220', 'qec.js?v=f1d03220', 'net.js?v=f1d03220', 'jobs.js?v=f1d03220');
onmessage = e => { const m = e.data; let out; tr.set(m.lang); try { out = JOBS[m.job](m); } catch (er) { out = { error: er.message }; } postMessage({ id: m.id, out }); };
