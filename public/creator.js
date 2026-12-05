// =====================================================================
// creator.js — süni intellektlə yaratma (menyuda)
//
//   Character → "Create with Gemini":     görünüş + vuruş tərzi (1 Gemini sorğusu)
//   Sound     → "Create with ElevenLabs": hazırkı personajın döyüş sözü (səs)
//
// İş axını: forma → bizim server → Gemini / ElevenLabs → nəticə yaddaşa yazılır
// =====================================================================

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

function needsInternet(statusEl) {
  if (navigator.onLine) return false;
  statusEl.textContent = "This needs internet. Offline? Use \"Add from device\" / \"Choose from device\" instead.";
  return true;
}

// ---------- Character → Create with Gemini ----------
const createCharBtn = document.getElementById("createCharBtn");
const charStatus = document.getElementById("charStatus");

createCharBtn.onclick = async () => {
  const lookText = document.getElementById("lookText").value.trim();
  const attackText = document.getElementById("attackText").value.trim();
  if (!lookText || !attackText) { charStatus.textContent = "Fill in both fields."; return; }
  if (needsInternet(charStatus)) return;

  createCharBtn.disabled = true;
  charStatus.textContent = "Gemini is designing your character... (5–15 seconds)";
  try {
    const result = await postJSON("/api/character", { look: lookText, attack: attackText });
    saveCharacter({ look: result.look, attack: result.attack, voice: null, battleCry: "" }); // game.js
    charStatus.textContent = `Ready: ${character.look.name} — ${character.attack.name} (made with ${result.provider}). Add a voice in Sound!`;
  } catch (err) {
    console.error(err);
    charStatus.textContent = "Something went wrong: " + err.message.slice(0, 160);
  } finally {
    createCharBtn.disabled = false;
  }
};

// ---------- Sound → Create with ElevenLabs ----------
const createVoiceBtn = document.getElementById("createVoiceBtn");
const voiceStatus = document.getElementById("voiceStatus");

createVoiceBtn.onclick = async () => {
  const text = document.getElementById("soundText").value.trim();
  const voiceId = document.getElementById("voiceSelect").value;
  if (!text) { voiceStatus.textContent = "Write a battle cry first."; return; }
  if (!voiceId) { voiceStatus.textContent = "Choose a voice."; return; }
  if (needsInternet(voiceStatus)) return;

  createVoiceBtn.disabled = true;
  voiceStatus.textContent = "ElevenLabs is recording the voice...";
  try {
    const result = await postJSON("/api/voice", { text, voiceId });
    setCharacterVoice(result.audio, text); // game.js
    playVoice();
    voiceStatus.textContent = `${character.look.name} now says "${text}"!`;
  } catch (err) {
    console.error(err);
    voiceStatus.textContent = "Something went wrong: " + err.message.slice(0, 160);
  } finally {
    createVoiceBtn.disabled = false;
  }
};

// Səslərin siyahısı (Sound panelı açılanda bir dəfə yüklənir)
let voicesLoaded = false;
async function loadVoices() {
  if (voicesLoaded) return;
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
    voicesLoaded = true;
  } catch (err) {
    console.error(err);
    select.innerHTML = '<option value="">Could not load voices (check the ElevenLabs key)</option>';
  }
}

// Onlayn / oflayn göstəricisi (menyuda)
function updateNet() {
  if (navigator.onLine) {
    netEl.textContent = "Online";
    netEl.className = "net online";
  } else {
    netEl.textContent = "Offline — device options still work";
    netEl.className = "net offline";
  }
}
window.addEventListener("online", () => { updateNet(); voicesLoaded = false; });
window.addEventListener("offline", updateNet);
updateNet();
