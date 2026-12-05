// =====================================================================
// game.js — oyunun özü
//
// Bölmələr:
//   1. Personaj (yaddaşdan oxumaq / yazmaq / yoxlamaq) + kolleksiya
//   2. Oyun qaydaları və düşmən növləri (rəqəmləri dəyişib sına!)
//   3. Oyun vəziyyəti və idarəetmə (klaviatura, siçan, toxunma)
//   4. update() — hər kadrda hərəkət, toqquşma, effektlər
//   5. Fon (göy, buludlar, təpələr, yer, ulduzlar)
//   6. Çəkmək: personaj, vuruş, düşmən, hissəciklər
//   7. Ekranlar: başlanğıc, fasilə, oyun bitdi, məlumat paneli
//   8. Səs
//
// Vəziyyət (state) 4 cürdür:
//   "title"   → başlanğıc ekranı
//   "playing" → oyun gedir
//   "paused"  → fasilə (P düyməsi)
//   "over"    → oyun bitdi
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
  voice: null,     // ElevenLabs-in oxuduğu döyüş sözü (mp3). null = sadə "bip" səsi
  battleCry: "",   // döyüş sözünün mətni
};

let character = loadCharacter();

// localStorage = brauzerin kiçik yaddaşı. İnternet olmasa da işləyir.
// try/catch: yaddaş bloklanıbsa, oyun yenə də sınmasın.
function storageGet(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { console.warn("Yaddaşa yazmaq alınmadı:", e); }
}
function storageRemove(key) {
  try { localStorage.removeItem(key); } catch (e) {}
}

function loadCharacter() {
  try {
    const saved = JSON.parse(storageGet("myCharacter"));
    if (saved) return clean(saved);
  } catch (e) {}
  return DEFAULT_CHARACTER;
}

// creator.js AI cavabını bu funksiya ilə saxlayır
function saveCharacter(newCharacter) {
  character = clean(newCharacter);
  storageSet("myCharacter", JSON.stringify(character));
  addToCollection(character); // yeni personaj kolleksiyaya da düşür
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

  return {
    look: {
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

// Kolleksiya kartlarını səhifədə göstərir (index.html-dəki <div id="collection">)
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

    // Kiçik önizləmə şəkli
    const mini = document.createElement("canvas");
    mini.width = 64;
    mini.height = 64;
    const mctx = mini.getContext("2d");
    drawCharacter(mctx, ch.look, 32, 60, { scale: 0.75 });
    card.appendChild(mini);

    // Ad: textContent ilə (AI-dan gəlir, ona görə innerHTML istifadə etmirik)
    const name = document.createElement("div");
    name.className = "card-name";
    name.textContent = entry.id === "default" ? "Default" : ch.look.name;
    card.appendChild(name);

    const play = document.createElement("button");
    play.textContent = entry.id === current ? "Selected" : "Play";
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
}


// ===================== 2. OYUN QAYDALARI =====================
// Bu rəqəmləri dəyiş, səhifəni yenilə və nə dəyişdiyinə bax.

const RULES = {
  levelEvery: 10,      // neçə mərhələdən bir səviyyə artır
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
};

// Düşmən növləri. weight = nə qədər tez-tez çıxır.
const ENEMY_TYPES = {
  walker: { w: 24, h: 28, speedMul: 1.0, color: "#A32D2D", minLevel: 1, minStage: 0, weight: 5,
            hp: (stage, lvl) => 1 + Math.floor(stage / 8) },
  runner: { w: 18, h: 20, speedMul: 1.6, color: "#D85A30", minLevel: 2, minStage: 0, weight: 3,
            hp: () => 1 },
  tank:   { w: 34, h: 40, speedMul: 0.7, color: "#3C3489", minLevel: 2, minStage: 0, weight: 2,
            hp: (stage, lvl) => 3 + lvl },
  flyer:  { w: 24, h: 18, speedMul: 1.0, color: "#0F6E56", minLevel: 1, minStage: 5, weight: 2,
            hp: () => 1, flying: true },
};

// Səviyyə, zərbə və məsafə "mərhələ" sayından hesablanır
function level() { return 1 + Math.floor(stage / RULES.levelEvery); }
function damage() { return RULES.baseDamage + (level() - 1) * RULES.damagePerLevel; }
function range() { return RULES.baseRange + (level() - 1) * RULES.rangePerLevel; }
function enemySpeed() { return RULES.baseSpeed + (level() - 1) * RULES.speedPerLevel; }


// ===================== 3. VƏZİYYƏT VƏ İDARƏETMƏ =====================

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;
const GROUND = H - 40; // yerin hündürlüyü

let state = "title";
let frame = 0;          // ümumi kadr sayğacı (animasiyalar üçün)
let player, enemies, shots, particles, floaters;
let stage = 0, kills = 0, combo = 0, bestCombo = 0, lastKillFrame = -999, comboTimer = 0;
let spawnTimer = 0, cooldown = 0, message = "", messageTimer = 0;
let shake = 0, levelFlash = 0, bigText = "", bigTextTimer = 0;
let deathFrame = 0, newRecord = false, muted = false;
let best = Number(storageGet("aiDinoBest")) || 0;

const isTouch = window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;

function startGame() {
  // player: x, y (ayaqların yeri), vy (şaquli sürət) + animasiya sayğacları
  player = { x: 90, y: GROUND, vy: 0, landTimer: 0, attackTimer: 0, blinkTimer: 120, deathAnim: 0 };
  enemies = [];
  shots = [];
  particles = [];
  floaters = [];
  stage = 0; kills = 0; combo = 0; bestCombo = 0; comboTimer = 0; lastKillFrame = -999;
  spawnTimer = 60; cooldown = 0;
  shake = 0; levelFlash = 0; bigTextTimer = 0; newRecord = false;
  state = "playing";
  showMessage("Go!");
}

function showMessage(text) {
  message = text;
  messageTimer = 90; // ~1.5 saniyə görünür
}

// Space / toxunma / klik: vəziyyətə görə müxtəlif iş görür
function primaryAction() {
  if (state === "title") startGame();
  else if (state === "over") { if (frame - deathFrame > 42) startGame(); } // 0.7 s gözləmə
  else if (state === "playing") jump();
}

function jump() {
  if (state !== "playing") return;
  if (player.y >= GROUND) {          // yalnız yerdə olanda tullana bilər
    player.vy = -RULES.jumpPower;
    beep(660, 0.1);
  }
}

function shoot() {
  if (state !== "playing" || cooldown > 0) return;
  cooldown = RULES.shootCooldown;
  player.attackTimer = 6;
  const startX = player.x + character.look.width / 2;
  shots.push({ x: startX, y: player.y - character.look.height / 2, startX });
  playAttackSound();
}

function togglePause() {
  if (state === "playing") state = "paused";
  else if (state === "paused") state = "playing";
}

function toggleMute() {
  muted = !muted;
  if (muted && currentVoice) currentVoice.pause();
  showMessage(muted ? "Sound off" : "Sound on");
}

// Düşmən öldürüləndə və ya yanından keçiləndə çağırılır
function passStage() {
  const oldLevel = level();
  stage++;
  if (level() > oldLevel) {
    showMessage(`Level ${level()}! Damage and range increased`);
    bigText = `LEVEL ${level()}!`;
    bigTextTimer = 60;
    levelFlash = 1;
    beep(880, 0.3);
    playVoice(); // səviyyə artanda personaj döyüş sözünü deyir
  }
}

function endGame() {
  state = "over";
  deathFrame = frame;
  shake = 12;
  beep(120, 0.5);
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

// Klaviatura (xanaya yazı yazarkən oyun düymələri işləməsin)
document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
  if (e.code === "Space" || e.code === "ArrowUp") { e.preventDefault(); primaryAction(); }
  if (e.code === "KeyX") shoot();
  if (e.code === "KeyP") togglePause();
  if (e.code === "KeyM") toggleMute();
});
document.getElementById("jumpBtn").onclick = primaryAction;
document.getElementById("shootBtn").onclick = shoot;
canvas.addEventListener("click", primaryAction);

// Toxunma: ekranın sol yarısı = tullan, sağ yarısı = vur
canvas.addEventListener("touchstart", (e) => {
  e.preventDefault(); // səhifə sürüşməsin və klik ikiqat işləməsin
  const rect = canvas.getBoundingClientRect();
  for (const t of e.changedTouches) {
    const x = ((t.clientX - rect.left) / rect.width) * W;
    if (state !== "playing") { primaryAction(); return; }
    if (x < W / 2) jump(); else shoot();
  }
}, { passive: false });

// Başqa vərəqəyə keçəndə avtomatik fasilə
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state === "playing") state = "paused";
});


// ===================== 4. UPDATE: hərəkət, toqquşma, effektlər =====================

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

function spawnEnemy() {
  // Ədalət: son düşmən hələ çox yaxındırsa, gözlə
  const last = enemies[enemies.length - 1];
  if (last && last.x > W + 20 - RULES.minEnemyGap) return false;

  const type = pickEnemyType();
  const t = ENEMY_TYPES[type];
  const hp = t.hp(stage, level());
  enemies.push({ type, x: W + 30, hp, maxHp: hp, flash: 0, phase: Math.random() * 6 });
  return true;
}

function enemyY(e) {
  // düşmənin ayaqlarının yeri; uçanlar yuxarı-aşağı yellənir
  if (ENEMY_TYPES[e.type].flying) return GROUND - 60 + Math.sin(frame * 0.08 + e.phase) * 10;
  return GROUND;
}

function update() {
  frame++;
  const speed = enemySpeed();
  scrollWorld(speed);

  // --- Oyunçu: cazibə onu aşağı çəkir, yerdən aşağı düşə bilməz ---
  const wasInAir = player.y < GROUND;
  player.vy += RULES.gravity;
  player.y += player.vy;
  if (player.y > GROUND) {
    player.y = GROUND;
    player.vy = 0;
    if (wasInAir) {               // yerə endi: əzilmə effekti + toz
      player.landTimer = 6;
      spawnParticles(player.x, GROUND, "#c8b8a0", 5, 2, 3);
    }
  }
  if (cooldown > 0) cooldown--;
  if (player.landTimer > 0) player.landTimer--;
  if (player.attackTimer > 0) player.attackTimer--;
  if (--player.blinkTimer < -6) player.blinkTimer = 120 + Math.random() * 120; // göz qırpma

  // --- Yeni düşmən ---
  spawnTimer--;
  if (spawnTimer <= 0) {
    if (spawnEnemy()) {
      const base = Math.max(RULES.spawnMin, RULES.spawnBase - (level() - 1) * RULES.spawnPerLevel);
      spawnTimer = base + Math.random() * 50;
    } else {
      spawnTimer = 10; // yer yoxdursa, bir az sonra yenidən yoxla
    }
  }

  // --- Vuruşlar irəli uçur; məsafəni keçəndə yox olur ---
  for (const s of shots) s.x += character.attack.speed;
  shots = shots.filter((s) => !s.hit && s.x - s.startX < range());

  const pw = character.look.width;
  const ph = character.look.height;

  for (const e of enemies) {
    const t = ENEMY_TYPES[e.type];
    e.x -= speed * t.speedMul;
    if (e.flash > 0) e.flash--;
    const ey = enemyY(e);

    // Vuruş düşmənə dəydimi?
    for (const s of shots) {
      if (!s.hit && Math.abs(s.x - e.x) < t.w / 2 + 4 && s.y > ey - t.h - 4 && s.y < ey + 4) {
        s.hit = true;
        e.hp -= damage();
        e.flash = 4;
        spawnParticles(s.x, s.y, character.attack.color, 5, 3, 3);
        beep(200, 0.05);
      }
    }

    // Düşmən oyunçuya dəydimi? (iki düzbucaqlı üst-üstə düşürmü; bir az bağışlayan)
    const overlapX = Math.abs(e.x - player.x) < pw / 2 + t.w / 2 - 4;
    const overlapY = player.y > ey - t.h + 4 && player.y - ph < ey;
    if (overlapX && overlapY) {
      endGame();
      return;
    }
  }

  // --- Ölən və ya ekrandan çıxan düşmənlər = mərhələ keçildi ---
  for (const e of enemies) {
    if (e.hp <= 0) {
      e.done = true;
      onEnemyKilled(e);
      passStage();
    } else if (e.x < -40) {
      e.done = true;
      passStage();
    }
  }
  enemies = enemies.filter((e) => !e.done);

  if (comboTimer > 0) comboTimer--;
  updateEffects();
}

function onEnemyKilled(e) {
  const t = ENEMY_TYPES[e.type];
  const ey = enemyY(e);
  kills++;
  spawnParticles(e.x, ey - t.h / 2, t.color, 14, 4, 4);
  floaters.push({ x: e.x, y: ey - t.h - 6, text: "+1", life: 40 });
  shake = Math.max(shake, 4);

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


// ===================== 5. FON: göy, buludlar, təpələr, yer =====================

// Hər səviyyənin rəngləri: [göy, təpələr, yer]
const PALETTES = [
  { sky: [159, 211, 242], hill: [127, 183, 126], ground: [160, 120, 90] },  // 1: gündüz
  { sky: [246, 178, 107], hill: [201, 137, 91],  ground: [150, 100, 70] },  // 2: gün batımı
  { sky: [142, 124, 195], hill: [107, 91, 149],  ground: [110, 85, 90] },   // 3: axşam
  { sky: [28, 37, 65],    hill: [30, 58, 47],    ground: [60, 55, 60] },    // 4+: gecə
];
let colors = JSON.parse(JSON.stringify(PALETTES[0])); // hazırkı rənglər (yavaş-yavaş dəyişir)
let cloudOffset = 0, hillOffset = 0, groundOffset = 0, nightAmount = 0;

// Buludlar və ulduzlar bir dəfə təsadüfi yaradılır
const CLOUDS = Array.from({ length: 6 }, (_, i) => ({ x: i * 170 + Math.random() * 60, y: 25 + Math.random() * 50, s: 0.7 + Math.random() * 0.6 }));
const STARS = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: Math.random() * (GROUND - 80), phase: Math.random() * 6 }));

function scrollWorld(speed) {
  cloudOffset += speed * 0.1;
  hillOffset += speed * 0.35;
  groundOffset += speed;
}

function rgb(c) { return `rgb(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0})`; }

function updateColors() {
  const target = PALETTES[Math.min(level(), PALETTES.length) - 1];
  for (const key of ["sky", "hill", "ground"]) {
    for (let i = 0; i < 3; i++) colors[key][i] += (target[key][i] - colors[key][i]) * 0.05; // yumşaq keçid
  }
  const nightTarget = level() >= 4 ? 1 : 0;
  nightAmount += (nightTarget - nightAmount) * 0.05;
}

function drawBackground() {
  if (state === "title") {
    frame++;
    scrollWorld(1.5); // başlanğıc ekranında dünya yavaş hərəkət edir
  }
  if (player) updateColors();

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
  ctx.fillStyle = `rgba(255, 255, 255, ${0.85 - nightAmount * 0.6})`;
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

  // Yer (ən sürətli, düşmənlərlə eyni sürətdə)
  ctx.fillStyle = rgb(colors.ground);
  ctx.fillRect(-20, GROUND, W + 40, H - GROUND + 20);
  ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
  ctx.fillRect(-20, GROUND, W + 40, 3);
  ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
  const gx = groundOffset % 40;
  for (let x = -gx; x < W + 40; x += 40) {
    ctx.fillRect(x, GROUND + 12, 10, 2);
    ctx.fillRect(x + 22, GROUND + 24, 6, 2);
  }
}

function drawCloud(x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y, 14 * s, 0, Math.PI * 2);
  ctx.arc(x + 16 * s, y - 6 * s, 18 * s, 0, Math.PI * 2);
  ctx.arc(x + 34 * s, y, 14 * s, 0, Math.PI * 2);
  ctx.fill();
}


// ===================== 6. ÇƏKMƏK: personaj, vuruş, düşmən =====================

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
  const L = character.look;
  const onGround = player.y >= GROUND;
  const opts = {};

  if (state === "over") {
    // Ölüm: personaj arxaya aşır, gözlər "x x"
    player.deathAnim = Math.min(1, player.deathAnim + 0.08);
    opts.lean = -Math.PI / 2 * player.deathAnim;
    opts.dead = true;
  } else {
    if (onGround) {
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

  drawCharacter(ctx, L, player.x, player.y - (opts.bob || 0), opts);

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
  const r = A.size;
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

  // Can zolağı (canı 1-dən çox olanlar üçün)
  if (e.maxHp > 1) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(left, top - 8, t.w, 4);
    ctx.fillStyle = "#97C459";
    ctx.fillRect(left, top - 8, t.w * Math.max(0, e.hp) / e.maxHp, 4);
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
    ctx.globalAlpha = f.life / 40;
    outlinedText(f.text, f.x, f.y, "bold 14px system-ui, sans-serif", "#FAC775", "center");
  }
  ctx.globalAlpha = 1;
}


// ===================== 7. EKRANLAR VƏ MƏLUMAT PANELİ =====================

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

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTitleScreen() {
  outlinedText("AI DINO", W / 2, 58, "bold 44px system-ui, sans-serif", "#ffffff", "center");
  outlinedText(`${character.look.name} — ${character.attack.name}`, W / 2, 88, "16px system-ui, sans-serif", "#ffffff", "center");
  const prompt = isTouch ? "Tap to start" : "Press Space or click to start";
  if (Math.floor(frame / 30) % 2 === 0) { // yanıb-sönən yazı
    outlinedText(prompt, W / 2, 114, "bold 16px system-ui, sans-serif", "#FAC775", "center");
  }
  // Personaj böyük ölçüdə, yuxarı-aşağı yellənir
  const bobY = GROUND - 4 - Math.abs(Math.sin(frame * 0.05)) * 10;
  drawCharacter(ctx, character.look, W / 2, bobY, { scale: 1.6, legs: frame * 0.2 });

  const hint = isTouch ? "Tap left = jump  ·  Tap right = attack" : "Space / click = jump   ·   X = attack   ·   P = pause   ·   M = mute";
  outlinedText(hint, W / 2, H - 12, "13px system-ui, sans-serif", "#ffffff", "center");
  outlinedText(`Best: ${best}`, W - 16, 24, "bold 14px system-ui, sans-serif", "#ffffff", "right");
}

function drawHUD() {
  outlinedText(`Stage: ${stage}   Level: ${level()}   Damage: ${damage()}   Range: ${range()}   Best: ${best}`,
    16, 24, "bold 14px system-ui, sans-serif");
  outlinedText(character.look.name + (muted ? "  (muted)" : ""), W - 16, 24, "bold 14px system-ui, sans-serif", "#ffffff", "right");
  if (messageTimer > 0) outlinedText(message, 16, 46, "14px system-ui, sans-serif", "#FAC775");

  // Kombo: oyunçunun üstündə
  if (comboTimer > 0 && combo >= 2) {
    const size = 16 + Math.min(combo, 6) * 2;
    outlinedText(`x${combo}`, player.x, player.y - character.look.height - 22, `bold ${size}px system-ui, sans-serif`, "#F0997B", "center");
  }

  // Vuruş məsafəsini göstərən qırıq xətt
  ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
  ctx.setLineDash([4, 4]);
  const rx = player.x + character.look.width / 2 + range();
  ctx.beginPath(); ctx.moveTo(rx, GROUND - 70); ctx.lineTo(rx, GROUND); ctx.stroke();
  ctx.setLineDash([]);
}

function drawOverlays() {
  // Səviyyə artanda ağ parıltı + böyük yazı
  if (levelFlash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${levelFlash * 0.6})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (bigTextTimer > 0) {
    const grow = 1 + (60 - bigTextTimer) * 0.004;
    outlinedText(bigText, W / 2, H / 2 - 10, `bold ${Math.round(40 * grow)}px system-ui, sans-serif`, "#FAC775", "center");
  }

  if (state === "paused") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
    ctx.fillRect(0, 0, W, H);
    outlinedText("PAUSED", W / 2, H / 2 - 8, "bold 36px system-ui, sans-serif", "#ffffff", "center");
    outlinedText("Press P to continue", W / 2, H / 2 + 22, "16px system-ui, sans-serif", "#ffffff", "center");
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

  drawPlayer();
  shots.forEach(drawShot);
  enemies.forEach(drawEnemy);
  drawEffects();
  ctx.restore();

  drawHUD();
  drawOverlays();
}

// Əsas dövr: saniyədə ~60 dəfə update() + draw()
function loop() {
  if (state === "playing") update();
  else if (state === "over") { frame++; updateEffects(); } // ölüm animasiyası və hissəciklər davam edir
  draw();
  requestAnimationFrame(loop);
}
renderCollection();
loop();


// ===================== 8. SƏS =====================

let audioCtx;

// Sadə "bip" səsi: brauzerin öz səs generatoru (internet lazım deyil)
function beep(frequency, duration = 0.08) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new AudioContext();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "square";
    osc.frequency.value = frequency;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {}
}

// Personajın döyüş sözü (ElevenLabs TTS).
// Bir söz bitməmiş ikincisi başlamasın deyə, hazırda çalınan səsi yadda saxlayırıq.
let currentVoice = null;

function playVoice() {
  if (!character.voice || muted) return false;
  if (currentVoice && !currentVoice.ended && !currentVoice.paused) return true; // hələ danışır
  currentVoice = new Audio(character.voice);
  currentVoice.volume = 0.8;
  currentVoice.play().catch(() => {});
  return true;
}

// Vuruş səsi: hər vuruşda qısa "bip"; personaj susubsa, döyüş sözünü də deyir
function playAttackSound() {
  beep(300, 0.12);
  playVoice();
}
