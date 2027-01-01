importScripts('i18n.js?v=362aa11c', 'engine.js?v=362aa11c', 'qec.js?v=362aa11c', 'net.js?v=362aa11c', 'jobs.js?v=362aa11c');
onmessage = e => { const m = e.data; let out; tr.set(m.lang); try { out = JOBS[m.job](m); } catch (er) { out = { error: er.message }; } postMessage({ id: m.id, out }); };
