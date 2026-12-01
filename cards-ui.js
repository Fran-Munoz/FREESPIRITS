/* =====================================================================
   FREE SPIRITS · Carta al ganar  (cards-ui.js)
   Se carga DESPUÉS de game.js y cards.js. No modifica el juego: solo agrega
   un botón en la pantalla de victoria, pide nombre + Instagram, sortea la
   carta y deja descargarla / compartirla en historias.
   ===================================================================== */
(function () {
  "use strict";
  if (!window.FSCards) return;

  const win = document.getElementById("win");
  const again = document.getElementById("btn-again");
  if (!win || !again) return;

  const LS = "fs-jugador";
  const load = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } };
  const store = (o) => { try { localStorage.setItem(LS, JSON.stringify(o)); } catch (e) {} };

  /* ---------- estilos (propios, no tocan style.css) ---------- */
  const css = document.createElement("style");
  css.textContent = `
  :root{--fsK:#1b1b1d;--fsBg:#ececec;--fsMute:#7d8883;--fsRed:#c8372d}
  .fs-btn{font-family:Helvetica,Arial,sans-serif;font-weight:800;font-size:12px;letter-spacing:.14em;text-transform:uppercase;line-height:1;padding:13px 16px;margin:0;color:#f4f4f4;background:var(--fsK);border:2px solid var(--fsK);border-radius:0;box-shadow:none;cursor:pointer;transition:background .12s,color .12s}
  .fs-btn:hover,.fs-btn:focus-visible{background:var(--fsRed);border-color:var(--fsRed);outline:none}
  .fs-btn.ghost{background:transparent;color:var(--fsK)}
  .fs-btn.ghost:hover,.fs-btn.ghost:focus-visible{background:var(--fsK);border-color:var(--fsK);color:#f4f4f4}
  #btn-card{display:block;margin:10px auto 0}
  #cardmodal{position:fixed;inset:0;z-index:60;display:flex;padding:12px;background:rgba(20,20,22,.92);overflow:auto}
  #cardmodal.hidden{display:none}
  #cardmodal .box{margin:auto;background:var(--fsBg);color:var(--fsK);border:2px solid var(--fsK);padding:0 0 16px;width:min(92vw,340px);text-align:center;font-family:Helvetica,Arial,sans-serif}
  #cardmodal .fs-head{background:var(--fsK);color:#f4f4f4;text-align:left;font-weight:800;font-size:11px;letter-spacing:.16em;text-transform:uppercase;padding:9px 12px;margin-bottom:14px}
  #cardmodal .pad{padding:0 16px}
  #cardmodal label{display:block;text-align:left;margin:12px 0 4px;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--fsMute)}
  #cardmodal input{width:100%;font:inherit;font-size:16px;padding:9px 10px;border:2px solid var(--fsK);border-radius:0;background:#fff;color:var(--fsK)}
  #cardmodal input:focus{outline:none;border-color:var(--fsRed)}
  #cardmodal small{display:block;text-align:left;color:var(--fsMute);font-size:12px;line-height:1.3;margin-top:4px}
  #cardmodal .err{color:var(--fsRed);min-height:18px;margin-top:8px;font-size:13px;font-weight:700}
  #cardmodal .row{display:flex;gap:8px;margin-top:12px}
  #cardmodal .row .fs-btn{flex:1}
  #cardmodal .row .ico{flex:0 0 52px;display:flex;align-items:center;justify-content:center;padding:0}
  #cardmodal .ico svg{width:20px;height:22px;shape-rendering:crispEdges;fill:currentColor}
  #cardmodal .stack{display:flex;flex-direction:column;gap:8px;margin-top:10px}
  #cardmodal .slot canvas{height:min(47vh,460px)!important;width:auto!important;max-width:100%;display:block;margin:0 auto}
  #cardmodal .rare{margin:0 0 10px;font-weight:800;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--fsRed)}
  #cardmodal .hint{color:var(--fsMute);font-size:12px;margin:8px 0 0}
  `;
  document.head.appendChild(css);

  /* ---------- botón en la pantalla de victoria ---------- */
  const btn = document.createElement("button");
  btn.id = "btn-card"; btn.type = "button"; btn.className = "fs-btn"; btn.textContent = "Recibir mi carta";
  win.insertBefore(btn, again);

  /* ---------- ventana ---------- */
  const modal = document.createElement("div");
  modal.id = "cardmodal"; modal.className = "hidden";
  document.body.appendChild(modal);

  let view = null;
  const TIER = { normal: "NORMAL", shiny: "SHINY · ESPECIAL", holo: "HOLO · RARA", animated: "ANIMADA · SÚPER RARA" };

  function close(playAgain) {
    if (view) { view.destroy(); view = null; }
    modal.classList.add("hidden"); modal.innerHTML = "";
    window.fsCardFlow = false;
    if (playAgain) again.click();
  }

  const clean = (s, n) => String(s || "").replace(/[^A-Za-z0-9ÁÉÍÓÚÑÜáéíóúñü ._\-]/g, "").trim().slice(0, n);
  // acepta "@usuario", "instagram.com/usuario" o "usuario"
  const handle = (s) => String(s || "").trim().replace(/^https?:\/\//i, "").replace(/^(www\.)?instagram\.com\//i, "").replace(/[/?#].*$/, "").replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9._]/g, "").slice(0, 16);

  /* ---------- guardar la carta en el celular ----------
     iPhone: abre la hoja de compartir (ahí aparece "Guardar imagen" → Fotos).
     Android: descarga normal; la imagen aparece en la galería / Google Fotos.
     Si el iPhone no deja compartir, muestra la imagen para mantenerla presionada. */
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const blobs = {};
  const blobFor = (card, side) => blobs[card.serial + side] || (blobs[card.serial + side] = FSCards.toBlob(card, { side }));

  // muestra la imagen grande: mantenerla presionada permite guardarla en Fotos / galería
  function showImage(blob) {
    const url = URL.createObjectURL(blob);
    const ov = document.createElement("div");
    ov.style.cssText = "position:fixed;inset:0;z-index:70;background:rgba(20,20,22,.96);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:12px;color:#f4f4f4;font:700 12px Helvetica,Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;text-align:center";
    ov.innerHTML = '<img src="' + url + '" style="max-height:72vh;max-width:90vw;image-rendering:pixelated;-webkit-touch-callout:default"><div>Mantén presionada la imagen<br>y elige «Guardar» / «Descargar imagen»</div><button class="fs-btn" type="button">Cerrar</button>';
    ov.querySelector("button").onclick = () => { ov.remove(); URL.revokeObjectURL(url); };
    document.body.appendChild(ov);
  }

  async function savePhoto(card, side, msg) {
    const blob = await blobFor(card, side);
    const name = "free-spirits-" + card.serial.toLowerCase() + "-" + side + ".png";
    if (isIOS) {
      // iPhone: hoja de compartir → «Guardar imagen» (queda en Fotos)
      const file = new File([blob], name, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file] }); msg.textContent = ""; return; }
        catch (e) { if (e && e.name === "AbortError") { msg.textContent = ""; return; } }
      }
      showImage(blob);
      return;
    }
    // Android / computador: descarga normal (la URL se mantiene viva para que Android termine de guardar)
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name; a.style.display = "none";
    document.body.appendChild(a); a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 60000);
    if (/Android/i.test(navigator.userAgent)) {
      msg.innerHTML = 'Descargando… ¿no aparece en tu galería? <u id="fs-view" style="cursor:pointer">Ver imagen</u>';
      const v = msg.querySelector("#fs-view"); if (v) v.onclick = () => showImage(blob);
    } else msg.textContent = "Guardada en tus descargas";
  }

  function showForm() {
    const p = load();
    modal.innerHTML = `<div class="box">
      <div class="fs-head">Tus datos para la carta</div>
      <div class="pad">
      <label for="fs-n">Tu nombre</label>
      <input id="fs-n" maxlength="21" autocomplete="name" value="${(p.name || "").replace(/"/g, "&quot;")}">
      <label for="fs-u">Tu Instagram</label>
      <input id="fs-u" maxlength="30" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="@tu_usuario" value="${(p.ig || "").replace(/"/g, "&quot;")}">
      <small>Para etiquetarte cuando la compartas. Es opcional.</small>
      <div class="err" id="fs-e"></div>
      <div class="stack">
        <button class="fs-btn" id="fs-go" type="button">Sacar mi carta</button>
        <button class="fs-btn ghost" id="fs-x" type="button">Volver</button>
      </div></div>
    </div>`;
    const n = modal.querySelector("#fs-n"), u = modal.querySelector("#fs-u"), e = modal.querySelector("#fs-e");
    const go = () => {
      const name = clean(n.value, 21);
      if (!name) { e.textContent = "Escribe tu nombre"; n.focus(); return; }
      const ig = handle(u.value);
      store({ name, ig });
      deal(name, ig || handle(name.replace(/ /g, "_")) || "free_spirit");
    };
    modal.querySelector("#fs-go").onclick = go;
    modal.querySelector("#fs-x").onclick = () => close(false);
    [n, u].forEach((i) => i.addEventListener("keydown", (ev) => { if (ev.key === "Enter") go(); }));
    setTimeout(() => n.focus(), 50);
  }

  function deal(name, username) {
    const card = FSCards.roll({ username, name, pity: FSCards.pity() });
    FSCards.save(card);
    if (window.fsTrack) fsTrack("carta-" + card.rarity);
    modal.innerHTML = `<div class="box">
      <div class="fs-head">Certificado de espíritu libre</div>
      <div class="pad">
      <p class="rare">${TIER[card.rarity] || ""}</p>
      <div class="slot"></div>
      <p class="hint">Toca la carta para girarla</p>
      <div class="row">
        <button class="fs-btn ico" id="fs-dl" type="button" title="Descargar" aria-label="Descargar"><svg viewBox="0 0 9 10" aria-hidden="true"><rect x="3" y="0" width="3" height="3"/><rect x="1" y="3" width="7" height="1"/><rect x="2" y="4" width="5" height="1"/><rect x="3" y="5" width="3" height="1"/><rect x="4" y="6" width="1" height="1"/><rect x="0" y="7" width="1" height="1"/><rect x="8" y="7" width="1" height="1"/><rect x="0" y="8" width="9" height="1"/></svg></button>
        <button class="fs-btn" id="fs-sh" type="button">Compartir</button>
      </div>
      <div class="stack"><button class="fs-btn ghost" id="fs-ag" type="button">Jugar de nuevo</button></div>
      <div class="err" id="fs-m"></div>
      </div>
    </div>`;
    view = FSCards.mount(modal.querySelector(".slot"), card, { scale: 3 });
    blobFor(card, "front"); blobFor(card, "back"); // se preparan de antemano para que el botón responda al instante
    const m = modal.querySelector("#fs-m");
    modal.querySelector("#fs-dl").onclick = () => { savePhoto(card, view.side, m); if (window.fsTrack) fsTrack("carta-descargo"); };
    modal.querySelector("#fs-sh").onclick = async () => { if (window.fsTrack) fsTrack("carta-compartio"); const r = await FSCards.share(card, { side: view.side }); m.textContent = r === "downloaded" ? "Guardada en tus descargas" : ""; };
    modal.querySelector("#fs-ag").onclick = () => close(true);
  }

  btn.addEventListener("click", () => {
    window.fsCardFlow = true; // evita que el juego se reinicie solo mientras se arma la carta
    modal.classList.remove("hidden");
    showForm();
  });
})();
