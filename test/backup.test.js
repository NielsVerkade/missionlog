/* Unit tests for the backup format and restore planning in js/model.js. Run: node --test "test/*.test.js" */
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../js/model.js');

const cur = {
  folders: {f1: {name: 'Inbox', order: 1, updatedAt: '2026-12-01T00:00:00Z'}},
  groups: {g1: {folderId: 'f1', name: 'Week', order: 1, createdAt: '2026-12-01T00:00:00Z'}},
  todos: {
    t1: {title: 'Same', folderId: 'f1', updatedAt: '2026-12-02T00:00:00Z'},
    t2: {title: 'Newer here', folderId: 'f1', updatedAt: '2026-12-05T00:00:00Z'},
    t3: {title: 'Older here', folderId: 'f1', updatedAt: '2026-12-01T00:00:00Z'},
    t9: {title: 'Only here', folderId: 'f1', updatedAt: '2026-12-06T00:00:00Z'}
  },
  settings: {prefs: {dueFar: 7, updatedAt: '2026-12-01T00:00:00Z'}},
  archive: {'2026-10': {month: '2026-10', items: {a1: {title: 'Archived here', folderId: 'f1'}}}}
};
const bk = {
  folders: {f1: {name: 'Inbox', order: 1, updatedAt: '2026-12-01T00:00:00Z'}},
  groups: {g1: {folderId: 'f1', name: 'Week', order: 1, createdAt: '2026-12-01T00:00:00Z'}},
  todos: {
    t1: {title: 'Same', folderId: 'f1', updatedAt: '2026-12-02T00:00:00Z'},
    t2: {title: 'Older in backup', folderId: 'f1', updatedAt: '2026-12-03T00:00:00Z'},
    t3: {title: 'Newer in backup', folderId: 'f1', updatedAt: '2026-12-04T00:00:00Z'},
    t4: {title: 'Only in backup', folderId: 'f1', updatedAt: '2026-12-04T00:00:00Z'},
    a1: {title: 'Archived here', folderId: 'f1', done: true}
  },
  settings: {prefs: {dueFar: 10, updatedAt: '2026-12-03T00:00:00Z'}},
  archive: {'2026-10': {month: '2026-10', items: {a0: {title: 'Older archive item', folderId: 'f1'}}}}
};
const paths = plan => plan.ops.map(o => o.path + (o.data === null ? ' (delete)' : '')).sort();

test('makeBackup wraps all collections with counts', () => {
  const b = M.makeBackup(cur, '2026-12-04T12:00:00Z');
  assert.equal(b.app, 'MissionLog');
  assert.equal(b.format, M.BACKUP_FORMAT);
  assert.equal(b.schemaVersion, M.SCHEMA);
  assert.deepEqual(b.counts, {folders: 1, groups: 1, todos: 4, archived: 1});
  assert.ok(M.validateBackup(JSON.parse(JSON.stringify(b))).ok);
});

test('validateBackup refuses wrong or damaged files', () => {
  const good = M.makeBackup(cur, 'x');
  assert.ok(!M.validateBackup(null).ok);
  assert.ok(!M.validateBackup({app: 'Other'}).ok);
  assert.ok(!M.validateBackup({...good, format: 99}).ok);
  assert.match(M.validateBackup({...good, schemaVersion: M.SCHEMA + 1}).error, /newer version/);
  assert.ok(!M.validateBackup({...good, data: {...good.data, todos: [1, 2]}}).ok);
  assert.ok(!M.validateBackup({...good, data: {...good.data, todos: {x: {title: 5, folderId: 'f1'}}}}).ok);
});

test('merge adds missing, takes newer, deletes nothing, skips archived ids', () => {
  const plan = M.planRestore(cur, bk, 'merge');
  assert.deepEqual(paths(plan), ['archive/2026-10', 'settings/prefs', 'todos/t3', 'todos/t4']);
  assert.equal(plan.stats.remove, 0);
  const arch = plan.ops.find(o => o.path === 'archive/2026-10').data.items;
  assert.deepEqual(Object.keys(arch).sort(), ['a0', 'a1']);
});

test('replace makes the data equal to the backup', () => {
  const plan = M.planRestore(cur, bk, 'replace');
  assert.deepEqual(paths(plan), ['archive/2026-10', 'settings/prefs', 'todos/a1', 'todos/t2', 'todos/t3', 'todos/t4', 'todos/t9 (delete)']);
  assert.equal(plan.stats.keep, 3);
  const after = JSON.parse(JSON.stringify(cur));
  for (const o of plan.ops) { const [c, id] = o.path.split('/'); if (o.data === null) delete after[c][id]; else (after[c] = after[c] || {})[id] = o.data; }
  assert.deepEqual(after, bk);
});

test('restoring a backup onto itself changes nothing', () => {
  assert.equal(M.planRestore(cur, cur, 'merge').ops.length, 0);
  assert.equal(M.planRestore(cur, cur, 'replace').ops.length, 0);
});
