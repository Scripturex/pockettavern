// Virtual Pet (Scripture's Phone) / Magical Pet (wizard phones). One file for all three phones.
// Adopt a pet, look after it, teach it tricks, dress it up, and keep what it finds in an inventory.
// Saved with the chat in getMeta().more.pet. The story can send news and gifts with
// <!--tel:pet:{"event":"what happened","item":"a gift for the pet"}--> (read straight from the chat).
import { store, save, log, pay, money, str, PHONE, userName, charName, has } from './more-apps.js';
import { kit } from './more-apps-ui.js';
import { getMeta } from './state.js';

const WIZ = PHONE !== 'D';
const id8 = () => Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 6);
const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const chatLen = () => { try { return SillyTavern.getContext().chat?.length || 0; } catch { return 0; } };
const cap = (t) => String(t || '').replace(/^./, (c) => c.toUpperCase());

// The hand-drawn art for the original eleven spooky pets (Scripture's Phone only).
let petSvg = null;
if (!WIZ) { try { ({ petSvg } = await import('./pets.js')); } catch { /* emoji art only */ } }

// [id, name, emoji, blurb, food]
const D_PETS = [
    ['bunny', 'Albino Bunny', '🐇', 'Red-eyed and sweet. Bites when ignored.', 'clover'], ['bat', 'Bat', '🦇', 'Sleeps all day, parties all night.', 'mango'],
    ['moth', 'Luna Moth', '🦋', 'Pale green and drawn to every light.', 'moonlight'], ['dragon', 'Tiny Dragon', '🐉', 'Hoards shiny things. Sneezes sparks.', 'gold coin'],
    ['cat', 'Black Cat', '🐈‍⬛', 'Judges you. Loves you. Mostly judges.', 'tuna'], ['raven', 'Raven', '🐦‍⬛', 'Brings you gifts. Some are questionable.', 'shiny button'],
    ['ghost', 'Little Ghost', '👻', 'Floats, giggles, knocks things over.', 'candle smoke'], ['opossum', 'Opossum', '🐀', 'Plays dead when stressed. Screams at night.', 'trash snack'],
    ['tarantula', 'Tarantula', '🕷️', 'Fuzzy, chill, eight legs of love.', 'cricket'], ['axolotl', 'Pale Axolotl', '🦎', 'Always smiling. Regrows anything.', 'bloodworm'],
    ['owl', 'Barn Owl', '🦉', 'Silent flyer. Heart-shaped face.', 'mouse treat'],
    // 50 more
    ['ghostkitten', 'Ghost Kitten', '🐱', 'See-through, purrs like a haunted fridge.', 'phantom milk'], ['skelepup', 'Skeleton Puppy', '🐶', 'All bones, all wiggles. Rattles when happy.', 'bone biscuit'],
    ['pumpkinhog', 'Pumpkin Hedgehog', '🦔', 'Smells like pie. Curls into a little gourd.', 'roasted seeds'], ['frogprince', 'Frog Prince', '🐸', 'Wears a tiny crown. Wants a kiss. Will not turn into a man.', 'fly snack'],
    ['mushroom', 'Mushroom Sprite', '🍄', 'Grows in the dark. Leaves glowing spores everywhere.', 'rainwater'], ['kraken', 'Baby Kraken', '🐙', 'Lives in a teacup. Steals rings.', 'sardine'],
    ['candleslime', 'Candle Slime', '🫧', 'Wobbly and warm. Smells like vanilla.', 'wax drop'], ['mothman', 'Mothman Chick', '🪲', 'Big red eyes. Loves porch lights.', 'lamp glow'],
    ['fennec', 'Fennec Fox', '🦊', 'Huge ears, hears every secret.', 'berries'], ['redpanda', 'Red Panda', '🐾', 'Fluffy tail, falls off things on purpose.', 'bamboo'],
    ['glider', 'Sugar Glider', '🐿️', 'Leaps from your shoulder at 3am.', 'nectar'], ['hamster', 'Hamster', '🐹', 'Stuffs everything in its cheeks, including your earring.', 'sunflower seed'],
    ['ferret', 'Ferret', '🦦', 'War-dances, steals socks, never sleeps.', 'chicken bite'], ['corgi', 'Corgi', '🐕', 'Short legs, big opinions.', 'kibble'],
    ['pug', 'Pug', '🐶', 'Snores, snorts, adores you.', 'peanut butter'], ['sphynx', 'Hairless Cat', '😺', 'Warm as a hot water bottle. Wears sweaters by choice.', 'salmon'],
    ['lop', 'Lop Bunny', '🐰', 'Floppy ears, zoomies at dusk.', 'carrot'], ['guinea', 'Guinea Pig', '🐹', 'Wheeks loudly whenever the fridge opens.', 'cucumber'],
    ['chinchilla', 'Chinchilla', '🐭', 'Softest thing alive. Dust baths only.', 'hay cube'], ['goldfish', 'Goldfish', '🐠', 'Forgets you every 3 seconds, loves you every time.', 'flakes'],
    ['betta', 'Betta Fish', '🐟', 'Dramatic fins, dramatic attitude.', 'brine shrimp'], ['jelly', 'Moon Jellyfish', '🪼', 'Glows softly. Drifts. Vibes.', 'plankton'],
    ['seahorse', 'Seahorse', '🐴', 'Holds your finger with its tail.', 'tiny shrimp'], ['crow', 'Crow', '🐦‍⬛', 'Remembers faces. Holds grudges. Brings coins.', 'peanut'],
    ['magpie', 'Magpie', '🐦', 'Collects glitter and gossip.', 'mealworm'], ['snake', 'Ball Python', '🐍', 'Hugs your arm. Tiny sneeze.', 'mouse treat'],
    ['gecko', 'Leopard Gecko', '🦎', 'Smiles constantly. Licks its own eyes.', 'cricket'], ['beardie', 'Bearded Dragon', '🐲', 'Waves hello. Sunbathes on your laptop.', 'dubia roach'],
    ['chameleon', 'Chameleon', '🦎', 'Changes color with your mood.', 'grasshopper'], ['tortoise', 'Tortoise', '🐢', 'Slow, wise, will outlive you.', 'dandelion'],
    ['lamb', 'Black Lamb', '🐑', 'Fluffy and dark as midnight.', 'oats'], ['piglet', 'Micro Piglet', '🐷', 'Oinks for belly rubs.', 'apple slice'],
    ['duckling', 'Duckling', '🐥', 'Follows you everywhere. Everywhere.', 'peas'], ['goat', 'Baby Goat', '🐐', 'Screams, jumps, eats paper.', 'hay'],
    ['foxkit', 'Fox Kit', '🦊', 'Pounces on shadows.', 'blueberries'], ['raccoon', 'Raccoon', '🦝', 'Washes everything. Opens every lid.', 'grapes'],
    ['skunk', 'Baby Skunk', '🦨', 'Descented, mostly.', 'egg'], ['sloth', 'Sloth', '🦥', 'Hugs you for hours. Moves for no one.', 'hibiscus'],
    ['capybara', 'Capybara', '🐹', 'Everyone’s friend. Unbothered.', 'watermelon'], ['otter', 'Otter', '🦦', 'Holds hands while it sleeps.', 'clam'],
    ['penguin', 'Little Penguin', '🐧', 'Waddles, slides, gives you pebbles.', 'fish'], ['hummingbird', 'Hummingbird', '🐦', 'Never stops. Buzzes when happy.', 'sugar water'],
    ['firefly', 'Firefly Jar', '✨', 'A jar of tiny lights that blink in rhythm.', 'night air'], ['snail', 'Garden Snail', '🐌', 'Leaves sparkly trails on the windowsill.', 'lettuce'],
    ['wolfpup', 'Wolf Pup', '🐺', 'Howls at the moon, cuddles at dawn.', 'meatball'], ['unicorn', 'Tiny Unicorn', '🦄', 'Glitter-maned. Sneezes rainbows.', 'sugar cube'],
    ['ladybug', 'Ladybug', '🐞', 'Lucky. Lands on your finger.', 'aphid'], ['bee', 'Bumblebee', '🐝', 'Round, fuzzy, loves flowers on your hat.', 'pollen'],
    ['parrot', 'Parrot', '🦜', 'Repeats things you should not have said.', 'sunflower seed'], ['lizard', 'Baby Komodo', '🦖', 'Tiny dinosaur energy.', 'egg'],
    ['deer', 'Fawn', '🦌', 'Spotted and shy. Loves the woods at night.', 'acorn'], ['swan', 'Black Swan', '🦢', 'Elegant. Hisses at strangers.', 'grain'],
    ['bear', 'Bear Cub', '🐻', 'Big paws, sweet tooth.', 'honey'], ['koala', 'Koala', '🐨', 'Sleepy little gremlin.', 'eucalyptus'],
];
const W_PETS = [
    ['snowyowl', 'Snowy Owl', '🦉', 'White as fresh snow. Delivers post with dignity.', 'owl treat'], ['barnowl', 'Barn Owl', '🦉', 'Heart-shaped face, silent wings.', 'owl treat'],
    ['tawnyowl', 'Tawny Owl', '🦉', 'Reliable, a little grumpy, very punctual.', 'mouse'], ['eagleowl', 'Eagle Owl', '🦉', 'Huge orange eyes. Carries heavy parcels.', 'mouse'],
    ['scopsowl', 'Scops Owl', '🦉', 'Tiny enough for your pocket. Loves local post.', 'cricket'], ['pygmypuff', 'Pygmy Puff', '🩷', 'A fluffy pink ball that hums and rolls about.', 'bogey-flavoured bean'],
    ['puffskein', 'Puffskein', '🟡', 'Custard-coloured fluff that purrs when cuddled.', 'leftovers'], ['kneazle', 'Kneazle', '🐈', 'Lion-tailed cat that knows who to trust.', 'fish heads'],
    ['halfkneazle', 'Half-Kneazle Cat', '🐱', 'Squashed face, clever, hates rats.', 'tuna'], ['crup', 'Crup', '🐕', 'Forked tail, loyal to wizards, chases Muggles.', 'gnome bites'],
    ['niffler', 'Niffler', '🦡', 'Fluffy black thief of anything shiny.', 'gold coin'], ['bowtruckle', 'Bowtruckle', '🌿', 'A twig with eyes. Guards wand-wood trees.', 'woodlice'],
    ['toad', 'Toad', '🐸', 'Warty, wise, always escaping.', 'fly'], ['natterjack', 'Natterjack Toad', '🐸', 'Sings at night by the lake.', 'beetle'],
    ['fwooper', 'Fwooper', '🐦', 'Bright feathers, very silly song (with a Silencing Charm).', 'seed'], ['jobberknoll', 'Jobberknoll', '🐦', 'Blue-speckled and silent until its last cry.', 'insects'],
    ['augurey', 'Augurey', '🐦‍⬛', 'Thin green-black bird that cries before rain.', 'fairies'], ['diricawl', 'Diricawl', '🦤', 'Plump bird that vanishes and reappears.', 'berries'],
    ['mooncalf', 'Mooncalf', '🐮', 'Huge eyes, dances under the full moon.', 'moon pellets'], ['knarl', 'Knarl', '🦔', 'Hedgehog look-alike that sulks if you leave milk out.', 'beetles'],
    ['firecrab', 'Fire Crab', '🦀', 'Jewelled shell, shoots little flames when startled.', 'cabbage'], ['chizpurfle', 'Chizpurfle', '🐜', 'Teeny crab-like pest that loves magical items.', 'potion drop'],
    ['flobberworm', 'Flobberworm', '🪱', 'Boring, gentle, eats lettuce. Perfect.', 'lettuce'], ['glumbumble', 'Glumbumble', '🐝', 'Grey furry bee that makes melancholy treacle.', 'nettles'],
    ['pixie', 'Cornish Pixie', '🧚', 'Electric blue and very, very naughty.', 'sweets'], ['gnome', 'Garden Gnome', '🧌', 'Potato-headed and cheeky. Mostly tamed.', 'worms'],
    ['plimpy', 'Plimpy', '🐡', 'Round spotted fish with rubbery legs.', 'snails'], ['murtlap', 'Murtlap', '🐀', 'Rat with a sea anemone on its back.', 'crab bits'],
    ['jarvey', 'Jarvey', '🦦', 'Ferret that talks. Mostly rude.', 'gnome'], ['hippogriff', 'Hippogriff Foal', '🦅', 'Bow first. Then cuddles.', 'dead ferret'],
    ['thestral', 'Baby Thestral', '🐴', 'Bony, gentle, only some can see it.', 'raw meat'], ['ridgeback', 'Baby Norwegian Ridgeback', '🐉', 'Hatched from a black egg. Bites. Adorable.', 'brandy and chicken blood'],
    ['welshgreen', 'Baby Welsh Green', '🐲', 'Melodious roar, smells like sheep.', 'mutton'], ['phoenix', 'Phoenix Chick', '🐦‍🔥', 'Bursts into flames now and then. Cries healing tears.', 'warm seeds'],
    ['occamy', 'Occamy Hatchling', '🐍', 'Feathered serpent that grows to fit its space.', 'insects'], ['demiguise', 'Demiguise', '🐒', 'Silky silver hair, turns invisible, sees the future.', 'fruit'],
    ['snidget', 'Golden Snidget', '🟨', 'Tiny golden bird, fast as a Snitch.', 'nectar'], ['unicornfoal', 'Unicorn Foal', '🦄', 'Pure gold coat that turns silver with age.', 'apples'],
    ['mandrake', 'Potted Mandrake', '🌱', 'Only screams a little. Earmuffs included.', 'dragon dung compost'], ['salamander', 'Fire Salamander', '🦎', 'Lives in the hearth. Eats pepper.', 'pepper'],
    ['billywig', 'Billywig', '💙', 'Sapphire blue insect; its sting makes you float.', 'nectar'], ['moke', 'Moke', '🦎', 'Silver-green lizard that shrinks to hide.', 'flies'],
    ['clabbert', 'Clabbert', '🐸', 'Tree-dwelling, its forehead pustule flashes red at danger.', 'caterpillars'], ['streeler', 'Streeler', '🐌', 'Giant snail that changes colour every hour.', 'lettuce'],
    ['pocketferret', 'Pocket Ferret', '🦦', 'Rides in your robe pocket and pops out at the worst moments.', 'jerky'], ['gingercat', 'Bandy-legged Ginger Cat', '🐈', 'Squashed face, clever, can tell when someone is lying.', 'sardines'],
    ['rat', 'Pet Rat', '🐀', 'Sleeps in your pocket. Hopefully just a rat.', 'cheese'], ['ravenw', 'Ravenclaw Raven', '🐦‍⬛', 'Answers riddles with a croak.', 'blueberries'],
    ['badger', 'Hufflepuff Badger', '🦡', 'Loyal, warm, digs up your garden.', 'mushrooms'], ['lionkit', 'Gryffindor Lion Cub', '🦁', 'Brave little roar. Big cuddles.', 'steak'],
];
export const PETS = (WIZ ? W_PETS : D_PETS).map(([id, name, emoji, blurb, food]) => ({ id, name, emoji, blurb, food }));

// Things the pet can wear, play with, sleep on, eat or find. [key, name, emoji, kind, price]
const D_ITEMS = [
    ['bowtie', 'Black bow tie', '🎀', 'outfit', 6], ['hoodie', 'Tiny hoodie', '🧥', 'outfit', 14], ['tutu', 'Pink tutu', '🩰', 'outfit', 12], ['capecloak', 'Vampire cape', '🦇', 'outfit', 15],
    ['sweater', 'Knit sweater', '🧶', 'outfit', 16], ['raincoat', 'Yellow raincoat', '🧥', 'outfit', 13], ['skeleton', 'Skeleton onesie', '💀', 'outfit', 18], ['bandana', 'Plaid bandana', '🧣', 'outfit', 5],
    ['witchhat', 'Witch hat', '🧙', 'hat', 9], ['crown', 'Tiny crown', '👑', 'hat', 20], ['beanie', 'Pom-pom beanie', '🧢', 'hat', 7], ['halo', 'Glow halo', '😇', 'hat', 11], ['devil', 'Devil horns', '😈', 'hat', 8], ['flower', 'Flower crown', '🌸', 'hat', 10],
    ['mouse', 'Catnip mouse', '🐭', 'toy', 4], ['ball', 'Jingle ball', '🔴', 'toy', 3], ['plush', 'Ghost plushie', '👻', 'toy', 9], ['laser', 'Laser pointer', '🔦', 'toy', 6], ['feather', 'Feather wand', '🪶', 'toy', 5], ['skullchew', 'Skull chew toy', '💀', 'toy', 7],
    ['coffinbed', 'Coffin bed', '⚰️', 'bed', 35], ['cloudbed', 'Cloud bed', '☁️', 'bed', 28], ['tent', 'Moon tent', '⛺', 'bed', 30],
    ['cookie', 'Bat cookie', '🍪', 'treat', 2], ['cupcake', 'Mini cupcake', '🧁', 'treat', 3], ['candy', 'Candy corn', '🍬', 'treat', 1],
];
const W_ITEMS = [
    ['robes', 'Tiny school robes', '🥋', 'outfit', 4], ['scarf', 'House scarf', '🧣', 'outfit', 2], ['cloak', 'Invisibility-print cloak', '🧥', 'outfit', 6], ['jumper', 'Hand-knitted jumper with a letter', '🧶', 'outfit', 3],
    ['quidditch', 'Quidditch kit', '🏟️', 'outfit', 5], ['dressrobes', 'Dress robes', '👘', 'outfit', 8], ['wizhat', 'Pointed wizard hat', '🧙', 'hat', 3], ['sortinghat', 'Mini Sorting Hat', '🎩', 'hat', 6],
    ['tiara', 'Goblin-made tiara', '👑', 'hat', 10], ['goggles', 'Flying goggles', '🥽', 'hat', 3], ['earmuffs', 'Herbology earmuffs', '🎧', 'hat', 2],
    ['snitch', 'Practice Snitch', '🟡', 'toy', 4], ['quaffle', 'Mini Quaffle', '🔴', 'toy', 2], ['gobstones', 'Gobstones set', '⚫', 'toy', 2], ['chocofrog', 'Hopping frog toy', '🐸', 'toy', 1], ['feather', 'Phoenix-feather tickler', '🪶', 'toy', 3], ['broom', 'Toy broomstick', '🧹', 'toy', 5],
    ['nest', 'Cosy owl nest', '🪺', 'bed', 6], ['cauldronbed', 'Cauldron bed', '🫕', 'bed', 7], ['cushion', 'Charmed floating cushion', '🛋️', 'bed', 9],
    ['treacle', 'Treacle tart crumbs', '🥧', 'treat', 1], ['bean', 'Every Flavour Bean', '🫘', 'treat', 1], ['cauldroncake', 'Cauldron Cake', '🧁', 'treat', 1],
];
const ITEMS = (WIZ ? W_ITEMS : D_ITEMS).map(([key, name, emoji, kind, price]) => ({ key, name, emoji, kind, price }));
// Found on walks and explores only (some can be sold).
const D_FINDS = [['spoon', 'a bent spoon', '🥄', 1], ['oldkey', 'an old key', '🗝️', 3], ['blackfeather', 'a black feather', '🪶', 1], ['tooth', 'a tooth (whose?)', '🦷', 2], ['rose', 'a dried rose', '🥀', 1], ['moon', 'a tarot card: The Moon', '🌙', 4], ['earring', 'a lost earring', '💎', 8], ['bone', 'a tiny bone', '🦴', 1], ['coin', 'an old coin', '🪙', 5], ['ring', 'a silver ring', '💍', 15], ['crystal', 'an amethyst crystal', '🔮', 6], ['locket', 'a broken locket', '📿', 9]];
const W_FINDS = [['galleon', 'a Galleon', '🪙', 1], ['sickle', 'a handful of Sickles', '🥈', 1], ['frogcard', 'a Chocolate Frog card', '🃏', 1], ['wandwood', 'a sliver of wand wood', '🪵', 2], ['egg', 'a Fwooper egg shell', '🥚', 1], ['feather', 'a phoenix feather', '🪶', 8], ['quill', 'a lost quill', '✒️', 1], ['remembrall', 'a Remembrall', '🔴', 3], ['dungbomb', 'a Dungbomb (unexploded)', '💩', 1], ['ring', 'a goblin-silver ring', '💍', 9], ['vial', 'a stoppered potion vial', '🧪', 3], ['scale', 'a dragon scale', '🐉', 6]];
const FINDS = (WIZ ? W_FINDS : D_FINDS).map(([key, name, emoji, value]) => ({ key, name, emoji, kind: 'treasure', value }));

const TRICKS = WIZ
    ? [['sit', 'Sit', 1], ['paw', 'Shake paws', 1], ['spin', 'Spin', 2], ['fetch', 'Fetch the post', 2], ['bow', 'Bow (like to a hippogriff)', 3], ['hide', 'Hide in your robes', 3], ['levitate', 'Float a feather', 4], ['dance', 'Dance to the Weird Sisters', 5], ['sparkle', 'Make sparks', 6], ['apparate', 'Pop out of sight', 8]]
    : [['sit', 'Sit', 1], ['paw', 'High five', 1], ['spin', 'Spin', 2], ['speak', 'Speak', 2], ['dead', 'Play dead', 3], ['roll', 'Roll over', 3], ['fetch', 'Fetch', 4], ['dance', 'Dance', 5], ['wave', 'Wave hello', 6], ['haunt', 'Spooky haunting pose', 8]];

// ── Saved state ──
export function petStore() {
    const s = store('pet');
    if (!Array.isArray(s.inv)) s.inv = [];
    if (!Array.isArray(s.log)) s.log = [];
    if (!s.seen || typeof s.seen !== 'object') s.seen = {};
    // Bring over a pet adopted in the old Virtual Pet app.
    if (!s.pet && !s.migrated && !WIZ) {
        const old = getMeta().destani?.pet;
        if (old?.kind) {
            s.pet = newPet(old.kind, old.name); s.pet.xp = old.xp || 0; s.pet.born = old.born || Date.now();
            for (const g of old.gifts || []) s.inv.push({ id: 'i' + id8(), key: 'gift', name: g, emoji: '🎁', kind: 'treasure', value: 1, from: 'found' });
            getMeta().destani.pet = null;
        }
        s.migrated = true;
    }
    return s;
}
function newPet(kind, name) {
    const p = PETS.find((x) => x.id === kind) || PETS[0], n = chatLen();
    return { kind: p.id, name: str(name, 24) || p.name, born: Date.now(), bornLen: n, at: { hunger: n, fun: n, clean: n, energy: n }, xp: 0, love: 0, tricks: [], wear: {} };
}
export function petStats(pet = petStore().pet) {
    if (!pet) return null;
    const n = chatLen(), bed = itemByKey(pet.wear?.bed);
    const drop = (k, rate) => clamp(100 - (n - (pet.at?.[k] ?? n)) * rate);
    const st = { hunger: drop('hunger', 4), fun: drop('fun', 3), clean: drop('clean', 2), energy: drop('energy', bed ? 1.6 : 2.5) };
    const avg = (st.hunger + st.fun + st.clean + st.energy) / 4;
    st.level = 1 + Math.floor((pet.xp || 0) / 5);
    st.hearts = Math.min(5, Math.floor((pet.love || 0) / 6));
    st.mood = avg > 75 ? 'thriving' : avg > 50 ? 'happy' : avg > 25 ? 'grumpy' : 'neglected';
    return st;
}
const kindOf = (pet) => PETS.find((x) => x.id === pet.kind) || PETS[0];
function itemByKey(id) { return id ? petStore().inv.find((x) => x.id === id) || null : null; }
function addItem(base, from) { const s = petStore(); const it = { id: 'i' + id8(), key: base.key, name: base.name, emoji: base.emoji, kind: base.kind, value: base.value || Math.max(1, Math.round((base.price || 2) / 2)), from }; s.inv.unshift(it); s.inv = s.inv.slice(0, 120); return it; }
function note(text) { const s = petStore(); s.log.unshift({ text, at: Date.now() }); s.log = s.log.slice(0, 20); }
function wearing(pet) { return ['outfit', 'hat'].map((k) => itemByKey(pet.wear?.[k])).filter(Boolean); }
function refreshLine() {
    const s = petStore(), pet = s.pet;
    if (!pet) { s.line = ''; return; }
    const st = petStats(pet), w = wearing(pet).map((x) => x.name), toy = itemByKey(pet.wear?.toy);
    s.line = `${userName()} has a ${WIZ ? 'magical' : 'virtual'} pet ${kindOf(pet).name.toLowerCase()} named ${pet.name} (${st.mood}${w.length ? `, wearing ${w.join(' and ')}` : ''}${toy ? `, favourite toy: ${toy.name}` : ''}${pet.tricks.length ? `, knows: ${pet.tricks.map((t) => TRICKS.find((x) => x[0] === t)?.[1]).filter(Boolean).join(', ')}` : ''}). `
        + (WIZ ? 'It is a real pet in the wizarding world and can appear in scenes. ' : 'It is only an app. ')
        + `If something happens with ${pet.name} in the story, or someone gives it a gift, add: <!--tel:pet:{"event":"what happened","item":"gift for the pet, if any"}-->`;
}

// ── Actions ──
export function adopt(kind, name) {
    const s = petStore(); s.pet = newPet(kind, name);
    note(`Adopted ${s.pet.name}!`); log(`adopted a ${WIZ ? 'magical' : 'virtual'} pet ${kindOf(s.pet).name.toLowerCase()} named ${s.pet.name}.`);
    refreshLine(); save();
}
export function care(action, arg) {
    const s = petStore(), pet = s.pet; if (!pet) return '';
    const n = chatLen(), k = kindOf(pet), name = pet.name, toy = itemByKey(pet.wear?.toy);
    let line = '', love = 1;
    if (action === 'feed') { pet.at.hunger = n; line = pick([`${name} munches the ${k.food} happily.`, `${name} inhales the ${k.food} and looks at you for more.`, `${name} does a happy dance over the ${k.food}.`]); }
    else if (action === 'treat') {
        const t = s.inv.find((x) => x.id === arg && x.kind === 'treat'); if (!t) throw new Error('That treat is gone.');
        s.inv = s.inv.filter((x) => x !== t); pet.at.hunger = n; love = 3; line = `${name} gobbles the ${t.name.toLowerCase()} ${t.emoji} and gives you the biggest eyes.`;
    }
    else if (action === 'play') { pet.at.fun = n; love = toy ? 2 : 1; line = toy ? pick([`${name} goes wild for the ${toy.name.toLowerCase()} ${toy.emoji}!`, `You toss the ${toy.name.toLowerCase()} and ${name} brings it right back.`]) : pick([`${name} does a little happy wiggle.`, `${name} leans into your hand.`, `${name} makes a tiny contented sound.`]); }
    else if (action === 'bathe') { pet.at.clean = n; line = pick([`${name} is squeaky clean and very offended about it.`, `Bubbles everywhere. ${name} looks fluffy and proud.`, `${name} shakes off and soaks you.`]); }
    else if (action === 'cuddle') { pet.at.fun = Math.max(pet.at.fun, n - 4); love = 3; line = pick([`${name} curls up on your chest and sighs.`, `${name} nuzzles into your neck.`, `You and ${name} have a long, quiet cuddle.`]); }
    else if (action === 'nap') { pet.at.energy = n; const bed = itemByKey(pet.wear?.bed); line = bed ? `${name} naps in the ${bed.name.toLowerCase()} ${bed.emoji}, snoring softly.` : pick([`${name} naps in a sunbeam.`, `${name} falls asleep mid-yawn.`]); }
    else if (action === 'walk') {
        const st = petStats(pet); if (st.energy < 15) throw new Error(`${name} is too sleepy. Let them nap first.`);
        pet.at.energy = Math.min(pet.at.energy + 6, n); pet.at.fun = n; pet.at.clean = Math.max(0, (pet.at.clean ?? n) - 6);
        line = WIZ ? pick([`You and ${name} explore the edge of the Forbidden Forest.`, `${name} sniffs around Diagon Alley.`, `${name} chases a gnome round the garden.`]) : pick([`You and ${name} wander under the moon. Something rustles in the dark.`, `${name} stares at an empty corner for a long time on your night walk.`]);
        if (Math.random() < 0.55) {
            const it = Math.random() < 0.3 ? addItem(pick(ITEMS.filter((x) => x.kind !== 'bed')), 'found') : addItem(pick(FINDS), 'found');
            line = `${name} found something: ${it.name} ${it.emoji}! It's in your inventory.`; love = 2;
        }
    }
    else if (action === 'train') {
        const st = petStats(pet), next = TRICKS.find(([id, , lvl]) => !pet.tricks.includes(id) && st.level >= lvl);
        if (!next) { const locked = TRICKS.find(([id]) => !pet.tricks.includes(id)); throw new Error(locked ? `${name} needs level ${locked[2]} for the next trick.` : `${name} already knows every trick!`); }
        if (Math.random() < 0.6) { pet.tricks.push(next[0]); line = `${name} learned a new trick: ${next[1]}! ⭐`; note(line); love = 2; }
        else line = pick([`${name} tried to ${next[1].toLowerCase()} and fell over. Almost!`, `${name} got distracted. Try again.`]);
    }
    else if (action === 'trick') { const t = TRICKS.find((x) => x[0] === arg); line = t ? `${name} does "${t[1]}" perfectly. You clap.` : ''; }
    else if (action === 'show') {
        const who = charName() || 'them', w = wearing(pet).map((x) => x.name);
        line = `You showed ${name} to ${who}.`; love = 2;
        log(`showed ${who} their pet ${kindOf(pet).name.toLowerCase()} ${name}${w.length ? `, who is wearing ${w.join(' and ')}` : ''}.`);
    }
    else return '';
    pet.xp = (pet.xp || 0) + 1; pet.love = (pet.love || 0) + love;
    refreshLine(); save();
    return line;
}
export function buy(key) {
    const it = ITEMS.find((x) => x.key === key); if (!it) return null;
    if (!has('bank')) throw new Error('You need the Bank app to shop.');
    if (!pay(-it.price, `Pet shop: ${it.name}`, 'развлечения')) throw new Error('The payment did not go through.');
    const got = addItem(it, 'shop'); refreshLine(); save(); return got;
}
export function useItem(id) {
    const s = petStore(), pet = s.pet, it = s.inv.find((x) => x.id === id); if (!pet || !it) return '';
    const slot = it.kind === 'outfit' ? 'outfit' : it.kind === 'hat' ? 'hat' : it.kind === 'toy' ? 'toy' : it.kind === 'bed' ? 'bed' : null; if (!slot) return '';
    pet.wear ||= {};
    if (pet.wear[slot] === id) { delete pet.wear[slot]; refreshLine(); save(); return slot === 'toy' ? 'No favourite toy' : slot === 'bed' ? 'Bed put away' : `${pet.name} took it off`; }
    pet.wear[slot] = id; refreshLine(); save();
    return slot === 'toy' ? `${it.name} is ${pet.name}'s favourite toy` : slot === 'bed' ? `${pet.name} loves the new bed` : `${pet.name} is wearing the ${it.name.toLowerCase()}`;
}
export function sell(id) {
    const s = petStore(), it = s.inv.find((x) => x.id === id); if (!it) return 0;
    for (const k of Object.keys(s.pet?.wear || {})) if (s.pet.wear[k] === id) delete s.pet.wear[k];
    s.inv = s.inv.filter((x) => x !== it); const v = it.value || 1; pay(v, `Sold: ${it.name}`, 'другое'); refreshLine(); save(); return v;
}
export function rename(name) { const s = petStore(); if (s.pet && str(name, 24)) { s.pet.name = str(name, 24); refreshLine(); save(); } }
export function release() { const s = petStore(); if (s.pet) log(`said goodbye to their pet ${s.pet.name}.`); s.pet = null; refreshLine(); save(); }

/** Story news and gifts for the pet, read from the chat. */
function storySync() {
    const s = petStore(), pet = s.pet; if (!pet) return [];
    let chat = []; try { chat = SillyTavern.getContext().chat || []; } catch { /* none */ }
    const out = [], re = /<!--\s*tel:pet:(\{[\s\S]*?\})\s*-->/gi;
    for (let i = pet.bornLen || 0; i < chat.length; i++) {
        const m = chat[i]; if (!m || m.is_user || !/tel:pet:/i.test(m.mes || '')) continue;
        re.lastIndex = 0; let hit;
        while ((hit = re.exec(m.mes)) !== null) {
            let j; try { j = JSON.parse(hit[1]); } catch { continue; }
            const key = `${i}:${hit[1].length}:${hit.index}`;
            out.push({ text: str(j.event || j.note, 240), index: i });
            if (!s.seen[key]) { s.seen[key] = true; const name = str(j.item || j.gift, 60); if (name) { addItem({ key: 'story', name, emoji: '🎁', kind: /hat|crown|bow|cap/i.test(name) ? 'hat' : /toy|ball|plush|mouse|snitch/i.test(name) ? 'toy' : /sweater|jumper|coat|cloak|robe|outfit|scarf|bandana|dress/i.test(name) ? 'outfit' : /treat|snack|cookie|cake/i.test(name) ? 'treat' : 'treasure', value: 2 }, 'story'); note(`A gift for ${pet.name}: ${name}`); save(); } }
        }
    }
    return out.filter((x) => x.text).slice(-3).reverse();
}

// ── Screen ──
const KIND_LABEL = { outfit: 'Outfits', hat: 'Hats', toy: 'Toys', bed: 'Beds', treat: 'Treats', treasure: 'Treasures' };
function art(pet, size) {
    const k = kindOf(pet), w = pet ? wearing(pet) : [];
    const hat = w.find((x) => x.kind === 'hat'), outfit = w.find((x) => x.kind === 'outfit');
    const base = petSvg && D_PETS.slice(0, 11).some((x) => x[0] === k.id) ? petSvg(k.id, size) : `<span style="font-size:${Math.round(size * 0.62)}px;line-height:1">${k.emoji}</span>`;
    return `<span class="gp-pet-art" style="position:relative;display:inline-grid;place-items:center;width:${size}px;height:${size}px">${base}${hat ? `<span style="position:absolute;top:-${Math.round(size * .14)}px;font-size:${Math.round(size * .34)}px">${hat.emoji}</span>` : ''}${outfit ? `<span style="position:absolute;bottom:-${Math.round(size * .04)}px;right:${Math.round(size * .02)}px;font-size:${Math.round(size * .3)}px">${outfit.emoji}</span>` : ''}</span>`;
}
const meter = (label, v, color) => `<div style="display:grid;grid-template-columns:70px 1fr 34px;align-items:center;gap:8px;font-size:12px"><span>${label}</span><span style="height:8px;border-radius:9px;background:#0001;overflow:hidden"><i style="display:block;height:100%;width:${v}%;background:${color};border-radius:9px"></i></span><b>${v}</b></div>`;
const ui = { line: '', pickKind: '', shopKind: 'outfit', sure: '' };

export function screen() {
    const { esc, ic, btn, empty, tabs, tab, toast } = kit;
    const s = petStore();
    const act = {
        pick: (id) => { ui.pickKind = id; },
        'form:adopt': (d) => { adopt(ui.pickKind || PETS[0].id, d.name); ui.line = ''; kit.ui.tab.pet = 'home'; toast('Welcome home!', 'fa-paw'); },
        care: (a, el) => { try { ui.line = care(a, el?.dataset.item); } catch (e) { toast(e.message, 'fa-circle-exclamation'); } },
        trick: (t) => { ui.line = care('trick', t); },
        use: (id) => { const m = useItem(id); if (m) toast(m, 'fa-shirt'); },
        give: (id) => { try { ui.line = care('treat', id); } catch (e) { toast(e.message, 'fa-circle-exclamation'); } },
        sell: (id) => { const v = sell(id); if (v) toast(`Sold for ${money(v)}`, 'fa-coins'); },
        buy: (key) => { try { const it = buy(key); if (it) toast(`Bought ${it.name}`, 'fa-bag-shopping'); } catch (e) { toast(e.message, 'fa-circle-exclamation'); } },
        shopkind: (k) => { ui.shopKind = k; },
        'form:rename': (d) => { rename(d.name); toast('Renamed', 'fa-pen'); },
        release: () => { if (ui.sure !== 'release') { ui.sure = 'release'; return; } ui.sure = ''; ui.line = ''; release(); },
    };
    if (!s.pet) {
        const sel = PETS.find((x) => x.id === ui.pickKind) || PETS[0];
        const body = `<div class="gp-ma-card" style="align-items:center;text-align:center">${art({ kind: sel.id, wear: {} }, 110)}<h3>${esc(sel.name)}</h3><p class="gp-ma-sm">${esc(sel.blurb)}</p>
            <form class="gp-ma-form" data-form="adopt" style="width:100%"><input name="name" maxlength="24" placeholder="Name your ${esc(sel.name.toLowerCase())}"><button class="gp-ma-btn gp-ma-big" type="submit">${ic('fa-heart')} Adopt</button></form></div>
            <div class="gp-ma-h">Choose your ${WIZ ? 'magical pet' : 'pet'} · ${PETS.length}</div>
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${PETS.map((x) => `<button type="button" class="gp-ma-card" data-do="pick" data-arg="${x.id}" style="padding:6px;align-items:center;gap:2px;cursor:pointer;${x.id === sel.id ? 'border-color:var(--a);box-shadow:0 0 0 2px var(--a) inset' : ''}">${art({ kind: x.id, wear: {} }, 44)}<small style="font-size:10px;line-height:1.15;text-align:center">${esc(x.name)}</small></button>`).join('')}</div>`;
        return { title: WIZ ? 'Magical Pet' : 'Virtual Pet', act, body };
    }
    const pet = s.pet, st = petStats(pet), k = kindOf(pet), t = tab('pet', 'home'), news = storySync();
    let body = '';
    if (t === 'home') {
        const treats = s.inv.filter((x) => x.kind === 'treat');
        body = `<div class="gp-ma-card" style="align-items:center;text-align:center;gap:4px">${art(pet, 140)}<h3>${esc(pet.name)}</h3>
            <div class="gp-ma-sm">${esc(k.name)} · Level ${st.level} · ${cap(st.mood)}</div><div style="color:#e11d74">${'♥'.repeat(st.hearts)}<span style="opacity:.25">${'♥'.repeat(5 - st.hearts)}</span></div>
            ${ui.line ? `<p style="margin:4px 0 0"><i>${esc(ui.line)}</i></p>` : ''}</div>
            <div class="gp-ma-card">${meter('Hunger', st.hunger, '#f59e0b')}${meter('Happy', st.fun, '#f472b6')}${meter('Clean', st.clean, '#38bdf8')}${meter('Energy', st.energy, '#a78bfa')}</div>
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${[['feed', 'Feed', 'fa-bowl-food'], ['play', 'Play', 'fa-baseball'], ['cuddle', 'Cuddle', 'fa-heart'], ['bathe', 'Bath', 'fa-bath'], ['nap', 'Nap', 'fa-moon'], ['walk', WIZ ? 'Explore' : 'Walk', WIZ ? 'fa-tree' : 'fa-person-walking'], ['train', 'Train', 'fa-star'], ['show', charName() ? `Show ${charName().split(' ')[0]}` : 'Show off', 'fa-camera']].map(([a, l, i]) => btn('care', `<br><small>${esc(l)}</small>`, i, 'alt', a).replace('class="gp-ma-btn alt"', 'class="gp-ma-btn alt" style="flex-direction:column;min-height:58px;padding:4px;font-size:16px"')).join('')}</div>
            ${treats.length ? `<div class="gp-ma-h">Give a treat</div><div class="gp-ma-btns">${treats.slice(0, 8).map((x) => btn('give', `${x.emoji} ${esc(x.name)}`, '', 'alt', x.id)).join('')}</div>` : ''}
            ${pet.tricks.length ? `<div class="gp-ma-h">Tricks ${esc(pet.name)} knows</div><div class="gp-ma-btns">${pet.tricks.map((id) => { const tr = TRICKS.find((x) => x[0] === id); return tr ? btn('trick', esc(tr[1]), 'fa-star', 'alt', id) : ''; }).join('')}</div>` : ''}
            ${news.map((n) => `<div class="gp-ma-card gp-ma-row"><span class="gp-ma-dot">${ic('fa-paw')}</span><span class="gp-ma-grow">${esc(n.text)}</span></div>`).join('')}
            ${s.log.length ? `<div class="gp-ma-h">Diary</div>${s.log.slice(0, 5).map((l) => `<div class="gp-ma-sm">• ${esc(l.text)}</div>`).join('')}` : ''}`;
    } else if (t === 'items') {
        const groups = Object.keys(KIND_LABEL).map((kind) => [kind, s.inv.filter((x) => x.kind === kind)]).filter(([, l]) => l.length);
        const on = new Set(Object.values(pet.wear || {}));
        body = groups.length ? groups.map(([kind, list]) => `<div class="gp-ma-h">${KIND_LABEL[kind]} · ${list.length}</div>${list.map((x) => `<div class="gp-ma-card gp-ma-row ${on.has(x.id) ? 'on' : ''}"><span class="gp-ma-dot" style="font-size:20px">${x.emoji}</span><div class="gp-ma-grow"><b>${esc(cap(x.name))}</b><div class="gp-ma-sm">${x.from === 'found' ? `${esc(pet.name)} found it` : x.from === 'story' ? 'A gift from the story' : 'From the pet shop'}${on.has(x.id) ? ' · in use' : ''}</div></div>
            <div class="gp-ma-btns">${kind === 'treat' ? btn('give', 'Give', 'fa-cookie-bite', '', x.id) : kind === 'treasure' ? '' : btn('use', on.has(x.id) ? (kind === 'toy' ? 'Unfavourite' : kind === 'bed' ? 'Put away' : 'Take off') : (kind === 'toy' ? 'Favourite' : kind === 'bed' ? 'Use' : 'Wear'), kind === 'toy' ? 'fa-baseball' : kind === 'bed' ? 'fa-bed' : 'fa-shirt', '', x.id)}${btn('sell', `Sell ${money(x.value || 1)}`, '', 'alt', x.id)}</div></div>`).join('')}`).join('')
            : empty('fa-box-open', 'Nothing yet', `Take ${pet.name} for a ${WIZ ? 'explore' : 'walk'} to find things, or buy outfits, hats and toys in the pet shop.`);
    } else if (t === 'shop') {
        const kinds = ['outfit', 'hat', 'toy', 'bed', 'treat'];
        body = `<div class="gp-ma-btns">${kinds.map((kd) => `<button type="button" class="gp-ma-btn ${ui.shopKind === kd ? '' : 'alt'}" data-do="shopkind" data-arg="${kd}">${KIND_LABEL[kd]}</button>`).join('')}</div>
            ${ITEMS.filter((x) => x.kind === ui.shopKind).map((x) => `<div class="gp-ma-card gp-ma-row"><span class="gp-ma-dot" style="font-size:20px">${x.emoji}</span><div class="gp-ma-grow"><b>${esc(x.name)}</b><div class="gp-ma-sm">${s.inv.filter((y) => y.key === x.key).length ? `You have ${s.inv.filter((y) => y.key === x.key).length}` : ''}</div></div>${btn('buy', `Buy ${money(x.price)}`, 'fa-bag-shopping', '', x.key)}</div>`).join('')}`;
    } else {
        body = `<div class="gp-ma-card gp-ma-row">${art(pet, 60)}<div class="gp-ma-grow"><b>${esc(pet.name)}</b><div class="gp-ma-sm">${esc(k.name)} · ${esc(k.blurb)}</div><div class="gp-ma-sm">Favourite food: ${esc(k.food)}</div></div></div>
            <div class="gp-ma-h">Tricks</div><div class="gp-ma-card">${TRICKS.map(([id, n, lvl]) => `<div class="gp-ma-sm">${pet.tricks.includes(id) ? '⭐' : st.level >= lvl ? '○' : '🔒'} ${esc(n)}${pet.tricks.includes(id) ? '' : ` (level ${lvl})`}</div>`).join('')}</div>
            <form class="gp-ma-form" data-form="rename"><label>Rename<input name="name" maxlength="24" placeholder="${esc(pet.name)}"></label><button class="gp-ma-btn" type="submit">${ic('fa-pen')} Rename</button></form>
            ${btn('release', ui.sure === 'release' ? 'Tap again to say goodbye' : 'Say goodbye', 'fa-heart-crack', 'bad gp-ma-big')}`;
    }
    return { title: pet.name, tabs: tabs('pet', [['home', 'Home'], ['items', `Inventory${s.inv.length ? ` (${s.inv.length})` : ''}`], ['shop', 'Pet shop'], ['about', 'About']]), act, body };
}
