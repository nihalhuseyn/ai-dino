// =====================================================================
// server.js — kiçik serverimiz
//
// Bu faylın 2 işi var:
//   1) "public" qovluğundakı oyunu brauzerə göstərmək
//   2) API açarlarını GİZLİ saxlayıb Gemini, DigitalOcean və ElevenLabs-a müraciət etmək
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
const GEMINI_FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || ""; // istəyə bağlı ehtiyat model
const ELEVEN_KEY = process.env.ELEVENLABS_API_KEY;
const ELEVEN_MODEL = process.env.ELEVENLABS_MODEL || "eleven_multilingual_v2";

// ---------------------------------------------------------------------
// Köməkçi funksiya: Gemini-yə sual verir və cavabı JSON kimi qaytarır
// ---------------------------------------------------------------------
// Gemini məşğul olanda (503) bir az gözləyib yenidən cəhd edirik.
// Əsas model alınmasa, .env-də ehtiyat model yazılıbsa, onu da sınayırıq.
async function askGemini(prompt) {
  if (!GEMINI_KEY) throw new Error("GEMINI_API_KEY is missing (check the .env file)");

  const models = [GEMINI_MODEL, GEMINI_FALLBACK_MODEL].filter(Boolean);
  let lastError;

  for (const model of models) {
    // 2 cəhd: gündəlik limit azdır, çox təkrar onu boşa xərcləyə bilər
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        return await askGeminiOnce(prompt, model);
      } catch (err) {
        lastError = err;
        // Yalnız 503 (müvəqqəti məşğuldur) zamanı təkrar edirik.
        // 429 = limit doldu: təkrar etmək kömək etməz, sadəcə daha çox limit yeyər.
        if (err.status !== 503) throw err;
        console.log(`Gemini (${model}) is busy, attempt ${attempt}/2. Waiting...`);
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
  }
  throw lastError;
}

// Gemini-yə BİR dəfə sorğu göndərir
async function askGeminiOnce(prompt, model) {
  // Gemini-nin yeni "Interactions API" ünvanı
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": GEMINI_KEY,
      "Api-Revision": "2026-05-20",
    },
    body: JSON.stringify({
      model,
      input: prompt,
      // Bu hissə Gemini-yə deyir: "yalnız JSON qaytar, başqa söz yazma"
      response_format: { type: "text", mime_type: "application/json" },
    }),
  });

  if (!response.ok) {
    const err = new Error(`Gemini error ${response.status}: ${await response.text()}`);
    err.status = response.status; // yuxarıdakı funksiya bunu yoxlayır
    throw err;
  }

  const data = await response.json();
  // Cavab "steps" siyahısındadır: "model_output" addımını tapıb onun mətnini götürürük
  const outputStep = (data.steps || []).find((step) => step.type === "model_output");
  const textBlock = outputStep && outputStep.content.find((block) => block.type === "text");
  if (!textBlock) throw new Error("No text found in the Gemini response");
  return JSON.parse(textBlock.text);
}

// ---------------------------------------------------------------------
// EHTİYAT: DigitalOcean Serverless Inference
// Gemini alınmasa (limit doldu, məşğuldur və s.), eyni sualı DigitalOcean-a veririk.
// DigitalOcean OpenAI formatında işləyir: "messages" göndəririk, "choices" alırıq.
// ---------------------------------------------------------------------
const DO_KEY = process.env.DO_MODEL_ACCESS_KEY;
const DO_MODEL = process.env.DO_MODEL;

async function askDigitalOcean(prompt) {
  const response = await fetch("https://inference.do-ai.run/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${DO_KEY}`,
    },
    body: JSON.stringify({
      model: DO_MODEL,
      messages: [
        { role: "system", content: "You reply with valid JSON only. No explanations, no markdown." },
        { role: "user", content: prompt },
      ],
      max_tokens: 500, // cavab qısadır, limit krediti qoruyur
    }),
  });

  if (!response.ok) {
    throw new Error(`DigitalOcean error ${response.status}: ${await response.text()}`);
  }

  const data = await response.json();
  let text = data.choices[0].message.content;
  // Bəzi modellər JSON-u ```json ... ``` içinə qoyur: yalnız { ... } hissəsini kəsib götürürük
  text = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  return JSON.parse(text);
}

// Əvvəlcə Gemini, alınmasa DigitalOcean. Hansının işlədiyini də qaytarırıq.
async function askAI(prompt) {
  try {
    return { result: await askGemini(prompt), provider: "Gemini" };
  } catch (geminiError) {
    if (!DO_KEY || !DO_MODEL) throw geminiError; // ehtiyat qurulmayıbsa, Gemini xətasını göstər
    console.log("Gemini failed, using DigitalOcean instead:", geminiError.message.slice(0, 100));
    return { result: await askDigitalOcean(prompt), provider: "DigitalOcean" };
  }
}

// ---------------------------------------------------------------------
// MƏRHƏLƏ 1 + 2: Görünüş və vuruş tərzi — BİR sorğuda.
// Pulsuz Gemini-də gündə cəmi 20 sorğu var, ona görə ikisini birləşdiririk:
// 1 personaj = 1 Gemini sorğusu.
// (Prompt ingiliscə yazılıb, çünki model ingiliscə daha dəqiq işləyir.)
// ---------------------------------------------------------------------
app.post("/api/character", async (req, res) => {
  try {
    const lookText = String(req.body.look || "").slice(0, 200);
    const attackText = String(req.body.attack || "").slice(0, 200);

    const { result, provider } = await askAI(
      `You design a simple 2D pixel game character and its projectile attack.
Character description: "${lookText}"
Attack description: "${attackText}"
Return ONLY this JSON:
{"look":{"name":"short fun name, max 20 chars",
  "bodyColor":"#RRGGBB","accentColor":"#RRGGBB","eyeColor":"#RRGGBB",
  "topper":"one of: ears, antenna, spikes, hat, horns, none",
  "width":number 20-40,"height":number 28-48},
 "attack":{"name":"short attack name, max 20 chars",
  "color":"#RRGGBB","color2":"#RRGGBB",
  "shape":"one of: circle, diamond, zigzag, star",
  "size":number 4-14,"speed":number 6-14}}`
    );
    res.json({ look: result.look || {}, attack: result.attack || {}, provider });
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
