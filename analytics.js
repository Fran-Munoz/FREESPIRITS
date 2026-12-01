// Estadísticas con GoatCounter (gratis y sin cookies). Cuenta las visitas y
// algunos eventos: cuántos ganan, qué carta sacan y si la descargan o comparten.
// No se guarda ningún nombre ni Instagram.
// El panel está en https://freespiritsthegame.goatcounter.com

(function () {
  const SITE = "freespiritsthegame";

  // Si no hay sitio configurado, track() no hace nada
  window.track = function () {};
  if (!SITE) return;

  const script = document.createElement("script");
  script.async = true;
  script.src = "https://gc.zgo.at/count.js";
  script.dataset.goatcounter = "https://" + SITE + ".goatcounter.com/count";
  document.head.appendChild(script);

  window.track = function (name) {
    if (!window.goatcounter || !window.goatcounter.count) return;
    window.goatcounter.count({ path: name, title: name, event: true });
  };

  // Cuenta "gano" cuando aparece la pantalla de victoria
  const win = document.getElementById("win");
  if (!win) return;
  let shown = false;
  new MutationObserver(() => {
    const visible = !win.classList.contains("hidden");
    if (visible && !shown) window.track("gano");
    shown = visible;
  }).observe(win, { attributes: true, attributeFilter: ["class"] });
})();
