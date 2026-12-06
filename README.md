# Your Dino

When the Wi-Fi dies, everybody gets the same little dinosaur. I wanted that dino to be *yours*.

Your Dino starts exactly like the offline game you already know: grey, simple, just jump. But once you hit 100 points the world turns colorful, the words **YOUR DINO** drop onto the screen, and you get to make the character your own. Describe it and Gemini designs it, or just pick a photo from your phone. Give it a voice with ElevenLabs, or use your own sound files. Then the real game starts: shooting, enemies, bosses, power-ups.

The part I care about most: **it still works when the internet is gone.** Everything you create is saved on your device. The AI buttons turn off when you are offline (with a little message), but the "from device" options keep working, so you can still make a new character with no Wi-Fi at all.

Live: https://yourdino.us
Code: https://github.com/nihalhuseyn/ai-dino.git
Team: me and myself lol

---

## How to play

| Key | What it does |
|---|---|
| Space / Up arrow / click | jump |
| X | attack (after level 1) |
| P or Esc | pause menu (change character and sound here) |
| M | mute |

On a phone: tap the left half to jump, the right half to attack, and the pause icon in the top right corner for the menu.

---

## What happens in the game

**Level 1 - classic mode.** Grey world, cacti, and birds after 40 points. Low birds you jump over, high birds you run under. No shooting yet.

**100 points - the unlock.** Obstacles disappear, the colors fade in, the dino runs alone for a few seconds and the pixel logo YOUR DINO drops in (the D and the O have little horns). Then the customize menu opens.

**Customize menu.**
- Character: *Create with Gemini* (describe the look and the attack) or *Add from device* (any picture).
- Sound: *Create with ElevenLabs* (a battle cry in a voice you pick) or *Choose from device* (your own attack effect, jump effect and battle cry).

**Level 2 and up - full game.**
- Every enemy you kill or pass is +1 stage. Every 10 stages is a new level.
- The last stage of each level is a **boss**. It shoots at you: jump over the low shots, stay on the ground for the high ones. Kill it and the next level starts.
- Each level: more damage, longer shooting range, faster enemies. The sky goes from day to sunset to dusk to night.
- Enemies: walker, runner, tank, flyer. Obstacles you can only jump over: cactus and a broken Wi-Fi router.
- Power-ups (sometimes dropped by enemies): shield, double shot, slow motion.
- You start with one life. Every 100 stages a boss drops an extra life. Hearts only show up once you actually have more than one.
- Stage 50: **hard mode**. Shielded enemies that you can only hit while jumping, and low flyers hiding behind obstacles.

---

## Design details

- **Two looks on purpose.** Level 1 is grey and plain (just `#535353` on almost white) so it feels like the game you already know. Then at 100 points it turns into a whole colorful world. The contrast is kind of the point of the game.
- **My own dino.** The classic dino is drawn with simple shapes in code, with spikes on the back. I didnt want to copy the Chrome one, so it's a different little guy lol.
- **The unlock.** Obstacles pop into dust, a 4 note jingle plays, colors fade in slowly from grey to sunset, and the letters of YOUR DINO drop in one by one. The font is a hand made 5x7 pixel font, and the horns on the D and the O are just extra pixels.
- **The sky changes with the level.** Day, sunset, dusk, then night with twinkling stars from level 4.
- **Parallax.** Clouds move at 10% of the game speed, hills at 35%, the ground at 100%. Thats what makes it feel deep even tho its all flat shapes.
- **Game feel stuff.** Particles when enemies die, a little screen shake, enemies flash white when hit, "+1" floats up, a white flash plus big text on level up, combo counter above your head.
- **The character is alive.** Legs run, the body bobs, it stretches when going up and squashes when landing, leans forward when shooting, blinks every few seconds, and tips over with x eyes when you die.
- **Range you can see.** No lines on the screen. The shot just fades and shrinks in the last 30% of its range and then puffs. When your range grows you can actually see it fly further.
- **Retro menus.** Dark panel, gold color taken from the logo, square pixel borders, buttons that "press in", keys drawn as little keycaps and soft scanlines in the background.
- **Full screen everywhere.** The game is always 340 "game pixels" tall and the width follows the screen shape, so it fits a laptop or a phone. It also draws in real screen pixels so it stays sharp.

## Game physics (the numbers)

Everything runs per frame, around 60 frames per second.

**Jumping**
- Jump speed: 11 px per frame up. Gravity: 0.55 px per frame, every frame.
- So the highest jump is 11 x 11 / (2 x 0.55) = **110 px**, and one jump takes about **40 frames (0.67 s)** in the air.
- You can only jump when you're on the ground. No double jump, sorry lol.

**Sizes**
- Classic dino hitbox: 30 x 40 px. It always stands at x = 90.
- AI characters: width 20 to 40 px, height 28 to 48 px (Gemini picks, the game clamps it). The default Ninja Cat is 28 x 34.
- Picture characters: always 44 px tall, width follows the photo (20 to 40 px).
- Hitboxes are 4 px forgiving on each side so it feels fair.

**Level 1 (classic) and the score**
- Speed starts at 6 px per frame and goes up 0.002 every frame, max 9.
- Score = speed x 0.025 every frame. At the start thats about 9 points per second, so 100 points takes around 10 seconds.
- Gap between obstacles: 260 to 580 px plus a bit more when you're faster.
- Cacti come in groups of 1 to 3 (small 12 x 28, big 18 x 40). After 40 points, 1 in 4 obstacles is a bird: low birds are 6 px off the ground (jump), high birds are 54 px up (dont jump).
- The unlock takes 240 frames, about 4 seconds.

**Stages and levels (full game)**
- The full game starts at **stage 10 = level 2** (level 1 was the classic part).
- +1 stage for every enemy you kill or that passes you.
- Level = 1 + stage / 10 (rounded down). Stages 19, 29, 39... are boss stages, and the level only goes up after you beat the boss.
- Every level: damage +1, range +70 px (starts at 150 px), enemy speed +0.5 px per frame (starts at 4).
- New enemy every 95 frames at the start, 12 frames faster each level, never faster than 45 frames, plus a random 0 to 50. Two enemies are never closer than 220 px.
- You can shoot every 18 frames (0.3 s). Shot speed is 6 to 14 px per frame, depends on the character.
- Shots fired in the air dive down a little. Thats the only way to get past the shields after stage 50.

**Enemies**

| Enemy | Size | Speed | HP | Shows up |
|---|---|---|---|---|
| walker | 24 x 28 | normal | 1 + stage / 8 | always |
| runner | 18 x 20 | 1.6x | 1 | level 2 |
| tank | 34 x 40 | 0.7x | 3 + level | level 2 |
| flyer | 24 x 18, flies 60 px up | normal | 1 | stage 5 |
| guard (shield) | 26 x 44 | 0.8x | grows with level | stage 50 |

**Boss**
- Needs 6 + 2 x level hits. It stands right at the edge of your range so you can always reach it.
- Shoots every 100 - 7 x level frames (never under 42). Shot speed 3.6 + 0.5 x level.
- Low shots (12 px up) you jump over. From level 3 it also shoots high (70 px up), you stay down for those. From level 5 it sometimes shoots twice.

**Power-ups and lives**
- 10% chance an enemy drops one: shield (blocks 1 hit), double shot (5 s), slow motion (3 s, everything at half speed).
- You start with 1 life. Every 100 stages the boss drops a heart. After losing a life you blink and cant be hit for 1.5 s.
- Combo: kills less than 1.5 s apart.

**Pause and settings**
- P or Esc pauses and opens the menu. On a phone its the pause icon top right. The game also pauses itself when you switch tabs, so you dont die while checking something lol.
- M mutes everything, also the voices.
- Everything is saved in the browser (localStorage): the last 4 characters, the selected one, your sounds, the best stage and the classic high score. Close the tab, come back offline, its all still there.
- All these numbers live in the `RULES` object at the top of `game.js`, so the whole balance is easy to change.

## How it works

```
 +---------------------------------------------------------------+
 |  Browser (the game itself)                                    |
 |                                                               |
 |   game.js      the game loop, drawing, menus, saving          |
 |   creator.js   the "Create with Gemini / ElevenLabs" forms    |
 |   sw.js        service worker, keeps the page working offline |
 |                                                               |
 |   localStorage   characters, voices, sounds, best score       |
 +-------------------------------+-------------------------------+
                                 |
                  only when you press a "Create with ..." button
                                 |
 +-------------------------------+-------------------------------+
 |  Our server (Node + Express, on DigitalOcean App Platform)    |
 |                                                               |
 |   holds the API keys (never sent to the browser)              |
 |   puts the player's words into a fixed prompt                 |
 +--------------+------------------+-----------------------------+
                |                  |                  |
        +-------+------+   +-------+------+   +-------+-------------+
        |   Gemini     |   |  ElevenLabs  |   | DigitalOcean        |
        | look + attack|   | battle cry   |   | Serverless Inference|
        | as JSON      |   | as mp3       |   | (backup if Gemini   |
        +--------------+   +--------------+   |  is busy, optional) |
                                              +---------------------+
```

**Online, once:** you describe a character. The server asks Gemini for a small JSON object (colors, shape, size, attack style). The game checks every value (`clean()` in game.js), draws the character on the canvas, and saves it in localStorage. Same idea for the voice: ElevenLabs returns an mp3, it gets saved as text (base64).

**Offline, forever after:** the service worker serves the page from the browser cache, and the game reads your characters and sounds from localStorage. No request leaves the device.

**From device (no AI, no internet):** pictures are shrunk to 96 px and saved as PNG. Sound files are cut to 1.5 seconds and saved as a small WAV file. All in the browser.

---

## Tech

- HTML Canvas + plain JavaScript (no game engine, no frameworks)
- Node.js + Express (small server that hides the API keys)
- Gemini API (Interactions API, JSON output) for character design
- ElevenLabs Text to Speech for any kind of sound creation (except inserting from the device)
- Web Audio API for beeps and for turning sound files into WAV (basically sound effects)
- Service Worker + localStorage for offline play
- DigitalOcean App Platform for hosting, Porkbun for the `.us` domain (GoDaddy Registry)

---

## Files

| File | What is inside |
|---|---|
| `server.js` | the server: `/api/character` (Gemini), `/api/voice` and `/api/voices` (ElevenLabs), retry + backup logic |
| `public/index.html` | the page and the menus |
| `public/game.js` | everything in the game: rules, classic mode, the unlock, enemies, bosses, drawing, sounds |
| `public/creator.js` | the AI forms, and turning them off when you are offline |
| `public/sw.js` | the service worker for offline mode |

All the game balance numbers are in the `RULES` object at the top of game.js.

---

## What I learned

I am a beginner, and this weekend was a lot.

**Things I already knew going in:** how API keys work, keeping them in a `.env` file and out of GitHub, setting up a domain and pointing it somewhere.

**Things I learned here:**
- Why you need a server at all: if the key is in the browser code, anyone can open "View Source" and steal it.
- Deploying with environment variables on DigitalOcean instead of a `.env` file.
- DNS records: an ALIAS for the root domain and a CNAME for `www`.
- Free tier limits are real. Gemini gave me 20 requests per day, so I merged two requests into one.
- How a game loop works: update, draw, 60 times a second.
- Reading errors in the terminal instead of guessing (401 = wrong key or missing permission, 503 = the model is busy).

**Parts I got a lot of help with and want to understand better** (these are the tricky ones, ask me about them):

| Topic | Where | What I want to understand deeper |
|---|---|---|
| Getting JSON from an AI | `server.js` `askGemini` | how `response_format` forces JSON, and how to read the answer out of `steps` |
| Not trusting the AI output | `game.js` `clean()` | why every value is checked (a color like "red" instead of "#FF0000" would break the drawing) |
| Retry and backup | `server.js` `askAI` | retrying only on 503, never on 429, and when to fall back to another provider |
| Offline mode | `sw.js` | "network first, cache if offline", and why it only works on https or localhost |
| Saving files as text | `game.js` `prepareImage`, `encodeWav` | data URLs and base64, and the localStorage size limit (about 5 MB) |
| Making a WAV file by hand | `game.js` `encodeWav` | the 44 byte WAV header and converting audio samples to 16 bit numbers |
| Sharp graphics on every screen | `game.js` `resize` | game pixels vs. real pixels and `devicePixelRatio` |
| Collisions | `game.js` `touchesPlayer` | checking if two rectangles overlap (with a little forgiveness) |
| Several requests at once | `creator.js`, `server.js` | `Promise.all` vs `Promise.allSettled` |
| Detecting no internet | `creator.js` | `navigator.onLine` and the `online` / `offline` events, and why Wi-Fi without internet still looks "online" |

---

## AI tools I used

To be honest about it: I built this with a lot of help from Claude (an AI assistant). It wrote most of the code with me, explained it step by step, and helped me debug. I made the decisions about the game (the idea, the unlock at 100 points, the menu, the offline messages, the difficulty), tested everything, and set up the keys, the server and the domain myself. However, on the setup part I have had a big issue with digitalocean because I mostly used supabase. Working with digitalocean was quite fun and simple as I was guided by their github libraries, in-website insturctions about their tools (I used app programming instead of multi-model request) and Claude. 

---

## What is next

- Close future: working on code calculations way better and getting better AI keys (since these ones are pretty basic and low-quality)



- Far future: This is demo for a reason. I would suggest this to Google. Because going forward, I think this project might be pretty big. The reason is I am saying  is because, no API can work offline. But since Gemini is being merged with other Google tools every day little more, working on offline live AI integration would be first in the generation. I know this may sound insane but imagine the comfort and interest people would show in this when they can't have access to our every-day life internet.  



---

## I used:
- Gemini (API)
- ElevenLabs (API)
- DigitalOcean
- GoDaddy (domain)
