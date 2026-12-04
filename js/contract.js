/* Keeps meta/readme in the database in step with contract/readme.json, the data contract that any Claude chat reads
   before changing MissionLog. If the database holds a newer schema than this page knows, the page says so. */
(function () {
  const ML = window.ML, M = ML.model, S = ML.store;
  ML.contract = {
    async sync() {
      if (!S.db) return;
      try {
        const res = await fetch('contract/readme.json', {cache: 'no-cache'});
        if (!res.ok) return;
        const file = await res.json();
        const snap = await S.db.doc('meta/readme').get();
        const cur = snap.exists ? Number((snap.data() || {}).schemaVersion || 1) : 0;
        if (cur > M.SCHEMA) { ML.state.newerContract = true; S.onChange(); return; }
        if (cur < file.schemaVersion && file.schemaVersion === M.SCHEMA) await S.db.doc('meta/readme').set(file);
      } catch {}
    }
  };
})();
