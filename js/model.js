/* Pure logic: no DOM, no database. Loaded by the page and by the Node tests in test/model.test.js. */
(function (root) {
  const SCHEMA = 2;
  const DUE_DEF = {dueFar: 7, dueWarn: 3, dueErr: 1};
  const ARCHIVE_DEF = 30;

  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseYmd = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
  const addDays = (n, from) => { const d = from ? new Date(from) : new Date(); d.setDate(d.getDate() + n); return ymd(d); };
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const nowIso = () => new Date().toISOString();
  const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);
  const asList = obj => Object.entries(obj || {}).map(([id, d]) => ({id, ...d}));

  const intIn = (v, lo, hi) => { const n = Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : null; };
  function dueDays(prefs) {
    const o = {};
    for (const k in DUE_DEF) { const v = intIn((prefs || {})[k], 0, 365); o[k] = v == null ? DUE_DEF[k] : v; }
    return o;
  }
  const validDueDays = v => Object.keys(DUE_DEF).every(k => intIn(v[k], 0, 365) != null) && v.dueFar >= v.dueWarn && v.dueWarn >= v.dueErr;
  function archiveDays(prefs) { const v = intIn((prefs || {}).archiveDays, 0, 3650); return v == null ? ARCHIVE_DEF : v; }

  /* Due chip: calm within dueFar days, warning within dueWarn, urgent within dueErr (1 = tomorrow), solid red when late. */
  function dueInfo(t, prefs, today, locale) {
    const d = parseYmd(t && t.due); if (!d) return null;
    const t0 = parseYmd(ymd(today || new Date())), diff = Math.round((d - t0) / 864e5), D = dueDays(prefs);
    const date = d.toLocaleDateString(locale, {weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === t0.getFullYear() ? undefined : 'numeric'});
    const rel = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff === -1 ? 'Yesterday' : diff < 0 ? `${-diff} days late` : `in ${diff} days`;
    const stage = t.done ? '' : diff < 0 ? 'over' : diff <= D.dueErr ? 'err' : diff <= D.dueWarn ? 'warn' : diff <= D.dueFar ? 'far' : '';
    return {diff, stage, text: Math.abs(diff) <= 1 ? `${rel} · ${date}` : `${date} · ${rel}`};
  }

  function sortOpen(list, mode) {
    return list.sort((a, b) => {
      if (mode === 'due') { const x = a.due || '9999', y = b.due || '9999'; if (x !== y) return x < y ? -1 : 1; }
      return byOrder(a, b);
    });
  }
  /* A folder's sections: "No group" first, then its groups by order; each with open items (sorted) and done items (newest first). */
  function sections(folder, groups, todos) {
    const gs = groups.filter(g => g.folderId === folder.id).sort(byOrder), ids = new Set(gs.map(g => g.id));
    const all = todos.filter(t => t.folderId === folder.id);
    const secs = [{id: null, name: 'No group', items: all.filter(t => !t.groupId || !ids.has(t.groupId))}];
    for (const g of gs) secs.push({...g, items: all.filter(t => t.groupId === g.id)});
    for (const s of secs) {
      s.open = sortOpen(s.items.filter(t => !t.done), folder.sort);
      s.done = s.items.filter(t => t.done).sort((a, b) => String(b.doneAt || '').localeCompare(String(a.doneAt || '')));
    }
    return {gs, secs};
  }
  const nextOrder = list => (list.length ? Math.max(...list.map(x => x.order ?? 0)) : 0) + 1;
  const azOrder = list => [...list].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, {sensitivity: 'base'})).map(x => x.id);

  /* Archive: done to-dos whose doneAt is more than `days` days ago (0 = never). Stored per month of doneAt. */
  function archiveDue(todos, days, nowMs) {
    if (!days) return [];
    const cut = (nowMs ?? Date.now()) - days * 864e5;
    return todos.filter(t => t.done && t.doneAt && Date.parse(t.doneAt) < cut);
  }
  const monthKey = iso => { const d = new Date(iso); return isNaN(d) ? 'undated' : d.getFullYear() + '-' + pad(d.getMonth() + 1); };

  const M = {SCHEMA, DUE_DEF, ARCHIVE_DEF, pad, ymd, parseYmd, addDays, uid, nowIso, byOrder, asList, dueDays, validDueDays, archiveDays, dueInfo, sortOpen, sections, nextOrder, azOrder, archiveDue, monthKey};
  if (typeof module === 'object' && module.exports) module.exports = M;
  else { root.ML = root.ML || {}; root.ML.model = M; }
})(typeof window !== 'undefined' ? window : globalThis);
