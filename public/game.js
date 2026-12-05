// =====================================================================
// game.js — oyunun özü
//
// Bölmələr:
//   1. Personaj (yaddaşdan oxumaq / yazmaq / yoxlamaq)
//   2. Oyun qaydaları (rəqəmləri dəyişib sına!)
//   3. Oyun vəziyyəti və idarəetmə (tullanmaq, vurmaq)
//   4. update() — hər kadrda hərəkət və toqquşmalar
//   5. draw()   — hər kadrda ekrana çəkmək
//   6. Səs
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
function loadCharacter() {
  try {
    const saved = JSON.parse(localStorage.getItem("myCharacter"));
    if (saved) return clean(saved);
  } catch (e) {}
  return DEFAULT_CHARACTER;
}

function saveCharacter(newCharacter) {
  character = clean(newCharacter);
  try {
    localStorage.setItem("myCharacter", JSON.stringify(character));
  } catch (e) {
    console.warn("Yaddaşa yazmaq alınmadı:", e);
  }
}

function resetCharacter() {
  localStorage.removeItem("myCharacter");
  character = DEFAULT_CHARACTER;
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


// ===================== 2. OYUN QAYDALARI =====================
// Bu rəqəmləri dəyiş, səhifəni yenilə və nə dəyişdiyinə bax.
// Kodu anlamağın ən sürətli yolu budur.

const RULES = {
  levelEvery: 10,      // neçə mərhələdən bir səviyyə artır
  baseDamage: 1,       // başlanğıc zərbə gücü
  damagePerLevel: 1,   // hər səviyyədə zərbə nə qədər artır
  baseRange: 150,      // başlanğıc vuruş məsafəsi (piksel)
  rangePerLevel: 70,   // hər səviyyədə məsafə nə qədər artır
  baseSpeed: 4,        // düşmənlərin başlanğıc sürəti
  speedPerLevel: 0.6,  // hər səviyyədə düşmənlər nə qədər sürətlənir
  gravity: 0.55,       // cazibə qüvvəsi (böyük = tez düşür)
  jumpPower: 11,       // tullanma gücü
  shootCooldown: 18,   // iki vuruş arasında neçə kadr gözləmək lazımdır
};

// Səviyyə, zərbə və məsafə "mərhələ" sayından hesablanır
function level() { return 1 + Math.floor(stage / RULES.levelEvery); }
function damage() { return RULES.baseDamage + (level() - 1) * RULES.damagePerLevel; }
function range() { return RULES.baseRange + (level() - 1) * RULES.rangePerLevel; }


// ===================== 3. VƏZİYYƏT VƏ İDARƏETMƏ =====================

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;
const GROUND = H - 40; // yerin hündürlüyü

let player, enemies, shots, stage, gameOver, running, spawnTimer, cooldown, message, messageTimer;
running = false;

function startGame() {
  player = { x: 90, y: GROUND, vy: 0 }; // vy = şaquli sürət
  enemies = [];
  shots = [];
  stage = 0;
  gameOver = false;
  running = true;
  spawnTimer = 60;
  cooldown = 0;
  showMessage("Go!");
}

function showMessage(text) {
  message = text;
  messageTimer = 90; // ~1.5 saniyə görünür
}

function jump() {
  if (!running || gameOver) { startGame(); return; }
  if (player.y >= GROUND) {          // yalnız yerdə olanda tullana bilər
    player.vy = -RULES.jumpPower;
    beep(660, 0.1);
  }
}

function shoot() {
  if (!running || gameOver || cooldown > 0) return;
  cooldown = RULES.shootCooldown;
  const startX = player.x + character.look.width / 2;
  shots.push({ x: startX, y: player.y - character.look.height / 2, startX });
  playAttackSound();
}

// Düşmən öldürüləndə və ya yanından keçiləndə çağırılır
function passStage() {
  const oldLevel = level();
  stage++;
  if (level() > oldLevel) {
    showMessage(`Level ${level()}! Damage and range increased`);
    beep(880, 0.3);
    playVoice(); // səviyyə artanda personaj döyüş sözünü deyir
  }
}

// Klaviatura (xanaya yazı yazarkən oyun düymələri işləməsin)
document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;
  if (e.code === "Space" || e.code === "ArrowUp") { e.preventDefault(); jump(); }
  if (e.code === "KeyX") shoot();
});
document.getElementById("jumpBtn").onclick = jump;
document.getElementById("shootBtn").onclick = shoot;
canvas.onclick = jump;


// ===================== 4. UPDATE: hərəkət və toqquşmalar =====================

function update() {
  const enemySpeed = RULES.baseSpeed + (level() - 1) * RULES.speedPerLevel;

  // Oyunçu: cazibə onu aşağı çəkir, yerdən aşağı düşə bilməz
  player.vy += RULES.gravity;
  player.y += player.vy;
  if (player.y > GROUND) { player.y = GROUND; player.vy = 0; }
  if (cooldown > 0) cooldown--;

  // Yeni düşmən yaratmaq
  spawnTimer--;
  if (spawnTimer <= 0) {
    const hp = 1 + Math.floor(stage / 8);                // irəlilədikcə düşmənlər güclənir
    const flying = stage > 5 && Math.random() < 0.25;    // bəziləri uçur
    enemies.push({ x: W + 20, hp, maxHp: hp, flying });
    spawnTimer = 70 + Math.random() * 60;
  }

  // Vuruşlar irəli uçur; məsafəni keçəndə yox olur
  for (const s of shots) s.x += character.attack.speed;
  shots = shots.filter((s) => !s.hit && s.x - s.startX < range());

  const pw = character.look.width;
  const ph = character.look.height;

  for (const e of enemies) {
    e.x -= enemySpeed;
    const ey = e.flying ? GROUND - 60 : GROUND; // düşmənin ayaqlarının yeri

    // Vuruş düşmənə dəydimi?
    for (const s of shots) {
      if (!s.hit && Math.abs(s.x - e.x) < 16 && s.y > ey - 32 && s.y < ey + 4) {
        s.hit = true;
        e.hp -= damage();
        beep(200, 0.06);
      }
    }

    // Düşmən oyunçuya dəydimi? (iki düzbucaqlı üst-üstə düşürmü)
    const overlapX = Math.abs(e.x - player.x) < (pw / 2 + 12);
    const overlapY = player.y > ey - 28 && player.y - ph < ey;
    if (overlapX && overlapY) {
      gameOver = true;
      beep(120, 0.5);
    }
  }

  // Ölən və ya ekrandan çıxan düşmənlər = mərhələ keçildi
  for (const e of enemies) {
    if (e.hp <= 0 || e.x < -30) { e.done = true; passStage(); }
  }
  enemies = enemies.filter((e) => !e.done);
}


// ===================== 5. DRAW: ekrana çəkmək =====================

function drawPlayer(x, y) {
  const L = character.look;
  const w = L.width, h = L.height;
  const left = x - w / 2, top = y - h;

  // Bədən
  ctx.fillStyle = L.bodyColor;
  ctx.fillRect(left, top, w, h);

  // Başın üstü (AI seçir: qulaq, antena, tikan, papaq, buynuz)
  ctx.fillStyle = L.accentColor;
  ctx.beginPath();
  if (L.topper === "ears") {
    ctx.moveTo(left, top); ctx.lineTo(left + w * 0.2, top - 12); ctx.lineTo(left + w * 0.4, top);
    ctx.moveTo(left + w * 0.6, top); ctx.lineTo(left + w * 0.8, top - 12); ctx.lineTo(left + w, top);
  } else if (L.topper === "antenna") {
    ctx.fillRect(x - 1, top - 12, 2, 12);
    ctx.arc(x, top - 13, 4, 0, Math.PI * 2);
  } else if (L.topper === "spikes") {
    for (let i = 0; i < 3; i++) {
      const sx = left + (w / 3) * i;
      ctx.moveTo(sx, top); ctx.lineTo(sx + w / 6, top - 10); ctx.lineTo(sx + w / 3, top);
    }
  } else if (L.topper === "hat") {
    ctx.rect(left - 4, top - 4, w + 8, 4);
    ctx.rect(left + 4, top - 14, w - 8, 10);
  } else if (L.topper === "horns") {
    ctx.moveTo(left + 2, top); ctx.lineTo(left - 4, top - 12); ctx.lineTo(left + 8, top);
    ctx.moveTo(left + w - 8, top); ctx.lineTo(left + w + 4, top - 12); ctx.lineTo(left + w - 2, top);
  }
  ctx.fill();

  // Kəmər/zolaq
  ctx.fillStyle = L.accentColor;
  ctx.fillRect(left, top + h * 0.6, w, 4);

  // Göz
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + w * 0.1, top + 6, 8, 8);
  ctx.fillStyle = L.eyeColor;
  ctx.fillRect(x + w * 0.1 + 4, top + 8, 4, 4);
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
    for (let i = 0; i < 10; i++) {
      const angle = (Math.PI / 5) * i;
      const rad = i % 2 === 0 ? r : r / 2;
      ctx.lineTo(s.x + Math.cos(angle) * rad, s.y + Math.sin(angle) * rad);
    }
    ctx.fill();
  }
}

function drawEnemy(e) {
  const ey = e.flying ? GROUND - 60 : GROUND;
  ctx.fillStyle = "#A32D2D";
  ctx.fillRect(e.x - 12, ey - 28, 24, 28);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(e.x - 8, ey - 22, 5, 5);
  // Can zolağı
  ctx.fillStyle = "#dddddd";
  ctx.fillRect(e.x - 12, ey - 36, 24, 4);
  ctx.fillStyle = "#639922";
  ctx.fillRect(e.x - 12, ey - 36, 24 * Math.max(0, e.hp) / e.maxHp, 4);
}

function draw() {
  ctx.clearRect(0, 0, W, H);

  // Yer
  ctx.strokeStyle = "#999";
  ctx.beginPath(); ctx.moveTo(0, GROUND + 1); ctx.lineTo(W, GROUND + 1); ctx.stroke();

  ctx.fillStyle = "#222";
  ctx.font = "14px system-ui, sans-serif";

  if (!running) {
    drawPlayer(90, GROUND);
    ctx.fillText(`${character.look.name} — ${character.attack.name}`, 20, 28);
    ctx.fillText("Press Space or click here to start", 250, 120);
    return;
  }

  // Vuruş məsafəsini göstərən qırıq xətt
  ctx.strokeStyle = "#85B7EB";
  ctx.setLineDash([4, 4]);
  const rx = player.x + character.look.width / 2 + range();
  ctx.beginPath(); ctx.moveTo(rx, GROUND - 70); ctx.lineTo(rx, GROUND); ctx.stroke();
  ctx.setLineDash([]);

  drawPlayer(player.x, player.y);
  shots.forEach(drawShot);
  enemies.forEach(drawEnemy);

  // Məlumat paneli
  ctx.fillStyle = "#222";
  ctx.fillText(`Stage: ${stage}   Level: ${level()}   Damage: ${damage()}   Range: ${range()}`, 20, 24);
  ctx.fillText(character.look.name, W - 20 - ctx.measureText(character.look.name).width, 24);

  if (messageTimer > 0) {
    messageTimer--;
    ctx.fillText(message, 20, 48);
  }

  if (gameOver) {
    ctx.font = "18px system-ui, sans-serif";
    ctx.fillText(`Game over! Stage: ${stage}. Press Space to play again`, 170, 120);
  }
}

// Əsas dövr: saniyədə ~60 dəfə update() + draw()
function loop() {
  if (running && !gameOver) update();
  draw();
  requestAnimationFrame(loop);
}
loop();


// ===================== 6. SƏS =====================

let audioCtx;

// Sadə "bip" səsi: brauzerin öz səs generatoru (internet lazım deyil)
function beep(frequency, duration = 0.08) {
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
  if (!character.voice) return false;
  if (currentVoice && !currentVoice.ended) return true; // hələ danışır, gözləyirik
  currentVoice = new Audio(character.voice);
  currentVoice.volume = 0.8;
  currentVoice.play().catch(() => {});
  return true;
}

// Vuruş səsi: hər vuruşda qısa "bip" çalırıq.
// Personaj susubsa, döyüş sözünü də deyir.
function playAttackSound() {
  beep(300, 0.12);
  playVoice();
}
