/* Unit tests for js/model.js. Run from the project folder: node --test test/ */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../js/model.js');

const today = new Date(2026, 11, 4); // 4 Dec 2026, local
const due = n => M.addDays(n, today);

test('due stages with default days', () => {
  const stage = n => M.dueInfo({due: due(n)}, {}, today).stage;
  assert.equal(stage(20), '');
  assert.equal(stage(8), '');
  assert.equal(stage(7), 'far');
  assert.equal(stage(4), 'far');
  assert.equal(stage(3), 'warn');
  assert.equal(stage(2), 'warn');
  assert.equal(stage(1), 'err');
  assert.equal(stage(0), 'err');
  assert.equal(stage(-1), 'over');
});

test('due stages follow custom days and ignore invalid ones', () => {
  const p = {dueFar: 14, dueWarn: 5, dueErr: 0};
  assert.equal(M.dueInfo({due: due(10)}, p, today).stage, 'far');
  assert.equal(M.dueInfo({due: due(5)}, p, today).stage, 'warn');
  assert.equal(M.dueInfo({due: due(1)}, p, today).stage, 'warn');
  assert.equal(M.dueInfo({due: due(0)}, p, today).stage, 'err');
  assert.deepEqual(M.dueDays({dueFar: 'x', dueWarn: -1, dueErr: 2.5}), M.DUE_DEF);
});

test('due text and done items', () => {
  assert.match(M.dueInfo({due: due(0)}, {}, today, 'en-GB').text, /^Today · /);
  assert.match(M.dueInfo({due: due(1)}, {}, today, 'en-GB').text, /^Tomorrow · /);
  assert.match(M.dueInfo({due: due(-3)}, {}, today, 'en-GB').text, /3 days late$/);
  assert.match(M.dueInfo({due: due(5)}, {}, today, 'en-GB').text, /in 5 days$/);
  assert.equal(M.dueInfo({due: due(-3), done: true}, {}, today).stage, '');
  assert.equal(M.dueInfo({due: null}, {}, today), null);
  assert.equal(M.dueInfo({due: 'nonsense'}, {}, today), null);
});

test('validDueDays needs far >= warn >= err', () => {
  assert.ok(M.validDueDays({dueFar: 7, dueWarn: 3, dueErr: 1}));
  assert.ok(M.validDueDays({dueFar: 3, dueWarn: 3, dueErr: 3}));
  assert.ok(!M.validDueDays({dueFar: 3, dueWarn: 7, dueErr: 1}));
  assert.ok(!M.validDueDays({dueFar: 7, dueWarn: 3, dueErr: -1}));
});

test('sections: ungrouped first, groups by order, done at the bottom newest first', () => {
  const folder = {id: 'f', sort: 'manual'};
  const groups = [{id: 'g2', folderId: 'f', order: 2}, {id: 'g1', folderId: 'f', order: 1}, {id: 'gx', folderId: 'other', order: 0}];
  const todos = [
    {id: 'a', folderId: 'f', groupId: null, order: 2},
    {id: 'b', folderId: 'f', groupId: null, order: 1},
    {id: 'c', folderId: 'f', groupId: 'g1', done: true, doneAt: '2026-12-01T10:00:00Z'},
    {id: 'd', folderId: 'f', groupId: 'g1', done: true, doneAt: '2026-12-03T10:00:00Z'},
    {id: 'e', folderId: 'f', groupId: 'missing', order: 3},
    {id: 'z', folderId: 'other', groupId: null}
  ];
  const {gs, secs} = M.sections(folder, groups, todos);
  assert.deepEqual(gs.map(g => g.id), ['g1', 'g2']);
  assert.deepEqual(secs.map(s => s.id), [null, 'g1', 'g2']);
  assert.deepEqual(secs[0].open.map(t => t.id), ['b', 'a', 'e']);
  assert.deepEqual(secs[1].done.map(t => t.id), ['d', 'c']);
});

test('sort by due date puts undated last', () => {
  const list = [{id: 'x', due: null, order: 1}, {id: 'y', due: '2026-12-10', order: 2}, {id: 'z', due: '2026-12-05', order: 3}];
  assert.deepEqual(M.sortOpen(list, 'due').map(t => t.id), ['z', 'y', 'x']);
});

test('ordering helpers', () => {
  assert.equal(M.nextOrder([]), 1);
  assert.equal(M.nextOrder([{order: 4}, {order: 2}]), 5);
  assert.deepEqual(M.azOrder([{id: 1, name: 'beta'}, {id: 2, name: 'Alpha'}, {id: 3, name: 'gamma'}]), [2, 1, 3]);
});

test('archive picks done items older than the setting', () => {
  const now = Date.parse('2026-12-04T12:00:00Z');
  const todos = [
    {id: 'old', done: true, doneAt: '2026-10-01T12:00:00Z'},
    {id: 'new', done: true, doneAt: '2026-12-01T12:00:00Z'},
    {id: 'open', done: false, doneAt: null},
    {id: 'nodate', done: true, doneAt: null}
  ];
  assert.deepEqual(M.archiveDue(todos, 30, now).map(t => t.id), ['old']);
  assert.deepEqual(M.archiveDue(todos, 0, now), []);
  assert.equal(M.archiveDays({}), 30);
  assert.equal(M.archiveDays({archiveDays: 0}), 0);
  assert.equal(M.archiveDays({archiveDays: -5}), 30);
  assert.match(M.monthKey('2026-10-01T12:00:00Z'), /^2026-10$/);
});

test('contract file matches the schema version in the code', () => {
  const c = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'contract', 'readme.json'), 'utf8'));
  assert.equal(c.schemaVersion, M.SCHEMA);
  for (const k of ['folders/{id}', 'groups/{id}', 'todos/{id}', 'settings/prefs', 'archive/{YYYY-MM}']) assert.ok(c.collections[k], k);
});
