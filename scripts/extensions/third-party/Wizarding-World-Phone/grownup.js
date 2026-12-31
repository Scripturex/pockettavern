// Grown-up wizarding apps: Ministry Career, Auror Case Files, St Mungo's, Floo Network, Wizarding Home,
// Portkey Travel, Witch Weekly, Leaky Cauldron, Pro Quidditch (bets) and the Duelling Circuit.
//
// Same idea as the Hogwarts apps: the story writes hidden tags, everything it establishes is rebuilt
// from the chat on every change (so a swipe or a deleted message takes its events with it), and only
// what the player does in the phone is stored, in chat metadata under "wizworld".
//   <!--tel:job:{...}-->  <!--tel:task:{...}-->  <!--tel:case:{...}-->  <!--tel:clue:{...}-->  <!--tel:suspect:{...}-->
//   <!--tel:health:{...}-->  <!--tel:floo:{...}-->  <!--tel:home:{...}-->  <!--tel:portkey:{...}-->
//   <!--tel:weekly:{...}-->  <!--tel:leaky:{...}-->  <!--tel:duel:{...}-->
import { getMeta, saveMeta, getPhoneMessageText, stripThink, isPhoneAppInstalled } from './state.js';
import { generateRaw } from '../../../../script.js';
import { hash32, safeJson, str, norm, chatMessages, storyName, parseJsonObject, recentStory } from './hogwarts.js';
import { worldState, marketScale } from './hogwarts-world.js';
import { getBank, addTransaction, fmtMoney } from './bank.js';
import { PHONE } from './more-list.js';

export const GROWN_APPS = ['career', 'cases', 'mungos', 'floo', 'dwelling', 'portkey', 'witchweekly', 'leaky', 'quidditch', 'duelling'];
const KINDS = 'job|task|case|clue|suspect|health|floo|home|portkey|weekly|leaky|duel';
const TAG_RE = new RegExp(`<!--\\s*tel:(${KINDS}):(\\{[\\s\\S]*?\\})\\s*-->`, 'gi');
const FRESH = 6; // player actions this many messages old or newer are mentioned to the model
// The Hogwarts phone borrows only these grown-up apps; the rest stay Wizarding World only.
const HOG_GROWN = ['mungos', 'floo', 'portkey', 'witchweekly'];
const on = (id) => (PHONE !== 'H' || HOG_GROWN.includes(id)) && isPhoneAppInstalled(id);
const id8 = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const stamp = () => ({ at: Date.now(), chatLength: chatMessages().length });
export const fresh = (x) => !!x && chatMessages().length - (x.chatLength || 0) <= FRESH;
const slug = (v) => norm(v).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------- what the player did ----------
export function grownStore() {
    const m = getMeta();
    if (!m.wizworld || typeof m.wizworld !== 'object') m.wizworld = {};
    const g = m.wizworld;
    const obj = (k) => { if (!g[k] || typeof g[k] !== 'object' || Array.isArray(g[k])) g[k] = {}; };
    const arr = (k) => { if (!Array.isArray(g[k])) g[k] = []; };
    obj('job');          // player-set job details: { title, department }
    obj('taskDone');     // task id -> stamp
    arr('requests');     // career requests: { id, kind, text, at, chatLength }
    obj('caseNotes');    // case id -> [{ text, at }]
    obj('accused');      // case id -> { name, at, chatLength }
    arr('appointments'); // St Mungo's: { id, reason, ward, when, at, chatLength, cancelled }
    obj('treated');      // condition id -> stamp (took the remedy)
    arr('flooBook');     // player-added fireplaces: { id, name, address }
    arr('floos');        // fire-calls and trips: { id, to, kind, note, at, chatLength }
    obj('home');         // { name, address, kind, elf }
    arr('rooms');        // player-added rooms: { id, name }
    obj('wards');        // ward name -> true/false
    arr('chores');       // { id, text, done, elf, at, chatLength }
    arr('trips');        // Portkey bookings: { id, to, when, cls, price, at, chatLength, cancelled }
    if (g.issue !== null && typeof g.issue !== 'object') g.issue = null; // Witch Weekly issue
    arr('advice');       // letters to the agony aunt: { id, q, a, at }
    obj('quiz');         // quiz id -> answer index
    arr('orders');       // Leaky Cauldron: { id, item, price, at, chatLength }
    if (g.room !== null && typeof g.room !== 'object') g.room = null; // { nights, price, at, chatLength }
    if (g.board !== null && typeof g.board !== 'object') g.board = null; // { notices:[], patrons:[], at }
    arr('bets');         // Quidditch bets: { id, match, pick, stake, odds, at, chatLength, settled, won, payout }
    arr('challenges');   // Duelling: { id, who, stakes, venue, at, chatLength }
    obj('seen');         // tag key -> true
    return g;
}

// ---------- story state ----------
export const CASE_STATUS = ['open', 'active', 'cold', 'solved', 'closed'];
export const HEALTH_STATUS = ['new', 'treating', 'healing', 'healed', 'chronic', 'worse'];

export function grownState() {
    const s = {
        job: { title: '', department: '', boss: '', salary: 0, payday: '', history: [], level: 0 },
        tasks: new Map(), cases: new Map(), health: new Map(), fireplaces: new Map(), flooLog: [],
        home: { name: '', address: '', kind: '', elf: '', rooms: new Set(), wards: new Set(), log: [] },
        portkeys: new Map(), features: [], notices: [], duels: [], keys: [],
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
            s.keys.push({ key, kind, j, index: i });
            apply(s, kind, j, i);
        }
    }
    const g = grownStore();
    if (!s.job.title && g.job.title) s.job.title = g.job.title;
    if (!s.job.department && g.job.department) s.job.department = g.job.department;
    for (const t of s.tasks.values()) if (g.taskDone[t.id] && t.status !== 'done') t.status = 'done';
    for (const f of g.flooBook) if (!s.fireplaces.has(norm(f.name))) s.fireplaces.set(norm(f.name), { id: f.id, name: f.name, address: f.address, kind: 'contact', mine: true });
    for (const k of ['name', 'address', 'kind', 'elf']) if (!s.home[k] && g.home[k]) s.home[k] = g.home[k];
    for (const r of g.rooms) s.home.rooms.add(r.name);
    return s;
}

function caseFor(s, title, at) {
    const name = str(title, 100) || 'Unnamed case';
    const id = 'case-' + slug(name);
    let c = s.cases.get(id);
    if (!c) { c = { id, title: name, status: 'open', summary: '', lead: '', where: '', clues: [], suspects: new Map(), index: at }; s.cases.set(id, c); }
    return c;
}

function apply(s, kind, j, at) {
    if (kind === 'job') {
        const jb = s.job;
        for (const [f, n] of [['title', 60], ['department', 80], ['boss', 60], ['payday', 40]]) if (str(j[f])) jb[f] = str(j[f], n);
        const sal = Number(j.salary);
        if (Number.isFinite(sal) && sal > 0) jb.salary = Math.round(sal);
        const ev = norm(j.event);
        if (ev === 'promoted') jb.level += 1;
        if (ev === 'demoted') jb.level = Math.max(0, jb.level - 1);
        if (ev || str(j.note)) jb.history.push({ event: ev || 'note', note: str(j.note, 240), index: at });
        return;
    }
    if (kind === 'task') {
        const title = str(j.title || j.task, 100);
        if (!title) return;
        const id = 'task-' + slug(title);
        const t = s.tasks.get(id) || { id, title, from: '', due: '', status: 'assigned', note: '', index: at };
        if (str(j.from)) t.from = str(j.from, 60);
        if (str(j.due)) t.due = str(j.due, 40);
        if (['assigned', 'done', 'failed', 'cancelled'].includes(norm(j.status))) t.status = norm(j.status);
        if (str(j.note)) t.note = str(j.note, 240);
        s.tasks.set(id, t);
        return;
    }
    if (kind === 'case') {
        const c = caseFor(s, j.title || j.name, at);
        if (CASE_STATUS.includes(norm(j.status))) c.status = norm(j.status);
        for (const [f, n] of [['summary', 400], ['lead', 60], ['where', 80]]) if (str(j[f])) c[f] = str(j[f], n);
        if (str(j.note)) c.clues.push({ text: str(j.note, 240), where: '', index: at, update: true });
        return;
    }
    if (kind === 'clue') {
        const text = str(j.text || j.clue, 300);
        if (!text) return;
        caseFor(s, j.case, at).clues.push({ text, where: str(j.where, 80), index: at });
        return;
    }
    if (kind === 'suspect') {
        const name = str(j.name, 60);
        if (!name) return;
        const c = caseFor(s, j.case, at);
        const p = c.suspects.get(norm(name)) || { name, status: 'suspect', note: '' };
        if (['suspect', 'cleared', 'arrested', 'charged', 'convicted', 'escaped'].includes(norm(j.status))) p.status = norm(j.status);
        if (str(j.note)) p.note = str(j.note, 200);
        c.suspects.set(norm(name), p);
        return;
    }
    if (kind === 'health') {
        const name = str(j.name, 60);
        if (!name) return;
        const id = 'h-' + slug(name);
        const h = s.health.get(id) || { id, name, kind: '', status: 'new', treatment: '', healer: '', notes: [], index: at };
        if (str(j.kind)) h.kind = str(j.kind, 30);
        if (HEALTH_STATUS.includes(norm(j.status))) h.status = norm(j.status);
        if (str(j.treatment)) h.treatment = str(j.treatment, 160);
        if (str(j.healer)) h.healer = str(j.healer, 60);
        if (str(j.note)) h.notes.push(str(j.note, 200));
        h.index = at;
        s.health.set(id, h);
        return;
    }
    if (kind === 'floo') {
        const name = str(j.name || j.to, 60);
        if (name && (str(j.address) || !s.fireplaces.has(norm(name)))) {
            const f = s.fireplaces.get(norm(name)) || { id: 'f-' + slug(name), name, address: '', kind: 'place' };
            if (str(j.address)) f.address = str(j.address, 80);
            if (str(j.kind)) f.kind = norm(j.kind) === 'contact' ? 'contact' : 'place';
            s.fireplaces.set(norm(name), f);
        }
        const ev = norm(j.event);
        if (ev) s.flooLog.push({ event: ev, name, note: str(j.note, 200), index: at });
        return;
    }
    if (kind === 'home') {
        const h = s.home;
        for (const [f, n] of [['name', 60], ['address', 80], ['kind', 40], ['elf', 40]]) if (str(j[f])) h[f] = str(j[f], n);
        if (str(j.room)) h.rooms.add(str(j.room, 40));
        if (str(j.ward)) { if (j.broken === true || norm(j.event) === 'broken') h.wards.delete(str(j.ward, 40)); else h.wards.add(str(j.ward, 40)); }
        if (str(j.event) || str(j.note)) h.log.push({ event: norm(j.event) || 'note', note: str(j.note, 200), index: at });
        return;
    }
    if (kind === 'portkey') {
        const to = str(j.to || j.destination, 60);
        if (!to) return;
        const id = 'pk-' + slug(to);
        const p = s.portkeys.get(id) || { id, to, when: '', from: '', object: '', status: 'booked', note: '', index: at };
        for (const [f, n] of [['when', 40], ['from', 60], ['object', 60], ['note', 200]]) if (str(j[f])) p[f] = str(j[f], n);
        if (['booked', 'departed', 'arrived', 'delayed', 'cancelled', 'returned'].includes(norm(j.status))) p.status = norm(j.status);
        p.index = at;
        s.portkeys.set(id, p);
        return;
    }
    if (kind === 'weekly') {
        const headline = str(j.headline || j.title, 120);
        if (headline) s.features.push({ headline, text: str(j.text, 500), by: str(j.by, 60), index: at });
        return;
    }
    if (kind === 'leaky') {
        const text = str(j.notice || j.text, 240);
        if (text) s.notices.push({ text, from: str(j.from, 60), index: at });
        return;
    }
    if (kind === 'duel') {
        const opp = str(j.opponent || j.with, 60);
        if (!opp) return;
        const r = norm(j.result);
        s.duels.push({ opponent: opp, result: ['won', 'lost', 'draw'].includes(r) ? r : r === 'win' ? 'won' : r === 'loss' ? 'lost' : 'draw', venue: str(j.venue, 60), spells: str(j.spells, 120), note: str(j.note, 200), official: j.official !== false, index: at });
    }
}

// ---------- helpers ----------
export const taskList = (s) => [...s.tasks.values()].sort((a, b) => Number(a.status !== 'assigned') - Number(b.status !== 'assigned') || b.index - a.index);
export const caseList = (s) => [...s.cases.values()].sort((a, b) => Number(['solved', 'closed'].includes(a.status)) - Number(['solved', 'closed'].includes(b.status)) || b.index - a.index);
export const healthList = (s) => [...s.health.values()].sort((a, b) => Number(a.status === 'healed') - Number(b.status === 'healed') || b.index - a.index);
export const JOB_RANKS = ['Junior', 'Officer', 'Senior', 'Head of Office', 'Head of Department'];
export const DEPARTMENTS = ['Magical Law Enforcement', 'Auror Office', 'Mysteries', 'Magical Accidents and Catastrophes', 'Regulation and Control of Magical Creatures', 'International Magical Cooperation', 'Magical Transportation', 'Magical Games and Sports', 'Minister’s Office', 'Wizengamot Administration Services'];

/** Pay in Galleons (prices below are in Galleons; other currencies scale like the card market). */
export function pay(galleons, label) {
    const price = Math.max(1, Math.round(galleons * marketScale(getBank().currency)));
    if (getBank().balance < price) throw new Error(`Not enough in your vault (${fmtMoney(price)} needed)`);
    addTransaction({ amount: -price, label: str(label, 60), category: 'покупки', appPurchase: true });
    return price;
}
export const priceText = (galleons) => fmtMoney(Math.max(1, Math.round(galleons * marketScale(getBank().currency))));

// Career
export function saveJob(title, department) { const g = grownStore(); g.job = { title: str(title, 60), department: str(department, 80), ...stamp() }; saveMeta(); }
export function setTaskDone(id, done) { const g = grownStore(); if (done) g.taskDone[id] = stamp(); else delete g.taskDone[id]; saveMeta(); }
export function careerRequest(kind, text) { const g = grownStore(); g.requests.push({ id: 'rq' + id8(), kind, text: str(text, 300), ...stamp() }); if (g.requests.length > 30) g.requests.shift(); saveMeta(); }

// Cases
export function addCaseNote(id, text) { const g = grownStore(); (g.caseNotes[id] ||= []).push({ text: str(text, 300), ...stamp() }); saveMeta(); }
export function accuse(id, name) { const g = grownStore(); g.accused[id] = { name: str(name, 60), ...stamp() }; saveMeta(); }

// St Mungo's
export const WARDS = ['Artefact Accidents', 'Creature-Induced Injuries', 'Magical Bugs', 'Potion and Plant Poisoning', 'Spell Damage', 'Janus Thickey Ward (long-term)'];
export function bookAppointment(reason, ward, when) { const g = grownStore(); g.appointments.push({ id: 'ap' + id8(), reason: str(reason, 200), ward: str(ward, 60), when: str(when, 40), ...stamp() }); saveMeta(); }
export function cancelAppointment(id) { const a = grownStore().appointments.find((x) => x.id === id); if (a) { a.cancelled = true; saveMeta(); } }
export function takeRemedy(id) { grownStore().treated[id] = stamp(); saveMeta(); }

// Floo
export const FLOO_PLACES = [['The Leaky Cauldron', 'London, Charing Cross Road'], ['Ministry of Magic', 'Whitehall, staff fireplaces'], ['St Mungo’s Hospital', 'Purge & Dowse Ltd, London'], ['Diagon Alley', 'Floo Powder shop hearth'], ['The Three Broomsticks', 'Hogsmeade'], ['Gringotts', 'Diagon Alley, visitors’ grate']];
export function addFireplace(name, address) { const g = grownStore(); g.flooBook.push({ id: 'fb' + id8(), name: str(name, 60), address: str(address, 80) }); saveMeta(); }
export function floo(to, kind, note = '') { const g = grownStore(); g.floos.push({ id: 'fl' + id8(), to: str(to, 60), kind, note: str(note, 200), ...stamp() }); if (g.floos.length > 40) g.floos.shift(); saveMeta(); }

// Home
export const WARD_OPTIONS = ['Anti-Apparition', 'Muggle-Repelling', 'Fidelius Charm', 'Intruder Charm', 'Fire-proofing', 'Anti-Floo lock'];
export function saveHome(fields) { const g = grownStore(); g.home = { ...g.home, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, str(v, 80)])), ...stamp() }; saveMeta(); }
export function addRoom(name) { grownStore().rooms.push({ id: 'rm' + id8(), name: str(name, 40) }); saveMeta(); }
export function setWard(name, onoff) { grownStore().wards[name] = { on: !!onoff, ...stamp() }; saveMeta(); }
export function addChore(text, elf) { const g = grownStore(); g.chores.push({ id: 'ch' + id8(), text: str(text, 120), elf: !!elf, done: false, ...stamp() }); saveMeta(); }
export function toggleChore(id) { const c = grownStore().chores.find((x) => x.id === id); if (c) { c.done = !c.done; Object.assign(c, stamp()); saveMeta(); } }
export function deleteChore(id) { const g = grownStore(); g.chores = g.chores.filter((x) => x.id !== id); saveMeta(); }

// Portkey
export const DESTINATIONS = [
    ['Paris', 'France', 'Ministère de la Magie, Place Cachée', 40], ['Rome', 'Italy', 'Via Incanto', 45], ['New York', 'USA', 'MACUSA, Woolworth Building', 90],
    ['Cairo', 'Egypt', 'Near the pyramids at Giza', 70], ['Bulgaria', 'Bulgaria', 'Durmstrang road, mountain inn', 55], ['Romania', 'Romania', 'Dragon sanctuary gates', 60],
    ['Hogsmeade', 'Scotland', 'Village green', 12], ['Ottery St Catchpole', 'England', 'Stoatshead Hill', 10], ['Tokyo', 'Japan', 'Mahoutokoro harbour', 110], ['Rio de Janeiro', 'Brazil', 'Castelobruxo market', 100],
];
export const CLASSES = [['standard', 'Standard (old boot)', 1], ['comfort', 'Comfort (landing charm)', 1.6], ['private', 'Private Portkey', 3]];
export function bookTrip(to, when, cls) {
    const dest = DESTINATIONS.find((d) => d[0] === to);
    const mult = CLASSES.find((c) => c[0] === cls)?.[2] || 1;
    const gal = Math.round((dest?.[3] || 50) * mult);
    const price = pay(gal, `Portkey to ${to}`);
    grownStore().trips.push({ id: 'tr' + id8(), to, when: str(when, 40), cls, price, ...stamp() });
    saveMeta();
    return price;
}
export function cancelTrip(id) { const t = grownStore().trips.find((x) => x.id === id); if (t && !t.cancelled && !t.past) { t.cancelled = true; Object.assign(t, { cancelledAt: stamp() }); addTransaction({ amount: Math.round(t.price * 0.5), label: `Portkey refund (half): ${t.to}`, category: 'другое' }); saveMeta(); } }

// Witch Weekly
export async function generateIssue() {
    const me = storyName();
    const prompt = `You are writing this week's issue of Witch Weekly, the glossy wizarding-world magazine, for a phone app in an ongoing roleplay. ${me} is a grown witch or wizard reading it.
Mix celebrity gossip about famous witches and wizards, fashion and robes, home charms, a recipe, and news about people from the story where it fits (only what the public could know). Keep it light, witty and in-world. Never decide ${me}'s actions.

RECENT STORY:
${recentStory(10) || '(the story has just started)'}

Return JSON only: {"cover":"cover headline","articles":[{"section":"Gossip|Fashion|Home|Recipes|Society|Romance","title":"headline","text":"two to four sentences"}],"quiz":{"title":"a fun quiz title","question":"one question","options":["a","b","c","d"],"results":["result for a","for b","for c","for d"]},"horoscope":"a short wizarding horoscope for the reader"} with 4-5 articles.`;
    const raw = await generateRaw({ prompt, responseLength: 1400 });
    const obj = parseJsonObject(raw);
    const arts = Array.isArray(obj?.articles) ? obj.articles : [];
    if (!arts.length) throw new Error('The printing press jammed. Try again.');
    const g = grownStore();
    g.issue = {
        cover: str(obj.cover, 120) || str(arts[0]?.title, 120),
        articles: arts.slice(0, 6).map((a) => ({ section: str(a?.section, 20) || 'Society', title: str(a?.title, 120), text: str(a?.text, 700) })).filter((a) => a.title),
        quiz: obj.quiz && Array.isArray(obj.quiz.options) ? { title: str(obj.quiz.title, 80), question: str(obj.quiz.question, 200), options: obj.quiz.options.slice(0, 4).map((o) => str(o, 80)), results: (obj.quiz.results || []).slice(0, 4).map((o) => str(o, 200)) } : null,
        horoscope: str(obj.horoscope, 300), no: (g.issue?.no || 0) + 1, ...stamp(),
    };
    g.quiz = {};
    saveMeta();
}
export async function askAgonyAunt(q) {
    const me = storyName();
    const prompt = `You are the agony aunt of Witch Weekly, a warm, witty, slightly nosy wizarding-world advice columnist. A reader (${me}) writes in. Answer in 3-5 sentences, in-world, kind and practical, with a little magical flavour. Do not decide what ${me} does in the story.

READER'S LETTER: ${q}

Return JSON only: {"answer":"your reply"}`;
    const obj = parseJsonObject(await generateRaw({ prompt, responseLength: 500 }));
    const a = str(obj?.answer, 900);
    if (!a) throw new Error('No reply this week. Try again.');
    const g = grownStore();
    g.advice.unshift({ id: 'ad' + id8(), q: str(q, 600), a, ...stamp() });
    if (g.advice.length > 20) g.advice.pop();
    saveMeta();
}

// Leaky Cauldron
export const MENU = [['Butterbeer', 'fa-beer-mug-empty', 2], ['Firewhisky', 'fa-whiskey-glass', 4], ['Gillywater', 'fa-glass-water', 1], ['Pumpkin juice', 'fa-glass-water', 1], ['Mulled mead', 'fa-mug-hot', 3], ['Shepherd’s pie', 'fa-bowl-food', 5], ['Steak and kidney pie', 'fa-utensils', 6], ['Treacle tart', 'fa-cake-candles', 3]];
export const ROOM_PRICE = 8;
export function orderItem(name) {
    const item = MENU.find((m) => m[0] === name);
    if (!item) return 0;
    const price = pay(item[2], `Leaky Cauldron: ${name}`);
    const g = grownStore();
    g.orders.push({ id: 'or' + id8(), item: name, price, ...stamp() });
    if (g.orders.length > 40) g.orders.shift();
    saveMeta();
    return price;
}
export function rentRoom(nights) {
    const n = Math.max(1, Math.min(14, Math.trunc(Number(nights)) || 1));
    const price = pay(ROOM_PRICE * n, `Leaky Cauldron room, ${n} night${n === 1 ? '' : 's'}`);
    grownStore().room = { nights: n, price, room: 10 + Math.floor(Math.random() * 12), ...stamp() };
    saveMeta();
    return price;
}
export async function refreshBoard() {
    const me = storyName();
    const prompt = `You are the notice board and the regulars of the Leaky Cauldron, the old wizarding pub on Charing Cross Road, for a phone app in an ongoing roleplay. ${me} is a grown witch or wizard.
Write what is pinned to the board today (jobs, lost owls, flat shares, club meetings, wanted posters, small ads) and who is drinking at the bar right now. Tie some to the story where it fits.

RECENT STORY:
${recentStory(10) || '(the story has just started)'}

Return JSON only: {"notices":[{"text":"the notice","from":"who pinned it"}],"patrons":[{"name":"who","doing":"what they are doing, a few words"}]} with 4-5 notices and 3-4 patrons.`;
    const obj = parseJsonObject(await generateRaw({ prompt, responseLength: 900 }));
    const notices = (Array.isArray(obj?.notices) ? obj.notices : []).slice(0, 6).map((n) => ({ text: str(n?.text, 240), from: str(n?.from, 60) })).filter((n) => n.text);
    if (!notices.length) throw new Error('The board is bare. Try again.');
    const patrons = (Array.isArray(obj?.patrons) ? obj.patrons : []).slice(0, 5).map((p) => ({ name: str(p?.name, 60), doing: str(p?.doing, 100) })).filter((p) => p.name);
    grownStore().board = { notices, patrons, ...stamp() };
    saveMeta();
}

// Pro Quidditch
export const PRO_TEAMS = ['Appleby Arrows', 'Ballycastle Bats', 'Caerphilly Catapults', 'Chudley Cannons', 'Falmouth Falcons', 'Holyhead Harpies', 'Kenmare Kestrels', 'Montrose Magpies', 'Pride of Portree', 'Puddlemere United', 'Tutshill Tornados', 'Wigtown Wanderers', 'Wimbourne Wasps'];
export function parseFixture(f) {
    const sides = String(f.match || '').split(/\s+(?:vs\.?|v\.?|versus|-|–)\s+/i).map((x) => x.trim()).filter(Boolean);
    if (sides.length !== 2) return null;
    const nums = String(f.result || '').match(/(\d+)\s*[-–:]\s*(\d+)/);
    const score = nums ? [Number(nums[1]), Number(nums[2])] : null;
    let winner = '';
    if (score && score[0] !== score[1]) winner = score[0] > score[1] ? sides[0] : sides[1];
    const named = sides.find((t) => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s+(?:win|won|beat)', 'i').test(f.result || ''));
    if (named) winner = named;
    return { home: sides[0], away: sides[1], score, winner, played: f.status === 'played' || !!f.result };
}
export function proLeague(w = worldState()) {
    const table = new Map();
    const row = (t) => table.get(t) || { team: t, played: 0, won: 0, lost: 0, pf: 0, pa: 0, points: 0 };
    for (const f of w.fixtures.values()) {
        const p = parseFixture(f);
        if (!p || !p.played || !p.score) continue;
        for (const [t, us, them] of [[p.home, p.score[0], p.score[1]], [p.away, p.score[1], p.score[0]]]) {
            const r = row(t);
            r.played += 1; r.pf += us; r.pa += them;
            if (p.winner === t) { r.won += 1; r.points += 3; } else r.lost += 1;
            table.set(t, r);
        }
    }
    return [...table.values()].sort((a, b) => b.points - a.points || (b.pf - b.pa) - (a.pf - a.pa));
}
export function oddsFor(team, w = worldState()) {
    const r = proLeague(w).find((x) => x.team === team);
    const rate = r && r.played ? (r.won + 1) / (r.played + 2) : 0.5;
    return Math.max(1.2, Math.min(5, Math.round((1 / rate) * 0.95 * 10) / 10));
}
export function placeBet(match, pick, stakeGal) {
    const stake = Math.max(1, Math.trunc(Number(stakeGal)) || 0);
    const odds = oddsFor(pick);
    const paid = pay(stake, `Bet: ${pick} (${match})`.slice(0, 60));
    grownStore().bets.push({ id: 'bt' + id8(), match, pick, stake, paid, odds, ...stamp() });
    saveMeta();
    return paid;
}
/** Settle bets on matches that have a result. Returns toast lines. */
export function settleBets(w = worldState()) {
    const out = [];
    const g = grownStore();
    for (const b of g.bets) {
        if (b.settled) continue;
        const f = w.fixtures.get(norm(b.match));
        const p = f && parseFixture(f);
        if (!p || !p.played || !p.winner) continue;
        b.settled = true;
        b.won = norm(p.winner) === norm(b.pick);
        b.settledAt = stamp();
        if (b.won) {
            b.payout = Math.round(b.paid * b.odds);
            addTransaction({ amount: b.payout, label: `Bet won: ${b.pick}`.slice(0, 60), category: 'другое' });
            out.push({ text: `Bet won! ${b.pick} · +${fmtMoney(b.payout)}`, icon: 'fa-coins', app: 'quidditch' });
        } else out.push({ text: `Bet lost · ${b.pick} (${b.match})`, icon: 'fa-broom', app: 'quidditch' });
    }
    if (out.length) saveMeta();
    return out;
}

// Duelling
export const DUEL_TIERS = [[0, 'Novice'], [3, 'Contender'], [7, 'Duellist'], [12, 'Master Duellist'], [20, 'Champion']];
export function duelRecord(s) {
    const official = s.duels;
    const won = official.filter((d) => d.result === 'won').length;
    const lost = official.filter((d) => d.result === 'lost').length;
    const draw = official.filter((d) => d.result === 'draw').length;
    const rating = 1000 + won * 25 - lost * 15 + draw * 5;
    const tier = DUEL_TIERS.filter(([n]) => won >= n).pop()[1];
    const next = DUEL_TIERS.find(([n]) => n > won);
    let streak = 0;
    for (let i = official.length - 1; i >= 0 && official[i].result === 'won'; i--) streak++;
    return { won, lost, draw, rating, tier, next: next ? { name: next[1], need: next[0] - won } : null, streak };
}
/** Circuit ladder: the player plus everyone they have duelled, ranked by rating. */
export function duelLadder(s) {
    const me = storyName();
    const rows = new Map();
    for (const d of s.duels) {
        const r = rows.get(norm(d.opponent)) || { name: d.opponent, rating: 1000 + (parseInt(hash32(norm(d.opponent)), 36) % 120) };
        r.rating += d.result === 'won' ? -15 : d.result === 'lost' ? 25 : 0;
        rows.set(norm(d.opponent), r);
    }
    const list = [...rows.values(), { name: me, rating: duelRecord(s).rating, me: true }];
    return list.sort((a, b) => b.rating - a.rating);
}
export function challenge(who, stakes, venue) { const g = grownStore(); g.challenges.push({ id: 'du' + id8(), who: str(who, 60), stakes: str(stakes, 80), venue: str(venue, 60), ...stamp() }); if (g.challenges.length > 20) g.challenges.shift(); saveMeta(); }

// ---------- notifications ----------
export function grownSync(silent = false) {
    const g = grownStore();
    const s = grownState();
    const out = [];
    for (const { key, kind, j } of s.keys) {
        if (g.seen[key]) continue;
        g.seen[key] = true;
        if (silent) continue;
        if (kind === 'job' && on('career')) out.push({ text: `Ministry · ${norm(j.event) === 'promoted' ? 'Promoted!' : norm(j.event) === 'hired' ? 'New job' : str(j.event, 20) || 'job update'}${str(j.title) ? ': ' + str(j.title, 40) : ''}`, icon: 'fa-landmark', app: 'career' });
        else if (kind === 'task' && on('career')) out.push({ text: `Task · ${str(j.title || j.task, 50)}${str(j.due) ? ' (due ' + str(j.due, 20) + ')' : ''}`, icon: 'fa-clipboard-list', app: 'career' });
        else if ((kind === 'case' || kind === 'clue' || kind === 'suspect') && on('cases')) out.push({ text: kind === 'case' ? `Case file · ${str(j.title || j.name, 50)}${str(j.status) ? ': ' + str(j.status, 20) : ''}` : kind === 'clue' ? `New clue · ${str(j.text || j.clue, 60)}` : `Suspect · ${str(j.name, 40)}${str(j.status) ? ' (' + str(j.status, 20) + ')' : ''}`, icon: 'fa-user-secret', app: 'cases' });
        else if (kind === 'health' && on('mungos')) out.push({ text: `St Mungo’s · ${str(j.name, 40)}${str(j.status) ? ': ' + str(j.status, 20) : ''}`, icon: 'fa-staff-snake', app: 'mungos' });
        else if (kind === 'floo' && on('floo')) out.push({ text: `Floo · ${str(j.event, 20) === 'call' ? 'fire-call from ' : ''}${str(j.name || j.to, 50)}`, icon: 'fa-fire', app: 'floo' });
        else if (kind === 'home' && on('dwelling')) out.push({ text: `Home · ${str(j.note, 60) || str(j.room, 40) || str(j.ward, 40) || str(j.name, 40) || 'update'}`, icon: 'fa-house-chimney', app: 'dwelling' });
        else if (kind === 'portkey' && on('portkey')) out.push({ text: `Portkey · ${str(j.to || j.destination, 40)}${str(j.status) ? ': ' + str(j.status, 20) : ''}`, icon: 'fa-earth-europe', app: 'portkey' });
        else if (kind === 'weekly' && on('witchweekly')) out.push({ text: `Witch Weekly · ${str(j.headline || j.title, 60)}`, icon: 'fa-book-open-reader', app: 'witchweekly' });
        else if (kind === 'leaky' && on('leaky')) out.push({ text: `Leaky Cauldron board · ${str(j.notice || j.text, 60)}`, icon: 'fa-beer-mug-empty', app: 'leaky' });
        else if (kind === 'duel' && on('duelling')) out.push({ text: `Duel vs ${str(j.opponent || j.with, 40)} · ${str(j.result, 10) || 'fought'}`, icon: 'fa-bolt', app: 'duelling' });
    }
    if (on('quidditch')) out.push(...settleBets());
    const keys = Object.keys(g.seen);
    if (keys.length > 2000) for (const k of keys.slice(0, keys.length - 2000)) delete g.seen[k];
    saveMeta();
    return out;
}

// ---------- instructions for the roleplay model ----------
export function grownInjectBlock() {
    if (!GROWN_APPS.some(on)) return '';
    const s = grownState();
    const g = grownStore();
    const me = '{{user}}';
    const parts = [];
    const recent = (list) => list.filter(fresh);
    if (on('career')) {
        parts.push(`MINISTRY CAREER: ${me}'s job: <!--tel:job:{"title":"job title","department":"department","boss":"who","salary":120,"event":"hired|promoted|demoted|raise|warning|fired","note":"short"}--> (salary in Galleons a month). Work tasks given to ${me}: <!--tel:task:{"title":"what","from":"who","due":"when","status":"assigned|done|failed|cancelled"}-->.`);
        const jb = s.job;
        if (jb.title || jb.department) parts.push(`${me} works as ${[jb.title, jb.department && 'in ' + jb.department, jb.boss && 'under ' + jb.boss].filter(Boolean).join(' ')}.`);
        const open = taskList(s).filter((t) => t.status === 'assigned');
        if (open.length) parts.push(`${me}'s open work tasks: ` + open.slice(0, 6).map((t) => `${t.title}${t.due ? ' (due ' + t.due + ')' : ''}`).join('; ') + '.');
        const done = taskList(s).filter((t) => fresh(g.taskDone[t.id]));
        if (done.length) parts.push(`${me} just finished (in the phone): ${done.map((t) => t.title).join('; ')}. Colleagues or the boss may react.`);
        const reqs = recent(g.requests);
        if (reqs.length) parts.push(reqs.map((r) => `${me} has just sent their boss a request for ${r.kind}${r.text ? ': "' + r.text + '"' : ''}. The boss answers in the story when it fits.`).join(' '));
        if (fresh(g.job) && g.job.title) parts.push(`${me} updated their job in the phone: ${g.job.title}${g.job.department ? ', ' + g.job.department : ''}.`);
    }
    if (on('cases')) {
        parts.push(`AUROR CASE FILES: investigations ${me} works on or is caught up in: <!--tel:case:{"title":"case name","status":"open|active|cold|solved|closed","summary":"short","lead":"lead investigator","where":"where"}-->; evidence found: <!--tel:clue:{"case":"case name","text":"the clue","where":"where found"}-->; people of interest: <!--tel:suspect:{"case":"case name","name":"who","status":"suspect|cleared|arrested|charged|convicted|escaped","note":"short"}-->.`);
        const open = caseList(s).filter((c) => !['solved', 'closed'].includes(c.status));
        if (open.length) parts.push('Open cases: ' + open.slice(0, 4).map((c) => `${c.title} (${c.clues.length} clue${c.clues.length === 1 ? '' : 's'}, suspects: ${[...c.suspects.values()].map((p) => p.name + (p.status !== 'suspect' ? ' [' + p.status + ']' : '')).join(', ') || 'none'})`).join('; ') + '.');
        const notes = Object.entries(g.caseNotes).flatMap(([id, l]) => l.filter(fresh).map((n) => `${s.cases.get(id)?.title || id}: "${n.text}"`));
        if (notes.length) parts.push(`${me}'s latest case notes (their own thinking): ${notes.join('; ')}.`);
        const acc = Object.entries(g.accused).filter(([, a]) => fresh(a)).map(([id, a]) => `${a.name} for ${s.cases.get(id)?.title || id}`);
        if (acc.length) parts.push(`${me} has just named a prime suspect in the case file: ${acc.join('; ')}. They may act on it; the truth is up to the story.`);
    }
    if (on('mungos')) {
        parts.push(`ST MUNGO'S: injuries, curses, illnesses and poisonings ${me} suffers, and their treatment: <!--tel:health:{"name":"what","kind":"injury|curse|illness|poisoning|checkup","status":"new|treating|healing|healed|chronic|worse","treatment":"remedy","healer":"who","note":"short"}-->.`);
        const ill = healthList(s).filter((h) => h.status !== 'healed');
        if (ill.length) parts.push(`${me}'s current conditions: ` + ill.slice(0, 5).map((h) => `${h.name} (${h.status}${h.treatment ? ', treated with ' + h.treatment : ''})`).join('; ') + '. Let them affect the scene.');
        const took = ill.filter((h) => fresh(g.treated[h.id]));
        if (took.length) parts.push(`${me} just took their remedy for ${took.map((h) => h.name).join(', ')}.`);
        const appts = g.appointments.filter((a) => !a.cancelled && fresh(a));
        if (appts.length) parts.push(`${me} booked a St Mungo's appointment: ${appts.map((a) => `${a.ward || 'Welcome Witch'} for "${a.reason}"${a.when ? ' (' + a.when + ')' : ''}`).join('; ')}.`);
    }
    if (on('floo')) {
        parts.push(`FLOO NETWORK: new fireplaces on ${me}'s network, fire-calls and Floo travel: <!--tel:floo:{"name":"person or place","address":"Floo address","kind":"contact|place","event":"call|travel|blocked","note":"short"}-->.`);
        const acts = recent(g.floos);
        if (acts.length) parts.push(acts.map((f) => f.kind === 'travel' ? `${me} has just thrown Floo powder and is travelling by Floo to ${f.to}; continue the scene with their arrival there.` : `${me} is fire-calling ${f.to} (their head appears in ${f.to}'s fireplace)${f.note ? ' to say: "' + f.note + '"' : ''}; ${f.to} answers if they are home.`).join(' '));
    }
    if (on('dwelling')) {
        parts.push(`WIZARDING HOME: ${me}'s home, its rooms, protective wards, house-elf and household events: <!--tel:home:{"name":"house name","address":"where","kind":"cottage|flat|manor|houseboat|...","elf":"house-elf name","room":"a room","ward":"a ward spell","event":"moved|repaired|broken|visitor|pest","note":"short"}-->.`);
        const h = s.home;
        const wards = Object.entries(g.wards).filter(([, v]) => v.on).map(([k]) => k).concat([...h.wards]);
        if (h.name || h.address || h.kind) parts.push(`${me} lives in ${[h.name, h.kind && '(' + h.kind + ')', h.address && 'at ' + h.address].filter(Boolean).join(' ')}${h.elf ? ', with a house-elf called ' + h.elf : ''}${wards.length ? '. Wards up: ' + [...new Set(wards)].join(', ') : ''}.`);
        const changed = Object.entries(g.wards).filter(([, v]) => fresh(v)).map(([k, v]) => `${v.on ? 'raised' : 'took down'} the ${k} ward`);
        if (changed.length) parts.push(`${me} just ${changed.join(' and ')} on their home.`);
        const chores = g.chores.filter((c) => !c.done && c.elf && fresh(c));
        if (chores.length && h.elf) parts.push(`${me} asked ${h.elf} to: ${chores.map((c) => c.text).join('; ')}.`);
    }
    if (on('portkey')) {
        parts.push(`PORTKEY TRAVEL: Portkey journeys ${me} takes: <!--tel:portkey:{"to":"destination","when":"departure","from":"departure point","object":"the Portkey object","status":"booked|departed|arrived|delayed|cancelled|returned","note":"short"}-->.`);
        const trips = g.trips.filter((t) => !t.cancelled).slice(-3);
        if (trips.length) parts.push(`${me}'s booked Portkeys (Department of Magical Transportation): ` + trips.map((t) => `${t.to}${t.when ? ' ' + t.when : ''} (${CLASSES.find((c) => c[0] === t.cls)?.[1] || t.cls})`).join('; ') + '.');
        const now = g.trips.filter((t) => !t.cancelled && fresh(t));
        if (now.length) parts.push(`${me} has just booked a Portkey to ${now.map((t) => t.to).join(', ')}.`);
    }
    if (on('witchweekly')) {
        parts.push(`WITCH WEEKLY: if ${me} or people close to them appear in Witch Weekly: <!--tel:weekly:{"headline":"headline","text":"what the article says","by":"columnist"}-->.`);
        if (g.issue && fresh(g.issue)) parts.push(`This week's Witch Weekly (${me} has been reading it) leads with "${g.issue.cover}".`);
        const adv = recent(g.advice);
        if (adv.length) parts.push(`${me} wrote anonymously to the Witch Weekly agony aunt about: "${adv[0].q.slice(0, 200)}".`);
    }
    if (on('leaky')) {
        parts.push(`LEAKY CAULDRON: new notices pinned to the pub's board: <!--tel:leaky:{"notice":"the notice","from":"who"}-->.`);
        const ord = recent(g.orders);
        if (ord.length) parts.push(`${me} just ordered at the Leaky Cauldron bar (paid from Gringotts): ${ord.map((o) => o.item).join(', ')}. Tom or the barstaff bring it over.`);
        if (g.room && fresh(g.room)) parts.push(`${me} has just rented room ${g.room.room} at the Leaky Cauldron for ${g.room.nights} night${g.room.nights === 1 ? '' : 's'}.`);
    }
    if (on('quidditch')) {
        const open = g.bets.filter((b) => !b.settled);
        if (open.length) parts.push(`${me}'s open Quidditch bets: ` + open.map((b) => `${b.pick} to win ${b.match}`).join('; ') + '. Report results with the quidditch tag ("result":"home-away").');
        const settled = g.bets.filter((b) => b.settled && fresh(b.settledAt));
        if (settled.length) parts.push(`${me} just ${settled.map((b) => (b.won ? 'won' : 'lost') + ' a bet on ' + b.pick).join(' and ')}.`);
    }
    if (on('duelling')) {
        parts.push(`DUELLING CIRCUIT: formal or informal duels ${me} fights: <!--tel:duel:{"opponent":"who","result":"won|lost|draw","venue":"where","spells":"main spells used","official":true,"note":"short"}-->.`);
        const rec = duelRecord(s);
        if (s.duels.length) parts.push(`${me}'s duelling record: ${rec.won} won, ${rec.lost} lost, ${rec.draw} drawn (${rec.tier}).`);
        const ch = recent(g.challenges);
        if (ch.length) parts.push(ch.map((c) => `${me} has sent a formal duelling challenge to ${c.who}${c.venue ? ' at ' + c.venue : ''}${c.stakes ? ', stakes: ' + c.stakes : ''}. ${c.who} answers in the story (accept, refuse or stall).`).join(' '));
    }
    return parts.join('\n');
}
