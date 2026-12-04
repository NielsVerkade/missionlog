/* Preferences: theme (per device), due-date colour days and archive days (shared), and the archive viewer. */
(function () {
  const ML = window.ML, esc = ML.esc, M = ML.model, S = ML.store, LS = ML.LS, UI = ML.ui;

  UI.SKINS = [
    {id: 'pebble', name: 'Pebble', c: ['#f3f1ee', '#ffffff', '#5a63d8']},
    {id: 'meadow', name: 'Meadow', c: ['#eef4ee', '#ffffff', '#2e8b5a']},
    {id: 'lagoon', name: 'Lagoon', c: ['#edf4f9', '#ffffff', '#1d7fc4']},
    {id: 'sunset', name: 'Sunset', c: ['#fbf1ec', '#ffffff', '#e0603f']}];
  UI.applySkin = id => { document.documentElement.dataset.skin = UI.SKINS.some(s => s.id === id) ? id : 'pebble'; };
  /* The theme lives on this device only. A device without a choice yet starts from the theme saved by the first version. */
  UI.initSkin = () => {
    const mine = LS.get('skin', null), legacy = S.prefs().theme;
    if (!LS.get('skinChosen', false) && legacy && legacy !== mine) { UI.applySkin(legacy); LS.set('skin', legacy); }
  };

  UI.prefsSheet = () => {
    const cur = document.documentElement.dataset.skin || 'pebble', D = M.dueDays(S.prefs());
    const rows = [['dueFar', 'Calm', 'far', 'Days before the due date'], ['dueWarn', 'Warning', 'warn', 'Days before the due date'], ['dueErr', 'Urgent', 'err', '1 = tomorrow and today, 0 = today only']];
    UI.sheet(`<h2>Preferences</h2>
      <label>Theme on this device</label><div class="skins">${UI.SKINS.map(s => `<button class="skin ${s.id === cur ? 'on' : ''}" data-s="${s.id}" style="background:${s.c[0]};color:#2a2825"><span class="sw">${s.c.map(c => `<i style="background:${c}"></i>`).join('')}</span>${s.name}</button>`).join('')}</div>
      <label>Due date colours</label>
      <div class="days">${rows.map(([k, n, c, h]) => `<span><span class="chip ${c}">${n}</span><small>${h}</small></span><input class="f" type="number" inputmode="numeric" min="0" max="365" id="p-${k}" data-k="${k}" value="${D[k]}" aria-label="${n} colour from how many days before">`).join('')}</div>
      <div class="err-msg" id="pErr" hidden>Calm needs the most days, then Warning, then Urgent.</div>
      <label>Archive</label>
      <div class="days"><span>Archive done to-dos after<small>Days after ticking off. 0 = never.</small></span><input class="f" type="number" inputmode="numeric" min="0" max="3650" id="p-arch" value="${M.archiveDays(S.prefs())}" aria-label="Archive done to-dos after how many days"></div>
      <div class="acts" style="margin-top:8px"><button class="btn sec" data-arch>Open archive</button></div>
      <label>Backup</label>
      <div class="hint">A backup is one JSON file with all folders, groups, to-dos, settings and the archive. Your theme isn’t in it, because it belongs to this device.</div>
      <div class="acts" style="margin-top:8px"><button class="btn sec" data-bk hidden>Download backup</button><button class="btn sec" data-rs>Restore from backup</button><input type="file" id="rsFile" accept=".json,application/json" hidden></div>
      <label>Ask Claude</label><div class="hint">From any Claude chat, including the phone app and Claude Code, ask Claude to change MissionLog for you. For example:<q>Add “Send the quote to Jansen” to MissionLog, folder Work, due Friday.</q><q>What’s overdue in MissionLog?</q><q>Mark “Book dentist” as done in MissionLog.</q>The theme follows the light or dark mode of your device.</div>
      <div class="acts"><span class="sp"></span><button class="btn" data-x>Done</button></div>`, s => {
      s.querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
        UI.applySkin(b.dataset.s); LS.set('skin', b.dataset.s); LS.set('skinChosen', true);
        s.querySelectorAll('[data-s]').forEach(x => x.classList.toggle('on', x === b));
      });
      s.querySelectorAll('[data-k]').forEach(inp => inp.onchange = () => {
        const v = {}; s.querySelectorAll('[data-k]').forEach(x => v[x.dataset.k] = Math.round(Number(x.value)));
        const ok = M.validDueDays(v);
        s.querySelector('#pErr').hidden = ok;
        if (ok) S.savePrefs(v);
      });
      s.querySelector('#p-arch').onchange = e => {
        const n = Math.round(Number(e.target.value));
        if (Number.isInteger(n) && n >= 0 && n <= 3650) { S.savePrefs({archiveDays: n}); ML.archive.run(); }
        else e.target.value = M.archiveDays(S.prefs());
      };
      s.querySelector('[data-arch]').onclick = UI.archiveSheet;
      const bk = s.querySelector('[data-bk]');
      ML.backup.downloads().then(dl => { bk.hidden = !dl; });
      bk.onclick = () => UI.downloadBackup(bk);
      const file = s.querySelector('#rsFile');
      s.querySelector('[data-rs]').onclick = () => file.click();
      file.onchange = () => { const f = file.files && file.files[0]; if (f) UI.restoreSheet(f); };
      s.querySelector('[data-x]').onclick = UI.close;
    });
  };

  const DL_MSG = {
    offline: 'You need a connection to make a backup, because the archive is read fresh.',
    declined: 'Backup not saved.',
    rate_limited: 'A save is already waiting for your answer.',
    host_unavailable: 'This app can’t save files. Open MissionLog on your computer to make a backup.'
  };
  UI.downloadBackup = async btn => {
    const label = btn && btn.textContent;
    if (btn) { btn.disabled = true; btn.textContent = 'Preparing…'; }
    try { await ML.backup.download(); UI.toast('Backup saved'); }
    catch (e) { UI.toast(DL_MSG[e && e.code] || 'The backup couldn’t be saved here.'); }
    finally { if (btn) { btn.disabled = false; btn.textContent = label; } }
  };

  /* Reads the picked file, checks it, then shows what Merge and Replace would each change before anything is written. */
  UI.restoreSheet = async file => {
    UI.sheet('<h2>Restore from backup</h2><p class="hint" id="rsBody">Checking the file…</p>');
    const say = t => { const b = document.getElementById('rsBody'); if (b) b.textContent = t; };
    if (file.size > 50 * 1024 * 1024) return say('This file is too large to be a MissionLog backup.');
    const parsed = ML.backup.parse(await file.text());
    if (!parsed.ok) return say(parsed.error);
    let merge, replace;
    try { [merge, replace] = await Promise.all([ML.backup.plan(parsed.backup, 'merge'), ML.backup.plan(parsed.backup, 'replace')]); }
    catch { return say('Restoring needs a connection. Try again when you’re online.'); }
    const c = parsed.counts, when = new Date(parsed.backup.exportedAt);
    const n = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
    const line = st => [st.add && `adds ${st.add}`, st.update && `updates ${st.update}`, st.remove && `deletes ${st.remove}`].filter(Boolean).join(', ') || 'changes nothing';
    UI.sheet(`<h2>Restore from backup</h2>
      <p class="hint">Backup from ${esc(isNaN(when) ? 'an unknown date' : when.toLocaleString(undefined, {dateStyle: 'medium', timeStyle: 'short'}))}: ${n(c.folders, 'folder')}, ${n(c.groups, 'group')}, ${n(c.todos, 'to-do')} and ${n(c.archived, 'archived to-do')}.</p>
      <label>Merge</label><div class="hint">Adds what’s missing. Where an item is in both, the newer version wins. Nothing is deleted. This ${esc(line(merge.stats))}.</div>
      <label>Replace</label><div class="hint">Your data becomes exactly what’s in the backup. Anything added since then is deleted. This ${esc(line(replace.stats))}.</div>
      <div class="acts"><button class="btn sec" data-dl hidden>Download current data first</button><span class="sp"></span><button class="btn sec" data-x>Cancel</button><button class="btn dng" data-rep ${replace.ops.length ? '' : 'disabled'}>Replace</button><button class="btn" data-mrg ${merge.ops.length ? '' : 'disabled'}>Merge</button></div>`, s => {
      const dl = s.querySelector('[data-dl]');
      ML.backup.downloads().then(d => { dl.hidden = !d; });
      dl.onclick = () => UI.downloadBackup(dl);
      s.querySelector('[data-x]').onclick = UI.close;
      s.querySelector('[data-mrg]').onclick = () => { UI.close(); const k = ML.backup.apply(merge); UI.toast(`Merged: ${n(k, 'change')}`); };
      s.querySelector('[data-rep]').onclick = () => UI.confirmBox('Replace all data?', `This ${line(replace.stats)}. Download your current data first if you might want it back.`, 'Replace', () => { const k = ML.backup.apply(replace); UI.toast(`Replaced: ${n(k, 'change')}`); });
    });
  };

  UI.archiveSheet = async () => {
    UI.sheet('<h2>Archive</h2><p class="hint" id="arBody">Loading the archive…</p>');
    let months;
    try { months = await ML.archive.list(); } catch { const b = document.getElementById('arBody'); if (b) b.textContent = 'The archive can’t be reached right now. Try again when you’re online.'; return; }
    const fname = id => (S.getDoc('folders', id) || {}).name || 'Deleted folder';
    const total = months.reduce((n, m) => n + m.items.length, 0);
    UI.sheet(`<h2>Archive</h2><p class="hint">${total ? `${total} archived to-do${total > 1 ? 's' : ''}. Restore puts one back on its list as not done.` : 'Nothing archived yet. Done to-dos land here after the number of days set in Preferences.'}</p>
      ${months.map(m => `<label>${esc(m.month)}</label>${m.items.sort((a, b) => String(b.doneAt).localeCompare(String(a.doneAt))).map(t => `<div class="row done arow"><span class="bd"><span class="t">${esc(t.title || 'Untitled')}</span><span class="meta"><span>${esc(fname(t.folderId))}</span><span>Done ${esc(String(t.doneAt || '').slice(0, 10))}</span></span></span><button class="btn sec" data-p="${esc(m.path)}" data-id="${esc(t.id)}">Restore</button></div>`).join('')}`).join('')}
      <div class="acts"><span class="sp"></span><button class="btn" data-x>Done</button></div>`, s => {
      s.querySelector('[data-x]').onclick = UI.close;
      s.querySelectorAll('[data-p]').forEach(b => b.onclick = async () => {
        b.disabled = true; b.textContent = 'Restoring';
        try { const ok = await ML.archive.restore(b.dataset.p, b.dataset.id); b.closest('.arow').remove(); if (ok) UI.toast('Back on the list'); }
        catch { b.disabled = false; b.textContent = 'Restore'; UI.toast('Couldn’t restore it now. Try again in a minute.'); }
      });
    });
  };
})();
