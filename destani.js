import { glamFromPurchase, pantryFromPurchase } from './more-apps.js';
// Destani's Phone: the extra apps (Stores, DoorDash, Music, Find My, Camera, Weather, Health, Burner,
// Snoop, Cash, Stocks & Crypto, Bets, Gigs, Horoscope, Truth or Dare, Pet, Voicemail, Cryptid Map,
// Dream Journal, Ex Files, Closet, Scratch-Offs).
//
// How it works, same as the rest of the phone:
//  - The story can write hidden tags, e.g. <!--tel:vm:{"from":"Liam","text":"call me back"}-->.
//    They are read back from the chat every time, so a swipe or a deleted message takes them with it.
//  - What the player does in these apps is saved with the chat (chat metadata, "destani").
//  - Recent player actions are told to the model, so the story can react to them.
import { getMeta, saveMeta, getPhoneMessageText, stripThink, isPhoneAppInstalled, getThreadList, getRpNow } from './state.js';
import { generateRaw } from '../../../../script.js';
import { getBank, addTransaction, fmtMoney } from './bank.js';
import { nfInjectState } from './netflix.js';
import { obInjectState, absorbObTags, newObToasts } from './obgyn.js';
import { absorbLifeTags, lifeTagLines, lifeState } from './life.js';
import { makeImage } from './photo-gen.js';

export const DP_APPS = ['stores', 'food', 'music', 'findmy', 'camera', 'weather', 'health', 'burner', 'snoop', 'cash', 'stocks', 'bets',
    'gigs', 'horoscope', 'tod', 'pet', 'voicemail', 'cryptids', 'dreams', 'exfiles', 'closet', 'scratch', 'netflix', 'obgyn', 'snap', 'door', 'tarot', 'couple', 'wedding'];
const KINDS = 'vm|burner|cash|ex|cryptid|wx|loc|delivery|gig|health|song|stock|pet|nf|ob|snap|door|couple|wed|closet|dream';
const TAG_RE = new RegExp(`<!--\\s*tel:(${KINDS}):(\\{[\\s\\S]*?\\})\\s*-->`, 'gi');
const FRESH = 6;

// ---------- small helpers ----------
export function hash32(v) {
    let h = 2166136261;
    for (const ch of String(v)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
}
export function seeded(seed) {
    let a = (typeof seed === 'number' ? seed : hash32(seed)) >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function safeJson(raw) {
    try { return JSON.parse(raw); } catch { /* try again */ }
    try { return JSON.parse(String(raw).replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, '$1')); } catch { return null; }
}
export const str = (v, max = 400) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : (typeof v === 'number' ? String(v) : ''));
export const norm = (v) => str(v).toLowerCase();
const num = (v, d = 0) => { if (v === undefined || v === null || v === '') return d; const n = Number(String(v ?? '').replace(/[^0-9.+-]/g, '')); return Number.isFinite(n) ? n : d; };
export const id8 = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export function chatMessages() { try { return SillyTavern.getContext()?.chat || []; } catch { return []; } }
export const chatLen = () => chatMessages().length;
export function storyName() { try { return SillyTavern.getContext()?.name1 || 'You'; } catch { return 'You'; } }
export function charName() { try { return SillyTavern.getContext()?.name2 || ''; } catch { return ''; } }
export const stamp = () => ({ at: Date.now(), chatLength: chatLen() });
export const fresh = (x, n = FRESH) => !!x && chatLen() - (x.chatLength || 0) <= n;
export const ago = (x) => { const n = chatLen() - (x?.chatLength || 0); return n <= 0 ? 'just now' : n === 1 ? '1 message ago' : `${n} messages ago`; };
export function parseJsonObject(text) {
    const t = String(text || '').replace(/```(?:json)?/gi, '');
    const a = t.indexOf('{'); const b = t.lastIndexOf('}');
    return a >= 0 && b > a ? safeJson(t.slice(a, b + 1)) : null;
}
export function recentStory(max = 12) {
    const chat = chatMessages(); const lines = [];
    for (let i = chat.length - 1; i >= 0 && lines.length < max; i--) {
        const m = chat[i];
        if (!m || m.is_system) continue;
        const t = stripThink(String(m.mes || '')).replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        if (t) lines.unshift(`${m.is_user ? storyName() : (m.name || 'Narrator')}: ${t.slice(0, 500)}`);
    }
    return lines.join('\n') || '(the story has just started)';
}
/** People the phone knows: the character and everyone in Messages. */
export function people() {
    const out = []; const seen = new Set();
    const add = (n) => { n = str(n, 60); if (n && !seen.has(norm(n)) && norm(n) !== norm(storyName())) { seen.add(norm(n)); out.push(n); } };
    add(charName());
    try { for (const t of getThreadList()) if (!t.isGroup) add(t.name); } catch { /* no contacts yet */ }
    return out.slice(0, 30);
}
async function ask(prompt, length = 900) {
    const raw = await generateRaw({ prompt, responseLength: length });
    const obj = parseJsonObject(raw);
    if (!obj) throw new Error('No answer came back. Try again.');
    return obj;
}
const storyBlock = () => `RECENT STORY:\n${recentStory(10)}`;
const ADULT = 'Everyone involved is an adult. Anyone under 18 is never part of sexual or flirty content.';

// ---------- money ----------
const RATES = { USD: 1, EUR: .92, GBP: .79, RUB: 90, JPY: 150, KRW: 1350, INR: 83, UAH: 40, KZT: 480, CNY: 7.2, TRY: 32, CAD: 1.36, AUD: 1.5, MXN: 17, BRL: 5 };
const rate = () => RATES[String(getBank().currency || 'USD').toUpperCase()] || 1;
/** Dollars in the bank's currency. */
export const local = (usd) => Math.round(usd * rate() * 100) / 100;
export const money = (usd) => fmtMoney(local(usd));
export const balance = () => getBank().balance;
export function spend(usd, label, category = 'shopping') {
    const amt = local(usd);
    if (!(amt > 0)) throw new Error('Enter an amount.');
    if (getBank().balance < amt) throw new Error(`Not enough money (${fmtMoney(amt)} needed).`);
    addTransaction({ amount: -amt, label: str(label, 60), category, appPurchase: true });
    return amt;
}
export function earn(usd, label, category = 'income') {
    const amt = local(usd);
    if (amt > 0) addTransaction({ amount: amt, label: str(label, 60), category });
    return amt;
}

// ---------- what the player did (saved with the chat) ----------
export function dpStore() {
    const m = getMeta();
    if (!m.destani || typeof m.destani !== 'object' || Array.isArray(m.destani)) m.destani = {};
    const g = m.destani;
    const arr = (k) => { if (!Array.isArray(g[k])) g[k] = []; };
    const obj = (k) => { if (!g[k] || typeof g[k] !== 'object' || Array.isArray(g[k])) g[k] = {}; };
    arr('log');        // actions the story should hear about: { app, text, at, chatLength }
    arr('searches');   // Stores/DoorDash: { id, mode, query, stores:[...], at }
    arr('cart');       // { store, storeId, mode, item, price, qty }
    arr('orders');     // { id, mode, store, items, total, eta, at, chatLength }
    arr('playlists');  // { id, title, mood, songs:[{title, artist}], at }
    if (g.playing !== null && typeof g.playing !== 'object') g.playing = null; // { title, artist, at, chatLength }
    obj('located');    // name -> { place, note, at, chatLength }
    obj('sharing');    // name -> true
    arr('photos');     // { id, subject, caption, filter, hue, at, chatLength }
    if (g.weather !== null && typeof g.weather !== 'object') g.weather = null; // generated forecast
    arr('moods');      // Health log: { id, mood, sleep, water, note, at, chatLength }
    arr('burner');     // threads: { id, to, number, msgs:[{ mine, text, at }] }
    arr('dossiers');   // Snoop: { id, name, ... }
    arr('cashTx');     // { id, dir, who, amount, note, at, chatLength }
    obj('cashDone');   // tag key -> 'paid' | 'declined' | 'claimed'
    obj('holdings');   // symbol -> { qty, cost }
    arr('bets');       // { id, slate, game, pick, stake, odds, at, chatLength, settled, won, payout }
    arr('gigList');    // generated gigs
    if (g.gig !== null && typeof g.gig !== 'object') g.gig = null; // the gig you're on
    arr('gigDone');    // finished gigs: { title, pay, tip, rating, at }
    if (typeof g.sign !== 'string') g.sign = '';
    obj('readings');   // dayKey -> reading
    arr('tod');        // Truth or Dare sent: { id, who, kind, spice, text, at, chatLength }
    if (g.pet !== null && typeof g.pet !== 'object') g.pet = null; // { kind, name, born, fedAt, pettedAt, walkedAt, ... }
    obj('vmHeard');    // tag key -> true
    arr('greeting');
    arr('sightings');  // generated + posted cryptid sightings
    arr('dreams');     // { id, title, text, mood, haunt, meaning, at, chatLength }
    arr('exes');       // { id, name, when, ended, flags:[], rating, back, notes, tea, at }
    arr('closet');     // { id, name, slot, color }
    if (g.outfit !== null && typeof g.outfit !== 'object') g.outfit = null; // { items:[ids], text, at, chatLength }
    arr('tickets');    // scratch tickets: { id, game, cost, cells:[], prize, scratched, at }
    obj('seen');       // tag key -> true (already announced)
    return g;
}
export function logAction(app, text) {
    const g = dpStore();
    g.log.push({ app, text: str(text, 400), ...stamp() });
    if (g.log.length > 60) g.log.splice(0, g.log.length - 60);
}

// ---------- what the story established (rebuilt from the chat) ----------
export function dpState() {
    const s = { vm: [], burnerIn: [], cash: [], exNews: [], cryptids: [], wx: null, loc: new Map(), deliveries: new Map(), gigNews: [], health: [], songs: [], shocks: [], petNews: [], nf: [], ob: [], keys: [] };
    const chat = chatMessages();
    for (let i = 0; i < chat.length; i++) {
        const msg = chat[i];
        if (!msg || msg.is_user) continue;
        const raw = getPhoneMessageText(msg, i);
        if (!raw || !new RegExp(`tel:(${KINDS}):`, "i").test(raw)) continue;
        const text = stripThink(raw);
        const occ = {};
        TAG_RE.lastIndex = 0;
        let hit;
        while ((hit = TAG_RE.exec(text)) !== null) {
            const kind = hit[1].toLowerCase();
            const j = safeJson(hit[2]);
            if (!j || typeof j !== 'object') continue;
            const base = `${kind}:${hash32(hit[2]).toString(36)}:${String(msg.send_date || i)}`;
            const n = occ[base] = (occ[base] || 0) + 1;
            const key = `${base}#${n}`;
            s.keys.push({ key, kind, j, index: i });
            const row = { key, index: i };
            if (kind === 'vm') { const from = str(j.from, 60); const t = str(j.text, 600); if (from && t) s.vm.push({ ...row, from, text: t, mood: str(j.mood, 30), secs: Math.max(4, Math.min(90, num(j.seconds, Math.round(t.length / 14) + 3))) }); }
            else if (kind === 'burner') { const from = str(j.from || j.to, 60); const t = str(j.text, 500); if (from && t) s.burnerIn.push({ ...row, from, text: t }); }
            else if (kind === 'cash') { const who = str(j.from || j.to, 60); const amt = Math.abs(num(j.amount)); if (who && amt) s.cash.push({ ...row, who, amount: amt, note: str(j.note, 80), type: norm(j.type) === 'request' ? 'request' : 'sent' }); }
            else if (kind === 'ex') { const name = str(j.name, 60); if (name) s.exNews.push({ ...row, name, note: str(j.note || j.text, 300) }); }
            else if (kind === 'cryptid') { const c = str(j.creature || j.name, 60); if (c) s.cryptids.push({ ...row, creature: c, place: str(j.place, 80), note: str(j.note || j.text, 300), story: true }); }
            else if (kind === 'wx') s.wx = { ...row, place: str(j.place, 60), temp: num(j.temp, NaN), cond: str(j.cond || j.condition, 40), high: num(j.high, NaN), low: num(j.low, NaN), unit: /c/i.test(str(j.unit)) ? 'C' : 'F' };
            else if (kind === 'loc') { const name = str(j.name, 60); if (name) s.loc.set(norm(name), { ...row, name, place: str(j.place, 100), note: str(j.note, 200) }); }
            else if (kind === 'delivery') { const store = str(j.store, 80); if (store) s.deliveries.set(norm(store), { ...row, store, status: norm(j.status) || 'on the way', note: str(j.note, 200) }); }
            else if (kind === 'gig') s.gigNews.push({ ...row, title: str(j.title, 80), note: str(j.note, 240), tip: Math.max(0, num(j.tip)) });
            else if (kind === 'health') { const ev = str(j.event || j.condition, 60); if (ev) s.health.push({ ...row, event: ev, note: str(j.note, 240), status: norm(j.status) }); }
            else if (kind === 'song') { const t = str(j.title, 80); if (t) s.songs.push({ ...row, from: str(j.from, 60), title: t, artist: str(j.artist, 60), note: str(j.note, 160) }); }
            else if (kind === 'stock') { const sym = str(j.symbol, 8).toUpperCase().replace(/^\$/, ''); const mv = num(j.move); if (sym && mv) s.shocks.push({ ...row, symbol: sym, move: Math.max(-80, Math.min(300, mv)), note: str(j.note, 160) }); }
            else if (kind === 'ob') s.ob.push({ ...row, j });
            else if (kind === 'nf') { const show = str(j.show || j.title, 60); if (show) s.nf.push({ ...row, from: str(j.from, 60), show, note: str(j.note, 200), type: norm(j.type) === 'ahead' ? 'ahead' : 'rec' }); }
            else if (kind === 'pet') s.petNews.push({ ...row, note: str(j.note || j.event, 240) });
        }
    }
    return s;
}

// ---------- Stores & DoorDash ----------
export const FOOD_CHIPS = ['Pizza', 'Sushi', 'Tacos', 'Burgers', 'Wings', 'Thai', 'Late night', 'Dessert', 'Coffee', 'Breakfast'];
export const STORE_CHIPS = ['Dispensary delivery', 'Liquor store', 'Vape shop', 'Pharmacy', 'Flowers', 'Lingerie', 'Thrift', 'Witchy shop', 'Gas station snacks', 'Sex shop'];
export async function searchStores(query, mode = 'stores') {
    query = str(query, 120);
    if (!query) throw new Error('Type what you are looking for.');
    const food = mode === 'food';
    const obj = await ask(`You are the search results of a ${food ? 'food delivery app (like DoorDash)' : 'local store and delivery search app'} on ${storyName()}'s phone, in an ongoing roleplay.
They searched for: "${query}". Make up 5 local ${food ? 'restaurants' : 'stores or sellers'} that fit the search and the story's setting (city, era, tone). Be specific and fun: real-sounding names, a vibe, honest ratings. Prices in US dollars. ${food ? '' : 'Anything legal-grey (like weed delivery) is fine where the setting allows it; give it a believable local shop.'}
${storyBlock()}

Return JSON only: {"stores":[{"name":"","tagline":"one short line","rating":4.6,"eta":"25-35 min","fee":2.99,"items":[{"name":"","price":12.5,"desc":"short"}]}]} with 5-7 items per store.`, 1800);
    const stores = (Array.isArray(obj.stores) ? obj.stores : []).slice(0, 6).map((st) => ({
        id: 's' + id8(), name: str(st?.name, 60), tagline: str(st?.tagline, 100), rating: Math.max(1, Math.min(5, num(st?.rating, 4.5))),
        eta: str(st?.eta, 20) || '30-45 min', fee: Math.max(0, Math.min(25, num(st?.fee, 2.99))),
        items: (Array.isArray(st?.items) ? st.items : []).slice(0, 9).map((it) => ({ name: str(it?.name, 60), price: Math.max(.5, Math.min(2000, num(it?.price, 10))), desc: str(it?.desc, 120) })).filter((it) => it.name),
    })).filter((st) => st.name && st.items.length);
    if (!stores.length) throw new Error('No stores came up. Try other words.');
    const g = dpStore();
    g.searches.unshift({ id: 'q' + id8(), mode, query, stores, at: Date.now() });
    g.searches = g.searches.filter((q, i, a) => a.findIndex((x) => x.mode === q.mode && norm(x.query) === norm(q.query)) === i).slice(0, 12);
    saveMeta();
    return g.searches[0];
}
export function findStore(storeId) {
    for (const q of dpStore().searches) { const st = q.stores.find((x) => x.id === storeId); if (st) return { ...st, mode: q.mode }; }
    const fav = favStores().find((x) => x.id === storeId); if (fav) return { ...fav };
    return null;
}
// Favorite stores stay on the Stores/DoorDash home even after old searches roll off
export function favStores(mode = null) { const g = dpStore(); if (!Array.isArray(g.favStores)) g.favStores = []; return mode ? g.favStores.filter((x) => (x.mode === 'food') === (mode === 'food')) : g.favStores; }
export function isFavStore(id) { return favStores().some((x) => x.id === id); }
export function toggleFavStore(id) {
    const g = dpStore(), list = favStores();
    if (list.some((x) => x.id === id)) { g.favStores = list.filter((x) => x.id !== id); saveMeta(); return false; }
    const st = findStore(id); if (!st) throw new Error('That store is gone.');
    g.favStores = [{ ...st, favAt: Date.now() }, ...list].slice(0, 30); saveMeta(); return true;
}
export function addToCart(storeId, itemIdx) {
    const st = findStore(storeId); const it = st?.items[itemIdx];
    if (!it) throw new Error('That item is gone.');
    const g = dpStore();
    if (g.cart.length && (g.cart[0].storeId !== storeId)) g.cart = []; // one store at a time
    const line = g.cart.find((c) => c.item === it.name);
    if (line) line.qty += 1; else g.cart.push({ storeId, store: st.name, mode: st.mode, item: it.name, price: it.price, qty: 1 });
    saveMeta();
}
export function changeCart(i, delta) { const g = dpStore(); const c = g.cart[i]; if (!c) return; c.qty += delta; if (c.qty <= 0) g.cart.splice(i, 1); saveMeta(); }
export function cartTotal(tip = 0) {
    const g = dpStore(); if (!g.cart.length) return { sub: 0, fee: 0, tip: 0, total: 0 };
    const sub = g.cart.reduce((n, c) => n + c.price * c.qty, 0);
    const fee = findStore(g.cart[0].storeId)?.fee ?? 2.99;
    return { sub, fee, tip, total: Math.round((sub + fee + tip) * 100) / 100 };
}
export function checkout(tip = 0) {
    const g = dpStore();
    if (!g.cart.length) throw new Error('Your cart is empty.');
    const t = cartTotal(tip);
    const st = findStore(g.cart[0].storeId);
    spend(t.total, `${g.cart[0].mode === 'food' ? 'DoorDash' : 'Order'}: ${g.cart[0].store}`);
    const items = g.cart.map((c) => `${c.qty}× ${c.item}`).join(', ');
    g.orders.unshift({ id: 'o' + id8(), mode: g.cart[0].mode, store: g.cart[0].store, items, total: t.total, eta: st?.eta || '30-45 min', ...stamp() });
    g.orders = g.orders.slice(0, 30);
    logAction(g.cart[0].mode === 'food' ? 'food' : 'stores', `ordered ${items} from ${g.cart[0].store} for delivery (arrives in about ${st?.eta || '30-45 min'}). The order is real: a driver brings it in the story.`);
    if (g.cart[0].mode !== 'food') for (const c of g.cart) { if (!closetFromPurchase(c.item, { hint: st?.items?.find((x) => x.name === c.item)?.desc || '', from: c.store, save: false })) { try { glamFromPurchase(c.item, c.store) || pantryFromPurchase(c.item, c.store); } catch { /* optional */ } } }
    g.cart = [];
    saveMeta();
    return t.total;
}
export function orderStatus(o, s = dpState()) {
    const d = s.deliveries.get(norm(o.store));
    if (d && d.index >= (o.chatLength || 0) - 1) return d.status;
    const n = chatLen() - (o.chatLength || 0);
    return n >= 8 ? 'delivered' : n >= 2 ? 'on the way' : 'preparing';
}

// ---------- Music ----------
export const MOODS = ['Midnight drive', 'Sad girl hours', 'Villain era', 'Getting ready', 'Witchy', 'Heartbreak', 'Gym', 'Rainy day', 'Slow dance', 'Main character'];
export async function makePlaylist(mood) {
    mood = str(mood, 80); if (!mood) throw new Error('Pick a mood.');
    const obj = await ask(`Make a 10-song playlist for "${mood}" for a music app in a roleplay. Use real, well-known songs that fit the mood and the story's era and setting. ${storyBlock()}
Return JSON only: {"title":"a fun playlist name","songs":[{"title":"","artist":""}]}`, 700);
    const songs = (Array.isArray(obj.songs) ? obj.songs : []).map((x) => ({ title: str(x?.title, 70), artist: str(x?.artist, 60) })).filter((x) => x.title).slice(0, 12);
    if (!songs.length) throw new Error('No songs came back. Try again.');
    const g = dpStore();
    g.playlists.unshift({ id: 'p' + id8(), title: str(obj.title, 50) || mood, mood, songs, at: Date.now() });
    g.playlists = g.playlists.slice(0, 15);
    saveMeta();
}
export function play(song, share = false) {
    const g = dpStore();
    g.playing = { title: str(song.title, 70), artist: str(song.artist, 60), share, ...stamp() };
    if (share) logAction('music', `put on "${g.playing.title}" by ${g.playing.artist} (playing out loud, people nearby can hear it).`);
    saveMeta();
}
export function stopMusic() { dpStore().playing = null; saveMeta(); }

// ---------- Find My ----------
export async function locate(name) {
    name = str(name, 60); if (!name) return;
    const obj = await ask(`On ${storyName()}'s phone, Find My shows where ${name} is right now in an ongoing roleplay. Decide a believable current location from the story (or a likely one if the story doesn't say). Only places, no private thoughts. ${storyBlock()}
Return JSON only: {"place":"short place name","note":"one short line, e.g. 'stopped here 12 min ago'"}`, 300);
    const g = dpStore();
    g.located[norm(name)] = { name, place: str(obj.place, 100) || 'Unknown', note: str(obj.note, 140), ...stamp() };
    saveMeta();
}
export function setSharing(name, on) {
    const g = dpStore();
    if (on) { g.sharing[norm(name)] = name; logAction('findmy', `started sharing their live location with ${name}.`); }
    else { delete g.sharing[norm(name)]; logAction('findmy', `stopped sharing their location with ${name}.`); }
    saveMeta();
}

// ---------- Camera ----------
export const FILTERS = [['none', 'Natural'], ['noir', 'Noir'], ['vintage', 'Vintage'], ['dream', 'Dreamy'], ['night', 'Night vision'], ['ghost', 'Ghost cam']];
export async function snapPhoto(subject, filter, { real = false, aspect = '1:1', onStatus = () => {} } = {}) {
    subject = str(subject, 300) || 'whatever is in front of me right now';
    const obj = await ask(`${storyName()} takes a photo with their phone camera in an ongoing roleplay. Subject: ${subject}. Filter: ${filter}. Describe exactly what the photo shows, as a vivid two-sentence image description based on the current scene. ${filter === 'ghost' ? 'Ghost cam may catch one faint, eerie detail that is not visible to the eye.' : ''} ${storyBlock()}
Return JSON only: {"caption":"short title for the photo","description":"what the photo shows"}`, 400);
    const g = dpStore();
    const p = { id: 'ph' + id8(), subject, filter, caption: str(obj.caption, 60) || 'Photo', description: str(obj.description, 500), hue: hash32(subject + Date.now()) % 360, ...stamp() };
    if (real) {
        onStatus('Developing the photo…');
        const look = { noir: 'black and white film', vintage: 'faded vintage film photo', dream: 'soft dreamy glow', night: 'green night-vision camera', ghost: 'grainy low-light photo with one faint eerie detail' }[filter];
        p.image = await makeImage(`${subject}. ${p.description}${look ? ` Style: ${look}.` : ''}`, { aspect, onStatus });
        p.aspect = aspect;
    }
    g.photos.unshift(p); g.photos = g.photos.slice(0, 60);
    logAction('camera', `took a photo of ${subject}.`);
    saveMeta();
    return p;
}
export function deletePhoto(id) { const g = dpStore(); g.photos = g.photos.filter((p) => p.id !== id); saveMeta(); }

// ---------- Weather ----------
export function moonPhase(date = getRpNow()) {
    const days = (date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000;
    const p = ((days % 29.530588) + 29.530588) % 29.530588 / 29.530588;
    const names = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
    return { name: names[Math.round(p * 8) % 8], frac: p };
}
export async function weatherFromStory() {
    const obj = await ask(`A weather app on ${storyName()}'s phone in an ongoing roleplay. Work out where the story is and the season and time, then give the forecast there. ${storyBlock()}
Return JSON only: {"place":"city or area","unit":"F","temp":61,"cond":"Foggy","high":64,"low":52,"humidity":80,"wind":"6 mph","hourly":[{"time":"9 PM","temp":58,"cond":"Fog"}],"days":[{"day":"Tue","high":66,"low":50,"cond":"Rain"}],"note":"one cozy or eerie line about tonight"} with 6 hourly and 5 days.`, 900);
    const g = dpStore();
    const cond = (v) => str(v, 30) || 'Clear';
    g.weather = {
        place: str(obj.place, 60) || 'Here', unit: /c/i.test(str(obj.unit)) ? 'C' : 'F', temp: num(obj.temp, 60), cond: cond(obj.cond), high: num(obj.high, 65), low: num(obj.low, 50),
        humidity: num(obj.humidity, 60), wind: str(obj.wind, 20), note: str(obj.note, 160),
        hourly: (Array.isArray(obj.hourly) ? obj.hourly : []).slice(0, 8).map((h) => ({ time: str(h?.time, 8), temp: num(h?.temp, 60), cond: cond(h?.cond) })),
        days: (Array.isArray(obj.days) ? obj.days : []).slice(0, 6).map((d) => ({ day: str(d?.day, 5), high: num(d?.high, 65), low: num(d?.low, 50), cond: cond(d?.cond) })),
        ...stamp(),
    };
    saveMeta();
}
export function weatherIcon(cond) {
    const c = norm(cond);
    if (/thunder|storm|lightning/.test(c)) return 'fa-cloud-bolt';
    if (/snow|sleet|flurr/.test(c)) return 'fa-snowflake';
    if (/rain|shower|drizzle/.test(c)) return 'fa-cloud-rain';
    if (/fog|mist|haze|smog/.test(c)) return 'fa-smog';
    if (/wind/.test(c)) return 'fa-wind';
    if (/cloud|overcast/.test(c)) return /part/.test(c) ? 'fa-cloud-sun' : 'fa-cloud';
    if (/night|moon/.test(c)) return 'fa-moon';
    return 'fa-sun';
}

// ---------- Health ----------
export const MOODS_HEALTH = [['great', 'fa-face-grin-stars', 'Great'], ['good', 'fa-face-smile', 'Good'], ['meh', 'fa-face-meh', 'Meh'], ['low', 'fa-face-frown', 'Low'], ['awful', 'fa-face-sad-cry', 'Awful'], ['anxious', 'fa-face-grimace', 'Anxious']];
export function dayKey(d = getRpNow()) { return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
export function healthToday() {
    const r = seeded('steps' + dayKey() + storyName());
    const hour = getRpNow().getHours();
    const part = Math.max(.08, Math.min(1, (hour - 6) / 16));
    const steps = Math.round((3500 + r() * 9000) * part);
    const s = dpState();
    const hurt = s.health.slice(-3).some((h) => !/better|healed|fine|recovered/.test(h.status + ' ' + norm(h.event)));
    const recent = chatLen() - (s.health.at(-1)?.index ?? -99) < 4;
    return { steps, miles: Math.round(steps / 2100 * 10) / 10, heart: Math.round(62 + r() * 18 + (recent ? 22 : 0)), sleep: Math.round((5 + r() * 3.5) * 10) / 10, hurt };
}
export function logMood({ mood, sleep, water, note }) {
    const g = dpStore();
    const row = { id: 'm' + id8(), mood: str(mood, 20) || 'good', sleep: Math.max(0, Math.min(16, num(sleep))), water: Math.max(0, Math.min(20, Math.round(num(water)))), note: str(note, 200), ...stamp() };
    g.moods.unshift(row); g.moods = g.moods.slice(0, 40);
    logAction('health', `logged feeling ${row.mood}${row.note ? ` ("${row.note}")` : ''}${row.sleep ? `, slept ${row.sleep}h` : ''}.`);
    saveMeta();
}

// ---------- Burner ----------
export function burnerNumber() { const r = seeded('burner' + storyName() + (getMeta().destani?.burnerSeed || '')); return `(${200 + Math.floor(r() * 700)}) 555-${String(Math.floor(r() * 10000)).padStart(4, '0')}`; }
export function newBurnerNumber() { const g = dpStore(); g.burnerSeed = id8(); g.burner = []; saveMeta(); }
export async function burnerSend(to, text) {
    to = str(to, 60); text = str(text, 500);
    if (!to || !text) throw new Error('Who to, and what to say?');
    const g = dpStore();
    let th = g.burner.find((t) => norm(t.to) === norm(to));
    if (!th) { th = { id: 'b' + id8(), to, msgs: [] }; g.burner.unshift(th); }
    th.msgs.push({ mine: true, text, at: Date.now() });
    saveMeta();
    const history = th.msgs.slice(-10).map((m) => `${m.mine ? 'UNKNOWN NUMBER' : to}: ${m.text}`).join('\n');
    const obj = await ask(`In an ongoing roleplay, ${to} gets a text from an UNKNOWN number (a burner). They do not know it is ${storyName()} unless they could truly guess from the words. Reply as ${to} would, in character: curious, suspicious, flirty, annoyed, whatever fits them. Short texting style. ${ADULT}
${storyBlock()}

THE TEXTS SO FAR:
${history}

Return JSON only: {"reply":"${to}'s text back","guess":"who they suspect it is, or empty"}`, 400);
    th.msgs.push({ mine: false, text: str(obj.reply, 500) || '?', guess: str(obj.guess, 60), at: Date.now() });
    logAction('burner', `has been texting ${to} anonymously from a burner number. ${to} does not know who it is${obj.guess ? ` (they suspect ${str(obj.guess, 60)})` : ''}. Last burner text: "${text}".`);
    saveMeta();
}
export function deleteBurnerThread(id) { const g = dpStore(); g.burner = g.burner.filter((t) => t.id !== id); saveMeta(); }

// ---------- Snoop ----------
export async function snoop(name) {
    name = str(name, 60); if (!name) throw new Error('Type a name.');
    const obj = await ask(`Snoop is a people-search app on ${storyName()}'s phone in an ongoing roleplay. Look up "${name}". Make a juicy but believable dossier from what is public or findable: socials, job, relationship status, where they hang out, rumors, and red or green flags. Use what the story established; invent fitting details for anything unknown. No real private data like full addresses or ID numbers.
${storyBlock()}

Return JSON only: {"name":"","age":"","job":"","status":"relationship status","area":"neighborhood","socials":["@handle on app"],"hangouts":["place"],"rumors":["short rumor"],"flags":[{"kind":"red|green","text":"short"}],"vibe":"one-line summary"}`, 900);
    const arr = (v, n, m) => (Array.isArray(v) ? v : []).map((x) => str(x, m)).filter(Boolean).slice(0, n);
    const d = {
        id: 'd' + id8(), name: str(obj.name, 60) || name, age: str(obj.age, 10), job: str(obj.job, 80), status: str(obj.status, 60), area: str(obj.area, 80),
        socials: arr(obj.socials, 5, 60), hangouts: arr(obj.hangouts, 4, 60), rumors: arr(obj.rumors, 4, 160), vibe: str(obj.vibe, 160),
        flags: (Array.isArray(obj.flags) ? obj.flags : []).slice(0, 6).map((f) => ({ red: norm(f?.kind) !== 'green', text: str(f?.text, 100) })).filter((f) => f.text),
        ...stamp(),
    };
    const g = dpStore();
    g.dossiers = [d, ...g.dossiers.filter((x) => norm(x.name) !== norm(d.name))].slice(0, 20);
    logAction('snoop', `looked ${d.name} up on a people-search app (they don't know).`);
    saveMeta();
    return d;
}
export function deleteDossier(id) { const g = dpStore(); g.dossiers = g.dossiers.filter((d) => d.id !== id); saveMeta(); }

// ---------- Cash ----------
export const cashtag = () => dpStore().cashtag || ('$' + (storyName().replace(/[^A-Za-z0-9]/g, '') || 'me') + 'x');
export function cashSend(who, usd, note) {
    who = str(who, 60); if (!who) throw new Error('Who are you paying?');
    const amt = spend(Math.abs(num(usd)), `Cash App to ${who}`, 'перевод');
    const g = dpStore();
    g.cashTx.unshift({ id: 'c' + id8(), dir: 'out', who, amount: amt, note: str(note, 80), ...stamp() });
    logAction('cash', `sent ${fmtMoney(amt)} to ${who} on Cash App${note ? ` for "${str(note, 80)}"` : ''}. ${who} gets a notification.`);
    saveMeta();
}
export function cashRequest(who, usd, note) {
    who = str(who, 60); const amt = local(Math.abs(num(usd)));
    if (!who || !amt) throw new Error('Who, and how much?');
    const g = dpStore();
    g.cashTx.unshift({ id: 'c' + id8(), dir: 'req', who, amount: amt, note: str(note, 80), ...stamp() });
    logAction('cash', `requested ${fmtMoney(amt)} from ${who} on Cash App${note ? ` for "${str(note, 80)}"` : ''}. ${who} decides in the story whether to pay (if they pay: <!--tel:cash:{"from":"${who}","amount":${amt},"note":"..."}-->).`);
    saveMeta();
}
/** Money or requests the story sent: take the money in, or pay / decline a request. */
export function cashAnswer(key, action) {
    const s = dpState(); const c = s.cash.find((x) => x.key === key); if (!c) return;
    const g = dpStore();
    if (g.cashDone[key]) return;
    if (c.type === 'sent' && action === 'claim') { addTransaction({ amount: c.amount, label: `Cash App from ${c.who}`, category: 'перевод' }); g.cashDone[key] = 'claimed'; }
    else if (c.type === 'request' && action === 'pay') {
        if (getBank().balance < c.amount) throw new Error('Not enough money.');
        addTransaction({ amount: -c.amount, label: `Cash App to ${c.who}`, category: 'перевод', appPurchase: true });
        g.cashDone[key] = 'paid'; logAction('cash', `paid ${c.who}'s request of ${fmtMoney(c.amount)}${c.note ? ` for "${c.note}"` : ''}.`);
    } else if (action === 'decline') { g.cashDone[key] = 'declined'; if (c.type === 'request') logAction('cash', `declined ${c.who}'s Cash App request of ${fmtMoney(c.amount)}.`); }
    saveMeta();
}

// ---------- Stocks & Crypto ----------
export const TICKERS = [
    ['NVDA', 'Nvidia', 'stock', 140, .028], ['AAPL', 'Apple', 'stock', 225, .015], ['TSLA', 'Tesla', 'stock', 250, .04], ['AMZN', 'Amazon', 'stock', 190, .018],
    ['GME', 'GameStop', 'stock', 24, .07], ['HEX', 'Hex Cosmetics', 'stock', 38, .03], ['GRAVE', 'Gravestone Realty', 'stock', 12, .045],
    ['BTC', 'Bitcoin', 'crypto', 98000, .035], ['ETH', 'Ethereum', 'crypto', 3400, .045], ['DOGE', 'Dogecoin', 'crypto', .32, .08],
    ['COFFIN', 'CoffinCoin', 'crypto', .0042, .16], ['MOTH', 'Moth Token', 'crypto', 1.7, .12], ['BAT', 'Batwing', 'crypto', .25, .1],
].map(([sym, name, type, base, vol]) => ({ sym, name, type, base, vol }));
/** Price of a ticker at a point in the story (every message is one tick). Story tags can move it. */
export function priceSeries(sym, upto = chatLen(), back = 30, shocks = dpState().shocks) {
    const t = TICKERS.find((x) => x.sym === sym);
    if (!t) return [0];
    const r = seeded('mkt' + sym + (chatMessages()[0]?.send_date || storyName()));
    let p = t.base; const out = [];
    const start = Math.max(0, upto - back);
    for (let i = 0; i <= upto; i++) {
        const z = (r() + r() + r() - 1.5) * 1.15;
        p *= Math.exp(z * t.vol - t.vol * t.vol / 2 + .0006);
        for (const sh of shocks) if (sh.symbol === sym && sh.index === i - 1) p *= 1 + sh.move / 100;
        if (i >= start) out.push(p);
    }
    return out;
}
export const priceNow = (sym, shocks) => priceSeries(sym, chatLen(), 0, shocks).at(-1);
export function trade(sym, usd, side) {
    const g = dpStore(); const p = priceNow(sym);
    if (!(p > 0)) throw new Error('No price.');
    const h = g.holdings[sym] || (g.holdings[sym] = { qty: 0, cost: 0 });
    if (side === 'buy') {
        const amt = Math.abs(num(usd)); if (!amt) throw new Error('Enter an amount.');
        spend(amt, `Bought ${sym}`, 'investments');
        h.qty += amt / p; h.cost += amt;
        logAction('stocks', `bought $${amt.toFixed(2)} of ${sym}.`);
    } else {
        const want = usd === 'all' ? h.qty * p : Math.abs(num(usd));
        if (!(h.qty > 0)) throw new Error(`You don't own any ${sym}.`);
        const sell = Math.min(want, h.qty * p); const frac = sell / (h.qty * p);
        earn(sell, `Sold ${sym}`, 'investments');
        h.cost -= h.cost * frac; h.qty -= h.qty * frac;
        if (h.qty * p < .01) delete g.holdings[sym];
        logAction('stocks', `sold $${sell.toFixed(2)} of ${sym}.`);
    }
    saveMeta();
}

// ---------- Sports Betting ----------
const TEAMS = {
    Football: ['Ravens', 'Wolves', 'Vipers', 'Phantoms', 'Outlaws', 'Hornets', 'Reapers', 'Sharks', 'Stallions', 'Titans', 'Banshees', 'Coyotes'],
    Basketball: ['Night Owls', 'Flames', 'Comets', 'Panthers', 'Hex', 'Thunder', 'Crows', 'Lynx', 'Wraiths', 'Storm'],
    Hockey: ['Frost', 'Grizzlies', 'Krakens', 'Blades', 'Wardens', 'Moose'],
    Soccer: ['Rovers', 'United', 'Athletic', 'Wanderers', 'City', 'Rangers'],
};
const CITIES = ['Salem', 'Portland', 'Vegas', 'Chicago', 'Miami', 'Denver', 'Austin', 'Seattle', 'Boston', 'Detroit', 'New Orleans', 'Phoenix', 'Atlanta', 'Nashville'];
export const SLATE = 8; // messages per round of games
export function slate(n = Math.floor(chatLen() / SLATE)) {
    const r = seeded('slate' + n + storyName());
    const games = [];
    for (const sport of Object.keys(TEAMS)) {
        const pool = TEAMS[sport].slice();
        const pick = () => `${CITIES[Math.floor(r() * CITIES.length)]} ${pool.splice(Math.floor(r() * pool.length), 1)[0]}`;
        const home = pick(); const away = pick();
        const pHome = .3 + r() * .4;
        const odds = (p) => Math.max(1.12, Math.round((1 / p) * .93 * 100) / 100);
        const scale = { Football: 35, Basketball: 120, Hockey: 5, Soccer: 4 }[sport];
        const homeWins = r() < pHome;
        let a = Math.round(scale * (.55 + r() * .5)); let b = Math.round(a * (.55 + r() * .4));
        if (sport === 'Hockey' || sport === 'Soccer') { a = 1 + Math.floor(r() * scale); b = Math.floor(r() * a); }
        if (a === b) a += 1;
        games.push({ id: `${n}-${sport}`, sport, home, away, homeOdds: odds(pHome), awayOdds: odds(1 - pHome), winner: homeWins ? home : away, score: homeWins ? `${a}-${b}` : `${b}-${a}` });
    }
    return { n, games, endsAt: (n + 1) * SLATE };
}
export function placeBet(gameId, pick, usd) {
    const [n] = gameId.split('-'); const sl = slate(Number(n));
    if (sl.n !== Math.floor(chatLen() / SLATE)) throw new Error('Betting on that game has closed.');
    const game = sl.games.find((x) => x.id === gameId); if (!game) throw new Error('No such game.');
    const odds = pick === game.home ? game.homeOdds : game.awayOdds;
    const amt = spend(Math.abs(num(usd)), `Bet: ${pick}`, 'bets');
    const g = dpStore();
    g.bets.unshift({ id: 'bt' + id8(), slate: sl.n, game: gameId, label: `${game.away} @ ${game.home}`, pick, stake: amt, odds, ...stamp(), settled: false });
    logAction('bets', `bet ${fmtMoney(amt)} on the ${pick} (${game.sport}).`);
    saveMeta();
}
/** Pay out finished bets. Returns notices. */
export function settleBets() {
    const g = dpStore(); const out = []; const cur = Math.floor(chatLen() / SLATE);
    for (const b of g.bets) {
        if (b.settled || b.slate >= cur) continue;
        const game = slate(b.slate).games.find((x) => x.id === b.game);
        b.settled = true; b.won = game?.winner === b.pick; b.result = game ? `${game.winner} won ${game.score}` : '';
        if (b.won) { b.payout = Math.round(b.stake * b.odds * 100) / 100; addTransaction({ amount: b.payout, label: `Bet won: ${b.pick}`, category: 'bets' }); out.push({ text: `Bet won! +${fmtMoney(b.payout)} on the ${b.pick}`, icon: 'fa-sack-dollar', app: 'bets' }); }
        else out.push({ text: `Bet lost: ${b.result}`, icon: 'fa-face-frown', app: 'bets' });
    }
    if (out.length) saveMeta();
    return out;
}

// ---------- Gig Jobs ----------
const GIG_POOL = [
    ['Deliver 3 food orders', 'DoorDash', 18, 'fa-motorcycle'], ['Dog walking: two huskies', 'Rover', 25, 'fa-dog'], ['Assemble IKEA furniture', 'TaskRabbit', 60, 'fa-screwdriver-wrench'],
    ['Late-night airport ride', 'Rideshare', 42, 'fa-car'], ['Help someone move', 'TaskRabbit', 80, 'fa-truck-ramp-box'], ['Babysit a cat for the weekend', 'Rover', 55, 'fa-cat'],
    ['Wait in line for concert merch', 'Odd job', 35, 'fa-ticket'], ['Mystery shopper at a bar', 'Field Agent', 40, 'fa-martini-glass'], ['House-sit a creepy old house', 'Odd job', 120, 'fa-house-chimney-crack'],
    ['Photograph a wedding (backup)', 'Thumbtack', 150, 'fa-camera'], ['Clean out a storage unit', 'TaskRabbit', 70, 'fa-box-open'], ['Grocery run for a neighbor', 'Instacart', 22, 'fa-cart-shopping'],
];
export function gigBoard() {
    const g = dpStore();
    if (g.gigList.length) return g.gigList;
    const r = seeded('gigs' + Math.floor(chatLen() / 10) + storyName());
    const pool = GIG_POOL.slice();
    return Array.from({ length: 5 }, () => { const [title, app, pay, icon] = pool.splice(Math.floor(r() * pool.length), 1)[0]; return { id: 'g' + hash32(title).toString(36), title, app, pay: Math.round(pay * (.8 + r() * .5)), icon, where: '', note: '' }; });
}
export async function findGigs() {
    const obj = await ask(`A gig-work app (side hustles) on ${storyName()}'s phone in an ongoing roleplay. List 6 gigs available nearby that fit the setting: some normal (delivery, rides, dog walking), some odd or a little shady or spooky. Pay in US dollars.
${storyBlock()}
Return JSON only: {"gigs":[{"title":"","app":"which app or who posted it","pay":40,"where":"place","note":"one line"}]}`, 800);
    const icons = ['fa-briefcase', 'fa-car', 'fa-box', 'fa-dog', 'fa-ghost', 'fa-screwdriver-wrench'];
    const list = (Array.isArray(obj.gigs) ? obj.gigs : []).slice(0, 8).map((x, i) => ({ id: 'g' + id8() + i, title: str(x?.title, 80), app: str(x?.app, 30) || 'Gig', pay: Math.max(5, Math.min(2000, Math.round(num(x?.pay, 40)))), where: str(x?.where, 60), note: str(x?.note, 140), icon: icons[i % icons.length] })).filter((x) => x.title);
    if (!list.length) throw new Error('No gigs right now. Try again.');
    dpStore().gigList = list; saveMeta();
}
export function takeGig(id) {
    const g = dpStore();
    if (g.gig) throw new Error('Finish your current gig first.');
    const gig = gigBoard().find((x) => x.id === id); if (!gig) return;
    g.gig = { ...gig, ...stamp() };
    g.gigList = gigBoard().filter((x) => x.id !== id);
    logAction('gigs', `took a gig: "${gig.title}"${gig.where ? ` at ${gig.where}` : ''} for $${gig.pay}. The story can play it out; tips or problems: <!--tel:gig:{"title":"${gig.title}","note":"...","tip":0}-->.`);
    saveMeta();
}
export function finishGig() {
    const g = dpStore(); const gig = g.gig; if (!gig) return 0;
    if (chatLen() - gig.chatLength < 2) throw new Error('You just started. Play it out in the story a bit first.');
    const s = dpState();
    const tip = s.gigNews.filter((x) => x.index >= gig.chatLength && (!x.title || norm(x.title) === norm(gig.title))).reduce((n, x) => n + x.tip, 0);
    const rating = 4 + Math.round(seeded(gig.id)() * 10) / 10;
    earn(gig.pay + tip, `Gig: ${gig.title}`);
    g.gigDone.unshift({ title: gig.title, app: gig.app, pay: gig.pay, tip, rating: Math.min(5, rating), at: Date.now() });
    g.gigDone = g.gigDone.slice(0, 30); g.gig = null;
    logAction('gigs', `finished the gig "${gig.title}" and got paid.`);
    saveMeta();
    return local(gig.pay + tip);
}
export function quitGig() { const g = dpStore(); if (g.gig) logAction('gigs', `bailed on the gig "${g.gig.title}".`); g.gig = null; saveMeta(); }

// ---------- Horoscope ----------
export const SIGNS = [['Aries', '♈', 'Mar 21–Apr 19', 'Fire'], ['Taurus', '♉', 'Apr 20–May 20', 'Earth'], ['Gemini', '♊', 'May 21–Jun 20', 'Air'], ['Cancer', '♋', 'Jun 21–Jul 22', 'Water'],
    ['Leo', '♌', 'Jul 23–Aug 22', 'Fire'], ['Virgo', '♍', 'Aug 23–Sep 22', 'Earth'], ['Libra', '♎', 'Sep 23–Oct 22', 'Air'], ['Scorpio', '♏', 'Oct 23–Nov 21', 'Water'],
    ['Sagittarius', '♐', 'Nov 22–Dec 21', 'Fire'], ['Capricorn', '♑', 'Dec 22–Jan 19', 'Earth'], ['Aquarius', '♒', 'Jan 20–Feb 18', 'Air'], ['Pisces', '♓', 'Feb 19–Mar 20', 'Water']];
export function setSign(sign) { dpStore().sign = sign; saveMeta(); }
export async function horoscope() {
    const g = dpStore(); if (!g.sign) throw new Error('Pick your sign first.');
    const key = `${g.sign}|${dayKey()}`;
    const obj = await ask(`Write today's horoscope for a ${g.sign} (${storyName()}) in a sassy, a little witchy astrology app, inside an ongoing roleplay. Hint at things that could happen in the story without deciding anything. Moon: ${moonPhase().name}.
${storyBlock()}
Return JSON only: {"reading":"3-4 sentences","love":1-5,"money":1-5,"chaos":1-5,"luckyNumber":7,"luckyColor":"","doThis":"short","avoid":"short","matchSign":"best sign today"}`, 600);
    const lv = (v) => Math.max(1, Math.min(5, Math.round(num(v, 3))));
    g.readings[key] = { reading: str(obj.reading, 700), love: lv(obj.love), money: lv(obj.money), chaos: lv(obj.chaos), lucky: str(obj.luckyNumber, 6), color: str(obj.luckyColor, 30), doThis: str(obj.doThis, 100), avoid: str(obj.avoid, 100), match: str(obj.matchSign, 20) };
    const keys = Object.keys(g.readings); if (keys.length > 20) delete g.readings[keys[0]];
    saveMeta();
}
export const todayReading = () => dpStore().readings[`${dpStore().sign}|${dayKey()}`] || null;
export function compatibility(a, b) {
    const el = (s) => SIGNS.find((x) => x[0] === s)?.[3];
    const good = { Fire: ['Fire', 'Air'], Air: ['Air', 'Fire'], Water: ['Water', 'Earth'], Earth: ['Earth', 'Water'] };
    const base = good[el(a)]?.includes(el(b)) ? 72 : 44;
    return Math.min(99, base + (hash32([a, b].sort().join()) % 26));
}

// ---------- Truth or Dare ----------
export const TOD = {
    mild: {
        truth: ['What is the most embarrassing thing in your search history?', 'Who was your first crush?', 'What is a weird habit nobody knows about?', 'What is the pettiest thing you have ever done?', 'What is your most irrational fear?', 'What is the last lie you told?', 'Which of your friends would you trust with a body?', 'What song do you secretly love?'],
        dare: ['Send me the 5th photo in your camera roll.', 'Text your last contact "I know what you did."', 'Talk in an accent for the next 10 minutes.', 'Let me pick your profile picture for a day.', 'Do your best impression of me.', 'Send a voice note singing the chorus of your favorite song.', 'Post a cringe selfie and leave it up for an hour.'],
    },
    flirty: {
        truth: ['What was your first impression of me?', 'What is your type, honestly?', 'Have you ever thought about kissing me?', 'What is the most romantic thing someone has done for you?', 'Who in your life do you think about too much?', 'What would make you fall for someone instantly?', 'What is something you have wanted to tell me?'],
        dare: ['Send me a selfie right now, no filter.', 'Describe our perfect date in one text.', 'Tell me something you like about me.', 'Send me the last song that made you think of someone.', 'Call me and say goodnight like you mean it.', 'Change your contact name for me to something cute for 24 hours.'],
    },
    spicy: {
        truth: ['What is the boldest thing you have done on a first date?', 'What is your biggest turn-on that is not physical?', 'Where is the most daring place you have kissed someone?', 'What do you notice first on someone you are into?', 'Have you ever had a dream about me?', 'What is something you would only admit at 2 AM?'],
        dare: ['Tell me exactly what you would do if I were there right now (keep it classy).', 'Send me a photo of what you are wearing.', 'Whisper something in a voice note you would never say out loud.', 'Rate our chemistry from 1 to 10 and explain.', 'Kiss the next person you see on the cheek. Or me.', 'Describe your perfect night with me in three words.'],
    },
};
export function drawCard(kind, spice) {
    const deck = TOD[spice]?.[kind] || TOD.mild.truth;
    const g = dpStore(); const used = new Set(g.tod.map((t) => t.text));
    const left = deck.filter((x) => !used.has(x));
    return (left.length ? left : deck)[Math.floor(Math.random() * (left.length || deck.length))];
}
export function sendTod(who, kind, spice, text) {
    who = str(who, 60); text = str(text, 300);
    if (!who || !text) throw new Error('Pick who to play with.');
    const g = dpStore();
    g.tod.unshift({ id: 't' + id8(), who, kind, spice, text, ...stamp() }); g.tod = g.tod.slice(0, 40);
    logAction('tod', `is playing Truth or Dare with ${who} over text and sent: ${kind.toUpperCase()}: "${text}". ${who} answers or does the dare in the story (or chickens out), in character. ${spice !== 'mild' ? ADULT : ''}`);
    saveMeta();
}

// ---------- Virtual Pet ----------
export const PETS = [
    ['bunny', 'Albino Bunny', 'Red-eyed and sweet. Bites when ignored.'], ['bat', 'Bat', 'Sleeps all day, parties all night.'], ['moth', 'Luna Moth', 'Pale green and drawn to every light.'],
    ['dragon', 'Tiny Dragon', 'Hoards shiny things. Sneezes sparks.'], ['cat', 'Black Cat', 'Judges you. Loves you. Mostly judges.'], ['raven', 'Raven', 'Brings you gifts. Some are questionable.'],
    ['ghost', 'Little Ghost', 'Floats, giggles, knocks things over.'], ['opossum', 'Opossum', 'Plays dead when stressed. Screams at night.'], ['tarantula', 'Tarantula', 'Fuzzy, chill, eight legs of love.'],
    ['axolotl', 'Pale Axolotl', 'Always smiling. Regrows anything.'], ['owl', 'Barn Owl', 'Silent flyer. Heart-shaped face.'],
].map(([id, name, blurb]) => ({ id, name, blurb }));
export const PET_FOOD = { bunny: 'clover', bat: 'mango', moth: 'moonlight', dragon: 'gold coin', cat: 'tuna', raven: 'shiny button', ghost: 'candle smoke', opossum: 'trash snack', tarantula: 'cricket', axolotl: 'bloodworm', owl: 'mouse treat' };
export function adoptPet(kind, name) {
    const g = dpStore(); const p = PETS.find((x) => x.id === kind); if (!p) return;
    g.pet = { kind, name: str(name, 24) || p.name, born: Date.now(), bornLen: chatLen(), hungerAt: chatLen(), funAt: chatLen(), spookAt: chatLen(), xp: 0, gifts: [] };
    logAction('pet', `adopted a virtual pet ${p.name.toLowerCase()} named ${g.pet.name}.`);
    saveMeta();
}
export function petStats(pet = dpStore().pet) {
    if (!pet) return null;
    const n = chatLen();
    const drop = (at, rate) => Math.max(0, Math.min(100, 100 - (n - at) * rate));
    const hunger = drop(pet.hungerAt, 4), fun = drop(pet.funAt, 3), spook = drop(pet.spookAt, 2.5);
    const avg = (hunger + fun + spook) / 3;
    const level = 1 + Math.floor((pet.xp || 0) / 5);
    const mood = avg > 75 ? 'thriving' : avg > 50 ? 'happy' : avg > 25 ? 'grumpy' : 'neglected';
    return { hunger, fun, spook, mood, level, age: n - (pet.bornLen || 0) };
}
export function petCare(action) {
    const g = dpStore(); const pet = g.pet; if (!pet) return '';
    const n = chatLen();
    const say = {
        feed: [`${pet.name} munches the ${PET_FOOD[pet.kind]} happily.`, `${pet.name} inhales the ${PET_FOOD[pet.kind]} and looks at you for more.`],
        play: [`${pet.name} does a little happy wiggle.`, `${pet.name} leans into your hand.`, `${pet.name} makes a tiny contented sound.`],
        walk: [`You and ${pet.name} wander under the moon. Something rustles in the dark.`, `${pet.name} stares at an empty corner for a long time on your night walk.`, `${pet.name} found something on the night walk.`],
    }[action];
    if (!say) return '';
    if (action === 'feed') pet.hungerAt = n; if (action === 'play') pet.funAt = n; if (action === 'walk') pet.spookAt = n;
    pet.xp = (pet.xp || 0) + 1;
    let line = say[Math.floor(Math.random() * say.length)];
    if (action === 'walk' && Math.random() < .35) {
        const gift = ['a bent spoon', 'an old key', 'a black feather', 'a tooth (whose?)', 'a dried rose', 'a tarot card: The Moon', 'a lost earring', 'a tiny bone'][Math.floor(Math.random() * 8)];
        pet.gifts = [gift, ...(pet.gifts || [])].slice(0, 12);
        line = `${pet.name} brought you a gift: ${gift}.`;
    }
    saveMeta();
    return line;
}
export function renamePet(name) { const g = dpStore(); if (g.pet && str(name, 24)) { g.pet.name = str(name, 24); saveMeta(); } }
export function releasePet() { const g = dpStore(); if (g.pet) logAction('pet', `said goodbye to their virtual pet ${g.pet.name}.`); g.pet = null; saveMeta(); }

// ---------- Voicemail ----------
export function markHeard(key) { dpStore().vmHeard[key] = true; saveMeta(); }
export function vmUnheard(s = dpState()) { const h = dpStore().vmHeard; return s.vm.filter((v) => !h[v.key]).length; }

// ---------- Cryptid Map ----------
export const CRYPTIDS = ['Shadow Person', 'Mothman', 'Lake Monster', 'Skinwalker', 'Black-eyed Kid', 'Wendigo', 'Weird Lights', 'Phantom Hitchhiker', 'Bigfoot', 'The Rake', 'Ghost Ship', 'Banshee wail'];
export async function scanCryptids() {
    const obj = await ask(`Cryptid Map is a spooky crowd-sourced sightings app on ${storyName()}'s phone in an ongoing roleplay. Post 5 recent local sightings near where the story is: shadow people, lake monsters, strange lights, cryptids, hauntings. Each from a different anonymous user, with believable local places. Creepy but fun; never certain.
${storyBlock()}
Return JSON only: {"sightings":[{"creature":"","place":"","when":"e.g. 2 hrs ago","user":"@handle","text":"one or two sentences","credibility":1-5}]}`, 900);
    const list = (Array.isArray(obj.sightings) ? obj.sightings : []).slice(0, 6).map((x) => ({ id: 'cr' + id8(), creature: str(x?.creature, 50), place: str(x?.place, 70), when: str(x?.when, 20), user: str(x?.user, 30) || '@anon', text: str(x?.text, 300), cred: Math.max(1, Math.min(5, Math.round(num(x?.credibility, 3)))), x: 10 + Math.random() * 80, y: 12 + Math.random() * 70 })).filter((x) => x.creature);
    if (!list.length) throw new Error('The signal went dead. Try again.');
    const g = dpStore(); g.sightings = [...list, ...g.sightings.filter((x) => x.mine)].slice(0, 30); saveMeta();
}
export function postSighting(creature, place, text) {
    creature = str(creature, 50); if (!creature) throw new Error('What did you see?');
    const g = dpStore();
    g.sightings.unshift({ id: 'cr' + id8(), creature, place: str(place, 70) || 'near me', when: 'just now', user: '@' + (storyName().replace(/\s+/g, '').toLowerCase() || 'me'), text: str(text, 300), cred: 3, mine: true, x: 10 + Math.random() * 80, y: 12 + Math.random() * 70, ...stamp() });
    logAction('cryptids', `posted a sighting on Cryptid Map: ${creature} at ${str(place, 70) || 'their location'}${text ? ` ("${str(text, 200)}")` : ''}. Other users may comment; the story may or may not prove it real. If a cryptid shows up in the story: <!--tel:cryptid:{"creature":"","place":"","note":""}-->.`);
    saveMeta();
}

// ---------- Dream Journal ----------
export function saveDream({ title, text, mood, haunt }) {
    text = str(text, 1500); if (!text) throw new Error('Write down the dream first.');
    const g = dpStore();
    g.dreams.unshift({ id: 'dr' + id8(), title: str(title, 60) || text.slice(0, 40), text, mood: str(mood, 20) || 'strange', haunt: !!haunt, meaning: '', ...stamp() });
    g.dreams = g.dreams.slice(0, 40);
    if (haunt) logAction('dreams', `wrote down a dream: "${text.slice(0, 300)}". Let it echo in the story later as a subtle omen or déjà vu, never all at once.`);
    saveMeta();
}
export function toggleHaunt(id) { const d = dpStore().dreams.find((x) => x.id === id); if (d) { d.haunt = !d.haunt; if (d.haunt) logAction('dreams', `wants their dream "${d.title}" to echo in the story as a subtle omen.`); saveMeta(); } }
export function deleteDream(id) { const g = dpStore(); g.dreams = g.dreams.filter((d) => d.id !== id); saveMeta(); }
export async function interpretDream(id) {
    const d = dpStore().dreams.find((x) => x.id === id); if (!d) return;
    const obj = await ask(`You are a dream interpreter in a mystical app. Interpret this dream of ${storyName()}'s in 3-4 sentences: symbols, feelings, and a gentle warning or hint. Tie it to their story life if it fits.
DREAM: ${d.text}
${storyBlock()}
Return JSON only: {"meaning":"","symbols":["symbol: meaning"]}`, 600);
    d.meaning = str(obj.meaning, 800); d.symbols = (Array.isArray(obj.symbols) ? obj.symbols : []).map((x) => str(x, 80)).filter(Boolean).slice(0, 5);
    saveMeta();
}

// ---------- Ex Files ----------
export const RED_FLAGS = ['Cheater', 'Liar', 'Love-bomber', 'Ghosted me', 'Jealous', 'Mama\'s boy', 'Still texts me', 'Owes me money', 'Breadcrumber', 'Toxic', 'Gaslighter', 'Never paid', 'Bad in bed', 'Too clingy', 'Stalks my IG'];
export function saveEx(data, id = '') {
    const name = str(data.name, 60); if (!name) throw new Error('Name your ex.');
    const g = dpStore();
    const ex = g.exes.find((x) => x.id === id) || { id: 'ex' + id8(), ...stamp() };
    Object.assign(ex, { name, when: str(data.when, 40), length: str(data.length, 30), ended: str(data.ended, 300), flags: (data.flags || []).map((f) => str(f, 30)).filter(Boolean).slice(0, 10), rating: Math.max(0, Math.min(10, Math.round(num(data.rating, 5)))), back: Math.max(0, Math.min(100, Math.round(num(data.back, 0)))), notes: str(data.notes, 600) });
    if (!g.exes.includes(ex)) g.exes.unshift(ex);
    saveMeta();
}
export function deleteEx(id) { const g = dpStore(); g.exes = g.exes.filter((x) => x.id !== id); saveMeta(); }
export async function exTea(id) {
    const ex = dpStore().exes.find((x) => x.id === id); if (!ex) return;
    const obj = await ask(`Ex Files is a petty app where ${storyName()} keeps files on exes. Give the latest tea on their ex ${ex.name} (ended: ${ex.ended || 'unknown'}; flags: ${ex.flags.join(', ') || 'none'}): what they have been up to lately, from socials and mutual friends. 2-3 juicy sentences, believable for the story.
${storyBlock()}
Return JSON only: {"tea":""}`, 400);
    ex.tea = str(obj.tea, 500); ex.teaAt = Date.now();
    saveMeta();
}

// ---------- Closet ----------
export const STANDARD_SLOTS = [
    ['top', 'Tops', 'fa-shirt', 'Hang all my tops', 't-shirts, cropped tops, bustiers, corsets, blouses, hanky (handkerchief) tops, tanks, camis, sweaters'],
    ['bottom', 'Bottoms', 'fa-person-dress', 'Fold all my bottoms', 'skirts, shorts, pants, jeans, trousers, leggings'],
    ['dress', 'Full body', 'fa-person-dress', 'Fill my dress rail', 'everyday and going-out dresses, rompers, jumpsuits, matching sets, track suits (no evening gowns)'],
    ['formal', 'Evening & formal wear', 'fa-champagne-glasses', 'Fill my evening wear', 'evening gowns, cocktail and gala dresses, formal suits and tuxedos, elegant sets for weddings, galas, dinners and parties'],
    ['outer', 'Outerwear', 'fa-vest', 'Fill my coat rack', 'jackets, coats, cardigans, hoodies, blazers'],
    ['char', "{{char}}'s clothes", 'fa-shirt', "Raid {{char}}'s closet", "{{char}}'s own clothes that {{user}} can borrow, steal and wear: their hoodies, t-shirts, button-ups, jackets, sweatpants, boxers, caps, matching their style and size from their description"],
    ['merch', 'Band & tour merch', 'fa-guitar', 'Fill my merch drawer', 'band tees, hoodies, crewnecks, long sleeves, beanies and patches, plus tour merch named after real tours with the city or year on the back (e.g. "Sleep Token Even in Arcadia tour tee"), from real bands that fit their music taste, e.g. Sleep Token, Pierce the Veil, Bring Me the Horizon, Spiritbox, Bad Omens, Ghost, Deftones'],
    ['lingerie', 'Lingerie & sleepwear', 'fa-heart', 'Fill my lingerie drawer', 'bras, panties, lingerie sets, bodysuits, stockings, garters, babydolls, robes, pajamas'],
    ['shoes', 'Shoes', 'fa-shoe-prints', 'Fill my shoe rack', 'heels, boots, sneakers, sandals, flats, slippers'],
    ['jewel', 'Jewelry box', 'fa-gem', 'Fill my jewelry box', 'necklaces, chokers, chains, rings, bracelets, anklets, earrings, piercings, watches, and matching jewelry sets'],
    ['acc', 'Accessories', 'fa-bag-shopping', 'Fill my accessory drawer', 'bags, purses, sunglasses, hats, scarves, belts, gloves, hair clips, bows, scrunchies, socks (no jewelry)'],
    ['scent', 'Perfumes', 'fa-spray-can-sparkles', 'Fill my perfume shelf', 'perfumes, body mists and colognes, each named with its main notes'],
];
/** Closet sections in use: the standard set, or the ones the player built ("Build your own"). */
export function closetMode() { return dpStore().closetMode === 'custom' ? 'custom' : 'standard'; }
export function customSections() { const g = dpStore(); if (!Array.isArray(g.closetSections)) g.closetSections = []; return g.closetSections; }
export function slots() {
    if (closetMode() !== 'custom') return STANDARD_SLOTS;
    return customSections().map((x) => [x.id, x.name, 'fa-shirt', `Fill my ${x.name}`, x.what || x.name]);
}
export function setClosetMode(mode) {
    const g = dpStore(); g.closetMode = mode === 'custom' ? 'custom' : 'standard'; saveMeta();
}
export function addSection(name, what = '') {
    name = str(name, 40); if (!name) throw new Error('Name the section.');
    const list = customSections(); if (list.length >= 30) throw new Error('That is a lot of sections already.');
    list.push({ id: 'cs' + id8(), name, what: str(what, 200) }); saveMeta();
}
export function copyStandardSections() {
    const g = dpStore(); g.closetSections = STANDARD_SLOTS.map(([id, l, , , what]) => ({ id, name: slotText(l), what: slotText(what) })); saveMeta();
}
export function renameSection(id, name) { const x = customSections().find((s) => s.id === id); if (x && str(name, 40)) { x.name = str(name, 40); saveMeta(); } }
export function removeSection(id) { const g = dpStore(); g.closetSections = customSections().filter((s) => s.id !== id); saveMeta(); }
/** Empty one section. '_other' = pieces that sit in no current section. */
export function clearSlot(slot) {
    const g = dpStore(), ids = new Set(slots().map((x) => x[0])), before = g.closet.length;
    g.closet = g.closet.filter((x) => (slot === '_other' ? ids.has(x.slot) : x.slot !== slot));
    saveMeta(); return before - g.closet.length;
}
/** The character's own description, for {{char}}'s clothes. */
function charCard() {
    try { const ctx = SillyTavern.getContext(), f = ctx.getCharacterCardFields?.() || {}, c = ctx.characters?.[ctx.characterId] || {};
        return str([f.description || c.description, f.personality || c.personality].filter(Boolean).join('\n'), 1800); } catch { return ''; }
}
/** Section label with {{char}} / {{user}} filled in. */
export function slotText(t) { return String(t || '').replace(/\{\{char\}\}/g, charName() || 'Their').replace(/\{\{user\}\}/g, storyName()); }
const MERCH_RE = /\b(merch|band tee|tour (tee|shirt|hoodie|crewneck)|sleep token|pierce the veil|bring me the horizon|bmth|spiritbox|bad omens|sleeping with sirens|my chemical romance|mcr|deftones|ghost|slipknot|metallica|nirvana|black veil brides|falling in reverse|motionless in white|paramore|fall out boy|panic! at the disco|beartooth|architects|ice nine kills)\b/i;
const JEWEL_RE = /\b(necklace|choker|chain|rings?|bracelet|bangle|anklet|earrings?|studs|hoops|pendant|locket|brooch|piercing|jewel(le)?ry|watch|body chain|tiara|diamonds?|pearls?)\b/i;
const SCENT_RE = /\b(perfume|parfum|eau de|cologne|body mist|fragrance|scent)\b/i;
const STARTER = [['Black lace corset top', 'top', '#111'], ['Oversized band tee', 'top', '#333'], ['White baby tee', 'top', '#eee'], ['Low-rise baggy jeans', 'bottom', '#5a7fa8'], ['Black mini skirt', 'bottom', '#111'], ['Plaid pleated skirt', 'bottom', '#7a2030'],
    ['Slip dress, deep red', 'dress', '#7a0f1e'], ['Leather jacket', 'outer', '#1b1b1b'], ['Faux-fur coat', 'outer', '#d9cfc2'], ['Platform boots', 'shoes', '#111'], ['Strappy heels', 'shoes', '#c0a060'], ['Silver chain + choker', 'acc', '#c0c0c8'], ['Rings on every finger', 'acc', '#d4af37']];
export function closet() {
    const g = dpStore();
    if (!g.closet.length && !g.closetSeeded) { g.closet = STARTER.map(([name, slot, color]) => ({ id: 'cl' + hash32(name).toString(36), name, slot, color })); g.closetSeeded = true; saveMeta(); }
    if (!g.closetV2) { for (const x of g.closet) { if (x.slot === 'acc' && JEWEL_RE.test(x.name)) x.slot = 'jewel'; } g.closetV2 = true; saveMeta(); }
    return g.closet;
}
export function addCloset(name, slot, color) { name = str(name, 60); if (!name) throw new Error('Name the piece.'); dpStore().closet.push({ id: 'cl' + id8(), name, slot: slots().some((x) => x[0] === slot) ? slot : 'top', color: /^#[0-9a-f]{3,6}$/i.test(color) ? color : '#888' }); saveMeta(); }
// Purchases → closet. Anything wearable bought in Stores, the Shop app or the story lands here at once.
const SLOT_WORDS = [
    ['formal', /\b(evening gown|ball ?gown|gala|cocktail dress|tux(edo)?|formal|black.?tie|prom dress|bridesmaid|wedding dress|blazer set)\b|\b(?<!(track|swim|body|cat|jump|sweat|snow) ?)suits?\b/i],
    ['merch', MERCH_RE],
    ['scent', SCENT_RE],
    ['jewel', JEWEL_RE],
    ['lingerie', /\b(lingerie|bra|bralette|panties|thong|briefs|knickers|underwear|boxers|garter|stockings|negligee|chemise|babydoll|teddy|nightie|nightgown|slip|pajamas?|pyjamas?|robe|bodysuit)\b/i],
    ['shoes', /\b(shoes?|boots?|heels?|sneakers?|trainers?|sandals?|loafers?|pumps?|flats|slippers?|mules?|stilettos?|platforms?|uggs?|cleats)\b/i],
    ['dress', /\b(dress(es)?|gown|romper|jumpsuit|bodysuit|catsuit|onesie|two.?piece|co.?ord|matching set|lingerie set|babydoll|teddy|track ?suit|swimsuit|bikini|one.?piece|pajama set|pyjamas?|pajamas?|costume|uniform|kimono|sundress)\b/i],
    ['outer', /\b(jacket|coat|blazer|hoodie|cardigan|parka|puffer|trench|vest|shacket|windbreaker|fur|shrug|bolero|zip.?up|cape|poncho)\b/i],
    ['bottom', /\b(jeans|pants|trousers|skirt|shorts|leggings|joggers|sweatpants|cargos?|slacks|capris|skort|panties|thong|briefs|boxers|underwear|stockings|tights|garter)\b/i],
    ['acc', /\b(bag|purse|handbag|tote|clutch|backpack|wallet|necklace|choker|chain|ring|rings|bracelet|anklet|earrings?|watch|sunglasses|glasses|hat|cap|beanie|beret|scarf|gloves?|belt|hair ?clip|scrunchie|bow|ribbon|headband|tiara|collar|piercing|jewel(le)?ry|pendant|brooch|socks|leg warmers|harness|cuffs)\b/i],
    ['top', /\b(top|tee|t-?shirt|shirt|blouse|tank|cami|camisole|crop|hanky|handkerchief|corset|bustier|sweater|jumper|sweatshirt|polo|bra|bralette|bodice|tube top|halter|turtleneck|henley|jersey|lingerie)\b/i],
];
const NOT_WEARABLE = /\b(gift card|candle|lipstick|mascara|serum|cream|lotion|shampoo|toy|vibrator|dildo|lube|plush|book|phone|charger|laptop|food|drink|snack|pizza|coffee|ticket|room|night|tour|flight|bread|breads|baguette|loaf|loaves|bagels?|croissants?|muffins?|cakes?|cupcakes?|cookies?|pastr(y|ies)|donuts?|doughnuts?|pies?|sandwich(es)?|groceries|milk|eggs?|cheese|fruit|vegetables?|meal|lunch|dinner|breakfast|cereal|juice|soda|wine|beer|tea|flour|sugar|butter|pasta|rice|meat|chicken|diapers?|formula|wipes|bottle of|crayons?|stroller|crib|furniture|lamp|blanket|pillow|sheets|towels?|dishes|plates?|mugs?|cups?|pans?|pots?|plants?|flowers?|bouquet)\b/i;
const KID_RE = /\b(kids?|kid's|kids'|children'?s?|child'?s|toddlers?|infants?|newborns?|boys'|girls'|youth|daughter'?s?|son's|for my son|baby(?! ?(blue|pink|doll|tee|tees|bump))|babies)\b/i;
/** Which closet section a piece goes in, from its NAME. useHint = a clothing store, so its description may help too. */
export function closetSlotFor(name, hint = '', useHint = false) {
    if (NOT_WEARABLE.test(name) || KID_RE.test(name) || (useHint && KID_RE.test(hint))) return null;
    if (!useHint) hint = '';
    const text = `${name} ${hint}`;
    if (MERCH_RE.test(text) && /\b(tee|t-?shirt|shirt|hoodie|crewneck|sweatshirt|long ?sleeve|beanie|cap|hat|patch|jacket|tank|merch)\b/i.test(text)) return 'merch';
    const cn = charName(); if (cn && new RegExp(`\\b${cn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[’']s\\b`, 'i').test(text)) return 'char';
    for (const [slot, re] of SLOT_WORDS) if (re.test(name)) return slot;
    if (hint) for (const [slot, re] of SLOT_WORDS) if (re.test(text)) return slot;
    return null;
}
const SHADES = [['black|onyx|noir', '#111'], ['white|ivory|cream', '#eee'], ['red|cherry|crimson', '#a01020'], ['pink|blush|rose', '#e88aa8'], ['blue|denim|navy', '#3b5f9a'], ['green|sage|olive', '#5d7a4a'], ['purple|lilac|lavender|plum', '#8a5aa8'], ['yellow|gold', '#d4af37'], ['silver|chrome', '#c0c0c8'], ['brown|tan|camel|beige|nude', '#a07850'], ['grey|gray|charcoal', '#777'], ['orange|rust', '#d06a2a']];
/** Add a bought or gifted piece to the closet. force = clothing store, add even when the slot is unclear. */
export function closetFromPurchase(name, { slot = '', hint = '', from = '', force = false, save = true } = {}) {
    name = str(name, 60); if (!name) return null;
    const g = dpStore(); closet();
    if (NOT_WEARABLE.test(name) || KID_RE.test(name)) return null;
    const sl = slots().some((x) => x[0] === slot) ? slot : closetSlotFor(name, hint, force) || (force ? 'acc' : null);
    if (sl && closetMode() === 'custom' && !slots().some((x) => x[0] === sl)) { const c = slots(); const hit = c.find((x) => new RegExp(`\\b${sl}`, 'i').test(`${x[1]} ${x[4]}`)); return closetFromPurchase(name, { slot: (hit || c[0])?.[0] || sl, hint, from, force, save }); }
    if (!sl) return null;
    if (g.closet.some((x) => norm(x.name) === norm(name) && Date.now() - (x.at || 0) < 6e4)) return null;
    const color = (SHADES.find(([re]) => new RegExp(`\\b(${re})\\b`, 'i').test(`${name} ${hint}`)) || [])[1] || '#888';
    const item = { id: 'cl' + id8(), name, slot: sl, color, from: str(from, 60), at: Date.now(), isNew: true };
    g.closet.push(item); if (save) saveMeta();
    return item;
}
/** Closet → Fill closet: the AI builds a wardrobe from the persona and the story, one section at a time. */
export async function fillCloset({ perSlot = 50, onProgress = null, only = '' } = {}) {
    const g = dpStore(), ctx = SillyTavern.getContext(); closet();
    let persona = '', scenario = '';
    try { const f = ctx.getCharacterCardFields?.() || {}; persona = str(f.persona || ctx.powerUserSettings?.persona_description, 1500); scenario = str(f.scenario, 600); } catch { /* fields are optional */ }
    const n = Math.max(5, Math.min(50, Number(perSlot) || 50));
    const starter = new Set(STARTER.map(([nm]) => norm(nm)));
    if (g.closet.length && g.closet.every((x) => starter.has(norm(x.name)))) g.closet = [];
    const story = storyBlock();
    let added = 0, failed = 0;
    const todo = only ? slots().filter((x) => x[0] === only) : slots();
    for (const [i, [slot, label, , , what]] of todo.entries()) {
        onProgress?.(todo.length > 1 ? `Filling ${slotText(label)} (${i + 1}/${todo.length})…` : `Filling ${slotText(label)}…`);
        for (let round = 0, dry = 0; round < 8 && dry < 2; round++) {
        const have = g.closet.filter((x) => x.slot === slot).map((x) => x.name);
        const left = n - have.length; if (left <= 0) break;
        const want = Math.min(25, left), before = added;
        if (round) onProgress?.(`Filling ${slotText(label)} (${have.length}/${n})…`);
        try {
            const obj = await ask(`You are a closet app on ${storyName()}'s phone in an ongoing roleplay. List ${want} different pieces for the "${slotText(label)}" section of their closet (${slotText(what)})${slot === 'char' ? `. These are ${charName() || 'the character'}’s OWN clothes, not ${storyName()}’s: pick what ${charName() || 'they'} would choose for themselves, in ${charName() || 'their'}’s taste and style, sized for ${charName() || 'their'}’s body and build as the character card below describes, plus anything the story shows ${charName() || 'them'} wearing` : ` that they would really own, matching their persona, style, body, job, budget, age (adult), setting and era, and anything the story shows them wearing or buying`}. Vary them: everyday, going out, cozy, special occasion.
Give each a short specific name with the color (e.g. "Pink bat-print silk crop tank") and a hex color${slot === 'scent' ? ' (for perfumes: the name and its main notes, e.g. "Cherry & vanilla eau de parfum", and the bottle color)' : ''}.
${slot === 'char' ? `CHARACTER CARD (${charName() || 'character'}): ${charCard() || '(none given)'}\n` : ''}PERSONA: ${persona || '(none given)'}
${scenario ? `SCENARIO: ${scenario}\n` : ''}${story}
${slot !== 'char' && str(g.closetStyle?._all) ? `THE PLAYER'S STYLE FOR THEIR WHOLE CLOSET (follow closely): ${str(g.closetStyle._all, 300)}\n` : ''}${str(g.closetStyle?.[slot]) ? `STYLE CHOICES FROM THE PLAYER (follow these closely): ${str(g.closetStyle[slot], 300)}\n` : ''}Already in this section (do not repeat): ${have.join('; ') || 'nothing'}
${ADULT}
List exactly ${want} items; do not stop early.
Return JSON only: {"items":[{"name":"","color":"#000000"}]}`, Math.min(4000, 500 + want * 60));
            for (const x of (Array.isArray(obj.items) ? obj.items : []).slice(0, want)) {
                const name = str(x?.name, 60);
                if (!name || g.closet.some((c) => norm(c.name) === norm(name))) continue;
                g.closet.push({ id: 'cl' + id8(), name, slot, color: /^#[0-9a-f]{3,6}$/i.test(x.color) ? x.color : '#888', at: Date.now(), isNew: true, from: 'Filled by AI' });
                added++;
            }
            saveMeta();
        } catch (e) { failed++; if ((failed >= 3 || todo.length === 1) && !added) throw e; break; }
        if (added === before) dry++;
        }
    }
    g.closetSeeded = true; saveMeta();
    return added;
}
/** Move one piece to another section by hand. */
export function moveCloset(id, slot) {
    closet(); const it = dpStore().closet.find((x) => x.id === id);
    if (!it || !slots().some((x) => x[0] === slot)) return null;
    it.slot = slot; saveMeta(); return it;
}
/** Closet → Reorganize: the AI checks every piece, moves the ones in the wrong section and takes out anything that is not clothing. */
export async function reorganizeCloset(onProgress = null) {
    closet(); const all = dpStore().closet, sections = slots().map(([id, l, , , what]) => `${id} = ${slotText(l)} (${slotText(what)})`).join('\n');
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
export function setClosetStyle(slot, text) { const g = dpStore(); g.closetStyle = { ...(g.closetStyle || {}), [slot]: str(text, 300) }; saveMeta(); }
export function removeCloset(id) { const g = dpStore(); g.closet = g.closet.filter((x) => x.id !== id); saveMeta(); }
export function wearOutfit(ids, extra = '') {
    const items = closet().filter((x) => ids.includes(x.id));
    if (!items.length && !str(extra)) throw new Error('Pick some pieces first.');
    const scent = items.find((x) => x.slot === 'scent');
    const text = [...items.filter((x) => x.slot !== 'scent').map((x) => x.name), str(extra, 120)].filter(Boolean).join(', ') + (scent ? `${items.length > 1 || str(extra) ? '; ' : ''}scent of the day: ${scent.name}` : '');
    dpStore().outfit = { items: items.map((x) => x.id), text, ...stamp() };
    logAction('closet', `got dressed: ${text}. Characters may notice and react to the outfit.`);
    saveMeta();
}
// ---------- Saved outfits & look books ----------
export function savedOutfits() { const g = dpStore(); if (!Array.isArray(g.outfits)) g.outfits = []; return g.outfits; }
export function saveOutfit(name, ids, note = '') {
    const items = closet().filter((x) => ids.includes(x.id));
    if (!items.length) throw new Error('Pick some pieces first.');
    const list = savedOutfits();
    list.unshift({ id: 'of' + id8(), name: str(name, 60) || `Outfit ${list.length + 1}`, items: items.map((x) => x.id), names: items.map((x) => x.name), note: str(note, 200), at: Date.now() });
    if (list.length > 80) list.length = 80;
    saveMeta(); return list[0];
}
export function removeOutfit(id) { const g = dpStore(); g.outfits = savedOutfits().filter((x) => x.id !== id); saveMeta(); }
export function wearSaved(id) {
    const o = savedOutfits().find((x) => x.id === id); if (!o) throw new Error('That outfit is gone.');
    const have = new Set(closet().map((x) => x.id)), ids = o.items.filter((i) => have.has(i));
    wearOutfit(ids, o.names.filter((_, i) => !have.has(o.items[i])).join(', '));
    return ids;
}
export function lookbooks() { const g = dpStore(); if (!Array.isArray(g.looks)) g.looks = []; return g.looks; }
export function removeLook(id) { const g = dpStore(); g.looks = lookbooks().filter((x) => x.id !== id); saveMeta(); }
/** Look book: the AI styles new looks from the RP, mixing closet pieces with a few new ones. */
export async function generateLookbook(theme = '') {
    const items = closet(), ctx = SillyTavern.getContext();
    let persona = ''; try { persona = str((ctx.getCharacterCardFields?.() || {}).persona || ctx.powerUserSettings?.persona_description, 1200); } catch { /* optional */ }
    const list = slots().flatMap(([slot]) => items.filter((x) => x.slot === slot).slice(0, 25)).map((x) => `${x.id}: ${x.name} (${x.slot})`).join('\n');
    const obj = await ask(`You are the Look book in ${storyName()}'s closet app in an ongoing roleplay. Style 3 complete outfits ("looks") for what is happening in the story right now and coming up next: the place, plans, weather, mood and who they will see.${str(theme) ? ` Theme the player asked for: "${str(theme, 120)}".` : ''}${str(dpStore().closetStyle?._all) ? ` Their overall style: ${str(dpStore().closetStyle._all, 300)}.` : ''}
Build each look mostly from their closet pieces (use the ids), and add at most 3 new pieces per look that would finish it (name with color, slot, hex color). At most one perfume per look.
PERSONA: ${persona || '(none given)'}
CLOSET:
${list || '(empty)'}
${storyBlock()}
${ADULT}
Return JSON only: {"looks":[{"title":"short look name","vibe":"one line on the look and why it fits the story","ids":["closet ids"],"new":[{"name":"","slot":"${slots().map((x) => x[0]).join('|')}","color":"#000000"}]}]}`, 1400);
    const looks = (Array.isArray(obj.looks) ? obj.looks : []).map((l) => {
        const pieces = (Array.isArray(l?.ids) ? l.ids : []).map((i) => items.find((x) => x.id === str(i, 30))).filter(Boolean).map((x) => ({ id: x.id, name: x.name, slot: x.slot, color: x.color }));
        for (const n of (Array.isArray(l?.new) ? l.new : []).slice(0, 3)) { const name = str(n?.name, 60); if (name) pieces.push({ name, slot: slots().some((x) => x[0] === n.slot) ? n.slot : closetSlotFor(name) || 'acc', color: /^#[0-9a-f]{3,6}$/i.test(n.color || '') ? n.color : '#888', isNew: true }); }
        return { id: 'lk' + id8(), title: str(l?.title, 60) || 'Look', vibe: str(l?.vibe, 200), pieces, theme: str(theme, 120), at: Date.now() };
    }).filter((l) => l.pieces.length);
    if (!looks.length) throw new Error('No looks came back. Try again.');
    const all = lookbooks(); all.unshift(...looks); if (all.length > 30) all.length = 30;
    saveMeta(); return looks.length;
}
/** Look pieces → closet ids (new pieces are added to the closet). */
function lookIds(l) {
    const g = dpStore(); closet();
    return l.pieces.map((p) => {
        let it = (p.id && g.closet.find((x) => x.id === p.id)) || g.closet.find((x) => norm(x.name) === norm(p.name));
        if (!it) { it = { id: 'cl' + id8(), name: p.name, slot: p.slot, color: p.color, at: Date.now(), isNew: true, from: 'Look book' }; g.closet.push(it); }
        p.id = it.id; delete p.isNew; return it.id;
    });
}
export function wearLook(id) { const l = lookbooks().find((x) => x.id === id); if (!l) throw new Error('That look is gone.'); const ids = lookIds(l); wearOutfit(ids); return ids; }
export function saveLook(id) { const l = lookbooks().find((x) => x.id === id); if (!l) throw new Error('That look is gone.'); const ids = lookIds(l); return saveOutfit(l.title, ids, l.vibe); }

export async function styleMe(occasion) {
    const list = closet().map((x) => `${x.id}: ${x.name} (${x.slot})`).join('\n');
    const obj = await ask(`You are a stylist app. Build ${storyName()} one outfit for: "${str(occasion, 80) || 'today'}" using ONLY these closet pieces (at most one perfume as the scent of the day), and say why in one fun line. Consider the story's weather and plans.
CLOSET:
${list}
${storyBlock()}
Return JSON only: {"ids":["id"],"why":""}`, 400);
    const ids = (Array.isArray(obj.ids) ? obj.ids : []).map((x) => str(x, 30)).filter((x) => closet().some((c) => c.id === x));
    return { ids, why: str(obj.why, 200) };
}

// ---------- Scratch-Offs ----------
export const SCRATCH = [
    { id: 'bat', name: 'Lucky Bat', cost: 1, top: 500, symbols: ['🦇', '🌙', '🕯️', '💀', '🔮', '🍀'], prizes: [0, 0, 0, 0, 1, 1, 2, 2, 5, 10, 20, 50, 500], color: '#5b21b6' },
    { id: 'coffin', name: 'Coffin Cash', cost: 5, top: 5000, symbols: ['⚰️', '💰', '🗝️', '🦴', '🌹', '💎'], prizes: [0, 0, 0, 0, 0, 5, 5, 10, 20, 50, 100, 500, 5000], color: '#1f2937' },
    { id: 'midnight', name: 'Midnight Millions', cost: 20, top: 1000000, symbols: ['🌑', '⭐', '👑', '💸', '🃏', '🔥'], prizes: [0, 0, 0, 0, 0, 20, 20, 40, 100, 500, 1000, 10000, 1000000], color: '#0b1d3a' },
];
export function buyTicket(gameId) {
    const game = SCRATCH.find((x) => x.id === gameId); if (!game) return null;
    spend(game.cost, `Scratch-off: ${game.name}`, 'bets');
    const r = seeded(id8() + Math.random());
    // weighted: big prizes are very rare
    const weights = game.prizes.map((p) => (p === 0 ? 30 : p <= game.cost ? 14 : p <= game.cost * 5 ? 4 : p <= game.cost * 50 ? .7 : .02));
    let roll = r() * weights.reduce((a, b) => a + b, 0); let k = 0;
    while ((roll -= weights[k]) > 0 && k < weights.length - 1) k++;
    const prize = game.prizes[k];
    const win = game.symbols[Math.floor(r() * game.symbols.length)];
    // A winning ticket has exactly three of one symbol; a losing one never has three of anything.
    const cells = prize > 0 ? [win, win, win] : [];
    const counts = prize > 0 ? { [win]: 3 } : {};
    while (cells.length < 9) {
        const sym = game.symbols[Math.floor(r() * game.symbols.length)];
        if ((counts[sym] || 0) >= 2) continue;
        counts[sym] = (counts[sym] || 0) + 1; cells.push(sym);
    }
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    const t = { id: 'tk' + id8(), game: game.id, cost: game.cost, cells, prize, scratched: false, at: Date.now() };
    const g = dpStore(); g.tickets.unshift(t); g.tickets = g.tickets.slice(0, 30); saveMeta();
    return t;
}
export function revealTicket(id) {
    const g = dpStore(); const t = g.tickets.find((x) => x.id === id); if (!t || t.scratched) return 0;
    t.scratched = true;
    if (t.prize > 0) {
        earn(t.prize, `Scratch-off win: ${SCRATCH.find((x) => x.id === t.game)?.name}`, 'bets');
        if (t.prize >= 100) logAction('scratch', `won $${t.prize.toLocaleString()} on a scratch-off ticket!`);
    }
    saveMeta();
    return t.prize;
}

// ---------- toasts for new story events ----------
export function dpSync(silent = false) {
    const out = [];
    try {
        const s = dpState(); const g = dpStore();
        let changed = false;
        for (const k of s.keys) {
            if (g.seen[k.key]) continue;
            g.seen[k.key] = true; changed = true;
            // A dream {{user}} just woke up from goes straight into the Dream Journal.
            if (k.kind === 'dream') {
                const text = str(k.j.text || k.j.dream, 1200);
                if (text && isPhoneAppInstalled('dreams')) {
                    g.dreams.unshift({ id: 'dr' + id8(), title: str(k.j.title, 60) || text.slice(0, 40), text, mood: str(k.j.mood, 20) || 'strange', haunt: false, meaning: '', fromStory: true, ...stamp() });
                    g.dreams = g.dreams.slice(0, 40);
                    if (!silent) out.push({ app: 'dreams', icon: 'fa-cloud-moon-rain', text: `Dream logged: ${str(k.j.title, 40) || text.slice(0, 40)}` });
                }
                continue;
            }
            if (k.kind === 'closet' && isPhoneAppInstalled('closet')) {
                for (const piece of (Array.isArray(k.j.items) ? k.j.items : [k.j])) {
                    const added = closetFromPurchase(piece?.name || piece, { slot: norm(piece?.slot), from: k.j.from || piece?.from, force: true, save: false });
                    if (added && !silent) out.push({ app: 'closet', icon: 'fa-shirt', text: `Added to your closet: ${added.name}` });
                }
                continue;
            }
            if (silent) continue;
            const j = k.j;
            const n = {
                vm: ['voicemail', 'fa-voicemail', `New voicemail from ${str(j.from, 40)}`], burner: ['burner', 'fa-user-secret', `Burner text from ${str(j.from || j.to, 40)}`],
                cash: ['cash', 'fa-dollar-sign', norm(j.type) === 'request' ? `${str(j.from || j.to, 40)} requested $${num(j.amount)}` : `${str(j.from, 40)} sent you $${num(j.amount)}`],
                ex: ['exfiles', 'fa-heart-crack', `Ex alert: ${str(j.name, 40)}`], cryptid: ['cryptids', 'fa-ghost', `New sighting: ${str(j.creature || j.name, 40)}`],
                delivery: ['stores', 'fa-truck', `${str(j.store, 40)}: ${norm(j.status) || 'on the way'}`], song: ['music', 'fa-music', `${str(j.from, 40) || 'Someone'} sent you a song`],
                stock: ['stocks', 'fa-chart-line', `${str(j.symbol, 8).toUpperCase()} ${num(j.move) > 0 ? '+' : ''}${num(j.move)}%`], health: ['health', 'fa-heart-pulse', `Health: ${str(j.event || j.condition, 40)}`],
                nf: ['netflix', 'fa-film', norm(j.type) === 'ahead' ? `${str(j.from, 40) || 'Someone'} watched ahead on ${str(j.show, 40)}!` : `${str(j.from, 40) || 'Someone'} recommended ${str(j.show, 40)}`],
                gig: ['gigs', 'fa-briefcase', num(j.tip) > 0 ? `You got a $${num(j.tip)} tip!` : 'Gig update'], pet: ['pet', 'fa-paw', 'Your pet did something'],
            }[k.kind];
            if (n && isPhoneAppInstalled(n[0])) out.push({ app: n[0], icon: n[1], text: n[2] });
        }
        if (Object.keys(g.seen).length > 600) g.seen = Object.fromEntries(Object.entries(g.seen).slice(-400));
        if (isPhoneAppInstalled('obgyn')) { absorbObTags(s.ob); out.push(...newObToasts(silent)); }
        out.push(...absorbLifeTags(s.keys, isPhoneAppInstalled, silent));
        const bets = settleBets(); if (!silent) out.push(...bets.filter(() => isPhoneAppInstalled('bets')));
        if (changed) saveMeta();
    } catch (e) { console.warn("[Destani's Phone] sync", e); }
    return out;
}

// ---------- what the model is told ----------
export function dpInjectBlock() {
    const on = (id) => isPhoneAppInstalled(id);
    const g = dpStore(); const lines = [];
    const tag = (app, text) => { if (on(app)) lines.push(text); };
    tag('voicemail', 'VOICEMAIL: when a call to {{user}} goes unanswered, the caller may leave one: <!--tel:vm:{"from":"name","text":"what they say","seconds":20}-->');
    tag('cash', 'CASH APP: a character sending {{user}} money: <!--tel:cash:{"from":"name","amount":20,"note":"for pizza"}-->; requesting money: <!--tel:cash:{"from":"name","amount":20,"note":"","type":"request"}-->');
    tag('closet', 'CLOSET: whenever {{user}} buys, is gifted or otherwise gets a piece of clothing, shoes, lingerie or an accessory in the story, add it: <!--tel:closet:{"name":"short item name with color","slot":"top|bottom|dress|outer|char|merch|lingerie|shoes|jewel|acc|scent","from":"store or who gave it"}--> (one tag per piece; slot char = something of {{char}}’s that {{user}} takes or borrows; skip things that are not worn).');
    tag('stores', 'DELIVERIES: when an order from the phone moves along or arrives: <!--tel:delivery:{"store":"exact store name","status":"on the way|arrived","note":""}-->');
    tag('dreams', 'DREAMS: every time {{user}} wakes up from a dream (or a nightmare) in the story, log it: <!--tel:dream:{"title":"short title","text":"what they dreamed, 1-3 sentences","mood":"sweet|strange|scary|sad|spicy"}-->');
    tag('exfiles', 'EXES: when one of {{user}}\'s exes shows up, texts or posts: <!--tel:ex:{"name":"","note":"what happened"}-->');
    tag('findmy', 'FIND MY: when a character\'s location changes in a way {{user}} could see on Find My: <!--tel:loc:{"name":"","place":""}-->');
    tag('weather', 'WEATHER: if the weather becomes notable: <!--tel:wx:{"place":"","temp":58,"cond":"Thunderstorm","high":61,"low":50}-->');
    tag('health', 'HEALTH: if {{user}} gets hurt, sick or better: <!--tel:health:{"event":"sprained ankle","status":"new|better|healed","note":""}-->');
    tag('music', 'MUSIC: a character sending {{user}} a song: <!--tel:song:{"from":"name","title":"","artist":"","note":""}-->');
    tag('stocks', 'MARKETS: big market news in the story: <!--tel:stock:{"symbol":"TSLA","move":-12,"note":"why"}--> (move is a percent).');
    tag('netflix', 'NETFLIX: a character recommending a show to {{user}}: <!--tel:nf:{"from":"name","show":"made-up title","note":""}-->; someone on {{user}}\'s account watching ahead without them: <!--tel:nf:{"from":"name","show":"","type":"ahead","note":""}-->');
    tag('obgyn', 'OBGYN (only when it really happens): period starts/ends: <!--tel:ob:{"type":"period","status":"started|ended"}-->; pregnancy confirmed: <!--tel:ob:{"type":"pregnant","weeks":6}-->; the doctor\'s office messages {{user}}: <!--tel:ob:{"type":"msg","from":"","text":""}-->; a test result: <!--tel:ob:{"type":"result","test":"","result":"","note":""}-->; after a visit: <!--tel:ob:{"type":"visit","note":""}-->; ultrasound photo: <!--tel:ob:{"type":"ultrasound","week":12,"caption":""}-->; prescription ready: <!--tel:ob:{"type":"rx","name":"","status":"ready"}-->; someone suggests a baby name: <!--tel:ob:{"type":"name","from":"","name":""}-->');
    tag('burner', 'BURNER: someone texting {{user}}\'s anonymous burner number: <!--tel:burner:{"from":"name or unknown","text":""}-->');
    lines.push(...lifeTagLines(on));
    if (lines.length) lines.unshift('EXTRA PHONE APP TAGS (hidden, optional, only when the story really does this):');
    const state = [];
    if (on('closet') && g.outfit && chatLen() - g.outfit.chatLength < 40) state.push(`{{user}} is wearing: ${g.outfit.text}.`);
    if (on('music') && g.playing?.share && fresh(g.playing, 10)) state.push(`Playing out loud right now: "${g.playing.title}" by ${g.playing.artist}.`);
    if (on('findmy')) { const sh = Object.values(g.sharing); if (sh.length) state.push(`{{user}} shares their live location with: ${sh.join(', ')}.`); }
    if (false && on('pet') && g.pet) { const ps = petStats(g.pet); state.push(`{{user}} has a virtual pet app with a ${PETS.find((p) => p.id === g.pet.kind)?.name.toLowerCase()} named ${g.pet.name} (${ps.mood}). It is only an app.`); }
    if (on('gigs') && g.gig) state.push(`{{user}} is currently doing a gig: "${g.gig.title}"${g.gig.where ? ` at ${g.gig.where}` : ''}.`);
    if (on('exfiles') && g.exes.length) state.push(`{{user}}'s exes (may come up naturally): ${g.exes.slice(0, 6).map((e) => `${e.name}${e.ended ? ` (${e.ended.slice(0, 60)})` : ''}`).join('; ')}.`);
    if (on('horoscope') && g.sign) state.push(`{{user}} is a ${g.sign}.`);
    if (on('dreams')) { const d = g.dreams.filter((x) => x.haunt).slice(0, 2); if (d.length) state.push(`Dreams {{user}} had that may echo subtly as omens: ${d.map((x) => `"${x.text.slice(0, 160)}"`).join(' / ')}.`); }
    if (on('stores') || on('food')) { const s = dpState(); const open = g.orders.filter((o) => orderStatus(o, s) !== 'delivered' && o.chatLength > chatLen() - 12).slice(0, 3); if (open.length) state.push(`Deliveries on the way to {{user}}: ${open.map((o) => `${o.items} from ${o.store}`).join('; ')}.`); }
    if (on('netflix')) { const t = nfInjectState(); if (t) state.push(t); }
    if (on('obgyn')) { const t = obInjectState(); if (t) state.push(t); }
    state.push(...lifeState(on));
    const acts = g.log.filter((x) => fresh(x) && on(x.app)).slice(-8).map((x) => `- {{user}} ${x.text}`);
    if (!lines.length && !state.length && !acts.length) return '';
    const out = [...lines];
    if (state.length) out.push('PHONE LIFE: ' + state.join(' '));
    if (acts.length) out.push("JUST DONE ON {{user}}'S PHONE (the story may react; never undo it):", ...acts);
    return out.join('\n');
}
export const saveMetaNow = () => saveMeta();
export function saveDp() { saveMeta(); }
