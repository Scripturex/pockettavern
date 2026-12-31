// Closet: the wardrobe of the player's witch or wizard.
// Pieces come from you (add by hand), from "Fill closet" (AI, from your persona and the story),
// from Diagon Alley / shop purchases, and from the story itself:
//   <!--tel:closet:{"name":"Emerald silk dress robes","slot":"robes","from":"Twilfitt and Tatting's"}-->
// Stored in chat metadata under "wizcloset".
import { getMeta, saveMeta, isPhoneAppInstalled } from './state.js';
import { generateRaw } from '../../../../script.js';
import { hash32, str, norm, chatMessages, storyName, parseJsonObject, recentStory } from './hogwarts.js';
import { logSocialToChat } from './social.js';

export const CLOSET_APPS = ['closet'];
export const GROWN = false; // grown-up phone: has a lingerie drawer (false on the Hogwarts phone)
export const STANDARD_SLOTS = [
    ['robes', 'Robes & uniform', 'fa-hat-wizard', 'Hang all my robes', 'school or work robes, house uniform pieces, Quidditch robes, work robes for their job'],
    ['top', 'Tops', 'fa-shirt', 'Hang all my shirts', 't-shirts, cropped tops, blouses, shirts, jumpers, knit sweaters, tanks'],
    ['bottom', 'Bottoms', 'fa-person-dress', 'Fold all my bottoms', 'skirts, shorts, pants, jeans, trousers'],
    ['dress', 'Full body', 'fa-person-dress', 'Fill my dress rail', 'everyday dresses, pinafores, rompers, jumpsuits, track suits (no dress robes or gowns)'],
    ['formal', 'Evening & formal wear', 'fa-champagne-glasses', 'Fill my formal wardrobe', 'dress robes, ball gowns, formal suits and tuxedos, velvet and silk evening robes for balls, Ministry galas, weddings and Slug Club dinners'],
    ['outer', 'Outerwear', 'fa-vest', 'Fill my cloak pegs', 'cloaks, travelling cloaks, capes, jackets, coats, cardigans'],
    ['char', "{{char}}'s clothes", 'fa-shirt', "Raid {{char}}'s wardrobe", "{{char}}'s own clothes that {{user}} can borrow, steal and wear: their jumpers, house scarf, shirts, hoodies, Quidditch jersey, robes, matching their style and size from their description"],
    ['merch', 'Band & tour merch', 'fa-guitar', 'Fill my merch drawer', 'band tees, hoodies, beanies and tour merch named after tours with the city or year: wizarding bands (The Weird Sisters, Celestina Warbeck, The Hobgoblins, Kappa Kappa) and, where it fits, real Muggle bands to their taste (e.g. Sleep Token, Pierce the Veil); Quidditch team jerseys and scarves fit here too'],
    ...(GROWN ? [['lingerie', 'Lingerie & sleepwear', 'fa-heart', 'Fill my lingerie drawer', 'bras, knickers, lingerie sets, stockings, slips, nightgowns, silk dressing gowns, pyjamas']]
        : [['sleep', 'Pyjamas & socks', 'fa-moon', 'Fill my pyjama drawer', 'pyjamas, nightshirts, dressing gowns, slippers, cosy and novelty socks']]),
    ['shoes', 'Shoes & boots', 'fa-shoe-prints', 'Fill my shoe rack', 'school shoes, dragonhide boots, heels, trainers, flats, slippers'],
    ['jewel', 'Jewellery box', 'fa-gem', 'Fill my jewellery box', 'necklaces, lockets, rings, bracelets, earrings, brooches, watches, charmed jewellery and matching sets'],
    ['acc', 'Accessories', 'fa-bag-shopping', 'Fill my accessory drawer', 'house scarves, hats, gloves, bags, satchels, belts, hair ribbons and clips, glasses (no jewellery)'],
    ['scent', 'Perfumes', 'fa-spray-can-sparkles', 'Fill my perfume shelf', 'perfumes and colognes, some enchanted (e.g. one that smells like Amortentia to others), each named with its main notes'],
];
export function charName() { try { return str(SillyTavern.getContext().name2, 40); } catch { return ''; } }
/** The character's own description, for {{char}}'s clothes. */
function charCard() {
    try { const ctx = SillyTavern.getContext(), f = ctx.getCharacterCardFields?.() || {}, c = ctx.characters?.[ctx.characterId] || {};
        return str([f.description || c.description, f.personality || c.personality].filter(Boolean).join('\n'), 1800); } catch { return ''; }
}
/** Section text with {{char}} / {{user}} filled in. */
export function slotText(t) { return String(t || '').replace(/\{\{char\}\}/g, charName() || 'Their').replace(/\{\{user\}\}/g, storyName()); }
const JEWEL_RE = /\b(necklace|choker|chain|rings?|bracelet|bangle|anklet|earrings?|studs|hoops|pendant|locket|brooch|piercing|jewel(le)?ry|watch|tiara|diamonds?|pearls?)\b/i;
const SCENT_RE = /\b(perfume|parfum|eau de|cologne|body mist|fragrance|scent)\b/i;
const MERCH_RE = /\b(merch|band tee|tour|weird sisters|celestina|hobgoblins|kappa kappa|jersey|harpies|cannons|tornados|magpies|puddlemere|wasps|sleep token|pierce the veil|bring me the horizon|my chemical romance)\b/i;
const ADULT = 'Everyone involved in anything flirty or sexual is an adult. Anyone under 18 is never part of sexual or flirty content.';
const id8 = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function closetStore() {
    const m = getMeta();
    if (!m.wizcloset || typeof m.wizcloset !== 'object') m.wizcloset = {};
    const c = m.wizcloset;
    if (!Array.isArray(c.items)) c.items = [];
    if (!c.seen || typeof c.seen !== 'object') c.seen = {};
    return c;
}
/** Closet sections in use: the standard set, or the ones the player built ("Build your own"). */
export function closetMode() { return closetStore().mode === 'custom' ? 'custom' : 'standard'; }
export function customSections() { const c = closetStore(); if (!Array.isArray(c.sections)) c.sections = []; return c.sections; }
export function slots() {
    if (closetMode() !== 'custom') return STANDARD_SLOTS;
    return customSections().map((x) => [x.id, x.name, 'fa-shirt', `Fill my ${x.name}`, x.what || x.name]);
}
export function setClosetMode(mode) { closetStore().mode = mode === 'custom' ? 'custom' : 'standard'; saveMeta(); }
export function addSection(name, what = '') {
    name = str(name, 40); if (!name) throw new Error('Name the section.');
    const list = customSections(); if (list.length >= 30) throw new Error('That is a lot of sections already.');
    list.push({ id: 'cs' + id8(), name, what: str(what, 200) }); saveMeta();
}
export function copyStandardSections() { closetStore().sections = STANDARD_SLOTS.map(([id, l, , , what]) => ({ id, name: slotText(l), what: slotText(what) })); saveMeta(); }
export function renameSection(id, name) { const x = customSections().find((s) => s.id === id); if (x && str(name, 40)) { x.name = str(name, 40); saveMeta(); } }
export function removeSection(id) { const c = closetStore(); c.sections = customSections().filter((s) => s.id !== id); saveMeta(); }
/** Empty one section. '_other' = pieces that sit in no current section. */
export function clearSlot(slot) {
    const c = closetStore(), ids = new Set(slots().map((x) => x[0])), before = c.items.length;
    c.items = c.items.filter((x) => (slot === '_other' ? ids.has(x.slot) : x.slot !== slot));
    saveMeta(); return before - c.items.length;
}
export function closet() {
    const c = closetStore();
    if (!c.v2) { for (const x of c.items) { if (x.slot === 'acc' && JEWEL_RE.test(x.name)) x.slot = 'jewel'; if (!STANDARD_SLOTS.some((s) => s[0] === x.slot) && closetMode() !== 'custom') x.slot = closetSlotFor(x.name) || 'acc'; } c.v2 = true; saveMeta(); }
    return c.items;
}
/** Move one piece to another section by hand. */
export function moveCloset(id, slot) {
    closet(); const it = closetStore().items.find((x) => x.id === id);
    if (!it || !slots().some((x) => x[0] === slot)) return null;
    it.slot = slot; saveMeta(); return it;
}
/** Closet → Reorganize: the AI checks every piece, moves the ones in the wrong section and takes out anything that is not clothing. */
export async function reorganizeCloset(onProgress = null) {
    closet(); const all = closetStore().items, sections = slots().map(([id, l, , , what]) => `${id} = ${slotText(l)} (${slotText(what)})`).join('\n');
    let moved = 0, removed = 0;
    for (let i = 0; i < all.length; i += 80) {
        const chunk = all.slice(i, i + 80);
        onProgress?.(`Checking ${Math.min(i + 80, all.length)}/${all.length}…`);
        const obj = await ask(`You are the closet app on ${storyName()}'s phone, tidying the closet. Check each piece and say which section it really belongs in.
SECTIONS:
${sections}
Rules: a piece named as ${charName() || 'the character'}’s belongs in "char". Band, artist or sports merch belongs in "merch". Formal and evening wear belongs in "formal". Anything that is not clothing, shoes, jewellery, accessories or perfume for the player themselves (food, groceries, children's items, household things) gets "none".
PIECES (id: name [current section]):
${chunk.map((x) => `${x.id}: ${x.name} [${x.slot}]`).join('\n')}
List ONLY the pieces that are in the wrong section or are not clothing. Return JSON only: {"moves":[{"id":"","to":"section id or none"}]}`, 1500);
        for (const m of (Array.isArray(obj?.moves) ? obj.moves : [])) {
            const it = all.find((x) => x.id === m?.id); if (!it) continue;
            const to = String(m.to || '').trim().toLowerCase();
            if (to === 'none') { const k = all.indexOf(it); if (k >= 0) { all.splice(k, 1); removed++; } }
            else if (to !== it.slot && slots().some((x) => x[0] === to)) { it.slot = to; moved++; }
        }
        saveMeta();
    }
    return { moved, removed };
}
export function setClosetStyle(slot, text) { const c = closetStore(); c.style = { ...(c.style || {}), [slot]: str(text, 300) }; saveMeta(); }

const SLOT_WORDS = [
    ['formal', /\b(dress robes|evening robes|ball ?gown|evening gown|gala|cocktail dress|tux(edo)?|formal|black.?tie|yule ball)\b|\b(?<!(track|swim|body|cat|jump|sweat|snow) ?)suits?\b/i],
    ['scent', SCENT_RE],
    ['jewel', JEWEL_RE],
    [GROWN ? 'lingerie' : 'sleep', GROWN ? /\b(lingerie|bra|bralette|knickers|panties|thong|stockings|garter|negligee|chemise|slip|nightgown|nightie|pyjamas?|pajamas?|dressing gown|bathrobe)\b/i : /\b(pyjamas?|pajamas?|nightgown|nightie|nightshirt|dressing gown|bathrobe|socks|slipper socks|onesie)\b/i],
    ['robes', /\b(robes?|uniform|school robe|quidditch robes|house robes)\b/i],
    ['shoes', /\b(shoes?|boots?|heels?|sneakers?|trainers?|sandals?|loafers?|slippers?|mary janes|brogues|flats)\b/i],
    ['dress', /\b(dress(es)?|gown|jumpsuit|romper|track ?suit|two.?piece|set)\b/i],
    ['outer', /\b(cloak|cape|coat|jacket|blazer|cardigan|hoodie|parka|trench|shawl|mantle|travelling cloak)\b/i],
    ['bottom', /\b(trousers|jeans|pants|skirt|shorts|leggings|tights|stockings|kilt)\b/i],
    ['acc', /\b(scarf|hat|beanie|beret|gloves?|mittens|necklace|pendant|ring|bracelet|earrings?|brooch|tie|bow|ribbon|headband|tiara|bag|satchel|purse|watch|glasses|locket|hair ?clip|belt|socks|badge|pin)\b/i],
    ['top', /\b(top|blouse|shirt|tee|t-?shirt|jumper|sweater|pullover|vest|tank|camisole|corset|turtleneck|polo|crop)\b/i],
];
const NOT_WEARABLE = /\b(wand|broom|potion|book|quill|parchment|ink|cauldron|owl|toad|cat|sweets?|chocolate|frog|butterbeer|ticket|candle|toy|pet|bread|breads|baguette|loaf|loaves|bagels?|croissants?|muffins?|cakes?|cupcakes?|cookies?|pastr(y|ies)|donuts?|doughnuts?|pies?|sandwich(es)?|groceries|milk|eggs?|cheese|fruit|vegetables?|meal|lunch|dinner|breakfast|cereal|juice|soda|wine|beer|tea|flour|sugar|butter|pasta|rice|meat|chicken|diapers?|formula|wipes|bottle of|crayons?|stroller|crib|furniture|lamp|blanket|pillow|sheets|towels?|dishes|plates?|mugs?|cups?|pans?|pots?|plants?|flowers?|bouquet)\b/i;
const KID_RE = /\b(kids?|kid's|kids'|children'?s?|child'?s|toddlers?|infants?|newborns?|boys'|girls'|youth|daughter'?s?|son's|for my son|baby(?! ?(blue|pink|doll|tee|tees|bump))|babies)\b/i;
/** Which closet section a piece goes in, from its NAME. useHint = a clothing store, so its description may help too. */
export function closetSlotFor(name, hint = '', useHint = false) {
    if (NOT_WEARABLE.test(name) || KID_RE.test(name) || (useHint && KID_RE.test(hint))) return null;
    if (!useHint) hint = '';
    const text = `${name} ${hint}`;
    if (MERCH_RE.test(text) && /\b(tee|t-?shirt|shirt|hoodie|jumper|sweatshirt|long ?sleeve|beanie|cap|hat|scarf|jersey|patch|jacket|merch)\b/i.test(text)) return 'merch';
    const cn = charName(); if (cn && new RegExp(`\\b${cn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[’']s\\b`, 'i').test(text)) return 'char';
    for (const [slot, re] of SLOT_WORDS) if (re.test(name)) return slot;
    if (hint) for (const [slot, re] of SLOT_WORDS) if (re.test(text)) return slot;
    return null;
}
const SHADES = [['black|onyx|ebony', '#111'], ['white|ivory|pearl', '#eee'], ['red|scarlet|crimson|gryffindor', '#8e1b1b'], ['gold|golden|yellow|hufflepuff', '#d4af37'], ['green|emerald|slytherin', '#1f5f3a'], ['blue|navy|ravenclaw|sapphire', '#1f3a6b'], ['silver|grey|gray', '#9aa0a8'], ['pink|rose|blush', '#e88aa8'], ['purple|violet|plum|lilac', '#6b3fa0'], ['brown|tan|camel|tweed', '#7a5636'], ['bronze|copper', '#a8692e']];
const shadeFor = (t) => (SHADES.find(([re]) => new RegExp(`\\b(${re})\\b`, 'i').test(t)) || [])[1] || '#888';

export function addCloset(name, slot, color, from = '') {
    name = str(name, 60); if (!name) throw new Error('Name the piece.');
    const c = closetStore();
    c.items.push({ id: 'cl' + id8(), name, slot: slots().some((x) => x[0] === slot) ? slot : closetSlotFor(name) || 'top', color: /^#[0-9a-f]{3,6}$/i.test(color || '') ? color : shadeFor(name), from: str(from, 60), at: Date.now(), isNew: !!from });
    saveMeta();
}
export function removeCloset(id) { const c = closetStore(); c.items = c.items.filter((x) => x.id !== id); saveMeta(); }
export function clearNew() { let ch = false; for (const x of closet()) if (x.isNew && Date.now() - (x.at || 0) > 5000) { delete x.isNew; ch = true; } if (ch) saveMeta(); }

/** Bought or gifted wearables land here. force = clothes shop, add even if the slot is unclear. */
export function closetFromPurchase(name, { slot = '', hint = '', from = '', force = false } = {}) {
    name = str(name, 60); if (!name || !isPhoneAppInstalled('closet')) return null;
    if (NOT_WEARABLE.test(name) || KID_RE.test(name)) return null;
    const sl = slots().some((x) => x[0] === slot) ? slot : closetSlotFor(name, hint, force) || (force ? 'acc' : null);
    if (sl && closetMode() === 'custom' && !slots().some((x) => x[0] === sl)) { const c = slots(); const hit = c.find((x) => new RegExp(`\\b${sl}`, 'i').test(`${x[1]} ${x[4]}`)); return closetFromPurchase(name, { slot: (hit || c[0])?.[0] || sl, hint, from, force }); }
    if (!sl) return null;
    const c = closetStore();
    if (c.items.some((x) => norm(x.name) === norm(name) && Date.now() - (x.at || 0) < 6e4)) return null;
    const item = { id: 'cl' + id8(), name, slot: sl, color: shadeFor(`${name} ${hint}`), from: str(from, 60), at: Date.now(), isNew: true };
    c.items.push(item); saveMeta();
    return item;
}

export function wearOutfit(ids) {
    const items = closet().filter((x) => ids.includes(x.id));
    if (!items.length) throw new Error('Pick something to wear.');
    const scent = items.find((x) => x.slot === 'scent'), worn = items.filter((x) => x.slot !== 'scent');
    const text = worn.map((x) => x.name).join(', ') + (scent ? `${worn.length ? '; ' : ''}scent of the day: ${scent.name}` : '');
    closetStore().outfit = { items: ids, text, chatLength: chatMessages().length, at: Date.now() };
    saveMeta();
    logSocialToChat(`${storyName()} gets dressed: ${text}. Characters may notice and react to the outfit.`);
}

async function ask(prompt, length) {
    const obj = parseJsonObject(await generateRaw({ prompt, responseLength: length }));
    if (!obj) throw new Error('No answer came back. Try again.');
    return obj;
}
function personaText() {
    try { const ctx = SillyTavern.getContext(), f = ctx.getCharacterCardFields?.() || {}; return { persona: str(f.persona || ctx.powerUserSettings?.persona_description, 1500), scenario: str(f.scenario, 600) }; }
    catch { return { persona: '', scenario: '' }; }
}

export async function styleMe(occasion) {
    const list = closet().map((x) => `${x.id}: ${x.name} (${x.slot})`).join('\n');
    if (!list) throw new Error('Your closet is empty. Tap Fill closet first.');
    const obj = await ask(`You are a stylist charm in a wizarding-world phone. Build ${storyName()} one outfit for "${str(occasion, 80) || 'today'}" using ONLY these closet pieces (at most one perfume as the scent of the day) — closet pieces, and say why in one fun line. Consider the setting and weather in the story.
${list}
RECENT STORY:
${recentStory(8) || '(the story has just started)'}
Return JSON only: {"ids":["piece ids"],"why":"one line"}`, 500);
    const ids = (Array.isArray(obj.ids) ? obj.ids : []).map((x) => str(x, 30)).filter((x) => closet().some((c) => c.id === x));
    if (!ids.length) throw new Error('The charm fizzled. Try again.');
    return { ids, why: str(obj.why, 200) };
}

// ---------- Saved outfits & look books ----------
export function savedOutfits() { const c = closetStore(); if (!Array.isArray(c.saved)) c.saved = []; return c.saved; }
export function saveOutfit(name, ids, note = '') {
    const items = closet().filter((x) => ids.includes(x.id));
    if (!items.length) throw new Error('Pick some pieces first.');
    const list = savedOutfits();
    list.unshift({ id: 'of' + id8(), name: str(name, 60) || `Outfit ${list.length + 1}`, items: items.map((x) => x.id), names: items.map((x) => x.name), note: str(note, 200), at: Date.now() });
    if (list.length > 80) list.length = 80;
    saveMeta(); return list[0];
}
export function removeOutfit(id) { const c = closetStore(); c.saved = savedOutfits().filter((x) => x.id !== id); saveMeta(); }
export function wearSaved(id) {
    const o = savedOutfits().find((x) => x.id === id); if (!o) throw new Error('That outfit is gone.');
    const have = new Set(closet().map((x) => x.id)), ids = o.items.filter((i) => have.has(i));
    wearOutfit(ids); return ids;
}
export function lookbooks() { const c = closetStore(); if (!Array.isArray(c.looks)) c.looks = []; return c.looks; }
export function removeLook(id) { const c = closetStore(); c.looks = lookbooks().filter((x) => x.id !== id); saveMeta(); }
/** Look book: the AI styles new looks from the story, mixing closet pieces with a few new ones. */
export async function generateLookbook(theme = '') {
    const items = closet(), c = closetStore(), { persona } = personaText();
    const list = slots().flatMap(([slot]) => items.filter((x) => x.slot === slot).slice(0, 25)).map((x) => `${x.id}: ${x.name} (${x.slot})`).join('\n');
    const obj = await ask(`You are the Look book in ${storyName()}'s closet app in an ongoing Harry Potter–world roleplay. Style 3 complete outfits ("looks") for what is happening in the story right now and coming up next: the place, plans, weather, mood and who they will see.${str(theme) ? ` Theme the player asked for: "${str(theme, 120)}".` : ''}${str(c.style?._all) ? ` Their overall style: ${str(c.style._all, 300)}.` : ''}
Build each look mostly from their closet pieces (use the ids), and add at most 3 new pieces per look that would finish it (name with colour, slot, hex colour). At most one perfume per look.
PERSONA: ${persona || '(none given)'}
CLOSET:
${list || '(empty)'}
RECENT STORY:
${recentStory(10) || '(the story has just started)'}
${ADULT}
Return JSON only: {"looks":[{"title":"short look name","vibe":"one line on the look and why it fits the story","ids":["closet ids"],"new":[{"name":"","slot":"${slots().map((x) => x[0]).join('|')}","color":"#000000"}]}]}`, 1400);
    const looks = (Array.isArray(obj.looks) ? obj.looks : []).map((l) => {
        const pieces = (Array.isArray(l?.ids) ? l.ids : []).map((i) => items.find((x) => x.id === str(i, 30))).filter(Boolean).map((x) => ({ id: x.id, name: x.name, slot: x.slot, color: x.color }));
        for (const n of (Array.isArray(l?.new) ? l.new : []).slice(0, 3)) { const name = str(n?.name, 60); if (name) pieces.push({ name, slot: slots().some((x) => x[0] === n.slot) ? n.slot : closetSlotFor(name) || 'acc', color: /^#[0-9a-f]{3,6}$/i.test(n.color || '') ? n.color : shadeFor(name), isNew: true }); }
        return { id: 'lk' + id8(), title: str(l?.title, 60) || 'Look', vibe: str(l?.vibe, 200), pieces, theme: str(theme, 120), at: Date.now() };
    }).filter((l) => l.pieces.length);
    if (!looks.length) throw new Error('No looks came back. Try again.');
    const all = lookbooks(); all.unshift(...looks); if (all.length > 30) all.length = 30;
    saveMeta(); return looks.length;
}
function lookIds(l) {
    const c = closetStore(); closet();
    return l.pieces.map((p) => {
        let it = (p.id && c.items.find((x) => x.id === p.id)) || c.items.find((x) => norm(x.name) === norm(p.name));
        if (!it) { it = { id: 'cl' + id8(), name: p.name, slot: p.slot, color: p.color, at: Date.now(), isNew: true, from: 'Look book' }; c.items.push(it); }
        p.id = it.id; delete p.isNew; return it.id;
    });
}
export function wearLook(id) { const l = lookbooks().find((x) => x.id === id); if (!l) throw new Error('That look is gone.'); const ids = lookIds(l); wearOutfit(ids); return ids; }
export function saveLook(id) { const l = lookbooks().find((x) => x.id === id); if (!l) throw new Error('That look is gone.'); const ids = lookIds(l); return saveOutfit(l.title, ids, l.vibe); }

/** Fill closet: the AI builds a wardrobe from your persona and the story, one section at a time. */
export async function fillCloset({ perSlot = 50, onProgress = null, only = '' } = {}) {
    const { persona, scenario } = personaText(), c = closetStore();
    const n = Math.max(5, Math.min(50, Number(perSlot) || 50)), story = recentStory(10) || '(the story has just started)';
    let added = 0, failed = 0;
    const todo = only ? slots().filter((x) => x[0] === only) : slots();
    for (const [i, [slot, label0, , , what]] of todo.entries()) {
        const label = slotText(label0);
        onProgress?.(todo.length > 1 ? `Filling ${label} (${i + 1}/${todo.length})…` : `Filling ${label}…`);
        for (let round = 0, dry = 0; round < 8 && dry < 2; round++) {
        const have = c.items.filter((x) => x.slot === slot).map((x) => x.name);
        const left = n - have.length; if (left <= 0) break;
        const want = Math.min(25, left), before = added;
        if (round) onProgress?.(`Filling ${label} (${have.length}/${n})…`);
        try {
            const obj = await ask(`You are the closet app on ${storyName()}'s phone in an ongoing Harry Potter–world roleplay. List ${want} different pieces for the "${label}" section (${slotText(what)}) of their wardrobe${slot === 'char' ? `. These are ${charName() || 'the character'}’s OWN clothes, not ${storyName()}’s: pick what ${charName() || 'they'} would choose for themselves, in ${charName() || 'their'}’s taste and style, sized for ${charName() || 'their'}’s body and build as the character card below describes, plus anything the story shows ${charName() || 'them'} wearing` : ` that they would really own, matching their persona, style, house, age, job, budget and the era, plus anything the story shows them wearing or buying`}. Mix wizarding and Muggle pieces where it fits, and vary them: everyday, school or work, cozy, going out, special occasion.
Give each a short specific name with the color (e.g. "Emerald silk dress robes") and a hex color.
${slot === 'char' ? `CHARACTER CARD (${charName() || 'character'}): ${charCard() || '(none given)'}\n` : ''}PERSONA: ${persona || '(none given)'}
${scenario ? `SCENARIO: ${scenario}\n` : ''}RECENT STORY:
${story}
${slot !== 'char' && str(c.style?._all) ? `THE PLAYER'S STYLE FOR THEIR WHOLE WARDROBE (follow closely): ${str(c.style._all, 300)}\n` : ''}${str(c.style?.[slot]) ? `STYLE CHOICES FROM THE PLAYER (follow these closely): ${str(c.style[slot], 300)}\n` : ''}Already in this section (do not repeat): ${have.join('; ') || 'nothing'}
${ADULT}
List exactly ${want} items; do not stop early.
Return JSON only: {"items":[{"name":"","color":"#000000"}]}`, Math.min(4000, 500 + want * 60));
            for (const x of (Array.isArray(obj.items) ? obj.items : []).slice(0, want)) {
                const name = str(x?.name, 60);
                if (!name || c.items.some((i2) => norm(i2.name) === norm(name))) continue;
                c.items.push({ id: 'cl' + id8(), name, slot, color: /^#[0-9a-f]{3,6}$/i.test(x.color || '') ? x.color : shadeFor(name), from: 'Filled by AI', at: Date.now(), isNew: true });
                added++;
            }
            saveMeta();
        } catch (e) { failed++; if ((failed >= 3 || todo.length === 1) && !added) throw e; break; }
        if (added === before) dry++;
        }
    }
    saveMeta();
    return added;
}

const TAG_RE = /<!--\s*tel:closet:(\{[\s\S]*?\})\s*-->/gi;
/** New closet tags in the story → pieces in the closet (each tag once). */
export function closetSync(silent = false) {
    if (!isPhoneAppInstalled('closet')) return [];
    const c = closetStore(), out = [];
    chatMessages().forEach((m, i) => {
        const text = String(m?.mes || ''); TAG_RE.lastIndex = 0; let hit;
        while ((hit = TAG_RE.exec(text))) {
            const key = `${hash32(hit[1]).toString(36)}:${m.send_date || i}`;
            if (c.seen[key]) continue; c.seen[key] = true;
            let j = null; try { j = JSON.parse(hit[1]); } catch { continue; }
            const added = closetFromPurchase(j.name, { slot: norm(j.slot), from: j.from, force: true });
            if (added && !silent) out.push({ text: `Added to your closet: ${added.name}`, icon: 'fa-shirt', app: 'closet' });
        }
    });
    const keys = Object.keys(c.seen); if (keys.length > 500) c.seen = Object.fromEntries(keys.slice(-300).map((k) => [k, true]));
    saveMeta();
    return out;
}

export function closetInjectBlock() {
    if (!isPhoneAppInstalled('closet')) return '';
    const c = closetStore(), lines = [`CLOSET: whenever {{user}} buys, is gifted or otherwise gets a piece of clothing, robes, shoes or an accessory in the story, add it: <!--tel:closet:{"name":"short item name with color","slot":"robes|top|bottom|dress|outer|char|merch|${GROWN ? 'lingerie' : 'sleep'}|shoes|jewel|acc|scent","from":"shop or who gave it"}--> (one tag per piece; slot char = something of {{char}}’s that {{user}} takes or borrows; skip things that are not worn).`];
    if (c.outfit && chatMessages().length - c.outfit.chatLength < 40) lines.push(`{{user}} is wearing: ${c.outfit.text}.`);
    return lines.join('\n');
}
