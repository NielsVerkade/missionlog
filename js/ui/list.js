/* Renders the folder sidebar, the status pill and the current folder's list. */
(function () {
  const ML = window.ML, $ = ML.$, esc = ML.esc, M = ML.model, S = ML.store, st = ML.state;
  const UI = ML.ui;

  UI.icons = {
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    chev: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
    grip: '<svg viewBox="0 0 16 16"><circle cx="5" cy="3" r="1.5"/><circle cx="11" cy="3" r="1.5"/><circle cx="5" cy="8" r="1.5"/><circle cx="11" cy="8" r="1.5"/><circle cx="5" cy="13" r="1.5"/><circle cx="11" cy="13" r="1.5"/></svg>',
    dots: '<svg viewBox="0 0 24 24"><path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="3.4"/></svg>'
  };
  const I = UI.icons;

  UI.dueChip = t => { const i = M.dueInfo(t, S.prefs()); return i ? `<span class="chip ${i.stage}">${esc(i.text)}</span>` : ''; };
  const rowHtml = t => {
    const notes = t.notes ? '<span>Notes</span>' : '';
    const meta = (t.due || notes) ? `<span class="meta">${UI.dueChip(t)}${notes}</span>` : '';
    return `<div class="row ${t.done ? 'done' : ''}" data-id="${esc(t.id)}"><button class="chk" data-act="toggle" aria-label="${t.done ? 'Mark not done' : 'Mark done'}" aria-pressed="${!!t.done}"><span>${I.check}</span></button><button class="bd" data-act="edit"><span class="t">${esc(t.title || 'Untitled')}</span>${meta}</button></div>`;
  };
  const grip = name => `<span class="grip" aria-label="Drag to reorder ${esc(name)}" title="Drag to reorder">${I.grip}</span>`;

  UI.render = () => {
    if (st.dragging) { st.renderLater = true; return; }
    const fs = S.folders();
    if (fs.length && (st.loaded || !st.current) && !fs.some(f => f.id === st.current)) UI.selectFolder(fs[0].id, true);
    const today = M.ymd(new Date());
    $('#folders').innerHTML = fs.map(f => {
      const open = S.todosOf(f.id).filter(t => !t.done), late = open.filter(t => t.due && t.due < today).length;
      return `<div class="foldW" data-drag="folders" data-key="${esc(f.id)}"><button class="fold ${f.id === st.current ? 'on' : ''}" data-f="${esc(f.id)}"><i class="dot"></i><span class="nm">${esc(f.name || 'Untitled')}</span>${late ? `<span class="od" title="Overdue">${late}</span>` : ''}<span class="ct">${open.length}</span></button>${fs.length > 1 ? grip(f.name || 'folder') : ''}</div>`;
    }).join('');

    const net = $('#net'), pending = S.queue.size;
    net.hidden = S.online && !pending && !st.newerContract;
    net.className = 'pill' + (S.online && !st.newerContract ? '' : ' off');
    net.textContent = st.newerContract ? 'Newer version: reload' : S.online ? `Saving ${pending}` : pending ? `Offline, ${pending} waiting` : 'Offline';

    const f = fs.find(x => x.id === st.current);
    $('#title').textContent = f ? (f.name || 'Untitled') : 'MissionLog';
    $('#folderMenu').hidden = !f;
    $('#addForm').hidden = !f;
    const L = $('#list');
    if (!f) {
      L.innerHTML = st.loaded || !S.db
        ? (S.db
          ? '<div class="empty"><b>Start with a folder</b>Folders hold your to-dos. Make one for work, home or anything else.<p><button class="btn" id="firstFolder">Create a folder</button></p></div>'
          : '<div class="empty"><b>Sign in to use MissionLog</b>Your list is saved to your Claude account, so you need to be signed in.</div>')
        : `<div class="empty"><b>Opening your list</b>${st.slow ? 'Your list can’t be reached yet. Check your connection; it will load when it can.' : 'Connecting to your saved to-dos.'}</div>`;
      return;
    }
    const {gs, secs} = M.sections(f, S.groups(), S.todos());
    let h = '';
    for (const s of secs) {
      if (s.id === null && gs.length && !s.items.length) continue;
      const shut = s.id && s.collapsed;
      h += `<section class="sec" data-g="${esc(s.id || '')}"${s.id ? ` data-drag="groups" data-key="${esc(s.id)}"` : ''}>`;
      if (s.id || gs.length) h += `<div class="ghd ${shut ? 'shut' : ''}"><button class="tg" data-act="collapse" ${s.id ? '' : 'disabled'}>${s.id ? I.chev : ''}<span>${esc(s.name || 'Untitled')}</span><span class="n">${s.open.length}</span></button>${s.id && gs.length > 1 ? grip(s.name || 'group') : ''}${s.id ? `<button class="icon" data-act="gmenu" aria-label="Group options">${I.dots}</button>` : ''}</div>`;
      if (!shut) {
        h += s.open.map(rowHtml).join('');
        if (!s.items.length && !s.id) h += '<div class="empty" style="padding:22px">Nothing here yet. Add a to-do above.</div>';
        if (s.done.length) h += `<div class="doneHd">Done · ${s.done.length}</div>` + s.done.map(rowHtml).join('');
        if (s.id) h += `<input class="gadd" data-g="${esc(s.id)}" placeholder="+ Add to ${esc(s.name || 'group')}" aria-label="Add to ${esc(s.name || 'group')}" enterkeyhint="done">`;
      }
      h += '</section>';
    }
    h += '<div><button class="newGroup" data-act="newgroup">+ New group</button></div>';
    const top = L.scrollTop, fa = document.activeElement, fg = fa && fa.classList.contains('gadd') ? fa.dataset.g : null;
    L.innerHTML = h; L.scrollTop = top;
    if (fg) { const el = L.querySelector(`.gadd[data-g="${CSS.escape(fg)}"]`); if (el) el.focus(); }
  };
})();
