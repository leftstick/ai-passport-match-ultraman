/* Boot and the single animation clock. */
(function () {
  var last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!last) last = ts;
    var dt = ts - last;
    last = ts;
    if (dt < 0) return;
    MG.UI.frame(dt);
  }

  function start() {
    MG.UI.init();
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
