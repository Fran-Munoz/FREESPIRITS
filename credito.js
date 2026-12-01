/* Crédito dentro del marco del juego, en todas las pantallas. Para cambiarlo, edita USUARIO. */
(function () {
  "use strict";
  const USUARIO = "panchagatofloreado";

  const css = document.createElement("style");
  css.textContent = `
  #fs-credito{position:absolute;left:0;right:0;bottom:1.5%;z-index:3;text-align:center;pointer-events:none;
    font-family:'Press Start 2P',monospace;font-size:clamp(5px,.45vw,8px);letter-spacing:.04em;color:#fff;opacity:.7;letter-spacing:.06em;text-shadow:1px 1px 0 rgba(30,25,22,.75),-1px 0 0 rgba(30,25,22,.45),0 -1px 0 rgba(30,25,22,.45)}
  #fs-credito a{pointer-events:auto;color:inherit;text-decoration:none}
  #fs-credito a:hover{text-decoration:underline}`;
  document.head.appendChild(css);

  const d = document.createElement("div");
  d.id = "fs-credito";
  d.innerHTML = 'creado por <a href="https://instagram.com/' + USUARIO + '" target="_blank" rel="noopener">@' + USUARIO + "</a>";
  (document.getElementById("wrap") || document.body).appendChild(d);
})();
