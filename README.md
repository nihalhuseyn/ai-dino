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
