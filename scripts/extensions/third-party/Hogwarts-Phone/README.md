# Hogwarts Phone

A magical phone for SillyTavern roleplay at Hogwarts. It opens beside your chat, and its apps fill themselves in from the story as you play.

Based on [Phone-ST](https://github.com/Delidgi-meow/Phone-ST) by Delidgi1, rebuilt for the wizarding world.

## Install

1. In SillyTavern, open **Extensions** (the stacked-blocks icon at the top).
2. Click **Install extension**.
3. Paste this link and click **Install**:

   ```
   https://github.com/Scripturex/Hogwarts-Phone
   ```

4. Reload the page. A little brass phone appears at the right edge of the screen. Tap it to open the phone, or drag it to move it.

If you also have the original Phone-ST extension installed, turn it off. The two can't run at the same time.

## What's on the phone

**Hogwarts life**
House (points, matches, house chat, gossip and house stats) · Spellbook · Potions · Invitations · Timetable · Report Card · Sorting Quiz · Clubs · Hogsmeade · Dances · Love Letters · Wand · Patronus · Greenhouse · Divination · Creatures · Frog Cards · Quidditch · Ministry

**Wizarding versions of everyday apps**
Owl Post (messages) · Gringotts (bank in Galleons, with items in your vault) · Diagon Alley (shop) · Knockturn Alley (shady shops) · Daily Prophet (Twitter) · Wizardgram (Instagram) · Amortentia (dating)

**Also**
Phone · Contacts · Events · Browser · Maps · Notes · Calendar · App Store · Settings · Appearance

The dock at the bottom holds House, Daily Prophet, Gringotts and Report Card.

**Frog Cards:** you get Chocolate Frogs only in the story (the train trolley, the sweet shop, gifts), then open them on the phone. Cards come in five rarities: Common (gray), Uncommon (green), Rare (blue), Epic (purple) and Legendary (gold). The Collectors' Market sells a few cards at collector prices, paid from your Gringotts vault, and buys your spares.

You can remove or add apps in the phone's **App Store**. The wizarding names can be turned off in **Settings → Wizarding world**.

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

App names glow in the theme's color so they stay readable on any background.

## Custom app icons (optional)

Put square 512 × 512 PNGs in the `icons` folder, named like `owl-post.png`, and list their names in `icons/list.json`, for example `["owl-post", "wand"]`. The full list of names is in `custom-icons.js`.

## License

GNU GPL v3, like Phone-ST. See [LICENSE](LICENSE). Fonts: Cinzel and Cormorant Garamond (SIL Open Font License, see `fonts/`).
