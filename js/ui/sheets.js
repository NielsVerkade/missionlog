/* Overlays: one sheet for the editor, menus, prompts and preferences; the undo toast; the folder drawer on phones. */
(function () {
  const ML = window.ML, $ = ML.$, esc = ML.esc;
  const UI = ML.ui = ML.ui || {};
  const layer = $('#layer');

  UI.sheet = (html, bind) => {
    layer.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
    layer.classList.add('on');
    if (bind) bind(layer.firstChild);
    const first = layer.querySelector('[autofocus]'); if (first) setTimeout(() => first.focus(), 60);
  };
  UI.close = () => { layer.classList.remove('on'); layer.innerHTML = ''; };
  layer.addEventListener('click', e => { if (e.target === layer) UI.close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && layer.classList.contains('on')) UI.close(); });

  UI.ask = (title, value, okText, cb) => UI.sheet(`<h2>${esc(title)}</h2><form id="askF"><input class="f" id="askI" value="${esc(value)}" autofocus enterkeyhint="done"><div class="acts"><span class="sp"></span><button type="button" class="btn sec" data-x>Cancel</button><button class="btn">${esc(okText)}</button></div></form>`, s => {
    s.querySelector('[data-x]').onclick = UI.close;
    s.querySelector('#askF').onsubmit = e => { e.preventDefault(); const v = s.querySelector('#askI').value.trim(); if (v) { UI.close(); cb(v); } };
  });
  UI.confirmBox = (title, text, okText, cb) => UI.sheet(`<h2>${esc(title)}</h2><p class="hint">${esc(text)}</p><div class="acts"><span class="sp"></span><button class="btn sec" data-x>Cancel</button><button class="btn dng" data-ok>${esc(okText)}</button></div>`, s => {
    s.querySelector('[data-x]').onclick = UI.close;
    s.querySelector('[data-ok]').onclick = () => { UI.close(); cb(); };
  });
  UI.menu = (title, items) => UI.sheet(`<h2>${esc(title)}</h2><div class="menu">${items.map((it, i) => `<button data-i="${i}" class="${it.cls || ''}">${esc(it.label)}</button>`).join('')}</div>`, s => {
    s.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const it = items[+b.dataset.i]; UI.close(); it.run(); });
  });

  let undoFn = null, toastT = 0;
  UI.toast = (msg, undo) => {
    $('#toastMsg').textContent = msg; undoFn = undo || null;
    $('#toastBtn').hidden = !undo; $('#toast').hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { $('#toast').hidden = true; undoFn = null; }, 5000);
  };
  $('#toastBtn').onclick = () => { if (undoFn) undoFn(); undoFn = null; $('#toast').hidden = true; };

  const side = $('#side'), scrim = $('#scrim');
  UI.openSide = () => { side.classList.add('open'); scrim.classList.add('on'); };
  UI.closeSide = () => { side.classList.remove('open'); scrim.classList.remove('on'); };
})();
