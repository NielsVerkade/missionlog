/* Archive: done to-dos older than the archive setting (default 30 days) move into one document per month,
   archive/YYYY-MM (archive/YYYY-MM-2 and so on when a month gets large). This keeps the database far below its
   25,000-document limit while keeping history. A short lease on meta/archiver stops two devices archiving at once. */
(function () {
  const ML = window.ML, M = ML.model, S = ML.store, LS = ML.LS;
  const device = LS.get('device', null) || (() => { const id = M.uid('d'); LS.set('device', id); return id; })();
  const MAX_CHARS = 180000;
  const A = ML.archive = {running: false};

  const lease = async () => (await S.db.doc('meta/archiver').acquire({holder: device, ttlMs: 60000})).acquired;

  A.run = async () => {
    if (A.running || !S.db || !S.online || !ML.state.loaded) return 0;
    const due = M.archiveDue(S.todos().filter(t => !S.queue.has('todos/' + t.id)), M.archiveDays(S.prefs()));
    if (!due.length) return 0;
    A.running = true;
    try {
      if (!(await lease())) return 0;
      const byMonth = {};
      for (const t of due) (byMonth[M.monthKey(t.doneAt)] = byMonth[M.monthKey(t.doneAt)] || []).push(t);
      let n = 0;
      for (const [month, list] of Object.entries(byMonth)) {
        let part = 1, path, items;
        for (;;) {
          path = 'archive/' + month + (part > 1 ? '-' + part : '');
          const snap = await S.db.doc(path).get();
          items = snap.exists ? {...(snap.data().items || {})} : {};
          if (JSON.stringify(items).length < MAX_CHARS) break;
          part++;
        }
        const stamp = M.nowIso();
        for (const t of list) { const {id, ...d} = t; items[id] = {...d, archivedAt: stamp}; }
        await S.db.doc(path).set({month, items, updatedAt: stamp});
        for (const t of list) S.put('todos/' + t.id, null);
        n += list.length;
      }
      return n;
    } catch { return 0; } finally { A.running = false; }
  };

  A.list = async () => {
    const snap = await S.db.collection('archive').get();
    return snap.docs.map(d => ({path: 'archive/' + d.id, month: (d.data() || {}).month || d.id, items: M.asList((d.data() || {}).items)}))
      .sort((a, b) => b.path.localeCompare(a.path, undefined, {numeric: true}));
  };

  /* Puts an archived to-do back on the list as not done, then removes it from the archive. */
  A.restore = async (path, id) => {
    if (!(await lease())) throw new Error('busy');
    const snap = await S.db.doc(path).get();
    if (!snap.exists) return false;
    const doc = snap.data(), items = {...(doc.items || {})}, it = items[id];
    if (!it) return false;
    const {archivedAt, ...t} = it;
    const folderOk = !!S.getDoc('folders', t.folderId);
    S.put('todos/' + id, {...t, folderId: folderOk ? t.folderId : ML.state.current, groupId: folderOk ? t.groupId ?? null : null, done: false, doneAt: null, updatedAt: M.nowIso()});
    delete items[id];
    if (Object.keys(items).length) await S.db.doc(path).set({...doc, items, updatedAt: M.nowIso()});
    else await S.db.doc(path).delete();
    return true;
  };
})();
