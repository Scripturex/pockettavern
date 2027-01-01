// Destani's Phone: Snapchat, Doorbell camera, Tarot, Couples and Wedding planner.
// Everything is saved with the chat in getMeta().destani (snap, door, tarot, couple, wed).
// Everyone involved is an adult.
//
// The story can write (all optional):
//   <!--tel:snap:{"from":"name","scene":"what the snap shows","caption":""}-->
//   <!--tel:door:{"type":"ring|motion|package|knock|creepy","who":"","note":"what the camera shows"}-->
//   <!--tel:couple:{"type":"note|tap","text":""}-->                 the partner leaves a note or a tap
//   <!--tel:wed:{"type":"rsvp|gift|drama","name":"","note":""}-->
import { saveMeta, getRpNow, getThreadList } from './state.js';
import { generateRaw } from '../../../../script.js';
import { dpStore, logAction, str, norm, hash32, seeded, chatLen, stamp, fresh, people, recentStory, storyName, charName, parseJsonObject, spend, id8, orderStatus, dpState } from './destani.js';
import { today, dayToIso, isoToDay, fmtDay } from './obgyn.js';
import { makeImage } from './photo-gen.js';

const ADULT = 'Everyone involved is an adult. Anyone under 18 is never part of sexual or flirty content.';
const num = (v, d = 0) => { if (v === undefined || v === null || v === '') return d; const n = Number(String(v).replace(/[^0-9.+-]/g, '')); return Number.isFinite(n) ? n : d; };
async function ask(prompt, length = 900) {
    const obj = parseJsonObject(await generateRaw({ prompt, responseLength: length }));
    if (!obj) throw new Error('Nothing came back. Try again.');
    return obj;
}
const storyBlock = (n = 8) => `RECENT STORY:\n${recentStory(n)}`;
const clock = () => getRpNow().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];
function box(name) {
    const g = dpStore();
    if (!g[name] || typeof g[name] !== 'object' || Array.isArray(g[name])) g[name] = {};
    return g[name];
}
const arrs = (o, keys) => { for (const k of keys) if (!Array.isArray(o[k])) o[k] = []; };
const objs = (o, keys) => { for (const k of keys) if (!o[k] || typeof o[k] !== 'object' || Array.isArray(o[k])) o[k] = {}; };
export function threads() { try { return getThreadList().filter((t) => !t.isGroup).slice(0, 14); } catch { return []; } }
let imageNote = '';
/** A photo that could not be made never stops the snap, post or clip: it goes without one. */
async function tryImage(desc, opts) {
    try { return await makeImage(desc, opts); }
    catch (e) { imageNote = `No photo this time: ${e.message || 'image generation failed'}`; return ''; }
}
export function takeImageNote() { const n = imageNote; imageNote = ''; return n; }

// =====================================================================
// Snapchat
// =====================================================================
export function snap() {
    const s = box('snap');
    arrs(s, ['chats', 'stories']); objs(s, ['friends']);
    return s;
}
export function friend(name) {
    const s = snap(); const k = norm(name);
    if (!s.friends[k]) s.friends[k] = { name: str(name, 60), streak: 0, lastDay: null, sentDay: null, gotDay: null, score: 0, lost: 0 };
    return s.friends[k];
}
function touchStreak(f, side) {
    const d = today();
    if (side === 'me') f.sentDay = d; else f.gotDay = d;
    f.score = (f.score || 0) + 1;
    if (f.sentDay === d && f.gotDay === d && f.lastDay !== d) {
        f.streak = f.lastDay === d - 1 ? (f.streak || 0) + 1 : 1;
        f.lastDay = d; f.lost = 0;
    }
}
/** 'none' | 'safe' (snapped both ways today) | 'dying' (ends tonight) | 'broken' */
export function streakState(f) {
    const d = today();
    if (!f.streak) return 'none';
    if (f.lastDay === d) return 'safe';
    if (f.lastDay === d - 1) return 'dying';
    return 'broken';
}
/** Ends streaks nobody kept up. Returns toasts. */
export function checkStreaks() {
    const out = [];
    for (const f of Object.values(snap().friends)) {
        if (streakState(f) !== 'broken') continue;
        f.lost = f.streak; f.streak = 0;
        logAction('snap', `lost their ${f.lost}-day Snapchat streak with ${f.name}. ${f.name} may have feelings about it.`);
        out.push({ app: 'snap', icon: 'fa-heart-crack', text: `Your ${f.lost}-day streak with ${f.name} ended 💔` });
    }
    if (out.length) saveMeta();
    return out;
}
export function bestFriends() {
    return Object.values(snap().friends).filter((f) => f.score > 0).sort((a, b) => b.score - a.score).slice(0, 8);
}
export function friendEmoji(f) {
    const best = bestFriends(); const i = best.indexOf(f); const st = streakState(f);
    let e = '';
    if (i === 0 && f.score >= 4) e += '💛'; else if (i > 0 && i < 3 && f.score >= 3) e += '😊';
    if (st === 'safe' || st === 'dying') e += `🔥${f.streak}`;
    if (st === 'dying') e += '⌛';
    if (f.lost) e += '💔';
    return e;
}
function trimSnap(s) { s.chats = s.chats.slice(-200); s.stories = s.stories.slice(0, 40); }
async function snapReply(f, what) {
    const s = snap();
    const earlier = s.chats.filter((c) => norm(c.with) === norm(f.name)).slice(-6, -1)
        .map((c) => `${c.from === 'me' ? storyName() : f.name}: ${c.kind === 'snap' ? `[snap: ${c.scene}${c.caption ? ` "${c.caption}"` : ''}]` : c.text}`).join(' | ') || 'none';
    const obj = await ask(`${ADULT}
You are ${f.name}, inside an ongoing roleplay, answering ${storyName()} on Snapchat. ${what}
Your Snapchat streak together: ${f.streak || 0} days. Earlier: ${earlier}
${storyBlock()}
Answer the way ${f.name} really would right now, in character. Usually send a snap back (a photo of what you are doing or seeing right now); sometimes just a chat message. If ${f.name} would leave them on read, set "ignore": true.
Return JSON only: {"ignore":false,"kind":"snap|chat","scene":"what your snap shows, one sentence","caption":"short caption or empty","text":"the chat message if kind is chat"}`, 400);
    if (obj.ignore === true) return null;
    const kind = norm(obj.kind) === 'chat' ? 'chat' : 'snap';
    const msg = kind === 'snap'
        ? { id: 's' + id8(), with: f.name, from: f.name, kind, scene: str(obj.scene, 300) || 'a blurry selfie', caption: str(obj.caption, 120), image: '', opened: false, ...stamp() }
        : { id: 's' + id8(), with: f.name, from: f.name, kind, text: str(obj.text || obj.caption, 400) || '👀', opened: true, ...stamp() };
    const mine = s.chats.filter((c) => c.from === 'me' && c.kind === 'snap' && norm(c.with) === norm(f.name)).at(-1); if (mine) mine.opened = true;
    s.chats.push(msg); touchStreak(f, 'them'); trimSnap(s); saveMeta();
    return msg;
}
export async function sendSnap(to, { scene, caption, real, onStatus } = {}) {
    to = str(to, 60); scene = str(scene, 300); caption = str(caption, 120);
    if (!to) throw new Error('Pick who to send it to.');
    if (!scene) throw new Error('Say what the snap shows.');
    const s = snap(); const f = friend(to);
    const image = real ? await tryImage(`A Snapchat photo ${storyName()} just took on their phone: ${scene}`, { aspect: '9:16', onStatus, phoneApp: 'snap' }) : '';
    s.chats.push({ id: 's' + id8(), with: f.name, from: 'me', kind: 'snap', scene, caption, image, opened: false, ...stamp() });
    touchStreak(f, 'me'); trimSnap(s);
    logAction('snap', `sent ${f.name} a Snapchat snap: ${scene}${caption ? ` (caption: "${caption}")` : ''}.`);
    saveMeta();
    return snapReply(f, `They just sent you a snap that shows: ${scene}.${caption ? ` Caption: "${caption}".` : ''}`);
}
export async function sendSnapText(to, text) {
    to = str(to, 60); text = str(text, 400);
    if (!to || !text) throw new Error('Type a message.');
    const s = snap(); const f = friend(to);
    s.chats.push({ id: 's' + id8(), with: f.name, from: 'me', kind: 'chat', text, opened: true, ...stamp() });
    trimSnap(s); saveMeta();
    return snapReply(f, `They just wrote to you: "${text}".`);
}
export function openSnap(id) { const c = snap().chats.find((x) => x.id === id); if (c && !c.opened) { c.opened = true; saveMeta(); } return c; }
export async function developSnap(id, onStatus) {
    const c = snap().chats.find((x) => x.id === id); if (!c) throw new Error('That snap is gone.');
    c.image = await makeImage(`A Snapchat photo ${c.from === 'me' ? storyName() : c.from} took on their phone: ${c.scene}`, { aspect: '9:16', onStatus, phoneApp: 'snap' });
    saveMeta(); return c;
}
export async function postStory({ scene, caption, real, onStatus } = {}) {
    scene = str(scene, 300); caption = str(caption, 120);
    if (!scene) throw new Error('Say what your story shows.');
    const s = snap();
    const image = real ? await tryImage(`A Snapchat story photo ${storyName()} posted: ${scene}`, { aspect: '9:16', onStatus, phoneApp: 'snap' }) : '';
    const st = { id: 'st' + id8(), scene, caption, image, views: [], ...stamp() };
    s.stories.unshift(st); trimSnap(s);
    logAction('snap', `posted a Snapchat story: ${scene}${caption ? ` ("${caption}")` : ''}.`);
    saveMeta();
    const ppl = people().slice(0, 16);
    onStatus?.('Waiting for views…');
    const obj = await ask(`${ADULT}
${storyName()} just posted a Snapchat story inside an ongoing roleplay. It shows: ${scene}.${caption ? ` Caption: "${caption}".` : ''}
People who could see it: ${ppl.join(', ') || charName() || 'friends'}.
${storyBlock()}
Decide who views it in the first hour, the way these people really would. People who care a lot (a crush, an ex, someone jealous or worried) rewatch it: replays 1-5. A few may reply privately.
Return JSON only: {"views":[{"name":"","replays":0,"reply":"short private reply or empty"}]}`, 700);
    const seen = new Set();
    for (const v of Array.isArray(obj.views) ? obj.views : []) {
        const name = str(v?.name, 60); if (!name || seen.has(norm(name)) || norm(name) === norm(storyName())) continue;
        seen.add(norm(name));
        const reply = str(v.reply, 300);
        st.views.push({ name, replays: Math.max(0, Math.min(9, Math.round(num(v.replays)))), reply });
        if (reply) { const f = friend(name); s.chats.push({ id: 's' + id8(), with: f.name, from: f.name, kind: 'chat', text: reply, re: scene, opened: false, ...stamp() }); f.score++; }
    }
    st.views = st.views.slice(0, 20);
    const watchers = st.views.filter((v) => v.replays > 0).map((v) => `${v.name} (${v.replays}×)`);
    if (watchers.length) logAction('snap', `can see in Snapchat that ${watchers.join(', ')} kept rewatching their story.`);
    saveMeta();
    return st;
}
export function deleteStory(id) { const s = snap(); s.stories = s.stories.filter((x) => x.id !== id); saveMeta(); }
export const unopenedSnaps = () => snap().chats.filter((c) => c.from !== 'me' && !c.opened).length;

// =====================================================================
// Doorbell camera
// =====================================================================
export function door() {
    const d = box('door');
    arrs(d, ['events']); objs(d, ['alerts']);
    for (const k of ['motion', 'ring', 'package', 'creepy']) if (typeof d.alerts[k] !== 'boolean') d.alerts[k] = true;
    return d;
}
export const isNight = () => { const h = getRpNow().getHours(); return h >= 20 || h < 6; };
export const DOOR_KINDS = { clear: ['fa-eye', 'All clear'], motion: ['fa-person-walking', 'Motion'], ring: ['fa-bell', 'Doorbell'], package: ['fa-box', 'Package'], knock: ['fa-hand', 'Knock'], creepy: ['fa-ghost', 'Something’s there'] };
const doorKind = (k) => { k = norm(k); return DOOR_KINDS[k] ? k : /pack|deliver/.test(k) ? 'package' : /ring|bell/.test(k) ? 'ring' : /knock/.test(k) ? 'knock' : /creep|ghost|strange/.test(k) ? 'creepy' : 'motion'; };
const stillPrompt = (ev) => `Doorbell camera footage: wide-angle fisheye view from a front door, timestamp in the corner${ev.night ? ', grainy black-and-white night vision' : ''}${ev.kind === 'creepy' ? ', unsettling, slightly glitched' : ''}. ${ev.scene}`;
export async function checkCamera({ real, onStatus } = {}) {
    const d = door(); const night = isNight();
    const r = seeded('door' + chatLen() + ':' + d.events.length + ':' + getRpNow().getHours())();
    const creepy = night ? r < 0.2 : r < 0.05;
    const obj = await ask(`${ADULT}
You write what ${storyName()}'s doorbell camera shows right now, inside an ongoing roleplay. Time: ${clock()}${night ? ' (night: the camera is in night vision)' : ''}.
${storyBlock()}
${creepy ? 'Tonight something is off: one unsettling, unexplained moment (a figure standing too long at the edge of the frame, a knock with no one there, a face too close to the lens, the footage glitching for a second). Eerie, never gory.' : 'Usually nobody is there, or something ordinary: someone from the story who would plausibly come by, a delivery, a neighbor, a cat, the wind. Keep it believable for this story.'}
Return JSON only: {"kind":"clear|motion|ring|package|knock|creepy","who":"the person's name if known, else empty","scene":"one or two sentences of exactly what the camera shows"}`, 400);
    const ev = { id: 'd' + id8(), kind: creepy && norm(obj.kind) === 'clear' ? 'creepy' : doorKind(obj.kind || (creepy ? 'creepy' : 'clear')), who: str(obj.who, 60), scene: str(obj.scene, 400) || 'The porch is empty.', night, image: '', talk: [], seen: true, time: clock(), ...stamp() };
    if (real) ev.image = await tryImage(stillPrompt(ev), { aspect: '4:3', onStatus, phoneApp: 'door' });
    d.events.unshift(ev); d.events = d.events.slice(0, 60);
    if (ev.kind !== 'clear') logAction('door', `checked their doorbell camera and saw: ${ev.scene}`);
    saveMeta();
    return ev;
}
export async function stillFor(id, onStatus) {
    const ev = door().events.find((e) => e.id === id); if (!ev) throw new Error('That clip is gone.');
    ev.image = await makeImage(stillPrompt(ev), { aspect: '4:3', onStatus, phoneApp: 'door' });
    saveMeta(); return ev;
}
export const canTalk = (ev) => !!ev && ev.kind !== 'clear' && fresh(ev, 10);
export async function talkAtDoor(id, text) {
    text = str(text, 300); if (!text) throw new Error('Say something.');
    const ev = door().events.find((e) => e.id === id); if (!ev) throw new Error('That clip is gone.');
    const who = ev.who || (ev.kind === 'creepy' ? 'the figure' : 'whoever is at the door');
    ev.talk.push({ from: 'me', text });
    const obj = await ask(`${ADULT}
Inside an ongoing roleplay, ${storyName()} is talking through their doorbell speaker to ${who}. What the camera shows: ${ev.scene}
Earlier: ${ev.talk.slice(0, -1).map((t) => `${t.from === 'me' ? storyName() : who}: ${t.text}`).join(' | ') || 'nothing yet'}
${storyBlock(6)}
${storyName()} says: "${text}"
${ev.kind === 'creepy' ? 'This is an eerie, unexplained presence: answer in a short unsettling way, or not at all (empty reply), and do something strange.' : `Answer as ${who} really would, in character.`}
Return JSON only: {"reply":"what they say, or empty","action":"what they do next, short"}`, 350);
    ev.talk.push({ from: who, text: str(obj.reply, 400), action: str(obj.action, 200) });
    logAction('door', `talked to ${who} through the doorbell speaker: "${text}"${obj.reply ? ` They answered: "${str(obj.reply, 200)}"` : ''}`);
    saveMeta();
    return ev;
}
export function deleteDoorEvent(id) { const d = door(); d.events = d.events.filter((e) => e.id !== id); saveMeta(); }
/** Camera events plus delivered Stores/DoorDash orders, newest first. */
export function visitorLog() {
    const d = door(); let s = null; try { s = dpState(); } catch { /* no chat */ }
    const drops = dpStore().orders.filter((o) => s && orderStatus(o, s) === 'delivered').slice(0, 12)
        .map((o) => ({ id: 'o:' + o.id, kind: 'package', who: o.mode === 'food' ? 'DoorDash driver' : `${o.store} delivery`, scene: `Dropped off: ${o.items}`, order: true, chatLength: (o.chatLength || 0) + 8, at: o.at, time: '' }));
    return [...d.events.filter((e) => e.kind !== 'clear'), ...drops].sort((a, b) => (b.chatLength - a.chatLength) || (b.at - a.at));
}
export const unseenDoor = () => door().events.filter((e) => !e.seen).length;
export function markDoorSeen() { let n = 0; for (const e of door().events) if (!e.seen) { e.seen = true; n++; } if (n) saveMeta(); }

// =====================================================================
// Tarot
// =====================================================================
const MAJOR = [['The Fool', 'fa-person-hiking'], ['The Magician', 'fa-wand-magic-sparkles'], ['The High Priestess', 'fa-moon'], ['The Empress', 'fa-crown'], ['The Emperor', 'fa-chess-king'],
    ['The Hierophant', 'fa-key'], ['The Lovers', 'fa-heart'], ['The Chariot', 'fa-horse'], ['Strength', 'fa-paw'], ['The Hermit', 'fa-lightbulb'], ['Wheel of Fortune', 'fa-dharmachakra'],
    ['Justice', 'fa-scale-balanced'], ['The Hanged Man', 'fa-person-falling'], ['Death', 'fa-skull'], ['Temperance', 'fa-glass-water'], ['The Devil', 'fa-fire'], ['The Tower', 'fa-bolt'],
    ['The Star', 'fa-star'], ['The Moon', 'fa-cloud-moon'], ['The Sun', 'fa-sun'], ['Judgement', 'fa-bullhorn'], ['The World', 'fa-globe']];
const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];
const RANKS = ['Ace', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Page', 'Knight', 'Queen', 'King'];
const SUITS = [['Wands', 'fa-wand-sparkles'], ['Cups', 'fa-wine-glass'], ['Swords', 'fa-khanda'], ['Pentacles', 'fa-coins']];
export const CARDS = [
    ...MAJOR.map(([name, icon], i) => ({ name, icon, mark: ROMAN[i], major: true })),
    ...SUITS.flatMap(([suit, icon]) => RANKS.map((r, i) => ({ name: `${r} of ${suit}`, icon, mark: i < 10 ? String(i + 1).replace(/^1$/, 'A') : r === 'Knight' ? 'Kn' : r[0], major: false }))),
];
export const cardInfo = (name) => CARDS.find((c) => c.name === name) || CARDS[0];
export const DECKS = [
    ['classic', 'Classic', 'Cream and ink, the deck you start with.', 0, 0],
    ['gold', 'Gilded', 'Black and gold, art deco lines.', 3, 4.99],
    ['gothic', 'Gothic', 'Velvet, candles and bone.', 7, 4.99],
    ['pastel', 'Pastel', 'Soft dreamy watercolors.', 14, 4.99],
    // 50 more to buy
    ["midnight", "Midnight Moon", "Deep navy and silver crescents.", 0, 4.99],
    ["rosegold", "Rose Gold", "Blush pink with shimmering rose-gold foil.", 0, 5.99],
    ["vampire", "Vampire Court", "Blood red, black lace and candlelit castles.", 0, 6.99],
    ["cottage", "Cottagecore", "Wildflowers, mushrooms and warm bread.", 0, 4.99],
    ["celestial", "Celestial", "Gold constellations on indigo.", 0, 5.99],
    ["witchy", "Hedge Witch", "Herbs, jars and a crooked broom.", 0, 4.99],
    ["neon", "Neon Nights", "Hot pink and electric blue glow.", 0, 5.99],
    ["ocean", "Mermaid Tides", "Pearls, shells and sea-glass blues.", 0, 5.99],
    ["forest", "Enchanted Forest", "Moss, fireflies and hidden fae.", 0, 5.99],
    ["desert", "Desert Sun", "Terracotta, cacti and burning sunsets.", 0, 4.99],
    ["snow", "Winter Frost", "Ice crystals and pale silver light.", 0, 4.99],
    ["autumn", "Autumn Harvest", "Falling leaves, pumpkins and cider.", 0, 4.99],
    ["spring", "Cherry Blossom", "Soft sakura petals on cream.", 0, 4.99],
    ["noir", "Film Noir", "Black and white, rain and cigarette smoke.", 0, 5.99],
    ["vintage", "Victorian", "Sepia engravings and lace borders.", 0, 5.99],
    ["artnouveau", "Art Nouveau", "Flowing hair, lilies and golden arches.", 0, 6.99],
    ["kawaii", "Kawaii", "Pastel bunnies, hearts and sparkles.", 0, 3.99],
    ["skeleton", "Bone Garden", "Skeletons dancing among roses.", 0, 5.99],
    ["dragon", "Dragonfire", "Scales, embers and molten gold.", 0, 6.99],
    ["fairy", "Faerie Ring", "Iridescent wings and dew drops.", 0, 5.99],
    ["cosmic", "Cosmic Void", "Galaxies, nebulae and black holes.", 0, 6.99],
    ["crystal", "Crystal Cave", "Amethyst, quartz and glowing geodes.", 0, 5.99],
    ["sunflower", "Sunflower Field", "Golden petals and blue skies.", 0, 4.99],
    ["frog", "Frog Pond", "Lily pads, frogs and soft greens.", 0, 3.99],
    ["cat", "Cat Coven", "Every card is a cat. Of course.", 0, 4.99],
    ["bat", "Bat Wing", "Velvet purple and tiny bats.", 0, 4.99],
    ["candy", "Candy Shop", "Lollipops, gumdrops and sugar.", 0, 3.99],
    ["coffee", "Coffee House", "Latte art and cozy rainy days.", 0, 3.99],
    ["library", "Dark Academia", "Old books, candles and ink stains.", 0, 5.99],
    ["ouija", "Ouija", "Letters, planchettes and whispers.", 0, 5.99],
    ["tattoo", "Flash Tattoo", "Bold lines, roses, swallows and daggers.", 0, 4.99],
    ["comic", "Comic Pop", "Halftone dots and speech bubbles.", 0, 3.99],
    ["pixel", "Pixel Quest", "8-bit heroes and pixel moons.", 0, 3.99],
    ["stainedglass", "Stained Glass", "Jewel-toned glass and lead lines.", 0, 6.99],
    ["marble", "Marble & Gold", "White marble veined with gold.", 0, 6.99],
    ["ink", "Sumi Ink", "Black ink brushstrokes on rice paper.", 0, 4.99],
    ["aztec", "Sun Temple", "Turquoise, gold and carved stone.", 0, 5.99],
    ["egypt", "Nile", "Hieroglyphs, lapis and sand gold.", 0, 5.99],
    ["norse", "Norse Runes", "Ravens, runes and frost-bitten wood.", 0, 5.99],
    ["circus", "Haunted Circus", "Striped tents and creepy clowns.", 0, 5.99],
    ["carnival", "Masquerade", "Venetian masks, feathers and velvet.", 0, 6.99],
    ["garden", "Poison Garden", "Beautiful, deadly flowers.", 0, 5.99],
    ["lunar", "Lunar Phases", "Every card under a different moon.", 0, 4.99],
    ["sunrise", "Golden Hour", "Warm peach light, always just before sunset.", 0, 4.99],
    ["storm", "Thunderstorm", "Lightning, rain and dark clouds.", 0, 4.99],
    ["cyber", "Cyber Oracle", "Circuits, chrome and holograms.", 0, 6.99],
    ["lovers", "Lovesick", "Hearts, cherubs and love letters.", 0, 4.99],
    ["y2k", "Y2K Glitter", "Butterflies, chrome and sparkle.", 0, 3.99],
    ["punk", "Punk Rock", "Safety pins, plaid and ripped posters.", 0, 4.99],
    ["angel", "Seraphim", "White wings, halos and soft gold.", 0, 6.99],
];
const DECK_STYLE = { classic: 'classic Rider-Waite inspired, cream paper, ink linework, muted colors', gold: 'luxurious black and gold art deco, gilded linework', gothic: 'dark gothic, deep red velvet, candles, bone and roses, moody', pastel: 'soft pastel watercolor, dreamy, gentle light',
    midnight: 'deep midnight blue with silver moons and stars',
    rosegold: 'blush pink and rose gold foil, elegant',
    vampire: 'vampire court, blood red and black lace, gothic castles',
    cottage: 'cottagecore, wildflowers, mushrooms, soft painterly',
    celestial: 'celestial indigo with gold constellations and suns',
    witchy: 'hedge witch, herbs, apothecary jars, earthy greens',
    neon: 'neon synthwave glow, hot pink and electric blue',
    ocean: 'mermaid ocean, pearls, shells, sea-glass blues',
    forest: 'enchanted forest, moss, fireflies, fae',
    desert: 'desert sunset, terracotta, cacti, warm tones',
    snow: 'winter frost, ice crystals, pale silver',
    autumn: 'autumn harvest, falling leaves, pumpkins',
    spring: 'cherry blossom, sakura petals, Japanese ink wash',
    noir: 'black and white film noir, rain, dramatic shadows',
    vintage: 'Victorian sepia engraving, lace borders',
    artnouveau: 'Art Nouveau, Mucha-inspired flowing lines, lilies, gold',
    kawaii: 'kawaii chibi, pastel, hearts, sparkles',
    skeleton: 'skeletons among roses, day of the dead inspired, black and bone',
    dragon: 'dragons, embers, molten gold, fantasy',
    fairy: 'faerie, iridescent wings, dew drops, whimsical',
    cosmic: 'cosmic galaxy nebula, deep space',
    crystal: 'crystal cave, amethyst, quartz, geodes',
    sunflower: 'sunflower field, golden yellow, blue sky',
    frog: 'cute frogs on lily pads, soft greens',
    cat: 'black cats as tarot figures, witchy',
    bat: 'velvet purple with tiny bats, spooky cute',
    candy: 'candy shop, lollipops, gumdrops, bright sweet colors',
    coffee: 'coffee house, latte art, cozy browns',
    library: 'dark academia, old books, candles, oil painting',
    ouija: 'ouija board style, letters and sun and moon, antique',
    tattoo: 'American traditional tattoo flash, bold outlines',
    comic: 'pop art comic book, halftone dots, bold colors',
    pixel: '8-bit pixel art, retro video game',
    stainedglass: 'stained glass window, jewel tones, lead lines',
    marble: 'white marble with gold veins, Greek statues',
    ink: 'Japanese sumi-e ink brush painting',
    aztec: 'ancient sun temple carvings, turquoise and gold',
    egypt: 'ancient Egyptian art, lapis lazuli and gold',
    norse: 'Norse runes, ravens, carved wood, frost',
    circus: 'vintage haunted circus, striped tents, eerie',
    carnival: 'Venetian masquerade, masks, feathers, velvet',
    garden: 'poison garden, nightshade, foxglove, botanical illustration',
    lunar: 'moon phases, monochrome silver',
    sunrise: 'golden hour, warm peach and pink light',
    storm: 'thunderstorm, lightning, dramatic clouds',
    cyber: 'cyberpunk, chrome, holograms, circuitry',
    lovers: 'romantic, hearts, cherubs, love letters',
    y2k: 'Y2K aesthetic, butterflies, chrome, glitter',
    punk: 'punk rock zine collage, plaid, safety pins',
    angel: 'angelic seraphim, white wings, halos, renaissance',
};
export const SPREADS = {
    three: ['Past · Present · Future', ['Past', 'Present', 'Future']],
    love: ['Love spread', ['You', 'Them', 'The connection', 'What stands in the way', 'Where it is going']],
    celtic: ['Celtic Cross', ['The heart of it', 'What crosses you', 'The root', 'The recent past', 'What could be', 'The near future', 'You', 'Your surroundings', 'Hopes and fears', 'The outcome']],
};
export function tarot() {
    const t = box('tarot');
    arrs(t, ['journal']); objs(t, ['art']);
    if (!Array.isArray(t.decks) || !t.decks.length) t.decks = ['classic'];
    if (!t.decks.includes(t.deck)) t.deck = 'classic';
    if (typeof t.streak !== 'number') t.streak = 0;
    return t;
}
function draw(n, salt = '') {
    const r = seeded(`tarot${chatLen()}:${Date.now()}:${salt}`);
    const pool = [...CARDS]; const out = [];
    for (let i = 0; i < n && pool.length; i++) { const c = pool.splice(Math.floor(r() * pool.length), 1)[0]; out.push({ name: c.name, rev: r() < 0.3 }); }
    return out;
}
const cardLine = (c, i, pos) => `${i + 1}. ${pos ? `${pos}: ` : ''}${c.name}${c.rev ? ' (reversed)' : ''}`;
export function dailyCard() { const t = tarot(); return t.daily && t.daily.day === today() ? t.daily : null; }
function unlockDecks(t) {
    const got = [];
    for (const [id, name, , need] of DECKS) if (need && t.streak >= need && !t.decks.includes(id)) { t.decks.push(id); got.push(name); }
    return got;
}
export async function pullDaily() {
    const t = tarot(); if (dailyCard()) return { card: t.daily, unlocked: [] };
    const d = today(); const [c] = draw(1, 'daily');
    const obj = await ask(`You are a warm, slightly dramatic tarot reader inside ${storyName()}'s phone, in an ongoing roleplay.
${storyName()} pulled their card of the day: ${c.name}${c.rev ? ' (reversed)' : ''}.
${storyBlock(6)}
Give today's reading. Tie it to what is going on in their life without stating facts the cards could not know.
Return JSON only: {"meaning":"what the card means, 1 sentence","reading":"2-3 sentences for today","advice":"one short line"}`, 450);
    t.streak = t.lastDay === d - 1 ? t.streak + 1 : t.lastDay === d ? t.streak : 1; t.lastDay = d;
    t.daily = { day: d, ...c, deck: t.deck, meaning: str(obj.meaning, 300), reading: str(obj.reading, 700), advice: str(obj.advice, 200) };
    t.journal.unshift({ id: 't' + id8(), spread: 'daily', question: '', about: '', deck: t.deck, cards: [{ ...c, pos: 'Card of the day', meaning: t.daily.meaning }], reading: t.daily.reading, advice: t.daily.advice, answer: '', cameTrue: null, ...stamp() });
    t.journal = t.journal.slice(0, 80);
    const unlocked = unlockDecks(t);
    logAction('tarot', `pulled ${c.name}${c.rev ? ' reversed' : ''} as their tarot card of the day: ${t.daily.reading.slice(0, 160)}`);
    saveMeta();
    return { card: t.daily, unlocked };
}
export async function readSpread(kind, question = '', about = '') {
    const sp = SPREADS[kind]; if (!sp) throw new Error('Pick a spread.');
    question = str(question, 200); about = str(about, 60);
    const t = tarot(); const cards = draw(sp[1].length, kind + question);
    const obj = await ask(`You are a warm, slightly dramatic tarot reader inside ${storyName()}'s phone, in an ongoing roleplay.
Spread: ${sp[0]}.${question ? ` Their question: "${question}".` : ''}${about ? ` The reading is about ${about}, someone in ${storyName()}'s life.` : ''}
Cards:
${cards.map((c, i) => cardLine(c, i, sp[1][i])).join('\n')}
${storyBlock(8)}
Read each card in its position, then the whole spread. Tie it to what is really happening in the story without stating facts the cards could not know.
Return JSON only: {"cards":["1-2 sentences for each card, in order"],"summary":"3-4 sentences","answer":"yes, no, maybe or empty if not a yes/no question"}`, 1400);
    const notes = Array.isArray(obj.cards) ? obj.cards : [];
    const entry = { id: 't' + id8(), spread: kind, question, about, deck: t.deck, cards: cards.map((c, i) => ({ ...c, pos: sp[1][i], meaning: str(notes[i], 400) })), reading: str(obj.summary, 900), answer: str(obj.answer, 20), cameTrue: null, ...stamp() };
    t.journal.unshift(entry); t.journal = t.journal.slice(0, 80);
    logAction('tarot', `did a ${sp[0]} tarot reading${about ? ` about ${about}` : ''}${question ? ` asking "${question}"` : ''}. The cards said: ${entry.reading.slice(0, 220)}`);
    saveMeta();
    return entry;
}
export function setCameTrue(id, v) { const e = tarot().journal.find((x) => x.id === id); if (e) { e.cameTrue = e.cameTrue === v ? null : v; saveMeta(); } }
export function deleteReading(id) { const t = tarot(); t.journal = t.journal.filter((x) => x.id !== id); saveMeta(); }
export function setDeck(id) { const t = tarot(); if (t.decks.includes(id)) { t.deck = id; saveMeta(); } }
export function buyDeck(id) {
    const t = tarot(); const d = DECKS.find((x) => x[0] === id); if (!d || t.decks.includes(id)) return;
    spend(d[4], `Tarot deck: ${d[1]}`, 'fun'); t.decks.push(id); t.deck = id; saveMeta();
}
export const artKey = (deck, name) => `${deck}:${name}`;
export async function cardArt(name, deck, onStatus) {
    const t = tarot();
    t.art[artKey(deck, name)] = await makeImage(`A single tarot card, full card illustration of "${name}" in a ${DECK_STYLE[deck] || DECK_STYLE.classic} style, traditional symbolism, ornate border, the title "${name}" at the bottom`, { aspect: '2:3', onStatus, phoneApp: 'tarot' });
    saveMeta(); return t.art[artKey(deck, name)];
}
/** Puts the reading in a text to that person; the user sends it with the arrow. */
export function readingAsText(entry) {
    const sp = entry.spread === 'daily' ? 'card of the day' : (SPREADS[entry.spread]?.[0] || 'reading');
    return `🔮 I pulled a tarot ${sp} about you: ${entry.cards.map((c) => `${c.name}${c.rev ? ' (reversed)' : ''}`).join(', ')}. ${entry.reading}`;
}

// =====================================================================
// Couples app
// =====================================================================
export const QUESTIONS = ['What was your first impression of me?', 'What is a small thing I do that you love?', 'Where would you take me if money didn’t matter?', 'What song makes you think of us?',
    'What is your favorite memory of us so far?', 'What do you want us to try together this year?', 'When did you know you liked me?', 'What is something you’ve never told me?',
    'What is my most annoying habit?', 'What would our perfect lazy Sunday look like?', 'What do you think we’ll be doing in five years?', 'What is the best date we’ve had?',
    'What makes you feel most loved by me?', 'What is one thing you’d change about how we fight?', 'If we had a theme song, what would it be?', 'What do you miss when we’re apart?',
    'What is your favorite thing about my body?', 'What’s a tradition you want us to start?', 'Who do you think fell first?', 'What is something I taught you?',
    'What would you write on our first anniversary card?', 'What is the bravest thing you’ve seen me do?', 'What do you love about how I say your name?', 'What’s your secret wish for us?'];
export const MOODS = [['great', '😍', 'In love'], ['good', '😊', 'Happy'], ['meh', '😐', 'Meh'], ['low', '😔', 'Down'], ['mad', '😤', 'Annoyed']];
export const LOVE_LANGS = { words: 'Words of affirmation', time: 'Quality time', gifts: 'Receiving gifts', acts: 'Acts of service', touch: 'Physical touch' };
export const QUIZ = [
    ['After a long day you want…', [['words', 'To hear “I’m proud of you”'], ['touch', 'A long hug']]],
    ['The best surprise is…', [['gifts', 'A little thing that made them think of you'], ['acts', 'Them doing your chores']]],
    ['You feel closest when…', [['time', 'Phones down, just talking'], ['words', 'They tell you what they love about you']]],
    ['When you’re sad you want…', [['touch', 'To be held'], ['acts', 'Them to handle things for you']]],
    ['A perfect date is…', [['time', 'A whole day together, no plans'], ['gifts', 'Something they planned and picked out for you']]],
    ['What hurts most?', [['words', 'Harsh words'], ['time', 'Being ignored for their phone']]],
];
export function couple() {
    const c = box('couple');
    arrs(c, ['notes', 'taps', 'album', 'bucket', 'milestones', 'countdowns', 'answers', 'moods']);
    if (typeof c.partner !== 'string') c.partner = '';
    return c;
}
export function setupCouple(partner, since) {
    partner = str(partner, 60); if (!partner) throw new Error('Who is your partner?');
    if (since && isoToDay(since) === null) throw new Error('Pick a date.');
    const c = couple(); c.partner = partner; c.since = since || dayToIso(today()); saveMeta();
    logAction('couple', `set up a couples app with ${partner}.`);
}
/** Pick the start date: an exact date if the story gives one, else a random month and day in the right year. */
export function sinceFromLength({ date = '', years = 0, months = 0 } = {}) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(date)) && isoToDay(date) !== null && isoToDay(date) <= today()) return date;
    const now = new Date(today() * 864e5), y = Math.max(0, Math.floor(Number(years) || 0)), m = Math.max(0, Math.floor(Number(months) || 0));
    if (!y && !m) return '';
    let d;
    if (y) d = new Date(Date.UTC(now.getUTCFullYear() - y, Math.floor(Math.random() * 12), 1 + Math.floor(Math.random() * 28)));
    else d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, 1 + Math.floor(Math.random() * 28)));
    if (d.getTime() > now.getTime()) d.setUTCFullYear(d.getUTCFullYear() - 1);
    return d.toISOString().slice(0, 10);
}
/** Couples → set itself up when the card or story says {{user}} and {{char}} are already together. */
export async function autoSetupCouple({ force = false } = {}) {
    const c = couple();
    if (!force && (c.partner || c.autoTried)) return false;
    c.autoTried = true; saveMeta();
    const ctx = SillyTavern.getContext(); let card = '', persona = '', scenario = '';
    try { const f = ctx.getCharacterCardFields?.() || {}; card = str([f.description, f.personality].filter(Boolean).join('\n'), 2000); persona = str(f.persona || ctx.powerUserSettings?.persona_description, 1200); scenario = str(f.scenario, 800); } catch { /* optional */ }
    const obj = await ask(`You are a couples app on ${storyName()}'s phone in an ongoing roleplay. Decide if ${storyName()} and ${charName() || 'the character'} are ALREADY in a relationship (dating, engaged or married) according to the character card, persona, scenario or story. Do not guess from flirting alone.
If they are, say how long they have been together: an exact start date only if the text gives one; otherwise the number of years and/or months the text says (e.g. "married for 10 years" = years 10). If they are married, also say how many years ago the wedding was, if the text says.
CHARACTER CARD (${charName() || 'character'}): ${card || '(none)'}
PERSONA (${storyName()}): ${persona || '(none)'}
${scenario ? `SCENARIO: ${scenario}\n` : ''}${storyBlock(8)}
Return JSON only: {"together":false,"partner":"${charName() || ''}","status":"dating|engaged|married","date":"YYYY-MM-DD or empty","years":0,"months":0,"weddingYearsAgo":0,"reason":"short"}`, 400);
    if (!obj?.together) { saveMeta(); return false; }
    const since = sinceFromLength(obj) || dayToIso(today());
    setupCouple(str(obj.partner, 60) || charName(), since);
    const cc = couple(); cc.status = ['dating', 'engaged', 'married'].includes(obj.status) ? obj.status : 'dating'; cc.autoReason = str(obj.reason, 200);
    if (cc.status === 'married') {
        const wy = Math.floor(Number(obj.weddingYearsAgo) || 0);
        const wed = wy ? sinceFromLength({ years: wy }) : '';
        if (wed && !cc.milestones.some((m) => /married|wedding/i.test(m.title))) cc.milestones.push({ id: 'm' + id8(), title: 'We got married', iso: wed < since ? since : wed });
    }
    cc.milestones.sort((a, b) => a.iso.localeCompare(b.iso));
    saveMeta(); return true;
}
export function together() {
    const c = couple(); const start = isoToDay(c.since); const d = today();
    if (start === null) return null;
    const s = new Date(start * 864e5); const now = new Date(d * 864e5);
    let years = now.getUTCFullYear() - s.getUTCFullYear();
    let next = Date.UTC(now.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate()) / 864e5;
    if (next < d) { next = Date.UTC(now.getUTCFullYear() + 1, s.getUTCMonth(), s.getUTCDate()) / 864e5; } else years--;
    let month = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), s.getUTCDate()) / 864e5;
    if (month < d) month = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, s.getUTCDate()) / 864e5;
    return { days: d - start, next, nextIn: next - d, nextYears: Math.max(1, years + 1), monthIn: month - d };
}
const partnerFacts = () => { const c = couple(); const t = together(); return `${storyName()} and ${c.partner} are a couple${t ? `, together ${t.days} days` : ''}.`; };
async function partnerSays(what, shape, length = 400) {
    const c = couple();
    return ask(`${ADULT}
You are ${c.partner}, inside an ongoing roleplay, using a couples app you share with ${storyName()}. ${partnerFacts()}
Recent notes: ${c.notes.slice(-5).map((n) => `${n.from === 'me' ? storyName() : c.partner}: ${n.text}`).join(' | ') || 'none'}
${storyBlock(6)}
${what}
Stay fully in character: how ${c.partner} feels right now in the story matters (if they are upset, it shows).
Return JSON only: ${shape}`, length);
}
export async function leaveNote(text) {
    text = str(text, 400); if (!text) throw new Error('Write your note.');
    const c = couple();
    c.notes.push({ id: 'n' + id8(), from: 'me', text, ...stamp() });
    logAction('couple', `left ${c.partner} a love note in their couples app: "${text}"`);
    saveMeta();
    const obj = await partnerSays(`${storyName()} just left you this note: "${text}". Write a note back.`, '{"note":"1-3 sentences"}');
    const back = str(obj.note, 500);
    if (back) c.notes.push({ id: 'n' + id8(), from: c.partner, text: back, ...stamp() });
    c.notes = c.notes.slice(-100); saveMeta();
    return back;
}
export function sendTap() {
    const c = couple(); const r = seeded('tap' + chatLen() + c.taps.length)();
    c.taps.push({ from: 'me', ...stamp() });
    const back = r < 0.7;
    if (back) c.taps.push({ from: c.partner, ...stamp() });
    c.taps = c.taps.slice(-200);
    if (c.taps.filter((t) => t.from === 'me' && fresh(t, 2)).length === 1) logAction('couple', `sent ${c.partner} a “thinking of you” tap.`);
    saveMeta();
    return back;
}
export const tapsToday = () => { const c = couple(); return { mine: c.taps.filter((t) => t.from === 'me' && fresh(t, 20)).length, theirs: c.taps.filter((t) => t.from !== 'me' && fresh(t, 20)).length }; };
export function addCountdown(title, iso) {
    title = str(title, 60); const d = isoToDay(iso); if (!title || d === null) throw new Error('Add a name and a date.');
    couple().countdowns.push({ id: 'c' + id8(), title, iso }); saveMeta();
}
export function addMilestone(title, iso) {
    title = str(title, 80); const d = isoToDay(iso); if (!title || d === null) throw new Error('Add what happened and when.');
    const c = couple(); c.milestones.push({ id: 'm' + id8(), title, iso }); c.milestones.sort((a, b) => a.iso.localeCompare(b.iso)); saveMeta();
}
export function removeFrom(list, id) { const c = couple(); c[list] = c[list].filter((x) => x.id !== id); saveMeta(); }
export async function addAlbum({ photoId, scene, caption, real, onStatus } = {}) {
    const c = couple(); caption = str(caption, 120);
    let image = ''; let text = str(scene, 300);
    if (photoId) { const p = dpStore().photos.find((x) => x.id === photoId); if (!p) throw new Error('That photo is gone.'); image = p.image || ''; text = p.description || p.caption; caption ||= p.caption; }
    else {
        if (!text) throw new Error('Say what the photo shows.');
        if (real) image = await tryImage(`A candid couple photo of ${storyName()} and ${c.partner}: ${text}`, { aspect: '4:5', onStatus, phoneApp: 'couple' });
    }
    c.album.unshift({ id: 'a' + id8(), image, scene: text, caption, hue: hash32(text) % 360, ...stamp() });
    c.album = c.album.slice(0, 80);
    logAction('couple', `added a photo to their shared album with ${c.partner}: ${caption || text}`);
    saveMeta();
}
export function addBucket(text) {
    text = str(text, 120); if (!text) throw new Error('Add something to do together.');
    couple().bucket.push({ id: 'b' + id8(), text, done: false }); saveMeta();
}
export function toggleBucket(id) {
    const c = couple(); const b = c.bucket.find((x) => x.id === id); if (!b) return;
    b.done = !b.done; b.doneAt = b.done ? dayToIso(today()) : '';
    if (b.done) logAction('couple', `ticked “${b.text}” off their couples bucket list with ${c.partner}.`);
    saveMeta();
}
export async function bucketIdeas() {
    const obj = await partnerSays('Suggest 5 things for your shared bucket list that fit your story and who you two are.', '{"ideas":["short idea"]}', 400);
    const c = couple(); let n = 0;
    for (const i of Array.isArray(obj.ideas) ? obj.ideas : []) { const t = str(i, 120); if (t && !c.bucket.some((b) => norm(b.text) === norm(t))) { c.bucket.push({ id: 'b' + id8(), text: t, done: false, idea: true }); n++; } }
    saveMeta(); return n;
}
export const todaysQuestion = () => QUESTIONS[hash32('q' + today()) % QUESTIONS.length];
export const todaysAnswer = () => couple().answers.find((a) => a.day === today()) || null;
export async function answerQuestion(text) {
    text = str(text, 500); if (!text) throw new Error('Write your answer.');
    const q = todaysQuestion();
    const obj = await partnerSays(`Today's couples question is "${q}". ${storyName()} answered: "${text}". Give your own honest answer, and react to theirs in one line.`, '{"answer":"1-3 sentences","reaction":"one short line"}');
    const c = couple();
    c.answers = c.answers.filter((a) => a.day !== today());
    c.answers.unshift({ day: today(), q, mine: text, theirs: str(obj.answer, 500), reaction: str(obj.reaction, 200), ...stamp() });
    c.answers = c.answers.slice(0, 60);
    logAction('couple', `answered the couples question "${q}" with: "${text}"`);
    saveMeta();
}
export const todaysMood = () => couple().moods.find((m) => m.day === today()) || null;
export async function checkMood(mood, note = '') {
    const m = MOODS.find((x) => x[0] === mood); if (!m) throw new Error('Pick a mood.');
    note = str(note, 200);
    const obj = await partnerSays(`Mood check-in. ${storyName()} feels: ${m[2]}${note ? ` (“${note}”)` : ''}. How do you feel today, honestly, given the story?`, `{"mood":"${MOODS.map((x) => x[0]).join('|')}","why":"one short line"}`, 250);
    const c = couple();
    c.moods = c.moods.filter((x) => x.day !== today());
    c.moods.unshift({ day: today(), mine: mood, note, theirs: MOODS.some((x) => x[0] === norm(obj.mood)) ? norm(obj.mood) : 'good', why: str(obj.why, 200), ...stamp() });
    c.moods = c.moods.slice(0, 60);
    logAction('couple', `checked in as feeling "${m[2]}" in their couples app${note ? `: ${note}` : ''}.`);
    saveMeta();
}
export function saveQuiz(answers) {
    const score = {}; for (const a of answers) if (LOVE_LANGS[a]) score[a] = (score[a] || 0) + 1;
    const top = Object.entries(score).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!top) throw new Error('Answer the questions first.');
    const c = couple(); c.quiz = { ...(c.quiz || {}), mine: top, score }; saveMeta();
    logAction('couple', `took a love language quiz: theirs is ${LOVE_LANGS[top]}.`);
    return top;
}
export async function guessPartnerLanguage() {
    const obj = await partnerSays('Based on who you are, which love language is yours?', `{"language":"${Object.keys(LOVE_LANGS).join('|')}","why":"one or two sentences, in your own voice"}`, 250);
    const c = couple(); const l = Object.keys(LOVE_LANGS).includes(norm(obj.language)) ? norm(obj.language) : 'time';
    c.quiz = { ...(c.quiz || {}), theirs: l, why: str(obj.why, 300) }; saveMeta();
}

// =====================================================================
// Wedding planner
// =====================================================================
export const VENDORS = [['venue', 'Venue', 'fa-church'], ['attire', 'Dress & suit', 'fa-shirt'], ['cake', 'Cake', 'fa-cake-candles'], ['flowers', 'Flowers', 'fa-seedling'], ['photo', 'Photographer', 'fa-camera'], ['music', 'Music', 'fa-music']];
const TASKS = [['Set the date and budget', 365], ['Book the venue', 300], ['Hire a photographer', 270], ['Find the dress or suit', 240], ['Pick the wedding party', 240], ['Book music', 200],
    ['Start the gift registry', 180], ['Order the cake', 150], ['Send invitations', 90], ['Plan the bachelorette or bachelor party', 60], ['Final fitting', 21], ['Finish the seating chart', 14],
    ['Write your vows', 10], ['Confirm every vendor', 7], ['Pack for the honeymoon', 3]];
export function wed() {
    const w = box('wed');
    arrs(w, ['guests', 'party', 'partyChat', 'registry', 'warnings', 'feed', 'bachOptions']); objs(w, ['vendors', 'options']);
    if (!w.vows || typeof w.vows !== 'object') w.vows = { drafts: [], final: '' };
    if (!Array.isArray(w.vows.drafts)) w.vows.drafts = [];
    if (!Array.isArray(w.tasks)) w.tasks = TASKS.map(([t, before]) => ({ id: 'k' + hash32(t).toString(36), t, before, done: false }));
    if (!(w.tables > 0)) w.tables = 6;
    return w;
}
export function setupWedding(partner, date, budget) {
    partner = str(partner, 60); if (!partner) throw new Error('Who are you marrying?');
    if (isoToDay(date) === null) throw new Error('Pick a wedding date.');
    const w = wed(); w.partner = partner; w.date = date; w.planStart ??= today(); w.budget = Math.max(500, num(budget, 20000));
    const first = w.tasks.find((t) => t.before === 365); if (first) first.done = true;
    logAction('wedding', `started planning their wedding to ${partner}, set for ${fmtDay(isoToDay(date))}.`);
    saveMeta();
}
export const daysToWedding = () => { const d = isoToDay(wed().date); return d === null ? null : d - today(); };
export const taskDue = (t) => { const w = wed(); const d = isoToDay(w.date); return d === null ? null : Math.min(d, Math.max(d - t.before, w.planStart ?? -1e9)); };
export function toggleTask(id) {
    const w = wed(); const t = w.tasks.find((x) => x.id === id); if (!t) return;
    t.done = !t.done; if (t.done) logAction('wedding', `checked off “${t.t}” on the wedding checklist.`); saveMeta();
}
export function addTask(text) { text = str(text, 80); if (!text) throw new Error('Add a task.'); const w = wed(); w.tasks.push({ id: 'k' + id8(), t: text, before: Math.max(0, daysToWedding() ?? 0), done: false }); saveMeta(); }
export const spent = () => Object.values(wed().vendors).reduce((s, v) => s + (v.paid || 0), 0);
export const committed = () => Object.values(wed().vendors).reduce((s, v) => s + (v.price || 0), 0);
// guests
export function addGuest(name, side = 'both') {
    name = str(name, 60); if (!name) throw new Error('Add a name.');
    const w = wed(); if (w.guests.some((g) => norm(g.name) === norm(name))) throw new Error(`${name} is already on the list.`);
    w.guests.push({ id: 'g' + id8(), name, side, rsvp: 'pending', plusOne: '', note: '', table: 0, invited: false }); saveMeta();
}
export function removeGuest(id) { const w = wed(); w.guests = w.guests.filter((g) => g.id !== id); saveMeta(); }
export function setTable(id, t) { const g = wed().guests.find((x) => x.id === id); if (g) { g.table = Math.max(0, Math.min(30, num(t))); saveMeta(); } }
export function setTables(n) { const w = wed(); w.tables = Math.max(1, Math.min(30, num(n, 6))); for (const g of w.guests) if (g.table > w.tables) g.table = 0; saveMeta(); }
export async function sendInvites() {
    const w = wed(); const list = w.guests.filter((g) => g.rsvp === 'pending');
    if (!list.length) throw new Error('Everyone already answered. Add more guests first.');
    for (const g of list) g.invited = true;
    const obj = await ask(`${ADULT}
Inside an ongoing roleplay, ${storyName()} is marrying ${w.partner} on ${fmtDay(isoToDay(w.date))} and just sent wedding invitations.
Decide each guest's RSVP the way they really would, given the story and how they feel about the couple. Most say yes, some can't make it or decline pointedly, and now and then someone adds a surprise plus-one.
Guests: ${list.map((g) => g.name).join(', ')}
${storyBlock(8)}
Return JSON only: {"rsvps":[{"name":"exact guest name","rsvp":"yes|no","plusOne":"name or empty","note":"the short message they send with their RSVP"}]}`, 1100);
    const got = [];
    for (const r of Array.isArray(obj.rsvps) ? obj.rsvps : []) {
        const g = list.find((x) => norm(x.name) === norm(r?.name)); if (!g) continue;
        g.rsvp = norm(r.rsvp) === 'no' ? 'no' : 'yes'; g.plusOne = g.rsvp === 'yes' ? str(r.plusOne, 60) : ''; g.note = str(r.note, 300);
        got.push(`${g.name}: ${g.rsvp}${g.plusOne ? ` (+${g.plusOne})` : ''}`);
    }
    const inv = w.tasks.find((t) => t.t === 'Send invitations'); if (inv) inv.done = true;
    logAction('wedding', `sent wedding invitations. RSVPs: ${got.join('; ') || 'none yet'}.`);
    saveMeta();
    return got.length;
}
export function seatingWarnings() {
    const w = wed(); const exes = new Set(dpStore().exes.map((e) => norm(e.name))); const out = [];
    for (let t = 1; t <= w.tables; t++) {
        const at = w.guests.filter((g) => g.table === t && g.rsvp !== 'no');
        const ex = at.filter((g) => exes.has(norm(g.name)));
        if (ex.length >= 2) out.push({ table: t, why: `Two of your exes are at the same table: ${ex.map((g) => g.name).join(' and ')}.` });
        else if (ex.length && at.some((g) => norm(g.name) === norm(w.partner))) out.push({ table: t, why: `${ex[0].name} (your ex) is sitting with ${w.partner}.` });
    }
    return [...out, ...w.warnings];
}
export async function checkSeating() {
    const w = wed(); const seated = w.guests.filter((g) => g.table && g.rsvp !== 'no');
    if (!seated.length) throw new Error('Seat some guests first.');
    const tables = {}; for (const g of seated) (tables[g.table] ||= []).push(g.name);
    const obj = await ask(`${ADULT}
Inside an ongoing roleplay, ${storyName()} is planning the seating for their wedding to ${w.partner}. ${storyName()}'s exes: ${dpStore().exes.map((e) => e.name).join(', ') || 'none known'}.
Tables: ${Object.entries(tables).map(([t, n]) => `Table ${t}: ${n.join(', ')}`).join('; ')}
${storyBlock(10)}
Point out seats that will cause trouble: exes together, people who are feuding or have history in the story, anyone who should not sit together. Only real problems; an empty list is fine.
Return JSON only: {"warnings":[{"table":1,"why":"short"}]}`, 600);
    w.warnings = (Array.isArray(obj.warnings) ? obj.warnings : []).map((x) => ({ table: num(x?.table), why: str(x?.why, 200) })).filter((x) => x.why).slice(0, 8);
    saveMeta(); return w.warnings.length;
}
// vendors
export async function shopVendor(cat) {
    const v = VENDORS.find((x) => x[0] === cat); if (!v) return;
    const w = wed();
    const obj = await ask(`Inside an ongoing roleplay, ${storyName()} is choosing a ${v[1].toLowerCase()} for their wedding to ${w.partner} (total budget about $${w.budget}).
${storyBlock(5)}
Make up 3 believable options that fit the story's world and town: one cheap, one mid, one splurge.
Return JSON only: {"options":[{"name":"","price":1200,"pitch":"one sentence"}]}`, 500);
    w.options[cat] = (Array.isArray(obj.options) ? obj.options : []).map((o) => ({ name: str(o?.name, 60), price: Math.max(50, Math.round(num(o?.price, 500))), pitch: str(o?.pitch, 200) })).filter((o) => o.name).slice(0, 4);
    saveMeta();
}
export function bookVendor(cat, i) {
    const w = wed(); const o = w.options[cat]?.[num(i)]; const v = VENDORS.find((x) => x[0] === cat); if (!o || !v) return;
    const dep = Math.round(o.price * 0.25);
    spend(dep, `Wedding deposit: ${o.name}`, 'gift');
    w.vendors[cat] = { ...o, paid: dep };
    const task = { venue: 'Book the venue', photo: 'Hire a photographer', attire: 'Find the dress or suit', music: 'Book music', cake: 'Order the cake' }[cat];
    const tk = w.tasks.find((t) => t.t === task); if (tk) tk.done = true;
    logAction('wedding', `booked ${o.name} as their wedding ${v[1].toLowerCase()} and paid a deposit.`);
    saveMeta(); return dep;
}
export function payRest(cat) {
    const w = wed(); const b = w.vendors[cat]; if (!b) return;
    const rest = b.price - (b.paid || 0); if (rest <= 0) return;
    spend(rest, `Wedding: ${b.name}`, 'gift'); b.paid = b.price; saveMeta(); return rest;
}
export function cancelVendor(cat) { const w = wed(); delete w.vendors[cat]; saveMeta(); }
// wedding party
export function setParty(names) {
    const w = wed(); w.party = [...new Set((names || []).map((n) => str(n, 60)).filter(Boolean))].slice(0, 10);
    if (w.party.length) { const t = w.tasks.find((x) => x.t === 'Pick the wedding party'); if (t) t.done = true; logAction('wedding', `picked their wedding party: ${w.party.join(', ')}.`); }
    saveMeta();
}
export async function partyChat(text) {
    text = str(text, 400); const w = wed(); if (!text) throw new Error('Type a message.');
    if (!w.party.length) throw new Error('Pick your wedding party first.');
    w.partyChat.push({ from: 'me', text, ...stamp() });
    const obj = await ask(`${ADULT}
Group chat of ${storyName()}'s wedding party (${w.party.join(', ')}), inside an ongoing roleplay. The wedding to ${w.partner} is ${daysToWedding()} days away.
Earlier: ${w.partyChat.slice(-10, -1).map((m) => `${m.from === 'me' ? storyName() : m.from}: ${m.text}`).join(' | ') || 'none'}
${storyBlock(6)}
${storyName()} wrote: "${text}"
1 to 3 members answer, each in character, like a real group chat (excited, chaotic, sometimes petty).
Return JSON only: {"replies":[{"from":"member name","text":""}]}`, 500);
    for (const r of Array.isArray(obj.replies) ? obj.replies : []) { const from = w.party.find((n) => norm(n) === norm(r?.from)) || str(r?.from, 60); const t = str(r?.text, 400); if (from && t) w.partyChat.push({ from, text: t, ...stamp() }); }
    w.partyChat = w.partyChat.slice(-120); saveMeta();
}
export async function planBach() {
    const w = wed();
    const obj = await ask(`${ADULT}
Inside an ongoing roleplay, ${storyName()}'s wedding party (${w.party.join(', ') || 'their friends'}) is planning their bachelorette or bachelor party. Suggest 3 different ideas that fit the story's world and ${storyName()}.
${storyBlock(5)}
Return JSON only: {"plans":[{"title":"","where":"","vibe":"one sentence","cost":300}]}`, 500);
    w.bachOptions = (Array.isArray(obj.plans) ? obj.plans : []).map((p) => ({ title: str(p?.title, 60), where: str(p?.where, 80), vibe: str(p?.vibe, 200), cost: Math.max(0, Math.round(num(p?.cost))) })).filter((p) => p.title).slice(0, 3);
    saveMeta();
}
export function chooseBach(i) {
    const w = wed(); const p = w.bachOptions[num(i)]; if (!p) return;
    w.bach = p; const t = w.tasks.find((x) => x.t === 'Plan the bachelorette or bachelor party'); if (t) t.done = true;
    w.partyChat.push({ from: 'me', text: `It's decided: ${p.title}${p.where ? ` at ${p.where}` : ''}! 🎉`, ...stamp() });
    logAction('wedding', `chose their bachelorette/bachelor party: ${p.title}${p.where ? ` at ${p.where}` : ''}.`);
    saveMeta();
}
// vows
export async function helpVows(draft, tone) {
    const w = wed(); draft = str(draft, 2000);
    const obj = await ask(`${ADULT}
Help ${storyName()} write wedding vows to ${w.partner}, inside an ongoing roleplay. Tone: ${str(tone, 40) || 'heartfelt'}.
${draft ? `Their draft, keep their voice and their words where you can: "${draft}"` : 'They have not started yet.'}
${storyBlock(12)}
Use real details from their story together. Around 120-180 words, spoken out loud, no title.
Return JSON only: {"vows":""}`, 700);
    return str(obj.vows, 2000);
}
export function saveVows(text) {
    text = str(text, 2000); if (!text) throw new Error('Write something first.');
    const w = wed(); w.vows.drafts.unshift({ id: 'v' + id8(), text, ...stamp() }); w.vows.drafts = w.vows.drafts.slice(0, 12); saveMeta();
}
export function finalVows(id) {
    const w = wed(); const d = w.vows.drafts.find((x) => x.id === id); if (!d) return;
    w.vows.final = d.text; const t = w.tasks.find((x) => x.t === 'Write your vows'); if (t) t.done = true; saveMeta();
}
export function readVows() {
    const w = wed(); if (!w.vows.final) throw new Error('Pick your final vows first.');
    logAction('wedding', `read their vows out loud to ${w.partner}: "${w.vows.final}"`); saveMeta();
}
// registry
export function addRegistry(item, price) {
    item = str(item, 80); if (!item) throw new Error('Add an item.');
    const w = wed(); w.registry.push({ id: 'r' + id8(), item, price: Math.max(0, Math.round(num(price))), from: '', note: '' });
    const t = w.tasks.find((x) => x.t === 'Start the gift registry'); if (t) t.done = true; saveMeta();
}
export function removeRegistry(id) { const w = wed(); w.registry = w.registry.filter((r) => r.id !== id); saveMeta(); }
export async function suggestRegistry() {
    const w = wed();
    const obj = await ask(`Inside an ongoing roleplay, ${storyName()} and ${w.partner} are making a wedding gift registry. Suggest 6 items that fit them and their life in the story (a mix of practical and fun).
${storyBlock(5)}
Return JSON only: {"items":[{"item":"","price":80}]}`, 400);
    let n = 0;
    for (const i of Array.isArray(obj.items) ? obj.items : []) { const t = str(i?.item, 80); if (t && !w.registry.some((r) => norm(r.item) === norm(t))) { w.registry.push({ id: 'r' + id8(), item: t, price: Math.max(0, Math.round(num(i.price))), from: '', note: '' }); n++; } }
    if (n) { const t = w.tasks.find((x) => x.t === 'Start the gift registry'); if (t) t.done = true; }
    saveMeta(); return n;
}
export async function checkRegistry() {
    const w = wed(); const open = w.registry.filter((r) => !r.from);
    if (!open.length) throw new Error('Everything on the registry is bought!');
    const guests = w.guests.filter((g) => g.rsvp !== 'no').map((g) => g.name);
    const obj = await ask(`${ADULT}
Inside an ongoing roleplay, guests are buying gifts from ${storyName()} and ${w.partner}'s wedding registry. Guests: ${guests.join(', ') || people().join(', ')}.
Still available: ${open.map((r) => r.item).join(', ')}
${storyBlock(6)}
Pick which guests bought something since last time (0 to 3 gifts), each with the note they wrote on the card, in character.
Return JSON only: {"gifts":[{"item":"exact item","from":"guest name","note":"card message"}]}`, 500);
    const got = [];
    for (const x of Array.isArray(obj.gifts) ? obj.gifts : []) {
        const r = open.find((o) => norm(o.item) === norm(x?.item) && !o.from); const from = str(x?.from, 60); if (!r || !from) continue;
        r.from = from; r.note = str(x.note, 300); got.push(`${from} bought the ${r.item}`);
    }
    if (got.length) logAction('wedding', `got wedding gifts: ${got.join('; ')}.`);
    saveMeta(); return got.length;
}
// the big day
export function startDay() {
    const w = wed(); w.dayStarted = true;
    logAction('wedding', `It's the wedding day: ${storyName()} is marrying ${w.partner} today.`);
    saveMeta();
}
export async function nextUpdate() {
    const w = wed(); const booked = Object.values(w.vendors).map((v) => v.name);
    const r = seeded('wedday' + w.feed.length + chatLen())();
    const kind = r < 0.45 ? 'drama' : r < 0.75 ? 'sweet' : 'good';
    const obj = await ask(`${ADULT}
It is ${storyName()} and ${w.partner}'s wedding day, inside an ongoing roleplay. Live updates on the planner app, in order.
Wedding party: ${w.party.join(', ') || 'friends'}. Guests coming: ${w.guests.filter((g) => g.rsvp === 'yes').map((g) => g.name).slice(0, 20).join(', ') || 'friends and family'}. Vendors: ${booked.join(', ') || 'whatever they could find'}.
Updates so far: ${w.feed.map((f) => `${f.time} ${f.text}`).join(' | ') || 'the morning is just starting'}
${storyBlock(6)}
Write the next update. It should be ${kind === 'drama' ? 'some drama: a late vendor, rain, a toast that goes wrong, a wardrobe disaster, an ex showing up, or someone who objects' : kind === 'sweet' ? 'a sweet or emotional moment' : 'things going right, with a fun detail'}. Move the day forward in time (getting ready, ceremony, reception, last dance). Give ${storyName()} 2-3 ways to react.
Return JSON only: {"time":"3:40 PM","text":"what happens, 1-3 sentences","choices":["short reaction","short reaction"]}`, 500);
    const up = { id: 'f' + id8(), time: str(obj.time, 12), text: str(obj.text, 500), kind, choices: (Array.isArray(obj.choices) ? obj.choices : []).map((c) => str(c, 80)).filter(Boolean).slice(0, 3), chose: '', ...stamp() };
    w.feed.push(up); w.feed = w.feed.slice(-40);
    logAction('wedding', `wedding day update (${up.time}): ${up.text}`);
    saveMeta(); return up;
}
export function reactUpdate(id, i) {
    const w = wed(); const f = w.feed.find((x) => x.id === id); if (!f || f.chose) return;
    f.chose = f.choices[num(i)] || ''; if (f.chose) logAction('wedding', `on the wedding day, about "${f.text.slice(0, 120)}", ${storyName()} decided: ${f.chose}.`);
    saveMeta();
}

// =====================================================================
// Story tags, notifications and what the model is told
// =====================================================================
export function absorbLifeTags(keys, installed, silent) {
    const out = []; const g = dpStore(); if (!g.lifeApplied || typeof g.lifeApplied !== 'object') g.lifeApplied = {};
    let changed = false;
    for (const k of keys) {
        if (!['snap', 'door', 'couple', 'wed'].includes(k.kind) || g.lifeApplied[k.key]) continue;
        g.lifeApplied[k.key] = true; changed = true;
        const j = k.j;
        if (k.kind === 'snap' && installed('snap')) {
            const from = str(j.from, 60); if (!from) continue;
            const f = friend(from); const scene = str(j.scene || j.text, 300) || 'a snap';
            snap().chats.push({ id: 's' + id8(), with: f.name, from: f.name, kind: 'snap', scene, caption: str(j.caption, 120), image: '', opened: false, ...stamp() });
            touchStreak(f, 'them');
            if (!silent) out.push({ app: 'snap', icon: 'fa-ghost', text: `New snap from ${f.name}` });
        } else if (k.kind === 'door' && installed('door')) {
            const d = door(); const kind = doorKind(j.type || j.kind);
            d.events.unshift({ id: 'd' + id8(), kind, who: str(j.who || j.name, 60), scene: str(j.note || j.scene, 400) || DOOR_KINDS[kind][1], night: isNight(), image: '', talk: [], seen: false, time: clock(), ...stamp() });
            d.events = d.events.slice(0, 60);
            const alertKind = kind === 'knock' ? 'ring' : kind;
            if (!silent && d.alerts[alertKind] !== false) out.push({ app: 'door', icon: DOOR_KINDS[kind][0], text: kind === 'package' ? 'A package was dropped at your door' : kind === 'ring' || kind === 'knock' ? `${str(j.who, 40) || 'Someone'} is at your door` : kind === 'creepy' ? 'Motion at your door… something is there' : 'Motion at your front door' });
        } else if (k.kind === 'couple' && installed('couple')) {
            const c = couple(); if (!c.partner) continue;
            if (norm(j.type) === 'tap') { c.taps.push({ from: c.partner, ...stamp() }); if (!silent) out.push({ app: 'couple', icon: 'fa-heart', text: `${c.partner} is thinking of you 💗` }); }
            else { const t = str(j.text || j.note, 500); if (!t) continue; c.notes.push({ id: 'n' + id8(), from: c.partner, text: t, ...stamp() }); if (!silent) out.push({ app: 'couple', icon: 'fa-envelope-open-text', text: `${c.partner} left you a love note` }); }
        } else if (k.kind === 'wed' && installed('wedding')) {
            const w = wed(); const type = norm(j.type); const name = str(j.name, 60); const note = str(j.note, 300);
            if (type === 'rsvp') { let gu = w.guests.find((x) => norm(x.name) === norm(name)); if (!gu && name) { w.guests.push(gu = { id: 'g' + id8(), name, side: 'both', rsvp: 'pending', plusOne: '', note: '', table: 0 }); } if (gu) { gu.rsvp = /no|decline|can.?t/.test(norm(j.rsvp || note)) ? 'no' : 'yes'; gu.note = note; } }
            else if (type === 'gift') { const r = w.registry.find((x) => !x.from && norm(note).includes(norm(x.item))); if (r) { r.from = name; r.note = note; } else w.registry.push({ id: 'r' + id8(), item: note || 'a surprise gift', price: 0, from: name, note: '' }); }
            else w.feed.push({ id: 'f' + id8(), time: clock(), text: note || name, kind: 'drama', choices: [], chose: '', ...stamp() });
            if (!silent) out.push({ app: 'wedding', icon: 'fa-ring', text: type === 'rsvp' ? `${name || 'A guest'} RSVP'd` : type === 'gift' ? `${name || 'Someone'} sent a wedding gift` : 'Wedding update' });
        }
    }
    if (Object.keys(g.lifeApplied).length > 500) g.lifeApplied = Object.fromEntries(Object.entries(g.lifeApplied).slice(-300));
    if (installed('snap')) out.push(...(silent ? (checkStreaks(), []) : checkStreaks()));
    if (changed) saveMeta();
    return out;
}
export function lifeTagLines(on) {
    const out = [];
    if (on('snap')) out.push('SNAPCHAT: a character sending {{user}} a snap: <!--tel:snap:{"from":"name","scene":"what the photo shows","caption":""}-->');
    if (on('door')) out.push('DOORBELL CAMERA: someone or something at {{user}}\'s front door: <!--tel:door:{"type":"ring|motion|package|knock|creepy","who":"name or empty","note":"what the camera shows"}-->');
    if (on('couple') && couple().partner) out.push(`COUPLES APP: ${couple().partner} leaving {{user}} a note or a "thinking of you" tap in their couples app: <!--tel:couple:{"type":"note|tap","text":""}-->`);
    if (on('wedding') && wed().partner) out.push('WEDDING: a guest RSVPs, sends a gift, or wedding drama happens: <!--tel:wed:{"type":"rsvp|gift|drama","name":"","note":""}-->');
    return out;
}
export function lifeState(on) {
    const s = [];
    if (on('snap')) {
        const hot = bestFriends().filter((f) => f.streak >= 3).slice(0, 3);
        if (hot.length) s.push(`{{user}}'s Snapchat streaks: ${hot.map((f) => `${f.name} ${f.streak} days${streakState(f) === 'dying' ? ' (about to end)' : ''}`).join(', ')}.`);
    }
    if (on('couple')) {
        const c = couple(); const t = together();
        if (c.partner && t) s.push(`{{user}} and ${c.partner} share a couples app: together ${t.days} days${t.nextIn <= 14 ? `, anniversary in ${t.nextIn} days` : ''}.${c.quiz?.mine ? ` {{user}}'s love language: ${LOVE_LANGS[c.quiz.mine]}.` : ''}`);
    }
    if (on('wedding')) {
        const w = wed(); const n = daysToWedding();
        if (w.partner && n !== null) s.push(n > 0 ? `{{user}} is engaged to ${w.partner}; the wedding is in ${n} days (${fmtDay(isoToDay(w.date))}).${w.party.length ? ` Wedding party: ${w.party.join(', ')}.` : ''}${w.bach ? ` Bachelorette/bachelor party: ${w.bach.title}.` : ''}` : n === 0 || w.dayStarted && n > -2 ? `Today is {{user}} and ${w.partner}'s wedding day.` : `{{user}} and ${w.partner} are married (wedding was ${fmtDay(isoToDay(w.date))}).`);
    }
    return s;
}
export function lifeBadge(id) {
    if (id === 'snap') return unopenedSnaps() + bestFriends().filter((f) => streakState(f) === 'dying').length;
    if (id === 'door') return unseenDoor();
    if (id === 'tarot') return dailyCard() ? 0 : 1;
    if (id === 'couple') { const c = couple(); return c.partner ? c.notes.filter((n) => n.from !== 'me' && fresh(n, 6) && !n.read).length : 0; }
    if (id === 'wedding') { const w = wed(); return w.partner ? w.tasks.filter((t) => !t.done && (taskDue(t) ?? 1e9) < today()).length : 0; }
    return 0;
}
export function markNotesRead() { let n = 0; for (const x of couple().notes) if (x.from !== 'me' && !x.read) { x.read = true; n++; } if (n) saveMeta(); }

