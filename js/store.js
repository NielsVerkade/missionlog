/* Data layer: the only code that talks to the database.
   Every change goes through one queue: kept in localStorage first, sent in order, retried while offline.
   The page shows the saved data with queued changes laid over it. */
(function () {
  const ML = window.ML, M = ML.model, LS = ML.LS;
  const COLLS = ['folders', 'groups', 'todos', 'settings'];
  const FATAL = ['invalid_argument', 'quota_exceeded', 'revoked', 'not_granted', 'capability_disabled', 'transform_error'];

  const S = ML.store = {
    db: null, online: true,
    data: {folders: {}, groups: {}, todos: {}, settings: {}},
    queue: new Map(LS.get('queue', [])),
    onChange() {}, onLoaded() {}, onError() {}
  };

  S.view = coll => {
    const out = {...S.data[coll]};
    for (const [path, data] of S.queue) {
      const [c, id] = path.split('/');
      if (c !== coll) continue;
      if (data === null) delete out[id]; else out[id] = data;
    }
    return out;
  };
  S.folders = () => M.asList(S.view('folders')).sort(M.byOrder);
  S.groups = () => M.asList(S.view('groups'));
  S.groupsOf = f => S.groups().filter(g => g.folderId === f).sort(M.byOrder);
  S.todos = () => M.asList(S.view('todos'));
  S.todosOf = f => S.todos().filter(t => t.folderId === f);
  S.getDoc = (coll, id) => { const d = S.view(coll)[id]; return d ? {...d} : null; };
  S.prefs = () => S.view('settings').prefs || {};

  const saveQueue = () => LS.set('queue', [...S.queue]);
  S.put = (path, data) => {
    S.queue.delete(path); S.queue.set(path, data);
    saveQueue(); S.onChange(); S.pump();
  };
  S.saveTodo = (id, patch) => { const t = S.getDoc('todos', id); if (t) S.put('todos/' + id, {...t, ...patch, updatedAt: M.nowIso()}); };
  S.savePrefs = patch => S.put('settings/prefs', {...S.prefs(), ...patch, updatedAt: M.nowIso()});

  let pumping = false, retryT = 0;
  S.pump = async () => {
    if (pumping || !S.db) return;
    pumping = true;
    while (S.queue.size) {
      const [path, data] = S.queue.entries().next().value;
      try {
        const ref = S.db.doc(path);
        await Promise.race([data === null ? ref.delete() : ref.set(data), new Promise((_, r) => setTimeout(() => r({code: 'timeout'}), 12000))]);
        if (S.queue.get(path) === data) { S.queue.delete(path); saveQueue(); }
        S.online = true;
      } catch (e) {
        const code = e && e.code;
        if (FATAL.includes(code)) {
          S.queue.delete(path); saveQueue();
          S.onError(code === 'quota_exceeded' ? 'Storage is full. Clear or archive some done to-dos.' : 'A change could not be saved.');
          continue;
        }
        S.online = false; pumping = false; S.onChange();
        clearTimeout(retryT); retryT = setTimeout(S.pump, 8000);
        return;
      }
    }
    pumping = false; S.onChange();
  };
  addEventListener('online', () => { S.online = true; S.pump(); });
  addEventListener('offline', () => { S.online = false; S.onChange(); });

  /* Connect and subscribe once per collection. Resolves with the db namespace or null (signed out). */
  S.connect = async () => {
    S.db = window.claude && window.claude.use ? await window.claude.use('db') : null;
    if (!S.db) return null;
    const got = new Set();
    const ready = () => { if (got.size === COLLS.length && !ML.state.loaded) { ML.state.loaded = true; S.onLoaded(); } };
    for (const c of COLLS) {
      S.db.collection(c).onSnapshot(snap => {
        S.data[c] = Object.fromEntries(snap.docs.map(d => [d.id, d.data()]));
        if (!snap.metadata.fromCache) { got.add(c); S.online = true; }
        ready(); S.onChange();
      }, () => { got.add(c); ready(); S.onChange(); });
    }
    S.pump();
    return S.db;
  };
})();
