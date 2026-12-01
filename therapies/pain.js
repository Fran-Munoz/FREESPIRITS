'use strict';
/* =========================================================
   TERAPIA 3 — PAIN ENDURENCE MENTHORING
   El personaje elegido (ropa negra, pelo del look "therapy")
   se abofetea con el personaje NO elegido (ropa blanca).
   Gana quien dé más bofetadas en 20 segundos.

   Controles:  → flecha derecha = dar bofetada
               ← flecha izquierda = esquivar
   (en celular: toca la mitad derecha para pegar y la izquierda
    para esquivar)

   Sala simple y redonda: piso azul, paredes blancas y
   guardapolvo azul marino.

   Este archivo es independiente: edítalo sin tocar game.js.
   ========================================================= */
(function () {

  /* ---------- AJUSTES (cámbialos libremente) ---------- */
  const CFG = {
    seconds: 20,        // duración del combate
    // --- tú ---
    windup: 7,          // pasos entre apretar → y que la mano llegue
    swingDur: 20,       // lo que dura el golpe completo (recuperación incluida)
    dodge: 15,          // pasos que dura la esquiva (eres intocable)
    dodgeCd: 16,        // espera antes de poder esquivar otra vez
    missPenalty: 15,    // pasos extra de recuperación si tu bofetada es esquivada
    // --- rival (controlado por el juego) ---
    aiWindup: 22,       // pasos que tarda en pegar (más alto = más fácil esquivar)
    aiSwingDur: 26,
    aiGapMin: 8,       // pausa mínima entre sus ataques
    aiGapMax: 33,       // pausa máxima entre sus ataques
    aiDodge: 0.8,      // probabilidad de que esquive tu bofetada (0 a 1)
    // --- ropa del jugador elegido ---
    blackSuit: { W: '#1d1d24', w: '#0e0e13', B: '#6c6c72' },
  };

  const FY = 162;         // línea de pies de los dos personajes
  const SC = 5;           // escala de los personajes
  const PLAYER_X = 112, RIVAL_X = 208;

  // Números pixel 3x5 (la fuente del juego solo tiene letras)
  const DIGITS = {
    0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'],
    2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '###', '..#', '###'],
    4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'],
    6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '..#', '..#', '..#'],
    8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '###'],
  };
  const FEET = '..F....F..';
  const MARK = ['#####', '.###.', '..#..'];
  const HIT_WORDS = ['PLAF', 'PAF', 'ZAS', 'PUM'];

  THERAPY_GAMES.pain = {
    meta: {
      id: 'pain', order: 2, icon: '✋',
      name: 'Pain endurence menthoring', level: 'medium',
      desc: 'Abofetéate con tu rival',
    },

    start(api) {
      const { ctx, W, H, canvas } = api;
      const { R, disc, ellipse, drawPixels, buildSprite, rand, mix, FONT, SPRITES, BASE_PAL, OUTLINE } = api.helpers;
      const ov = api.makeOverlay();

      const meLook = api.therapyLook;      // el elegido
      const rivalLook = api.rivalLook;     // el que NO se eligió
      const myName = api.character.name;
      const rivalName = rivalLook.name;

      /* ---- sonidos de bofetadas (dar vs recibir) ---- */
      const AudioCtx = window.AudioContext || window.webkitAudioContext || null;
      let actx = null;
      function getAudio() {
        if (!AudioCtx) return null;
        if (!actx || actx.state === 'closed') actx = new AudioCtx();
        if (actx.state === 'suspended') actx.resume().catch(() => {});
        return actx;
      }
   function playGiveSlap() {
        const ac = getAudio();
        if (!ac) return;
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.11);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.28, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.13);
      }
      function playTakeSlap() {
        const ac = getAudio();
        if (!ac) return;
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(250, now);
        osc.frequency.exponentialRampToValueAtTime(85, now + 0.17);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.26, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.2);
      }
      function playMyDodge() {
        const ac = getAudio();
        if (!ac) return;
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.11);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.13);
      }

      function playRivalDodge() {
        const ac = getAudio();
        if (!ac) return;
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(380, now + 0.045);
        osc.frequency.exponentialRampToValueAtTime(175, now + 0.11);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.16, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.13);
      }

      /* ---- sprites: el elegido de negro, el rival de blanco ---- */
      const mkSprite = (lk, suit, flip) => buildSprite(
        SPRITES[lk.sprite].concat([FEET]), { ...BASE_PAL, ...lk.pal, ...suit }, flip);
      const meImg = mkSprite(meLook, CFG.blackSuit, false);
      const rivalImg = mkSprite(rivalLook, {}, true);

      /* ---- sala redonda (se dibuja una sola vez) ---- */
      const floorLine = x => 126 + Math.round(9 * (1 - ((x - 160) / 160) ** 2));
      const room = document.createElement('canvas');
      room.width = W; room.height = H;
      (function paintRoom() {
        const g = room.getContext('2d');
        const fr = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
        for (let x = 0; x < W; x++) {
          const r2 = ((x - 160) / 160) ** 2;
          const f = floorLine(x);
          const yc = 6 + Math.round(13 * r2);                       // techo curvo
          fr(x, 0, 1, yc, mix('#eef1f8', '#c9d0e2', r2));
          fr(x, yc, 1, 1, '#aeb7cf');
          fr(x, yc + 1, 1, f - 10 - yc - 1, mix('#ffffff', '#b8c1d6', Math.min(1, r2 * 0.95)));  // pared blanca
          fr(x, f - 10, 1, 10, '#1b2a5e');                           // guardapolvo azul marino
          fr(x, f - 10, 1, 1, '#33489a');
          fr(x, f - 1, 1, 1, '#101a3d');
          for (let y = f; y < H; y++) {                              // piso azul
            const t = (y - f) / (H - f);
            fr(x, y, 1, 1, mix('#5a95ec', '#2d63c0', Math.min(1, t * 0.55 + r2 * 0.5)));
          }
        }
        // juntas verticales de las paredes (se juntan hacia los lados: se ve redonda)
        for (let k = -4; k <= 4; k++) {
          const x = Math.round(160 + 190 * Math.sin(k * 0.32));
          const r2 = ((x - 160) / 160) ** 2;
          g.globalAlpha = 0.16;
          fr(x, 6 + Math.round(13 * r2) + 1, 1, floorLine(x) - 18 - Math.round(13 * r2), '#7d8aab');
        }
        // aros del piso
        g.globalAlpha = 0.28;
        g.fillStyle = '#9cc4ff';
        [150, 100, 52].forEach(rx => {
          for (let a = 0; a < 360; a += 1.5) {
            const px = Math.round(160 + Math.cos(a * Math.PI / 180) * rx);
            const py = Math.round(168 + Math.sin(a * Math.PI / 180) * rx * 0.2);
            if (py > floorLine(px) + 1 && py < H) g.fillRect(px, py, 1, 1);
          }
        });
        // foco redondo en el techo y brillo en el piso
        g.globalAlpha = 1;
        const ell = (cx, cy, rx, ry, c, a) => {
          g.globalAlpha = a; g.fillStyle = c;
          for (let y = -ry; y <= ry; y++) {
            const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.5)) ** 2)));
            if (hw > 0) g.fillRect(cx - hw, cy + y, hw * 2, 1);
          }
        };
        ell(160, 1, 54, 6, '#ffffff', 1);
        ell(160, 4, 70, 8, '#fff7d6', 0.25);
        ell(160, 156, 95, 16, '#a9ceff', 0.22);
        g.globalAlpha = 1;
      })();

      /* ---- texto pixel (letras del juego + números propios) ---- */
      const glyph = ch => FONT[ch] || DIGITS[ch];
      function txt(str, x, y, color, s = 1, outline = OUTLINE) {
        let cx = x;
        for (const ch of String(str).toUpperCase()) {
          const m = glyph(ch);
          if (m) drawPixels(m, cx, y, color, s, outline);
          cx += 4 * s;
        }
      }
      const txtW = (str, s) => String(str).length * 4 * s - s;

      /* ---- luchadores ---- */
      const mkFighter = (x, dir, img, who) => ({
        x, dir, img, who, state: 'idle', t: 0, windDur: 0, swingDur: 0,
        flinch: 0, dodgeCd: 0, slaps: 0, got: 0, dodges: 0, hitNow: false, nextAtk: 0, pendingDodge: 0,
      });
      const P = mkFighter(PLAYER_X, 1, meImg, 'me');
      const Rv = mkFighter(RIVAL_X, -1, rivalImg, 'rival');

      const S = {
        phase: 'intro',       // intro → count → fight → end
        ct: 0, timer: CFG.seconds * 60, shake: 0, parts: [], words: [], endT: 0, result: '',
      };
      let flash = 0;

      function resetFighter(f) {
        Object.assign(f, { state: 'idle', t: 0, flinch: 0, dodgeCd: 0, slaps: 0, got: 0, dodges: 0, hitNow: false, pendingDodge: 0 });
      }

      function begin() {
        getAudio();
        resetFighter(P); resetFighter(Rv);
        Rv.nextAtk = 50;
        Object.assign(S, { phase: 'count', ct: 0, timer: CFG.seconds * 60, shake: 0, parts: [], words: [], endT: 0, result: '' });
        ov.el.style.top = '';
        ov.hide();
      }

      ov.show(
        '<div class="s-icon">✋</div><h3>Pain endurence menthoring</h3>' +
        '<p>Abofetéate con <b>' + rivalName + '</b> durante <b>' + CFG.seconds + ' segundos</b></p>' +
        '<p>Gana quien dé más bofetadas.</p>' +
        '<p><b>→ derecha</b>: dar bofetada</p>' +
        '<p><b>← izquierda</b>: esquivar</p>' +
        '<p class="hint">En celular: toca la mitad derecha para pegar y la izquierda para esquivar.</p>' +
        '<p>Haz clic para empezar</p>', begin);

      // música de la terapia (si agregas sounds/pain.wav y game.js la entrega)
      const music = api.soundPain || null;
      if (music && !music.muted) {
        music.currentTime = 0;
        music.play().catch(() => {});
      }

      /* ---- acciones ---- */
      function startSlap(f, windup, swing) {
        f.state = 'windup'; f.t = 0; f.windDur = windup; f.swingDur = swing; f.hitNow = false;
      }
      function startDodge(f) { f.state = 'dodge'; f.t = 0; }

      function playerSlap() { if (S.phase === 'fight' && P.state === 'idle') startSlap(P, CFG.windup, CFG.swingDur); }
      function playerDodge() { if (S.phase === 'fight' && P.state === 'idle' && P.dodgeCd === 0) startDodge(P); }

      function pop(x, y, word, color) { S.words.push({ x, y, word, color, life: 30 }); }
      function sparks(x, y, colors, n) {
        for (let i = 0; i < n; i++) {
          S.parts.push({ x, y, vx: rand(-2, 2), vy: rand(-2.2, 0.4), life: rand(14, 26), max: 26, c: colors[i % colors.length] });
        }
      }

      // Se resuelve cuando la mano llega a la cara
     function resolve(a, b) {
        const hx = b.x - a.dir * 17, hy = FY - 57;
        if (b.state === 'dodge') {
          if (b.who === 'me') playMyDodge();
          else playRivalDodge();
          a.hitNow = false;
          a.swingDur += CFG.missPenalty;      // la que falla se recupera más lento
          b.dodges++;
          pop(b.x, FY - 100, 'ESQUIVA', '#bfe6ff');
          sparks(hx, hy, ['#ffffff', '#bfe6ff'], 6);
        } else {
          a.hitNow = true; a.slaps++; b.got++; b.flinch = 16;
          if (a.who === 'me') playGiveSlap();
          else playTakeSlap();
          S.shake = 6; flash = 0.35;
          pop(b.x, FY - 100, HIT_WORDS[Math.floor(rand(0, HIT_WORDS.length))], '#ffd34d');
          sparks(hx, hy, ['#ffd34d', '#ffffff', '#ff7a7a'], 14);
        }
      }

      function stepFighter(f, o) {
        f.t++;
        if (f.flinch > 0) f.flinch--;
        if (f.dodgeCd > 0 && f.state !== 'dodge') f.dodgeCd--;
        if (f.state === 'windup' && f.t >= f.windDur) { resolve(f, o); f.state = 'swing'; f.t = 0; }
        else if (f.state === 'swing' && f.t >= f.swingDur) { f.state = 'idle'; f.t = 0; }
        else if (f.state === 'dodge' && f.t >= CFG.dodge) { f.state = 'idle'; f.t = 0; f.dodgeCd = CFG.dodgeCd; }
      }

      function aiStep() {
        // reacciona cuando empiezas tu bofetada
        if (P.state === 'windup' && P.t === 1 && Rv.state === 'idle' && Rv.dodgeCd === 0 && Math.random() < CFG.aiDodge) {
          Rv.pendingDodge = 3;
        }
        if (Rv.pendingDodge > 0 && --Rv.pendingDodge === 0 && Rv.state === 'idle') startDodge(Rv);
        // ataca cada cierto tiempo
        if (Rv.state === 'idle') {
          if (--Rv.nextAtk <= 0) {
            startSlap(Rv, CFG.aiWindup, CFG.aiSwingDur);
            Rv.nextAtk = rand(CFG.aiGapMin, CFG.aiGapMax);
          }
        }
      }

      function finish() {
        S.phase = 'end'; S.endT = 0;
        P.state = Rv.state = 'idle';
        const a = P.slaps, b = Rv.slaps;
        S.result = a > b ? 'win' : a < b ? 'lose' : 'tie';
        ov.el.style.top = '22%';
        if (S.result === 'win') {
          ov.show('<div class="s-icon">🏆</div><h3>¡Ganaste!</h3>' +
            '<p>Diste <b>' + a + '</b> bofetadas y recibiste <b>' + b + '</b>.</p>' +
            '<p>Tu resistencia al dolor es admirable ✨</p>');
        } else {
          const title = S.result === 'lose' ? '¡Perdiste!' : '¡Empate!';
          const msg = S.result === 'lose'
            ? '<p>' + rivalName + ' te ganó <b>' + b + ' a ' + a + '</b>.</p>'
            : '<p>Quedaron <b>' + a + ' a ' + b + '</b>. Hay que desempatar.</p>';
          ov.show('<div class="s-icon">🤕</div><h3>' + title + '</h3>' + msg +
            '<p class="hint">Haz clic o presiona una tecla para reintentar</p>', begin);
        }
      }

      /* ---- entrada ---- */
      const onKey = e => {
        const k = e.key;
        const right = k === 'ArrowRight' || k === 'd' || k === 'D';
        const left = k === 'ArrowLeft' || k === 'a' || k === 'A';
        if (right || left || k === ' ' || k === 'Enter') e.preventDefault();
        if (S.phase === 'intro' || (S.phase === 'end' && S.result !== 'win')) {
          if (right || left || k === ' ' || k === 'Enter') begin();
          return;
        }
        if (e.repeat) return;
        getAudio();
        if (right) playerSlap();
        if (left) playerDodge();
      };
      const onDown = e => {
        if (S.phase !== 'fight') return;
        getAudio();
        const p = api.toLogical(e);
        if (p.x >= W / 2) playerSlap(); else playerDodge();
      };
      window.addEventListener('keydown', onKey);
      canvas.addEventListener('pointerdown', onDown);

      /* ---- lógica por paso ---- */
      function update() {
        S.parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.1; p.life--; });
        S.parts = S.parts.filter(p => p.life > 0);
        S.words.forEach(w => { w.y -= 0.6; w.life--; });
        S.words = S.words.filter(w => w.life > 0);
        if (S.shake > 0) S.shake--;
        flash = Math.max(0, flash - 0.05);

        if (S.phase === 'count') {
          if (++S.ct >= 195) { S.phase = 'fight'; }
        } else if (S.phase === 'fight') {
          aiStep();
          stepFighter(P, Rv);
          stepFighter(Rv, P);
          if (--S.timer <= 0) finish();
        } else if (S.phase === 'end') {
          S.endT++;
          stepFighter(P, Rv); stepFighter(Rv, P);
          if (S.result === 'win' && S.endT === 170) api.win();
        }
      }

      /* ---- dibujo ---- */
      const lerp = (a, b, k) => a + (b - a) * k;
      const lerpP = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) });
      const ease = k => k * k * (3 - 2 * k);

      function offsetOf(f) {
        let ox = 0, oy = 0;
        if (f.state === 'dodge') {
          const k = Math.sin(Math.PI * Math.min(1, f.t / CFG.dodge));
          ox -= f.dir * 17 * k; oy += 3 * k;
        }
        if (f.flinch > 0) {
          const k = f.flinch / 16;
          ox -= f.dir * 8 * k; oy -= 2 * k;
        }
        if (f.state === 'swing' && f.t < 10) ox += f.dir * 3;
        return [Math.round(ox), Math.round(oy)];
      }

      function thickLine(x0, y0, x1, y1, w, c) {
        const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
        for (let i = 0; i <= n; i++) {
          R(Math.round(lerp(x0, x1, i / n) - w / 2), Math.round(lerp(y0, y1, i / n) - w / 2), w, w, c);
        }
      }

      function handPos(f, o, ox, oy) {
        const rest = { x: f.x + f.dir * 27 + ox, y: FY - 27 + oy };
        const back = { x: f.x - f.dir * 8 + ox, y: FY - 86 + oy };
        const target = { x: o.x - f.dir * 17, y: FY - 57 };
        if (f.state === 'windup') return lerpP(rest, back, ease(Math.min(1, f.t / f.windDur)));
        if (f.state === 'swing') {
          const reach = f.hitNow ? target : { x: target.x + f.dir * 22, y: target.y + 6 };
          if (f.t < 6) return lerpP(back, reach, ease(f.t / 6));
          if (f.t < 10) return reach;
          return lerpP(reach, rest, ease(Math.min(1, (f.t - 10) / Math.max(1, f.swingDur - 10))));
        }
        return rest;
      }

      function drawFighter(f, o) {
        const [ox, oy] = offsetOf(f);
        ctx.globalAlpha = 0.25;
        ellipse(f.x, FY, 28, 4, '#0b1a3d');
        ctx.globalAlpha = 1;
        const left = f.x - 6 * SC + ox, top = FY - 17 * SC + oy;
        ctx.drawImage(f.img, left, top, 12 * SC, 18 * SC);

        // mejilla roja: crece con cada bofetada recibida
        if (f.got > 0) {
          ctx.globalAlpha = Math.min(0.85, 0.25 + f.got * 0.12);
          R(left + (f.dir > 0 ? 35 : 15), top + 30, 10, 10, '#cc0033');
          ctx.globalAlpha = 1;
        }

        // brazo y mano
        const hand = handPos(f, o, ox, oy);
        const sh = { x: f.x + f.dir * 22 + ox, y: FY - 40 + oy };
        const sleeve = f.who === 'me' ? CFG.blackSuit.W : '#ffffff';
        thickLine(sh.x, sh.y, hand.x, hand.y, 9, OUTLINE);
        thickLine(sh.x, sh.y, hand.x, hand.y, 6, sleeve);
        disc(Math.round(hand.x), Math.round(hand.y), 6, OUTLINE);
        disc(Math.round(hand.x), Math.round(hand.y), 5, '#f2c9a0');

        // estela del golpe
        if (f.state === 'swing' && f.t < 6) {
          ctx.globalAlpha = 0.5 * (1 - f.t / 6);
          thickLine(hand.x - f.dir * 14, hand.y - 8, hand.x, hand.y, 3, '#ffffff');
          ctx.globalAlpha = 1;
        }
      }

      function drawHUD() {
        // marcador del jugador (izquierda) y del rival (derecha)
        txt(myName, 8, 6, '#1b2a5e', 1, null);
        txt(P.slaps, 8, 15, '#ffd34d', 4);
        const rx = 270;
        txt(rivalName, rx - txtW(rivalName, 1), 6, '#1b2a5e', 1, null);
        txt(Rv.slaps, rx - txtW(Rv.slaps, 4), 15, '#ffffff', 4);
        // reloj
        const secs = Math.max(0, Math.ceil(S.timer / 60));
        const sw = txtW(secs, 4);
        txt(secs, 160 - sw / 2, 6, secs <= 3 && S.phase === 'fight' ? '#ff7a7a' : '#ffffff', 4);
        const bw = 80, left = S.timer / (CFG.seconds * 60);
        R(120 - 1, 30 - 1, bw + 2, 6, OUTLINE);
        R(120, 30, bw, 4, '#fff8ec');
        R(120, 30, Math.round(bw * left), 4, secs <= 3 ? '#e0323c' : '#ffd34d');
        // flecha: "tú"
        const b = Math.round(Math.sin(S.ct / 7 + performance.now() / 120));
        drawPixels(MARK, P.x - 2, FY - 100 + b, '#ffd34d', 1, OUTLINE);
      }

      function drawScene() {
        ctx.drawImage(room, 0, 0);
        const sx = S.shake > 0 ? Math.round(rand(-2, 2)) : 0;
        ctx.save();
        ctx.translate(sx, 0);
        drawFighter(P, Rv);
        drawFighter(Rv, P);
        S.parts.forEach(p => { ctx.globalAlpha = Math.max(0, p.life / p.max); R(p.x, p.y, 2, 2, p.c); });
        ctx.globalAlpha = 1;
        S.words.forEach(w => {
          ctx.globalAlpha = Math.min(1, w.life / 12);
          txt(w.word, Math.round(w.x - txtW(w.word, 2) / 2), Math.round(w.y), w.color, 2);
        });
        ctx.globalAlpha = 1;
        ctx.restore();
        if (flash > 0) { ctx.globalAlpha = flash * 0.4; R(0, 0, W, H, '#ffffff'); ctx.globalAlpha = 1; }
      }

      function drawCount() {
        const n = Math.floor(S.ct / 55);
        if (n < 3) {
          const d = String(3 - n);
          const k = (S.ct % 55) / 55;
          const s = 12 - Math.round(k * 3);
          const m = DIGITS[d];
          drawPixels(m, Math.round(160 - 1.5 * s), 66, '#ffd34d', s, OUTLINE);
        } else {
          const s = 4;
          txt('BOFETADAS', Math.round(160 - txtW('BOFETADAS', s) / 2), 72, '#ffd34d', s);
        }
      }

      return {
        state: S,
        fighters: { P, Rv },
        update,
        draw() {
          drawScene();
          if (S.phase !== 'intro') drawHUD();
          if (S.phase === 'count') drawCount();
        },
        destroy() {
          if (actx) { actx.close().catch(() => {}); actx = null; }
          window.removeEventListener('keydown', onKey);
          canvas.removeEventListener('pointerdown', onDown);
          ov.remove();
        },
      };
    },
  };
})();