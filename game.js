"use strict";
/* =========================================================
   Centro Wellness — Minijuego pixel art
   FASE 1: exterior + elección de personaje + recepción + menú
   ========================================================= */

// Resolución "pixel" interna (se escala con CSS)
const W = 320,
  H = 180;

// SONIDOS
const soundInicio = new Audio("sounds/inicio.wav");
soundInicio.volume = 0.5;
soundInicio.loop = true;

const soundReception = new Audio("sounds/reception.wav");
soundReception.preload = "auto";
soundReception.volume = 0.5;
soundReception.loop = true;

const soundCryo = new Audio("sounds/cryo.wav");
soundCryo.preload = "auto";
soundCryo.volume = 0.5;
soundCryo.loop = true;

const soundSkin = new Audio("sounds/skin.wav");
soundSkin.preload = "auto";
soundSkin.volume = 0.5;
soundSkin.loop = true;

const soundPain = new Audio("sounds/pain.wav");
soundPain.preload = "auto";
soundPain.volume = 0.5;
soundPain.loop = true;

// música de la pantalla final (cuando salen al exterior a recibir el premio)
const soundEnd = new Audio("sounds/end.wav");
soundEnd.preload = "auto";
soundEnd.volume = 0.5;
soundEnd.loop = true;

function playMusic(music) {
  // Si la canción pedida ya está sonando, no hace nada (evita el reinicio)
  if (music && !music.paused) return;

  soundInicio.pause();
  soundReception.pause();
  soundCryo.pause();
  soundSkin.pause();
  soundPain.pause();
  soundEnd.pause();

  if (!music || isMuted) return;

  // segundo desde el que empieza cada canción
  const START = new Map([
    [soundInicio, 0.2],
    [soundEnd, 1],
  ]);
  music.currentTime = START.get(music) ?? 1;

  music
    .play()
    .catch((error) => console.error("Error al reproducir música:", error));
}

// Posiciones clave del exterior
const ROOF_Y = 62; // altura de los pies sobre el techo central
const ROOF_MIN = 122,
  ROOF_MAX = 198; // límites para caminar en el techo
const GROUND_Y = 143; // pies frente a la puerta
const DOOR_X = 160;
const GRAV = 0.15;

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = W;
canvas.height = H;

const ui = {
  msg: document.getElementById("msg"),
  tooltip: document.getElementById("tooltip"),
  dialog: document.getElementById("dialog"),
  menu: document.getElementById("menu"),
  list: document.getElementById("therapy-list"),
  back: document.getElementById("btn-back"),
  fade: document.getElementById("fade"),
  session: document.getElementById("session"),
  win: document.getElementById("win"),
  again: document.getElementById("btn-again"),
  progress: document.getElementById("progress"),
  exit: document.getElementById("btn-exit"),
};

/* ---------------- Datos editables ---------------- */

// Cada personaje tiene dos looks:
//   start → cómo llegan al centro (antes de las terapias)
//   final → rehabilitados, al completar todas las terapias
const CHARACTERS = [
  {
    id: "ca7riel",
    name: "Ca7riel",
    desc: "Rata Puta en rehabilitación",
    start: {
      sprite: "ca7riel",
      pal: {
        C: "#efe6cf",
        c: "#c9b98e",
        H: "#4a3020",
        G: "#ffffff",
        E: "#1d1d24",
        J: "#fbfbf8",
        Y: "#e0b13a",
        y: "#b07f1c",
        n: "#f5d469",
        T: "#f2c53d",
        r: "#9b1d1d",
        R: "#d9322b",
        P: "#5b3fb5",
        g: "#f0c43a",
        F: "#e5b53c",
      },
    },
    therapy: {
      sprite: "therapyCa7",
      pal: { H: "#1c1b21", h: "#111015", L: "#3c3a46" },
    },
    final: {
      sprite: "braid",
      pal: { H: "#e8e7e7", h: "#d3d3d3", L: "#ffffff" },
    },
  },
  {
    id: "paco",
    name: "Paco Amoroso",
    desc: "Lady Gaga Argentina",
    start: {
      sprite: "paco",
      pal: {
        Y: "#f3e6a6",
        L: "#fff8d6",
        y: "#c9b46e",
        G: "#c4c4c4",
        E: "#2d2430",
        K: "#e8a02a",
        M: "#3c6fd1",
        N: "#d8402f",
        J: "#5a2a18",
        j: "#8c4a2c",
        T: "#f2c53d",
        r: "#9b1d1d",
        A: "#e04e8a",
        a: "#2c9c8f",
        B: "#f2c23a",
        b: "#3d5bd9",
        x: "#5a6070",
        D: "#1c1c1f",
        F: "#111114",
      },
    },
      therapy: {
        sprite: "therapyPaco",
        pal: { H: "#f3e6a6", h: "#c9b46e", L: "#fff8d6" },
      },
    final: {
      sprite: "bowl",
      pal: { H: "#4a4626", h: "#2e2018", L: "#74533e" },
    },
  },
];

// Arma la definición de un look ('start' o 'final') de un personaje
function look(c, which) {
  return { id: c.id, name: c.name, desc: c.desc, ...c[which] };
}

const RECEPTIONIST = {
  id: "recep",
  name: "Sting",
  sprite: "bun",
  pal: {
    H: "#f9dbbd",
    h: "#e5d8c2",
    L: "#ffffff",
    W: "#9a8b7c",
    w: "#7f7163",
    B: "#efe6d6",
  },
};

/* ---------------- Terapias (cada una vive en /therapies/*.js) ----------------
   Cada archivo se registra así:  THERAPY_GAMES.miId = { meta: {...}, start(api) {...} }
   El menú se arma solo con las terapias registradas. */
window.THERAPY_GAMES = window.THERAPY_GAMES || {};
function therapies() {
  return Object.values(THERAPY_GAMES)
    .map((g) => ({ ...g.meta, game: g }))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
}
function doneCount() {
  return therapies().filter((t) => state.done.has(t.id)).length;
}
let activeGame = null;

/* ---------------- Sprites (10 x 16) ----------------
   H pelo · h sombra pelo · L brillo pelo · S piel · E ojos · p mejillas
   W túnica · w sombra túnica · B cinturón · F sandalias            */

const SPRITES = {
  // ----- Looks iniciales -----
  ca7riel: [
    // sombrero, lentes blancos, blazer blanco, pantalón barroco
    "..CCCCCC..",
    ".CcCCCcCC.",
    "CCCCcCCCCC",
    ".HSSSSSSH.",
    ".SGEGGEGS.",
    "..SSSSSS..",
    "...JYYJ...",
    ".JJYnYYJJ.",
    "JJJYyYYJJJ",
    "JTTYYyYJJJ",
    "SrrYyYYJJS",
    ".RRPPPPRR.",
    "RgRPPPPRgR",
    "RRgPPPPgRR",
    "RRRP..PRRR",
  ],
  paco: [
    // pelo platinado, lentes, chaqueta de cuero, short estampado
    "..YYYYYY..",
    ".YLLYYYYY.",
    ".YYYYYYYY.",
    ".ySSSSSSy.",
    ".SGEGGEGS.",
    "..SSSSSS..",
    "...KMKN...",
    ".JJKNMKJJ.",
    "JjJMKNKJjJ",
    "JJJKMTTJJJ",
    "SJJJJrrJJS",
    ".AaBAbAaB.",
    ".BbAaBAbA.",
    "..Sx..xS..",
    "..DD..DD..",
  ],
  // ----- Looks finales (rehabilitados) -----
  braid: [
    // pelo blanco con trenza
    "...HHHH...",
    "..HLLHHH..",
    ".HHHHHHHH.",
    ".HHSSSSHH.",
    ".HSESSESH.",
    ".HpSSSSpHh",
    "..SSSSSS.H",
    "...WWWW..h",
    "..WWWWWW.H",
    ".WWWWWWWWh",
    ".SWBBBBWSB",
    "..WWWWWW.H",
    "..WWWWWW..",
    "..WWWWWW..",
    "..wwwwww..",
  ],
  bowl: [
    // corte casquito
    "..HHHHHH..",
    ".HLLHHHHH.",
    ".HHHHHHHH.",
    ".hSSSSSSh.",
    ".HSESSESH.",
    "..pSSSSp..",
    "...SSSS...",
    "...WWWW...",
    "..WWWWWW..",
    ".WWWWWWWW.",
    ".SWBBBBWS.",
    "..WWWWWW..",
    "..WWWWWW..",
    "..wwwwww..",
  ],
  bun: [
    // sting
    "..hhLhhh..",
    "..hShhSh..",
    "..SSSSSS..",
    "..SSSSSS..",
    ".SSESSESS.",
    ".SpSSSSpS.",
    "..SSSSSS..",
    "...WWWW...",
    "..WWWWWW..",
    ".WWWWWWWW.",
    ".SWBBBBWS.",
    "..WWWWWW..",
    "..WWWWWW..",
    "..WWWWWW..",
    "..wwwwww..",
  ],
  therapyHair: [
    "...HHHH...",
    "..HLLHHH..",
    ".HHHHHHHH.",
    ".HHSSSSHH.",
    ".HSESSESH.",
    ".HpSSSSpH.",
    "..SSSSSS..",
    "...WWWW...",
    "..WWWWWW..",
    ".WWWWWWWW.",
    ".SWBBBBWS.",
    "..WWWWWW..",
    "..WWWWWW..",
    "..WWWWWW..",
    "..wwwwww..",
  ],
  // terapias · Ca7riel: pelo corto arriba, orejas a la vista, colita con vueltita en la nuca
  therapyCa7: [
    "...HHHH...",
    "..HHLHHH..",
    ".HHHHHHHH.",
    ".hHSSSSHh.",
    ".SSESSESS.",
    "..pSSSSp..",
    "..SSSSSS..",
    ".HHWWWWHH.",
    ".WWWWWWWW.",
    ".SWBBBBWS.",
    "..WWWWWW..",
    "..WWWWWW..",
    "..WWWWWW..",
    "..wwwwww..",
  ],
  // terapias · Paco: rubio hacia atrás, orejas a la vista, colita larga en la nuca
  therapyPaco: [
    "..HLLLHH..",
    ".HHSSSSHH.",
    ".HSSSSSSH.",
    ".SSESSESS.",
    "..pSSSSp..",
    "..HSSSSH..",
    "..WWWWWW..",
    ".WWWWWWWW.",
    ".SWBBBBWS.",
    "..WWWWWW..",
    "..WWWWWW..",
    "..wwwwww..",
  ],
};
const FEET = ["..F....F..", "...F..F..."]; // 2 cuadros de caminata

const BASE_PAL = {
  S: "#f2c9a0",
  E: "#2d2430",
  p: "#f3a0a6",
  W: "#ffffff",
  w: "#d3d9e3",
  B: "#d8b878",
  F: "#8a5a3c",
};
const OUTLINE = "#3a3146";

/* ---------------- Fuente pixel 3x5 ---------------- */
const FONT = {
  A: [".#.", "#.#", "###", "#.#", "#.#"],
  B: ["##.", "#.#", "##.", "#.#", "##."],
  C: [".##", "#..", "#..", "#..", ".##"],
  D: ["##.", "#.#", "#.#", "#.#", "##."],
  E: ["###", "#..", "##.", "#..", "###"],
  F: ["###", "#..", "##.", "#..", "#.."],
  G: [".##", "#..", "#.#", "#.#", ".##"],
  H: ["#.#", "#.#", "###", "#.#", "#.#"],
  I: ["###", ".#.", ".#.", ".#.", "###"],
  J: ["..#", "..#", "..#", "#.#", ".#."],
  K: ["#.#", "#.#", "##.", "#.#", "#.#"],
  L: ["#..", "#..", "#..", "#..", "###"],
  M: ["#.#", "###", "###", "#.#", "#.#"],
  N: ["##.", "#.#", "#.#", "#.#", "#.#"],
  O: [".#.", "#.#", "#.#", "#.#", ".#."],
  P: ["##.", "#.#", "##.", "#..", "#.."],
  Q: [".#.", "#.#", "#.#", "##.", ".##"],
  R: ["##.", "#.#", "##.", "#.#", "#.#"],
  S: [".##", "#..", ".#.", "..#", "##."],
  T: ["###", ".#.", ".#.", ".#.", ".#."],
  U: ["#.#", "#.#", "#.#", "#.#", "###"],
  V: ["#.#", "#.#", "#.#", "#.#", ".#."],
  W: ["#.#", "#.#", "###", "###", "#.#"],
  X: ["#.#", "#.#", ".#.", "#.#", "#.#"],
  Y: ["#.#", "#.#", ".#.", ".#.", ".#."],
  Z: ["###", "..#", ".#.", "#..", "###"],
};

const FS = [
  "....#####...#####....",
  "..###.....###........",
  "..###.....###........",
  ".....................",
  "....#####......##....",
  "..###.........###....",
  "..###....######......",
  // ...
];
const ARROW = ["#####", ".###.", "..#.."];

const muteBtn = document.getElementById("btn-mute");
const muteCanvas = document.getElementById("mute-icon");
const muteCtx = muteCanvas ? muteCanvas.getContext("2d") : null;

let isMuted = false;

// Parlante pixel art (12 x 10): # = cuerpo/ondas, X = tachado cuando está muteado
const SPEAKER_ON = [
  ".....#....#.",
  "....##.....#",
  "...###....#.",
  ".#####....#.",
  ".#####....#.",
  ".#####....#.",
  "...###....#.",
  "....##.....#",
  ".....#....#.",
  "............",
];

const SPEAKER_OFF = [
  ".....#..X..X",
  "....##...XX.",
  "...###...XX.",
  ".#####..X..X",
  ".#####......",
  ".#####..X..X",
  "...###...XX.",
  "....##...XX.",
  ".....#..X..X",
  "............",
];

function drawMuteIcon() {
  if (!muteCtx) return;
  muteCtx.imageSmoothingEnabled = false;
  muteCtx.clearRect(0, 0, muteCanvas.width, muteCanvas.height);
  const rows = isMuted ? SPEAKER_OFF : SPEAKER_ON;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === "#") {
        muteCtx.fillStyle = "#ffffff";
        muteCtx.fillRect(x, y, 1, 1);
      } else if (ch === "X") {
        muteCtx.fillStyle = "#ff6b6b";
        muteCtx.fillRect(x, y, 1, 1);
      }
    }
  });
}

function setMuted(muted) {
  isMuted = muted;
  if (muteBtn) {
    muteBtn.classList.toggle("muted", isMuted);
    muteBtn.setAttribute(
      "aria-label",
      isMuted ? "Activar música" : "Silenciar música",
    );
    muteBtn.title = isMuted ? "Activar música" : "Silenciar música";
  }
  drawMuteIcon();

  [soundInicio, soundReception, soundCryo, soundSkin, soundPain, soundEnd].forEach((s) => {
    if (!s) return;
    s.muted = isMuted;
    if (isMuted) s.pause();
  });

  if (!isMuted) {
    if (state.scene === "exterior") {
      playMusic(state.phase === "win" ? soundEnd : soundInicio);
    } else if (state.scene === "reception") {
      playMusic(soundReception);
    } else if (state.scene === "therapy") {
      if (state.therapy === "skin" && typeof soundSkin !== "undefined") {
        soundSkin.play().catch(() => {});
      } else if (state.therapy === "pain") {
        soundPain.play().catch(() => {});
      } else if (typeof soundCryo !== "undefined") {
        soundCryo.play().catch(() => {});
      }
    }
  }
}

if (muteBtn) {
  muteBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setMuted(!isMuted);
  });
}

drawMuteIcon();

/* ---------------- Utilidades de dibujo ---------------- */
const rand = (a, b) => a + Math.random() * (b - a);

function R(x, y, w, h, c) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function disc(cx, cy, r, c) {
  ctx.fillStyle = c;
  for (let y = -r; y <= r; y++) {
    const hw = Math.floor(Math.sqrt(r * r - y * y));
    ctx.fillRect(cx - hw, cy + y, hw * 2 + 1, 1);
  }
}

function drawPixels(rows, x, y, color, s = 1, outline = null) {
  const pass = (ox, oy, c) => {
    ctx.fillStyle = c;
    rows.forEach((row, r) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] === "#") ctx.fillRect(x + i * s + ox, y + r * s + oy, s, s);
      }
    });
  };
  if (outline)
    [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ].forEach(([dx, dy]) => pass(dx, dy, outline));
  pass(0, 0, color);
}

function drawText(str, x, y, color, s = 1) {
  let cx = x;
  for (const ch of str.toUpperCase()) {
    if (FONT[ch]) drawPixels(FONT[ch], cx, y, color, s);
    cx += 4 * s;
  }
}

function buildSprite(rows, pal, flip) {
  const w = rows[0].length,
    h = rows.length;
  const c = document.createElement("canvas");
  c.width = w + 2;
  c.height = h + 2;
  const g = c.getContext("2d");
  const at = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return null;
    const ch = rows[y][flip ? w - 1 - x : x];
    return ch === "." ? null : ch;
  };
  g.fillStyle = OUTLINE;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!at(x, y)) continue;
      [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ].forEach(([dx, dy]) => {
        if (!at(x + dx, y + dy)) g.fillRect(x + 1 + dx, y + 1 + dy, 1, 1);
      });
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const ch = at(x, y);
      if (ch) {
        g.fillStyle = pal[ch] || "#f0f";
        g.fillRect(x + 1, y + 1, 1, 1);
      }
    }
  return c;
}

function buildFrames(def) {
  const pal = { ...BASE_PAL, ...def.pal };
  const out = { left: [], right: [] };
  FEET.forEach((feet) => {
    const rows = SPRITES[def.sprite].concat([feet]);
    out.right.push(buildSprite(rows, pal, false));
    out.left.push(buildSprite(rows, pal, true));
  });
  return out;
}

/* ---------------- Personaje ---------------- */
class Walker {
  constructor(def, x, y) {
    this.def = def;
    this.frames = buildFrames(def);
    this.x = x;
    this.y = y;
    this.dir = Math.random() < 0.5 ? 1 : -1;
    this.mode = "roam";
    this.target = x;
    this.wait = rand(20, 120);
    this.speed = 0.35;
    this.anim = 0;
    this.moving = false;
    this.paused = false;
    this.alpha = 1;
    this.vx = 0;
    this.vy = 0;
    this.landY = y;
    this.hop = 0;
    this.onArrive = null;
  }

  goTo(x, speed, cb) {
    this.mode = "walk";
    this.target = x;
    this.speed = speed;
    this.onArrive = cb;
  }

  jumpTo(lx, ly, cb) {
    const vy0 = -2.4;
    const t = (-vy0 + Math.sqrt(vy0 * vy0 + 2 * GRAV * (ly - this.y))) / GRAV;
    this.vx = (lx - this.x) / t;
    this.vy = vy0;
    this.landY = ly;
    this.dir = Math.sign(lx - this.x) || 1;
    this.mode = "jump";
    this.onArrive = cb;
  }

  finish() {
    this.mode = "idle";
    const cb = this.onArrive;
    this.onArrive = null;
    if (cb) cb();
  }

  stepToward(done) {
    const dx = this.target - this.x;
    if (Math.abs(dx) <= this.speed) {
      this.x = this.target;
      done();
      return;
    }
    this.dir = Math.sign(dx);
    this.x += this.dir * this.speed;
    this.moving = true;
  }

  update() {
    this.moving = false;
    switch (this.mode) {
      case "roam":
        if (this.paused) break;
        if (this.wait > 0) {
          this.wait--;
          break;
        }
        this.stepToward(() => {
          this.wait = rand(40, 170);
          this.target = rand(ROOF_MIN, ROOF_MAX);
        });
        break;
      case "walk":
        this.stepToward(() => this.finish());
        break;
      case "jump":
        this.x += this.vx;
        this.y += this.vy;
        this.vy += GRAV;
        if (this.vy > 0 && this.y >= this.landY) {
          this.y = this.landY;
          this.hop = 10;
          this.finish();
        }
        break;
      case "enter":
        this.y -= 0.22;
        this.alpha = Math.max(0, this.alpha - 0.02);
        this.moving = true;
        break;
    }
    if (this.moving) this.anim++;
    if (this.hop > 0) this.hop--;
  }

  hit(p) {
    return (
      p.x >= this.x - 9 &&
      p.x <= this.x + 9 &&
      p.y >= this.y - 21 &&
      p.y <= this.y + 3
    );
  }

  draw(s = 1) {
    const jumping = this.mode === "jump";
    const f = jumping ? 1 : this.moving ? Math.floor(this.anim / 8) % 2 : 0;
    const img = this.frames[this.dir < 0 ? "left" : "right"][f];
    const bob = this.moving && f === 1 ? -1 : 0;
    const hopY =
      this.hop > 0 ? -Math.round(Math.sin((this.hop / 20) * Math.PI) * 4) : 0;

    ctx.globalAlpha = this.alpha;
    if (!jumping) {
      // sombra
      ctx.globalAlpha = 0.22 * this.alpha;
      R(this.x - 4 * s, this.y - s, 8 * s, s, "#000");
      R(this.x - 3 * s, this.y, 6 * s, s, "#000");
      ctx.globalAlpha = this.alpha;
    }
    ctx.drawImage(
      img,
      Math.round(this.x - 6 * s),
      Math.round(this.y - 17 * s + (bob + hopY) * s),
      12 * s,
      18 * s,
    );
    ctx.globalAlpha = 1;
  }
}

/* ---------------- Estado del juego ---------------- */

const state = {
  scene: "exterior",
  phase: "choose", // choose → toDoor → atDoor → entering | arriving → menu
  mouse: { x: -99, y: -99 },
  hovered: null,
  focused: null, // primer toque en pantalla táctil para ver datos
  hoverBuilding: false,
  chosenDef: null,
  door: 0,
  doorTarget: 0,
  tick: 0,
  busy: false,
  therapy: null, // terapia en curso
  done: loadProgress(), // terapias completadas
};

function loadProgress() {
  try {
    return new Set(
      JSON.parse(localStorage.getItem("wellness-progreso") || "[]"),
    );
  } catch (e) {
    return new Set();
  }
}
function saveProgress() {
  try {
    localStorage.setItem("wellness-progreso", JSON.stringify([...state.done]));
  } catch (e) {}
}
let confetti = [];

let walkers = [];
let chosen = null;
let player = null;
let receptionist = null;

const clouds = [
  { x: 30, y: 20, w: 34, s: 0.04 },
  { x: 200, y: 32, w: 46, s: 0.025 },
];
let dust = [];

/* ---------------- Escenas y flujo ---------------- */
function setupExterior() {
  state.scene = "exterior";
  state.phase = "choose";
  state.door = 0;
  state.doorTarget = 0;
  state.hovered = null;
  chosen = null;
  confetti = [];
  playMusic(soundInicio);
  walkers = CHARACTERS.map(
    (c, i) => new Walker(look(c, "start"), i === 0 ? 136 : 184, ROOF_Y),
  );
  ui.menu.classList.add("hidden");
  ui.dialog.classList.add("hidden");
  ui.win.classList.add("hidden");
  ui.msg.classList.remove("top");
  const n = state.done.size;
  setMsg(0 ? `Elige a uno de los personajes` : "Elige a uno de los personajes");
}

function choose(w) {
  chosen = w;
  state.chosenDef = w.def;
  state.phase = "toDoor";
  state.hovered = null;
  state.focused = null;
  ui.tooltip.classList.add("hidden");
  w.paused = false;
  walkers.forEach((o) => {
    if (o !== w) o.hop = 20;
  });
  ui.msg.classList.add("top");
  setMsg(`${w.def.name} quiere ser un free spirit...`);
  const landX = w.x + (DOOR_X - w.x) * 0.45;
  w.jumpTo(landX, GROUND_Y, () => {
    w.goTo(DOOR_X, 0.6, () => {
      w.hop = 20;
      enterBuilding();
    });
  });
}

function enterBuilding() {
  state.phase = "entering";
  state.doorTarget = 1;
  setMsg("");
  setTimeout(() => {
    chosen.mode = "enter";
  }, 450);
  setTimeout(() => {
    transition(setupReception);
  }, 1700);
}

function setupReception() {
  state.scene = "reception";
  state.phase = "arriving";
  receptionist = new Walker(RECEPTIONIST, 236, 110);
  receptionist.mode = "idle";
  receptionist.dir = 1;
  player = new Walker(state.chosenDef, -14, 168);
  player.goTo(172, 2, () => {
    state.phase = "menu";
    player.dir = 1;
    player.hop = 20;
    showReceptionUI();
  });
  setMsg("");
}

function transition(fn) {
  state.busy = true;
  ui.fade.classList.add("on");

  if (fn === setupReception || fn.name === "setupReception") {
    playMusic(soundReception);
  } else {
    playMusic(null);
  }

  setTimeout(() => {
    fn();
    requestAnimationFrame(() => ui.fade.classList.remove("on"));

    setTimeout(() => {
      state.busy = false;
    }, 450);
  }, 450);
}

/* ---------------- Interfaz HTML ---------------- */
function setMsg(text) {
  ui.msg.textContent = text;
  ui.msg.classList.toggle("hidden", !text);
  ui.msg.classList.remove("flash");
  void ui.msg.offsetWidth; // reinicia la animación
  if (text) ui.msg.classList.add("flash");
}

function say(html) {
  ui.dialog.innerHTML = `<span class="who">Sting</span><p>${html}</p>`;
  ui.dialog.classList.remove("hidden");
}

function showReceptionUI() {
  const first = doneCount() === 0;
  say(
    first
      ? `¡Hola, <b>${state.chosenDef.name}</b>! Bienvenido al Free Spirits Center. ¿Con qué terapia quieres empezar?`
      : `¡Hola de nuevo, <b>${state.chosenDef.name}</b>! Llevas ${doneCount()}/${therapies().length}. ¿Qué terapia sigue?`,
  );
  buildMenu();
  ui.menu.classList.remove("hidden");
}

function buildMenu() {
  ui.list.innerHTML = "";
  therapies().forEach((t) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    const done = state.done.has(t.id);
    b.className = "therapy" + (done ? " done" : "");
    b.disabled = done;
    b.innerHTML =
      `<span class="t-icon">${t.icon}</span>` +
      `<span class="t-info"><span class="t-name">${t.name}</span><span class="t-desc">${t.desc}</span></span>` +
      `<span class="t-level">${done ? "✓ Hecha" : t.level}</span>`;
    b.addEventListener("click", () => pickTherapy(t, b));
    li.appendChild(b);
    ui.list.appendChild(li);
  });
  ui.progress.textContent = `${doneCount()}/${therapies().length}`;
}

function pickTherapy(t, btn) {
  if (state.busy || state.done.has(t.id) || state.phase !== "menu") return;
  state.therapy = t.id;
  state.phase = "therapy";
  ui.list
    .querySelectorAll(".therapy")
    .forEach((x) => x.classList.toggle("selected", x === btn));
  say(`¡Vamos con <b>${t.name}</b>! Acompáñame a la sala.`);
  player.hop = 20;
  receptionist.hop = 20;
  setTimeout(() => {
    ui.menu.classList.add("hidden");
    ui.dialog.classList.add("hidden");
    player.goTo(W + 16, 1.8, () => transition(() => runTherapy(t)));
  }, 1100);
}

/* Sesión de terapia: carga el minijuego de /therapies/<id>.js.
   Si una terapia aún no tiene minijuego, usa una sesión breve de relleno. */
function runTherapy(t) {
  if (t.game && typeof t.game.start === "function") return startTherapyGame(t);
  ui.session.innerHTML =
    `<div class="s-icon">${t.icon}</div><h3>${t.name}</h3>` +
    `<p>Sesión en curso…</p><div class="bar"><span></span></div>`;
  ui.session.classList.remove("hidden");
  ui.fade.classList.add("hold");
  requestAnimationFrame(() =>
    ui.session.querySelector(".bar span").classList.add("fill"),
  );
  setTimeout(() => {
    ui.session.querySelector("p").textContent = "¡Sesión completada! ✨";
    setTimeout(() => {
      ui.session.classList.add("hidden");
      ui.fade.classList.remove("hold");
      transition(() => completeTherapy(t));
    }, 900);
  }, 2600);
}

function startTherapyGame(t) {
  state.scene = "therapy";
  ui.exit.classList.remove("hidden");
  canvas.style.touchAction = "none";
  const api = {
    soundSkin,
    soundCryo,
    soundPain,
    canvas,
    ctx,
    W,
    H,
    ui,
    character: state.chosenDef, // look de inicio elegido
    therapyLook: look(CHARACTERS.find((c) => c.id === state.chosenDef.id), "therapy"),
    // el personaje que NO se eligió (rival de la terapia 3)
    rivalLook: look(CHARACTERS.find((c) => c.id !== state.chosenDef.id), "therapy"),
    finalLook: look(
      CHARACTERS.find((c) => c.id === state.chosenDef.id),
      "final",
    ),
    helpers: {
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
      FONT,
      SPRITES,
      BASE_PAL,
      OUTLINE,
    },
    toLogical,
    makeOverlay,
    tick: () => state.tick,
    win: () => {
      stopTherapyGame();
      transition(() => completeTherapy(t));
    },
    exit: () => exitTherapy(),
  };
  activeGame = t.game.start(api);
}

// Cuadro de texto sobre el juego (instrucciones, "perdiste", etc.)
function makeOverlay() {
  const el = document.createElement("div");
  el.className = "panel t-overlay hidden";
  canvas.parentElement.appendChild(el);
  return {
    el,
    show(html, onClick) {
      el.innerHTML = html;
      el.classList.remove("hidden");
      el.onclick = onClick || null;
      el.style.cursor = onClick ? "pointer" : "default";
    },
    hide() {
      el.classList.add("hidden");
      el.onclick = null;
    },
    remove() {
      el.remove();
    },
  };
}

function stopTherapyGame() {
  if (activeGame && activeGame.destroy) activeGame.destroy();
  activeGame = null;
  canvas.style.touchAction = "";
  ui.exit.classList.add("hidden");
}

// Salir sin completar: vuelve a la recepción
function exitTherapy() {
  if (state.busy) return;
  stopTherapyGame();
  transition(() => {
    playMusic(soundReception); // vuelve la música del lobby
    state.scene = "reception";
    state.phase = "menu";
    player.x = 172;
    player.mode = "idle";
    player.alpha = 1;
    player.y = 168;
    say("No pasa nada, puedes volver cuando quieras. ¿Qué terapia sigue?");
    buildMenu();
    ui.menu.classList.remove("hidden");
  });
}
ui.exit.addEventListener("click", exitTherapy);

function completeTherapy(t) {
  playMusic(soundReception); // vuelve la música del lobby
  state.scene = "reception";
  state.done.add(t.id);
  saveProgress();
  state.phase = "arriving";
  player.x = W + 16;
  player.goTo(172, 1.8, () => {
    player.dir = 1;
    player.hop = 20;
    receptionist.hop = 20;
    if (doneCount() >= therapies().length) {
      say(
        `¡Increíble, <b>${state.chosenDef.name}</b>! Completaste todas las terapias…¡Acompañame afuera! ✨`,
      );
      setTimeout(() => transition(setupWin), 2200);
      
    } else {
      state.phase = "menu";
      say(
        `¡Muy bien! <b>${t.name}</b> lista. Llevas ${doneCount()} de ${therapies().length}. ¿Qué terapia sigue?`,
      );
      buildMenu();
      ui.menu.classList.remove("hidden");
    }
  });
}

/* Final: ambos aparecen rehabilitados */
function setupWin() {
  state.done = new Set();
  saveProgress();
  state.scene = "exterior";
  state.phase = "win";
  state.door = 1;
  state.doorTarget = 1;
  state.hovered = null;
  ui.menu.classList.add("hidden");
  ui.dialog.classList.add("hidden");
  ui.tooltip.classList.add("hidden");
  setMsg("");
  walkers = CHARACTERS.map((c, i) => {
    const w = new Walker(look(c, "final"), i === 0 ? 140 : 180, 156);
    w.mode = "idle";
    w.dir = i === 0 ? 1 : -1;
    w.hop = 20;
    return w;
  });
  confetti = [];
  ui.win.classList.remove("hidden");
  playMusic(soundEnd);

  // Sin reinicio automático: el juego vuelve a empezar con "Jugar de nuevo"
  // (así hay tiempo de sacar la carta).
}

function resetGame() {
  state.done = new Set();
  saveProgress();
  transition(setupExterior);
}

ui.back.addEventListener("click", () => {
  if (!state.busy) resetGame();
});
ui.again.addEventListener("click", () => {
  if (!state.busy) resetGame();
});

/* ---------------- Entrada (mouse / touch) ---------------- */
function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) * W) / r.width,
    y: ((e.clientY - r.top) * H) / r.height,
  };
}

function inBuilding(p) {
  return p.x >= 8 && p.x <= 312 && p.y >= 50 && p.y <= 142;
}

function walkerAt(p) {
  for (let i = walkers.length - 1; i >= 0; i--)
    if (walkers[i].hit(p)) return walkers[i];
  return null;
}

function clearFocus() {
  state.focused = null;
  state.hovered = null;
  state.mouse = { x: -99, y: -99 };
}

canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") {
    state.mouse = toLogical(e);
  }
});

canvas.addEventListener("pointerleave", (e) => {
  if (e.pointerType === "mouse") {
    state.mouse = { x: -99, y: -99 };
    state.hovered = null;
  }
});

canvas.addEventListener("pointerdown", (e) => {
  if (state.busy || state.scene !== "exterior") return;

  const p = toLogical(e);
  const isTouch = e.pointerType !== "mouse";

  if (isTouch) {
    // En táctil evitamos que state.mouse quede pegado y borre el foco
    state.mouse = { x: -99, y: -99 };
  } else {
    state.mouse = p;
  }

 if (state.phase === "choose") {
    const w = walkerAt(p);

    if (w) {
      clearFocus();
      choose(w);
      return;
    }

    // Tocó o hizo clic fuera de un personaje
    if (isTouch) {
      state.focused = null;
    }

    if (inBuilding(p)) {
      setMsg("Primero elige a un personaje 👆");
    }
  } else if (state.phase === "atDoor" && inBuilding(p)) {
    clearFocus();
    enterBuilding();
  }
});

/* ---------------- Actualización ---------------- */
function updateAmbient() {
  clouds.forEach((c) => {
    c.x += c.s;
    if (c.x > W + 10) c.x = -c.w - 10;
  });

  if (state.scene === "exterior") {
    if (dust.length < 12 && Math.random() < 0.04) {
      dust.push({
        x: -4,
        y: rand(120, 178),
        vx: rand(0.3, 0.7),
        ph: rand(0, 6),
      });
    }
    dust.forEach((p) => {
      p.x += p.vx;
      p.y += Math.sin(state.tick / 20 + p.ph) * 0.1;
    });
    dust = dust.filter((p) => p.x < W + 4);
  }
  if (state.phase === "win") {
    if (confetti.length < 70) {
      const cols = [
        "#f2c53d",
        "#e04e8a",
        "#3c6fd1",
        "#2c9c8f",
        "#ffffff",
        "#d9322b",
      ];
      confetti.push({
        x: rand(0, W),
        y: -4,
        vy: rand(0.4, 0.9),
        ph: rand(0, 6),
        c: cols[Math.floor(rand(0, cols.length))],
      });
    }
    confetti.forEach((p) => {
      p.y += p.vy;
      p.x += Math.sin(state.tick / 15 + p.ph) * 0.3;
    });
    confetti = confetti.filter((p) => p.y < H + 4);
    walkers.forEach((w, i) => {
      if (state.tick % 80 === i * 40) w.hop = 20;
    });
  }
}

function updateTooltip() {
  const h = state.focused || state.hovered;
  if (
    !h ||
    state.busy ||
    state.scene !== "exterior" ||
    state.phase !== "choose"
  ) {
    ui.tooltip.classList.add("hidden");
    ui.tooltip.dataset.id = "";
    return;
  }

  const hint =
    state.focused === h
      ? "toca de nuevo para elegir"
      : "clic o toca para elegir";
  const key = `${h.def.id}:${hint}`;

  if (ui.tooltip.dataset.key !== key) {
    ui.tooltip.dataset.key = key;
    ui.tooltip.innerHTML = `${h.def.name}<small>${h.def.desc}</small><em>${hint}</em>`;
  }

  ui.tooltip.classList.remove("hidden");
  const clampedX = Math.max(14, Math.min(86, (h.x / W) * 100));
  const clampedY = Math.max(12, ((h.y - 30) / H) * 100);
  ui.tooltip.style.left = clampedX + "%";
  ui.tooltip.style.top = clampedY + "%";
}

function update() {
  state.tick++;
  updateAmbient();

  if (state.scene === "exterior") {
    const prevHover = state.hovered;
    state.hovered = null;
    state.hoverBuilding = false;

    if (!state.busy && state.phase === "choose") {
      state.hovered = walkerAt(state.mouse);
      // Si el personaje enfocado ya no existe en walkers, limpiamos
      if (state.focused && !walkers.includes(state.focused)) {
        state.focused = null;
      }
    } else {
      state.focused = null;
    }

    if (
      state.hovered &&
      state.hovered !== prevHover &&
      state.hovered !== state.focused
    ) {
      state.hovered.hop = 16;
    }

    const activeChar = state.focused || state.hovered;
    walkers.forEach((w) => {
      w.paused = w === activeChar;
    });

    if (state.phase === "atDoor") state.hoverBuilding = inBuilding(state.mouse);
    canvas.classList.toggle("pointer", !!activeChar || state.hoverBuilding);

    walkers.forEach((w) => w.update());
    state.door += (state.doorTarget - state.door) * 0.08;
    updateTooltip();
  } else if (state.scene === "therapy") {
    state.focused = null;
    state.hovered = null;
    canvas.classList.remove("pointer");
    updateTooltip();
    if (activeGame) activeGame.update();
  } else {
    state.focused = null;
    state.hovered = null;
    canvas.classList.remove("pointer");
    updateTooltip();
    player.update();
    receptionist.update();
  }
}

/* ---------------- Utilidades extra ---------------- */
function seeded(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16),
    pb = parseInt(b.slice(1), 16);
  const ch = (s) =>
    Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

// Inset de una esquina redondeada para la fila d (0 = borde)
function cornerInset(d, r) {
  if (r <= 0 || d >= r) return 0;
  const t = r - d - 0.5;
  return Math.round(r - Math.sqrt(r * r - t * t));
}

// Rectángulo con esquinas redondeadas pixel-perfect
function rrect(x, y, w, h, c, tl = 0, tr = 0, br = 0, bl = 0) {
  ctx.fillStyle = c;
  for (let i = 0; i < h; i++) {
    const fromBottom = h - 1 - i;
    const l = Math.max(cornerInset(i, tl), cornerInset(fromBottom, bl));
    const r = Math.max(cornerInset(i, tr), cornerInset(fromBottom, br));
    ctx.fillRect(x + l, y + i, w - l - r, 1);
  }
}

function ellipse(cx, cy, rx, ry, c) {
  ctx.fillStyle = c;
  for (let y = -ry; y <= ry; y++) {
    const hw = Math.round(
      rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.5)) ** 2)),
    );
    if (hw > 0) ctx.fillRect(cx - hw, cy + y, hw * 2, 1);
  }
}

// Ancho de un arco (puerta) en la fila y: devuelve [izq, der) o null
function archSpan(y, cx, spring, r, bottom) {
  if (y >= bottom) return null;
  if (y >= spring) return [cx - r, cx + r];
  const dy = spring - y - 0.5;
  if (dy > r) return null;
  const hw = Math.round(Math.sqrt(r * r - dy * dy));
  return [cx - hw, cx + hw];
}

function fillArch(cx, top, r, bottom, c) {
  const spring = top + r;
  ctx.fillStyle = c;
  for (let y = top; y < bottom; y++) {
    const s = archSpan(y, cx, spring, r, bottom);
    if (s) ctx.fillRect(s[0], y, s[1] - s[0], 1);
  }
}

// Hoja de planta (tipo banano) a lo largo de una curva
function leaf(x, y, ang, len, droop, c, rib) {
  for (let i = 0; i <= len; i++) {
    const t = i / len;
    const px = Math.round(x + Math.cos(ang) * i);
    const py = Math.round(y + Math.sin(ang) * i + droop * t * t * len);
    const r = Math.round(Math.sin(Math.PI * t) * 2.6);
    if (r > 0) disc(px, py, r, c);
  }
  for (let i = 1; i < len; i++) {
    const t = i / len;
    R(
      x + Math.cos(ang) * i,
      y + Math.sin(ang) * i + droop * t * t * len,
      1,
      1,
      rib,
    );
  }
}

function bananaPlant(cx, base, k = 1) {
  const g1 = "#3f7a45",
    g2 = "#58955a",
    g3 = "#77b36f";
  R(cx, base - 22 * k, 2, 22 * k, "#6c8a4e");
  leaf(cx + 1, base - 20 * k, -2.2, 14 * k, 0.25, g1, "#2f5c34");
  leaf(cx + 1, base - 21 * k, -0.9, 14 * k, 0.3, g2, "#3f7a45");
  leaf(cx + 1, base - 24 * k, -1.6, 12 * k, -0.1, g3, "#4f8d52");
  leaf(cx + 1, base - 14 * k, -2.8, 11 * k, 0.4, g2, "#3f7a45");
  leaf(cx + 1, base - 14 * k, -0.3, 11 * k, 0.45, g1, "#2f5c34");
}

function shrub(cx, base) {
  R(cx, base - 12, 1, 12, "#6c7a4e");
  [
    [-4, -10],
    [3, -12],
    [-2, -15],
    [4, -6],
    [-5, -5],
    [1, -18],
  ].forEach(([dx, dy], i) => {
    disc(cx + dx, base + dy, 2, i % 2 ? "#5f8f5a" : "#7aa86f");
  });
}

function grassTuft(x, y) {
  ["#7f9d5a", "#97b46c", "#6b8a4c"].forEach((c, i) => {
    for (let k = 0; k < 4; k++)
      R(
        x - 3 + k * 2 + i,
        y - 2 - ((k + i) % 3) * 2,
        1,
        3 + ((k + i) % 3) * 2,
        c,
      );
  });
}

function rock(x, y, s) {
  const blobs = [
    [0, 0, 7],
    [-6, 2, 5],
    [6, 2, 6],
    [2, -4, 5],
    [-3, -3, 4],
  ];
  blobs.forEach(([dx, dy, r]) =>
    disc(x + dx * s, y + dy * s, Math.round(r * s), "#d8d2c7"),
  );
  blobs.forEach(([dx, dy, r]) =>
    disc(x + dx * s - 1, y + dy * s - 1, Math.round(r * s) - 1, "#f6f3ec"),
  );
  const rnd = seeded(x * 31 + y);
  for (let i = 0; i < 10 * s; i++)
    R(x + (rnd() - 0.5) * 12 * s, y + (rnd() - 0.6) * 8 * s, 1, 1, "#e2ddd3");
}

function driftwood(x, y) {
  for (let i = 0; i < 56; i++) {
    const yy = y - i * 0.18;
    R(x + i, yy, 1, 3, "#c9a892");
    R(x + i, yy + 2, 1, 1, "#a88973");
  }
  for (let i = 0; i < 10; i++) R(x + 30 + i, y - 6 - i * 0.6, 1, 2, "#c9a892");
  for (let i = 0; i < 8; i++) R(x + 44 + i, y - 8 + i * 0.4, 1, 2, "#bf9e88");
}

// Grietas y textura de arena precalculadas
const SAND = (() => {
  const rnd = seeded(7);
  const cracks = [],
    specks = [];
  for (let i = 0; i < 26; i++) {
    let x = rnd() * W,
      y = 124 + rnd() * 56;
    const seg = [];
    for (let k = 0; k < 6; k++) {
      seg.push([x, y]);
      x += (rnd() - 0.5) * 8;
      y += (rnd() - 0.3) * 3;
    }
    cracks.push(seg);
  }
  for (let i = 0; i < 160; i++)
    specks.push([rnd() * W, 120 + rnd() * 60, rnd() < 0.5]);
  return { cracks, specks };
})();

/* ---------------- Dibujo: exterior ---------------- */
function drawCloud(c) {
  ctx.globalAlpha = 0.7;
  R(c.x, c.y, c.w, 3, "#ffffff");
  R(c.x + 5, c.y - 2, c.w * 0.5, 2, "#ffffff");
  ctx.globalAlpha = 1;
}

// Bloque de muro de barro con esquinas redondeadas y sombreado
function adobeBlock(x, y, w, h, r, shadeSide) {
  ellipse(x + w / 2, y + h, w / 2 + 6, 3, "rgba(150,130,105,.25)");
  rrect(x, y, w, h, "#ddd2c2", r, r, 4, 4);
  if (shadeSide === "right") rrect(x, y, w - 4, h, "#efe7da", r, r - 2, 4, 4);
  else rrect(x + 4, y, w - 4, h, "#efe7da", r - 2, r, 4, 4);
  rrect(x + 2, y, w - 4, 2, "#f8f3ea", r, r);
  for (let i = 0; i < 30; i++) {
    const inset = cornerInset(29 - i, 4);
    R(
      x + inset,
      y + h - 30 + i,
      w - inset * 2,
      1,
      `rgba(170,148,120,${(i / 30) * 0.2})`,
    );
  }
}

function drawBuilding() {
  // bloque central (detrás)
  ellipse(160, 140, 64, 3, "rgba(150,130,105,.25)");
  rrect(176, 56, 30, 10, "#e6ddcf", 3, 3); // volumen trasero
  rrect(104, 62, 112, 78, "#e9e0d2", 4, 4);
  R(106, 62, 108, 1, "#f8f3ea");

  // sombra que proyecta el bloque izquierdo
  R(104, 64, 10, 76, "rgba(170,148,120,.18)");
  // letrero en relieve
  drawPixels(FS, 152, 66, "#c7b79e");
  drawText("FREE SPIRITS", 138, 74, "#bfae94");
  drawText("WELLNESS CENTER", 131, 81, "#bfae94");

  // nichos con jardineras
  [
    [118, 1],
    [172, -1],
  ].forEach(([nx, side]) => {
    rrect(nx, 96, 30, 32, "#d3c7b5", 8, 8, 0, 0);
    rrect(nx + 2, 98, 26, 30, "#dfd4c4", 7, 7, 0, 0);
    // sombra de las plantas sobre el muro
    ctx.globalAlpha = 0.18;
    disc(nx + 15 - side * 4, 108, 8, "#8a7a62");
    ctx.globalAlpha = 1;
    if (side > 0) {
      shrub(nx + 8, 126);
      bananaPlant(nx + 18, 127, 1);
    } else {
      bananaPlant(nx + 13, 127, 1.1);
      grassTuft(nx + 6, 126);
    }
    // jardinera
    rrect(
      nx - 2,
      126,
      34,
      11,
      "#f1eadf",
      side < 0 ? 4 : 0,
      side > 0 ? 4 : 0,
      0,
      0,
    );
    R(nx - 2, 126, 34, 1, "#faf6ef");
    for (let i = 0; i < 14; i++)
      R(nx + 1 + i * 2, 125 + (i % 2), 2, 1, i % 3 ? "#ffffff" : "#e3dccf");
  });

  // puerta en arco
  fillArch(160, 90, 11, 140, "#d7cbb9"); // marco hundido
  fillArch(160, 92, 9, 140, "#fff0d2"); // luz interior
  const o = Math.round(state.door * 9);
  const spring = 101;
  for (let y = 92; y < 140; y++) {
    const s = archSpan(y, 160, spring, 9, 140);
    if (!s) continue;
    const segs = [
      [s[0], 160 - o],
      [160 + o, s[1]],
    ];
    segs.forEach(([a, b], k) => {
      const a2 = Math.max(a, s[0]),
        b2 = Math.min(b, s[1]);
      if (b2 > a2) {
        R(a2, y, b2 - a2, 1, "#ece3d5");
        // panel interior en arco
        const inner = archSpan(y, k ? 160 + o + 4 : 160 - o - 4, 100, 3, 134);
        if (inner) {
          const ia = Math.max(inner[0], a2),
            ib = Math.min(inner[1], b2);
          if (ib > ia) R(ia, y, ib - ia, 1, "#e3d8c8");
        }
      }
    });
    if (o === 0) R(160, y, 1, 1, "#cbbda8");
  }
  // escalón
  rrect(146, 139, 28, 3, "#f3ede3", 1, 1);

  // bloques laterales (delante)
  adobeBlock(8, 50, 104, 90, 12, "right");
  adobeBlock(208, 50, 104, 90, 12, "left");

  // indicación para entrar
  if (state.phase === "atDoor") {
    const a = state.hoverBuilding
      ? 0.55
      : 0.2 + Math.sin(state.tick / 12) * 0.12;
    ctx.globalAlpha = a;
    fillArch(160, 86, 15, 142, "#fff6c8");
    ctx.globalAlpha = 1;
    fillArch(160, 92, 9, 140, "rgba(255,240,200,.25)");
  }
}

function drawExterior() {
  // cielo azul
  for (let y = 0; y < 120; y++)
    R(0, y, W, 1, mix("#4f86d6", "#b9d3f0", y / 120));
  clouds.forEach(drawCloud);

  // montañas lejanas
  for (let x = 0; x < W; x++) {
    const h = 112 + Math.round(4 * Math.sin(x / 30) + 2 * Math.sin(x / 9));
    if (x > 250) R(x, h - 4, 1, 124 - h, "#c3d2e6");
    R(x, 116 + Math.round(Math.sin(x / 22) * 1.5), 1, 6, "#e6ddce");
  }

  // arena
  for (let y = 120; y < H; y++)
    R(0, y, W, 1, mix("#e8dfd0", "#efe8dc", (y - 120) / 60));
  SAND.cracks.forEach((seg) =>
    seg.forEach(([x, y]) => R(x, y, 1, 1, "#d9cfbe")),
  );
  SAND.specks.forEach(([x, y, d]) => R(x, y, 1, 1, d ? "#ddd3c2" : "#f7f2e8"));

  // sendero de piedras
  [
    [160, 147, 11, 2],
    [150, 153, 12, 3],
    [138, 160, 13, 3],
    [127, 168, 14, 3],
    [118, 177, 15, 4],
  ].forEach(([x, y, rx, ry]) => {
    ellipse(x, y + 1, rx, ry, "#c9c0b1");
    ellipse(x, y, rx, ry, "#dcd6cb");
    R(x - rx + 3, y - ry + 1, rx, 1, "#ebe6dd");
  });

  drawBuilding();

  // personajes
  walkers.forEach((w) => w.draw(1));

  // flecha sobre el personaje señalado
  if (state.hovered) {
    const h = state.hovered;
    const b = Math.round(Math.sin(state.tick / 7) * 1.5);
    drawPixels(
      ARROW,
      Math.round(h.x) - 2,
      Math.round(h.y) - 26 + b,
      "#ffd34d",
      1,
      OUTLINE,
    );
  }

  // primer plano: piedras, tronco, pasto
  driftwood(6, 172);
  rock(36, 160, 1.3);
  grassTuft(52, 166);
  rock(262, 162, 1.4);
  rock(292, 168, 1.2);
  grassTuft(276, 172);
  grassTuft(98, 150);

  // confeti de victoria
  confetti.forEach((p) => R(p.x, p.y, 2, 2, p.c));

  // polvo de arena
  dust.forEach((p) => {
    ctx.globalAlpha = 0.6;
    R(p.x, p.y, 2, 1, "#fffaf0");
  });
  ctx.globalAlpha = 1;
}

/* ---------------- Dibujo: recepción ---------------- */
const WALL_SPECKS = (() => {
  const rnd = seeded(42),
    out = [];
  for (let i = 0; i < 260; i++) out.push([rnd() * W, rnd() * 150, rnd() < 0.5]);
  return out;
})();

function glassCounter(x, y, w, h) {
  // halo de luz
  ctx.globalAlpha = 0.25;
  rrect(x - 6, y - 4, w + 12, h + 8, "#fff6e0", 6, 6, 0, 0);
  ctx.globalAlpha = 1;
  R(x, y, w, h, "#e9dfca");
  // bloques de vidrio con medidas variadas
  const cols = [0, 20, 30, 46, 62, 78, 94, 110, 126, 136, 152, 168, 180, w];
  const rows = [5, 22, 40, h];
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < cols.length - 1; c++) {
      const cx = x + cols[c],
        cy = y + rows[r];
      const cw = cols[c + 1] - cols[c],
        ch = rows[r + 1] - rows[r];
      R(cx + 1, cy + 1, cw - 2, ch - 2, (c + r) % 3 ? "#f7f0e1" : "#fbf6ec");
      R(cx + 1, cy + 1, cw - 2, 1, "#fffdf8");
      R(cx + 1, cy + 1, 1, ch - 2, "#fffaf1");
      R(cx + 1, cy + ch - 2, cw - 2, 1, "#dccfb4");
      if ((c * 7 + r * 3) % 5 === 0 && cw > 12) {
        // sub-bloques
        R(cx + cw / 2, cy + 1, 1, ch - 2, "#d6c9ad");
        R(cx + 1, cy + ch / 2, cw - 2, 1, "#d6c9ad");
      }
    }
  }
  // cubierta
  R(x - 1, y, w + 2, 5, "#e3d8c1");
  R(x - 1, y, w + 2, 1, "#fffaf0");
  R(x - 1, y + 4, w + 2, 1, "#cfc1a5");
}

function drawReception() {
  // pared curva de concreto (más oscura hacia los costados)
  for (let x = 0; x < W; x++) {
    const t = ((x - 160) / 160) ** 2;
    R(x, 0, 1, 150, mix("#d9d0c7", "#aca197", t));
  }
  WALL_SPECKS.forEach(([x, y, d]) =>
    R(x, y, 1, 1, d ? "rgba(120,105,95,.12)" : "rgba(255,255,255,.18)"),
  );

  // cielo raso curvo
  for (let x = 0; x < W; x++) {
    const yb = 8 + Math.round(5 * (1 - ((x - 160) / 160) ** 2));
    R(x, 0, 1, yb, "#e7e1d9");
    R(x, yb, 1, 1, "#a99e93");
  }

  // repisa empotrada iluminada
  R(70, 52, 180, 26, "#b9aea2");
  for (let y = 0; y < 23; y++)
    R(71, 53 + y, 178, 1, mix("#f8f3ec", "#e9e1d6", y / 23));
  R(71, 53, 178, 2, "#d2c8bc");
  R(71, 75, 178, 2, "#fbf8f3");
  ctx.globalAlpha = 0.25;
  R(70, 78, 180, 6, "#fff6e6");
  ctx.globalAlpha = 1;
  // botellas
  R(82, 63, 4, 12, "#cfc8bc");
  R(83, 60, 2, 3, "#cfc8bc");
  R(82, 63, 1, 12, "#e5dfd5");
  R(92, 68, 5, 7, "#c9c2b6");
  R(92, 68, 1, 7, "#e0dacf");
  R(103, 72, 8, 3, "#d3ccc0");

  // monitor colgante
  R(174, 0, 2, 14, "#ece7e0");
  R(164, 14, 22, 2, "#ece7e0");
  R(164, 14, 2, 10, "#ece7e0");
  R(184, 14, 2, 10, "#ece7e0");
  rrect(160, 18, 30, 26, "#d5cfc6", 3, 3, 3, 3);
  rrect(160, 18, 28, 26, "#f3f0eb", 3, 3, 3, 3);
  R(163, 21, 22, 18, "#2a292b");
  drawPixels(FS, 165, 27, "#8f8b86");
  R(173, 41, 2, 1, "#9b958d");

  // recepcionista (detrás del mesón)
  receptionist.draw(2);

  // mesón de bloques de vidrio
  glassCounter(80, 98, 190, 54);

  // sobre el mesón: frasco con piedras, tableta y florero con rama
  ctx.globalAlpha = 0.55;
  rrect(162, 84, 14, 14, "#eef2f2", 4, 4, 2, 2);
  ctx.globalAlpha = 1;
  [
    [165, 95],
    [169, 94],
    [173, 95],
    [167, 91],
    [171, 91],
    [169, 88],
  ].forEach(([x, y]) => disc(x, y, 2, "#a9aba5"));
  R(164, 82, 10, 2, "#e2e6e6");
  R(168, 80, 2, 2, "#d5dada");
  R(165, 84, 1, 12, "rgba(255,255,255,.7)");

  R(209, 96, 2, 3, "#8b8580");
  R(205, 98, 10, 1, "#8b8580");
  rrect(200, 71, 19, 25, "#2a292b", 1, 1, 1, 1);
  drawPixels(FS, 200, 79, "#8f8b86");

  ctx.globalAlpha = 0.6;
  disc(258, 92, 6, "#151717");
  ctx.globalAlpha = 1;
  R(253, 93, 11, 4, "rgba(190,210,210,.6)");
  R(257, 98 - 14, 1, 14, "#2b2725");
  R(258, 84, 1, 1, "#2b2725");
  for (let i = 0; i < 9; i++) {
    R(258 + i * 0.6, 84 - i, 1, 1, "#2b2725");
    R(257 - i * 0.5, 82 - i * 0.8, 1, 1, "#2b2725");
  }
  for (let i = 0; i < 5; i++) R(262 + i, 78 - i * 0.5, 1, 1, "#2b2725");

  // piso con borde curvo
  for (let x = 0; x < W; x++) {
    const yf = 150 + Math.round(4 * ((x - 160) / 160) ** 2);
    R(x, yf, 1, H - yf, mix("#cbc1b6", "#b4a99e", ((x - 160) / 160) ** 2));
    R(x, yf, 1, 1, "#a79c90");
  }
  ctx.globalAlpha = 0.18;
  ellipse(175, 160, 110, 6, "#fff6e6");
  ctx.globalAlpha = 1;

  // sillón oscuro (abajo a la izquierda)
  rrect(0, 142, 30, 18, "#5c534c", 0, 6, 2, 0);
  rrect(0, 156, 44, 10, "#6a6058", 0, 4, 2, 0);
  R(0, 166, 46, 2, "#2f2b28");
  R(28, 150, 18, 2, "#2f2b28");
  R(44, 150, 2, 18, "#2f2b28");
  R(40, 168, 2, 12, "#2f2b28");

  // personaje elegido
  player.draw(2);
}

/* ---------------- Bucle principal (60 pasos/seg) ---------------- */
const STEP = 1000 / 60;
let last = performance.now(),
  acc = 0;

function draw() {
  ctx.imageSmoothingEnabled = false;
  if (state.scene === "exterior") drawExterior();
  else if (state.scene === "therapy") {
    if (activeGame) activeGame.draw();
  } else drawReception();
}

function loop(now) {
  acc += Math.min(100, now - last);
  last = now;
  while (acc >= STEP) {
    update();
    acc -= STEP;
  }
  draw();
  requestAnimationFrame(loop);
}

setupExterior();
requestAnimationFrame(loop);

function isRotatedPortrait() {
  return window.matchMedia("(orientation: portrait) and (max-width: 900px)")
    .matches;
}

function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  if (isRotatedPortrait()) {
    return {
      x: ((e.clientY - r.top) * W) / r.height,
      y: ((r.right - e.clientX) * H) / r.width,
    };
  }
  return {
    x: ((e.clientX - r.left) * W) / r.width,
    y: ((e.clientY - r.top) * H) / r.height,
  };
}

document.addEventListener(
  "click",
  function iniciarAudio() {
    if (state.scene === "exterior" && state.phase !== "win") {
      playMusic(soundInicio);
    }
  },
  { once: true },
);
