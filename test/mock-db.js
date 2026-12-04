/* Stand-in for the artifact database, for local testing only (never published).
   Same calls the page uses: collection().get/onSnapshot, doc().get/set/delete/acquire.
   window.__mock.fail = true makes every call fail as if offline; __mock.writes logs every write;
   __mock.downloads collects saved files, __mock.declineDownload = true answers no. */
(function () {
  const pad = n => String(n).padStart(2, '0');
  const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); };
  const ago = days => new Date(Date.now() - days * 864e5).toISOString();
  const T = (title, folderId, groupId, due, order, extra) => ({title, notes: '', folderId, groupId, due, done: false, doneAt: null, order, createdAt: ago(60), updatedAt: ago(60), ...extra});

  const data = {
    folders: {finbox: {name: 'Inbox', order: 1, sort: 'manual'}, fwork: {name: 'Work', order: 2, sort: 'due'}, fhome: {name: 'Home', order: 3, sort: 'manual'}},
    groups: {g1: {folderId: 'finbox', name: 'This week', order: 1, collapsed: false}, g2: {folderId: 'finbox', name: 'Later', order: 2, collapsed: false}},
    todos: {
      a: T('Due in 20 days', 'finbox', null, d(20), 1),
      b: T('Due in 6 days', 'finbox', null, d(6), 2, {notes: 'Some notes'}),
      c: T('Due in 3 days', 'finbox', 'g1', d(3), 3),
      e: T('Due tomorrow', 'finbox', 'g1', d(1), 4),
      f: T('Due today', 'finbox', 'g1', d(0), 5),
      g: T('Two days late', 'finbox', 'g2', d(-2), 6),
      h: T('Done yesterday', 'finbox', 'g1', null, 7, {done: true, doneAt: ago(1)}),
      old: T('Done 40 days ago', 'finbox', 'g2', null, 8, {done: true, doneAt: ago(40)}),
      w1: T('Quarterly report', 'fwork', null, d(9), 1)
    },
    settings: {prefs: {theme: 'lagoon'}},
    meta: {readme: {schemaVersion: 1, about: 'old readme'}},
    archive: {}
  };

  const mock = window.__mock = {data, fail: false, latency: 20, writes: []};
  const subs = {};
  const clone = v => JSON.parse(JSON.stringify(v));
  const docSnap = (id, v) => ({id, exists: !!v, data: () => v, metadata: {fromCache: false, hasPendingWrites: false}});
  const query = c => ({docs: Object.entries(data[c] || {}).map(([id, v]) => docSnap(id, v)), metadata: {fromCache: false, hasPendingWrites: false}});
  const emit = c => (subs[c] || []).forEach(f => f(query(c)));
  const gate = async () => { await new Promise(r => setTimeout(r, mock.latency)); if (mock.fail) throw {code: 'unavailable', message: 'offline (mock)'}; };

  const db = {
    collection: c => ({
      async get() { await gate(); return query(c); },
      onSnapshot(next) { (subs[c] = subs[c] || []).push(next); setTimeout(() => next(query(c)), 150); return () => {}; }
    }),
    doc: p => {
      const [c, id] = p.split('/');
      return {
        async get() { await gate(); return docSnap(id, (data[c] || {})[id]); },
        async set(v) { await gate(); (data[c] = data[c] || {})[id] = clone(v); mock.writes.push(['set', p]); emit(c); },
        async delete() { await gate(); if (data[c]) delete data[c][id]; mock.writes.push(['delete', p]); emit(c); },
        async acquire() { await gate(); return {acquired: true}; }
      };
    }
  };
  mock.downloads = [];
  mock.declineDownload = false;
  const downloads = {async save(r) { await gate(); if (mock.declineDownload) throw {code: 'declined'}; mock.downloads.push(r); return {status: 'saved'}; }};
  window.claude = {use: async name => (name === 'db' ? db : name === 'downloads' ? downloads : null)};
})();
