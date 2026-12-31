// Hogwarts apps, part 3: Wand, Patronus, Greenhouse, Divination, Magical Creatures,
// Chocolate Frog Cards, Quidditch and Ministry Alerts. Same idea as hogwarts.js: the story writes hidden tags,
// everything it establishes is rebuilt from the chat, and only what the player does in the phone is stored.
//   <!--tel:wand:{...}-->  <!--tel:patronus:{...}-->  <!--tel:animagus:{...}-->  <!--tel:plant:{...}-->
//   <!--tel:prophecy:{...}-->  <!--tel:creature:{...}-->  <!--tel:frog:{...}-->  <!--tel:frogcard:{...}-->
//   <!--tel:quidditch:{...}-->  <!--tel:ministry:{...}-->
import { saveMeta, getPhoneMessageText, stripThink, isPhoneAppInstalled } from './state.js';
import { generateRaw } from '../../../../script.js';
import { wizarding } from './wizarding.js';
import { hogStore, hogState, hash32, safeJson, str, norm, chatMessages, storyName, parseJsonObject, recentStory } from './hogwarts.js';

import { PHONE } from './more-list.js';
import { gardenLine } from './garden.js';
export const WORLD_APPS = ['wand', 'patronus', 'greenhouse', 'divination', 'creatures', 'frogcards', 'quidditch', 'ministry'];
const WORLD_ON = ['creatures', 'quidditch', 'duelling', 'career', 'bank', 'patronus', 'greenhouse', 'divination', 'frogcards', 'ministry'];
// Ministry notices go to the Ministry Notices app, or to Ministry Career when that one is removed.
const ministryApp = () => isPhoneAppInstalled('ministry') ? 'ministry' : 'career';
const KINDS = 'wand|patronus|animagus|plant|prophecy|creature|frogcard|frog|quidditch|ministry|vault|dream';
const TAG_RE = new RegExp(`<!--\\s*tel:(${KINDS}):(\\{[\\s\\S]*?\\})\\s*-->`, 'gi');
const FRESH = 6; // player actions this many messages old or newer are mentioned to the model

export function worldStore() {
    const h = hogStore();
    if (!h.world || typeof h.world !== 'object') h.world = {};
    const w = h.world;
    if (!w.wand || typeof w.wand !== 'object') w.wand = {};
    if (typeof w.memory !== 'string') w.memory = '';
    if (!w.care || typeof w.care !== 'object') w.care = {};
    if (!Array.isArray(w.readings)) w.readings = [];
    if (!w.fulfilled || typeof w.fulfilled !== 'object') w.fulfilled = {};
    if (!w.petCare || typeof w.petCare !== 'object') w.petCare = {};
    if (!w.cards || typeof w.cards !== 'object') w.cards = {};
    if (typeof w.opened !== 'number') w.opened = 0;
    // Frogs used to come with 3 free ones; now every frog comes from the story.
    if (typeof w.starter === 'number' && w.starter > 0) { w.opened = Math.max(0, (w.opened || 0) - w.starter); w.starter = 0; }
    if (!w.sold || typeof w.sold !== 'object') w.sold = {};
    if (!Array.isArray(w.trades)) w.trades = [];
    if (!Array.isArray(w.vaultAdded)) w.vaultAdded = [];            // items the player put in the vault themselves
    if (!w.vaultRemoved || typeof w.vaultRemoved !== 'object') w.vaultRemoved = {}; // item key -> stamp
    if (!w.read || typeof w.read !== 'object') w.read = {};
    if (!w.team || typeof w.team !== 'object') w.team = {};
    return w;
}
const fresh = (x) => x && chatMessages().length - (x.chatLength || 0) <= FRESH;
const stamp = () => ({ at: Date.now(), chatLength: chatMessages().length });

// ---------- story state ----------
export const PLANT_STAGES = ['seed', 'sprout', 'growing', 'flowering', 'harvested'];
export const PATRONUS_STAGES = ['none', 'wisp', 'partial', 'corporeal'];
export const ANIMAGUS_STAGES = ['started', 'mandrake leaf', 'potion', 'transformed', 'registered'];

export function worldState() {
    const w = {
        wand: { history: [] }, patronus: { form: '', status: 'none', memories: [], attempts: 0 }, animagus: { form: '', stage: '', notes: [] },
        plants: new Map(), prophecies: [], dreams: [], creatures: new Map(), frogsGiven: 0, storyCards: [],
        fixtures: new Map(), team: {}, stats: {}, statLog: [], ministry: [], keys: [], vault: new Map(),
    };
    const chat = chatMessages();
    for (let i = 0; i < chat.length; i++) {
        const msg = chat[i];
        if (!msg || msg.is_user) continue;
        const raw = getPhoneMessageText(msg, i);
        if (!raw || !new RegExp(`tel:(${KINDS})`, 'i').test(raw)) continue;
        const text = stripThink(raw);
        const occ = {};
        TAG_RE.lastIndex = 0;
        let hit;
        while ((hit = TAG_RE.exec(text)) !== null) {
            const kind = hit[1].toLowerCase();
            const j = safeJson(hit[2]);
            if (!j || typeof j !== 'object') continue;
            const base = `${kind}:${hash32(hit[2])}:${String(msg.send_date || i)}`;
            const n = occ[base] = (occ[base] || 0) + 1;
            const key = `${base}#${n}`;
            w.keys.push({ key, kind, j, index: i });
            applyWorld(w, kind, j, key, i);
        }
    }
    // What the player filled in themselves fills the gaps the story left.
    const store = worldStore();
    for (const f of ['wood', 'core', 'length', 'flexibility', 'maker']) if (!w.wand[f] && store.wand[f]) w.wand[f] = store.wand[f];
    for (const p of w.prophecies) if (store.fulfilled[p.id]) p.fulfilled = true;
    for (const r of store.readings) if (store.fulfilled[r.id]) r.fulfilled = true;
    if (!w.team.role && store.team.role) w.team.role = store.team.role;
    if (!w.team.name && store.team.name) w.team.name = store.team.name;
    return w;
}

function applyWorld(w, kind, j, key, at) {
    // Dreams {{user}} wakes up from go into the dream diary in Divination.
    if (kind === 'dream') { const text = str(j.text || j.dream, 1200); if (text) w.dreams.push({ id: key, title: str(j.title, 60) || text.slice(0, 40), text, mood: str(j.mood, 20) || 'strange', at }); return; }
    if (kind === 'wand') {
        for (const f of ['wood', 'core', 'length', 'flexibility', 'maker']) if (str(j[f])) w.wand[f] = str(j[f], 80);
        const ev = norm(j.event || j.status);
        if (ev || str(j.note)) w.wand.history.push({ event: ev || 'note', note: str(j.note, 240), index: at });
        if (ev === 'broken') w.wand.broken = true;
        if (ev === 'repaired' || ev === 'replaced' || ev === 'chosen') w.wand.broken = false;
        return;
    }
    if (kind === 'patronus') {
        if (str(j.form)) w.patronus.form = str(j.form, 60);
        const st = norm(j.status || j.stage);
        if (PATRONUS_STAGES.includes(st)) w.patronus.status = st;
        if (str(j.memory)) w.patronus.memories.push(str(j.memory, 240));
        if (j.cast || j.attempt) w.patronus.attempts += 1;
        return;
    }
    if (kind === 'animagus') {
        if (str(j.form)) w.animagus.form = str(j.form, 60);
        const st = norm(j.stage || j.status);
        if (ANIMAGUS_STAGES.includes(st)) w.animagus.stage = st;
        if (str(j.note)) w.animagus.notes.push(str(j.note, 240));
        return;
    }
    if (kind === 'plant') {
        const name = str(j.name, 60);
        if (!name) return;
        const id = norm(name);
        const p = w.plants.get(id) || { id, name, stage: 'seed', care: '', note: '', where: '', danger: '', history: [], firstAt: at };
        const st = norm(j.stage || j.status);
        if ([...PLANT_STAGES, 'dead', 'wilting'].includes(st)) p.stage = st;
        if (str(j.care || j.needs)) p.care = str(j.care || j.needs, 160);
        if (str(j.greenhouse || j.where)) p.where = str(j.greenhouse || j.where, 60);
        if (str(j.danger)) p.danger = str(j.danger, 60);
        if (str(j.note)) { p.note = str(j.note, 240); p.history.push({ note: p.note, stage: p.stage, index: at }); }
        p.index = at;
        w.plants.set(id, p);
        return;
    }
    if (kind === 'prophecy') {
        const text = str(j.text, 600);
        if (!text) return;
        const id = 'pro' + hash32(norm(text).slice(0, 80));
        const old = w.prophecies.find((p) => p.id === id);
        if (old) { if (j.fulfilled) old.fulfilled = true; return; }
        w.prophecies.push({ id, by: str(j.by, 60), text, kind: str(j.kind, 40) || 'prophecy', fulfilled: !!j.fulfilled, index: at });
        return;
    }
    if (kind === 'creature') {
        const name = str(j.name, 60);
        if (!name) return;
        const id = norm(name);
        const c = w.creatures.get(id) || { id, name, kind: '', danger: '', where: '', note: '', pet: false, petName: '', bond: '', notes: [], index: at };
        for (const [f, n] of [['kind', 60], ['where', 80], ['bond', 60]]) if (str(j[f])) c[f] = str(j[f], n);
        if (str(j.danger)) c.danger = str(j.danger, 5).toUpperCase().replace(/[^X]/g, '') || c.danger;
        if (j.pet === true) c.pet = true;
        if (j.pet === false) c.pet = false;
        if (str(j.petName || j.nickname)) c.petName = str(j.petName || j.nickname, 40);
        if (str(j.note)) { c.note = str(j.note, 240); c.notes.push(c.note); }
        w.creatures.set(id, c);
        return;
    }
    if (kind === 'vault') {
        const name = str(j.item || j.name, 80);
        if (!name) return;
        const id = 'v:' + norm(name);
        const qty = Math.trunc(Number(j.qty ?? 1)) || 1;
        if (/^(remove|take|taken|withdraw|withdrawn|sold|lost|used)$/i.test(str(j.action))) {
            const cur = w.vault.get(id);
            if (cur) { cur.qty -= qty; if (cur.qty <= 0) w.vault.delete(id); }
            return;
        }
        const cur = w.vault.get(id) || { id, name, qty: 0, note: '', index: at };
        cur.qty += Math.max(1, qty);
        if (str(j.note)) cur.note = str(j.note, 160);
        w.vault.set(id, cur);
        return;
    }
    if (kind === 'frog') {
        const q = Math.trunc(Number(j.qty ?? j.amount ?? 1));
        if (Number.isFinite(q) && q > 0 && q < 100) w.frogsGiven += q;
        return;
    }
    if (kind === 'frogcard') {
        const name = str(j.name, 60);
        if (name) w.storyCards.push({ name, note: str(j.note || j.text, 200), index: at, key });
        return;
    }
    if (kind === 'quidditch') {
        if (str(j.role) || str(j.team)) {
            if (str(j.role)) w.team.role = str(j.role, 30);
            if (str(j.team)) w.team.name = str(j.team, 60);
        }
        if (str(j.broom)) w.team.broom = str(j.broom, 60);
        if (str(j.captain)) w.team.captain = str(j.captain, 60);
        const match = str(j.match, 80);
        if (match) {
            const id = norm(match);
            const f = w.fixtures.get(id) || { id, match, when: '', status: 'upcoming', result: '', index: at };
            if (str(j.when)) f.when = str(j.when, 60);
            if (str(j.status)) f.status = norm(j.status).slice(0, 20);
            if (str(j.result)) { f.result = str(j.result, 120); f.status = 'played'; }
            f.index = at;
            w.fixtures.set(id, f);
        }
        const stat = norm(j.stat);
        if (stat) {
            const n = Math.trunc(Number(j.qty ?? 1)) || 1;
            w.stats[stat] = (w.stats[stat] || 0) + n;
            w.statLog.push({ stat, n, note: str(j.note, 160), match, index: at });
        }
        return;
    }
    if (kind === 'ministry') {
        const title = str(j.title, 120);
        const text = str(j.text, 800);
        if (!title && !text) return;
        const level = ['info', 'warning', 'urgent'].includes(norm(j.level)) ? norm(j.level) : 'info';
        w.ministry.push({ id: 'min' + hash32(title + '|' + text) + '_' + at, title: title || 'Notice', text, level, from: str(j.from, 80) || 'Ministry of Magic', ref: str(j.ref || j.decree, 40), index: at, key });
    }
}

// ---------- wand ----------
export const WAND_CORES = [
    [/phoenix/i, 'Phoenix feather: rare and choosy, capable of the greatest range of magic, slow to trust.'],
    [/dragon/i, 'Dragon heartstring: powerful, quick to learn and flamboyant in spellwork; can be temperamental.'],
    [/unicorn/i, 'Unicorn hair: steady and faithful, the hardest to turn to dark magic, rarely misbehaves.'],
];
// Choices for the wand form (anything the story sets that isn't listed is kept as its own choice).
const inches = [];
for (let q = 36; q <= 58; q++) inches.push(`${Math.floor(q / 4)}${['', '¼', '½', '¾'][q % 4]} inches`);
export const WAND_OPTIONS = {
    wood: ['Acacia', 'Alder', 'Apple', 'Ash', 'Aspen', 'Beech', 'Blackthorn', 'Black walnut', 'Cedar', 'Cherry', 'Chestnut', 'Cypress', 'Dogwood', 'Ebony', 'Elder', 'Elm', 'English oak', 'Fir', 'Hawthorn', 'Hazel', 'Holly', 'Hornbeam', 'Larch', 'Laurel', 'Maple', 'Pear', 'Pine', 'Poplar', 'Red oak', 'Redwood', 'Rowan', 'Silver lime', 'Spruce', 'Sycamore', 'Vine', 'Walnut', 'Willow', 'Yew'],
    core: ['Phoenix feather', 'Dragon heartstring', 'Unicorn hair', 'Thestral tail hair', 'Veela hair', 'Kelpie hair', 'Thunderbird tail feather', 'Jackalope antler', 'Snallygaster heartstring', 'Wampus cat hair', 'Horned serpent horn', 'Coral'],
    length: inches,
    flexibility: ['Unyielding', 'Rigid', 'Solid', 'Slightly yielding', 'Reasonably supple', 'Fairly bendy', 'Supple', 'Quite flexible', 'Pliant', 'Swishy', 'Whippy', 'Very flexible'],
    maker: ['Unknown', 'Hogsmeade wandmaker', 'Diagon Alley wandmaker', 'A family heirloom', 'A wandmaker abroad', 'Second-hand shop', 'Made by a relative'],
};
export function saveWand(fields) {
    const store = worldStore();
    store.wand = Object.fromEntries(['wood', 'core', 'length', 'flexibility', 'maker'].map((f) => [f, str(fields[f], 80)]));
    saveMeta();
}

// ---------- patronus ----------
export function saveMemory(text) { worldStore().memory = str(text, 300); worldStore().memoryAt = stamp(); saveMeta(); }

// ---------- greenhouse ----------
export const CARE_ACTIONS = [['water', 'fa-droplet', 'Water'], ['feed', 'fa-seedling', 'Feed'], ['sing', 'fa-music', 'Sing to it'], ['prune', 'fa-scissors', 'Prune']];
export function careForPlant(id, action) { worldStore().care[id] = { action, ...stamp() }; saveMeta(); }

// ---------- divination ----------
export const DIVINATION_METHODS = [['tea leaves', 'fa-mug-hot', 'Tea leaves'], ['crystal ball', 'fa-circle', 'Crystal ball'], ['cards', 'fa-diamond', 'Cards'], ['stars', 'fa-star', 'The stars']];
export async function readFortune(method, daily = false) {
    const s = hogState();
    const me = storyName();
    const who = PHONE === 'W' ? `a dreamy, dramatic seer who reads fortunes in a little parlour off Diagon Alley` : `a dreamy, dramatic Divination teacher at a school of witchcraft and wizardry`;
    const prompt = `You are ${who}, reading ${me}'s ${method} in an ongoing roleplay.${daily ? ` This is ${me}'s divination for today: what today holds (love, work, money, luck, a warning), drawn from the story.` : ''}
${s.house ? me + ' is in ' + s.house + '.' : ''}
RECENT STORY:
${recentStory(10) || '(the story has just started)'}

Give a short, cryptic reading (2-3 sentences) that names 1-3 symbols or signs you see and hints at something that could happen to ${me} soon, drawn from the story's threads. Mysterious and open to interpretation, never certain. Sometimes ominous, sometimes hopeful.
Return JSON only: {"symbols":["symbol"],"reading":"the reading"}`;
    const raw = await generateRaw({ prompt, responseLength: 400 });
    const obj = parseJsonObject(raw);
    const reading = str(obj?.reading, 600) || str(String(raw || '').replace(/[{}"]/g, ''), 400);
    if (!reading) throw new Error('The mists are cloudy. Try again.');
    const store = worldStore();
    const item = { id: 'rd' + Date.now().toString(36), method, symbols: (Array.isArray(obj?.symbols) ? obj.symbols : []).map((x) => str(x, 40)).filter(Boolean).slice(0, 3), text: reading, ...stamp() };
    if (daily) item.daily = new Date().toDateString();
    store.readings.push(item);
    if (store.readings.length > 60) store.readings.splice(0, store.readings.length - 60);
    saveMeta();
    return item;
}
export function markFulfilled(id, on) { const st = worldStore(); if (on) st.fulfilled[id] = true; else delete st.fulfilled[id]; saveMeta(); }

// ---------- creatures ----------
export const DANGER = { X: 'Boring', XX: 'Harmless', XXX: 'Handle with care', XXXX: 'Dangerous', XXXXX: 'Deadly' };
export const PET_ACTIONS = [['feed', 'fa-bone', 'Feed'], ['pet', 'fa-hand', 'Pet'], ['play', 'fa-baseball', 'Play'], ['groom', 'fa-broom', 'Groom']];
export function careForPet(id, action) { worldStore().petCare[id] = { action, ...stamp() }; saveMeta(); }

// ---------- chocolate frog cards ----------
// Rarity tiers, from the gray commons to the gold legends. Weights are per card, so a Legendary is a real find.
export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
const RARITY_WEIGHT = { Common: 30, Uncommon: 14, Rare: 6, Epic: 2.5, Legendary: 0.7 };
const MARKET_WEIGHT = { Common: 20, Uncommon: 14, Rare: 9, Epic: 4, Legendary: 1.2 };
const RARITY_PRICE = { Common: 8, Uncommon: 25, Rare: 75, Epic: 250, Legendary: 900 }; // in Galleons
export const FROG_CARDS = [
    ['Merlin', 'Legendary', 'Medieval wizard and adviser to a king; the most famous wizard of all.'],
    ['Morgan le Fay', 'Legendary', 'Enchantress of Avalon and a gifted healer.'],
    ['Circe', 'Legendary', 'Island sorceress who turned unwelcome sailors into pigs.'],
    ['Hecate', 'Legendary', 'Ancient witch-goddess of crossroads, keys and the moon.'],
    ['Baba Yaga', 'Epic', 'Forest witch whose hut walks on chicken legs.'],
    ['Nicolas Flamel', 'Epic', 'Alchemist said to have made the Philosopher’s Stone.'],
    ['Paracelsus', 'Epic', 'Alchemist and healer who argued every poison is a matter of dose.'],
    ['Cornelius Agrippa', 'Rare', 'Scholar of the occult who wrote books Muggles feared.'],
    ['Ptolemy', 'Rare', 'Astronomer who charted the heavens for centuries of seers.'],
    ['Mirela Crowe', 'Rare', 'Seer who foretold the Great Fog of 1612.'],
    ['Cassius Thorne', 'Rare', 'Duelling champion who never lost a bout.'],
    ['Silas Underbough', 'Rare', 'Negotiated a famous peace between wizards and goblins.'],
    ['Ottoline Vane', 'Uncommon', 'First witch to fly across the Atlantic by broom.'],
    ['Tobias Ashgrove', 'Uncommon', 'Seeker who caught the Snitch in three and a half seconds.'],
    ['Wenona Silverbirch', 'Uncommon', 'Healer who found the cure for moon-measles.'],
    ['Ezekiel Brimble', 'Uncommon', 'Wandmaker famous for moon-silver cores.'],
    ['Augustin Merrow', 'Uncommon', 'Befriended the merpeople and wrote the first merrow grammar.'],
    ['Hester Lark', 'Uncommon', 'Mapped the first owl-post routes across Europe.'],
    ['Elspeth Hawkmoor', 'Common', 'Invented the self-stirring cauldron in 1703.'],
    ['Bartholomew Quillfeather', 'Common', 'Compiled a dictionary of ten thousand jinxes.'],
    ['Ignatius Bramblewood', 'Common', 'Herbologist who calmed the Screaming Yew.'],
    ['Imelda Fairweather', 'Common', 'Created the charm that makes rain fall upwards.'],
    ['Rosalind Gale', 'Common', 'Potioneer behind the Draught of Lasting Calm.'],
    ['Philippa Thistlewood', 'Common', 'Champion of Gobstones for eleven years running.'],
    ['Dunstan Pebblesworth', 'Common', 'Invented the map that folds itself back up.'],
    ['Marigold Fenwick', 'Common', 'Bred the first singing teapot roses.'],
    ['Osric Mudge', 'Common', 'Wrote the standard guide to de-gnoming a garden.'],
    ['Lettice Quill', 'Common', 'Invented the quill that never blots.'],
    ['Godfrey Penhallow', 'Common', 'Held the record for the longest-burning candle charm.'],
    ['Agatha Wimbleby', 'Common', 'First to teach owls to deliver to moving trains.'],
].map(([name, rarity, text]) => ({ name, rarity, text, price: RARITY_PRICE[rarity] }));
const cardByName = (name) => FROG_CARDS.find((c) => norm(c.name) === norm(name));
export const rarityOf = (name, fallback = 'Rare') => cardByName(name)?.rarity || (RARITIES.includes(fallback) ? fallback : 'Rare');
/** Frogs come only from the story (bought on the train, at the sweet shop, as gifts). */
export function frogsLeft(w) { const st = worldStore(); return Math.max(0, w.frogsGiven - st.opened); }
/** Open one frog. Sometimes it hops away before you get the card. */
export function openFrog(w) {
    const st = worldStore();
    if (frogsLeft(w) <= 0) return null;
    st.opened += 1;
    if (Math.random() < 0.12) { saveMeta(); return { escaped: true }; }
    const total = FROG_CARDS.reduce((n, c) => n + RARITY_WEIGHT[c.rarity], 0);
    let r = Math.random() * total;
    const card = FROG_CARDS.find((c) => (r -= RARITY_WEIGHT[c.rarity]) < 0) || FROG_CARDS[FROG_CARDS.length - 1];
    st.cards[card.name] = (st.cards[card.name] || 0) + 1;
    st.lastCard = { name: card.name, ...stamp() };
    saveMeta();
    return { card, isNew: ownedCards(w)[card.name] === 1 };
}
/** Cards the player owns: opened, bought and given in the story, minus the ones sold. */
export function ownedCards(w) {
    const st = worldStore();
    const owned = { ...st.cards };
    for (const c of w.storyCards) owned[c.name] = (owned[c.name] || 0) + 1;
    for (const [name, n] of Object.entries(st.sold)) owned[name] = Math.max(0, (owned[name] || 0) - n);
    return owned;
}

// The card market: a few cards for sale at collector prices. The stock changes as the story moves on.
const MARKET_EVERY = 15; // messages
function seeded(seed) { let x = seed >>> 0 || 1; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }
export function marketScale(currency) { return currency === 'GAL' ? 1 : 50; }
export function cardMarket() {
    const chat = chatMessages();
    const bucket = Math.floor(chat.length / MARKET_EVERY);
    const rand = seeded(hash32(`${bucket}|${chat[0]?.send_date || ''}|${storyName()}`));
    const pool = FROG_CARDS.slice();
    const offers = [];
    while (offers.length < 6 && pool.length) {
        const total = pool.reduce((n, c) => n + MARKET_WEIGHT[c.rarity], 0);
        let r = rand() * total;
        const k = Math.max(0, pool.findIndex((c) => (r -= MARKET_WEIGHT[c.rarity]) < 0));
        offers.push(pool.splice(k, 1)[0]);
    }
    const st = worldStore();
    const sold = st.market?.bucket === bucket ? st.market.bought : [];
    return { offers: offers.map((c) => ({ ...c, soldOut: sold.includes(c.name) })), restockIn: MARKET_EVERY - (chat.length % MARKET_EVERY) };
}
export function buyCard(name) {
    const st = worldStore();
    const bucket = Math.floor(chatMessages().length / MARKET_EVERY);
    if (st.market?.bucket !== bucket) st.market = { bucket, bought: [] };
    st.market.bought.push(name);
    st.cards[name] = (st.cards[name] || 0) + 1;
    st.trades.push({ name, kind: 'bought', ...stamp() });
    if (st.trades.length > 30) st.trades.splice(0, st.trades.length - 30);
    saveMeta();
}
export function sellCard(name) {
    const st = worldStore();
    st.sold[name] = (st.sold[name] || 0) + 1;
    st.trades.push({ name, kind: 'sold', ...stamp() });
    if (st.trades.length > 30) st.trades.splice(0, st.trades.length - 30);
    saveMeta();
}
export const sellPrice = (card) => Math.max(1, Math.round(card.price * 0.4));

// ---------- Gringotts vault ----------
/** Everything in the vault: what the story put there plus what the player added, minus what they took out. */
export function vaultItems(w = worldState()) {
    const st = worldStore();
    const items = [...w.vault.values()].map((x) => ({ ...x, source: 'story' }));
    for (const a of st.vaultAdded) items.push({ id: a.id, name: a.name, qty: 1, note: a.note, source: 'you', at: a.at });
    return items.filter((x) => !st.vaultRemoved[x.id]);
}
export function addVaultItem(name, note = '') {
    const n = str(name, 80);
    if (!n) return null;
    const item = { id: 'u' + Date.now().toString(36), name: n, note: str(note, 160), ...stamp() };
    worldStore().vaultAdded.push(item);
    saveMeta();
    return item;
}
export function removeVaultItem(id) {
    const st = worldStore();
    const own = st.vaultAdded.findIndex((x) => x.id === id);
    if (own >= 0) st.vaultAdded.splice(own, 1);
    else st.vaultRemoved[id] = stamp();
    saveMeta();
}

// ---------- quidditch ----------
export const POSITIONS = ['Seeker', 'Keeper', 'Chaser', 'Beater', 'Captain', 'Reserve', 'Commentator', 'Fan'];
export function saveTeam(role, name) { worldStore().team = { role: str(role, 30), name: str(name, 60), ...stamp() }; saveMeta(); }
/** League table from the House app's Quidditch matches. */
export function league(s) {
    const table = new Map();
    const row = (t) => table.get(t) || { team: t, played: 0, won: 0, lost: 0, points: 0 };
    for (const e of s.events.values()) {
        if (!/quidditch/i.test(e.kind + ' ' + e.name)) continue;
        const scores = Object.entries(e.scores);
        if (scores.length < 2) continue;
        const done = e.status === 'finished';
        const top = Math.max(...scores.map(([, n]) => n));
        for (const [t, n] of scores) {
            const r = row(t);
            r.points += n;
            if (done) { r.played += 1; if ((e.winner ? e.winner === t : n === top)) r.won += 1; else r.lost += 1; }
            table.set(t, r);
        }
    }
    return [...table.values()].sort((a, b) => b.won - a.won || b.points - a.points);
}

// ---------- ministry ----------
export function markRead(id) { worldStore().read[id] = true; saveMeta(); }
export const ministryUnread = (w) => w.ministry.filter((m) => !worldStore().read[m.id]).length;

// ---------- notifications ----------
export function worldSync(silent) {
    const store = hogStore();
    const w = worldState();
    const seen = new Set(store.seen);
    const out = [];
    const on = (id) => id === 'wand' ? isPhoneAppInstalled('duelling') : id === 'ministry' ? (isPhoneAppInstalled('ministry') || isPhoneAppInstalled('career')) : isPhoneAppInstalled(id);
    for (const { key, kind, j } of w.keys) {
        if (seen.has(key)) continue;
        seen.add(key);
        store.seen.push(key);
        if (silent) continue;
        if (kind === 'wand' && on('wand')) out.push({ text: `Wand · ${str(j.event, 20) || 'updated'}${str(j.wood) ? ': ' + [str(j.wood, 20), str(j.core, 30)].filter(Boolean).join(', ') : ''}`, icon: 'fa-wand-sparkles', app: 'duelling' });
        else if (kind === 'patronus' && on('patronus')) out.push({ text: kind === 'patronus' ? `Patronus · ${str(j.status || j.stage, 20) || 'attempt'}${str(j.form) ? ': ' + str(j.form, 30) : ''}` : `Animagus · ${str(j.stage || j.status, 30) || 'progress'}${str(j.form) ? ' (' + str(j.form, 30) + ')' : ''}`, icon: kind === 'patronus' ? 'fa-paw' : 'fa-cat', app: 'patronus' });
        else if (kind === 'plant' && on('greenhouse')) out.push({ text: `Greenhouse · ${str(j.name, 40)}${str(j.stage) ? ': ' + str(j.stage, 20) : ''}`, icon: 'fa-seedling', app: 'greenhouse' });
        else if (kind === 'dream' && on('divination')) out.push({ text: `Dream logged: ${str(j.title, 40) || str(j.text, 40)}`, icon: 'fa-cloud-moon', app: 'divination' });
        else if (kind === 'prophecy' && on('divination')) out.push({ text: `Divination · ${j.fulfilled ? 'it came true!' : (str(j.by, 30) || 'a prophecy') + ': ' + str(j.text, 50)}`, icon: 'fa-eye', app: 'divination' });
        else if (kind === 'creature' && on('creatures')) out.push({ text: `${j.pet ? 'Your pet' : 'Bestiary'} · ${str(j.name, 40)}${str(j.note) ? ': ' + str(j.note, 40) : ''}`, icon: 'fa-dragon', app: 'creatures' });
        else if (kind === 'vault' && on('bank')) out.push({ text: `Gringotts vault · ${/^(remove|take|taken|withdraw|withdrawn|sold|lost|used)$/i.test(str(j.action)) ? 'taken out' : 'stored'}: ${str(j.item || j.name, 40)}`, icon: 'fa-building-columns', app: 'bank' });
        else if ((kind === 'frog' || kind === 'frogcard') && on('frogcards')) out.push({ text: kind === 'frog' ? `+${Math.trunc(Number(j.qty ?? 1)) || 1} Chocolate Frog${Number(j.qty) > 1 ? 's' : ''} to open!` : `New card: ${str(j.name, 40)}`, icon: 'fa-frog', app: 'frogcards' });
        else if (kind === 'quidditch' && on('quidditch')) out.push({ text: `Quidditch · ${str(j.match, 40) || str(j.role, 30) || str(j.stat, 20) || 'update'}${str(j.result) ? ': ' + str(j.result, 40) : str(j.when) ? ' · ' + str(j.when, 30) : ''}`, icon: 'fa-broom', app: 'quidditch' });
        else if (kind === 'ministry' && on('ministry')) out.push({ text: `Ministry · ${str(j.title, 60) || str(j.text, 60)}`, icon: norm(j.level) === 'urgent' ? 'fa-triangle-exclamation' : 'fa-landmark', app: ministryApp() });
    }
    return out;
}

// ---------- instructions for the roleplay model ----------
export function worldInjectBlock() {
    const on0 = isPhoneAppInstalled;
    // Wand lives in the Duelling Circuit app and Ministry notices in Ministry Career on this phone.
    const on = (id) => id === 'wand' ? on0('duelling') : id === 'ministry' ? (on0('ministry') || on0('career')) : on0(id);
    if (!WORLD_ON.some(on0)) return '';
    const w = worldState();
    const st = worldStore();
    const me = '{{user}}';
    const parts = [];
    if (on('wand')) {
        parts.push(`WAND: when ${me} gets, breaks, repairs or replaces their wand, or its details come up: <!--tel:wand:{"wood":"holly","core":"phoenix feather","length":"11 inches","flexibility":"supple","maker":"who","event":"chosen|broken|repaired|replaced|lost","note":"short"}-->.`);
        const wd = w.wand;
        if (wd.wood || wd.core) parts.push(`${me}’s wand: ${[wd.wood, wd.core, wd.length, wd.flexibility].filter(Boolean).join(', ')}${wd.broken ? ' (currently BROKEN)' : ''}.`);
    }
    if (on('patronus')) {
        parts.push(`PATRONUS: when ${me} attempts a Patronus: <!--tel:patronus:{"status":"wisp|partial|corporeal","form":"animal, once it shows","memory":"the memory used","cast":true}-->.`);
        if (w.patronus.status !== 'none' || w.patronus.form) parts.push(`${me}’s Patronus: ${w.patronus.status}${w.patronus.form ? ', a ' + w.patronus.form : ''}.`);
        if (st.memory && fresh(st.memoryAt)) parts.push(`${me} has chosen this happy memory for their Patronus: "${st.memory}".`);
    }
    if (on('greenhouse')) {
        parts.push(`GREENHOUSE: plants ${me} grows or tends: <!--tel:plant:{"name":"Mandrake","stage":"seed|sprout|growing|flowering|harvested|wilting|dead","care":"what it needs","greenhouse":"where","note":"short"}-->.`);
        { const gl = gardenLine(); if (gl) parts.push(`${me}’s garden: ${gl}`); }
        const plants = [...w.plants.values()].filter((p) => p.stage !== 'harvested' && p.stage !== 'dead');
        if (plants.length) parts.push(`${me}’s plants: ` + plants.slice(0, 8).map((p) => `${p.name} (${p.stage})`).join(', ') + '.');
        const verb = { water: 'watered', feed: 'fed', sing: 'sang to', prune: 'pruned' };
        const cared = Object.entries(st.care).filter(([, c]) => fresh(c)).map(([id, c]) => `${verb[c.action] || c.action} the ${w.plants.get(id)?.name || id}`);
        if (cared.length) parts.push(`${me} just ${cared.join(', ')}; plants may respond (grow, perk up, or grumble).`);
    }
    if (on('divination')) {
        parts.push(`DREAMS: every time ${me} wakes up from a dream (or a nightmare), log it for their dream diary: <!--tel:dream:{"title":"short title","text":"what they dreamed, 1-3 sentences","mood":"sweet|strange|scary|sad|prophetic"}-->`);
        parts.push(`DIVINATION: when someone makes a prediction or prophecy about ${me}, or a reading from a seer: <!--tel:prophecy:{"by":"who","kind":"tea leaves|crystal ball|cards|stars|prophecy","text":"the prediction"}-->; same text with "fulfilled":true when it comes true.`);
        const open = [...w.prophecies.filter((p) => !p.fulfilled).slice(-3), ...st.readings.filter((r) => !r.fulfilled).slice(-2).map((r) => ({ by: `${me}’s own ${r.method} reading`, text: r.text }))];
        if (open.length) parts.push('Predictions hanging over ' + me + ' (the story may, but need not, make them come true in surprising ways): ' + open.map((p) => `${p.by ? p.by + ': ' : ''}"${p.text}"`).join('; ') + '.');
    }
    if (on('creatures')) {
        parts.push(`MAGICAL CREATURES: when ${me} meets, studies or adopts a creature: <!--tel:creature:{"name":"creature","kind":"species","danger":"X to XXXXX","where":"where","note":"short","pet":true,"petName":"if a pet","bond":"how close"}-->.`);
        const pets = [...w.creatures.values()].filter((c) => c.pet);
        if (pets.length) parts.push(`${me}’s pets: ` + pets.map((c) => `${c.petName ? c.petName + ' the ' : ''}${c.name}`).join(', ') + '.');
        const verb = { feed: 'fed', pet: 'petted', play: 'played with', groom: 'groomed' };
        const cared = Object.entries(st.petCare).filter(([, c]) => fresh(c)).map(([id, c]) => `${verb[c.action] || c.action} ${w.creatures.get(id)?.petName || w.creatures.get(id)?.name || id}`);
        if (cared.length) parts.push(`${me} just took care of their pets (${cared.join(', ')}).`);
    }
    if (on('bank') && wizarding()) {
        parts.push(`GRINGOTTS VAULT: when something is put into or taken out of ${me}'s Gringotts vault in the story: <!--tel:vault:{"item":"what it is","qty":1,"action":"add|remove","note":"short"}-->.`);
        const items = vaultItems(w);
        if (items.length) parts.push(`Items in ${me}'s vault: ` + items.slice(0, 20).map((x) => `${x.name}${x.qty > 1 ? ` ×${x.qty}` : ''}`).join(', ') + '.');
        const added = st.vaultAdded.filter(fresh);
        const taken = [...w.vault.values()].filter((x) => fresh(st.vaultRemoved[x.id]));
        if (added.length || taken.length) parts.push(`${me} just ${[added.length && 'stored ' + added.map((x) => x.name).join(', ') + ' in the vault', taken.length && 'took ' + taken.map((x) => x.name).join(', ') + ' out of the vault'].filter(Boolean).join(' and ')}.`);
    }
    if (on('frogcards')) {
        parts.push(`CHOCOLATE FROGS: ${me} only gets frogs in the story (bought from the trolley or a sweet shop, won, or given). Each time ${me} gets some: <!--tel:frog:{"qty":2}-->; a specific card given or found in the story: <!--tel:frogcard:{"name":"famous witch or wizard","rarity":"Common|Uncommon|Rare|Epic|Legendary","note":"short"}-->.`);
        const owned = Object.entries(ownedCards(w)).filter(([, n]) => n > 0).length;
        const best = Object.entries(ownedCards(w)).filter(([n, k]) => k > 0 && ['Epic', 'Legendary'].includes(rarityOf(n))).map(([n]) => n);
        if (best.length) parts.push(`${me}'s prized cards: ${best.slice(0, 6).join(', ')}.`);
        const trades = st.trades.filter(fresh);
        if (trades.length) parts.push(`${me} just ${trades.map((t) => `${t.kind} the ${t.name} card ${t.kind === 'bought' ? 'from' : 'to'} the card market`).join('; ')} (paid from the Gringotts vault).`);
        if (owned) parts.push(`${me} collects Chocolate Frog cards (${owned} different so far).`);
        if (st.lastCard && fresh(st.lastCard)) parts.push(`${me} just got the ${st.lastCard.name} card from a Chocolate Frog.`);
    }
    if (on('quidditch')) {
        parts.push(`PRO QUIDDITCH: professional league fixtures and results (British and Irish Quidditch League, international matches, the World Cup): <!--tel:quidditch:{"match":"Holyhead Harpies vs Puddlemere United","when":"when","status":"upcoming|played|postponed","result":"230-170, home score first, once played","note":"short highlight"}-->; if ${me} plays professionally: <!--tel:quidditch:{"role":"Seeker|Keeper|Chaser|Beater|Captain|Reserve|Coach","team":"club","broom":"broom"}-->; ${me}’s own plays: <!--tel:quidditch:{"stat":"goal|snitch|save|foul","match":"match","note":"short"}-->.`);
        if (w.team.role || w.team.name) parts.push(`${me} in Quidditch: ${[w.team.role, w.team.name && (w.team.role === 'Fan' ? 'supports ' : 'for ') + w.team.name, w.team.broom && 'flies a ' + w.team.broom].filter(Boolean).join(', ')}.`);
        if (st.team?.role && fresh(st.team)) parts.push(`${me} has just ${st.team.role === 'Fan' ? 'become a supporter' : 'signed up as ' + st.team.role}${st.team.name ? ' of ' + st.team.name : ''} (in the phone).`);
        const upcoming = [...w.fixtures.values()].filter((f) => f.status !== 'played').slice(-4);
        if (upcoming.length) parts.push('Upcoming matches: ' + upcoming.map((f) => `${f.match}${f.when ? ' (' + f.when + ')' : ''}`).join('; ') + '.');
    }
    if (on('ministry')) {
        parts.push(`MINISTRY ALERTS: official Ministry of Magic memos and notices that reach ${me} (department memos, decrees, safety alerts, summons to hearings, licence renewals): <!--tel:ministry:{"title":"short title","text":"official wording","level":"info|warning|urgent","from":"department","ref":"decree or reference number"}-->. Use sparingly.`);
    }
    return parts.join('\n');
}
