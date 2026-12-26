# Wizarding World Phone

A magical phone for SillyTavern roleplay as a grown witch or wizard. No school: you have a job, a home, money in Gringotts and a life in the wizarding world. The phone opens beside your chat, and its apps fill themselves in from the story as you play.

Based on [Phone-ST](https://github.com/Delidgi-meow/Phone-ST) by Delidgi1, rebuilt for the wizarding world. Sister of [Hogwarts Phone](https://github.com/Scripturex/Hogwarts-Phone).

## Install

1. In SillyTavern, open **Extensions** (the stacked-blocks icon at the top).
2. Click **Install extension**.
3. Paste this link and click **Install**:

   ```
   https://github.com/Scripturex/Wizarding-World-Phone
   ```

4. Reload the page. A little brass phone appears at the right edge of the screen. Tap it to open the phone, or drag it to move it.

Use only one phone at a time. If you also have Hogwarts Phone or the original Phone-ST installed, turn those off first.

## What's on the phone

**Work and daily life**
- **Ministry Career:** your post, grade and salary, tasks from your boss, memos, and requests for a raise, promotion, transfer or time off.
- **Auror Case Files:** open and closed cases with clues, suspects and your own notes. Mark your prime suspect.
- **St Mungo's:** your medical chart (injuries, curses, illnesses), remedies to take, and appointments by ward.
- **Floo Network:** a list of fireplaces. Fire-call someone or travel there in green flames.

**Home and money**
- **Wizarding Home:** your home, its rooms, protective wards you can raise or lower, and chores (your house-elf can do them).
- **Gringotts:** your bank in Galleons, with the items in your vault.
- **Diagon Alley** and **Knockturn Alley:** shops, with orders delivered by owl.
- **Portkey Travel:** book Portkeys abroad, paid from Gringotts, with tickets you can cancel for half back.

**Social and news**
- **Witch Weekly:** a fresh magazine issue on demand (gossip, fashion, a quiz, your stars) and an agony aunt who answers your letters.
- **Leaky Cauldron:** order drinks and food, rent a room, and read the notice board and see who's at the bar.
- **Daily Prophet** (Twitter) and **Wizardgram** (Instagram, where the photos move).
- **Amortentia:** dating for witches and wizards.

**Magic and fun**
- **Pro Quidditch:** the league table, fixtures, bets paid out to Gringotts, and your club.
- **Spellbook** and **Potions:** spells and recipes, updated live from the story.
- **Creatures:** your pets and a bestiary.
- **Duelling Circuit:** your duel record, rank and rating, the rankings, challenges you send, and your wand.

**Also**
Owl Post (messages) · Phone · Contacts · Events · Browser · Maps · Notes · Calendar · App Store · Settings · Appearance

The dock at the bottom holds Owl Post, Daily Prophet, Gringotts and Floo Network.

You can remove or add apps in the phone's **App Store**. The wizarding names can be turned off in **Settings → Wizarding world**.

## How the story keeps it updated

The phone tells the story AI about each app and asks it to leave small hidden notes when something happens (a new case, a promotion, a curse, a duel, a match result). Those notes fill in the apps. What you do on the phone (fire-calls, bets, challenges, appointments, orders) is passed back to the story so characters can react.

## Themes

Open **Appearance** on the phone:

- **Enchanted:** brass, starlight and parchment.
- **Gryffindor, Slytherin, Ravenclaw, Hufflepuff:** the Enchanted look in house colors with wax-seal app icons, each with its own illustrated background.
- **Gryffindor, Slytherin, Ravenclaw and Hufflepuff Banner:** house crest patterns with shield app icons.
- **Hogwarts Crests:** a parchment pattern of all four crests, with stained-glass icons in the four house colors and gold symbols.
- **Misty Castle:** the castle through the trees, with glowing charm icons.
- **Lantern Alley:** a rainy wizarding street, with the same stained-glass icons as Hogwarts Crests.
- Every picture theme puts each app name on a solid label so it is easy to read.
- **Chat button cases:** in Appearance, dress the chat button in one of 12 phone cases (four house scarves, Owl Letter, Spellbook, Potion Bottle, Wizard Night, Stained Glass, Misty Castle, Lantern Alley, Dragon Scale). Each does a little move when a new message comes in.

App names glow so they stay readable on any background.

## Custom app icons (optional)

Put square 512 × 512 PNGs in the `icons` folder, named like `owl-post.png`, and list their names in `icons/list.json`, for example `["owl-post", "floo"]`. The full list of names is in `custom-icons.js`.

## License

GNU GPL v3, like Phone-ST. See [LICENSE](LICENSE). Fonts: Cinzel and Cormorant Garamond (SIL Open Font License, see `fonts/`).
