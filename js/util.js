/* Small helpers shared by every other script, plus the page's runtime state. */
(function () {
  const ML = window.ML = window.ML || {};
  ML.$ = s => document.querySelector(s);
  ML.esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  ML.LS = {
    get(k, d) { try { const v = localStorage.getItem('ml.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('ml.' + k, JSON.stringify(v)); } catch {} }
  };
  ML.state = {current: null, loaded: false, slow: false, dragging: null, renderLater: false, newerContract: false};
})();
