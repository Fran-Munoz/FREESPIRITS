/* =====================================================================
   FREE SPIRITS · Estadísticas (analytics.js)
   Cuenta visitas y eventos con GoatCounter (gratis, sin cookies, no guarda
   nombres ni Instagram).

   CONFIGURAR: crea tu cuenta en goatcounter.com y pon aquí el código del
   sitio. Si tu panel es  freespirits.goatcounter.com  el código es "freespirits".
   ===================================================================== */
(function () {
  "use strict";
  const CODE = "freespiritsthegame";

  window.fsTrack = function () {}; // por defecto no hace nada
  if (!CODE || CODE === "TU-CODIGO") return;

  const s = document.createElement("script");
  s.async = true;
  s.src = "https://gc.zgo.at/count.js";
  s.setAttribute("data-goatcounter", "https://" + CODE + ".goatcounter.com/count");
  document.head.appendChild(s);

  window.fsTrack = function (name) {
    try {
      if (window.goatcounter && window.goatcounter.count) {
        window.goatcounter.count({ path: name, title: name, event: true });
      }
    } catch (e) {}
  };

  // "gano": cuando aparece la pantalla de victoria
  const win = document.getElementById("win");
  if (win) {
    let was = false;
    new MutationObserver(() => {
      const vis = !win.classList.contains("hidden");
      if (vis && !was) window.fsTrack("gano");
      was = vis;
    }).observe(win, { attributes: true, attributeFilter: ["class"] });
  }
})();
