// =====================================================================
// server.js — kiçik serverimiz
//
// Bu faylın 2 işi var:
//   1) "public" qovluğundakı oyunu brauzerə göstərmək
//   2) API açarlarını GİZLİ saxlayıb Gemini və ElevenLabs-a müraciət etmək
//
// Niyə server lazımdır? API açarını brauzer koduna yazsaq, saytı açan
// hər kəs onu görüb oğurlaya bilər. Server açarı özündə saxlayır.
// =====================================================================

import express from "express";

const app = express();
app.use(express.json());            // gələn JSON-u oxumağı öyrədirik
app.use(express.static("public"));  // public/ qovluğunu sayt kimi göstəririk

// Açarlar .env faylından (və ya DigitalOcean ayarlarından) gəlir
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const ELEVEN_KEY = process.env.ELEVENLABS_API_KEY;
const ELEVEN_MODEL = process.env.ELEVENLABS_MODEL || "eleven_multilingual_v2";

// ---------------------------------------------------------------------
// Köməkçi funksiya: Gemini-yə sual verir və cavabı JSON kimi qaytarır
// ---------------------------------------------------------------------
async function askGemini(prompt) {
  if (!GEMINI_KEY) throw new Error("GEMINI_API_KEY is missing (check the .env file)");

  // Gemini-nin yeni "Interactions API" ünvanı
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": GEMINI_KEY,
      "Api-Revision": "2026-05-20",
    },
    body: JSON.stringify({
      model: GEMINI_MODEL,
      input: prompt,
      // Bu hissə Gemini-yə deyir: "yalnız JSON qaytar, başqa söz yazma"
      response_format: { type: "text", mime_type: "application/json" },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini error ${response.status}: ${await response.text()}`);
  }

  const data = await response.json();
  // Cavab "steps" siyahısındadır: "model_output" addımını tapıb onun mətnini götürürük
  const outputStep = (data.steps || []).find((step) => step.type === "model_output");
  const textBlock = outputStep && outputStep.content.find((block) => block.type === "text");
  if (!textBlock) throw new Error("No text found in the Gemini response");
  return JSON.parse(textBlock.text);
}

// ---------------------------------------------------------------------
// MƏRHƏLƏ 1: Görünüş. İstifadəçi personajı təsvir edir, Gemini rəngləri seçir
// (Prompt ingiliscə yazılıb, çünki model ingiliscə daha dəqiq işləyir.
//  İstifadəçi isə istənilən dildə yaza bilər.)
// ---------------------------------------------------------------------
app.post("/api/look", async (req, res) => {
  try {
    const description = String(req.body.description || "").slice(0, 200);
    const look = await askGemini(
      `You design a simple 2D pixel game character. The player's description: "${description}".
Return ONLY this JSON:
{"name":"short fun name, max 20 chars, same language as the description",
 "bodyColor":"#RRGGBB","accentColor":"#RRGGBB","eyeColor":"#RRGGBB",
 "topper":"one of: ears, antenna, spikes, hat, horns, none",
 "width":number 20-40,"height":number 28-48}`
    );
    res.json(look);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------
// MƏRHƏLƏ 2: Vuruş tərzi. Gemini effektin rəngini, formasını, sürətini seçir
// ---------------------------------------------------------------------
app.post("/api/attack", async (req, res) => {
  try {
    const description = String(req.body.description || "").slice(0, 200);
    const attack = await askGemini(
      `You design a projectile attack for a 2D game. The player's description: "${description}".
Return ONLY this JSON:
{"name":"short name, max 20 chars, same language as the description",
 "color":"#RRGGBB","color2":"#RRGGBB",
 "shape":"one of: circle, diamond, zigzag, star",
 "size":number 4-14,"speed":number 6-14}`
    );
    res.json(attack);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------
// MƏRHƏLƏ 3a: Səslərin siyahısı. ElevenLabs hesabındakı səsləri gətiririk
// ki, istifadəçi menyudan birini seçsin
// ---------------------------------------------------------------------
app.get("/api/voices", async (req, res) => {
  try {
    if (!ELEVEN_KEY) throw new Error("ELEVENLABS_API_KEY is missing (check the .env file)");

    const response = await fetch("https://api.elevenlabs.io/v1/voices", {
      headers: { "xi-api-key": ELEVEN_KEY },
    });
    if (!response.ok) {
      throw new Error(`ElevenLabs error ${response.status}: ${await response.text()}`);
    }

    const data = await response.json();
    // Yalnız lazım olanı göndəririk: id və ad (ilk 12 səs)
    const voices = (data.voices || []).slice(0, 12).map((v) => ({ id: v.voice_id, name: v.name }));
    res.json(voices);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------
// MƏRHƏLƏ 3b: Səs. ElevenLabs döyüş sözünü seçilmiş səslə oxuyur (TTS)
// ---------------------------------------------------------------------
app.post("/api/voice", async (req, res) => {
  try {
    if (!ELEVEN_KEY) throw new Error("ELEVENLABS_API_KEY is missing (check the .env file)");

    const text = String(req.body.text || "").slice(0, 60);   // qısa söz/cümlə
    const voiceId = String(req.body.voiceId || "");
    if (!text) throw new Error("Battle cry is empty");
    // Səs ID-si yalnız hərf və rəqəmdən ibarət olmalıdır (təhlükəsizlik üçün)
    if (!/^[a-zA-Z0-9]+$/.test(voiceId)) throw new Error("No voice selected");

    const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_22050_32`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "xi-api-key": ELEVEN_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text,
        model_id: ELEVEN_MODEL,
      }),
    });

    if (!response.ok) {
      throw new Error(`ElevenLabs error ${response.status}: ${await response.text()}`);
    }

    // mp3 faylını mətnə (base64) çeviririk ki, brauzer onu yaddaşa yaza bilsin
    const buffer = Buffer.from(await response.arrayBuffer());
    res.json({ audio: "data:audio/mpeg;base64," + buffer.toString("base64") });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// DigitalOcean PORT-u özü verir; kompüterində isə 3000 istifadə olunur
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Oyun hazırdır: http://localhost:${PORT}`);
});
