// =====================================================================
// creator.js — personaj yaratma
//
// İş axını:
//   istifadəçi 3 xananı doldurur → serverə göndəririk → server AI-dan
//   cavab alır → cavabı saveCharacter() ilə yaddaşa yazırıq
// =====================================================================

const statusEl = document.getElementById("status");
const createBtn = document.getElementById("createBtn");
const netEl = document.getElementById("net");

// Serverə JSON göndərib JSON cavab alan köməkçi funksiya
async function postJSON(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Server error");
  return data;
}

createBtn.onclick = async () => {
  const lookText = document.getElementById("lookText").value.trim();
  const attackText = document.getElementById("attackText").value.trim();
  const soundText = document.getElementById("soundText").value.trim();
  const voiceId = document.getElementById("voiceSelect").value;

  // Yoxlama: 3 xananın hamısı dolu olmalı və səs seçilməlidir
  if (!lookText || !attackText || !soundText) {
    statusEl.textContent = "Fill in all 3 fields.";
    return;
  }
  if (!voiceId) {
    statusEl.textContent = "Choose a voice for your character.";
    return;
  }

  // İnternet yoxdursa, AI-a müraciət edə bilmərik
  if (!navigator.onLine) {
    statusEl.textContent = "You need internet to create a character. You can still play with your saved one.";
    return;
  }

  createBtn.disabled = true;
  statusEl.textContent = "AI is creating your character... (10-20 seconds)";

  try {
    // 3 sorğunu EYNİ ANDA göndəririk (növbə ilə gözləməkdən daha sürətlidir)
    const [look, attack, voice] = await Promise.all([
      postJSON("/api/look", { description: lookText }),
      postJSON("/api/attack", { description: attackText }),
      postJSON("/api/voice", { text: soundText, voiceId }),
    ]);

    saveCharacter({ look, attack, voice: voice.audio, battleCry: soundText }); // game.js-dəki funksiya
    playVoice(); // yeni səsi dərhal dinlət
    statusEl.textContent = `Ready: ${character.look.name} — ${character.attack.name}. Press Space to play!`;
  } catch (err) {
    console.error(err);
    statusEl.textContent = "Something went wrong: " + err.message;
  } finally {
    createBtn.disabled = false;
  }
};

document.getElementById("resetBtn").onclick = () => {
  resetCharacter();
  statusEl.textContent = "Back to the default character.";
};

// Səhifə açılanda ElevenLabs səslərinin siyahısını menyuya doldururuq
async function loadVoices() {
  const select = document.getElementById("voiceSelect");
  if (!navigator.onLine) {
    select.innerHTML = '<option value="">Voices need an internet connection</option>';
    return;
  }
  try {
    const response = await fetch("/api/voices");
    const voices = await response.json();
    if (!response.ok) throw new Error(voices.error);

    select.innerHTML = "";
    for (const v of voices) {
      const option = document.createElement("option");
      option.value = v.id;
      option.textContent = v.name; // textContent: adı təhlükəsiz göstərir
      select.appendChild(option);
    }
  } catch (err) {
    console.error(err);
    select.innerHTML = '<option value="">Could not load voices (check the ElevenLabs key)</option>';
  }
}
loadVoices();

// Onlayn / oflayn göstəricisi
function updateNet() {
  if (navigator.onLine) {
    netEl.textContent = "Online";
    netEl.className = "net online";
  } else {
    netEl.textContent = "Offline — playing with your saved character";
    netEl.className = "net offline";
  }
}
window.addEventListener("online", updateNet);
window.addEventListener("offline", updateNet);
updateNet();
