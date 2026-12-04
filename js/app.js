/* Start-up: wires events, routing and the data layer together. Loaded last. */
(function () {
  const ML = window.ML, $ = ML.$, M = ML.model, S = ML.store, st = ML.state, LS = ML.LS, UI = ML.ui;

  S.onChange = UI.render;
  S.onError = msg => UI.toast(msg);
  S.onLoaded = () => {
    st.slow = false; clearTimeout(slowT);
    UI.initSkin();
    ML.contract.sync();
    ML.archive.run();
  };

  /* routing: #f-<folder id> opens that folder; otherwise the last folder used on this device */
  const fromHash = () => { const m = /^#f-([A-Za-z0-9]+)$/.exec(location.hash); return m ? m[1] : null; };
  st.current = fromHash() || LS.get('folder', null);
  addEventListener('hashchange', () => { const id = fromHash(); if (id && id !== st.current) UI.selectFolder(id); });

  $('#menuBtn').onclick = UI.openSide;
  $('#scrim').onclick = UI.closeSide;
  $('#folders').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { UI.selectFolder(b.dataset.f); UI.closeSide(); $('#list').scrollTop = 0; } };
  $('#newFolder').onclick = UI.newFolder;
  $('#prefsBtn').onclick = () => { UI.closeSide(); UI.prefsSheet(); };
  $('#folderMenu').onclick = UI.folderMenu;
  $('#addForm').onsubmit = e => { e.preventDefault(); const i = $('#addInput'); UI.addTodo(i.value); i.value = ''; i.focus(); };
  $('#list').addEventListener('click', e => {
    if (e.target.id === 'firstFolder') return UI.newFolder();
    const a = e.target.closest('[data-act]'); if (!a) return;
    const row = a.closest('.row'), sec = a.closest('.sec'), act = a.dataset.act;
    if (act === 'toggle') UI.toggle(row.dataset.id, row);
    else if (act === 'edit') UI.editTodo(row.dataset.id);
    else if (act === 'newgroup') UI.newGroup();
    else if (act === 'gmenu') UI.groupMenu(sec.dataset.g);
    else if (act === 'collapse') UI.toggleGroup(sec.dataset.g);
  });
  $('#list').addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.classList.contains('gadd')) { e.preventDefault(); UI.addTodo(e.target.value, e.target.dataset.g); e.target.value = ''; }
  });

  UI.applySkin(LS.get('skin', 'pebble'));
  UI.render();
  const slowT = setTimeout(() => { st.slow = true; UI.render(); }, 10000);
  let day = M.ymd(new Date());
  setInterval(() => { if (M.ymd(new Date()) !== day) { day = M.ymd(new Date()); UI.render(); ML.archive.run(); } }, 60000);
  setInterval(() => ML.archive.run(), 3600000);
  S.connect().then(db => { if (!db) { clearTimeout(slowT); st.loaded = true; UI.render(); } });
})();
