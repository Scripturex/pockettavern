# PocketTavern

A SillyTavern-style character chat app for iPhone and Android, built as an installable web app (PWA).
It runs entirely on your device: characters, chats and API keys are stored locally in the browser and
requests go straight from your phone to the AI provider.

**▶ Open the app: <https://scripturex.github.io/pockettavern/>**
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

Three phones based on Phone-ST are included too. Pick one in Settings → Extensions → Phone → **Which phone**, then restart
the app. Only one phone runs at a time, and they all share the same phone data for each chat.

- **[Scripture’s Phone](https://github.com/Scripturex/Destanis-Phone)** (the default): 66 apps, including Snapchat, Netflix,
  OBGYN, Doorbell, Tarot, Couples, Wedding, Spotify, DoorDash, Stores, Find My, Camera, Weather, Health, Cash App,
  Stocks & Crypto, Sports Betting, Gig Jobs, Burner Number, Snoop, Horoscope, Truth or Dare, Virtual Pet, Voicemail,
  Cryptid Map, Dream Journal, Ex Files, Closet, Scratch-Offs, Mail, Groceries, Recipes, Photos, My Car, Work, Trips,
  Reservations, Boards, Forum, Local News, Family, Wishlist, Their Phone, Glam and House Hunt. Photo themes and a coffin
  chat button.
- **[Wizarding World Phone](https://github.com/Scripturex/Wizarding-World-Phone)**: 58 apps for life as a grown witch or
  wizard, including Ministry Career, Auror Case Files, St Mungo's, Floo Network, Wizarding Home, Portkey Travel,
  Witch Weekly, Leaky Cauldron, Duelling Circuit, Knockturn Alley, Spellbook, Potions, Creatures, Greenhouse,
  Daily Divination, Patronus, Frog Cards, Ministry Notices, Pro Quidditch, Owl Post, Daily Prophet, Howlers and Wand & Broom.
- **[Dom Dungeon Phone](https://github.com/Scripturex/Dom-Dungeon-Phone)**: everything on Scripture's Phone plus the Dom Dungeon
  app (an adults-only club with a Dominant side and a submissive side), and 16 wallpaper themes with their own fonts and icons.
- **[Hogwarts Phone](https://github.com/Scripturex/Hogwarts-Phone)**: 58 apps for school life, including House, Class Schedule,
  Report Card, Sorting Quiz, Clubs, Hogsmeade, Dances, Love Letters, Invitations, Castle Map, Revision, Spellbook,
  Potions, Patronus, Greenhouse, Divination, Creatures, Floo Network, Portkey Travel, Witch Weekly, St Mungo's,
  Frog Cards, Quidditch, Ministry and Wand & Broom.

All three phones have: a ⋯ button in every app with **Fill with AI** and **Clear all**, **Fill my apps**, **Set up**
(an empty phone with just the App Store, or every app), **Persona presets** that fill new chats for a persona,
a **Closet** with your own sections (Build your own) and Clear section, a bank with several accounts and bills,
editable OnlyFans and follower numbers, themes, wallpapers, custom app icons and custom emoji packs.

How it works: Phone-ST is a SillyTavern extension, kept unchanged in `scripts/extensions/third-party/Phone-ST/`.
`js/st-bridge.js` gives it what SillyTavern would: `SillyTavern.getContext()`, the chat, events, prompt injection,
`generateRaw` and settings storage. `script.js` and `scripts/*.js` are small stand-ins at the paths where the extension
expects SillyTavern's own files. The phone's requests use your active connection.

Not available here: SillyTavern's Connection Manager profiles (the phone uses the active connection) and image
generation that depends on other SillyTavern extensions.

To pull a newer Phone-ST:
```bash
git subtree pull --prefix=scripts/extensions/third-party/Phone-ST https://github.com/Delidgi-meow/Phone-ST.git main --squash
```
The other phones update the same way:
```bash
git subtree pull --prefix=scripts/extensions/third-party/Destanis-Phone https://github.com/Scripturex/Destanis-Phone.git main --squash
git subtree pull --prefix=scripts/extensions/third-party/Dom-Dungeon-Phone https://github.com/Scripturex/Dom-Dungeon-Phone.git main --squash
git subtree pull --prefix=scripts/extensions/third-party/Hogwarts-Phone https://github.com/Scripturex/Hogwarts-Phone.git main --squash
git subtree pull --prefix=scripts/extensions/third-party/Wizarding-World-Phone https://github.com/Scripturex/Wizarding-World-Phone.git main --squash
```
Then bump `CACHE` in `sw.js`.

## 🍄 Scripture's Grammar Checker
Red squiggles for spelling and blue for grammar in the message box; tap a marked word to fix it. Six themes, on/off,
auto-fix on send and your own word list are in Settings → Extensions. Checking happens on your device; only the
"Ask the AI to proofread" button sends your draft to your active connection. English only.

It lives in `scripts/extensions/third-party/Scriptures-Checker/`, copied from
[Scriptures-Checker](https://github.com/Scripturex/Scriptures-Checker).

## Install on iPhone
Open the site in Safari → Share → **Add to Home Screen**.

## Install on Android
Open the site in Chrome → tap the **Install** banner (or menu **⋮** → **Add to Home screen**).
To build an APK, see [ANDROID.md](ANDROID.md).

## Development
No build step. Serve the folder with any static server, e.g. `python3 -m http.server`.
When you change files, bump `CACHE` in `sw.js`.
Copies of PocketTavern on other sites (forks) compare their `CACHE` number with the original's and show a
"newer version is out" notice on the home screen, so bumping it also tells forks there's an update.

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
