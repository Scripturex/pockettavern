// Wizarding world: Messages becomes Owl Post, the bank Gringotts (money in Galleons), the shop Diagon Alley,
// Twitter the Daily Prophet, Instagram Wizardgram and Tinder Amortentia. One switch in Settings turns it on or off; the apps' data and tags stay the same.
import { getSettings } from './state.js';
import { PHONE_APPS } from './phone-apps.js';

export const wizarding = () => getSettings().wizarding !== false;

export const WIZ_APPS = {
    list: { en: 'Owl Post', icon: 'fa-feather-pointed', descriptionEn: 'Letters by owl, groups and forwards' },
    bank: { en: 'Gringotts', icon: 'fa-building-columns', descriptionEn: 'Your vault: Galleons, payments and debts' },
    tw: { en: 'Daily Prophet', icon: 'fa-newspaper', descriptionEn: 'Wizarding news, gossip columns and posts' },
    ig: { en: 'Wizardgram', icon: 'fa-camera-retro', descriptionEn: 'Photos that move, stories and Direct' },
    tinder: { en: 'Amortentia', icon: 'fa-heart-pulse', descriptionEn: 'Swipe on witches and wizards, matches and owls' },
    knockturn: { en: 'Knockturn Alley', icon: 'fa-skull', descriptionEn: 'Shady shops: cursed objects and restricted ingredients' },
    shop: { en: 'Diagon Alley', icon: 'fa-hat-wizard', descriptionEn: 'Wands, robes, books and sweets, delivered by owl' },
};
const originals = {};
// App Store and dock labels read PHONE_APPS, so swap its entries in place.
export function applyWizardNames() {
    const on = wizarding();
    for (const app of PHONE_APPS) {
        const wiz = WIZ_APPS[app.id];
        if (!wiz) continue;
        if (!originals[app.id]) originals[app.id] = { name: app.name, en: app.en, icon: app.icon, description: app.description, descriptionEn: app.descriptionEn };
        Object.assign(app, on ? { name: wiz.en, en: wiz.en, icon: wiz.icon, description: wiz.descriptionEn, descriptionEn: wiz.descriptionEn } : originals[app.id]);
    }
    document.getElementById('gp-phone')?.classList.toggle('gp-wizarding', on);
}
export const wizName = (id, fallback) => wizarding() && WIZ_APPS[id] ? WIZ_APPS[id].en : fallback;
export const wizIcon = (id, fallback) => wizarding() && WIZ_APPS[id] ? WIZ_APPS[id].icon : fallback;

// Gringotts vault number: stable for a chat, taken from when its account was opened.
export function vaultNumber(bank) {
    const seed = Number(bank?.openingAt) || 713;
    return 100 + (Math.floor(seed / 1000) % 900);
}

// Shops of Diagon Alley (and one down Knockturn Alley). "fa" is the Font Awesome icon for the tile.
export const DIAGON_CATS = [
    { id: 'da_wands', name: 'Wands', fa: 'fa-wand-sparkles', hint: 'Wandmakers on Diagon Alley. Each "store" is a wandmaker; items are individual wands described by wood, core, length and flexibility, plus wand holsters and polish.' },
    { id: 'da_robes', name: 'Robes & Uniform', fa: 'fa-shirt', hint: 'Robe shops: work robes, dress robes, cloaks, pointed hats, dragon-hide gloves, team scarves and jumpers.' },
    { id: 'da_books', name: 'Books & Quills', fa: 'fa-book', hint: 'Bookshops and stationers: spellbooks, reference tomes, novels, quills, ink, parchment, enchanted diaries.' },
    { id: 'da_apothecary', name: 'Apothecary', fa: 'fa-flask', hint: 'Apothecary: potion ingredients (roots, beetle eyes, dragon liver, moonstone), cauldrons of different metals, phials, brass scales, ready-made remedies.' },
    { id: 'da_sweets', name: 'Sweets & Treats', fa: 'fa-candy-cane', hint: 'Wizarding sweet shops and an ice-cream parlour: chocolate frogs with collectible cards, every-flavour beans, fizzing sweets, sundaes.' },
    { id: 'da_pets', name: 'Owls & Pets', fa: 'fa-dove', hint: 'Owl emporium and magical menagerie: owls of different breeds, cats, toads, rats, pygmy puffs, plus cages, owl treats and pet supplies.' },
    { id: 'da_quidditch', name: 'Quidditch Supplies', fa: 'fa-broom', hint: 'Quidditch shop: racing brooms of different models, broom servicing kits, team robes, protective gear, Quidditch balls, team merchandise.' },
    { id: 'da_jokes', name: 'Joke Shop', fa: 'fa-wand-magic-sparkles', hint: 'Wizarding joke shop: pranks, fireworks, fake wands, love potions in pink bottles, skiving sweets, magical gadgets.' },
    { id: 'da_food', name: 'Inns & Food', fa: 'fa-mug-hot', hint: 'Wizarding pubs, inns and cafés: butterbeer, pumpkin juice, hot meals, cakes. A pub may also rent rooms per night.' },
];

// Knockturn Alley is its own app on the phone (shady shops, same shop engine as Diagon Alley).
export const KNOCKTURN_CAT = { id: 'da_knockturn', name: 'Knockturn Alley', fa: 'fa-skull', hint: 'Shady shops down Knockturn Alley: cursed jewellery, dark artefacts, rare and restricted ingredients, second-hand oddities. Ominous descriptions.' };

// What the roleplay model is told so phone messages, money and orders fit the world.
export function wizardingInjectLine() {
    if (!wizarding()) return '';
    return 'WIZARDING WORLD: on this phone Messages is called Owl Post (letters may be delivered by owl), the bank is Gringotts '
        + '(money is in Galleons; 1 Galleon = 17 Sickles = 493 Knuts), the shop is Diagon Alley (orders arrive by owl) and its shady side street Knockturn Alley is a separate app, '
        + 'the dating app (Tinder) is Amortentia, where witches and wizards swipe on each other, '
        + 'Twitter is the Daily Prophet feed (wizarding news, gossip columns and posts by witches and wizards) and Instagram is Wizardgram (a wizarding photo app where the pictures move). '
        + 'The phone owner is a grown witch or wizard with a job, a home and a life of their own; school is behind them. '
        + 'Keep phone texts, bank entries and orders in that world. The phone tags themselves stay exactly the same.';
}
