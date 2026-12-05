// =====================================================================
// creator.js - suni intellektle yaratma (menyuda)
//
//   Character -> "Create with Gemini":     gorunus + vurus terzi (1 Gemini sorgusu)
//   Sound     -> "Create with ElevenLabs": hazirki personajin doyus sozu (ses)
//
// Is axini: forma -> bizim server -> Gemini / ElevenLabs -> netice yaddasa yazilir
//
// INTERNET YOXDURSA: brauzer bunu ozu bilir (navigator.onLine + "online"/"offline" hadiseleri).
// O zaman Gemini ve ElevenLabs duymeleri baglanir (disabled), "from device" ise isleyir.
// =====================================================================

const netEl = document.getElementById("net");
const OFFLINE_MSG = "well, no pain no gain, you had to create them before wifi is goneee \u{1F494}";

// Servere JSON gonderib JSON cavab alan komekci funksiya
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

// Sorgu internet olmadigi ucun alinmadisa (Wi-Fi var, amma internet yoxdur) - eyni mesaj
function errorText(err) {
  if (!navigator.onLine || err instanceof TypeError) return OFFLINE_MSG;
  return "Something went wrong: " + String(err.message).slice(0, 160);
}

// ---------- Character -> Create with Gemini ----------
const createCharBtn = document.getElementById("createCharBtn");
const charStatus = document.getElementById("charStatus");

createCharBtn.onclick = async () => {
  const lookText = document.getElementById("lookText").value.trim();
  const attackText = document.getElementById("attackText").value.trim();
  if (!lookText || !attackText) { charStatus.textContent = "Fill in both fields."; return; }
  if (!navigator.onLine) { charStatus.textContent = OFFLINE_MSG; return; }

  createCharBtn.disabled = true;
  charStatus.textContent = "Gemini is designing your character... (5-15 seconds)";
  try {
    const result = await postJSON("/api/character", { look: lookText, attack: attackText });
    saveCharacter({ look: result.look, attack: result.attack, voice: null, battleCry: "" }); // game.js
    charStatus.textContent = `Ready: ${character.look.name} - ${character.attack.name} (made with ${result.provider}). Add a voice in Sound!`;
  } catch (err) {
    console.error(err);
    charStatus.textContent = errorText(err);
  } finally {
    createCharBtn.disabled = !navigator.onLine;
  }
};

// ---------- Sound -> Create with ElevenLabs ----------
const createVoiceBtn = document.getElementById("createVoiceBtn");
const voiceStatus = document.getElementById("voiceStatus");

createVoiceBtn.onclick = async () => {
  const text = document.getElementById("soundText").value.trim();
  const voiceId = document.getElementById("voiceSelect").value;
  if (!text) { voiceStatus.textContent = "Write a battle cry first."; return; }
  if (!navigator.onLine) { voiceStatus.textContent = OFFLINE_MSG; return; }
  if (!voiceId) { voiceStatus.textContent = "Choose a voice."; return; }

  createVoiceBtn.disabled = true;
  voiceStatus.textContent = "ElevenLabs is recording the voice...";
  try {
    const result = await postJSON("/api/voice", { text, voiceId });
    setCharacterVoice(result.audio, text); // game.js
    playVoice();
    voiceStatus.textContent = `${character.look.name} now says "${text}"!`;
  } catch (err) {
    console.error(err);
    voiceStatus.textContent = errorText(err);
  } finally {
    createVoiceBtn.disabled = !navigator.onLine;
  }
};

// Seslerin siyahisi (Sound paneli acilanda bir defe yuklenir)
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
      option.textContent = v.name; // textContent: adi tehlukesiz gosterir
      select.appendChild(option);
    }
    voicesLoaded = true;
  } catch (err) {
    console.error(err);
    select.innerHTML = '<option value="">Could not load voices (check the ElevenLabs key)</option>';
  }
}

// ---------- Internet var/yox: AI duymelerini acmaq/baglamaq ----------

// Her panelde tab-larin altina offline mesaji ucun yer yaradiriq
function makeOfflineNote(panelId) {
  const tabs = document.querySelector(`#${panelId} .tabs`);
  const note = document.createElement("p");
  note.className = "offline-note";
  note.textContent = OFFLINE_MSG;
  note.style.cssText = "color:#F09595;font-size:14px;margin:0 0 12px;font-weight:700;";
  note.hidden = true;
  tabs.after(note);
  return note;
}
const offlineNotes = [makeOfflineNote("characterPanel"), makeOfflineNote("soundPanel")];

function applyNetworkState() {
  const online = navigator.onLine;

  // Menyudaki kicik isare
  netEl.textContent = online ? "Online" : "Offline - device options still work";
  netEl.className = online ? "net online" : "net offline";

  // AI duymeleri: yerinde qalir, amma internet yoxdursa basmaq olmur
  for (const id of ["tabGemini", "tabEleven", "createCharBtn", "createVoiceBtn"]) {
    document.getElementById(id).disabled = !online;
  }
  offlineNotes.forEach((note) => (note.hidden = online));

  // Internet yoxdursa, AI formalarini gizledib "from device" formalarini gosteririk
  // (paneli ozu acmir - yalniz panelin icindeki tab-i deyisir)
  if (!online) {
    switchTabQuietly("tabGemini", "tabDevice", "geminiForm", "manualForm");
    switchTabQuietly("tabEleven", "tabSoundDevice", "elevenForm", "soundDevice");
  }
}

function switchTabQuietly(aiTab, deviceTab, aiForm, deviceForm) {
  document.getElementById(aiTab).classList.remove("active");
  document.getElementById(deviceTab).classList.add("active");
  document.getElementById(aiForm).hidden = true;
  document.getElementById(deviceForm).hidden = false;
}

// Character / Sound paneli acilanda da yoxlayiriq
document.getElementById("btnCharacter").addEventListener("click", applyNetworkState);
document.getElementById("btnSound").addEventListener("click", applyNetworkState);

window.addEventListener("online", () => { voicesLoaded = false; applyNetworkState(); });
window.addEventListener("offline", applyNetworkState);
applyNetworkState();