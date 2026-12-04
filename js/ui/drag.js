/* Drag to reorder folders and groups by their dotted handle; works with mouse and touch.
   Listeners sit on the document, because moving the dragged element in the page drops pointer capture. */
(function () {
  const ML = window.ML, $ = ML.$, st = ML.state, UI = ML.ui;
  document.addEventListener('pointerdown', e => {
    const grip = e.target.closest('.grip'); if (!grip || e.button > 0) return;
    const item = grip.closest('[data-drag]'), box = item.parentElement, coll = item.dataset.drag;
    const scroller = coll === 'folders' ? $('#folders') : $('#list');
    e.preventDefault();
    st.dragging = item; item.classList.add('lifting'); document.body.classList.add('dragOn');
    const sibs = () => [...box.children].filter(x => x.dataset.drag === coll);
    let y = e.clientY, raf = 0;
    const tick = () => {
      const r = scroller.getBoundingClientRect();
      if (y < r.top + 40) scroller.scrollTop -= 8; else if (y > r.bottom - 40) scroller.scrollTop += 8;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const move = ev => {
      y = ev.clientY;
      const list = sibs(), me = list.indexOf(item);
      const mid = el => { const r = el.getBoundingClientRect(); return r.top + Math.min(r.height / 2, 30); };
      const up = list.findIndex((el, k) => k < me && y < mid(el));
      if (up >= 0) { box.insertBefore(item, list[up]); return; }
      let down = -1;
      list.forEach((el, k) => { if (k > me && y > mid(el)) down = k; });
      if (down >= 0) box.insertBefore(item, list[down].nextSibling);
    };
    const end = ev => {
      if (ev && ev.type === 'pointerup') move(ev);
      cancelAnimationFrame(raf);
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', end); document.removeEventListener('pointercancel', end);
      item.classList.remove('lifting'); document.body.classList.remove('dragOn');
      const ids = sibs().map(x => x.dataset.key);
      st.dragging = null; st.renderLater = false;
      UI.commitOrder(coll, ids); UI.render();
    };
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  });
})();
