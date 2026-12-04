/* Backup and restore. A backup is one JSON file with folders, groups, to-dos, settings and the archive.
   Restoring goes through the normal write queue, so it also works if the connection drops halfway. */
(function () {
  const ML = window.ML, M = ML.model, S = ML.store;
  const B = ML.backup = {};

  B.downloads = async () => (window.claude && window.claude.use ? window.claude.use('downloads') : null);

  /* Everything as it stands now, queued changes included. The archive is read fresh, so this needs a connection. */
  B.current = async () => {
    if (!S.db) throw new Error('offline');
    const arch = await S.db.collection('archive').get();
    return {
      folders: S.view('folders'), groups: S.view('groups'), todos: S.view('todos'), settings: S.view('settings'),
      archive: Object.fromEntries(arch.docs.map(d => [d.id, d.data()]))
    };
  };

  B.filename = () => `missionlog-backup-${M.ymd(new Date())}.json`;

  /* Resolves 'saved'; rejects with {code} ('declined', 'unavailable', 'offline', ...). */
  B.download = async () => {
    const dl = await B.downloads();
    if (!dl) throw {code: 'unavailable'};
    let data;
    try { data = await B.current(); } catch { throw {code: 'offline'}; }
    const file = JSON.stringify(M.makeBackup(data, M.nowIso()), null, 2);
    await dl.save({filename: B.filename(), data: file});
    return 'saved';
  };

  B.parse = text => {
    let obj;
    try { obj = JSON.parse(text); } catch { return {ok: false, error: 'This file isn’t valid JSON.'}; }
    const v = M.validateBackup(obj);
    return v.ok ? {...v, backup: obj} : v;
  };

  B.plan = async (backup, mode) => M.planRestore(await B.current(), backup.data, mode);

  B.apply = plan => { for (const op of plan.ops) S.put(op.path, op.data); return plan.ops.length; };
})();
