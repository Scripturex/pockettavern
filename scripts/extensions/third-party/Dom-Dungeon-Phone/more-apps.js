// More apps: Mail, Groceries & Pantry, Recipes, Photos, My Car, Work, Trips, Reservations, Boards,
// Forum, Local News, Family, Wishlist, Their Phone, Glam, House Hunt, Owl Post, Daily Prophet,
// Castle Map, Howlers and Revision. One file for all three phones: PHONE says which phone this is.
// Everything is saved with the chat in getMeta().more[appId].
import { getMeta, saveMeta, isPhoneAppInstalled, getRpNow } from './state.js';
import { generateRaw } from '../../../../script.js';
import { logSocialToChat } from './social.js';
import { addTransaction, fmtMoney, getBank } from './bank.js';

import { PHONE, MORE, MORE_APPS } from './more-list.js';
export { PHONE, MORE, MORE_APPS };
import { recurringTick } from './recurring.js';
import { invitesSync, invitesLine, invites as invitesStore } from './invites.js';
export const WIZ = PHONE !== 'D';

const ADULT = 'Everyone in anything flirty or sexual is an adult. Anyone under 18 is never part of sexual or flirty content.';
const id8 = () => Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 6);
export const str = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const arr = (v, n = 50) => (Array.isArray(v) ? v : []).slice(0, n);
const num = (v, d = 0) => { const n = Number(String(v ?? '').replace(/[^0-9.\-]/g, '')); return Number.isFinite(n) ? n : d; };
const norm = (s) => str(s).toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
export const has = (id) => { try { return isPhoneAppInstalled(id); } catch { return true; } };

/** This app's saved data for the current chat. */
export function store(id) {
    const m = getMeta();
    if (!m.more || typeof m.more !== 'object') m.more = {};
    if (!m.more[id] || typeof m.more[id] !== 'object') m.more[id] = {};
    return m.more[id];
}
export const save = () => saveMeta();

// ── Story context and the AI ──
export function userName() { try { return SillyTavern.getContext().name1 || 'User'; } catch { return 'User'; } }
export function charName() { try { return SillyTavern.getContext().name2 || ''; } catch { return ''; } }
function fields() {
    try { const ctx = SillyTavern.getContext(), f = ctx.getCharacterCardFields?.() || {}, c = ctx.characters?.[ctx.characterId] || {};
        return { card: str([f.description || c.description, f.personality || c.personality].filter(Boolean).join('\n'), 1800), scenario: str(f.scenario || c.scenario, 700), persona: str(f.persona || ctx.powerUserSettings?.persona_description, 1200) };
    } catch { return { card: '', scenario: '', persona: '' }; }
}
export function recentStory(n = 12) {
    try {
        return (SillyTavern.getContext().chat || []).filter((m) => m && !m.is_system).slice(-n)
            .map((m) => `${m.is_user ? userName() : m.name || charName()}: ${String(m.mes || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 700)}`).join('\n');
    } catch { return ''; }
}
export function storyTime() { try { return getRpNow(); } catch { return new Date(); } }
export const timeText = (d = storyTime()) => d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const WORLD = () => PHONE === 'H' ? 'the Harry Potter–style wizarding world; the player is a student at a school of witchcraft and wizardry'
    : PHONE === 'W' ? 'the Harry Potter–style wizarding world; the player is a grown witch or wizard living in it' : 'the modern real world';

/** The shared top of every prompt: who, the cards and the story. */
export function context(task, n = 12) {
    const f = fields();
    return `You are the "${task}" app on ${userName()}'s phone in an ongoing roleplay set in ${WORLD()}. ${userName()} is the player; ${charName() || 'the character'} is the main character they roleplay with.
CHARACTER CARD (${charName() || 'character'}): ${f.card || '(none)'}
PERSONA (${userName()}): ${f.persona || '(none)'}
${f.scenario ? `SCENARIO: ${f.scenario}\n` : ''}STORY TIME NOW: ${timeText()}
RECENT STORY:
${recentStory(n) || '(the story has just started)'}
${ADULT}`;
}
function parseJson(raw) {
    let s = String(raw || '').replace(/```(?:json)?/gi, '');
    const a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a < 0 || b < a) return null;
    s = s.slice(a, b + 1);
    try { return JSON.parse(s); } catch { try { return JSON.parse(s.replace(/,\s*([}\]])/g, '$1')); } catch { return null; } }
}
export async function ask(prompt, length = 1200) {
    const owner = getMeta();
    const obj = parseJson(await generateRaw({ prompt, responseLength: length }));
    if (getMeta() !== owner) throw new Error('The chat changed.');
    if (!obj) throw new Error('Nothing came back. Try again.');
    return obj;
}
/** Tell the story what happened in the phone. */
export function log(text) { try { logSocialToChat(`${userName()} ${text}`, { marker: 'more' }); } catch { /* optional */ } }
/** Money: negative spends, positive earns. Quietly skipped if there's no bank. */
export function pay(amount, label, category = 'другое') {
    const a = num(amount); if (!a || !has('bank')) return false;
    try { addTransaction({ amount: a, label: str(label, 60), category }); return true; } catch { return false; }
}
export const money = (n) => { try { return fmtMoney(num(n)); } catch { return String(num(n)); } };
export const currency = () => { try { return getBank().currency || (WIZ ? 'Galleons' : 'USD'); } catch { return WIZ ? 'Galleons' : 'USD'; } };

// ── Mail ──
export function mail() { const s = store('mail'); s.items = arr(s.items, 80); return s; }
export async function fetchMail(n = 6) {
    const s = mail();
    const o = await ask(`${context('Mail')}
Write ${n} new emails ${userName()} just received that fit their life, job, money, shopping, relationships and the story: a mix of bills (with an amount due), work or school, shop receipts, newsletters, personal emails from people in the story, spam, and at most one surprise. ${WIZ ? 'In the wizarding world include things like Gringotts statements, Ministry or school notices, Witch Weekly newsletters and owl-order receipts.' : ''}
Already in the inbox (do not repeat): ${JSON.stringify(s.items.slice(0, 15).map((x) => x.subject))}
Return JSON only: {"emails":[{"from":"Sender name","address":"sender@example.com","subject":"","body":"2-6 short paragraphs","tag":"bill|work|school|receipt|newsletter|personal|spam","amount":0}]}`, 2400);
    let added = 0;
    for (const e of arr(o.emails, n)) {
        if (!str(e?.subject)) continue;
        s.items.unshift({ id: 'm' + id8(), from: str(e.from, 60), address: str(e.address, 80), subject: str(e.subject, 120), body: String(e.body || '').slice(0, 3000), tag: str(e.tag, 20).toLowerCase() || 'personal', amount: num(e.amount), at: timeText(), unread: true, thread: [] });
        added++;
    }
    save(); return added;
}
export async function replyMail(id, text) {
    const m = mail().items.find((x) => x.id === id); if (!m) return;
    m.thread.push({ me: true, text: str(text, 2000) }); save();
    log(`replied to an email from ${m.from} ("${m.subject}"): "${str(text, 300)}"`);
    if (m.tag === 'spam' || m.tag === 'newsletter') return;
    const o = await ask(`${context('Mail', 8)}
${userName()} replied to this email. Write ${m.from}'s answer.
EMAIL: ${m.subject}\n${m.body}
THREAD: ${JSON.stringify(m.thread)}
Return JSON only: {"reply":""}`, 800);
    if (str(o.reply)) { m.thread.push({ me: false, text: String(o.reply).slice(0, 2000) }); m.unread = true; save(); }
}
export function payMail(id) { const m = mail().items.find((x) => x.id === id); if (!m || m.paid || !(m.amount > 0)) return false; pay(-m.amount, `${m.from}: ${m.subject}`, 'жильё'); m.paid = true; save(); log(`paid the ${m.from} bill (${money(m.amount)}) from their email.`); return true; }

// ── Groceries & Pantry ──
export const FOOD_RE = /\b(bread|loaf|bagels?|croissants?|muffins?|cakes?|cupcakes?|cookies?|pastr(y|ies)|donuts?|pie|sandwich|milk|eggs?|cheese|butter|yogurt|cream|fruit|apples?|bananas?|berries|grapes|lemons?|vegetables?|veggies|lettuce|tomato(es)?|potato(es)?|onions?|garlic|carrots?|rice|pasta|noodles|flour|sugar|cereal|oats|coffee|tea|juice|soda|water|wine|beer|chicken|beef|pork|steak|bacon|fish|salmon|tuna|shrimp|meat|sauce|soup|snacks?|chips|crisps|candy|chocolate|sweets|frogs?|butterbeer|pumpkin juice|treacle|cauldron cakes?|groceries|pizza|spices?|salt|pepper|oil|honey|jam|peanut butter|nuts|ice cream|frozen)\b/i;
const WEAR_RE = /\b(sweater|jumper|cardigan|shirt|tee|top|dress|skirt|jeans|pants|trousers|shorts|jacket|coat|hoodie|boots?|shoes?|heels|sneakers|socks|scarf|hat|beanie|gloves|bra|panties|lingerie|robe|gown|blazer|leggings|bag|purse|necklace|ring|earrings|bracelet|mug|candle|soap|lotion|shampoo|perfume)\b/i;
const PANTRY_CATS = ['Fridge', 'Freezer', 'Cupboard', 'Fruit & veg', 'Snacks & sweets', 'Drinks', 'Baby & kids', 'Household'];
export function pantry() { const s = store('pantry'); s.list = arr(s.list, 100); s.items = arr(s.items, 200); return s; }
const catFor = (name) => /frozen|ice cream/i.test(name) ? 'Freezer' : /milk|eggs?|cheese|butter|yogurt|cream|chicken|beef|pork|steak|bacon|fish|salmon|meat|juice/i.test(name) ? 'Fridge' : /fruit|apple|banana|berr|grape|lemon|veg|lettuce|tomato|potato|onion|garlic|carrot/i.test(name) ? 'Fruit & veg' : /chips|crisps|candy|chocolate|sweets|cookie|snack|frog/i.test(name) ? 'Snacks & sweets' : /soda|water|wine|beer|coffee|tea|butterbeer/i.test(name) ? 'Drinks' : 'Cupboard';
export function addPantry(name, cat = '', qty = '') { name = str(name, 60); if (!name) return null; const s = pantry(); const it = { id: 'p' + id8(), name, qty: str(qty, 20), cat: PANTRY_CATS.includes(cat) ? cat : catFor(name) }; s.items.unshift(it); save(); return it; }
export function addList(name, by = 'me', price = 0) { name = str(name, 60); if (!name) return null; const s = pantry(); if (s.list.some((x) => norm(x.name) === norm(name))) return null; const it = { id: 'g' + id8(), name, by, price: num(price) }; s.list.push(it); save(); return it; }
/** Food bought in the Shop or Stores lands in the pantry. */
export function pantryFromPurchase(name, from = '', force = false) {
    if (!MORE_APPS.includes('pantry') || !has('pantry') || !(force || FOOD_RE.test(String(name || ''))) || WEAR_RE.test(String(name || ''))) return null;
    const it = addPantry(name); if (it) it.from = str(from, 40); save(); return it;
}
export function buyList(ids) {
    const s = pantry(), got = s.list.filter((x) => ids.includes(x.id)); if (!got.length) return 0;
    const total = got.reduce((t, x) => t + num(x.price), 0);
    if (total > 0) pay(-total, `Groceries (${got.length} items)`, 'еда');
    for (const x of got) addPantry(x.name);
    s.list = s.list.filter((x) => !ids.includes(x.id)); save();
    log(`bought groceries: ${got.map((x) => x.name).join(', ')}${total > 0 ? ` (${money(total)})` : ''}.`);
    return got.length;
}
export async function fillPantry() {
    const s = pantry();
    const o = await ask(`${context('Groceries & Pantry')}
Stock ${userName()}'s kitchen as it really is in the story: 18-26 foods and household basics they would have at home (who lives there, kids, budget, diet, culture). Then a shopping list of 5-8 things they are running low on or need for plans in the story; ${charName() || 'the character'} may have added some (by "char") if they live together. Give each list item an estimated price in ${currency()}.
Already in the pantry: ${JSON.stringify(s.items.map((x) => x.name).slice(0, 60))}
Return JSON only: {"pantry":[{"name":"","qty":"","cat":"${PANTRY_CATS.join('|')}"}],"list":[{"name":"","price":0,"by":"me|char"}]}`, 1800);
    let n = 0; const have = new Set(s.items.map((x) => norm(x.name)));
    for (const x of arr(o.pantry, 30)) if (str(x?.name) && !have.has(norm(x.name))) { addPantry(x.name, x.cat, x.qty); have.add(norm(x.name)); n++; }
    for (const x of arr(o.list, 10)) if (str(x?.name) && addList(x.name, x.by === 'char' ? 'char' : 'me', x.price)) n++;
    return n;
}

// ── Recipes ──
export function recipes() { const s = store('recipes'); s.ideas = arr(s.ideas, 12); s.saved = arr(s.saved, 40); return s; }
export async function suggestRecipes(craving = '') {
    const s = recipes(), pan = pantry().items.map((x) => x.name);
    const o = await ask(`${context('Recipes', 8)}
Suggest 4 dishes ${userName()} could cook right now, mostly from what is in their pantry, fitting who they are feeding, the time of day and the story${craving ? `, and this craving: ${str(craving, 120)}` : ''}.${WIZ ? ' Wizarding dishes are welcome.' : ''}
PANTRY: ${JSON.stringify(pan.slice(0, 80))}
Return JSON only: {"recipes":[{"name":"","time":"30 min","serves":2,"why":"one line","uses":["pantry items used, exact names"],"missing":["items to buy"],"steps":["short steps"]}]}`, 2200);
    s.ideas = arr(o.recipes, 6).filter((r) => str(r?.name)).map((r) => ({ id: 'r' + id8(), name: str(r.name, 80), time: str(r.time, 20), serves: num(r.serves, 2), why: str(r.why, 160), uses: arr(r.uses, 15).map((x) => str(x, 50)), missing: arr(r.missing, 10).map((x) => str(x, 50)), steps: arr(r.steps, 14).map((x) => str(x, 300)) }));
    save(); return s.ideas.length;
}
export const findRecipe = (id) => { const s = recipes(); return s.ideas.find((x) => x.id === id) || s.saved.find((x) => x.id === id) || null; };
export function cookRecipe(id) {
    const r = findRecipe(id); if (!r) return 0;
    const p = pantry(); let used = 0;
    for (const u of r.uses) { const i = p.items.findIndex((x) => norm(x.name).includes(norm(u)) || norm(u).includes(norm(x.name))); if (i >= 0) { p.items.splice(i, 1); used++; } }
    save(); log(`cooked ${r.name}${used ? ` using ${r.uses.join(', ')} from the kitchen` : ''}.`);
    return used;
}
export function missingToList(id) { const r = findRecipe(id); let n = 0; for (const m of r?.missing || []) if (addList(m)) n++; return n; }
export function toggleSaveRecipe(id) { const s = recipes(), i = s.saved.findIndex((x) => x.id === id); if (i >= 0) s.saved.splice(i, 1); else { const r = findRecipe(id); if (r) s.saved.unshift(r); } save(); }

// ── Photos: every picture saved anywhere in this chat's phone data ──
const IMG_RE = /^(data:image\/|blob:|https?:\/\/[^\s"'<>]+\.(png|jpe?g|webp|gif)(\?|#|$)|\/?[\w\-./%]+\.(png|jpe?g|webp|gif)(\?|$))/i;
const ALBUM_NAMES = { ig: 'Instagram', tw: 'X', of: 'OnlyFans', snap: 'Snapchat', couple: 'Couples', camera: 'Camera', threads: 'Messages', sms: 'Messages', contacts: 'Contacts', destani: 'Apps', more: 'Apps', discord: 'Discord', tinder: 'Tinder', social: 'Social' };
export function photos() {
    const s = store('photos'); s.hidden = arr(s.hidden, 2000);
    const seen = new Set(), out = [], hidden = new Set(s.hidden);
    const walk = (v, path, depth) => {
        if (depth > 9 || out.length > 1500 || v == null) return;
        if (typeof v === 'string') { if (v.length > 8 && IMG_RE.test(v) && !seen.has(v) && !hidden.has(v)) { seen.add(v); out.push({ src: v, album: path[0], key: path[path.length - 1] }); } return; }
        if (Array.isArray(v)) { for (const x of v) walk(x, path, depth + 1); return; }
        if (typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'photos' && depth === 1) continue; walk(x, path.length ? [...path, k] : [k], depth + 1); }
    };
    walk(getMeta(), [], 0);
    for (const p of out) { const a = String(p.album || ''); p.album = /avatar/i.test(p.key) ? 'Avatars' : ALBUM_NAMES[a] || (a ? a.replace(/^./, (c) => c.toUpperCase()) : 'Other'); }
    return out.reverse();
}
export function hidePhoto(src) { const s = store('photos'); s.hidden = arr(s.hidden, 2000); s.hidden.push(src); save(); }

// ── My Car ──
export function car() { const s = store('car'); s.log = arr(s.log, 40); return s; }
export async function fillCar() {
    const o = await ask(`${context('My Car')}
Describe the car ${userName()} drives in the story (fitting their age, money and life), or say they have none. Return JSON only: {"has":true,"make":"","model":"","year":2018,"color":"","plate":"","fuel":65,"miles":48210,"tank":55,"parked":"where it is parked now","issues":["anything wrong with it, or empty"]}`, 600);
    const s = car();
    if (o.has === false) { s.none = true; save(); return 0; }
    Object.assign(s, { none: false, make: str(o.make, 30), model: str(o.model, 40), year: num(o.year), color: str(o.color, 30), plate: str(o.plate, 12), fuel: Math.max(0, Math.min(100, num(o.fuel, 60))), miles: num(o.miles), tank: num(o.tank, 50) || 50, parked: str(o.parked, 80), issues: arr(o.issues, 4).map((x) => str(x, 80)).filter(Boolean) });
    save(); return 1;
}
export function carFill() { const s = car(), need = 100 - (s.fuel || 0); if (need < 3) return 0; const cost = Math.round(need / 100 * (s.tank || 50) * 100) / 100; pay(-cost, 'Gas', 'транспорт'); s.fuel = 100; s.log.unshift({ at: timeText(), text: 'Filled up', cost }); save(); log(`filled up the ${s.make || 'car'} with gas (${money(cost)}).`); return cost; }
export function carDrive(where, miles) { const s = car(), m = Math.max(1, num(miles, 10)); s.miles = (s.miles || 0) + m; s.fuel = Math.max(0, (s.fuel || 0) - m / 3.5); s.parked = str(where, 80) || s.parked; s.log.unshift({ at: timeText(), text: `Drove to ${s.parked} (${m} mi)` }); save(); log(`drove the ${s.make || 'car'} to ${s.parked}.`); }
export function carService(what, cost) { const s = car(); pay(-num(cost), `Car: ${what}`, 'транспорт'); s.issues = (s.issues || []).filter((x) => !new RegExp(what.split(' ')[0], 'i').test(x)); if (/repair|fix/i.test(what)) s.issues = []; s.log.unshift({ at: timeText(), text: what, cost: num(cost) }); save(); log(`took the car in for ${what.toLowerCase()} (${money(cost)}).`); }
export function carPark(where) { const s = car(); s.parked = str(where, 80); save(); }

// ── Work ──
export function work() { const s = store('work'); s.shifts = arr(s.shifts, 30); s.msgs = arr(s.msgs, 80); s.slips = arr(s.slips, 30); s.hours = num(s.hours); return s; }
export async function fillWork() {
    const s = work();
    const o = await ask(`${context('Work')}
Set up ${userName()}'s job as the story shows it (or a believable one from the persona; if they clearly don't work, say so). Give this week's shifts, the boss and 2-4 coworkers, the pay in ${currency()}, and 3 recent messages in the team chat.
Return JSON only: {"works":true,"title":"","place":"","boss":"","coworkers":[""],"rate":0,"per":"hour|week|month","payday":"Fridays","shifts":[{"day":"Mon","start":"9:00 AM","end":"5:00 PM"}],"messages":[{"from":"","text":""}]}`, 1400);
    if (o.works === false) { s.none = true; save(); return 0; }
    Object.assign(s, { none: false, title: str(o.title, 60), place: str(o.place, 60), boss: str(o.boss, 40), coworkers: arr(o.coworkers, 6).map((x) => str(x, 40)).filter(Boolean), rate: num(o.rate), per: ['hour', 'week', 'month'].includes(o.per) ? o.per : 'hour', payday: str(o.payday, 40) });
    s.shifts = arr(o.shifts, 10).map((x) => ({ id: 's' + id8(), day: str(x.day, 12), start: str(x.start, 12), end: str(x.end, 12), done: false }));
    for (const m of arr(o.messages, 5)) if (str(m?.text)) s.msgs.push({ id: 'w' + id8(), from: str(m.from, 40), text: str(m.text, 500), at: timeText() });
    save(); return 1;
}
const hoursBetween = (a, b) => { const t = (x) => { const m = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i.exec(x || ''); if (!m) return null; let h = +m[1] % 12; if (/pm/i.test(m[3] || '')) h += 12; if (!m[3] && +m[1] === 12) h = 12; return h + (+(m[2] || 0)) / 60; }; const x = t(a), y = t(b); if (x == null || y == null) return 8; return ((y - x + 24) % 24) || 8; };
export function clock(on) {
    const s = work();
    if (on) { s.clockedAt = Date.now(); s.clockedText = timeText(); save(); log(`clocked in at ${s.place || 'work'}.`); return; }
    const sh = s.shifts.find((x) => !x.done); const h = sh ? hoursBetween(sh.start, sh.end) : 8;
    if (sh) sh.done = true; s.hours += h; s.clockedAt = 0; save(); log(`clocked out of ${s.place || 'work'} after a ${h}-hour shift.`);
}
export function getPaid() {
    const s = work(); const amount = Math.round((s.per === 'hour' ? s.hours * s.rate : s.rate) * 100) / 100;
    if (!(amount > 0)) return 0;
    pay(amount, `Paycheck · ${s.place || 'Work'}`, 'зарплата'); s.slips.unshift({ id: 'p' + id8(), at: timeText(), hours: s.hours, amount }); s.hours = 0; save();
    log(`got paid ${money(amount)} from ${s.place || 'work'}.`); return amount;
}
export async function workChat(text = '') {
    const s = work();
    if (text) { s.msgs.push({ id: 'w' + id8(), from: userName(), mine: true, text: str(text, 500), at: timeText() }); save(); }
    const o = await ask(`${context('Work chat', 8)}
This is the team chat at ${s.place || 'work'} (boss ${s.boss || '?'}, coworkers ${JSON.stringify(s.coworkers || [])}). ${text ? `${userName()} just wrote: "${str(text, 500)}". Write 1-3 replies.` : 'Write 1-3 new messages people sent since the last ones (shift swaps, schedule, gossip, the boss asking something).'}
LAST MESSAGES: ${JSON.stringify(s.msgs.slice(-8).map((m) => `${m.from}: ${m.text}`))}
Return JSON only: {"messages":[{"from":"","text":""}]}`, 700);
    for (const m of arr(o.messages, 3)) if (str(m?.text)) s.msgs.push({ id: 'w' + id8(), from: str(m.from, 40), text: str(m.text, 500), at: timeText() });
    save(); if (text) log(`messaged the work chat: "${str(text, 200)}"`);
}

// ── Trips ──
export function trips() { const s = store('trips'); s.items = arr(s.items, 20); return s; }
export async function planTrip({ where = '', when = '', budget = '', who = '' } = {}) {
    const s = trips();
    const o = await ask(`${context('Trips', 8)}
Plan a getaway for ${userName()}${who ? ` with ${str(who, 60)}` : ''}${where ? ` to ${str(where, 80)}` : ' somewhere that fits them and the story'}${when ? `, ${str(when, 60)}` : ''}${budget ? `, budget about ${str(budget, 30)} ${currency()}` : ''}. ${WIZ ? 'Travel can be by Portkey, Floo, Knight Bus, broom or Muggle plane.' : ''} Price it in ${currency()}.
Return JSON only: {"dest":"","when":"","nights":3,"how":"how they get there","stay":"where they stay","cost":0,"plan":["Day 1: ...","Day 2: ..."],"pack":["things to bring"]}`, 1400);
    if (!str(o.dest)) throw new Error('No trip came back. Try again.');
    const t = { id: 't' + id8(), dest: str(o.dest, 80), when: str(o.when || when, 60), nights: num(o.nights, 2), how: str(o.how, 120), stay: str(o.stay, 120), cost: num(o.cost), plan: arr(o.plan, 10).map((x) => str(x, 300)), pack: arr(o.pack, 20).map((x) => str(x, 60)), who: str(who, 60), booked: false };
    s.items.unshift(t); save(); return t;
}
export function bookTrip(id) { const t = trips().items.find((x) => x.id === id); if (!t || t.booked) return; pay(-t.cost, `Trip to ${t.dest}`, 'путешествия'); t.booked = true; save(); log(`booked a trip to ${t.dest} (${t.when}${t.who ? `, with ${t.who}` : ''}): ${t.how}, staying at ${t.stay}.`); }

// ── Reservations ──
export function reserve() { const s = store('reserve'); s.found = arr(s.found, 8); s.bookings = arr(s.bookings, 20); return s; }
export async function findTables({ what = '', when = '', party = 2 } = {}) {
    const s = reserve();
    const o = await ask(`${context('Reservations', 6)}
Find 4 places to eat that fit ${userName()}, where they live and the story${what ? `, for: ${str(what, 120)}` : ''}${when ? `, ${str(when, 40)}` : ''}, party of ${num(party, 2)}. ${WIZ ? 'Wizarding places (the Leaky Cauldron, Diagon Alley cafés, Hogsmeade tea rooms) and Muggle ones both work.' : ''} Give 3 open times each.
Return JSON only: {"places":[{"name":"","cuisine":"","price":"$$","area":"","vibe":"one line","times":["7:00 PM","8:30 PM"]}]}`, 1000);
    s.found = arr(o.places, 6).filter((p) => str(p?.name)).map((p) => ({ id: 'f' + id8(), name: str(p.name, 60), cuisine: str(p.cuisine, 40), price: str(p.price, 6), area: str(p.area, 40), vibe: str(p.vibe, 140), times: arr(p.times, 4).map((x) => str(x, 12)) }));
    s.when = str(when, 40); s.party = num(party, 2); save(); return s.found.length;
}
export function book(fid, time, withChar) {
    const s = reserve(), f = s.found.find((x) => x.id === fid); if (!f) return;
    const b = { id: 'b' + id8(), name: f.name, area: f.area, when: `${s.when || 'Tonight'} ${time}`.trim(), party: s.party || 2, withChar: !!withChar };
    s.bookings.unshift(b); save();
    log(`booked a table at ${f.name} for ${b.when}, party of ${b.party}${withChar && charName() ? `, and invited ${charName()}` : ''}.`);
}
export function cancelBooking(id) { const s = reserve(), b = s.bookings.find((x) => x.id === id); s.bookings = s.bookings.filter((x) => x.id !== id); save(); if (b) log(`cancelled the reservation at ${b.name} (${b.when}).`); }

// ── Boards ──
export function boards() { const s = store('boards'); s.items = arr(s.items, 30); return s; }
export function newBoard(name) { name = str(name, 40); if (!name) return null; const b = { id: 'bd' + id8(), name, pins: [] }; boards().items.unshift(b); save(); return b; }
export async function fillBoard(id) {
    const b = boards().items.find((x) => x.id === id); if (!b) return 0;
    const o = await ask(`${context('Boards', 6)}
Make 8 pins for ${userName()}'s mood board "${b.name}" that fit their taste, persona and the story. Each pin is a picture idea with a short title, a one-line note and a main colour.
Already pinned: ${JSON.stringify(b.pins.map((p) => p.title))}
Return JSON only: {"pins":[{"title":"","note":"","color":"#000000","picture":"one sentence describing the photo"}]}`, 1200);
    let n = 0; for (const p of arr(o.pins, 10)) if (str(p?.title)) { b.pins.push({ id: 'pn' + id8(), title: str(p.title, 60), note: str(p.note, 160), color: /^#[0-9a-f]{3,6}$/i.test(p.color || '') ? p.color : '#888', picture: str(p.picture, 300) }); n++; }
    save(); return n;
}
export async function fillBoards() {
    const s = boards();
    const o = await ask(`${context('Boards', 6)}
Name 3 mood boards ${userName()} would keep, from their persona and the story (outfits, dream home, wedding, tattoos, trip, nursery…). Return JSON only: {"boards":["",""]}`, 300);
    let n = 0; for (const name of arr(o.boards, 3)) { if (s.items.some((b) => norm(b.name) === norm(name))) continue; const b = newBoard(name); if (b) n += await fillBoard(b.id); }
    return n;
}
export async function pinPicture(bid, pid) {
    const b = boards().items.find((x) => x.id === bid), p = b?.pins.find((x) => x.id === pid); if (!p) return;
    const { makeImage } = await import('./photo-gen.js');
    p.img = await makeImage(p.picture || `${p.title}. ${p.note}`, { aspect: '4:5', phoneApp: 'boards' }); save();
}

// ── Forum ──
export function forum() { const s = store('forum'); s.posts = arr(s.posts, 40); return s; }
export async function loadForum() {
    const s = forum();
    const o = await ask(`${context('Forum', 6)}
This is an anonymous advice forum like "Am I in the wrong?". Write 5 new posts by strangers in ${userName()}'s world (relationships, roommates, family, work${WIZ ? ', magic mishaps, school or Ministry drama' : ''}), each with 3 replies giving a verdict.
Return JSON only: {"posts":[{"title":"","author":"throwaway handle","body":"","verdict":"NTA|YTA|ESH|NAH","replies":[{"who":"handle","text":"","verdict":"NTA"}]}]}`, 2600);
    let n = 0; for (const p of arr(o.posts, 6)) if (str(p?.title)) { s.posts.unshift({ id: 'fp' + id8(), title: str(p.title, 140), author: str(p.author, 30), body: String(p.body || '').slice(0, 2500), verdict: str(p.verdict, 6), replies: arr(p.replies, 6).map((r) => ({ who: str(r.who, 30), text: str(r.text, 600), verdict: str(r.verdict, 6) })) }); n++; }
    save(); return n;
}
export async function askForum(title, body) {
    const s = forum();
    const p = { id: 'fp' + id8(), title: str(title, 140), author: 'You', mine: true, body: str(body, 2500), verdict: '', replies: [] };
    s.posts.unshift(p); save();
    const o = await ask(`${context('Forum', 6)}
${userName()} posted this anonymously. Write 6 honest replies from strangers with verdicts, then the overall verdict.
POST: ${p.title}\n${p.body}
Return JSON only: {"verdict":"NTA|YTA|ESH|NAH","replies":[{"who":"handle","text":"","verdict":"NTA"}]}`, 1400);
    p.verdict = str(o.verdict, 6); p.replies = arr(o.replies, 8).map((r) => ({ who: str(r.who, 30), text: str(r.text, 600), verdict: str(r.verdict, 6) })); save();
    log(`posted anonymously on an advice forum: "${p.title}". The forum's verdict: ${p.verdict || 'mixed'}.`);
    return p;
}

// ── Local News and the Daily Prophet ──
export function news(id) { const s = store(id); s.items = arr(s.items, 40); return s; }
export async function fetchNews(id) {
    const s = news(id), prophet = id === 'prophet';
    const o = await ask(`${context(prophet ? 'Daily Prophet' : 'Local News', 10)}
${prophet ? `Write today's edition of the Daily Prophet: a front-page story, 2 news stories, a gossip column item, a Quidditch report and 2 classifieds. Things from the story can be in the paper (sometimes ${userName()} or people they know).` : `Write 6 local news stories from the town where the story happens: crime, weather, events, openings, odd stories. Sometimes something from the story is in the news.`}
Already printed (do not repeat): ${JSON.stringify(s.items.slice(0, 12).map((x) => x.headline))}
Return JSON only: {"stories":[{"section":"${prophet ? 'Front page|News|Gossip|Quidditch|Classifieds' : 'Crime|Weather|Events|Business|Odd news|Community'}","headline":"","body":"2-4 short paragraphs"}]}`, 2400);
    const edition = timeText(storyTime()).split(',').slice(0, 2).join(',');
    let n = 0; for (const x of arr(o.stories, 8).reverse()) if (str(x?.headline)) { s.items.unshift({ id: 'n' + id8(), section: str(x.section, 20), headline: str(x.headline, 160), body: String(x.body || '').slice(0, 2500), edition }); n++; }
    save(); return n;
}

// ── Family ──
export function family() { const s = store('family'); s.kids = arr(s.kids, 10); s.events = arr(s.events, 40); s.milestones = arr(s.milestones, 60); return s; }
export async function fillFamily() {
    const s = family();
    const o = await ask(`${context('Family')}
Does ${userName()} have children in the card, persona, scenario or story? If yes, list them (name, age, school or nursery and grade, a short note on what they're like) and this week's family schedule (school runs, pickups, appointments, activities, with who takes them: "me", "char" or "both"), and 2-4 milestones so far. If there are no children, return an empty list.
Already listed: ${JSON.stringify(s.kids.map((k) => k.name))}
Return JSON only: {"kids":[{"name":"","age":0,"school":"","grade":"","note":""}],"events":[{"title":"","kid":"","when":"Mon 3:15 PM","who":"me|char|both"}],"milestones":[{"kid":"","text":"","when":""}]}`, 1400);
    let n = 0; const have = new Set(s.kids.map((k) => norm(k.name)));
    for (const k of arr(o.kids, 8)) if (str(k?.name) && !have.has(norm(k.name))) { s.kids.push({ id: 'k' + id8(), name: str(k.name, 40), age: num(k.age), school: str(k.school, 60), grade: str(k.grade, 30), note: str(k.note, 200), wardrobe: [] }); n++; }
    if (!s.kids.length) { s.none = true; save(); return 0; }
    for (const e of arr(o.events, 12)) if (str(e?.title)) s.events.push({ id: 'e' + id8(), title: str(e.title, 80), kid: str(e.kid, 40), when: str(e.when, 40), who: ['me', 'char', 'both'].includes(e.who) ? e.who : 'me', done: false });
    for (const m of arr(o.milestones, 6)) if (str(m?.text)) s.milestones.push({ id: 'ms' + id8(), kid: str(m.kid, 40), text: str(m.text, 160), when: str(m.when, 40) });
    s.none = false; save(); return n;
}
export async function fillKidWardrobe(kid) {
    const k = family().kids.find((x) => x.id === kid); if (!k) return 0;
    const o = await ask(`${context('Family', 6)}
List 12 clothes in ${k.name}'s wardrobe (a child, age ${k.age || '?'}): everyday clothes, school clothes, pyjamas, shoes and a coat that fit their age and the family. Return JSON only: {"items":[""]}`, 600);
    let n = 0; for (const x of arr(o.items, 15)) if (str(x)) { k.wardrobe.push({ id: 'kw' + id8(), name: str(x, 60) }); n++; }
    save(); return n;
}

// ── Wishlist ──
export function wishlist() { const s = store('wishlist'); s.items = arr(s.items, 60); return s; }
export function addWish(name, price = 0, store2 = '') { name = str(name, 80); if (!name) return null; const w = { id: 'w' + id8(), name, price: num(price), store: str(store2, 40), got: false }; wishlist().items.unshift(w); save(); return w; }
export async function fillWishlist() {
    const s = wishlist();
    const o = await ask(`${context('Wishlist', 8)}
List 8 things ${userName()} would really love to have, from their persona, tastes and the story: some small, some big, with a store and a price in ${currency()}, and why they want it.
Already on the list: ${JSON.stringify(s.items.map((x) => x.name))}
Return JSON only: {"items":[{"name":"","price":0,"store":"","why":""}]}`, 1000);
    let n = 0; for (const x of arr(o.items, 10)) if (str(x?.name) && !s.items.some((w) => norm(w.name) === norm(x.name))) { const w = addWish(x.name, x.price, x.store); if (w) { w.why = str(x.why, 140); n++; } }
    save(); return n;
}
export function hintWish(id) { const w = wishlist().items.find((x) => x.id === id); if (!w) return; w.hinted = true; save(); log(`dropped a hint to ${charName() || 'someone'} that they'd love ${w.name}${w.store ? ` from ${w.store}` : ''}.`); }

// ── Their Phone ──
export function theirPhone() { const s = store('theirphone'); s.peeks = arr(s.peeks, 10); return s; }
export async function peek(sneaky) {
    const s = theirPhone(), who = charName() || 'them';
    const o = await ask(`${context('Their Phone', 14)}
${userName()} is secretly looking through ${who}'s phone right now. Show what is really on it, true to ${who}'s personality, secrets and the story: recent text conversations (with whom, the last few lines), recent searches, notes, photos in the camera roll (described), and their most-used apps. Keep it consistent with what ${who} knows and feels.
Return JSON only: {"texts":[{"with":"","lines":["them: ...","${who}: ..."]}],"searches":[""],"notes":[""],"photos":[""],"apps":[""]}`, 2200);
    const p = { id: 'pk' + id8(), at: timeText(), texts: arr(o.texts, 6).map((t) => ({ with: str(t.with, 40), lines: arr(t.lines, 8).map((l) => str(l, 300)) })), searches: arr(o.searches, 8).map((x) => str(x, 120)), notes: arr(o.notes, 5).map((x) => str(x, 300)), photos: arr(o.photos, 6).map((x) => str(x, 200)), apps: arr(o.apps, 8).map((x) => str(x, 30)) };
    p.caught = Math.random() < (sneaky ? 0.1 : 0.3);
    s.peeks.unshift(p); save();
    if (p.caught) log(`was caught going through ${who}'s phone. ${who} noticed.`);
    return p;
}

// ── Glam ──
export const GLAM_CATS = ['Face', 'Eyes', 'Lips', 'Skincare', 'Nails', 'Hair', 'Tools'];
export const MAKEUP_RE = /\b(lipstick|lip ?gloss|lip ?liner|lip ?oil|mascara|eyeliner|eyeshadow|palette|foundation|concealer|blush|bronzer|highlighter|primer|setting spray|powder|brow|lashes|nail polish|polish|serum|moisturi[sz]er|cleanser|toner|sunscreen|spf|face mask|skincare|makeup|dry shampoo|hair oil|hair mask|curling iron|straightener|beauty blender|brushes)\b/i;
export function glam() { const s = store('glam'); s.bag = arr(s.bag, 120); s.appts = arr(s.appts, 30); s.hair = arr(s.hair, 80); if (s.mode !== 'custom') s.mode = 'standard'; s.sections = arr(s.sections, 30).map((x) => str(x, 30)).filter(Boolean); return s; }
// Sections: the standard ones, or your own ("Build your own"), like the Closet.
export function glamSections() { const s = glam(); return s.mode === 'custom' ? s.sections : GLAM_CATS; }
export function glamSetMode(mode) { const s = glam(); s.mode = mode === 'custom' ? 'custom' : 'standard'; if (s.mode === 'custom' && !s.sections.length) s.sections = [...GLAM_CATS]; save(); }
export function glamAddSection(name) { const s = glam(); name = str(name, 30); if (!name) throw new Error('Give the section a name.'); if (s.sections.some((x) => norm(x) === norm(name))) throw new Error('You already have that section.'); s.sections.push(name); save(); }
export function glamRenameSection(from, to) { const s = glam(); to = str(to, 30); if (!to) throw new Error('Give the section a name.'); if (norm(to) !== norm(from) && s.sections.some((x) => norm(x) === norm(to))) throw new Error('You already have that section.'); s.sections = s.sections.map((x) => x === from ? to : x); s.bag.forEach((x) => { if (x.cat === from) x.cat = to; }); save(); }
export function glamRemoveSection(name) { const s = glam(); s.sections = s.sections.filter((x) => x !== name); s.bag.forEach((x) => { if (x.cat === name) x.cat = 'Unsorted'; }); save(); }
export function glamMoveSection(name, dir) { const s = glam(), i = s.sections.indexOf(name), j = i + dir; if (i < 0 || j < 0 || j >= s.sections.length) return; [s.sections[i], s.sections[j]] = [s.sections[j], s.sections[i]]; save(); }
export function glamClearSection(name) { const s = glam(), cats = glamSections(); const gone = s.bag.filter((x) => name === 'Unsorted' ? !cats.includes(x.cat) : x.cat === name).map((x) => x.id); s.bag = s.bag.filter((x) => !gone.includes(x.id)); if (s.look) s.look.ids = (s.look.ids || []).filter((id) => !gone.includes(id)); save(); return gone.length; }
// Hairstyles
export const HAIR_KINDS = ['Everyday', 'Updo', 'Braids', 'Curls', 'Sleek', 'Half-up', 'Special'];
export function addHair(name, kind = '', note = '') { name = str(name, 60); if (!name) return null; const s = glam(); const h = { id: 'hr' + id8(), name, kind: HAIR_KINDS.includes(kind) ? kind : 'Everyday', note: str(note, 120) }; s.hair.push(h); save(); return h; }
export function wearHair(id, text = '') { const s = glam(), h = s.hair.find((x) => x.id === id); const t = str(text, 160) || (h ? h.name + (h.note ? ` (${h.note})` : '') : ''); if (!t) throw new Error('Pick a hairstyle first.'); s.hairLook = { id: h?.id || '', text: t, at: timeText() }; save(); log(`did their hair: ${t}.`); }
export async function fillHair() {
    const s = glam();
    const o = await ask(`${context('Glam')}
Suggest 10-14 hairstyles ${userName()} would actually wear, from their persona, hair type and length, style and the story. Mix everyday looks with a few for special occasions.${WIZ ? ' Charmed or wizarding styles are welcome.' : ''}
Already saved: ${JSON.stringify(s.hair.map((x) => x.name).slice(0, 40))}
Return JSON only: {"items":[{"name":"","kind":"${HAIR_KINDS.join('|')}","note":"one short line on how it's done or when to wear it"}]}`, 1200);
    let n = 0; const have = new Set(s.hair.map((x) => norm(x.name)));
    for (const x of arr(o.items, 16)) if (str(x?.name) && !have.has(norm(x.name))) { addHair(x.name, x.kind, x.note); have.add(norm(x.name)); n++; }
    return n;
}
export async function doMyHair(occasion) {
    const s = glam();
    const o = await ask(`${context('Glam', 6)}
Do ${userName()}'s hair for: ${str(occasion, 100)}. Pick one of their saved hairstyles by id if one fits, otherwise invent a fitting one. Describe it in one sentence.
SAVED: ${s.hair.map((x) => `${x.id}: ${x.name}${x.note ? ` (${x.note})` : ''}`).join('\n') || 'none'}
Return JSON only: {"id":"","look":""}`, 400);
    const id = s.hair.some((x) => x.id === o.id) ? o.id : '';
    const look = str(o.look, 160);
    if (!id && !look) throw new Error('Nothing came back. Try again.');
    wearHair(id, look);
    return s.hairLook.text;
}
const glamCat = (n) => /lip/i.test(n) ? 'Lips' : /mascara|liner|shadow|palette|brow|lash/i.test(n) ? 'Eyes' : /serum|moistur|cleanser|toner|sunscreen|spf|mask|skincare/i.test(n) ? 'Skincare' : /nail|polish/i.test(n) ? 'Nails' : /hair|shampoo|curl|straight/i.test(n) ? 'Hair' : /brush|blender|tool/i.test(n) ? 'Tools' : 'Face';
export function addGlam(name, cat = '', shade = '') { name = str(name, 70); if (!name) return null; const secs = glamSections(); let c = secs.includes(cat) ? cat : glamCat(name); if (!secs.includes(c)) { const k = norm(secs.includes(cat) ? cat : (cat || c)).replace(/s$/, ''), k2 = norm(c).replace(/s$/, ''); const fit = (key) => key && secs.find((x) => { const n = norm(x).replace(/s$/, ''); return n === key || n.split(' ').includes(key) || key.split(' ').includes(n); }); c = fit(k) || fit(k2) || 'Unsorted'; } const g = { id: 'gl' + id8(), name, cat: c, shade: str(shade, 30) }; glam().bag.push(g); save(); return g; }
export function glamFromPurchase(name, from = '', force = false) { if (!MORE_APPS.includes('glam') || !has('glam') || !(force || MAKEUP_RE.test(String(name || '')))) return null; const g = addGlam(name); if (g) { g.from = str(from, 40); save(); } return g; }
export async function fillGlam() {
    const s = glam();
    const o = await ask(`${context('Glam')}
Stock ${userName()}'s makeup bag and bathroom shelf from their persona, style, budget and the story: 20-28 products across ${glamSections().join(', ')}, with brand-style names and shades.${WIZ ? ' Wizarding beauty potions and charmed products are welcome.' : ''}
Already in the bag: ${JSON.stringify(s.bag.map((x) => x.name).slice(0, 50))}
Return JSON only: {"items":[{"name":"","cat":"${glamSections().join('|')}","shade":""}]}`, 1600);
    let n = 0; const have = new Set(s.bag.map((x) => norm(x.name)));
    for (const x of arr(o.items, 30)) if (str(x?.name) && !have.has(norm(x.name))) { addGlam(x.name, x.cat, x.shade); have.add(norm(x.name)); n++; }
    return n;
}
export async function doMyMakeup(occasion) {
    const s = glam();
    const o = await ask(`${context('Glam', 6)}
Do ${userName()}'s makeup for: ${str(occasion, 100)}. Pick products ONLY from their bag by id, and describe the look in one sentence.
BAG: ${s.bag.map((x) => `${x.id}: ${x.name}${x.shade ? ` (${x.shade})` : ''}`).join('\n')}
Return JSON only: {"ids":[""],"look":""}`, 500);
    const ids = arr(o.ids, 15).filter((id) => s.bag.some((x) => x.id === id));
    return { ids, look: str(o.look, 200) };
}
export function wearLook(ids, text = '') {
    const s = glam(), items = s.bag.filter((x) => ids.includes(x.id)); if (!items.length) throw new Error('Pick some products first.');
    s.look = { ids, text: str(text, 200) || items.map((x) => x.name + (x.shade ? ` in ${x.shade}` : '')).join(', '), at: timeText() }; save();
    log(`did their makeup: ${s.look.text}.`);
}
export const APPT_PRICES = { Nails: 45, Hair: 85, Brows: 30, Lashes: 120, Facial: 90, Wax: 50, Massage: 100 };
export function bookAppt(kind, when, price, where = '') { const s = glam(); const a = { id: 'ap' + id8(), kind: str(kind, 20), when: str(when, 40), price: num(price), where: str(where, 60) }; s.appts.unshift(a); pay(-a.price, `${a.kind} appointment`, 'красота'); save(); log(`booked a ${a.kind.toLowerCase()} appointment${a.where ? ` at ${a.where}` : ''} for ${a.when} (${money(a.price)}).`); }

// ── House Hunt ──
export function homes() { const s = store('homes'); s.listings = arr(s.listings, 24); s.saved = arr(s.saved, 30); return s; }
export async function searchHomes({ mode = 'rent', area = '', budget = '', beds = '' } = {}) {
    const s = homes();
    const o = await ask(`${context('House Hunt', 6)}
Find 6 homes to ${mode === 'buy' ? 'buy' : 'rent'} for ${userName()}${area ? ` in or near ${str(area, 60)}` : ' near where the story happens'}${budget ? `, around ${str(budget, 30)} ${currency()}${mode === 'buy' ? '' : ' a month'}` : ''}${beds ? `, ${str(beds, 4)}+ bedrooms` : ''}. ${WIZ ? 'Wizarding homes: cottages, flats above Diagon Alley shops, charmed townhouses, a crooked house in a wizarding village.' : ''} Price in ${currency()}${mode === 'buy' ? '' : ' per month'}.
Return JSON only: {"homes":[{"title":"","price":0,"beds":2,"baths":1,"size":"850 sq ft","area":"","desc":"2-3 sentences","perks":["",""]}]}`, 1800);
    s.mode = mode; s.listings = arr(o.homes, 8).filter((h) => str(h?.title)).map((h) => ({ id: 'h' + id8(), mode, title: str(h.title, 80), price: num(h.price), beds: num(h.beds), baths: num(h.baths), size: str(h.size, 20), area: str(h.area, 50), desc: str(h.desc, 500), perks: arr(h.perks, 6).map((x) => str(x, 40)) }));
    save(); return s.listings.length;
}
export const findHome = (id) => { const s = homes(); return s.listings.find((x) => x.id === id) || s.saved.find((x) => x.id === id) || null; };
export function toggleHome(id) { const s = homes(), i = s.saved.findIndex((x) => x.id === id); if (i >= 0) s.saved.splice(i, 1); else { const h = findHome(id); if (h) s.saved.unshift(h); } save(); }
export function tourHome(id) { const h = findHome(id); if (h) log(`booked a viewing of ${h.title} in ${h.area} (${money(h.price)}${h.mode === 'buy' ? '' : '/month'}).`); }
export function takeHome(id) {
    const h = findHome(id); if (!h) return;
    if (h.mode === 'buy') log(`made an offer on ${h.title} in ${h.area} for ${money(h.price)}.`);
    else { pay(-h.price * 2, `Deposit + first month · ${h.title}`, 'жильё'); log(`signed the lease on ${h.title} in ${h.area} (${money(h.price)}/month) and paid the deposit.`); }
    homes().home = h; save();
}

// ── Owl Post ──
export function owl() { const s = store('owlpost'); s.letters = arr(s.letters, 60); return s; }
const nowMs = () => storyTime().getTime();
export function sendOwl(to, text, galleons = 0) {
    const s = owl(), t = nowMs();
    const l = { id: 'o' + id8(), out: true, who: str(to, 40), text: str(text, 3000), at: timeText(), sentMs: t, sentReal: Date.now(), arriveMs: t + (60 + Math.floor(Math.random() * 120)) * 6e4, galleons: num(galleons) };
    if (l.galleons > 0) pay(-l.galleons, `Owl parcel to ${l.who}`, 'перевод');
    s.letters.unshift(l); save(); log(`sent an owl to ${l.who}${l.galleons > 0 ? ` with ${money(l.galleons)}` : ''}: "${str(text, 300)}"`); return l;
}
/** A letter has arrived once enough story time has passed (or, if story time stands still, a few real minutes). */
export const arrived = (l) => nowMs() >= l.arriveMs || Date.now() - l.sentReal > 4 * 6e4;
export async function owlReply(id) {
    const l = owl().letters.find((x) => x.id === id); if (!l || l.reply) return;
    const o = await ask(`${context('Owl Post', 8)}
${l.who} received this letter from ${userName()} by owl and writes back by owl, in their own voice and true to the story.
LETTER: ${l.text}
Return JSON only: {"reply":""}`, 900);
    l.reply = String(o.reply || '').slice(0, 3000); l.replyAt = timeText(); save();
}
export async function checkOwls() {
    const s = owl();
    const o = await ask(`${context('Owl Post', 10)}
Which owls arrive for ${userName()} now? Write 1-3 letters from people in the story or their life (family, friends, teachers, the Ministry, a secret admirer…), fitting what is happening. Return JSON only: {"letters":[{"from":"","text":""}]}`, 1600);
    let n = 0; for (const x of arr(o.letters, 3)) if (str(x?.text)) { s.letters.unshift({ id: 'o' + id8(), out: false, who: str(x.from, 40), text: String(x.text).slice(0, 3000), at: timeText(), unread: true }); n++; }
    save(); return n;
}

// ── Howlers ──
export function howlers() { const s = store('howlers'); s.items = arr(s.items, 40); return s; }
export async function checkHowlers() {
    const s = howlers();
    const o = await ask(`${context('Howlers', 12)}
Has ${userName()} done anything in the story that would make a parent, relative, teacher or someone else angry enough to send a Howler? If so write 1 (rarely 2) Howlers, furious and in capitals at the worst bits, true to the sender. If nothing warrants it, return an empty list.
Return JSON only: {"howlers":[{"from":"","text":""}]}`, 900);
    let n = 0; for (const x of arr(o.howlers, 2)) if (str(x?.text)) { s.items.unshift({ id: 'hw' + id8(), out: false, who: str(x.from, 40), text: String(x.text).slice(0, 2000), at: timeText(), opened: false }); n++; }
    save(); return n;
}
export async function sendHowler(to, why) {
    const s = howlers();
    const o = await ask(`${context('Howlers', 6)}
${userName()} is sending a Howler to ${str(to, 40)} because: ${str(why, 400)}. Write it in ${userName()}'s voice, furious, with the worst bits in capitals, under 120 words. Return JSON only: {"text":""}`, 500);
    const h = { id: 'hw' + id8(), out: true, who: str(to, 40), text: String(o.text || why).slice(0, 2000), at: timeText() };
    s.items.unshift(h); save(); log(`sent a Howler to ${h.who}. It screamed: "${str(h.text, 400)}"`); return h;
}
export function openHowler(id) { const h = howlers().items.find((x) => x.id === id); if (!h || h.opened) return; h.opened = true; save(); log(`opened a Howler from ${h.who}; it screamed for everyone nearby to hear: "${str(h.text, 300)}"`); }

// ── Castle Map ──
export function castle() { const s = store('castlemap'); return s; }
export async function readMap() {
    const s = castle();
    const o = await ask(`${context('Castle Map', 12)}
This enchanted map shows where everyone in the castle and grounds is right now (story time ${timeText()}). List 10-12 places (Great Hall, library, common rooms, classrooms, corridors, Astronomy Tower, grounds, greenhouses, hidden passages…) with who is there and what they seem to be doing, using people from the story, ${charName() || 'the character'} included, and teachers, prefects and the caretaker on patrol at night.
Return JSON only: {"places":[{"name":"","people":[{"name":"","doing":""}]}]}`, 1600);
    s.places = arr(o.places, 14).filter((p) => str(p?.name)).map((p) => ({ name: str(p.name, 50), people: arr(p.people, 8).map((x) => ({ name: str(x.name, 40), doing: str(x.doing, 80) })) }));
    s.at = timeText(); save(); return s.places.length;
}
export function goTo(place) {
    const s = castle(), h = storyTime().getHours(), night = h >= 21 || h < 6;
    const guards = (s.places || []).flatMap((p) => p.people).filter((x) => /filch|prefect|professor|caretaker|snape|mcgonagall|teacher/i.test(x.name)).length;
    const caught = night && !/common room|dormitor/i.test(place) && Math.random() < Math.min(0.6, 0.25 + guards * 0.05);
    s.me = str(place, 50); save();
    log(night ? (caught ? `snuck out after curfew to ${place}, but was caught by someone on patrol.` : `snuck through the castle after curfew to ${place} without being seen.`) : `went to ${place}.`);
    return { night, caught };
}

// ── Revision ──
export const SUBJECTS = ['Charms', 'Transfiguration', 'Potions', 'Defence Against the Dark Arts', 'Herbology', 'Astronomy', 'History of Magic', 'Care of Magical Creatures', 'Divination', 'Ancient Runes', 'Arithmancy', 'Muggle Studies'];
export function revision() { const s = store('revision'); s.decks = s.decks && typeof s.decks === 'object' ? s.decks : {}; s.scores = arr(s.scores, 60); s.plan = arr(s.plan, 14); return s; }
export async function makeCards(subject) {
    const s = revision();
    const o = await ask(`${context('Revision', 6)}
Make 10 revision flashcards for ${subject} at ${userName()}'s year level: a question or term on the front, a short answer on the back. Return JSON only: {"cards":[{"q":"","a":""}]}`, 1200);
    s.decks[subject] = arr(o.cards, 14).filter((c) => str(c?.q)).map((c) => ({ q: str(c.q, 200), a: str(c.a, 300) })); save(); return s.decks[subject].length;
}
export async function makeQuiz(subject) {
    const o = await ask(`${context('Revision', 4)}
Write a 5-question multiple-choice practice quiz for ${subject} at ${userName()}'s year level. Return JSON only: {"questions":[{"q":"","options":["","","",""],"answer":0}]}`, 1200);
    return arr(o.questions, 6).filter((x) => str(x?.q) && Array.isArray(x.options)).map((x) => ({ q: str(x.q, 240), options: arr(x.options, 4).map((y) => str(y, 120)), answer: Math.max(0, Math.min(3, num(x.answer))) }));
}
export function saveScore(subject, score, of) { const s = revision(); s.scores.unshift({ subject, score, of, at: timeText() }); save(); log(`scored ${score}/${of} on a ${subject} practice quiz while revising.`); }
export async function makePlan() {
    const s = revision();
    const o = await ask(`${context('Revision', 8)}
Make ${userName()} a 7-day revision timetable for their exams, weighted to their weakest subjects. Recent quiz scores: ${JSON.stringify(s.scores.slice(0, 10))}.
Return JSON only: {"days":[{"day":"Mon","subject":"","task":"what to do"}]}`, 900);
    s.plan = arr(o.days, 10).map((d) => ({ day: str(d.day, 10), subject: str(d.subject, 40), task: str(d.task, 160), done: false })); save(); return s.plan.length;
}

// ── For Settings → Fill my apps ──
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const MORE_FILLS = [
    ['mail', 'Mail', 'fa-envelope', () => (mail().items.length > 0), async () => plural(await fetchMail(8), 'email')],
    ['pantry', 'Groceries & pantry', 'fa-basket-shopping', () => pantry().items.length > 0, async () => plural(await fillPantry(), 'item')],
    ['car', 'My Car', 'fa-car', () => !!car().make || car().none, async () => (await fillCar()) ? 'set up' : 'no car in the story'],
    ['work', 'Work', 'fa-briefcase', () => !!work().place || work().none, async () => (await fillWork()) ? 'set up' : 'no job in the story'],
    ['family', 'Family', 'fa-children', () => family().kids.length > 0 || family().none, async () => { const n = await fillFamily(); return n ? plural(n, 'child', 'children') : 'no kids in the story'; }],
    ['wishlist', 'Wishlist', 'fa-gift', () => wishlist().items.length > 0, async () => plural(await fillWishlist(), 'wish', 'wishes')],
    ['glam', 'Glam', 'fa-wand-magic', () => glam().bag.length > 0, async () => plural(await fillGlam(), 'product')],
    ['boards', 'Boards', 'fa-thumbtack', () => boards().items.length > 0, async () => plural(await fillBoards(), 'pin')],
    ['forum', 'Forum', 'fa-comments', () => forum().posts.length > 0, async () => plural(await loadForum(), 'post')],
    ['localnews', 'Local News', 'fa-newspaper', () => news('localnews').items.length > 0, async () => plural(await fetchNews('localnews'), 'story', 'stories')],
    ['prophet', 'Daily Prophet', 'fa-newspaper', () => news('prophet').items.length > 0, async () => plural(await fetchNews('prophet'), 'story', 'stories')],
    ['owlpost', 'Owl Post', 'fa-feather', () => owl().letters.length > 0, async () => plural(await checkOwls(), 'letter')],
    ['gear', 'Wand & broom', 'fa-wand-sparkles', () => !!store('gear').filled, async () => (await import('./gear.js')).fillGear()],
].filter(([id]) => MORE_APPS.includes(id));

// ── What the story should know ──
export function moreInjectBlock() {
    const m = getMeta().more || {};
    const L = [], on = (id) => (id === 'pet' || MORE_APPS.includes(id)) && has(id) && m[id];
    if (on('reserve') && m.reserve.bookings?.length) L.push(`Reservations: ${m.reserve.bookings.slice(0, 3).map((b) => `${b.name} ${b.when}${b.withChar ? ` (invited ${charName()})` : ''}`).join('; ')}.`);
    if (on('trips')) { const t = (m.trips.items || []).filter((x) => x.booked).slice(0, 2); if (t.length) L.push(`Booked trips: ${t.map((x) => `${x.dest} ${x.when}${x.who ? ` with ${x.who}` : ''}`).join('; ')}.`); }
    if (on('wishlist')) { const w = (m.wishlist.items || []).filter((x) => !x.got).slice(0, 5); if (w.length) L.push(`${userName()}'s wishlist (people close to them may know it and gift something): ${w.map((x) => x.name).join(', ')}.`); }
    if (on('family') && m.family.kids?.length) L.push(`Kids: ${m.family.kids.map((k) => `${k.name} (${k.age || '?'})`).join(', ')}.${(m.family.events || []).filter((e) => !e.done).slice(0, 3).map((e) => ` ${e.title} ${e.when} (${e.who === 'char' ? charName() : e.who === 'both' ? 'both' : userName()}).`).join('')}`);
    if (on('work') && m.work.place) L.push(`Work: ${m.work.title || 'works'} at ${m.work.place}${m.work.clockedAt ? ' (clocked in right now)' : ''}.`);
    if (on('car') && m.car.make) L.push(`Car: ${[m.car.color, m.car.make, m.car.model].filter(Boolean).join(' ')}, ${Math.round(m.car.fuel || 0)}% fuel, parked at ${m.car.parked || '?'}${m.car.issues?.length ? `; problems: ${m.car.issues.join(', ')}` : ''}.`);
    if (on('glam') && m.glam.look?.text) L.push(`Makeup today: ${m.glam.look.text}.`);
    if (on('glam') && m.glam.hairLook?.text) L.push(`Hair today: ${m.glam.hairLook.text}.`);
    if (on('homes') && m.homes.home) L.push(`${m.homes.home.mode === 'buy' ? 'Made an offer on' : 'Renting'} ${m.homes.home.title} in ${m.homes.home.area}.`);
    if (on('owlpost')) { const f = (m.owlpost.letters || []).filter((l) => l.out && !arrived(l)).slice(0, 3); if (f.length) L.push(`Owls in flight: letters to ${f.map((l) => l.who).join(', ')} have not arrived yet.`); }
    if (on('castlemap') && m.castlemap.me) L.push(`${userName()} is at ${m.castlemap.me} (by the castle map).`);
    if (on('gear') && m.gear.line) L.push(m.gear.line);
    if (on('pet') && m.pet.line) L.push(m.pet.line);
    if (on('dungeon') && m.dungeon.line) L.push(m.dungeon.line);
    try { if (MORE_APPS.includes('recurring') && has('recurring')) recurringTick(); } catch (e) { console.warn('[phone] recurring', e); }
    try { if (MORE_APPS.includes('invites') && has('invites')) { invitesSync(); L.push(invitesLine()); const g = invitesStore().items.filter((x) => x.status === 'accepted').slice(0, 3); if (g.length) L.push(`Invitations ${userName()} accepted: ${g.map((x) => `${x.event} with ${x.from}${x.when ? ` (${x.when})` : ''}`).join('; ')}.`); } } catch (e) { console.warn('[phone] invites', e); }
    return L.length ? `[PHONE APPS] ${L.join(' ')}` : '';
}
