// "Fill with AI" for apps that used to start empty: Contacts, Calendar, Channels, Instagram,
// Amazon/Shop, and on Scripture's Phone also DoorDash, Stores, Ex Files and Health.
// The same jobs show up in Settings > Fill my apps and as a ✨ button in each app.
import { getMeta, saveMeta, getRpNow, addManualContact, isPhoneAppInstalled } from './state.js';
import { ask, context, userName } from './more-apps.js';
import { PHONE } from './more-list.js';
import { addPlan } from './plans.js';
import { getChannels } from './channels.js';
import { getShop } from './shop.js';
import { getSocial } from './social.js';

const WIZ = PHONE !== 'D';
const str = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const num = (v, d = 0) => { const n = Number(String(v ?? '').replace(/[^0-9.\-]/g, '')); return Number.isFinite(n) ? n : d; };
const list = (o, k) => (Array.isArray(o?.[k]) ? o[k] : []);
const id8 = () => Math.random().toString(36).slice(2, 10);
const DAY = 864e5;
const pad = (n) => String(n).padStart(2, '0');
const dmy = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;

async function fillContacts() {
    const have = getMeta().contacts.map((c) => c.name);
    const o = await ask(`${context('Contacts')}
List 8 people ${userName()} would have saved in their phone: the character, people from the card, persona and story, plus believable everyday contacts (family, friends, work, ${WIZ ? 'shops in Diagon Alley' : 'a doctor or the landlord'}). Already saved (skip): ${JSON.stringify(have.slice(0, 40))}
Return JSON only: {"contacts":[{"name":"name as saved, can include a nickname","number":"${WIZ ? 'Floo address or mirror code' : '555-0100 style number'}"}]}`);
    let n = 0;
    for (const c of list(o, 'contacts')) { const name = str(c.name, 40); if (name && !have.some((h) => h.toLowerCase() === name.toLowerCase()) && addManualContact(name, str(c.number, 30))) n++; }
    return n ? `Added ${n} contact${n === 1 ? '' : 's'}` : 'No new contacts';
}

async function fillCalendar() {
    const now = getRpNow();
    const o = await ask(`${context('Calendar')}
It is ${now.toDateString()} in the story. Fill ${userName()}'s calendar with 6 upcoming plans over the next 3 weeks that fit their life and the story: dates with the character, work or school, appointments, friends, errands, birthdays. Who: "user" (just them), "char" (the character's plan) or "both" (together).
Return JSON only: {"plans":[{"text":"short plan","inDays":3,"time":"19:30","who":"user|char|both"}]}`);
    let n = 0;
    for (const p of list(o, 'plans')) {
        const days = Math.max(0, Math.min(60, Math.round(num(p.inDays, 1))));
        const t = /^\d{1,2}:\d{2}$/.test(str(p.time, 5)) ? str(p.time, 5).padStart(5, '0') : '';
        if (addPlan({ text: str(p.text, 200), date: dmy(new Date(now.getTime() + days * DAY)), time: t, who: ['user', 'char', 'both'].includes(p.who) ? p.who : 'user', source: 'fill' })) n++;
    }
    saveMeta();
    return `Added ${n} plan${n === 1 ? '' : 's'}`;
}

async function fillChannels() {
    const c = getChannels();
    const o = await ask(`${context('Channels')}
${userName()} follows channels (like Telegram channels): news, gossip, hobbies, local ${WIZ ? 'wizarding' : 'city'} life, creators they like. Make 4 channels that fit them and the story, each with 2 recent posts. Already followed (skip): ${JSON.stringify(c.list.map((x) => x.name).slice(0, 14))}
Return JSON only: {"channels":[{"name":"","desc":"one line","author":"who runs it","subs":5400,"posts":[{"text":"the post"}]}]}`);
    const now = Date.now(), rp = getRpNow().getTime();
    const made = list(o, 'channels').filter((x) => str(x.name)).slice(0, 5).map((x) => ({
        id: id8(), mine: false, name: str(x.name, 60), desc: str(x.desc, 200), author: str(x.author, 40), subs: Math.max(20, Math.round(num(x.subs, 800))), subscribed: true, unread: 0,
        posts: list(x, 'posts').filter((p) => str(p.text)).slice(0, 4).map((p, i) => ({ id: id8(), text: str(p.text, 1200), imgDesc: '', image: null, time: now - (i + 1) * 3 * 36e5, rpAt: rp - (i + 1) * 3 * 36e5, views: Math.round(num(x.subs, 800) * (.2 + Math.random() * .4)), reacts: [], comments: [], commentsOn: true })),
    }));
    c.list = [...made, ...c.list].slice(0, 14);
    saveMeta();
    return `Added ${made.length} channel${made.length === 1 ? '' : 's'}`;
}

async function fillInstagram() {
    const o = await ask(`${context('Instagram')}
Make 4 Instagram posts ${userName()} already posted before the story's current moment, in their style: what is in each photo and the caption. Fit their life, looks and the story; no posts about things that haven't happened yet.
Return JSON only: {"posts":[{"photo":"what the photo shows","caption":"caption with emojis/hashtags if they'd use them","daysAgo":5}]}`);
    const posts = list(o, 'posts').filter((p) => str(p.photo) || str(p.caption)).slice(0, 6);
    const soc = getSocial(), rp = getRpNow().getTime();
    for (const p of posts) {
        const ago = Math.max(1, Math.round(num(p.daysAgo, 3))) * DAY;
        soc.igPosts.push({ id: id8(), author: userName(), ak: 'user', image: null, imgDesc: str(p.photo, 200), caption: str(p.caption, 400), time: Date.now() - ago, rpAt: rp - ago, likes: 20 + Math.floor(Math.random() * 300), liked: false, comments: [], filled: true });
    }
    soc.igPosts.sort((a, b) => (b.time || 0) - (a.time || 0));
    saveMeta();
    return `Added ${posts.length} post${posts.length === 1 ? '' : 's'}`;
}

async function fillShop() {
    const s = getShop();
    const o = await ask(`${context(WIZ ? 'Shop' : 'Amazon')}
Fill ${userName()}'s order history with 6 past orders that fit their life, taste, money and the story (things they already have, delivered before now).
Return JSON only: {"orders":[{"store":"${WIZ ? 'wizarding shop name' : 'seller or brand'}","item":"item name","price":24.99,"desc":"short","daysAgo":12}]}`);
    const made = list(o, 'orders').filter((x) => str(x.item)).slice(0, 8).map((x) => {
        const price = Math.max(.5, Math.min(5000, num(x.price, 20)));
        return { id: id8(), item: str(x.item, 80), price, store: str(x.store, 60) || (WIZ ? 'Diagon Alley' : 'Amazon'), cat: 'other', time: Date.now() - Math.max(1, num(x.daysAgo, 7)) * DAY, payer: 'user', items: [{ name: str(x.item, 80), price, desc: str(x.desc, 120) }], stage: 'done', filled: true };
    });
    s.orders = [...s.orders, ...made].sort((a, b) => b.time - a.time).slice(0, 100);
    saveMeta();
    return `Added ${made.length} past order${made.length === 1 ? '' : 's'}`;
}

// ── Scripture's Phone only ──
async function fillSpots(mode) {
    const D = await import('./destani.js');
    const food = mode === 'food';
    const have = D.favStores(mode).map((x) => x.name);
    const o = await ask(`${context(food ? 'DoorDash' : 'Stores')}
Make ${userName()}'s 4 favourite ${food ? 'restaurants to order from' : 'local stores that deliver'} that fit their taste and the story's setting. Already saved (skip): ${JSON.stringify(have)}
Return JSON only: {"stores":[{"name":"","tagline":"one short line","rating":4.6,"eta":"25-35 min","fee":2.99,"items":[{"name":"","price":12.5,"desc":"short"}]}]} with 5 items each, prices in US dollars.`);
    const g = D.dpStore(); if (!Array.isArray(g.favStores)) g.favStores = [];
    const made = list(o, 'stores').filter((st) => str(st.name) && !have.includes(str(st.name, 60))).slice(0, 5).map((st) => ({
        id: 's' + id8(), mode, name: str(st.name, 60), tagline: str(st.tagline, 100), rating: Math.max(1, Math.min(5, num(st.rating, 4.5))), eta: str(st.eta, 20) || '30-40 min', fee: Math.max(0, Math.min(20, num(st.fee, 2.99))),
        items: list(st, 'items').slice(0, 9).map((it) => ({ name: str(it.name, 60), price: Math.max(.5, Math.min(2000, num(it.price, 10))), desc: str(it.desc, 120) })).filter((it) => it.name), favAt: Date.now(),
    })).filter((st) => st.items.length);
    g.favStores = [...made, ...g.favStores].slice(0, 30);
    saveMeta();
    return `Saved ${made.length} favourite${made.length === 1 ? '' : 's'}`;
}

async function fillExes() {
    const D = await import('./destani.js');
    const have = D.dpStore().exes.map((x) => x.name);
    const o = await ask(`${context('Ex Files')}
Ex Files is a petty app where ${userName()} keeps files on their exes. Make 3 exes that fit their age, history and the story (use any exes the card or story mentions first). Never anyone who was under 18 during the relationship. Already filed (skip): ${JSON.stringify(have)}
Red flags to choose from: ${JSON.stringify(D.RED_FLAGS)}
Return JSON only: {"exes":[{"name":"","when":"e.g. 2021","length":"8 months","ended":"how it ended","flags":["flag"],"rating":4,"back":10,"notes":"petty notes"}]} rating is 0-10, back is the % chance they'd take them back.`);
    let n = 0;
    for (const x of list(o, 'exes')) { try { if (str(x.name) && !have.includes(str(x.name, 60))) { D.saveEx(x); n++; } } catch { /* skip */ } }
    return `Filed ${n} ex${n === 1 ? '' : 'es'}`;
}

async function fillHealth() {
    const D = await import('./destani.js');
    const ids = D.MOODS_HEALTH.map((m) => m[0]);
    const o = await ask(`${context('Health')}
Fill ${userName()}'s mood log for the last 5 days, matching what has happened in the story and how they live (sleep, water, how they felt and why).
Return JSON only: {"days":[{"daysAgo":1,"mood":"${ids.join('|')}","sleep":7.5,"water":6,"note":"short note"}]}`);
    const g = D.dpStore();
    const rows = list(o, 'days').slice(0, 7).map((d) => {
        const at = Date.now() - Math.max(1, Math.round(num(d.daysAgo, 1))) * DAY;
        return { id: 'm' + id8(), mood: ids.includes(d.mood) ? d.mood : 'good', sleep: Math.max(0, Math.min(16, num(d.sleep, 7))), water: Math.max(0, Math.min(20, Math.round(num(d.water, 5)))), note: str(d.note, 200), at, chatLength: 0, filled: true };
    });
    g.moods = [...g.moods, ...rows].sort((a, b) => b.at - a.at).slice(0, 40);
    saveMeta();
    return `Logged ${rows.length} day${rows.length === 1 ? '' : 's'}`;
}

// [app id, label, icon, run, phones]
export const APP_FILLS = [
    ['contacts', 'Contacts', 'fa-address-book', fillContacts, 'DWH'],
    ['calendar', 'Calendar plans', 'fa-calendar-days', fillCalendar, 'DWH'],
    ['chans', 'Channels', 'fa-paper-plane', fillChannels, 'DWH'],
    ['ig', 'Instagram posts', 'fa-instagram', fillInstagram, 'DWH'],
    ['shop', PHONE === 'D' ? 'Amazon orders' : 'Shop orders', 'fa-bag-shopping', fillShop, 'DWH'],
    ['food', 'DoorDash favourites', 'fa-burger', () => fillSpots('food'), 'D'],
    ['stores', 'Stores favourites', 'fa-store', () => fillSpots('stores'), 'D'],
    ['exfiles', 'Ex Files', 'fa-heart-crack', fillExes, 'D'],
    ['health', 'Health mood log', 'fa-heart-pulse', fillHealth, 'D'],
].filter((f) => f[4].includes(PHONE));

export const appFill = (id) => APP_FILLS.find((f) => f[0] === id) || null;
export const appFillReady = (id) => !!appFill(id) && isPhoneAppInstalled(id);

/** True when the app already has something, so Fill my apps can skip it. */
export function appFillDone(id) {
    const m = getMeta(), g = m.destani || {};
    if (id === 'contacts') return (m.contacts || []).length >= 3;
    if (id === 'calendar') return (m.plans || []).length > 0;
    if (id === 'chans') return (m.channels?.list || []).length > 0;
    if (id === 'ig') return (m.social?.igPosts || []).some((p) => p.ak === 'user');
    if (id === 'shop') return (m.shop?.orders || []).length > 0;
    if (id === 'food' || id === 'stores') return (g.favStores || []).some((x) => (x.mode === 'food') === (id === 'food'));
    if (id === 'exfiles') return (g.exes || []).length > 0;
    if (id === 'health') return (g.moods || []).length > 0;
    return false;
}
