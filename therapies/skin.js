'use strict';
/* =========================================================
   TERAPIA 2 — SKIN CHANGE ARTOTHERAPY
   El personaje va vestido de blanco y con el rostro rojo.
   Debe pintar un cuadro COMPLETO de rojo en 8 segundos.
   Si no alcanza, vuelve a empezar. Si gana, su rostro queda
   limpio y aparece con brillos de rejuvenecido.

   Este archivo es independiente: edítalo sin tocar game.js.
   ========================================================= */
(function () {

  /* ---------- AJUSTES ---------- */
  const CFG = {
    seconds: 8,       // tiempo para pintar
    brush: 6,          // radio del pincel (más grande = más fácil)
    need: 1,        // fracción del cuadro que debe quedar roja (0 a 1)
    paint: ['#d5061a', '#e02033', 'rgb(177, 0, 0)'],   // tonos del rojo
    redSkin: '#e4234ad3',                          // rostro rojo del personaje
  };

  // Cuadro (en píxeles lógicos del lienzo de 320 x 180)
  const PX = 104, PY = 24, PW = 150, PH = 90;

  // Números pixel 3x5 (la fuente del juego solo tiene letras)
  const DIGITS = {
    0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'],
    2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '###', '..#', '###'],
    4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'],
    6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '..#', '..#', '..#'],
    8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '###'],
    '%': ['#.#', '..#', '.#.', '#..', '#.#'],
  };

  THERAPY_GAMES.skin = {
    meta: {
      id: 'skin', order: 1, icon: '🩸',
      name: 'Skin Change Artotherapy', level: 'easy',
      desc: 'Pinta el cuadro de rojo en 8 segundos',
    },

    start(api) {
      const { ctx, W, H, canvas } = api;
      const { R, disc, ellipse, rrect, drawPixels, drawText, buildSprite, rand, seeded, mix, SPRITES, BASE_PAL } = api.helpers;
      const ov = api.makeOverlay();

      /* ---- sonido suave al pasar el pincel ---- */
      const AudioCtx = window.AudioContext || window.webkitAudioContext || null;
      let actx = null;
      let lastBrushSound = 0;
      function getAudio() {
        if (!AudioCtx) return null;
        if (!actx) actx = new AudioCtx();
        if (actx.state === 'suspended') {
          try { actx.resume(); } catch (_) {}
        }
        return actx;
      }
      function playBrushStroke() {
        const ac = getAudio();
        if (!ac) return;
        const now = ac.currentTime;
        if (now - lastBrushSound < 0.085) return;
        lastBrushSound = now;

        const dur = 0.075;
        const len = Math.max(1, Math.floor(ac.sampleRate * dur));
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        }

        const noise = ac.createBufferSource();
        noise.buffer = buf;

        const filter = ac.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1150 + Math.random() * 350, now);
        filter.Q.setValueAtTime(1.6, now);

        const gain = ac.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.08, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ac.destination);
        noise.start(now);
        noise.stop(now + dur + 0.01);
      }

      /* ---- personaje: túnica blanca + rostro rojo / rostro limpio ---- */
      const look = api.therapyLook;
      const rows = SPRITES[look.sprite].concat(['..F....F..']);
      const redImg = buildSprite(rows, { ...BASE_PAL, ...look.pal, S: CFG.redSkin, p: '#f1374a' }, false);
      const cleanImg = buildSprite(rows, { ...BASE_PAL, ...look.pal }, false);

      /* ---- lienzo de pintura (capa roja) ---- */
      const layer = document.createElement('canvas');
      layer.width = PW; layer.height = PH;
      const lg = layer.getContext('2d');
      let mask = new Uint8Array(PW * PH);
      let covered = 0;
      const total = PW * PH;

      function clearPaint() {
        lg.clearRect(0, 0, PW, PH);
        mask = new Uint8Array(PW * PH);
        covered = 0;
      }

      let stamp = 0;
      function stampAt(x, y) {
        const cx = Math.round(x - PX), cy = Math.round(y - PY), r = CFG.brush;
        lg.fillStyle = CFG.paint[stamp++ % CFG.paint.length];
        for (let dy = -r; dy <= r; dy++) {
          const yy = cy + dy;
          if (yy < 0 || yy >= PH) continue;
          const hw = Math.floor(Math.sqrt(r * r - dy * dy));
          const x0 = Math.max(0, cx - hw), x1 = Math.min(PW - 1, cx + hw);
          if (x1 < x0) continue;
          lg.fillRect(x0, yy, x1 - x0 + 1, 1);
          for (let xx = x0; xx <= x1; xx++) {
            const i = yy * PW + xx;
            if (!mask[i]) { mask[i] = 1; covered++; }
          }
        }
      }

      function stroke(a, b) {
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const steps = Math.max(1, Math.ceil(dist / 2));
        for (let i = 1; i <= steps; i++) stampAt(a.x + (b.x - a.x) * i / steps, a.y + (b.y - a.y) * i / steps);
      }

      /* ---- estado ---- */
      const S = {
        phase: 'intro',      // intro → paint → (fail → paint) | rejuv
        timer: CFG.seconds * 60, started: false,
        down: false, mx: -99, my: -99, last: null,
        ct: 0, flash: 0,
      };

      function begin() {
        getAudio();
        clearPaint();
        Object.assign(S, { phase: 'paint', timer: CFG.seconds * 60, started: false, down: false, last: null, ct: 0, flash: 0 });
        ov.hide();
      }

      ov.show(
        '<div class="s-icon">🎨</div><h3>Artotherapy</h3>' +
        '<p> Libera tu espíritupintando el cuadro <b>completamente de rojo</b>.</p>' +
        '<p>Mantén presionado y arrastra el pincel. Tienes <b>' + CFG.seconds + ' segundos.</b></p>' +
        '<p class="hint"> Tocapara empezar</p>', begin);

      const skinMusic = api.soundSkin || window.soundSkin || null;
      if (skinMusic && !skinMusic.muted) {
        skinMusic.currentTime = 0;
        skinMusic.play().catch(() => {});
      }

      /* ---- entrada ---- */
      const onDown = e => {
        getAudio();
        const p = api.toLogical(e);
        S.mx = p.x; S.my = p.y;
        if (S.phase !== 'paint') return;
        S.down = true; S.last = p;
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        paintTo(p, p);
      };
      const onMove = e => {
        const p = api.toLogical(e);
        S.mx = p.x; S.my = p.y;
        if (S.phase === 'paint' && S.down) { paintTo(S.last || p, p); S.last = p; }
      };
      const onUp = () => { S.down = false; S.last = null; };
      const onKey = e => {
        if (S.phase === 'intro' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); begin(); }
      };
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('keydown', onKey);
      canvas.style.cursor = 'none';

      function paintTo(a, b) {
        const before = covered;
        stroke(a, b);
        if (covered > before) {
          S.started = true;   // el reloj parte con la primera pincelada
          playBrushStroke();
        }
      }

      /* ---- lógica ---- */
      function fail() {
        S.phase = 'fail'; S.down = false; S.ct = 0;
        ov.show('<div class="s-icon">⏰</div><h3>¡Se acabó el tiempo!</h3>' +
          '<p>El cuadro no quedó completamente rojo. Vuelves a empezar…</p>');
      }

      function win() {
        S.phase = 'rejuv'; S.ct = 0; S.down = false;
        // se completa el cuadro por si faltaron píxeles del borde
        lg.fillStyle = CFG.paint[0]; lg.fillRect(0, 0, PW, PH);
      }

      function update() {
        if (S.phase === 'paint') {
          if (S.started) S.timer--;
          if (covered / total >= CFG.need) { win(); return; }
          if (S.timer <= 0) fail();
        } else if (S.phase === 'fail') {
          if (++S.ct === 100) begin();
        } else if (S.phase === 'rejuv') {
          S.ct++;
          if (S.ct === 40) S.flash = 1;
          S.flash = Math.max(0, S.flash - 0.025);
          if (S.ct === 150) {
            ov.el.style.top = '14%';
            ov.show('<h3>¡Cambio de piel!</h3><p>' + api.character.name + ' quedó como nuevo✨</p>');
          }
          if (S.ct === 290) api.win();
        }
      }

      /* ---- dibujo ---- */
      function num(str, x, y, color, s = 1) {
        let cx = x;
        for (const ch of String(str)) { if (DIGITS[ch]) drawPixels(DIGITS[ch], cx, y, color, s); cx += 4 * s; }
      }

      function sparkle(x, y, size, color) {
        R(x, y - size, 1, size * 2 + 1, color);
        R(x - size, y, size * 2 + 1, 1, color);
        if (size > 2) { R(x - 1, y - 1, 3, 3, '#ffffff'); }
      }

      function drawStudio() {
        // pared blanca con sensación envolvente de habitación redonda
        for (let y = 0; y < 140; y++) {
          const base = mix('#ffffff', '#edf1f7', y / 140);
          R(0, y, W, 1, base);
          // sombreado lateral curvo para sugerir forma redonda
          for (let x = 0; x < 44; x++) {
            const k = (1 - x / 44) * (0.28 + 0.25 * Math.sin((y / 140) * Math.PI));
            if (k > 0.04) {
              ctx.globalAlpha = k;
              R(x, y, 1, 1, '#c8d1de');
              R(W - 1 - x, y, 1, 1, '#c8d1de');
              ctx.globalAlpha = 1;
            }
          }
        }

        // cortina blanca tipo visillo hasta el suelo (sin ventana)
        const cxCurt = 276, cwCurt = 34, topCurt = 18, botCurt = 148;
        R(cxCurt - 3, topCurt - 2, cwCurt + 6, 2, '#b8c2d0'); // barra
        for (let y = topCurt; y < botCurt; y++) {
          const t = (y - topCurt) / (botCurt - topCurt);
          const w = Math.round(cwCurt + Math.sin(t * Math.PI * 0.7) * 4);
          for (let dx = 0; dx < w; dx++) {
            const fold = Math.sin((dx / w) * Math.PI * 5 + t * 0.8);
            const col = fold > 0.35 ? '#ffffff' : fold < -0.35 ? '#d7dee8' : '#eef2f7';
            ctx.globalAlpha = 0.78;
            R(cxCurt + dx, y, 1, 1, col);
          }
        }
        ctx.globalAlpha = 1;

        // cuadro con logo FS en la pared
        const fx = 10, fy = 22, fw = 26, fh = 32;
        R(fx, fy, fw, fh, '#505050');
        R(fx + 2, fy + 2, fw - 4, fh - 4, '#ffffff');
        drawPixels(FS, 14, 35, "#505050");

        // suelo gris claro con borde y línea azul oscuro en forma de habitación redonda
        for (let y = 136; y < H; y++) {
          const curveOffset = Math.round(Math.sin(((y - 136) / (H - 136)) * Math.PI * 0.65) * 14);
          const xStart = -curveOffset;
          const span = W + curveOffset * 2;
          R(xStart, y, span, 1, mix('#d5dae2', '#bfc7d4', (y - 136) / (H - 136)));
        }
        // arco superior del suelo (pared-suelo redondo)
        for (let x = 0; x < W; x++) {
          const nx = (x / W) * 2 - 1; // -1 a 1
          const yArc = Math.round(142 - nx * nx * 6);
          R(x, yArc, 1, 2, '#8fa0b8');
        }
        // línea azul oscuro siguiendo la forma redonda del piso
        for (let x = 0; x < W; x++) {
          const nx = (x / W) * 2 - 1;
          const yBlue = Math.round(158 - nx * nx * 10);
          R(x, yBlue, 1, 2, '#16294a');
        }
      }

      function drawEasel() {
        // patas
        R(PX + 14, PY + PH, 4, 60, '#8f5f3b'); R(PX + PW - 18, PY + PH, 4, 60, '#8f5f3b');
        R(PX + PW / 2 - 2, PY + PH, 4, 52, '#7a4f30');
        R(PX + 8, PY + PH + 30, PW - 16, 4, '#a8744b');
        // marco y fondo
        R(PX - 6, PY - 6, PW + 12, PH + 12, '#8f5f3b');
        R(PX - 5, PY - 5, PW + 10, 1, '#b98a5e');
        R(PX - 3, PY - 3, PW + 6, PH + 6, '#6b4630');
        R(PX, PY, PW, PH, '#fbf9f3');
        // trama de lienzo
        for (let x = PX; x < PX + PW; x += 6) R(x, PY, 1, PH, '#f1ede2');
        // pintura
        ctx.drawImage(layer, PX, PY);
        if (S.phase === 'paint' && S.started) {
          // borde mojado
          ctx.globalAlpha = 0.08;
          R(PX, PY, PW, 2, '#ffffff');
          ctx.globalAlpha = 1;
        }
      }

      function drawTable() {
        R(262, 112, 50, 6, '#a8744b'); R(262, 112, 50, 1, '#c89a6c');
        R(266, 118, 4, 42, '#8f5f3b'); R(304, 118, 4, 42, '#8f5f3b');
        // pote de pintura roja
        R(276, 100, 14, 12, '#e8e1d2'); R(276, 100, 14, 2, '#fff');
        ellipse(283, 100, 7, 2, '#cd1326');
        ellipse(283, 99, 5, 1, 'rgb(249, 80, 80)');
        R(296, 104, 8, 8, '#d8d0bf'); R(297, 102, 6, 3, '#4f8a55');
        // paleta
        ellipse(286, 135, 10, 4, '#d9b88c');
        disc(281, 135, 2, '#cd1326'); disc(287, 134, 2, '#f2c53d'); disc(292, 136, 2, '#3c6fd1');
      }

      function drawHero() {
        const cx = 58, fy = 154;
        const sc = 5;
        const t = S.phase === 'rejuv' ? S.ct : 0;
        const bob = S.phase === 'paint' && S.down ? Math.round(Math.sin(performance.now() / 90)) : 0;
        ctx.globalAlpha = 0.22; ellipse(cx, fy, 26, 4, '#000'); ctx.globalAlpha = 1;
        const x = cx - 6 * sc, y = fy - 17 * sc + bob * 2;
        ctx.drawImage(redImg, x, y, 12 * sc, 18 * sc);
        if (S.phase === 'rejuv') {
          // el rojo se va y aparece el rostro limpio
          const k = Math.max(0, Math.min(1, (t - 40) / 70));
          ctx.globalAlpha = k;
          ctx.drawImage(cleanImg, x, y, 12 * sc, 18 * sc);
          ctx.globalAlpha = 1;
          if (k >= 1) {
            for (let i = 0; i < 9; i++) {
              const ph = (t / 26 + i * 0.29) % 1;
              const px = Math.round(cx + Math.sin(i * 2.3) * 36);
              const py = Math.round(fy - 88 + Math.cos(i * 1.9) * 34 - ph * 8);
              ctx.globalAlpha = Math.sin(ph * Math.PI);
              sparkle(px, py, i % 3 === 0 ? 4 : 2, i % 2 ? '#fff6b0' : '#ffd1f0');
            }
            ctx.globalAlpha = 1;
            // brillo suave sobre la cara
            ctx.globalAlpha = 0.18 + Math.sin(t / 8) * 0.06;
            disc(cx, fy - 54, 14, '#fff6d8');
            ctx.globalAlpha = 1;
          }
        }
      }

      function drawBrush() {
        if (S.mx < 0 || S.phase === 'rejuv') return;
        const x = Math.round(S.mx), y = Math.round(S.my);
        ctx.globalAlpha = 0.35;
        // contorno del pincel
        for (let a = 0; a < 24; a++) R(x + Math.round(Math.cos(a / 24 * 6.283) * CFG.brush), y + Math.round(Math.sin(a / 24 * 6.283) * CFG.brush), 1, 1, '#ffffff');
        ctx.globalAlpha = 1;
        for (let i = 0; i < 14; i++) R(x + 2 + i, y - 2 - i, 2, 2, i < 3 ? '#c9c9c9' : '#b07a4f');
        R(x - 1, y - 1, 3, 3, '#c71f1f');
      }

      function drawHUD() {
        const left = S.timer / (CFG.seconds * 60);
        const secs = Math.max(0, Math.ceil(S.timer / 60));
        const bx = 104, by = 8, bw = 150, bh = 8;
        R(bx - 2, by - 2, bw + 4, bh + 4, '#3a3146');
        R(bx, by, bw, bh, '#fff8ec');
        const danger = left < 0.3;
        const col = danger && Math.floor(S.timer / 8) % 2 ? '#ff6b6b' : danger ? '#d62828' : '#e8a04a';
        R(bx, by, Math.round(bw * left), bh, col);
        num(secs < 10 ? '0' + secs : secs, bx - 22, by - 1, '#3a3146', 2);
        const pct = Math.min(100, Math.floor(covered / total * 100));
        if (S.started || S.phase !== 'paint') num(pct + '%', PX + PW / 2 - 8, PY + PH + 10, '#6b4630', 2);
        else drawText('PINTA PARA EMPEZAR', PX + PW / 2 - 36, PY + PH + 11, '#8a5f3e');
      }

      function drawFail() {
        // el cuadro se desvanece mientras vuelve a empezar
        ctx.globalAlpha = 0.25; R(0, 0, W, H, '#ffffff'); ctx.globalAlpha = 1;
      }

      return {
        state: S,
        update,
        draw() {
          drawStudio();
          drawEasel();
          drawTable();
          drawHero();
          if (S.phase !== 'intro') drawHUD();
          if (S.phase === 'fail') drawFail();
          if (S.flash > 0) { ctx.globalAlpha = S.flash * 0.8; R(0, 0, W, H, '#ffffff'); ctx.globalAlpha = 1; }
          drawBrush();
        },
        destroy() {
          canvas.removeEventListener('pointerdown', onDown);
          canvas.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('keydown', onKey);
          canvas.style.cursor = '';
          ov.remove();
        },
      };
    },
  };
})();
