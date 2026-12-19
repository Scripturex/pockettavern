# PocketTavern

A SillyTavern-style character chat app for iPhone and Android, built as an installable web app (PWA).
It runs entirely on your device: characters, chats and API keys are stored locally in the browser and
requests go straight from your phone to the AI provider.

**▶ Open the app: <https://setsuna1313.github.io/pockettavern/>**
Install it to your home screen: on iPhone/iPad open it in Safari → Share → *Add to Home Screen*;
on Android open it in Chrome → *Install* (or ⋮ → *Add to Home screen*). It also works in any desktop browser.

## Features
- Import SillyTavern / TavernAI character cards (PNG or JSON, V1/V2/V3) and export them back as PNG cards
- **SillyTavern chat-completion presets**: full prompt manager with on/off toggles, prompt editing and reordering,
  in-chat injections at depth, card system-prompt overrides, generation settings; export back to ST format
- **Lorebooks / World Info**: import ST lorebooks; global, per-persona and per-character lorebooks; embedded card lorebooks;
  keywords and regex keys, secondary-key logic, recursion, inclusion groups with priority, character filters,
  probability, all insertion positions (before/after character, @depth with role, examples, outlets)
- **Regex scripts**: ST format; user input / AI output / world info; display-only, prompt-only and permanent; depth limits;
  card-embedded scripts
- **Macros**: `{{char}}`, `{{user}}`, `{{setvar}}`/`{{getvar}}` (+ add/inc/dec, global vars), `{{random::a::b}}`, `{{roll:1d20}}`,
  `{{trim}}`, `{{// comments}}`, `{{mesExamplesRaw}}`, `{{lastMessage}}`, time/date and more
- Model output can contain HTML/CSS (info boards, cards); it is sanitized (DOMPurify) and rendered in a shadow root
- Streaming chat, swipes, edit/delete/branch messages, multiple chats per character, personas
- **Continue** and **Impersonate** (using the preset's continue/impersonation prompts), per-chat **Author's Note** at any depth
- **Group chats**: natural / list / manual reply order, talkativeness, mentions, swap or join cards, muting, "make X speak"
- **Reasoning display**: collapsible thought process from reasoning models (OpenRouter, Claude 4.6+)
- Quick preset switcher inside chats
- **Built-in extensions**: ✨ Enhance My Reply (port of [Enhanced-Replies](https://github.com/setsuna1313/Enhanced-Replies)) and Summarize
- Built-in versions of ST's bundled extensions: **images in chat** (vision), **image generation** (OpenRouter image models,
  OpenAI-compatible, Pollinations; `/imagine`), **text-to-speech** (device voices, OpenAI-compatible, ElevenLabs; per-character voices),
  **translation** (via your model), **character expressions** (sprites; imported from ST), **chat recall** (keyword BM25 or embeddings)
- **Quick Replies** (import ST quick reply sets) and **STscript**: pipes, `{: closures :}`, `/if`, `/while`, `/times`, `/let`/`/var`, `/run`, `/return`, `/break`, `/buttons`, `/qr`, math, text and chat commands
- Lorebook **timed effects**: sticky, cooldown, delay
- **Layered memory** inspired by [Summaryception](https://github.com/vadash/Extension-Summaryception): verbatim window, Layer 0 summaries,
  deeper merged layers, ghosted messages, `{{summaryception_memory}}`, optional Continuity Auditor (scene, bonds/gates, agendas, secrets)
- **Appearance**: color themes, chat styles named after [Moonlit Echoes](https://github.com/RivelleDays/SillyTavern-MoonlitEchoesTheme)
  (Flat, Document, Echo, Whisper, Hush, Ripple, Tide), avatar shapes, background image, custom CSS; imports ST UI themes (including their custom CSS — the chat markup mirrors SillyTavern's so most theme CSS carries over) and Moonlit presets
- Backends: OpenRouter, any OpenAI-compatible API, Claude (Anthropic API), and **text completion** for local models
  (KoboldCpp, Ollama, LM Studio, text-generation-webui, llama.cpp, TabbyAPI, vLLM) with **instruct templates**
  (ChatML, Llama 3, Mistral, Gemma, Alpaca, Metharme, Command R; import ST templates)
- **Export for SillyTavern (.zip)**: everything (characters + sprites, chats, group chats, lorebooks, presets, themes, quick replies, persona pictures + a persona backup, global regex) laid out like SillyTavern's `data/default-user` folder — unzip it there. No `settings.json` (your ST settings are kept) and no API keys
- **Import a whole SillyTavern data folder (.zip)**: characters, chats, group chats, personas (avatars, lorebooks, locks),
  lorebooks + World Info settings, presets (active one selected), global regex, quick replies, active UI theme, global variables
- Character's Note (depth prompt), `<think>` auto-parsing, custom stopping strings, hide/unhide messages (`/hide`, `/unhide`),
  per-message token counts, delete single swipes, lorebook budget and recursion limits, persona locks
- **Library**: favorites, tag filters, tags-as-folders (imported from ST), sorting, tag manager,
  **search inside chats** (all chats or one chat, jumps to the message), **import from chub.ai links** or direct card URLs
- Prompt preview, SillyTavern chat import/export (.jsonl), full backup/restore

- **Sync between devices** via a sync file (iCloud Drive / Google Drive / AirDrop / Quick Share): newest copy of each record wins, nothing is deleted

Not supported: most third-party ST extensions (they run inside SillyTavern itself; popular ones are rebuilt as built-ins), automatic cloud sync (needs a server).

## 📱 Phone (Phone-ST)
This fork includes [Phone-ST](https://github.com/Delidgi-meow/Phone-ST) by Delidgi1: a phone inside the roleplay with
texts, calls, social apps, a bank, a calendar and more. Open a chat and tap the floating 📱 button. The phone's language
(Russian or English) is in the phone's own Settings app. Turn the phone off in Settings → Extensions → Phone.

How it works: Phone-ST is a SillyTavern extension, kept unchanged in `scripts/extensions/third-party/Phone-ST/`.
`js/st-bridge.js` gives it what SillyTavern would: `SillyTavern.getContext()`, the chat, events, prompt injection,
`generateRaw` and settings storage. `script.js` and `scripts/*.js` are small stand-ins at the paths where the extension
expects SillyTavern's own files. The phone's requests use your active connection.

**Hogwarts apps** (added in this fork, `hogwarts.js` / `hogwarts-ui.js` / `hogwarts.css` in the Phone-ST folder):
House (house points, House Cup, tournaments and match scores, house group chat), Spellbook, Potions Journal
(recipes, ingredients, brewing log) and Invitations (accept or decline). The roleplay model updates them as the story
happens, with hidden tags such as `<!--tel:spell:{...}-->`, `<!--tel:points:{...}-->` and `<!--tel:invite:{...}-->`.
They're rebuilt from the chat, so swiping or deleting a message takes its points and spells with it.
School apps (`hogwarts-school-ui.js`): Timetable (a week drawn up by the model to fit the story, lessons the story
sets, homework to tick off), Report Card (O/E/A/P/D/T marks per subject), Sorting Quiz (ten questions, can set your
house) and Clubs & Societies (join or leave; meetings and news from the story). Their tags are `tel:class`,
`tel:homework`, `tel:grade` and `tel:club`.
Life apps (`hogwarts-life-ui.js`): Hogsmeade (weekends, permission slip, plan your day, places visited), Dances
(balls from the story, ask someone by owl, outfit, dance card) and Love Letters (receive signed or secret-admirer
letters, guess who sent them, write your own, signed or not). Tags: `tel:hogsmeade`, `tel:dance`, `tel:letter`.
World apps (`hogwarts-world.js` / `hogwarts-world-ui.js`): Wand, Patronus & Animagus, Greenhouse (water, feed,
prune, sing), Divination (ask for a reading; prophecies from the story), Creatures (pets and a bestiary), Chocolate Frog
Cards (open frogs, collect 24 cards), Quidditch (league table, fixtures, your position) and Ministry alerts.

**Wizarding world** (`wizarding.js`, on by default, switch in the phone's Settings): Messages becomes Owl Post,
the bank becomes Gringotts (a vault in Galleons) and the shop becomes Diagon Alley (wand, robe, book, apothecary,
sweet, pet, Quidditch and joke shops, plus Knockturn Alley), Twitter becomes the Daily Prophet and Instagram becomes
Moving Pictures (photos gently move). The roleplay model is told about the new names.

**Enchanted theme** (`enchanted.css`, the default skin in this fork): an arched brass-framed mirror with a gem for
a notch, a night sky behind the glass, brass medallion app icons and parchment messages. Switch themes in the phone's
Appearance app. It uses the Cinzel and Cormorant Garamond fonts, bundled in `fonts/` under the SIL Open Font License.

Not available here: SillyTavern's Connection Manager profiles (the phone uses the active connection) and image
generation that depends on other SillyTavern extensions.

To pull a newer Phone-ST:
```bash
git subtree pull --prefix=scripts/extensions/third-party/Phone-ST https://github.com/Delidgi-meow/Phone-ST.git main --squash
```
Then bump `CACHE` in `sw.js`.

## Install on iPhone
Open the site in Safari → Share → **Add to Home Screen**.

## Install on Android
Open the site in Chrome → tap the **Install** banner (or menu **⋮** → **Add to Home screen**).
To build an APK, see [ANDROID.md](ANDROID.md).

## Development
No build step. Serve the folder with any static server, e.g. `python3 -m http.server`.
When you change files, bump `CACHE` in `sw.js`.

## License
PocketTavern is released under the [MIT License](LICENSE): you're free to fork it, change it and share it,
as long as you keep the copyright and license notice.

It includes [DOMPurify](https://github.com/cure53/DOMPurify) (`js/vendor/purify.js`), which keeps its own
license (Apache 2.0 / MPL 2.0) as stated in that file. PocketTavern is an independent project inspired by
SillyTavern and does not contain SillyTavern code.

**This fork** also includes Phone-ST (`scripts/extensions/third-party/Phone-ST/`), which is licensed under the
[GNU GPL v3](scripts/extensions/third-party/Phone-ST/LICENSE). Because the app now ships GPL code, this fork as a whole
must be shared under the GPL v3 terms. PocketTavern's own files keep their MIT notice. It also includes jQuery (MIT,
`js/vendor/jquery.min.js`) and Font Awesome Free (`css/vendor/fontawesome/`, see its LICENSE.txt), which Phone-ST uses.
