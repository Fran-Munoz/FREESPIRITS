// Pantalla de la carta. Aparece al ganar: pide nombre e Instagram, sortea la
// carta y deja guardarla o compartirla. El dibujo de la carta está en cards.js.

(function () {
  const modal = document.getElementById("cardmodal");
  const openBtn = document.getElementById("btn-card");
  const againBtn = document.getElementById("btn-again");
  if (!modal || !openBtn || !againBtn || !window.FSCards) return;

  const STORAGE_KEY = "fs-jugador";
  const RARITY_LABEL = {
    normal: "Normal",
    shiny: "Shiny · Especial",
    holo: "Holo · Rara",
    animated: "Animada · Súper rara",
  };
  const DOWNLOAD_ICON = `
    <svg viewBox="0 0 9 10" aria-hidden="true">
      <rect x="3" y="0" width="3" height="3" />
      <rect x="1" y="3" width="7" height="1" />
      <rect x="2" y="4" width="5" height="1" />
      <rect x="3" y="5" width="3" height="1" />
      <rect x="4" y="6" width="1" height="1" />
      <rect x="0" y="7" width="1" height="1" />
      <rect x="8" y="7" width="1" height="1" />
      <rect x="0" y="8" width="9" height="1" />
    </svg>`;

  const isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(navigator.userAgent);

  let view = null; // carta que se está mostrando
  const images = {}; // imágenes ya generadas

  const track = (name) => window.track && window.track(name);

  /* ---------------- Datos del jugador ---------------- */

  function loadPlayer() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch (e) {
      return {};
    }
  }

  function savePlayer(player) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(player));
    } catch (e) {}
  }

  function cleanName(text) {
    return text
      .replace(/[^A-Za-z0-9ÁÉÍÓÚÑÜáéíóúñü ._-]/g, "")
      .trim()
      .slice(0, 21);
  }

  // Acepta "@usuario", "instagram.com/usuario" o solo "usuario"
  function cleanHandle(text) {
    return text
      .trim()
      .replace(/^https?:\/\//i, "")
      .replace(/^(www\.)?instagram\.com\//i, "")
      .replace(/[/?#].*$/, "")
      .replace(/^@+/, "")
      .toLowerCase()
      .replace(/[^a-z0-9._]/g, "")
      .slice(0, 16);
  }

  /* ---------------- Abrir y cerrar ---------------- */

  function openModal() {
    modal.classList.remove("hidden");
    showForm();
  }

  function closeModal(playAgain) {
    if (view) view.destroy();
    view = null;
    modal.classList.add("hidden");
    modal.innerHTML = "";
    if (playAgain) againBtn.click();
  }

  /* ---------------- Paso 1: formulario ---------------- */

  function showForm() {
    modal.innerHTML = `
      <div class="box">
        <div class="box-head">Tus datos para la carta</div>
        <div class="box-body">
          <label for="player-name">Tu nombre</label>
          <input id="player-name" maxlength="21" autocomplete="name" />
          <label for="player-ig">Tu Instagram</label>
          <input id="player-ig" maxlength="30" placeholder="@tu_usuario"
            autocapitalize="none" autocorrect="off" spellcheck="false" />
          <small>Para etiquetarte cuando la compartas. Es opcional.</small>
          <div class="msg" id="form-msg"></div>
          <div class="stack">
            <button class="fs-btn" id="btn-deal" type="button">Sacar mi carta</button>
            <button class="fs-btn ghost" id="btn-cancel" type="button">Volver</button>
          </div>
        </div>
      </div>`;

    const nameInput = modal.querySelector("#player-name");
    const igInput = modal.querySelector("#player-ig");
    const msg = modal.querySelector("#form-msg");

    const saved = loadPlayer();
    nameInput.value = saved.name || "";
    igInput.value = saved.ig || "";

    function submit() {
      const name = cleanName(nameInput.value);
      if (!name) {
        msg.textContent = "Escribe tu nombre";
        nameInput.focus();
        return;
      }
      const ig = cleanHandle(igInput.value);
      savePlayer({ name, ig });
      // Sin Instagram, la carta usa el nombre como usuario
      showCard(
        name,
        ig || cleanHandle(name.replace(/ /g, "_")) || "free_spirit",
      );
    }

    modal.querySelector("#btn-deal").onclick = submit;
    modal.querySelector("#btn-cancel").onclick = () => closeModal(false);
    [nameInput, igInput].forEach((input) =>
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") submit();
      }),
    );
    setTimeout(() => nameInput.focus(), 50);
  }

  /* ---------------- Paso 2: la carta ---------------- */

  function showCard(name, username) {
    const card = FSCards.roll({ username, name, pity: FSCards.pity() });
    FSCards.save(card);
    track("carta-" + card.rarity);

    modal.innerHTML = `
      <div class="box">
        <div class="box-head">Certificado de espíritu libre</div>
        <div class="box-body">
          <p class="rarity">${RARITY_LABEL[card.rarity] || ""}</p>
          <div class="slot"></div>
          <p class="hint">Toca la carta para girarla</p>
          <div class="row">
            <button class="fs-btn icon-btn" id="btn-save" type="button"
              title="Descargar" aria-label="Descargar">${DOWNLOAD_ICON}</button>
            <button class="fs-btn" id="btn-share" type="button">Compartir</button>
          </div>
          <div class="stack">
            <button class="fs-btn ghost" id="btn-replay" type="button">Jugar de nuevo</button>
          </div>
          <div class="msg" id="card-msg"></div>
        </div>
      </div>`;

    view = FSCards.mount(modal.querySelector(".slot"), card, { scale: 3 });
    const msg = modal.querySelector("#card-msg");

    // Las imágenes se preparan de antemano para que el botón responda al tiro
    getImage(card, "front");
    getImage(card, "back");

    modal.querySelector("#btn-save").onclick = () => {
      track("carta-descargo");
      saveImage(card, view.side, msg);
    };
    modal.querySelector("#btn-share").onclick = async () => {
      track("carta-compartio");
      const result = await FSCards.share(card, { side: view.side });
      msg.textContent =
        result === "downloaded" ? "Guardada en tus descargas" : "";
    };
    modal.querySelector("#btn-replay").onclick = () => closeModal(true);
  }

  /* ---------------- Guardar la imagen ---------------- */

  function getImage(card, side) {
    const key = card.serial + side;
    if (!images[key]) images[key] = FSCards.toBlob(card, { side });
    return images[key];
  }

  // Muestra la imagen grande para guardarla manteniendo el dedo encima
  function showImage(blob) {
    const url = URL.createObjectURL(blob);
    const overlay = document.createElement("div");
    overlay.className = "image-view";
    overlay.innerHTML = `
      <img src="${url}" alt="Tu carta" />
      <div>Mantén presionada la imagen<br />y elige «Guardar» o «Descargar imagen»</div>
      <button class="fs-btn" type="button">Cerrar</button>`;
    overlay.querySelector("button").onclick = () => {
      overlay.remove();
      URL.revokeObjectURL(url);
    };
    document.body.appendChild(overlay);
  }

  async function saveImage(card, side, msg) {
    const blob = await getImage(card, side);
    const fileName =
      "free-spirits-" + card.serial.toLowerCase() + "-" + side + ".png";

    // iPhone: el menú de compartir tiene "Guardar imagen", que la deja en Fotos
    if (isIOS) {
      const file = new File([blob], fileName, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          msg.textContent = "";
          return;
        } catch (e) {
          if (e.name === "AbortError") {
            msg.textContent = "";
            return;
          }
        }
      }
      showImage(blob);
      return;
    }

    // Android y computador: descarga normal. El enlace queda vivo un minuto
    // porque si se borra antes, Android no alcanza a guardar el archivo.
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      link.remove();
      URL.revokeObjectURL(url);
    }, 60000);

    if (isAndroid) {
      msg.innerHTML =
        'Descargando… ¿no aparece en tu galería? <u id="see-image" style="cursor:pointer">Ver imagen</u>';
      msg.querySelector("#see-image").onclick = () => showImage(blob);
    } else {
      msg.textContent = "Guardada en tus descargas";
    }
  }

  openBtn.addEventListener("click", openModal);
})();
