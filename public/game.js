// =====================================================================
// game.js — oyunun özü
//
// Oyun iki rejimdən ibarətdir:
//   "classic" → 1-ci səviyyə: sadə dino oyunu (yalnız tullanmaq, kaktus və quşlar)
//               100 xalda "YOUR DINO" keçidi olur və menyu açılır
//   "full"    → 2-ci səviyyədən: sənin personajın, vurmaq, düşmənlər, boss, bonuslar
//
// Vəziyyət (state):
//   "title"      → başlanğıc ekranı
//   "playing"    → oyun gedir
//   "transition" → "YOUR DINO" keçidi (3 saniyə maneəsiz qaçış)
//   "menu"       → menyu açıqdır (keçiddən sonra və ya fasilədə)
//   "over"       → oyun bitdi
//
// Bölmələr:
//   1. Personaj + kolleksiya + öz şəklinlə personaj
//   2. Oyun qaydaları (rəqəmləri dəyişib sına!)
//   3. Ekran ölçüsü (tam ekran), vəziyyət, idarəetmə
//   4. Menyu (Character, Sound, fasilə)
//   5. Klassik rejim (1-ci səviyyə) və "YOUR DINO" keçidi
//   6. Tam rejim: düşmənlər, maneələr, boss, bonuslar
//   7. Fon
//   8. Çəkmək
//   9. Ekran yazıları
//  10. Səs
// =====================================================================


// ===================== 1. PERSONAJ =====================

// AI işləməsə və ya hələ personaj yaradılmayıbsa, bu istifadə olunur
const DEFAULT_CHARACTER = {
  look: {
    name: "Ninja Cat",
    bodyColor: "#534AB7",
    accentColor: "#E24B4A",
    eyeColor: "#111111",
    topper: "ears",
    width: 28,
    height: 34,
  },
  attack: {
    name: "Fireball",
    color: "#D85A30",
    color2: "#EF9F27",
    shape: "circle",
    size: 7,
    speed: 9,
  },
  voice: null,     // ElevenLabs-in oxuduğu döyüş sözü (mp3). null = yoxdur
  battleCry: "",   // döyüş sözünün mətni
};

// localStorage = brauzerin kiçik yaddaşı. İnternet olmasa da işləyir.
// try/catch: yaddaş bloklanıbsa, oyun yenə də sınmasın.
function storageGet(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); return true; } catch (e) { console.warn("Yaddaşa yazmaq alınmadı:", e); return false; }
}
function storageRemove(key) {
  try { localStorage.removeItem(key); } catch (e) {}
}

let character = loadCharacter();

function loadCharacter() {
  try {
    const saved = JSON.parse(storageGet("myCharacter"));
    if (saved) return clean(saved);
  } catch (e) {}
  return DEFAULT_CHARACTER;
}

// Yeni personajı saxlayır və kolleksiyaya əlavə edir (creator.js və şəkil forması istifadə edir)
function saveCharacter(newCharacter) {
  character = clean(newCharacter);
  storageSet("myCharacter", JSON.stringify(character));
  addToCollection(character);
}

// Hazırkı personaja ElevenLabs səsi verir (Sound → Create with ElevenLabs)
function setCharacterVoice(audio, text) {
  const updated = clean({ ...character, voice: audio, battleCry: text });
  const id = getCurrentId();
  if (id === "default") {
    saveCharacter(updated); // standart personaj dəyişmir: səsli surəti kolleksiyaya düşür
    return;
  }
  character = updated;
  storageSet("myCharacter", JSON.stringify(character));
  setCollection(getCollection().map((e) => (e.id === id ? { id, char: character } : e)));
  renderCollection();
}

function resetCharacter() {
  storageRemove("myCharacter");
  character = DEFAULT_CHARACTER;
  setCurrentId("default");
  renderCollection();
}

// AI bəzən səhv dəyər qaytarır (məsələn, "red" əvəzinə "#FF0000" lazımdır).
// Bu funksiya hər dəyəri yoxlayır; səhvdirsə, standart dəyəri qoyur.
function clean(ch) {
  const d = DEFAULT_CHARACTER;
  const L = ch.look || {};
  const A = ch.attack || {};

  const color = (value, fallback) => (/^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback);
  const num = (value, min, max, fallback) =>
    typeof value === "number" ? Math.min(max, Math.max(min, value)) : fallback;
  const pick = (value, list, fallback) => (list.includes(value) ? value : fallback);
  const text = (value, fallback) => String(value || fallback).slice(0, 30);

  // Öz şəkli (istəyə bağlı): yalnız brauzerdə yaradılmış kiçik PNG qəbul edirik
  const image = typeof L.image === "string" && L.image.startsWith("data:image/png;base64,") && L.image.length < 300000
    ? L.image : null;

  return {
    look: {
      image,
      name: text(L.name, d.look.name),
      bodyColor: color(L.bodyColor, d.look.bodyColor),
      accentColor: color(L.accentColor, d.look.accentColor),
      eyeColor: color(L.eyeColor, d.look.eyeColor),
      topper: pick(L.topper, ["ears", "antenna", "spikes", "hat", "horns", "none"], d.look.topper),
      width: num(L.width, 20, 40, d.look.width),
      height: num(L.height, 28, 48, d.look.height),
    },
    attack: {
      name: text(A.name, d.attack.name),
      color: color(A.color, d.attack.color),
      color2: color(A.color2, d.attack.color2),
      shape: pick(A.shape, ["circle", "diamond", "zigzag", "star"], d.attack.shape),
      size: num(A.size, 4, 14, d.attack.size),
      speed: num(A.speed, 6, 14, d.attack.speed),
    },
    voice: typeof ch.voice === "string" && ch.voice.startsWith("data:audio") ? ch.voice : null,
    battleCry: text(ch.battleCry, ""),
  };
}

// ---------- Kolleksiya: 4-ə qədər personaj saxlanır, oflayn da işləyir ----------

const COLLECTION_MAX = 4;

function getCollection() {
  try {
    const list = JSON.parse(storageGet("aiDinoCollection"));
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function setCollection(list) {
  storageSet("aiDinoCollection", JSON.stringify(list));
}

function getCurrentId() { return storageGet("aiDinoCurrent") || "default"; }
function setCurrentId(id) { storageSet("aiDinoCurrent", id); }

function addToCollection(ch) {
  const id = String(Date.now());
  const list = [{ id, char: ch }, ...getCollection()].slice(0, COLLECTION_MAX); // ən yenisi əvvəldə
  setCollection(list);
  setCurrentId(id);
  renderCollection();
}

function selectCharacter(id) {
  if (id === "default") { resetCharacter(); return; }
  const entry = getCollection().find((e) => e.id === id);
  if (!entry) return;
  character = clean(entry.char);
  storageSet("myCharacter", JSON.stringify(character));
  setCurrentId(id);
  renderCollection();
}

function deleteCharacter(id) {
  setCollection(getCollection().filter((e) => e.id !== id));
  if (getCurrentId() === id) resetCharacter();
  else renderCollection();
}

// Kolleksiya kartlarını menyuda göstərir
function renderCollection() {
  const box = document.getElementById("collection");
  if (!box) return;
  box.innerHTML = "";
  const current = getCurrentId();
  const entries = [{ id: "default", char: DEFAULT_CHARACTER }, ...getCollection()];

  for (const entry of entries) {
    const ch = clean(entry.char);
    const card = document.createElement("div");
    card.className = "card" + (entry.id === current ? " selected" : "");

    // Kiçik önizləmə: öz şəkli varsa <img>, yoxsa canvas-da çəkilmiş personaj
    if (ch.look.image) {
      const img = document.createElement("img");
      img.className = "card-img";
      img.src = ch.look.image;
      img.alt = "";
      card.appendChild(img);
    } else {
      const mini = document.createElement("canvas");
      mini.width = 64;
      mini.height = 64;
      drawCharacter(mini.getContext("2d"), ch.look, 32, 60, { scale: 0.75 });
      card.appendChild(mini);
    }

    // Ad: textContent ilə (AI-dan gəlir, ona görə innerHTML istifadə etmirik)
    const name = document.createElement("div");
    name.className = "card-name";
    name.textContent = (entry.id === "default" ? "Default" : ch.look.name) + (ch.voice ? " 🔊" : "");
    card.appendChild(name);

    const play = document.createElement("button");
    play.textContent = entry.id === current ? "Selected" : "Use";
    play.onclick = () => selectCharacter(entry.id);
    card.appendChild(play);

    if (entry.id !== "default") {
      const del = document.createElement("button");
      del.className = "card-delete";
      del.textContent = "✕";
      del.title = "Delete";
      del.onclick = () => deleteCharacter(entry.id);
      card.appendChild(del);
    }
    box.appendChild(card);
  }

  // "+" kartı: cihazdan şəkil ilə personaj əlavə etmək (internet lazım deyil)
  const add = document.createElement("button");
  add.className = "card add-card";
  add.innerHTML = '<span class="plus">+</span><span class="card-name">Add from device</span>';
  add.onclick = () => showTab("character", "device");
  box.appendChild(add);

  const nameEl = document.getElementById("currentCharName");
  if (nameEl) nameEl.textContent = character.look.name;
}

// ---------- Öz şəklinlə personaj: tamamilə oflayn ----------
// Şəkil cihazdan brauzerə oxunur, kiçildilir (maks. 96 piksel) və PNG kimi yaddaşda saxlanır.
// Heç bir serverə və ya API-yə göndərilmir.

let manualImage = null; // hazırlanmış şəkil: { src, width, height }

function resetManualForm() {
  manualImage = null;
  document.getElementById("manualImage").value = "";
  document.getElementById("manualName").value = "";
  document.getElementById("manualPreview").hidden = true;
}

// Şəkli oxuyub kiçildir. Nəticə: kiçik PNG (data URL) + oyundakı ölçüsü
function prepareImage(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) return reject(new Error("Please choose an image file."));
    if (file.size > 8 * 1024 * 1024) return reject(new Error("This image is too large (max 8 MB)."));

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("This image format is not supported."));
      img.onload = () => {
        const max = 96;
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * k));
        c.height = Math.max(1, Math.round(img.height * k));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);

        // Oyundakı ölçü: hündürlük 44, en şəklin nisbətinə görə (20–40 arası)
        const height = 44;
        const width = Math.min(40, Math.max(20, Math.round(height * (c.width / c.height))));
        resolve({ src: c.toDataURL("image/png"), width, height });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function setupManualForm() {
  const fileInput = document.getElementById("manualImage");
  if (!fileInput) return;
  const status = document.getElementById("manualStatus");
  const preview = document.getElementById("manualPreview");

  fileInput.onchange = async () => {
    status.textContent = "";
    try {
      manualImage = await prepareImage(fileInput.files[0]);
      preview.src = manualImage.src;
      preview.hidden = false;
    } catch (err) {
      manualImage = null;
      preview.hidden = true;
      status.textContent = err.message;
    }
  };

  document.getElementById("manualSave").onclick = () => {
    const name = document.getElementById("manualName").value.trim();
    if (!manualImage) { status.textContent = "Choose a picture first."; return; }
    if (!name) { status.textContent = "Give your character a name."; return; }

    const shape = document.getElementById("manualShape").value;
    const color = document.getElementById("manualColor").value;
    const shapeNames = { circle: "Orb", diamond: "Crystal", zigzag: "Bolt", star: "Star" };

    saveCharacter({
      look: { name, image: manualImage.src, width: manualImage.width, height: manualImage.height, topper: "none" },
      attack: { name: shapeNames[shape] || "Shot", color, color2: "#FFFFFF", shape, size: 8, speed: 10 },
      voice: null,
      battleCry: "",
    });
    resetManualForm();
    status.textContent = `${name} is ready!`;
  };
}


// ===================== 2. OYUN QAYDALARI =====================
// Bu rəqəmləri dəyiş, səhifəni yenilə və nə dəyişdiyinə bax.

const RULES = {
  // --- Klassik rejim (1-ci səviyyə) ---
  classicGoal: 100,       // bu xala çatanda "YOUR DINO" keçidi olur
  classicSpeed: 6,        // başlanğıc sürət
  classicAccel: 0.002,    // hər kadrda sürət nə qədər artır
  classicMaxSpeed: 9,
  birdsFrom: 40,          // bu xaldan sonra quşlar çıxır
  transitionFrames: 240,  // keçid neçə kadr çəkir (~4 saniyə: 3 s qaçış + loqo)

  // --- Tam rejim (2-ci səviyyədən) ---
  levelEvery: 10,      // neçə mərhələdən bir səviyyə artır (hər səviyyənin sonunda BOSS çıxır)
  baseDamage: 1,       // başlanğıc zərbə gücü
  damagePerLevel: 1,   // hər səviyyədə zərbə nə qədər artır
  baseRange: 150,      // başlanğıc vuruş məsafəsi (piksel)
  rangePerLevel: 70,   // hər səviyyədə məsafə nə qədər artır
  baseSpeed: 4,        // düşmənlərin başlanğıc sürəti
  speedPerLevel: 0.5,  // hər səviyyədə düşmənlər nə qədər sürətlənir
  gravity: 0.55,       // cazibə qüvvəsi (böyük = tez düşür)
  jumpPower: 11,       // tullanma gücü
  shootCooldown: 18,   // iki vuruş arasında neçə kadr gözləmək lazımdır
  spawnBase: 95,       // düşmənlər arası başlanğıc fasilə (kadr). Böyük = asan
  spawnPerLevel: 12,   // hər səviyyədə fasilə nə qədər qısalır
  spawnMin: 45,        // fasilə bundan qısa olmur
  minEnemyGap: 220,    // iki düşmən arasında minimum məsafə (piksel) — ədalət üçün
  comboWindow: 90,     // kombo üçün iki öldürmə arasındakı maksimum vaxt (kadr, ~1.5 s)
  obstacleFrom: 3,     // maneələr bu mərhələdən sonra çıxır
  hardStage: 50,       // bu mərhələdən sonra "tullan və vur" çətinliyi başlayır
  lifeEvery: 100,      // hər neçə mərhələdə boss əlavə can buraxır
  powerUpChance: 0.1,  // düşmən öləndə bonus düşmə ehtimalı (10%)
  invincibleFrames: 90 // can itirəndən sonra neçə kadr toxunulmaz qalır (~1.5 s)
};

// Düşmən növləri. weight = nə qədər tez-tez çıxır.
// guard: qalxanlıdır — yerdən atılan güllə sekir, yalnız HAVADA ikən atılan güllə dəyir.
const ENEMY_TYPES = {
  walker: { w: 24, h: 28, speedMul: 1.0, color: "#A32D2D", minLevel: 1, minStage: 0, weight: 5,
            hp: (stage, lvl) => 1 + Math.floor(stage / 8) },
  runner: { w: 18, h: 20, speedMul: 1.6, color: "#D85A30", minLevel: 2, minStage: 0, weight: 3,
            hp: () => 1 },
  tank:   { w: 34, h: 40, speedMul: 0.7, color: "#3C3489", minLevel: 2, minStage: 0, weight: 2,
            hp: (stage, lvl) => 3 + lvl },
  flyer:  { w: 24, h: 18, speedMul: 1.0, color: "#0F6E56", minLevel: 1, minStage: 5, weight: 2,
            hp: () => 1, flying: true },
  guard:  { w: 26, h: 44, speedMul: 0.8, color: "#444441", minLevel: 1, minStage: 50, weight: 3,
            hp: (stage, lvl) => 2 * (1 + Math.floor((lvl - 1) / 2)), shielded: true },
};

// Maneələr: vurmaq olmur, yalnız üstündən tullanmaq
const OBSTACLE_TYPES = {
  cactus: { w: 18, h: 36 },
  router: { w: 30, h: 24 }, // sınıq Wi-Fi router :)
};

// Bonuslar (power-up)
const POWERUPS = {
  shield: { color: "#378ADD", label: "SHIELD" },        // bir zərbəyə dözür
  double: { color: "#EF9F27", label: "DOUBLE SHOT" },   // 5 saniyə ikiqat atəş
  slow:   { color: "#7F77DD", label: "SLOW MOTION" },   // 3 saniyə hər şey yavaşlayır
  life:   { color: "#E24B4A", label: "EXTRA LIFE" },    // yalnız bossdan düşür
};

// Klassik dino-nun ölçüsü (toqquşma üçün)
const CLASSIC_DINO = { width: 30, height: 40 };

// Səviyyə, zərbə və məsafə "mərhələ" sayından hesablanır
function level() { return 1 + Math.floor(stage / RULES.levelEvery); }
function damage() { return RULES.baseDamage + (level() - 1) * RULES.damagePerLevel; }
function range() { return RULES.baseRange + (level() - 1) * RULES.rangePerLevel; }
function enemySpeed() {
  const hard = stage >= RULES.hardStage ? 0.5 : 0; // 50-ci mərhələdən sonra bir az da sürətli
  return RULES.baseSpeed + (level() - 1) * RULES.speedPerLevel + hard;
}
function timeScale() { return slowTimer > 0 ? 0.5 : 1; } // "slow motion" bonusu
function isBossStage() { return stage % RULES.levelEvery === RULES.levelEvery - 1; } // 19, 29, 39...
function playerDims() { return mode === "classic" ? CLASSIC_DINO : character.look; }


// ===================== 3. EKRAN, VƏZİYYƏT, İDARƏETMƏ =====================

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// Tam ekran: oyunun hündürlüyü həmişə 340 "oyun pikseli"dir, eni ekranın formasına görə dəyişir.
// Canvas ekrana sığacaq qədər böyüdülür; kəskin görünsün deyə real piksel sıxlığı da nəzərə alınır.
let W = 800, H = 340, GROUND = H - 44, pixelK = 1;

function resize() {
  const aspect = window.innerWidth / window.innerHeight;
  W = Math.round(Math.min(1600, Math.max(480, H * aspect)));
  GROUND = H - 44;
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = Math.round(W * scale) + "px";
  canvas.style.height = Math.round(H * scale) + "px";
  canvas.width = Math.round(W * scale * dpr);
  canvas.height = Math.round(H * scale * dpr);
  pixelK = canvas.width / W;
  makeSky();
}
window.addEventListener("resize", resize);

let mode = "classic";
let state = "title";
let menuContext = "unlock"; // "unlock" (keçiddən sonra) və ya "pause"
let frame = 0;              // ümumi kadr sayğacı (animasiyalar üçün)
let player, enemies, shots, particles, floaters, obstacles, powerups, bossShots, boss;
let classicObs = [], score = 0, classicSpeed = 0, nextObsIn = 0, transitionTimer = 0;
let stage = 0, kills = 0, combo = 0, bestCombo = 0, lastKillFrame = -999, comboTimer = 0;
let spawnTimer = 0, obstacleTimer = 0, cooldown = 0, message = "", messageTimer = 0;
let shake = 0, levelFlash = 0, bigText = "", bigTextTimer = 0, introTimer = 0;
let deathFrame = 0, newRecord = false, muted = false;
let lives = 1, invincible = 0, shieldOn = false, doubleTimer = 0, slowTimer = 0;
let shownGuardHint = false;
let best = Number(storageGet("aiDinoBest")) || 0;      // tam rejimdə ən uzaq mərhələ
let hiScore = Number(storageGet("aiDinoHi")) || 0;     // klassik rejimdə ən yüksək xal

const isTouch = window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;

function newPlayer() {
  return { x: 90, y: GROUND, vy: 0, landTimer: 0, attackTimer: 0, blinkTimer: 120, deathAnim: 0 };
}

function resetCommon() {
  player = newPlayer();
  enemies = []; shots = []; particles = []; floaters = [];
  obstacles = []; powerups = []; bossShots = []; boss = null;
  shake = 0; levelFlash = 0; bigTextTimer = 0; messageTimer = 0; newRecord = false;
  lives = 1; invincible = 0; shieldOn = false; doubleTimer = 0; slowTimer = 0; shownGuardHint = false;
}

// Klassik rejimdən başla (hər yeni oyun buradan başlayır)
function startGame() {
  resetCommon();
  mode = "classic";
  classicObs = [];
  score = 0;
  stage = 0;
  classicSpeed = RULES.classicSpeed;
  nextObsIn = 300;
  state = "playing";
}

// Menyudan "Continue" → tam rejim 2-ci səviyyədən başlayır
function startFull() {
  const keepY = player ? player.y : GROUND;
  resetCommon();
  player.y = keepY;
  mode = "full";
  stage = RULES.levelEvery; // 1-ci səviyyə klassik idi → 2-ci səviyyə
  kills = 0; combo = 0; bestCombo = 0; comboTimer = 0; lastKillFrame = -999;
  spawnTimer = 90; obstacleTimer = 240; cooldown = 0;
  introTimer = 300; // idarəetməni 5 saniyə göstər
  state = "playing";
  showBigText("LEVEL 2!", 60);
  playVoice();
}

function showMessage(text) {
  message = text;
  messageTimer = 90; // ~1.5 saniyə görünür
}

function showBigText(text, frames = 60) {
  bigText = text;
  bigTextTimer = frames;
}

// Space / toxunma / klik: vəziyyətə görə müxtəlif iş görür
function primaryAction() {
  if (state === "title") startGame();
  else if (state === "over") { if (frame - deathFrame > 42) startGame(); } // 0.7 s gözləmə
  else if (state === "playing" || state === "transition") jump();
}

function jump() {
  if (player.y >= GROUND) {          // yalnız yerdə olanda tullana bilər
    player.vy = -RULES.jumpPower;
    playJumpSound();
  }
}

function shoot() {
  if (mode !== "full" || state !== "playing" || cooldown > 0) return;
  cooldown = RULES.shootCooldown;
  player.attackTimer = 6;
  const startX = player.x + character.look.width / 2;
  const y = player.y - character.look.height / 2;
  const fromAir = player.y < GROUND - 4; // havadan atılan güllə qalxanı keçir
  // Havadan atılan güllə yavaş-yavaş aşağı enir ("dalış")
  const vy = fromAir ? Math.min(3, Math.max(0, (GROUND - 30 - y) / 45)) : 0;
  shots.push({ x: startX, y, vy, startX, fromAir });
  if (doubleTimer > 0) shots.push({ x: startX, y: y - 12, vy, startX, fromAir }); // ikiqat atəş
  playAttackSound();
}

function toggleMute() {
  muted = !muted;
  if (muted && currentVoice) currentVoice.pause();
  showMessage(muted ? "Sound off" : "Sound on");
}

// Klaviatura (menyuda yazı yazarkən oyun düymələri işləməsin)
document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
  if (state === "menu") {
    if (e.code === "KeyP" || e.code === "Escape") {
      if (currentPanel !== "menu") showPanel("menu");
      else if (menuContext === "pause") closeMenu();
    }
    return;
  }
  if (e.code === "Space" || e.code === "ArrowUp") { e.preventDefault(); primaryAction(); }
  if (e.code === "KeyX") shoot();
  if ((e.code === "KeyP" || e.code === "Escape") && state === "playing") openMenu("pause");
  if (e.code === "KeyM") toggleMute();
});
canvas.addEventListener("click", primaryAction);

// Toxunma: klassik rejimdə hər yer = tullan; tam rejimdə sol = tullan, sağ = vur
canvas.addEventListener("touchstart", (e) => {
  e.preventDefault(); // səhifə sürüşməsin və klik ikiqat işləməsin
  const rect = canvas.getBoundingClientRect();
  for (const t of e.changedTouches) {
    const x = ((t.clientX - rect.left) / rect.width) * W;
    if (state !== "playing" || mode === "classic") { primaryAction(); return; }
    // Sağ yuxarı küncə toxunmaq = fasilə menyusu
    const y = ((t.clientY - rect.top) / rect.height) * H;
    if (x > W - 60 && y < 50) { openMenu("pause"); return; }
    if (x < W / 2) jump(); else shoot();
  }
}, { passive: false });

// Başqa vərəqəyə keçəndə avtomatik fasilə
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state === "playing") openMenu("pause");
});


// ===================== 4. MENYU =====================

const overlay = document.getElementById("overlay");
let currentPanel = "menu";
let stateBeforeMenu = "playing";

function controlsHTML() {
  if (isTouch) {
    return "<b>Tap left half</b> jump<br><b>Tap right half</b> attack<br><b>Tap top-right</b> pause menu";
  }
  return "<b>Space / ↑</b> jump<br><b>X</b> attack<br><b>P / Esc</b> pause menu<br><b>M</b> mute";
}

function openMenu(context) {
  menuContext = context;
  stateBeforeMenu = state;
  state = "menu";
  const isPause = context === "pause";
  document.getElementById("menuTitle").textContent = isPause ? "Paused" : "Customize your dino";
  document.getElementById("menuSub").textContent = isPause
    ? "Change your character or sounds, then resume."
    : "Make it yours. You can change it later from the pause menu.";
  const info = document.getElementById("controlsInfo");
  info.innerHTML = controlsHTML();
  document.getElementById("btnContinue").textContent = isPause ? "Resume" : "Continue";
  renderCollection();
  showPanel("menu");
  overlay.hidden = false;
}

function closeMenu() {
  overlay.hidden = true;
  if (menuContext === "unlock") startFull();
  else state = stateBeforeMenu === "transition" ? "transition" : "playing";
  canvas.focus && canvas.focus();
}

function showPanel(name) {
  currentPanel = name;
  document.getElementById("menuPanel").hidden = name !== "menu";
  document.getElementById("characterPanel").hidden = name !== "character";
  document.getElementById("soundPanel").hidden = name !== "sound";
  if (name === "sound" && typeof loadVoices === "function") loadVoices(); // creator.js
}

function showTab(panel, tab) {
  showPanel(panel);
  if (panel === "character") {
    document.getElementById("tabGemini").classList.toggle("active", tab === "gemini");
    document.getElementById("tabDevice").classList.toggle("active", tab === "device");
    document.getElementById("geminiForm").hidden = tab !== "gemini";
    document.getElementById("manualForm").hidden = tab !== "device";
  } else {
    document.getElementById("tabEleven").classList.toggle("active", tab === "eleven");
    document.getElementById("tabSoundDevice").classList.toggle("active", tab === "device");
    document.getElementById("elevenForm").hidden = tab !== "eleven";
    document.getElementById("soundDevice").hidden = tab !== "device";
  }
}

function setupMenu() {
  document.getElementById("btnCharacter").onclick = () => showPanel("character");
  document.getElementById("btnSound").onclick = () => showPanel("sound");
  document.getElementById("btnContinue").onclick = closeMenu;
  document.querySelectorAll(".panel .back").forEach((b) => (b.onclick = () => showPanel("menu")));
  document.getElementById("tabGemini").onclick = () => showTab("character", "gemini");
  document.getElementById("tabDevice").onclick = () => showTab("character", "device");
  document.getElementById("tabEleven").onclick = () => showTab("sound", "eleven");
  document.getElementById("tabSoundDevice").onclick = () => showTab("sound", "device");
}


// ===================== 5. KLASSİK REJİM (1-ci səviyyə) VƏ "YOUR DINO" KEÇİDİ =====================

function spawnClassicObstacle() {
  const canBird = score >= RULES.birdsFrom;
  if (canBird && Math.random() < 0.25) {
    // Quş: alçaq (üstündən tullan) və ya yüksək (altından keç, tullanma!)
    const high = Math.random() < 0.45;
    classicObs.push({ kind: "bird", x: W + 30, w: 30, h: 16, bottom: high ? GROUND - 54 : GROUND - 6 });
  } else {
    // Kaktus qrupu: 1–3 ədəd, kiçik və ya böyük
    const big = Math.random() < 0.4;
    const count = 1 + Math.floor(Math.random() * (score > 30 ? 3 : 2));
    const one = big ? 18 : 12;
    classicObs.push({ kind: "cactus", x: W + 30, w: one * count + (count - 1) * 2, h: big ? 40 : 28, count, big });
  }
}

function updateClassic() {
  frame++;
  updatePlayerPhysics();

  if (state === "playing") {
    classicSpeed = Math.min(RULES.classicMaxSpeed, classicSpeed + RULES.classicAccel);
    score += classicSpeed * 0.025;

    // Yeni maneə: məsafə sürətə görə
    nextObsIn -= classicSpeed;
    if (nextObsIn <= 0) {
      spawnClassicObstacle();
      nextObsIn = 260 + Math.random() * 320 + classicSpeed * 12;
    }

    // 100 xal → keçid
    if (score >= RULES.classicGoal) startTransition();
  }

  scrollWorld(classicSpeed);
  for (const o of classicObs) {
    o.x -= classicSpeed;
    if (state === "playing" && touchesPlayer(o.x, o.bottom || GROUND, o.w, o.h)) {
      endGame();
      return;
    }
  }
  classicObs = classicObs.filter((o) => o.x > -60);

  if (state === "transition") {
    transitionTimer++;
    if (transitionTimer >= RULES.transitionFrames) openMenu("unlock");
  }
  updateEffects();
}

function startTransition() {
  state = "transition";
  transitionTimer = 0;
  if (score > hiScore) { hiScore = Math.floor(score); storageSet("aiDinoHi", String(hiScore)); }
  // Qalan maneələr "puf" edib yox olur: 3 saniyə maneəsiz qaçış
  for (const o of classicObs) spawnParticles(o.x, (o.bottom || GROUND) - o.h / 2, "#888780", 10, 3, 3);
  classicObs = [];
  beep(523, 0.12);
  setTimeout(() => beep(659, 0.12), 140);
  setTimeout(() => beep(784, 0.12), 280);
  setTimeout(() => beep(1047, 0.3), 420);
}

// ---------- "YOUR DINO" piksel şrifti (5×7 hərflər, internet lazım deyil) ----------

const PIXEL_FONT = {
  Y: ["1...1", "1...1", ".1.1.", "..1..", "..1..", "..1..", "..1.."],
  O: [".111.", "1...1", "1...1", "1...1", "1...1", "1...1", ".111."],
  U: ["1...1", "1...1", "1...1", "1...1", "1...1", "1...1", ".111."],
  R: ["1111.", "1...1", "1...1", "1111.", "1.1..", "1..1.", "1...1"],
  D: ["1111.", "1...1", "1...1", "1...1", "1...1", "1...1", "1111."],
  I: ["111", ".1.", ".1.", ".1.", ".1.", ".1.", "111"],
  N: ["1...1", "11..1", "1.1.1", "1.1.1", "1..11", "1...1", "1...1"],
};

// Buynuzlar: D-nin sol yuxarı küncü, O-nun sağ yuxarı küncü (hərfin piksel koordinatları ilə)
const HORN_LEFT = [[0, -1], [0, -2], [-1, -3], [-1, -4]];
const HORN_RIGHT = [[4, -1], [4, -2], [5, -3], [5, -4]];

function drawPixelWord(word, cx, top, px, appear, horns) {
  const widths = [...word].map((ch) => PIXEL_FONT[ch][0].length);
  const total = widths.reduce((a, b) => a + b, 0) * px + (word.length - 1) * px;
  let x = cx - total / 2;

  [...word].forEach((ch, i) => {
    const glyph = PIXEL_FONT[ch];
    // Hər hərf ardıcıl olaraq yuxarıdan düşür
    const t = Math.max(0, Math.min(1, appear * word.length - i));
    if (t <= 0) { x += (widths[i] + 1) * px; return; }
    const drop = (1 - t) * -40;

    const cells = [];
    glyph.forEach((row, r) => [...row].forEach((c, k) => { if (c === "1") cells.push([k, r, "#FAC775"]); }));
    if (horns && i === 0) HORN_LEFT.forEach(([k, r]) => cells.push([k, r, "#F1EFE8"]));
    if (horns && i === word.length - 1) HORN_RIGHT.forEach(([k, r]) => cells.push([k, r, "#F1EFE8"]));

    ctx.globalAlpha = t;
    // Kölgə (kənar xətt)
    ctx.fillStyle = "#412402";
    for (const [k, r] of cells) ctx.fillRect(x + k * px - 2, top + r * px + drop - 2, px + 4, px + 4);
    for (const [k, r, col] of cells) {
      ctx.fillStyle = col;
      ctx.fillRect(x + k * px, top + r * px + drop, px, px);
    }
    ctx.globalAlpha = 1;
    x += (widths[i] + 1) * px;
  });
}

function drawYourDinoLogo(progress) {
  const px = Math.max(5, Math.min(8, Math.floor(W / 110)));
  const lineH = 7 * px;
  const top = Math.max(30, (GROUND - (lineH * 2 + px * 3)) / 2 - 10);
  drawPixelWord("YOUR", W / 2, top, px, progress * 1.6, false);
  drawPixelWord("DINO", W / 2, top + lineH + px * 3, px, Math.max(0, progress * 1.6 - 0.5), true);
}


// ===================== 6. TAM REJİM: düşmənlər, maneələr, boss, bonuslar =====================

// Oyunçu: cazibə, yerə enmə, sayğaclar (hər iki rejimdə)
function updatePlayerPhysics() {
  const wasInAir = player.y < GROUND;
  player.vy += RULES.gravity;
  player.y += player.vy;
  if (player.y > GROUND) {
    player.y = GROUND;
    player.vy = 0;
    if (wasInAir) {               // yerə endi: əzilmə effekti + toz
      player.landTimer = 6;
      spawnParticles(player.x, GROUND, mode === "classic" ? "#B4B2A9" : "#c8b8a0", 5, 2, 3);
    }
  }
  if (cooldown > 0) cooldown--;
  if (player.landTimer > 0) player.landTimer--;
  if (player.attackTimer > 0) player.attackTimer--;
  if (--player.blinkTimer < -6) player.blinkTimer = 120 + Math.random() * 120; // göz qırpma
  if (invincible > 0) invincible--;
  if (doubleTimer > 0) doubleTimer--;
  if (slowTimer > 0) slowTimer--;
}

// Mərhələ keçildi (düşmən öldü və ya yanından keçdi)
function passStage() {
  const oldLevel = level();
  stage++;
  if (level() > oldLevel) {
    showMessage(`Level ${level()}! Damage and range increased`);
    showBigText(`LEVEL ${level()}!`);
    levelFlash = 1;
    beep(880, 0.3);
    playVoice(); // səviyyə artanda personaj döyüş sözünü deyir
  }
  if (stage === RULES.hardStage) {
    showBigText("HARD MODE!", 90);
    showMessage("Shielded enemies: jump and shoot!");
  }
}

// Oyunçu zərbə aldı: qalxan → can → oyun bitdi
function hurtPlayer() {
  if (invincible > 0) return;
  if (shieldOn) {
    shieldOn = false;
    invincible = 60;
    spawnParticles(player.x, player.y - 20, POWERUPS.shield.color, 16, 4, 4);
    shake = Math.max(shake, 6);
    beep(500, 0.15);
    showMessage("Shield broke!");
    return;
  }
  if (lives > 1) {
    lives--;
    invincible = RULES.invincibleFrames;
    spawnParticles(player.x, player.y - 20, "#E24B4A", 16, 4, 4);
    shake = Math.max(shake, 10);
    beep(150, 0.3);
    showMessage(`Life lost! ${lives} left`);
    return;
  }
  endGame();
}

function endGame() {
  state = "over";
  deathFrame = frame;
  shake = 12;
  beep(120, 0.5);
  if (mode === "classic") {
    if (score > hiScore) { hiScore = Math.floor(score); storageSet("aiDinoHi", String(hiScore)); }
    return;
  }
  if (stage > best) {
    best = stage;
    newRecord = true;
    storageSet("aiDinoBest", String(best));
    // Kiçik sevinc melodiyası: 3 not
    setTimeout(() => beep(523, 0.12), 300);
    setTimeout(() => beep(659, 0.12), 420);
    setTimeout(() => beep(784, 0.25), 540);
  }
}

function pickEnemyType() {
  const lvl = level();
  const options = Object.entries(ENEMY_TYPES).filter(
    ([, t]) => lvl >= t.minLevel && stage >= t.minStage
  );
  const total = options.reduce((sum, [, t]) => sum + t.weight, 0);
  let r = Math.random() * total;
  for (const [name, t] of options) {
    r -= t.weight;
    if (r <= 0) return name;
  }
  return "walker";
}

function makeEnemy(type, x) {
  const hp = ENEMY_TYPES[type].hp(stage, level());
  return { type, x, hp, maxHp: hp, flash: 0, phase: Math.random() * 6 };
}

// Sağ kənarda yer varmı? (düşmənlər və maneələr bir-birinə çox yaxın çıxmasın)
function rightEdgeFree(gap) {
  return [...enemies, ...obstacles].every((o) => o.x < W + 30 - gap);
}

function spawnEnemy() {
  if (!rightEdgeFree(RULES.minEnemyGap)) return false;
  enemies.push(makeEnemy(pickEnemyType(), W + 30));
  return true;
}

function spawnObstacle() {
  if (!rightEdgeFree(160)) return false;
  const kind = Math.random() < 0.5 ? "cactus" : "router";
  obstacles.push({ kind, x: W + 30 });

  // 50-ci mərhələdən sonra: maneənin arxasından alçaqdan uçan düşmən.
  // Maneənin üstündən tullananda onu HAVADA vurmalısan, yoxsa ona çırpılırsan.
  if (stage >= RULES.hardStage && Math.random() < 0.45) {
    const f = makeEnemy("flyer", W + 30 + 150);
    f.low = true;
    enemies.push(f);
  }
  return true;
}

function enemyY(e) {
  // düşmənin ayaqlarının yeri; uçanlar yuxarı-aşağı yellənir
  if (ENEMY_TYPES[e.type].flying) {
    const base = e.low ? GROUND - 52 : GROUND - 60;
    return base + Math.sin(frame * 0.08 + e.phase) * (e.low ? 4 : 10);
  }
  return GROUND;
}

// Oyunçunun düzbucaqlısı ilə başqa düzbucaqlı üst-üstə düşürmü? (bir az bağışlayan)
function touchesPlayer(cx, bottom, w, h) {
  const d = playerDims();
  const overlapX = Math.abs(cx - player.x) < d.width / 2 + w / 2 - 4;
  const overlapY = player.y > bottom - h + 4 && player.y - d.height < bottom;
  return overlapX && overlapY;
}

function updateFull() {
  frame++;
  const ts = timeScale();
  const speed = enemySpeed() * ts;
  scrollWorld(speed);
  updatePlayerPhysics();
  if (introTimer > 0) introTimer--;

  // --- Boss mərhələsi (19, 29, 39...): adi düşmənlər dayanır, ekran boşalanda boss gəlir ---
  if (isBossStage()) {
    if (!boss && enemies.length === 0 && obstacles.length === 0) spawnBoss();
  } else {
    // --- Yeni düşmən ---
    spawnTimer -= ts;
    if (spawnTimer <= 0) {
      if (spawnEnemy()) {
        const base = Math.max(RULES.spawnMin, RULES.spawnBase - (level() - 1) * RULES.spawnPerLevel);
        spawnTimer = base + Math.random() * 50;
      } else {
        spawnTimer = 10; // yer yoxdursa, bir az sonra yenidən yoxla
      }
    }
    // --- Yeni maneə ---
    if (stage >= RULES.obstacleFrom) {
      obstacleTimer -= ts;
      if (obstacleTimer <= 0) {
        obstacleTimer = spawnObstacle() ? Math.max(110, 260 - level() * 15) + Math.random() * 120 : 15;
      }
    }
  }

  updateShots();
  updateEnemies(speed);
  if (state !== "playing") return;
  updateObstacles(speed);
  if (state !== "playing") return;
  updateBoss(ts);
  if (state !== "playing") return;
  updatePowerups(speed);

  if (comboTimer > 0) comboTimer--;
  updateEffects();
}

function updateShots() {
  for (const s of shots) {
    s.x += character.attack.speed;
    s.y += s.vy;
    // Məsafənin sonuna çatdı: "puf" edib yox olur
    if (!s.hit && s.x - s.startX >= range()) {
      s.hit = true;
      spawnParticles(s.x, s.y, character.attack.color, 4, 1.2, 2);
    }
  }
  shots = shots.filter((s) => !s.hit);
}

function updateEnemies(speed) {
  for (const e of enemies) {
    const t = ENEMY_TYPES[e.type];
    e.x -= speed * t.speedMul;
    if (e.flash > 0) e.flash--;
    const ey = enemyY(e);

    // Vuruş düşmənə dəydimi?
    for (const s of shots) {
      if (s.hit || Math.abs(s.x - e.x) >= t.w / 2 + 4 || s.y <= ey - t.h - 4 || s.y >= ey + 4) continue;
      s.hit = true;
      if (t.shielded && !s.fromAir) {
        // Qalxan: yerdən atılan güllə sekir
        spawnParticles(s.x, s.y, "#D3D1C7", 6, 3, 2);
        beep(1200, 0.04);
        if (!shownGuardHint) { shownGuardHint = true; showMessage("Shield! Jump and shoot from the air"); }
        continue;
      }
      e.hp -= damage();
      e.flash = 4;
      spawnParticles(s.x, s.y, character.attack.color, 5, 3, 3);
      beep(200, 0.05);
    }

    if (touchesPlayer(e.x, ey, t.w, t.h)) {
      hurtPlayer();
      if (state !== "playing") return;
    }
  }

  // --- Ölən və ya ekrandan çıxan düşmənlər = mərhələ keçildi ---
  // Boss mərhələsində qalan düşmənlər mərhələ saymır (yoxsa boss atlanardı)
  for (const e of enemies) {
    if (e.hp <= 0) {
      e.done = true;
      onEnemyKilled(e);
      if (!isBossStage()) passStage();
    } else if (e.x < -40) {
      e.done = true;
      if (!isBossStage()) passStage();
    }
  }
  enemies = enemies.filter((e) => !e.done);
}

function updateObstacles(speed) {
  for (const o of obstacles) {
    const t = OBSTACLE_TYPES[o.kind];
    o.x -= speed;
    // Güllə maneəni keçə bilmir
    for (const s of shots) {
      if (!s.hit && Math.abs(s.x - o.x) < t.w / 2 + 4 && s.y > GROUND - t.h - 4) {
        s.hit = true;
        spawnParticles(s.x, s.y, "#B4B2A9", 5, 2.5, 2);
        beep(1000, 0.03);
      }
    }
    if (touchesPlayer(o.x, GROUND, t.w, t.h)) {
      hurtPlayer();
      if (state !== "playing") return;
    }
  }
  obstacles = obstacles.filter((o) => o.x > -40);
}

// ---------- BOSS ----------

function spawnBoss() {
  const lvl = level();
  const hitsNeeded = 6 + lvl * 2;             // neçə dəfə vurmaq lazımdır
  const hp = hitsNeeded * damage();
  // Boss vuruş məsafəsinin sərhədində dayanır: güllə ona çatır, amma çox yaxın deyil
  const reach = player.x + character.look.width / 2 + range() + 20;
  boss = { x: W + 70, targetX: Math.min(W - 110, reach), w: 56, h: 64, hp, maxHp: hp, flash: 0, fireTimer: 90 };
  showBigText("BOSS!", 70);
  showMessage(lvl >= 3 ? "Jump over low shots, stay down for high shots!" : "Jump over its shots!");
  beep(220, 0.4);
}

function bossY() { return GROUND - 6 + Math.sin(frame * 0.05) * 6; } // yerin üstündə yellənir

function updateBoss(ts) {
  if (boss) {
    if (boss.x > boss.targetX) boss.x = Math.max(boss.targetX, boss.x - 6); // içəri girir
    if (boss.flash > 0) boss.flash--;
    const by = bossY();

    // Atəş
    const lvl = level();
    boss.fireTimer -= ts;
    if (boss.fireTimer <= 0 && boss.x <= boss.targetX + 1) {
      const high = lvl >= 3 && Math.random() < 0.35;  // 3-cü səviyyədən: yuxarı mərmilər (tullanma!)
      fireBossShot(high);
      if (lvl >= 5 && !high && Math.random() < 0.5) setTimeout(() => boss && fireBossShot(false), 380); // cüt atəş
      boss.fireTimer = Math.max(42, 100 - lvl * 7) + Math.random() * 30;
    }

    // Oyunçunun gülləsi bossa dəydimi?
    for (const s of shots) {
      if (!s.hit && Math.abs(s.x - boss.x) < boss.w / 2 + 4 && s.y > by - boss.h - 4 && s.y < by + 4) {
        s.hit = true;
        boss.hp -= damage();
        boss.flash = 4;
        spawnParticles(s.x, s.y, character.attack.color, 5, 3, 3);
        beep(180, 0.05);
      }
    }
    if (boss.hp <= 0) defeatBoss();
  }

  // Boss mərmiləri
  for (const b of bossShots) {
    b.x += b.vx * ts;
    if (touchesPlayer(b.x, b.y + b.r, b.r * 2, b.r * 2)) {
      b.done = true;
      hurtPlayer();
      if (state !== "playing") return;
    }
  }
  bossShots = bossShots.filter((b) => !b.done && b.x > -20);
}

function fireBossShot(high) {
  if (!boss || mode !== "full") return;
  const speed = 3.6 + level() * 0.5; // əvvəl yavaş, sonra sürətlənir
  // alçaq mərmi: üstündən tullan. Yüksək mərmi: tullansan dəyir, yerdə qal.
  const y = high ? GROUND - 70 : GROUND - 12;
  bossShots.push({ x: boss.x - boss.w / 2, y, vx: -speed, r: 8, high });
  beep(high ? 520 : 260, 0.06);
}

function defeatBoss() {
  const bx = boss.x, by = bossY();
  spawnParticles(bx, by - 30, "#993556", 40, 6, 5);
  spawnParticles(bx, by - 30, "#FAC775", 25, 5, 4);
  floaters.push({ x: bx, y: by - boss.h - 10, text: "BOSS DEFEATED!", life: 60 });
  shake = 14;
  kills++;
  boss = null;
  bossShots = [];
  passStage(); // səviyyə artır

  // Hər 100 mərhələdə (10, 20, 30... səviyyəyə keçəndə) boss əlavə can buraxır
  if (stage % RULES.lifeEvery === 0) {
    powerups.push({ kind: "life", x: bx, y: by - 40, vy: -3 });
    showMessage("The boss dropped an EXTRA LIFE! Grab it!");
  }
}

// ---------- Bonuslar ----------

function maybeDropPowerup(x, y) {
  if (powerups.length > 0 || Math.random() > RULES.powerUpChance) return;
  const kinds = ["shield", "double", "slow"];
  powerups.push({ kind: kinds[Math.floor(Math.random() * kinds.length)], x, y, vy: -3 });
}

function updatePowerups(speed) {
  for (const p of powerups) {
    p.x -= speed;
    p.vy += 0.3;
    p.y = Math.min(GROUND - 12, p.y + p.vy); // yerə düşür
    if (touchesPlayer(p.x, p.y + 10, 20, 20)) {
      p.done = true;
      collectPowerup(p);
    }
  }
  powerups = powerups.filter((p) => !p.done && p.x > -30);
}

function collectPowerup(p) {
  const info = POWERUPS[p.kind];
  if (p.kind === "shield") shieldOn = true;
  if (p.kind === "double") doubleTimer = 300;
  if (p.kind === "slow") slowTimer = 180;
  if (p.kind === "life") lives++;
  spawnParticles(p.x, p.y, info.color, 14, 3, 3);
  floaters.push({ x: p.x, y: p.y - 16, text: info.label, life: 50 });
  beep(700, 0.08);
  setTimeout(() => beep(1000, 0.1), 90);
}

function onEnemyKilled(e) {
  const t = ENEMY_TYPES[e.type];
  const ey = enemyY(e);
  kills++;
  spawnParticles(e.x, ey - t.h / 2, t.color, 14, 4, 4);
  floaters.push({ x: e.x, y: ey - t.h - 6, text: "+1", life: 40 });
  shake = Math.max(shake, 4);
  maybeDropPowerup(e.x, ey - t.h / 2);

  // Kombo: qısa müddətdə ardıcıl öldürmələr
  combo = frame - lastKillFrame < RULES.comboWindow ? combo + 1 : 1;
  lastKillFrame = frame;
  bestCombo = Math.max(bestCombo, combo);
  if (combo >= 2) comboTimer = 60;
  beep(300 + Math.min(combo, 8) * 80, 0.08); // kombo artdıqca səs yüksəlir
}

// ---------- Effektlər: hissəciklər, uçan yazılar, titrəmə ----------

function spawnParticles(x, y, color, count, speed, size) {
  for (let i = 0; i < count; i++) {
    if (particles.length >= 200) break; // performans üçün limit
    const angle = Math.random() * Math.PI * 2;
    const v = Math.random() * speed + 0.5;
    const life = 20 + Math.random() * 20;
    particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 1,
      life, maxLife: life, color, size: size * (0.5 + Math.random() * 0.7),
    });
  }
}

function updateEffects() {
  for (const p of particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.15;
    p.life--;
  }
  particles = particles.filter((p) => p.life > 0);

  for (const f of floaters) { f.y -= 0.8; f.life--; }
  floaters = floaters.filter((f) => f.life > 0);

  shake *= 0.85;
  if (shake < 0.3) shake = 0;
  if (levelFlash > 0) levelFlash = Math.max(0, levelFlash - 0.04);
  if (bigTextTimer > 0) bigTextTimer--;
  if (messageTimer > 0) messageTimer--;
}


// ===================== 7. FON: göy, buludlar, təpələr, yer =====================

// Klassik rejim: boz-ağ, sadə. Sonra rənglər yavaş-yavaş açılır.
const CLASSIC_PALETTE = { sky: [247, 247, 247], hill: [247, 247, 247], ground: [247, 247, 247], line: [83, 83, 83], mark: [150, 150, 150], cloud: [222, 222, 222] };
const PALETTES = [
  { sky: [159, 211, 242], hill: [127, 183, 126], ground: [160, 120, 90], line: [110, 80, 60], mark: [205, 180, 160], cloud: [255, 255, 255] }, // gündüz
  { sky: [246, 178, 107], hill: [201, 137, 91],  ground: [150, 100, 70], line: [105, 70, 50], mark: [195, 160, 135], cloud: [255, 240, 225] }, // gün batımı
  { sky: [142, 124, 195], hill: [107, 91, 149],  ground: [110, 85, 90],  line: [75, 60, 65],  mark: [150, 130, 135], cloud: [235, 230, 250] }, // axşam
  { sky: [28, 37, 65],    hill: [30, 58, 47],    ground: [60, 55, 60],   line: [35, 32, 36],  mark: [100, 95, 100], cloud: [90, 100, 130] },  // gecə
];
let colors = JSON.parse(JSON.stringify(CLASSIC_PALETTE)); // hazırkı rənglər (yavaş-yavaş dəyişir)
let cloudOffset = 0, hillOffset = 0, groundOffset = 0, nightAmount = 0;
let CLOUDS = [], STARS = [];

function makeSky() {
  CLOUDS = Array.from({ length: Math.ceil(W / 150) }, (_, i) => ({ x: i * 170 + Math.random() * 60, y: 25 + Math.random() * 55, s: 0.7 + Math.random() * 0.6 }));
  STARS = Array.from({ length: Math.ceil(W / 18) }, () => ({ x: Math.random() * W, y: Math.random() * (GROUND - 80), phase: Math.random() * 6 }));
}

function scrollWorld(speed) {
  cloudOffset += speed * 0.1;
  hillOffset += speed * 0.35;
  groundOffset += speed;
}

function rgb(c, a = 1) { return `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${a})`; }

function targetPalette() {
  if (mode === "classic") {
    const colorful = state === "transition" || (state === "menu" && menuContext === "unlock");
    return colorful ? PALETTES[1] : CLASSIC_PALETTE;
  }
  return PALETTES[Math.min(level(), PALETTES.length) - 1];
}

function updateColors() {
  const target = targetPalette();
  const speed = state === "transition" ? 0.025 : 0.05; // keçiddə rənglər yavaş açılır
  for (const key of Object.keys(target)) {
    for (let i = 0; i < 3; i++) colors[key][i] += (target[key][i] - colors[key][i]) * speed;
  }
  const nightTarget = mode === "full" && level() >= 4 ? 1 : 0;
  nightAmount += (nightTarget - nightAmount) * 0.05;
}

function drawBackground() {
  if (state === "title") {
    frame++;
    scrollWorld(1.5); // başlanğıc ekranında dünya yavaş hərəkət edir
  }
  updateColors();

  // Göy
  ctx.fillStyle = rgb(colors.sky);
  ctx.fillRect(-20, -20, W + 40, H + 40);

  // Ulduzlar (gecə)
  if (nightAmount > 0.05) {
    for (const s of STARS) {
      ctx.globalAlpha = nightAmount * (0.5 + 0.5 * Math.sin(frame * 0.05 + s.phase));
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(s.x, s.y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // Buludlar (ən yavaş)
  ctx.fillStyle = rgb(colors.cloud, 0.9);
  for (const c of CLOUDS) {
    const span = W + 200;
    const x = ((((c.x - cloudOffset) % span) + span) % span) - 100;
    drawCloud(x, c.y, c.s);
  }

  // Təpələr (orta sürət)
  ctx.fillStyle = rgb(colors.hill);
  const hillW = 260;
  const hx = hillOffset % hillW;
  for (let k = -1; k <= Math.ceil(W / hillW) + 1; k++) {
    const x = k * hillW - hx;
    ctx.beginPath();
    ctx.ellipse(x + hillW / 2, GROUND + 10, hillW * 0.6, 55 + (k % 2 === 0 ? 15 : 0), 0, Math.PI, 0);
    ctx.fill();
  }

  // Yer (ən sürətli, maneələrlə eyni sürətdə)
  ctx.fillStyle = rgb(colors.ground);
  ctx.fillRect(-20, GROUND, W + 40, H - GROUND + 20);
  ctx.fillStyle = rgb(colors.line);
  ctx.fillRect(-20, GROUND, W + 40, 2);
  ctx.fillStyle = rgb(colors.mark, 0.6);
  const gx = groundOffset % 40;
  for (let x = -gx; x < W + 40; x += 40) {
    ctx.fillRect(x, GROUND + 10, 8, 2);
    ctx.fillRect(x + 22, GROUND + 20, 4, 2);
  }
}

function drawCloud(x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y, 14 * s, 0, Math.PI * 2);
  ctx.arc(x + 16 * s, y - 6 * s, 18 * s, 0, Math.PI * 2);
  ctx.arc(x + 34 * s, y, 14 * s, 0, Math.PI * 2);
  ctx.fill();
}


// ===================== 8. ÇƏKMƏK =====================

const INK = "#535353"; // klassik rejimin rəngi

// Klassik dino: sadə, boz, belində tikanlar (öz dizaynımız)
function drawClassicDino(x, y, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  if (opts.lean) ctx.rotate(opts.lean);
  ctx.fillStyle = INK;

  // Ayaqlar (qaçarkən növbə ilə qalxır)
  const step = opts.legs ? Math.floor(opts.legs) % 2 : -1;
  ctx.fillRect(-8, -12, 5, step === 0 ? 8 : 12);
  ctx.fillRect(2, -12, 5, step === 1 ? 8 : 12);

  // Quyruq
  ctx.beginPath();
  ctx.moveTo(-12, -30); ctx.lineTo(-27, -21); ctx.lineTo(-12, -15);
  ctx.fill();
  // Bədən
  ctx.fillRect(-13, -32, 24, 21);
  // Beldəki tikanlar
  ctx.beginPath();
  for (const sx of [-11, -5, 1]) { ctx.moveTo(sx, -32); ctx.lineTo(sx + 3, -38); ctx.lineTo(sx + 6, -32); }
  ctx.fill();
  // Boyun və baş
  ctx.fillRect(4, -41, 9, 11);
  ctx.fillRect(4, -51, 22, 12);
  ctx.fillRect(10, -40, 14, 3); // alt çənə
  // Qol
  ctx.fillRect(10, -26, 7, 3);
  // Göz
  if (opts.dead) {
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(15, -48); ctx.lineTo(20, -43);
    ctx.moveTo(20, -48); ctx.lineTo(15, -43);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(16, -48, 4, 4);
  }
  ctx.restore();
}

function drawClassicObstacle(o) {
  ctx.fillStyle = INK;
  if (o.kind === "bird") {
    // Sadə quş: bədən, dimdik, qanadlar yuxarı-aşağı çırpır
    const x = o.x - o.w / 2, y = o.bottom - o.h;
    const up = Math.floor(frame / 10) % 2 === 0;
    ctx.fillRect(x + 6, y + 6, 20, 6);
    ctx.fillRect(x, y + 7, 6, 3);
    ctx.beginPath();
    if (up) { ctx.moveTo(x + 10, y + 6); ctx.lineTo(x + 18, y - 6); ctx.lineTo(x + 22, y + 6); }
    else { ctx.moveTo(x + 10, y + 12); ctx.lineTo(x + 18, y + 22); ctx.lineTo(x + 22, y + 12); }
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x + 8, y + 7, 2, 2);
    return;
  }
  // Kaktus qrupu
  const one = o.big ? 18 : 12;
  let left = o.x - o.w / 2;
  for (let i = 0; i < o.count; i++) {
    const top = GROUND - o.h + (i % 2) * 3;
    const stem = Math.max(4, one * 0.45);
    const sx = left + (one - stem) / 2;
    ctx.fillRect(sx, top, stem, GROUND - top);
    ctx.fillRect(left, top + o.h * 0.35, stem * 0.6, o.h * 0.25);
    ctx.fillRect(left, top + o.h * 0.5, sx - left, 3);
    ctx.fillRect(left + one - stem * 0.6, top + o.h * 0.25, stem * 0.6, o.h * 0.25);
    ctx.fillRect(sx + stem, top + o.h * 0.42, left + one - sx - stem, 3);
    left += one + 2;
  }
}

// Şəkilləri bir dəfə yükləyib yadda saxlayırıq (hər kadrda yenidən yaratmamaq üçün)
const imageCache = new Map();
function getImage(src) {
  if (!imageCache.has(src)) {
    const img = new Image();
    img.src = src;
    imageCache.set(src, img);
  }
  return imageCache.get(src);
}

// Personajı çəkir. (x, y) = ayaqların ortası. opts: scale, sx/sy (əzilmə), lean, legs, blink, dead
// c = hansı canvas-a çəkmək (əsas oyun və ya kolleksiya önizləməsi)
function drawCharacter(c, L, x, y, opts = {}) {
  const w = L.width, h = L.height;
  const scale = opts.scale || 1;
  const legH = 4;

  c.save();
  c.translate(x, y);
  c.scale(scale * (opts.sx || 1), scale * (opts.sy || 1));
  if (opts.lean) c.rotate(opts.lean);

  const left = -w / 2;
  const top = -h - legH;

  // Öz şəkli olan personaj: şəkli çəkirik (animasiyalar — uzanma, əyilmə, aşma — yenə işləyir)
  if (L.image) {
    const img = getImage(L.image);
    if (img.complete && img.naturalWidth) {
      c.drawImage(img, left, -h, w, h);
    } else {
      c.fillStyle = "#888780"; // şəkil hələ yüklənməyibsə, boz qutu
      c.fillRect(left, -h, w, h);
    }
    if (opts.dead) { // ölüm: şəklin üstündə "x"
      c.strokeStyle = "#E24B4A";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(left + 4, -h + 4); c.lineTo(left + w - 4, -4);
      c.moveTo(left + w - 4, -h + 4); c.lineTo(left + 4, -4);
      c.stroke();
    }
    c.restore();
    return;
  }

  // Ayaqlar (qaçarkən növbə ilə)
  c.fillStyle = L.accentColor;
  const legPhase = opts.legs ? Math.sin(opts.legs) * 3 : 0;
  c.fillRect(-w / 4 - 2 + legPhase, -legH, 4, legH);
  c.fillRect(w / 4 - 2 - legPhase, -legH, 4, legH);

  // Bədən
  c.fillStyle = L.bodyColor;
  c.fillRect(left, top, w, h);

  // Başın üstü (AI seçir: qulaq, antena, tikan, papaq, buynuz)
  c.fillStyle = L.accentColor;
  c.beginPath();
  if (L.topper === "ears") {
    c.moveTo(left, top); c.lineTo(left + w * 0.2, top - 12); c.lineTo(left + w * 0.4, top);
    c.moveTo(left + w * 0.6, top); c.lineTo(left + w * 0.8, top - 12); c.lineTo(left + w, top);
  } else if (L.topper === "antenna") {
    c.rect(-1, top - 12, 2, 12);
    c.moveTo(4, top - 13);
    c.arc(0, top - 13, 4, 0, Math.PI * 2);
  } else if (L.topper === "spikes") {
    for (let i = 0; i < 3; i++) {
      const sx = left + (w / 3) * i;
      c.moveTo(sx, top); c.lineTo(sx + w / 6, top - 10); c.lineTo(sx + w / 3, top);
    }
  } else if (L.topper === "hat") {
    c.rect(left - 4, top - 4, w + 8, 4);
    c.rect(left + 4, top - 14, w - 8, 10);
  } else if (L.topper === "horns") {
    c.moveTo(left + 2, top); c.lineTo(left - 4, top - 12); c.lineTo(left + 8, top);
    c.moveTo(left + w - 8, top); c.lineTo(left + w + 4, top - 12); c.lineTo(left + w - 2, top);
  }
  c.fill();

  // Kəmər/zolaq
  c.fillRect(left, top + h * 0.6, w, 4);

  // Göz: açıq, qırpılmış və ya "x" (ölüb)
  const ex = w * 0.1, ey = top + 6;
  if (opts.dead) {
    c.strokeStyle = L.eyeColor;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(ex, ey); c.lineTo(ex + 8, ey + 8);
    c.moveTo(ex + 8, ey); c.lineTo(ex, ey + 8);
    c.stroke();
  } else if (opts.blink) {
    c.fillStyle = L.eyeColor;
    c.fillRect(ex, ey + 4, 8, 2);
  } else {
    c.fillStyle = "#ffffff";
    c.fillRect(ex, ey, 8, 8);
    c.fillStyle = L.eyeColor;
    c.fillRect(ex + 4, ey + 2, 4, 4);
  }
  c.restore();
}

function drawPlayer() {
  const onGround = player.y >= GROUND;
  const running = state === "playing" || state === "transition";

  if (mode === "classic") {
    if (state === "over") {
      drawClassicDino(player.x, player.y, { dead: true });
      return;
    }
    drawClassicDino(player.x, player.y, { legs: onGround && running ? frame / 6 : 0 });
    return;
  }

  const L = character.look;
  const opts = {};
  if (state === "over") {
    // Ölüm: personaj arxaya aşır, gözlər "x x"
    player.deathAnim = Math.min(1, player.deathAnim + 0.08);
    opts.lean = -Math.PI / 2 * player.deathAnim;
    opts.dead = true;
  } else {
    if (onGround && running) {
      opts.legs = frame * 0.4;                         // qaçış
      opts.bob = Math.abs(Math.sin(frame * 0.4)) * 2;  // yuxarı-aşağı
    }
    if (!onGround) {                                   // havada: uzanır
      opts.sy = 1 + Math.max(-0.1, Math.min(0.15, -player.vy * 0.012));
      opts.sx = 1 / opts.sy;
    } else if (player.landTimer > 0) {                 // yerə enəndə: əzilir
      const t = player.landTimer / 6;
      opts.sx = 1 + 0.25 * t;
      opts.sy = 1 - 0.2 * t;
    }
    if (player.attackTimer > 0) opts.lean = 0.15;     // vuranda irəli əyilir
    opts.blink = player.blinkTimer < 0;
  }

  // Can itirəndən sonra toxunulmazlıq: personaj yanıb-sönür
  if (state === "playing" && invincible > 0 && Math.floor(invincible / 5) % 2 === 0) return;

  drawCharacter(ctx, L, player.x, player.y - (opts.bob || 0), opts);

  // Qalxan: personajın ətrafında mavi dairə
  if (shieldOn && state !== "over") {
    ctx.strokeStyle = `rgba(55, 138, 221, ${0.6 + Math.sin(frame * 0.2) * 0.25})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y - L.height / 2 - 2, Math.max(L.width, L.height) / 2 + 10, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Vuruş anında ağızda kiçik parıltı
  if (player.attackTimer > 3) {
    ctx.fillStyle = character.attack.color2;
    ctx.beginPath();
    ctx.arc(player.x + L.width / 2 + 4, player.y - L.height / 2, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShot(s) {
  const A = character.attack;
  // Məsafə: güllə məsafənin son 30%-ində solur və kiçilir
  const travelled = (s.x - s.startX) / range();
  const fade = travelled < 0.7 ? 1 : Math.max(0.15, 1 - (travelled - 0.7) / 0.3);
  const r = A.size * (0.6 + 0.4 * fade);
  ctx.globalAlpha = fade;
  ctx.fillStyle = A.color;
  ctx.strokeStyle = A.color;
  ctx.beginPath();
  if (A.shape === "circle") {
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = A.color2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r / 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (A.shape === "diamond") {
    ctx.moveTo(s.x + r * 1.4, s.y); ctx.lineTo(s.x, s.y - r);
    ctx.lineTo(s.x - r * 1.4, s.y); ctx.lineTo(s.x, s.y + r);
    ctx.fill();
  } else if (A.shape === "zigzag") {
    ctx.lineWidth = 3;
    ctx.moveTo(s.x - r * 1.5, s.y - r / 2); ctx.lineTo(s.x - r / 2, s.y + r / 2);
    ctx.lineTo(s.x + r / 2, s.y - r / 2); ctx.lineTo(s.x + r * 1.5, s.y + r / 2);
    ctx.stroke();
  } else if (A.shape === "star") {
    const spin = frame * 0.2; // ulduz fırlanır
    for (let i = 0; i < 10; i++) {
      const angle = (Math.PI / 5) * i + spin;
      const rad = i % 2 === 0 ? r : r / 2;
      ctx.lineTo(s.x + Math.cos(angle) * rad, s.y + Math.sin(angle) * rad);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawEnemy(e) {
  const t = ENEMY_TYPES[e.type];
  const ey = enemyY(e);
  const left = e.x - t.w / 2, top = ey - t.h;
  const body = e.flash > 0 ? "#ffffff" : t.color; // dəyəndə ağ parıldayır

  // Uçanın qanadları
  if (t.flying) {
    const flap = Math.sin(frame * 0.5 + e.phase) * 6;
    ctx.fillStyle = e.flash > 0 ? "#ffffff" : "#5DCAA5";
    ctx.beginPath();
    ctx.moveTo(left + 4, top + 6); ctx.lineTo(left - 8, top - flap); ctx.lineTo(left + 10, top + 10);
    ctx.moveTo(left + t.w - 4, top + 6); ctx.lineTo(left + t.w + 8, top - flap); ctx.lineTo(left + t.w - 10, top + 10);
    ctx.fill();
  }

  ctx.fillStyle = body;
  ctx.fillRect(left, top, t.w, t.h);

  // Gözlər (oyunçuya, yəni sola baxır)
  ctx.fillStyle = "#ffffff";
  const eye = e.type === "tank" ? 7 : 5;
  ctx.fillRect(left + 4, top + 6, eye, eye);
  ctx.fillStyle = "#111111";
  ctx.fillRect(left + 4, top + 6 + eye / 2, eye / 2, eye / 2);
  if (e.type === "tank") { // qəzəbli qaşlar
    ctx.fillStyle = "#111111";
    ctx.fillRect(left + 2, top + 3, 12, 2);
  }
  if (e.type === "runner") { // sürət xətləri
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.fillRect(left + t.w + 3, top + 5, 8, 2);
    ctx.fillRect(left + t.w + 5, top + 12, 6, 2);
  }
  if (t.shielded) { // qabaqda böyük qalxan
    ctx.fillStyle = "#B4B2A9";
    ctx.fillRect(left - 6, top + 12, 7, t.h - 12);
    ctx.fillStyle = "#5F5E5A";
    ctx.fillRect(left - 4, top + 18, 3, t.h - 24);
  }

  // Can zolağı (canı 1-dən çox olanlar üçün)
  if (e.maxHp > 1) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(left, top - 8, t.w, 4);
    ctx.fillStyle = "#97C459";
    ctx.fillRect(left, top - 8, t.w * Math.max(0, e.hp) / e.maxHp, 4);
  }
}

function drawObstacle(o) {
  const t = OBSTACLE_TYPES[o.kind];
  const left = o.x - t.w / 2, top = GROUND - t.h;
  if (o.kind === "cactus") {
    ctx.fillStyle = "#639922";
    ctx.fillRect(left + 5, top, 8, t.h);              // gövdə
    ctx.fillRect(left, top + 12, 5, 4);               // sol qol
    ctx.fillRect(left, top + 6, 4, 10);
    ctx.fillRect(left + 13, top + 18, 5, 4);          // sağ qol
    ctx.fillRect(left + 14, top + 10, 4, 12);
  } else {
    // Sınıq Wi-Fi router: qutu, antenalar, qırmızı "x"
    ctx.fillStyle = "#D3D1C7";
    ctx.fillRect(left, top + 8, t.w, t.h - 8);
    ctx.fillStyle = "#888780";
    ctx.fillRect(left + 4, top, 3, 9);
    ctx.fillRect(left + t.w - 7, top - 2, 3, 11);
    ctx.fillRect(left, top + t.h - 4, t.w, 4);
    ctx.fillStyle = "#97C459";
    ctx.fillRect(left + 5, top + 18, 3, 3);
    ctx.strokeStyle = "#E24B4A";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left + 12, top + 11); ctx.lineTo(left + 20, top + 19);
    ctx.moveTo(left + 20, top + 11); ctx.lineTo(left + 12, top + 19);
    ctx.stroke();
  }
}

function drawBoss() {
  if (!boss) return;
  const by = bossY();
  const left = boss.x - boss.w / 2, top = by - boss.h;
  ctx.fillStyle = boss.flash > 0 ? "#ffffff" : "#72243E";
  ctx.fillRect(left, top, boss.w, boss.h);
  // Tac
  ctx.fillStyle = "#EF9F27";
  ctx.beginPath();
  ctx.moveTo(left + 6, top); ctx.lineTo(left + 12, top - 14); ctx.lineTo(left + 20, top);
  ctx.lineTo(left + 28, top - 18); ctx.lineTo(left + 36, top);
  ctx.lineTo(left + 44, top - 14); ctx.lineTo(left + 50, top);
  ctx.fill();
  // Qəzəbli gözlər
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(left + 8, top + 16, 12, 10);
  ctx.fillRect(left + 28, top + 16, 12, 10);
  ctx.fillStyle = "#E24B4A";
  ctx.fillRect(left + 8, top + 20, 6, 6);
  ctx.fillRect(left + 28, top + 20, 6, 6);
  ctx.fillStyle = "#111111";
  ctx.fillRect(left + 6, top + 12, 16, 3);
  ctx.fillRect(left + 26, top + 12, 16, 3);
  // Ağız
  ctx.fillStyle = "#26215C";
  ctx.fillRect(left + 10, top + 40, 30, 8);
}

function drawBossShots() {
  for (const b of bossShots) {
    ctx.fillStyle = b.high ? "#7F77DD" : "#D4537E";
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.beginPath();
    ctx.arc(b.x - 2, b.y - 2, b.r / 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHeart(x, y, s, color = "#E24B4A") {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x, y, x - s / 2, y, x - s / 2, y + s * 0.35);
  ctx.bezierCurveTo(x - s / 2, y + s * 0.65, x, y + s * 0.8, x, y + s);
  ctx.bezierCurveTo(x, y + s * 0.8, x + s / 2, y + s * 0.65, x + s / 2, y + s * 0.35);
  ctx.bezierCurveTo(x + s / 2, y, x, y, x, y + s * 0.35);
  ctx.fill();
}

function drawPowerups() {
  for (const p of powerups) {
    const info = POWERUPS[p.kind];
    const bob = Math.sin(frame * 0.15) * 2;
    if (p.kind === "life") {
      drawHeart(p.x, p.y - 10 + bob, 20);
      continue;
    }
    ctx.fillStyle = info.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(p.kind === "shield" ? "S" : p.kind === "double" ? "2x" : "½", p.x, p.y + bob + 4);
    ctx.textAlign = "left";
  }
}

function drawEffects() {
  for (const p of particles) {
    ctx.globalAlpha = p.life / p.maxLife;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  for (const f of floaters) {
    ctx.globalAlpha = Math.min(1, f.life / 40);
    outlinedText(f.text, f.x, f.y, "bold 14px system-ui, sans-serif", "#FAC775", "center");
  }
  ctx.globalAlpha = 1;
}


// ===================== 9. EKRAN YAZILARI =====================

// Kənarı tünd olan ağ yazı: istənilən göy rəngində oxunur
function outlinedText(text, x, y, font, fill = "#ffffff", align = "left") {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.textAlign = "left";
}

// Klassik rejimin sadə yazısı (kənar xəttsiz, boz)
function inkText(text, x, y, size, align = "center", bold = true) {
  ctx.font = `${bold ? "bold " : ""}${size}px ui-monospace, "Courier New", monospace`;
  ctx.textAlign = align;
  ctx.fillStyle = INK;
  ctx.fillText(text, x, y);
  ctx.textAlign = "left";
}

function pad5(n) { return String(Math.floor(n)).padStart(5, "0"); }

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Başlanğıc ekranı: sadə, klassik
function drawTitleScreen() {
  drawClassicDino(player ? player.x : 90, GROUND, {});
  inkText(isTouch ? "TAP TO START" : "PRESS SPACE TO START", W / 2, GROUND - 90, 18);
  inkText(isTouch ? "tap = jump" : "space / click = jump", W / 2, GROUND - 64, 13, "center", false);
  inkText("reach 100 to unlock something special...", W / 2, H - 14, 12, "center", false);
  if (hiScore > 0) inkText(`HI ${pad5(hiScore)}`, W - 16, 26, 15, "right");
}

function drawClassicHUD() {
  const blink = state === "playing" && Math.floor(score) % 25 === 0 && score > 1 && Math.floor(frame / 8) % 2 === 0;
  if (!blink) inkText(`HI ${pad5(hiScore)}   ${pad5(score)}`, W - 16, 26, 15, "right");
}

function drawClassicGameOver() {
  inkText("G A M E   O V E R", W / 2, GROUND - 100, 22);
  if (frame - deathFrame > 42) inkText(isTouch ? "tap to try again" : "press space to try again", W / 2, GROUND - 70, 13, "center", false);
}

function drawFullHUD() {
  outlinedText(`Stage: ${stage}   Level: ${level()}   Damage: ${damage()}   Best: ${best}`,
    16, 24, "bold 14px system-ui, sans-serif");

  // Fasilə işarəsi (toxunmaqla da açılır) və personajın adı
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillRect(W - 30, 10, 5, 16);
  ctx.fillRect(W - 21, 10, 5, 16);
  outlinedText(character.look.name + (muted ? "  (muted)" : ""), W - 40, 24, "bold 14px system-ui, sans-serif", "#ffffff", "right");
  if (messageTimer > 0) outlinedText(message, 16, 46, "14px system-ui, sans-serif", "#FAC775");

  // Ürəklər: yalnız əlavə can qazanılandan sonra görünür
  if (lives > 1) {
    for (let i = 0; i < lives; i++) drawHeart(W - 24 - i * 22, 34, 16);
  }

  // Aktiv bonuslar
  const active = [];
  if (shieldOn) active.push("SHIELD");
  if (doubleTimer > 0) active.push(`DOUBLE ${Math.ceil(doubleTimer / 60)}s`);
  if (slowTimer > 0) active.push(`SLOW ${Math.ceil(slowTimer / 60)}s`);
  if (active.length) outlinedText(active.join("  ·  "), W - 16, lives > 1 ? 66 : 46, "bold 12px system-ui, sans-serif", "#85B7EB", "right");

  // Boss can zolağı
  if (boss) {
    const bw = 260, bx = (W - bw) / 2, byy = 36;
    outlinedText("BOSS", W / 2, byy - 4, "bold 12px system-ui, sans-serif", "#F4C0D1", "center");
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(bx, byy, bw, 8);
    ctx.fillStyle = "#D4537E";
    ctx.fillRect(bx, byy, bw * Math.max(0, boss.hp) / boss.maxHp, 8);
  }

  // Kombo: oyunçunun üstündə
  if (comboTimer > 0 && combo >= 2) {
    const size = 16 + Math.min(combo, 6) * 2;
    outlinedText(`x${combo}`, player.x, player.y - character.look.height - 22, `bold ${size}px system-ui, sans-serif`, "#F0997B", "center");
  }

  // İdarəetmə: tam rejimin əvvəlində bir dəfə göstərilir
  if (introTimer > 0 && state === "playing") {
    ctx.globalAlpha = Math.min(1, introTimer / 40);
    const text = isTouch
      ? "Tap left = jump   ·   Tap right = attack   ·   Tap ❚❚ = pause"
      : "Space = jump   ·   X = attack   ·   P = pause / menu   ·   M = mute";
    outlinedText(text, W / 2, H - 14, "bold 14px system-ui, sans-serif", "#ffffff", "center");
    ctx.globalAlpha = 1;
  }
}

function drawOverlays() {
  // Yavaş hərəkət: ekran bir az bənövşəyi
  if (slowTimer > 0 && state === "playing") {
    ctx.fillStyle = "rgba(127, 119, 221, 0.12)";
    ctx.fillRect(0, 0, W, H);
  }
  // Səviyyə artanda ağ parıltı + böyük yazı
  if (levelFlash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${levelFlash * 0.6})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (bigTextTimer > 0) {
    const grow = 1 + (60 - Math.min(60, bigTextTimer)) * 0.004;
    outlinedText(bigText, W / 2, H / 2 - 10, `bold ${Math.round(40 * grow)}px system-ui, sans-serif`, "#FAC775", "center");
  }

  if (state === "over") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.fillRect(0, 0, W, H);
    const pw = 380, ph = 178, px = (W - pw) / 2, py = (H - ph) / 2;
    ctx.fillStyle = "rgba(20, 20, 30, 0.85)";
    roundRect(px, py, pw, ph, 14);
    ctx.fill();

    outlinedText("GAME OVER", W / 2, py + 38, "bold 28px system-ui, sans-serif", "#F09595", "center");
    outlinedText(`Stage reached: ${stage}     Level: ${level()}`, W / 2, py + 68, "15px system-ui, sans-serif", "#ffffff", "center");
    outlinedText(`Enemies defeated: ${kills}     Best combo: x${Math.max(bestCombo, 1)}`, W / 2, py + 92, "15px system-ui, sans-serif", "#ffffff", "center");
    if (newRecord) {
      const pulse = 1 + Math.sin(frame * 0.2) * 0.06;
      outlinedText("NEW RECORD!", W / 2, py + 124, `bold ${Math.round(22 * pulse)}px system-ui, sans-serif`, "#FAC775", "center");
    } else {
      outlinedText(`Best: ${best}`, W / 2, py + 122, "bold 16px system-ui, sans-serif", "#FAC775", "center");
    }
    if (frame - deathFrame > 42) {
      const again = isTouch ? "Tap to play again" : "Press Space to play again";
      outlinedText(again, W / 2, py + 156, "14px system-ui, sans-serif", "#ffffff", "center");
    }
  }
}

function draw() {
  ctx.setTransform(pixelK, 0, 0, pixelK, 0, 0); // "oyun pikseli" → ekran pikseli
  ctx.clearRect(0, 0, W, H);

  // Titrəmə: hər şeyi kiçik təsadüfi məsafəyə sürüşdürürük
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);

  drawBackground();

  if (state === "title") {
    ctx.restore();
    drawTitleScreen();
    return;
  }

  if (mode === "classic") {
    classicObs.forEach(drawClassicObstacle);
    drawPlayer();
    drawEffects();
    ctx.restore();
    const showLogo = state === "transition" || (state === "menu" && menuContext === "unlock");
    if (showLogo) drawYourDinoLogo(state === "transition" ? Math.min(1, transitionTimer / (RULES.transitionFrames * 0.55)) : 1);
    else drawClassicHUD();
    if (state === "over") drawClassicGameOver();
    return;
  }

  obstacles.forEach(drawObstacle);
  drawBoss();
  drawPowerups();
  drawPlayer();
  shots.forEach(drawShot);
  enemies.forEach(drawEnemy);
  drawBossShots();
  drawEffects();
  ctx.restore();

  drawFullHUD();
  drawOverlays();
}

// Əsas dövr: saniyədə ~60 dəfə update() + draw()
function loop() {
  if (state === "playing" || state === "transition") {
    if (mode === "classic") updateClassic(); else updateFull();
  } else if (state === "over") {
    frame++;
    updateEffects(); // ölüm animasiyası və hissəciklər davam edir
  }
  draw();
  requestAnimationFrame(loop);
}


// ===================== 10. SƏS =====================

let audioCtx;
function getAudioCtx() {
  try {
    audioCtx = audioCtx || new AudioContext();
    if (audioCtx.state === "suspended") audioCtx.resume(); // brauzer səsi ilk klikdən sonra açır
  } catch (e) {}
  return audioCtx;
}

// Sadə "bip" səsi: brauzerin öz səs generatoru (internet lazım deyil)
function beep(frequency, duration = 0.08) {
  if (muted) return;
  try {
    const ac = getAudioCtx();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "square";
    osc.frequency.value = frequency;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.stop(ac.currentTime + duration);
  } catch (e) {}
}

// Personajın döyüş sözü: əvvəlcə ElevenLabs səsi, yoxdursa cihazdan seçilmiş "Battle cry".
// Bir söz bitməmiş ikincisi başlamasın deyə, nə vaxt bitəcəyini yadda saxlayırıq.
let currentVoice = null;
let cryBusyUntil = 0;

function playVoice() {
  if (muted) return false;
  if (character.voice) {
    if (currentVoice && !currentVoice.ended && !currentVoice.paused) return true; // hələ danışır
    currentVoice = new Audio(character.voice);
    currentVoice.volume = 0.8;
    currentVoice.play().catch(() => {});
    return true;
  }
  if (customSounds.cry) {
    const ac = getAudioCtx();
    if (ac && ac.currentTime < cryBusyUntil) return true;
    if (playCustom("cry")) cryBusyUntil = ac.currentTime + customSounds.cry.duration;
    return true;
  }
  return false;
}

// ---------- Öz səslərin: cihazdan, internetsiz ----------
// Səs faylı brauzerdə açılır, ilk 1.5 saniyəsi götürülür, kiçik WAV-a çevrilir
// və cihazın yaddaşında saxlanır. Bütün personajlar üçün işləyir.

const SOUND_SLOTS = ["attack", "jump", "cry"];
const SOUND_DEFAULT_LABEL = { attack: "Default beep", jump: "Default beep", cry: "None" };
const customSounds = {};   // slot → AudioBuffer (çalmağa hazır)

function playCustom(slot) {
  const buffer = customSounds[slot];
  if (!buffer || muted) return false;
  try {
    const ac = getAudioCtx();
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const gain = ac.createGain();
    gain.gain.value = 0.9;
    src.connect(gain);
    gain.connect(ac.destination);
    src.start();
    return true;
  } catch (e) {
    return false;
  }
}

// Vuruş: öz səs effektin varsa o, yoxsa "bip"; personaj susubsa, döyüş sözünü də deyir
function playAttackSound() {
  if (!playCustom("attack")) beep(300, 0.12);
  playVoice();
}

function playJumpSound() {
  if (!playCustom("jump")) beep(660, 0.1);
}

// Səs faylını kiçik WAV-a çevirir: mono, 16 kHz, maks. 1.5 saniyə
async function prepareSound(file) {
  if (!file || !(file.type.startsWith("audio/") || /\.(mp3|wav|ogg|m4a|aac|webm)$/i.test(file.name))) {
    throw new Error("Please choose an audio file (mp3, wav, ogg, m4a).");
  }
  if (file.size > 20 * 1024 * 1024) throw new Error("This file is too large (max 20 MB).");

  const ac = getAudioCtx();
  let decoded;
  try {
    decoded = await ac.decodeAudioData(await file.arrayBuffer());
  } catch (e) {
    throw new Error("This audio format is not supported by your browser.");
  }

  const rate = 16000;
  const seconds = Math.min(1.5, decoded.duration);
  const offline = new OfflineAudioContext(1, Math.max(1, Math.floor(rate * seconds)), rate);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start();
  const rendered = await offline.startRendering();
  return encodeWav(rendered.getChannelData(0), rate);
}

// Səs nümunələrini WAV faylına (data URL) çevirir
function encodeWav(samples, rate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset, s) => { for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i)); };
  writeStr(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); writeStr(8, "WAVE");
  writeStr(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  writeStr(36, "data"); view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  // base64-ə çeviririk ki, localStorage-də mətn kimi saxlanılsın
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return "data:audio/wav;base64," + btoa(binary);
}

async function loadCustomSound(slot) {
  const dataUrl = storageGet("aiDinoSound_" + slot);
  delete customSounds[slot];
  if (!dataUrl) return;
  try {
    const bytes = Uint8Array.from(atob(dataUrl.split(",")[1]), (ch) => ch.charCodeAt(0));
    customSounds[slot] = await getAudioCtx().decodeAudioData(bytes.buffer);
  } catch (e) {
    console.warn("Could not load custom sound:", e);
  }
}

function setupSounds() {
  for (const slot of SOUND_SLOTS) {
    const input = document.getElementById(`sound-${slot}-file`);
    if (!input) continue;
    const status = document.getElementById(`sound-${slot}-status`);
    const refresh = () => {
      const has = !!storageGet("aiDinoSound_" + slot);
      status.textContent = has ? "Your sound" : SOUND_DEFAULT_LABEL[slot];
      document.getElementById(`sound-${slot}-remove`).hidden = !has;
    };

    input.onchange = async () => {
      status.textContent = "Loading…";
      try {
        const dataUrl = await prepareSound(input.files[0]);
        if (!storageSet("aiDinoSound_" + slot, dataUrl)) throw new Error("Not enough storage space.");
        await loadCustomSound(slot);
        refresh();
        playCustom(slot);
      } catch (err) {
        status.textContent = err.message;
      }
      input.value = "";
    };
    document.getElementById(`sound-${slot}-test`).onclick = () => {
      if (slot === "attack") { if (!playCustom("attack")) beep(300, 0.12); }
      else if (slot === "jump") playJumpSound();
      else if (!playCustom("cry")) status.textContent = "No battle cry yet — choose a file.";
    };
    document.getElementById(`sound-${slot}-remove`).onclick = () => {
      storageRemove("aiDinoSound_" + slot);
      delete customSounds[slot];
      refresh();
    };
    if (storageGet("aiDinoSound_" + slot)) loadCustomSound(slot);
    refresh();
  }

  // Sound → ElevenLabs bölməsindəki "▶ Play": hazırkı personajın səsini dinlət
  const playBtn = document.getElementById("playVoiceBtn");
  if (playBtn) playBtn.onclick = () => {
    if (!playVoice()) document.getElementById("voiceStatus").textContent = "This character has no voice yet.";
  };
}


// ===================== BAŞLAT =====================
resize();
player = newPlayer();
renderCollection();
setupManualForm();
setupSounds();
setupMenu();
loop();
