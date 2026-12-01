"use strict";
/* =========================================================
   TERAPIA 2 — CRYO CEREBRAL REBIRTH
   Carrera de bebés: el personaje gatea con mameluco celeste,
   atrapa cosas de bebé, esquiva cosas de adulto (3 vidas).
   Al llenar la barra entra a la cámara de criogenia y sale
   caminando de pie con una toalla.

   Este archivo es independiente: edítalo sin tocar game.js.
   ========================================================= */
(function () {
  /* ---------- AJUSTES (cámbialos libremente) ---------- */
  const CFG = {
    lives: 3, // vidas
    itemsToWin: 10, // cosas de bebé para llenar la barra
    speedStart: 3, // velocidad inicial (px por paso)
    speedMax: 7.5, // velocidad cuando la barra está casi llena
    spawnMin: 30, // pasos mínimos entre objetos
    spawnMax: 55, // pasos máximos entre objetos
    adultChance: 1, // probabilidad de que salga algo de adulto
  };

  /* ---------- OBJETOS (dibujos pixel) ---------- */
  const ITEM_DEFS = {
    // ----- de bebé (suman a la barra) -----
    chupete: {
      good: true,
      pal: { r: "#f0609a", p: "#ffa6cc", w: "#fff1c9" },
      rows: [
        "..rrrr..",
        ".r....r.",
        ".r....r.",
        ".pppppp.",
        "pppppppp",
        ".pppppp.",
        "...ww...",
        "...ww...",
      ],
    },
    mamadera: {
      good: true,
      pal: {
        n: "#f6c7a0",
        c: "#f0609a",
        g: "#bfe3f5",
        m: "#ffffff",
        M: "#d6ecf7",
      },
      rows: [
        "..nn..",
        "..nn..",
        ".cccc.",
        "gmmmmg",
        "gmmmmg",
        "gMMMMg",
        "gmmmmg",
        "gMMMMg",
        "gmmmmg",
        "gggggg",
      ],
    },
    peluche: {
      good: true,
      pal: { b: "#c68a52", e: "#2b1d14", n: "#5a3a22", m: "#e8c79a" },
      rows: [
        ".bb...bb.",
        "bbbbbbbbb",
        "bbebbbebb",
        "bbmmnmmbb",
        ".bbbbbbb.",
        "..bbbbb..",
        ".bbbbbbb.",
        "bbbbbbbbb",
        ".bb...bb.",
        ".bb...bb.",
      ],
    },
    panal: {
      good: true,
      pal: { w: "#ffffff", t: "#6db7e0", x: "#c9d6e2" },
      rows: [
        "wwwwwwwwww",
        "wwwwwwwwww",
        "twwwwwwwwt",
        "wwwwwwwwww",
        ".wwwwwwww.",
        "..wwwwww..",
        "...xxxx...",
      ],
    },
    // ----- de adulto (quitan una vida) -----
    cerveza: {
      good: false,
      pal: { c: "#e8c23a", b: "#8a4f1c", w: "#f3e3b0", r: "#c8352b" },
      rows: [
        "..cc..",
        "..bb..",
        "..bb..",
        ".bbbb.",
        "bbbbbb",
        "bwwwwb",
        "bwrrwb",
        "bwwwwb",
        "bbbbbb",
        "bbbbbb",
        "bbbbbb",
      ],
    },
    cigarro: {
      good: false,
      smoke: true,
      pal: {
        o: "#e69a3d",
        w: "#ffffff",
        g: "#d8d8d8",
        r: "#ff5a2a",
        k: "#b3321a",
      },
      rows: ["oowwwwwwwwwrr", "oowwwwwwwwwrr", "oogggggggggkk"],
    },
    microfono: {
      good: false,
      pal: { m: "#a3a9b1", h: "#e1e5ea", r: "#d33a3a", d: "#2d2d33" },
      rows: [
        ".mmm.",
        "mhmmm",
        "mmmmm",
        ".mmm.",
        ".rrr.",
        "..d..",
        "..d..",
        "..d..",
        "..d..",
      ],
    },
  };
  const GOOD = Object.keys(ITEM_DEFS).filter((k) => ITEM_DEFS[k].good);
  const BAD = Object.keys(ITEM_DEFS).filter((k) => !ITEM_DEFS[k].good);

  /* ---------- BEBÉ GATEANDO (14 x 9, mira a la derecha) ----------
     H pelo · S piel · E ojo · B mameluco celeste · b sombra */
  const BABY_A = [
    ".........HH...",
    "........HHHHH.",
    "........HSSSSS",
    "........SSSESS",
    "..BBBBBBSSSSS.",
    ".BBBBBBBBBSS..",
    ".BBBBbbBBB....",
    "..BB..BB.SS...",
    "..SS..SS.SS...",
  ];
  const BABY_B = [
    ".........HH...",
    "........HHHHH.",
    "........HSSSSS",
    "........SSSESS",
    "..BBBBBBSSSSS.",
    ".BBBBBBBBBSS..",
    ".BBBBbbBBB....",
    ".BB....BBSS...",
    ".SS....SS.SS..",
  ];
  const FEET = ["..F....F..", "...F..F..."];
  const HEART = [
    ".##.##.",
    "#######",
    "#######",
    ".#####.",
    "..###..",
    "...#...",
  ];

  /* ---------- Cámara de criogenia (geometría) ---------- */
  const CX = 160,
    CT = 52,
    CB = 158,
    CW = 72;
  const X0 = CX - CW / 2,
    X1 = CX + CW / 2;
  const LIGHTS = [
    [34, 14, 6],
    [78, 7, 5],
    [126, 4, 5],
    [194, 4, 5],
    [242, 8, 5],
    [286, 14, 6],
    [104, 24, 3],
    [216, 24, 3],
    [160, 12, 4],
  ];

  THERAPY_GAMES.cryo = {
    meta: {
      id: "cryo",
      order: 2,
      icon: "🧊",
      name: "Cryo Cerebral Rebirth",
      level: "medium",
      desc: "Gateando hacia la cámara criogénica",
    },

    start(api) {
      const { ctx, W, H, canvas } = api;
      const {
        R,
        disc,
        ellipse,
        rrect,
        drawPixels,
        drawText,
        buildSprite,
        rand,
        seeded,
        mix,
        SPRITES,
        BASE_PAL,
      } = api.helpers;
      const ov = api.makeOverlay();

      const LANES = [122, 148, 174]; // línea de pies de cada carril
      const BX = 56; // posición horizontal del bebé

      /* ---- sonidos al agarrar objetos ---- */
      const AudioCtx = window.AudioContext || window.webkitAudioContext || null;
      let actx = null;
      function getAudio() {
        if (!AudioCtx) return null;
        if (!actx) actx = new AudioCtx();
        if (actx.state === "suspended") actx.resume().catch(() => {});
        return actx;
      }
      function playBabySparkle() {
        const ac = getAudio();
        if (!ac) return;
        const now = ac.currentTime;
        [920, 1380].forEach((freq, idx) => {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = "sine";
          const t0 = now + idx * 0.05;
          osc.frequency.setValueAtTime(freq, t0);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.exponentialRampToValueAtTime(0.08, t0 + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
          osc.connect(gain);
          gain.connect(ac.destination);
          osc.start(t0);
          osc.stop(t0 + 0.16);
        });
      }
      function playAdultError() {
        const ac = getAudio();
        if (!ac) return;
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.linearRampToValueAtTime(190, now + 0.16);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.22, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.2);
      }

      /* ---- sprites ---- */
      const hair = api.therapyLook.pal.H;
      const babyPal = {
        ...BASE_PAL,
        H: hair,
        S: "#f2c9a0",
        B: "#a9d6f5",
        b: "#86bde3",
        E: "#2d2430",
      };
      const babyFrames = [BABY_A, BABY_B].map((r) =>
        buildSprite(r, babyPal, false),
      );
      const itemImgs = {};
      Object.entries(ITEM_DEFS).forEach(([k, d]) => {
        itemImgs[k] = {
          img: buildSprite(d.rows, d.pal, false),
          w: d.rows[0].length + 2,
          h: d.rows.length + 2,
        };
      });
      const towelPal = {
        ...BASE_PAL,
        ...api.therapyLook.pal,
        W: "#8ec9e6",
        w: "#6aa9c9",
        B: "#ffffff",
      };
      const baseRows = SPRITES[api.therapyLook.sprite];
      const heroFrames = FEET.map((f) =>
        buildSprite(baseRows.concat([f]), towelPal, false),
      );
      const nurse = buildSprite(
        SPRITES.bun.concat([FEET[0]]),
        {
          ...BASE_PAL,
          H: "#6b4a3a",
          h: "#4a3226",
          L: "#8a6650",
          W: "#f2f2f2",
          w: "#cfcfcf",
          B: "#e0e0e0",
        },
        true,
      );

      const wallSpecks = (() => {
        const rnd = seeded(11),
          out = [];
        for (let i = 0; i < 220; i++)
          out.push([rnd() * W, rnd() * 112, rnd() < 0.5]);
        return out;
      })();

      /* ---- estado ---- */
      const S = {
        phase: "intro",
        lane: 1,
        babyY: LANES[1],
        bar: 0,
        lives: CFG.lives,
        items: [],
        parts: [],
        fog: [],
        spawn: 50,
        scroll: 0,
        speedNow: CFG.speedStart,
        invuln: 0,
        shake: 0,
        adultStreak: 0,
        anim: 0,
        ct: 0,
        doorOpen: 0,
        cold: 0,
        flash: 0,
        bx: -30,
        by: 168,
        hx: 160,
        hy: 150,
        heroOn: false,
        sparkle: 0,
      };

      function begin() {
        getAudio();
        Object.assign(S, {
          phase: "run",
          lane: 1,
          babyY: LANES[1],
          bar: 0,
          lives: CFG.lives,
          items: [],
          parts: [],
          spawn: 50,
          scroll: 0,
          speedNow: CFG.speedStart,
          invuln: 0,
          shake: 0,
          adultStreak: 0,
          flash: 0,
        });
        ov.hide();
      }

      ov.show(
        '<div class="s-icon">🍼</div><h3>Volver a Nacer (para nunca morir)</h3>' +
          "<p>Gatea y atrapa las cosas de <b>bebés</b> 🍼 🧸 hasta llenar la barra </p>" +
          "<p>Esquiva las tentaciones 🍺 🚬 🎤</p>" +
          "<p>¡Tienes 3 vidas!</p>" +
          '<p class="hint">Flechas ↑ ↓ o toca el carril · Toca para empezar</p>',
        begin,
      );

      const cryoMusic = api.soundCryo || window.soundCryo || null;
      if (cryoMusic && !cryoMusic.muted) {
        cryoMusic.currentTime = 0;
        cryoMusic.play().catch(() => {});
      }

      /* ---- entrada ---- */
      const laneAt = (p) => (p.y < 126 ? 0 : p.y < 152 ? 1 : 2);
      const onKey = (e) => {
        const k = e.key;
        const up = k === "ArrowUp" || k === "w" || k === "W";
        const down = k === "ArrowDown" || k === "s" || k === "S";
        if (up || down || k === " " || k === "Enter") e.preventDefault();
        if (S.phase === "intro" || S.phase === "lost") {
          if (up || down || k === " " || k === "Enter") begin();
          return;
        }
        if (S.phase !== "run") return;
        if (up) S.lane = Math.max(0, S.lane - 1);
        if (down) S.lane = Math.min(2, S.lane + 1);
      };
      const onDown = (e) => {
        if (S.phase === "run") {
          getAudio();
          S.lane = laneAt(api.toLogical(e));
        }
      };
      const onMove = (e) => {
        if (S.phase === "run" && e.buttons) S.lane = laneAt(api.toLogical(e));
      };
      window.addEventListener("keydown", onKey);
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);

      /* ---- lógica: carrera ---- */
      function burst(x, y, colors, n) {
        for (let i = 0; i < n; i++) {
          S.parts.push({
            x,
            y,
            vx: rand(-1.4, 1.4),
            vy: rand(-1.8, 0.2),
            life: rand(18, 34),
            max: 34,
            c: colors[i % colors.length],
          });
        }
      }

      function spawn() {
        const adult = Math.random() < CFG.adultChance && S.adultStreak < 2;
        const pool = adult ? BAD : GOOD;
        S.adultStreak = adult ? S.adultStreak + 1 : 0;
        S.items.push({
          key: pool[Math.floor(Math.random() * pool.length)],
          adult,
          lane: Math.floor(Math.random() * 3),
          x: W + 10,
          ph: rand(0, 6),
        });
        S.spawn = rand(CFG.spawnMin, CFG.spawnMax);
      }

      function lose() {
        S.phase = "lost";
        ov.show(
          '<div class="s-icon">😵</div><h3>¡Sin vidas!</h3>' +
            "<p>Los adultos te ganaron esta vez.</p>" +
            '<p class="hint">Haz clic o presiona una tecla para reintentar</p>',
          begin,
        );
      }

      function startChamber() {
        S.phase = "chamber";
        S.ct = 0;
        S.fog = [];
        S.parts = [];
        S.items = [];
        S.doorOpen = 0;
        S.cold = 0;
        S.flash = 0;
        S.heroOn = false;
        ov.hide();
      }

      function updateRun() {
        // sube poco a poco a medida que se llena la barra
        const target =
          CFG.speedStart +
          (CFG.speedMax - CFG.speedStart) * (S.bar / CFG.itemsToWin);
        S.speedNow = (S.speedNow || CFG.speedStart) * 0.97 + target * 0.03;
        const speed = S.speedNow;
        S.scroll += speed;
        S.anim += speed * 0.12;
        S.babyY += (LANES[S.lane] - S.babyY) * 0.28;
        if (--S.spawn <= 0) spawn();
        S.items.forEach((it) => {
          it.x -= speed;
        });

        for (const it of S.items) {
          const iw = itemImgs[it.key].w * 2;
          if (
            it.x < BX + 14 &&
            it.x + iw > BX - 14 &&
            Math.abs(S.babyY - LANES[it.lane]) < 13
          ) {
            it.hit = true;
            if (it.adult) {
              if (S.invuln <= 0) {
                playAdultError();
                S.lives--;
                S.invuln = 90;
                S.shake = 14;
                burst(BX, S.babyY - 10, ["#ff5a5a", "#ffb0b0", "#8a4f1c"], 14);
                if (S.lives <= 0) {
                  lose();
                  return;
                }
              }
            } else {
              playBabySparkle();
              S.bar++;
              burst(
                it.x + iw / 2,
                LANES[it.lane] - 10,
                ["#fff3a8", "#ffb6d3", "#bfe3f5", "#ffffff"],
                12,
              );
              if (S.bar >= CFG.itemsToWin) {
                startChamber();
                return;
              }
            }
          }
        }
        S.items = S.items.filter((it) => !it.hit && it.x > -30);
        if (S.invuln > 0) S.invuln--;
        if (S.shake > 0) S.shake--;
        S.parts.forEach((p) => {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.08;
          p.life--;
        });
        S.parts = S.parts.filter((p) => p.life > 0);
      }

      /* ---- lógica: escena de la cámara ---- */
      function updateChamber() {
        const t = ++S.ct;
        let d;
        if (t < 40) d = 0;
        else if (t < 70) d = (t - 40) / 30;
        else if (t < 125) d = 1;
        else if (t < 155) d = 1 - (t - 125) / 30;
        else if (t < 400) d = 0;
        else if (t < 430) d = (t - 400) / 30;
        else d = 1;
        S.doorOpen = d;

        // bebé: gatea hasta la puerta y entra
        if (t < 100) {
          S.bx = -24 + t * 1.84;
          S.by = 168;
          S.anim += 0.18;
        } else if (t < 125) {
          S.bx = 160;
          S.by = 168 - (t - 100) * 0.8;
          S.anim += 0.12;
        }

        // frío y niebla
        S.cold =
          t < 155
            ? 0
            : t < 400
              ? Math.min(1, (t - 155) / 120)
              : Math.max(0, 1 - (t - 400) / 60);
        if (t === 400) S.flash = 1;
        S.flash = Math.max(0, S.flash - 0.03);

        const rate =
          t < 155
            ? 0.1
            : t < 400
              ? 0.1 + 0.5 * Math.min(1, (t - 155) / 120)
              : t < 440
                ? 2.5
                : t < 520
                  ? 0.6
                  : 0.25;
        const burstNow = t >= 400 && t < 460;
        let n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
        while (n-- > 0) {
          S.fog.push(
            burstNow
              ? {
                  x: CX + rand(-24, 24),
                  y: rand(110, 150),
                  r: rand(8, 16),
                  vx: rand(-0.7, 0.7),
                  vy: rand(-0.2, 0.1),
                  life: 120,
                  max: 120,
                }
              : {
                  x: CX + rand(-34, 34),
                  y: CT + rand(0, 14),
                  r: rand(9, 17),
                  vx: rand(-0.2, 0.2),
                  vy: rand(-0.4, -0.1),
                  life: 130,
                  max: 130,
                },
          );
        }
        S.fog.forEach((f) => {
          f.x += f.vx;
          f.y += f.vy;
          f.r += 0.03;
          f.life--;
        });
        S.fog = S.fog.filter((f) => f.life > 0);

        // personaje renacido: sale caminando de pie con toalla
        if (t >= 410) S.heroOn = true;
        if (t >= 430 && t < 470) {
          S.hx = 160;
          S.hy = 150 + (t - 430) * 0.5;
        } else if (t >= 470 && t < 560) {
          S.hx = 160 + (t - 470) * 0.62;
          S.hy = 170;
        } else if (t >= 560) {
          S.hx = 160 + 90 * 0.62;
          S.hy = 170;
        }

        if (t === 560) {
          S.sparkle = 1;
          ov.el.style.top = "16%";
          ov.show(
            "<h3>¡Renacimiento completado!</h3><p>" +
              api.character.name +
              " salió como nuevo ✨</p>",
          );
        }
        if (t === 680) api.win();
      }

      /* ---- dibujo: carrera ---- */
      const PAST = ["#e3bccb", "#b9d3e6", "#e0d6a6", "#bfdcc4"];

      function drawNursery() {
        for (let y = 0; y < 96; y++)
          R(0, y, W, 1, mix("#aebfd0", "#c4d3e0", y / 96));
        const off = (S.scroll * 0.2) % 48;
        for (let i = -1; i < 8; i++) {
          const x = i * 48 - off;
          for (let row = 0; row < 2; row++) {
            const y = 16 + row * 38 + ((i + row) % 2) * 10;
            const sx = Math.round(x + 20);
            const col = (i + row) % 2 ? "#d8d0a0" : "#9fb8cf";
            R(sx, y - 2, 1, 5, col);
            R(sx - 2, y, 5, 1, col);
            R(x + 40, y + 6, 1, 5, "#d6e2ec");
            R(x + 38, y + 8, 5, 1, "#d6e2ec");
          }
        }
        R(0, 90, W, 8, "#9cc98d");
        R(0, 90, W, 1, "#b8e0aa");
        R(0, 97, W, 3, "#7aa86b");

        R(0, 100, W, H - 100, "#b9b3bd"); // tapa la franja de abajo
        const base = Math.floor(S.scroll / 26);
        const off2 = S.scroll % 26;
        for (let l = 0; l < 3; l++) {
          const top = 100 + l * 26;
          for (let c = -1; c < 14; c++) {
            const idx = c + base;
            const tx = Math.round(c * 26 - off2);
            R(tx, top, 26, 26, PAST[((idx % 4) + 4 + l) % 4]);
            R(tx, top, 26, 1, "rgba(255,255,255,.25)");
            R(tx, top, 1, 26, "rgba(255,255,255,.25)");
            R(tx, top + 25, 26, 1, "rgba(0,0,0,.05)");
            if ((idx + l) % 3 === 0) {
              drawText(
                String.fromCharCode(65 + ((((idx * 3 + l) % 26) + 26) % 26)),
                tx + 9,
                top + 8,
                "rgba(255,255,255,.55)",
                2,
              );
            }
          }
          if (l === S.lane) R(0, top, W, 26, "rgba(255,255,255,.18)");
        }
      }

      function drawItem(it) {
        const d = itemImgs[it.key];
        const y = LANES[it.lane];
        ctx.globalAlpha = 0.2;
        ellipse(Math.round(it.x + d.w), y, d.w, 2, "#000");
        ctx.globalAlpha = 1;
        const bob = ITEM_DEFS[it.key].good
          ? Math.round(Math.sin(S.scroll / 9 + it.ph) * 2)
          : 0;
        ctx.drawImage(
          d.img,
          Math.round(it.x),
          y - d.h * 2 + 2 + bob - 2,
          d.w * 2,
          d.h * 2,
        );
        if (ITEM_DEFS[it.key].good) {
          // brillito para que se note que se puede atrapar
          const a = 0.5 + Math.sin(S.scroll / 6 + it.ph) * 0.4;
          ctx.globalAlpha = Math.max(0, a);
          R(it.x + d.w * 2 - 2, y - d.h * 2 - 4 + bob, 2, 2, "#fff7b0");
          ctx.globalAlpha = 1;
        }
        if (ITEM_DEFS[it.key].smoke) {
          for (let i = 0; i < 3; i++) {
            const ph = (S.scroll / 20 + i / 3) % 1;
            ctx.globalAlpha = 0.5 * (1 - ph);
            disc(
              Math.round(it.x + d.w * 2 - 2 + Math.sin(ph * 6 + i) * 3),
              Math.round(y - 14 - ph * 16),
              2 + Math.round(ph * 2),
              "#e5e5e5",
            );
          }
          ctx.globalAlpha = 1;
        }
      }

      function drawBaby() {
        if (S.invuln > 0 && Math.floor(S.invuln / 4) % 2) return;
        const f = Math.floor(S.anim) % 2;
        ctx.globalAlpha = 0.22;
        ellipse(BX, Math.round(S.babyY), 16, 2, "#000");
        ctx.globalAlpha = 1;
        ctx.drawImage(
          babyFrames[f],
          BX - 16,
          Math.round(S.babyY) - 22 + 2 + (f ? -1 : 0),
          32,
          22,
        );
      }

      function drawHUD() {
        for (let i = 0; i < CFG.lives; i++) {
          drawPixels(
            HEART,
            8 + i * 11,
            6,
            i < S.lives ? "#ff5f8f" : "#d9d0d6",
            1,
            "#3a3146",
          );
        }
        const bx = 52,
          by = 6,
          bw = 150,
          bh = 9;
        R(bx - 2, by - 2, bw + 4, bh + 4, "#3a3146");
        R(bx, by, bw, bh, "#fff8ec");
        const fw = Math.round(bw * Math.min(1, S.bar / CFG.itemsToWin));
        for (let x = 0; x < fw; x++)
          R(bx + x, by, 1, bh, mix("#ffb6d3", "#9fd3f2", x / bw));
        R(bx, by, fw, 2, "rgba(255,255,255,.5)");
        for (let i = 1; i < CFG.itemsToWin; i++)
          R(
            bx + Math.round((bw * i) / CFG.itemsToWin),
            by,
            1,
            bh,
            "rgba(58,49,70,.25)",
          );
        drawText("BEBE", bx + bw + 8, by + 2, "#3a3146");
      }

      function drawRun() {
        const sx = S.shake > 0 ? Math.round(rand(-1, 1)) : 0;
        ctx.save();
        ctx.translate(sx, 0);
        drawNursery();
        // objetos y bebé ordenados por carril para que se tapen bien
        const drawables = S.items.map((it) => ({
          y: LANES[it.lane],
          f: () => drawItem(it),
        }));
        drawables.push({ y: S.babyY, f: drawBaby });
        drawables.sort((a, b) => a.y - b.y).forEach((d) => d.f());
        S.parts.forEach((p) => {
          ctx.globalAlpha = Math.max(0, p.life / p.max);
          R(p.x, p.y, 2, 2, p.c);
        });
        ctx.globalAlpha = 1;
        ctx.restore();
        if (S.shake > 0) {
          ctx.globalAlpha = 0.1 * (S.shake / 14);
          R(0, 0, W, H, "#ff2a2a");
          ctx.globalAlpha = 1;
        }
        drawHUD();
      }

      /* ---- dibujo: cámara de criogenia ---- */
      function fogDisc(f) {
        ctx.globalAlpha =
          0.17 *
          Math.min(1, f.life / 40) *
          Math.min(1, (f.max - f.life) / 15 + 0.3);
        disc(Math.round(f.x), Math.round(f.y), Math.round(f.r), "#dfe6ea");
        ctx.globalAlpha = 1;
      }

      function drawBabyAt(x, y) {
        const f = Math.floor(S.anim) % 2;
        ctx.globalAlpha = 0.25;
        ellipse(Math.round(x), Math.round(y), 16, 2, "#000");
        ctx.globalAlpha = 1;
        ctx.drawImage(
          babyFrames[f],
          Math.round(x) - 16,
          Math.round(y) - 20,
          32,
          22,
        );
      }

      function drawHeroAt(x, y) {
        const moving = S.ct >= 430 && S.ct < 560;
        const f = moving ? Math.floor(S.ct / 8) % 2 : 0;
        ctx.globalAlpha = 0.25;
        ellipse(Math.round(x), Math.round(y), 13, 2, "#000");
        ctx.globalAlpha = 1;
        const hop =
          S.ct > 560 ? -Math.round(Math.abs(Math.sin(S.ct / 9)) * 5) : 0;
        ctx.drawImage(
          heroFrames[f],
          Math.round(x) - 18,
          Math.round(y) - 51 + hop,
          36,
          54,
        );
      }

      function frostPanel(a, b) {
        if (b <= a) return;
        for (let xx = Math.round(a); xx < Math.round(b); xx++) {
          const t = Math.abs((xx - X0) / CW - 0.32);
          R(
            xx,
            CT,
            1,
            CB - CT,
            mix("#f7f9fa", "#bcc4c9", Math.min(1, t * 1.6)),
          );
        }
        if (S.cold > 0) {
          ctx.globalAlpha = S.cold * 0.3;
          R(a, CT, b - a, CB - CT, "#a0d2ff");
          ctx.globalAlpha = 1;
        }
        // bruma interior
        ctx.globalAlpha = 0.18;
        for (let y = CT + 6; y < CB - 4; y += 9)
          R(
            a,
            y + Math.round(Math.sin((S.ct + y) / 12) * 2),
            b - a,
            2,
            "#ffffff",
          );
        ctx.globalAlpha = 1;
      }

      function drawChamber() {
        // pared y panel inferior
        for (let y = 0; y < 112; y++)
          R(0, y, W, 1, mix("#2b2e32", "#50535a", y / 112));
        wallSpecks.forEach(([x, y, d]) =>
          R(x, y, 1, 1, d ? "rgba(255,255,255,.08)" : "rgba(0,0,0,.18)"),
        );
        for (let x = 27; x < W; x += 54) {
          R(x, 0, 1, 150, "rgba(0,0,0,.3)");
          R(x + 1, 0, 1, 112, "rgba(255,255,255,.05)");
        }
        R(0, 112, W, 38, "#4a392e");
        for (let x = 27; x < W; x += 54) R(x, 112, 1, 38, "rgba(0,0,0,.35)");
        R(0, 112, W, 2, "#6a5242");

        // techo curvo con focos empotrados
        for (let x = 0; x < W; x++) {
          const yb = 20 + Math.round(14 * (1 - ((x - 160) / 160) ** 2));
          R(x, 0, 1, yb, "#202225");
          R(x, yb, 1, 1, "#3b3e43");
        }
        const flick =
          S.ct > 200 && S.ct < 380 ? 0.92 + 0.08 * Math.sin(S.ct / 6) : 1;
        LIGHTS.forEach(([x, y, rx]) => {
          ctx.globalAlpha = 0.18 * flick;
          ellipse(x, y + 1, rx + 4, Math.round(rx / 2) + 2, "#cfe3ff");
          ctx.globalAlpha = flick;
          ellipse(x, y, rx, Math.max(1, Math.round(rx / 3)), "#ffffff");
          ctx.globalAlpha = 1;
        });
        // haz de luz sobre la cámara
        for (let y = 0; y < CT; y++) {
          const w = 18 + y * 0.9;
          ctx.globalAlpha = 0.09 * flick;
          R(CX - w / 2, y, w, 1, "#dcecff");
        }
        ctx.globalAlpha = 1;

        // piso y plataforma circular
        R(0, 150, W, 30, "#1d1f22");
        ellipse(CX, 166, 124, 16, "#a8a6a0");
        ellipse(CX, 165, 116, 13, "#d3d1cb");
        ellipse(CX, 164, 104, 10, "#e8e6e0");

        // técnica con equipo
        R(250, 128, 20, 11, "#d8d8d8");
        R(252, 130, 16, 7, "#202225");
        R(255, 133, 8, 1, "#7fd0ff");
        R(259, 139, 2, 22, "#c8c8c8");
        R(253, 161, 14, 2, "#9a9a9a");
        ctx.drawImage(nurse, 280 - 12, 162 - 36, 24, 36);

        // texto
        drawText("CRYO CEREBRAL", 54, 84, "#c9d4dc");
        drawText("REBIRTH", 54, 92, "#c9d4dc");

        // cámara
        ellipse(CX, CB + 3, CW / 2 + 12, 6, "rgba(0,0,0,.4)");
        R(X0 + 3, CT, CW - 6, CB - CT, "#252b31");
        if (S.doorOpen > 0) {
          ctx.globalAlpha = 0.28 * S.doorOpen;
          R(X0 + 3, CT, CW - 6, CB - CT, "#8fb3c9");
          ctx.globalAlpha = 1;
        }

        const babyInside = S.ct >= 100 && S.ct < 160 && S.by <= CB;
        const heroInside = S.heroOn && S.hy <= CB;
        if (babyInside) drawBabyAt(S.bx, S.by);
        if (heroInside) drawHeroAt(S.hx, S.hy);

        const g = S.doorOpen * 22;
        frostPanel(X0 + 3, CX - g);
        frostPanel(CX + g, X1 - 3);
        R(Math.round(CX - g) - 1, CT, 1, CB - CT, "#8e949a");
        R(Math.round(CX + g), CT, 1, CB - CT, "#8e949a");
        R(X0, CT, 3, CB - CT, "#7b8187");
        R(X0 + 1, CT, 1, CB - CT, "#c8cdd1");
        R(X1 - 3, CT, 3, CB - CT, "#8e949a");
        R(X1 - 2, CT, 1, CB - CT, "#5f656b");
        ellipse(CX, CT, CW / 2 + 1, 6, "#7b8187");
        ellipse(CX, CT, CW / 2 - 3, 4, "#d7dbde");
        ellipse(CX, CT + 1, CW / 2 - 7, 2, "#f4f6f7");
        ellipse(CX, CB, CW / 2 + 3, 5, "#8b9197");
        ellipse(CX, CB - 1, CW / 2, 3, "#b7bcc1");

        // actores que están delante de la cámara
        if (S.ct < 160 && !babyInside && S.ct < 125) drawBabyAt(S.bx, S.by);
        if (S.heroOn && !heroInside) drawHeroAt(S.hx, S.hy);

        // niebla
        S.fog.forEach(fogDisc);
        if (S.cold > 0) {
          ctx.globalAlpha = 0.12 * S.cold;
          ellipse(CX, 160, 112, 9, "#e3f0ff");
          ctx.globalAlpha = 1;
        }

        // brillos de renacido
        if (S.sparkle) {
          for (let i = 0; i < 7; i++) {
            const ph = (S.ct / 18 + i * 0.37) % 1;
            const sx = Math.round(S.hx + Math.sin(i * 2.1) * 22);
            const sy = Math.round(S.hy - 52 + Math.cos(i * 1.7) * 18 - ph * 6);
            ctx.globalAlpha = Math.sin(ph * Math.PI);
            R(sx, sy - 2, 1, 5, "#fff6b0");
            R(sx - 2, sy, 5, 1, "#fff6b0");
          }
          ctx.globalAlpha = 1;
        }

        if (S.flash > 0) {
          ctx.globalAlpha = S.flash * 0.35;
          R(0, 0, W, H, "#ffffff");
          ctx.globalAlpha = 1;
        }
      }

      /* ---- API del minijuego (la usa game.js) ---- */
      return {
        state: S,
        update() {
          if (S.phase === "run") updateRun();
          else if (S.phase === "chamber") updateChamber();
        },
        draw() {
          if (S.phase === "chamber") drawChamber();
          else drawRun();
        },
        destroy() {
          if (cryoMusic) {
            cryoMusic.pause();
            cryoMusic.currentTime = 0;
          }
          if (actx) {
            actx.close().catch(() => {});
            actx = null;
          }
          window.removeEventListener("keydown", onKey);
          canvas.removeEventListener("pointerdown", onDown);
          canvas.removeEventListener("pointermove", onMove);
          ov.remove();
        },
      };
    },
  };
})();
