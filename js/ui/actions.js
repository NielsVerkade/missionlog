/* What the buttons do: add, tick, edit, folders and groups, ordering. */
(function () {
  const ML = window.ML, esc = ML.esc, M = ML.model, S = ML.store, st = ML.state, LS = ML.LS;
  const UI = ML.ui;

  /* Folder routing: the open folder is #f-<id> in the address, so a folder can be bookmarked. */
  UI.selectFolder = (id, quiet) => {
    st.current = id; LS.set('folder', id);
    const h = '#f-' + id;
    if (location.hash !== h) { try { history.replaceState(null, '', location.href.split('#')[0] + h); } catch { location.hash = h; } }
    if (!quiet) UI.render();
  };

  UI.addTodo = (title, groupId) => {
    title = title.trim(); if (!title || !st.current) return;
    const id = M.uid('t'), t = M.nowIso();
    S.put('todos/' + id, {title, notes: '', folderId: st.current, groupId: groupId || null, due: null, done: false, doneAt: null, order: Date.now(), createdAt: t, updatedAt: t});
  };
  UI.toggle = (id, row) => {
    const t = S.getDoc('todos', id); if (!t) return;
    const done = !t.done;
    const apply = () => { S.saveTodo(id, {done, doneAt: done ? M.nowIso() : null}); UI.toast(done ? 'Marked done' : 'Back on the list', () => S.saveTodo(id, {done: !done, doneAt: t.doneAt || null})); };
    if (done && row && !matchMedia('(prefers-reduced-motion: reduce)').matches) { row.classList.add('ticking'); setTimeout(apply, 380); } else apply();
  };

  UI.commitOrder = (coll, ids) => ids.forEach((id, i) => { const d = S.getDoc(coll, id); if (d && d.order !== i + 1) S.put(coll + '/' + id, {...d, order: i + 1}); });
  const swap = (coll, list, id, dir) => {
    const ids = list.map(x => x.id), i = ids.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    UI.commitOrder(coll, ids);
  };

  UI.newFolder = () => UI.ask('New folder', '', 'Create', name => {
    const id = M.uid('f'), t = M.nowIso();
    S.put('folders/' + id, {name, order: M.nextOrder(S.folders()), sort: 'manual', createdAt: t, updatedAt: t});
    UI.selectFolder(id); UI.closeSide();
  });
  UI.newGroup = () => UI.ask('New group', '', 'Create', name => {
    const id = M.uid('g');
    S.put('groups/' + id, {folderId: st.current, name, order: M.nextOrder(S.groupsOf(st.current)), collapsed: false, createdAt: M.nowIso()});
  });
  UI.toggleGroup = gid => { const g = S.getDoc('groups', gid); if (g) S.put('groups/' + gid, {...g, collapsed: !g.collapsed}); };

  UI.folderMenu = () => {
    const f = S.folders().find(x => x.id === st.current); if (!f) return;
    const {id, ...d} = f;
    UI.menu(f.name || 'Folder', [
      {label: 'Rename folder', run: () => UI.ask('Rename folder', f.name, 'Save', name => S.put('folders/' + id, {...d, name, updatedAt: M.nowIso()}))},
      {label: 'Sort: my order', cls: f.sort !== 'due' ? 'chkd' : '', run: () => S.put('folders/' + id, {...d, sort: 'manual'})},
      {label: 'Sort: due date', cls: f.sort === 'due' ? 'chkd' : '', run: () => S.put('folders/' + id, {...d, sort: 'due'})},
      {label: 'New group', run: UI.newGroup},
      {label: 'Sort groups A–Z', run: () => UI.commitOrder('groups', M.azOrder(S.groupsOf(id)))},
      {label: 'Move folder up', run: () => swap('folders', S.folders(), id, -1)},
      {label: 'Move folder down', run: () => swap('folders', S.folders(), id, 1)},
      {label: 'Sort all folders A–Z', run: () => UI.commitOrder('folders', M.azOrder(S.folders()))},
      {label: 'Clear done to-dos', run: () => { const dn = S.todosOf(id).filter(t => t.done); if (dn.length) UI.confirmBox('Clear done to-dos?', `This deletes ${dn.length} done to-do${dn.length > 1 ? 's' : ''} in ${f.name}. They won’t go to the archive.`, 'Delete', () => dn.forEach(t => S.put('todos/' + t.id, null))); }},
      {label: 'Delete folder', cls: 'dng', run: () => UI.confirmBox('Delete folder?', `“${f.name}” and all ${S.todosOf(id).length} to-dos in it will be deleted. This can’t be undone.`, 'Delete folder', () => {
        S.todosOf(id).forEach(t => S.put('todos/' + t.id, null)); S.groupsOf(id).forEach(g => S.put('groups/' + g.id, null)); S.put('folders/' + id, null);
      })}]);
  };
  UI.groupMenu = gid => {
    const gs = S.groupsOf(st.current), g = gs.find(x => x.id === gid); if (!g) return;
    const {id, ...d} = g;
    UI.menu(g.name || 'Group', [
      {label: 'Rename group', run: () => UI.ask('Rename group', g.name, 'Save', name => S.put('groups/' + id, {...d, name}))},
      {label: 'Move group up', run: () => swap('groups', gs, id, -1)},
      {label: 'Move group down', run: () => swap('groups', gs, id, 1)},
      {label: 'Delete group', cls: 'dng', run: () => UI.confirmBox('Delete group?', `The to-dos in “${g.name}” stay in this folder without a group.`, 'Delete group', () => {
        S.todosOf(st.current).filter(t => t.groupId === id).forEach(t => S.saveTodo(t.id, {groupId: null})); S.put('groups/' + id, null);
      })}]);
  };

  UI.editTodo = id => {
    const t = S.getDoc('todos', id); if (!t) return;
    const fs = S.folders(), f = fs.find(x => x.id === t.folderId);
    const groupOpts = fid => '<option value="">No group</option>' + S.groupsOf(fid).map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('');
    UI.sheet(`<h2>Edit to-do</h2>
      <label for="eT">To-do</label><input class="f ttl" id="eT" value="${esc(t.title)}" enterkeyhint="done">
      <label for="eD">Due date</label><input class="f" type="date" id="eD" value="${esc(t.due || '')}">
      <div class="dueNote" id="eS"></div>
      <div class="chips"><button data-d="0">Today</button><button data-d="1">Tomorrow</button><button data-d="7">Next week</button><button data-d="">No date</button></div>
      <label for="eN">Notes</label><textarea class="f" id="eN">${esc(t.notes || '')}</textarea>
      <label for="eF">Folder</label><select class="f" id="eF">${fs.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select>
      <label for="eG">Group</label><select class="f" id="eG">${groupOpts(t.folderId)}</select>
      <div class="acts">${f && f.sort !== 'due' && !t.done ? '<button class="btn sec" data-mv="-1" aria-label="Move up">Up</button><button class="btn sec" data-mv="1" aria-label="Move down">Down</button>' : ''}<button class="btn dng" data-del>Delete</button><span class="sp"></span><button class="btn" data-x>Done</button></div>`, s => {
      const q = x => s.querySelector(x);
      q('#eF').value = t.folderId; q('#eG').value = t.groupId || '';
      const title = q('#eT');
      title.onchange = () => { const v = title.value.trim(); if (v) S.saveTodo(id, {title: v}); };
      title.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); title.blur(); } };
      const note = () => { q('#eS').innerHTML = UI.dueChip(S.getDoc('todos', id) || {}); };
      note();
      q('#eD').onchange = e => { S.saveTodo(id, {due: e.target.value || null}); note(); };
      s.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const v = b.dataset.d === '' ? '' : M.addDays(+b.dataset.d); q('#eD').value = v; S.saveTodo(id, {due: v || null}); note(); });
      q('#eN').onchange = e => S.saveTodo(id, {notes: e.target.value});
      q('#eF').onchange = e => { S.saveTodo(id, {folderId: e.target.value, groupId: null}); q('#eG').innerHTML = groupOpts(e.target.value); };
      q('#eG').onchange = e => S.saveTodo(id, {groupId: e.target.value || null});
      s.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => {
        const cur = S.getDoc('todos', id); if (!cur) return;
        const sec = M.sections(S.folders().find(x => x.id === cur.folderId), S.groups(), S.todos()).secs.find(x => x.open.some(o => o.id === id));
        if (sec) swap('todos', sec.open, id, +b.dataset.mv);
      });
      q('[data-del]').onclick = () => { const old = S.getDoc('todos', id); UI.close(); S.put('todos/' + id, null); UI.toast('To-do deleted', () => S.put('todos/' + id, old)); };
      q('[data-x]').onclick = () => { const v = title.value.trim(); if (v && v !== (S.getDoc('todos', id) || {}).title) S.saveTodo(id, {title: v}); UI.close(); };
    });
  };
})();
