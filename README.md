# AI Dino — Wi-Fi gedəndə də işləyən öz personajın

Google-un Wi-Fi gedəndə çıxan dino oyununu təsəvvür et, amma dinozavr əvəzinə **öz personajın** qaçır.
Personajı 3 mərhələdə AI ilə yaradırsan: **görünüş** (Gemini), **vuruş tərzi** (Gemini), **səs**: personajın döyüş sözünü öz səsi ilə deyir (ElevenLabs, mətndən səsə).
Personaj brauzerin yaddaşında saxlanır, ona görə oyun internetsiz də işləyir.
Hər 10 mərhələdən bir vuruşun **zərbə gücü** və **məsafəsi** artır.

---

## Yol xəritəsi (bazar 11:00-a qədər)

### Cümə gecəsi — qurulma
- [ ] Node.js 20 və ya daha yeni versiyanı quraşdır → https://nodejs.org (`node -v` ilə yoxla)
- [ ] Gemini API açarı al → https://aistudio.google.com → "Get API key"
- [ ] ElevenLabs hesabı aç, API açarını götür. MLH səhifəsində "Log In To Claim Code" ilə kredit kodunu da al
- [ ] DigitalOcean kreditləri üçün MLH Coach-a yaz
- [ ] Layihəni işə sal (aşağıdakı "İşə salmaq" bölməsi) və standart personajla oyna
- [ ] **Yat** (5–6 saat)

### Şənbə səhər — AI-ı qoşmaq
- [ ] `.env` faylına açarları yaz, personaj yaratmanı sına
- [ ] Xəta çıxsa, terminaldakı mesajı oxu (adətən açar səhvdir və ya model adı dəyişib)
- [ ] Müxtəlif təsvirlər sına: "buz əjdahası", "robot pinqvin"

### Şənbə günorta — oyunu yaxşılaşdırmaq
- [ ] `RULES` rəqəmləri ilə oyna (aşağıdakı "Tapşırıqlar" bölməsi)
- [ ] Ən azı 1 yeni şey əlavə et: xal rekordu, yeni düşmən növü və ya fon

### Şənbə axşam — oflayn rejim və internetə çıxmaq
- [ ] Oflayn testi: personaj yarat → brauzerdə Wi-Fi-ı söndür (DevTools → Network → Offline) → səhifəni yenilə → oyna
- [ ] GitHub-a yüklə (`.env` getməsin!)
- [ ] DigitalOcean App Platform-a yerləşdir
- [ ] GoDaddy Registry-dən domen al və DigitalOcean-a qoş

### Bazar 8:00–10:30 — təqdimat
- [ ] 1–2 dəqiqəlik video demo çək
- [ ] Devpost təsvirini yaz (aşağıda şablon var)
- [ ] Sponsor kateqoriyalarını seç: Gemini, ElevenLabs, DigitalOcean, GoDaddy
- [ ] Münsif suallarına məşq et
- [ ] **11:00-dan əvvəl təqdim et**

---

## İşə salmaq

```bash
cd ai-dino
npm install                 # express-i yükləyir
cp .env.example .env        # sonra .env-i aç və açarları yaz
npm run dev                 # serveri işə salır
```

Brauzerdə aç: http://localhost:3000

Açarlar olmasa da oyun standart personajla işləyir. Sadəcə "AI ilə yarat" düyməsi xəta verəcək.

---

## Kod necə işləyir

```
 [brauzer]                         [server.js]                 [AI]
 istifadəçi 3 xananı doldurur
        │
 creator.js ── POST /api/character ► askGemini() ──────────►  Gemini (görünüş + vuruş, 1 sorğu)
            ── POST /api/voice ──►  fetch text-to-speech ───►  ElevenLabs
        │◄──────────── JSON / mp3 ──────┘
 saveCharacter() → localStorage (brauzerin yaddaşı)
        │
 game.js personajı yaddaşdan oxuyur və çəkir  ← internet lazım deyil
 sw.js səhifənin özünü yaddaşa yazır          ← internetsiz açılır
```

| Fayl | Nə edir |
|---|---|
| `server.js` | API açarlarını gizli saxlayır, Gemini və ElevenLabs-a sorğu göndərir |
| `public/index.html` | Səhifə: 3 xana, düymələr, oyun sahəsi (canvas) |
| `public/creator.js` | Xanaları oxuyur, serverə göndərir, nəticəni yadda saxlayır |
| `public/game.js` | Oyunun özü: personaj, qaydalar, hərəkət, toqquşma, çəkmə, səs |
| `public/sw.js` | Service worker: səhifəni internetsiz açmaq üçün |

### Vacib anlayışlar (münsiflər soruşa bilər)
- **Niyə server?** API açarı brauzer kodunda olsa, hər kəs görə bilər. Server onu gizlədir.
- **Niyə 1 sorğu?** Pulsuz Gemini-də gündə cəmi 20 sorğu var. Görünüş və vuruşu bir sorğuda istəyirik ki, limit iki dəfə çox çatsın.
- **Gemini nə qaytarır?** Şəkil yox, **JSON**: rənglər, forma, ölçü, sürət. Oyun personajı bu rəqəmlərlə özü çəkir. Bu üsul sürətlidir, az yer tutur və həmişə işləyir.
- **`clean()` funksiyası nə edir?** AI bəzən səhv dəyər qaytarır (məsələn, sürət üçün rəqəm əvəzinə `"fast"` yazır). `clean()` hər dəyəri yoxlayır və səhvini standart dəyərlə əvəz edir. Oyun heç vaxt sınmır.
- **İnternetsiz necə işləyir?** Personaj `localStorage`-də saxlanır, səhifənin faylları isə `sw.js` ilə yaddaşa yazılır.
- **Səviyyə necə artır?** `level() = 1 + floor(mərhələ / 10)`. Zərbə və məsafə səviyyədən hesablanır.
- **Toqquşma necə yoxlanır?** Personaj və düşmən düzbucaqlıdır. X və Y oxlarında üst-üstə düşürlərsə, toqquşma var.

---

## Tapşırıqlar (kodu anlamaq üçün)

1. `game.js` → `RULES` → `levelEvery: 10`-u `3` et. Səviyyə daha tez artacaq.
2. `jumpPower`-i `15` et. Nə dəyişdi?
3. `drawEnemy()`-də `"#A32D2D"` rəngini dəyiş.
4. **Özün yaz:** ən yüksək xal rekordu. İpucu: `localStorage.setItem("best", stage)` və oyun bitəndə müqayisə et.
5. **Özün yaz:** səviyyə 3-dən sonra düşmənlər daha tez gəlsin. İpucu: `spawnTimer = 70 + ...` sətirinə bax.

4-cü və 5-ci tapşırıqları özün yazsan, münsiflərə "bu hissəni mən yazdım" deyə bilərsən.

---

## Oyun dizaynı (Best Game Design üçün)

**Oyunun axını:** Tam ekran. 1-ci səviyyə klassik dino oyunudur (boz-ağ, yalnız tullanmaq, kaktus və quşlar).
100 xalda maneələr yox olur, dünya rənglənir, piksel şriftlə **YOUR DINO** loqosu çıxır (D və O-da buynuzlar),
sonra menyu açılır: **Character** (Create with Gemini / Add from device) və **Sound** (Create with ElevenLabs /
Choose from device: attack effect, jump effect, battle cry). **Continue** → 2-ci səviyyədən tam oyun.
Fasilə (P / Esc / sağ yuxarı küncə toxunmaq) eyni menyunu açır, klavişlər də orada yazılır.

| Klassik rejim, keçid, loqo | `updateClassic`, `startTransition`, `drawYourDinoLogo`, `PIXEL_FONT` |
|---|---|
| Menyu | `openMenu`, `closeMenu`, `showPanel`, `showTab` (game.js), formalar: creator.js |
| Tam ekran | `resize` |

| Xüsusiyyət | Harada (game.js) |
|---|---|
| Başlanğıc ekranı, fasilə (P), "Game Over" paneli | `drawTitleScreen`, `drawOverlays`, `state` |
| Rekord xal (localStorage `aiDinoBest`), "NEW RECORD!" + melodiya | `endGame` |
| Hissəciklər, dəyəndə ağ parıltı, ekran titrəməsi, "+1", səviyyə parıltısı | `spawnParticles`, `updateEffects`, `drawEffects` |
| Hərəkət edən dünya: buludlar, təpələr, yer; səviyyəyə görə gündüz → gün batımı → axşam → gecə + ulduzlar | `drawBackground`, `PALETTES` |
| Personaj animasiyası: qaçış, ayaqlar, uzanma/əzilmə, vuruş pozası, göz qırpma, ölüm | `drawCharacter`, `drawPlayer` |
| 4 düşmən növü: walker, runner, tank, flyer | `ENEMY_TYPES` |
| Kombo (ardıcıl öldürmələr), M = səssiz rejim | `onEnemyKilled`, `toggleMute` |
| Telefon: sol tərəfə toxun = tullan, sağ tərəf = vur | `touchstart` |
| Personaj kolleksiyası (4-ə qədər, oflayn) + "+" ilə öz şəklindən personaj | `addToCollection`, `renderCollection`, `prepareImage` |
| BOSS hər 10 mərhələdə: mərmi atır (alçaq = tullan, yüksək = yerdə qal), öləndə səviyyə artır | `spawnBoss`, `updateBoss`, `defeatBoss` |
| Maneələr (kaktus, sınıq Wi-Fi router): vurmaq olmur, yalnız tullanmaq | `OBSTACLE_TYPES`, `updateObstacles` |
| Bonuslar: qalxan, ikiqat atəş, yavaş hərəkət | `POWERUPS`, `collectPowerup` |
| Can: 1 canla başlayırsan; hər 100 mərhələdə boss əlavə can buraxır (ürəklər yalnız onda görünür) | `RULES.lifeEvery`, `hurtPlayer` |
| 50-ci mərhələdən sonra: qalxanlı düşmənlər (yalnız havadan vurulur) + maneə arxasında alçaq uçanlar | `RULES.hardStage`, `guard`, `spawnObstacle` |
| Məsafə: güllə məsafənin sonunda solur və "puf" edib yox olur | `drawShot`, `updateShots` |
| Öz səs faylların (vuruş, tullanma), internetsiz | `prepareSound`, `encodeWav`, `setupSounds` |

Balansı dəyişmək üçün `RULES` və `ENEMY_TYPES` rəqəmləri ilə oynayın.

---

## DigitalOcean-a yerləşdirmək

1. Kodu GitHub-a yüklə (`.gitignore` `.env`-i avtomatik gizlədir)
2. DigitalOcean → **App Platform** → Create App → GitHub repo-nu seç
3. Run command: `npm start`
4. **Environment Variables** bölməsinə `GEMINI_API_KEY`, `GEMINI_MODEL`, `ELEVENLABS_API_KEY`, `ELEVENLABS_MODEL` əlavə et (Encrypt işarələ)
5. Deploy → bir neçə dəqiqəyə `https://...ondigitalocean.app` linki hazır olur

**Domen (GoDaddy Registry):** domeni al → DigitalOcean App → Settings → Domains → Add Domain → göstərdiyi DNS qeydini domen panelinə əlavə et.

> Service worker yalnız `https` və ya `localhost` üzərində işləyir. DigitalOcean https verir, ona görə problem olmayacaq.

---

## Devpost təsviri üçün şablon

**Inspiration:** Wi-Fi gedəndə hamı Chrome-un dino oyununu oynayır. Bəs dinozavr əvəzinə sənin öz yaratdığın personaj qaçsaydı?

**What it does:** İstifadəçi personajı 3 mərhələdə sözlə təsvir edir: görünüş, vuruş tərzi və döyüş sözü. Gemini görünüşü və vuruş effektini yaradır, ElevenLabs isə döyüş sözünü seçilmiş səslə oxuyur. Personaj yadda saxlanır və oyun internetsiz də işləyir. Hər 10 mərhələdə vuruş güclənir.

**How we built it:** HTML Canvas və JavaScript (oyun), Node.js və Express (API açarlarını qoruyan server), Gemini API (JSON çıxışı), ElevenLabs Text-to-Speech API, Service Worker və localStorage (oflayn rejim), DigitalOcean App Platform (hostinq), GoDaddy Registry domeni.

**AI tools we used:** Kodun bir hissəsini [Cursor / Claude] köməyi ilə yazdıq və hər hissəni oxuyub anladıq. [Özünüz yazdığınız hissələri burada qeyd edin.]

**Challenges:** [Real bir problem yazın. Məsələn: AI bəzən səhv formatda cavab qaytarırdı, ona görə `clean()` yoxlama funksiyasını yazdıq.]

**What we learned:** [Öz sözlərinizlə yazın.]
