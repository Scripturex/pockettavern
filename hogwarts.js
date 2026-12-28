// Hogwarts apps: House (points, tournaments, house chat), Spellbook, Potions Journal, Invitations.
//
// The roleplay drives them with hidden tags, like the bank and calendar do:
//   <!--tel:points:{...}-->  <!--tel:score:{...}-->  <!--tel:spell:{...}-->  <!--tel:potion:{...}-->
//   <!--tel:ingredient:{...}-->  <!--tel:invite:{...}-->  <!--tel:housechat:{...}-->  <!--tel:sorted:{...}-->
// Everything the story establishes is rebuilt from the chat on every change, so a swipe,
// edit or deleted message takes its points, spells and invitations with it. Only what the
// player does in the phone (their house, invitation answers, house chat messages) is stored.

import { getMeta, saveMeta, getPhoneMessageText, stripThink, isPhoneAppInstalled } from './state.js';
import { generateRaw } from '../../../../script.js';
import { worldSync, worldInjectBlock } from './hogwarts-world.js';

export const HOUSES = ['Gryffindor', 'Hufflepuff', 'Ravenclaw', 'Slytherin'];
export const HOUSE_STYLE = {
    Gryffindor: { color: '#9c1c22', accent: '#d4a72c', animal: 'fa-shield-cat', motto: 'Courage, daring and nerve' },
    Hufflepuff: { color: '#c79a16', accent: '#2b2b2b', animal: 'fa-shield-dog', motto: 'Loyalty, patience and hard work' },
    Ravenclaw: { color: '#1d3b78', accent: '#a7743a', animal: 'fa-feather-pointed', motto: 'Wit, learning and wisdom' },
    Slytherin: { color: '#1a5c38', accent: '#a9b4ad', animal: 'fa-staff-snake', motto: 'Ambition, cunning and resourcefulness' },
};
export const HOGWARTS_APPS = ['house', 'spells', 'potions', 'invites', 'timetable', 'report', 'sorting', 'clubs', 'hogsmeade', 'dances', 'letters',
    'wand', 'patronus', 'greenhouse', 'divination', 'creatures', 'frogcards', 'quidditch', 'ministry'];

const KINDS = 'points|score|spell|potion|ingredient|invite|housechat|gossip|sorted|class|homework|grade|club|hogsmeade|dance|letter';
const TAG_RE = new RegExp(`<!--\\s*tel:(${KINDS}):(\\{[\\s\\S]*?\\})\\s*-->`, 'gi');
const SPELL_STATUS = ['heard of', 'learning', 'learned', 'mastered'];

export function hash32(str) {
    let h = 2166136261;
    for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
}
export function safeJson(raw) {
    try { return JSON.parse(raw); } catch { /* fall through */ }
    try { return JSON.parse(String(raw).replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, '$1')); } catch { return null; }
}
export const str = (v, max = 400) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
export const norm = (v) => str(v).toLowerCase();
export function canonicalHouse(v) {
    const n = norm(v);
    return HOUSES.find((h) => n === h.toLowerCase() || (n && h.toLowerCase().startsWith(n))) || '';
}

/** What the player did in the phone (saved with the chat). */
export function hogStore() {
    const m = getMeta();
    if (!m.hogwarts || typeof m.hogwarts !== 'object') m.hogwarts = {};
    const h = m.hogwarts;
    if (typeof h.house !== 'string') h.house = '';
    if (!h.answers || typeof h.answers !== 'object') h.answers = {};   // invite id -> { status, note, at, chatLength }
    if (!Array.isArray(h.chat)) h.chat = [];                           // house chat: { id, from, text, mine, at, key }
    if (!Array.isArray(h.seen)) h.seen = [];                           // tag keys already announced
    if (!h.favorites || typeof h.favorites !== 'object') h.favorites = {};
    if (!Array.isArray(h.timetable)) h.timetable = [];                 // generated weekly timetable slots
    if (!h.homeworkDone || typeof h.homeworkDone !== 'object') h.homeworkDone = {}; // homework id -> { at, chatLength }
    if (!h.clubs || typeof h.clubs !== 'object') h.clubs = {};         // club id -> { joined, at, chatLength }
    if (!Array.isArray(h.myClubs)) h.myClubs = [];                     // clubs made in the phone: { id, name, icon, desc, meets, where, leader, founded }
    if (!Array.isArray(h.clubTrips)) h.clubTrips = [];                 // meetings you went to: { id, at }
    if (h.quiz !== null && typeof h.quiz !== 'object') h.quiz = null;  // { house, scores, at, chatLength }
    if (h.plan !== null && typeof h.plan !== 'object') h.plan = null;  // Hogsmeade plan: { trip, places, with, note, at, chatLength }
    if (!h.asks || typeof h.asks !== 'object') h.asks = {};            // dance id -> { who, note, at, chatLength }
    if (!h.outfits || typeof h.outfits !== 'object') h.outfits = {};   // dance id -> { text, color, at, chatLength }
    if (!Array.isArray(h.sentLetters)) h.sentLetters = [];             // { id, to, text, anonymous, seal, at, chatLength }
    if (!h.guesses || typeof h.guesses !== 'object') h.guesses = {};   // letter id -> guessed name
    if (!Array.isArray(h.gossip)) h.gossip = [];                       // house gossip from the phone: { id, text, about, source, heat, at }
    return h;
}

export function chatMessages() {
    try { return SillyTavern.getContext()?.chat || []; } catch { return []; }
}
export function storyName(fallback = 'You') {
    try { return SillyTavern.getContext()?.name1 || fallback; } catch { return fallback; }
}

/** Everything the story has established so far, rebuilt from the chat. */
export function hogState() {
    const store = hogStore();
    const chat = chatMessages();
    const s = {
        house: store.house, sortedBy: '',
        points: Object.fromEntries(HOUSES.map((h) => [h, 0])), pointLog: [],
        events: new Map(), spells: new Map(), potions: new Map(), ingredients: new Map(),
        brews: [], invites: new Map(), chat: [], gossip: [], keys: [],
        classes: new Map(), homework: new Map(), grades: [], clubNews: [],
        trips: new Map(), visits: [], permission: '', dances: new Map(), letters: [],
        clubs: new Map(DEFAULT_CLUBS.map((c) => [c.id, { ...c, news: [], joined: false }])),
    };
    for (const c of store.myClubs) if (!s.clubs.has(c.id)) s.clubs.set(c.id, { ...c, news: [], joined: !!c.founded, mine: true });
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
            apply(s, kind, j, key, i);
        }
    }
    if (!s.house && s.sortedBy) s.house = s.sortedBy;
    // Player's own house chat messages and the replies the phone generated for them.
    const storyChat = s.chat;
    s.chat = [...storyChat, ...store.chat.filter((c) => !c.key)].sort((a, b) => (a.at || 0) - (b.at || 0));
    for (const inv of s.invites.values()) {
        const a = store.answers[inv.id];
        if (a) Object.assign(inv, { status: a.status, note: a.note || '', answeredAt: a.at });
    }
    for (const hw of s.homework.values()) if (store.homeworkDone[hw.id]) hw.done = true;
    for (const [id, c] of Object.entries(store.clubs)) {
        const club = s.clubs.get(id);
        if (club && (club.storyAt === undefined || (c.chatLength ?? 0) > club.storyAt)) club.joined = !!c.joined;
    }
    return s;
}

function apply(s, kind, j, key, index) {
    const at = index;
    if (kind === 'sorted') {
        const house = canonicalHouse(j.house);
        if (house && (!j.who || norm(j.who) === norm(storyName()) || norm(j.who) === 'user' || norm(j.who) === '{{user}}')) s.sortedBy = house;
        return;
    }
    if (kind === 'points') {
        const house = canonicalHouse(j.house);
        const amount = Math.trunc(Number(j.amount));
        if (!house || !Number.isFinite(amount) || !amount || Math.abs(amount) > 1000) return;
        s.points[house] += amount;
        s.pointLog.push({ key, house, amount, by: str(j.by, 80), reason: str(j.reason, 240), student: str(j.student, 80), index: at });
        return;
    }
    if (kind === 'score') {
        const event = str(j.event, 120);
        if (!event) return;
        const id = norm(event);
        const ev = s.events.get(id) || { name: event, kind: str(j.kind, 40) || 'Tournament', scores: {}, notes: [], status: 'ongoing', winner: '', index: at };
        const who = canonicalHouse(j.house) || str(j.team || j.house, 60);
        const score = Number(j.score);
        if (who && Number.isFinite(score)) ev.scores[who] = j.add ? (ev.scores[who] || 0) + score : score;
        if (str(j.note)) ev.notes.push(str(j.note, 240));
        if (/^(final|finished|done|over|ended)$/i.test(str(j.status))) ev.status = 'finished';
        if (str(j.winner)) { ev.winner = canonicalHouse(j.winner) || str(j.winner, 60); ev.status = 'finished'; }
        if (str(j.kind)) ev.kind = str(j.kind, 40);
        ev.index = at;
        s.events.set(id, ev);
        return;
    }
    if (kind === 'spell') {
        const name = str(j.name, 80);
        if (!name) return;
        const id = norm(name);
        const sp = s.spells.get(id) || { name, incantation: '', effect: '', type: '', status: 'learned', teacher: '', movement: '', notes: [], casts: 0, firstAt: at, key };
        for (const f of ['incantation', 'effect', 'type', 'teacher', 'movement']) if (str(j[f])) sp[f] = str(j[f], 240);
        if (str(j.from) && !sp.teacher) sp.teacher = str(j.from, 80);
        const st = norm(j.status);
        if (SPELL_STATUS.includes(st)) sp.status = st;
        if (j.cast) {
            sp.casts += 1;
            if (sp.status === 'heard of') sp.status = 'learning';
            const r = norm(j.result);
            if (r) sp.lastResult = r;
        }
        if (str(j.note)) sp.notes.push(str(j.note, 240));
        sp.lastAt = at;
        s.spells.set(id, sp);
        return;
    }
    if (kind === 'potion') {
        const name = str(j.name, 80);
        if (!name) return;
        const id = norm(name);
        const p = s.potions.get(id) || { name, effect: '', ingredients: [], steps: '', difficulty: '', teacher: '', brews: 0, best: '', notes: [], firstAt: at };
        if (str(j.effect)) p.effect = str(j.effect, 240);
        if (Array.isArray(j.ingredients) && j.ingredients.length) p.ingredients = j.ingredients.map((x) => str(x, 60)).filter(Boolean).slice(0, 20);
        if (str(j.steps)) p.steps = str(j.steps, 800);
        if (str(j.difficulty)) p.difficulty = str(j.difficulty, 40);
        if (str(j.teacher || j.from)) p.teacher = str(j.teacher || j.from, 80);
        const result = norm(j.result || j.status);
        if (j.brewed || ['success', 'perfect', 'good', 'passable', 'poor', 'failed', 'disaster', 'exploded', 'brewed'].includes(result)) {
            p.brews += 1;
            const brew = { potion: name, result: result || 'brewed', note: str(j.note, 240), quality: str(j.quality, 60), index: at };
            s.brews.push(brew);
            p.last = brew;
        } else if (str(j.note)) p.notes.push(str(j.note, 240));
        s.potions.set(id, p);
        return;
    }
    if (kind === 'ingredient') {
        const name = str(j.name, 60);
        const qty = Number(j.qty ?? j.amount ?? 1);
        if (!name || !Number.isFinite(qty)) return;
        const id = norm(name);
        const ing = s.ingredients.get(id) || { name, qty: 0 };
        ing.qty = Math.max(0, ing.qty + qty);
        if (str(j.note)) ing.note = str(j.note, 160);
        s.ingredients.set(id, ing);
        return;
    }
    if (kind === 'invite') {
        const from = str(j.from, 80);
        const event = str(j.event || j.what, 120);
        if (!from || !event) return;
        const id = 'inv' + hash32(norm(from) + '|' + norm(event));
        if (j.cancelled || /^cancel/i.test(str(j.status))) {
            const old = s.invites.get(id);
            if (old) old.cancelled = true;
            return;
        }
        s.invites.set(id, { id, from, event, when: str(j.when, 80), where: str(j.where, 80), text: str(j.text, 500), dress: str(j.dress, 120), status: 'pending', index: at, key });
        return;
    }
    if (kind === 'class') {
        const subject = str(j.subject || j.name, 60);
        const day = canonicalDay(j.day);
        if (!subject || !day) return;
        const id = norm(subject) + '|' + day + '|' + str(j.time, 20);
        if (j.cancelled || /^cancel/i.test(str(j.status))) { s.classes.delete(id); return; }
        s.classes.set(id, { subject, day, time: str(j.time, 20), end: str(j.end, 20), room: str(j.room, 60), teacher: str(j.teacher, 60), with: str(j.with, 60), story: true });
        return;
    }
    if (kind === 'homework') {
        const subject = str(j.subject, 60);
        const task = str(j.task || j.text, 300);
        if (!subject || !task) return;
        const id = 'hw' + hash32(norm(subject) + '|' + norm(task));
        const old = s.homework.get(id);
        const hw = old || { id, subject, task, due: '', from: '', done: false, index: at, key };
        if (str(j.due)) hw.due = str(j.due, 60);
        if (str(j.from || j.teacher)) hw.from = str(j.from || j.teacher, 60);
        if (j.done || /^(done|handed in|submitted|finished)$/i.test(str(j.status))) hw.done = true;
        if (j.cancelled) { s.homework.delete(id); return; }
        s.homework.set(id, hw);
        return;
    }
    if (kind === 'grade') {
        const subject = str(j.subject, 60);
        const grade = canonicalGrade(j.grade);
        if (!subject || !grade) return;
        s.grades.push({ key, subject, grade, for: str(j.for || j.task, 160), by: str(j.by || j.teacher, 60), note: str(j.note, 240), index: at });
        return;
    }
    if (kind === 'club') {
        const name = str(j.name || j.club, 60);
        if (!name) return;
        const id = clubId(name);
        const def = DEFAULT_CLUBS.find((c) => c.id === id);
        const club = s.clubs.get(id) || { ...(def || { id, name, icon: 'fa-people-group', desc: '' }), news: [], joined: false, story: true };
        if (str(j.desc)) club.desc = str(j.desc, 200);
        if (str(j.leader)) club.leader = str(j.leader, 60);
        if (str(j.meets)) club.meets = str(j.meets, 80);
        const ev = norm(j.event || j.status);
        if (ev === 'joined' || ev === 'left') { club.joined = ev === 'joined'; club.storyAt = at; }
        const line = str(j.text, 300);
        if (line || ['meeting', 'news', 'event'].includes(ev)) {
            const item = { club: club.name, event: ev || 'news', text: line, when: str(j.when, 60), where: str(j.where, 60), index: at };
            club.news.push(item);
            s.clubNews.push(item);
        }
        s.clubs.set(id, club);
        return;
    }
    if (kind === 'hogsmeade') {
        const perm = norm(j.permission);
        if (perm) s.permission = /^(signed|yes|ok|granted|true)/.test(perm) ? 'signed' : 'missing';
        const place = str(j.place, 60);
        if (place) {
            s.visits.push({ key, place, with: str(j.with, 80), note: str(j.note || j.text, 240), index: at });
            return;
        }
        const trip = str(j.trip || j.event, 80) || (str(j.when) ? 'Hogsmeade weekend' : '');
        if (!trip) return;
        const id = 'trip' + hash32(norm(trip));
        if (j.cancelled || /^cancel/i.test(str(j.status))) { const t = s.trips.get(id); if (t) t.cancelled = true; return; }
        const t = s.trips.get(id) || { id, name: trip, when: '', note: '', index: at };
        if (str(j.when)) t.when = str(j.when, 80);
        if (str(j.note || j.text)) t.note = str(j.note || j.text, 240);
        t.cancelled = false;
        t.index = at;
        s.trips.set(id, t);
        return;
    }
    if (kind === 'dance') {
        const event = str(j.event || j.name, 80);
        if (!event) return;
        const id = danceId(event);
        const d = s.dances.get(id) || { id, event, when: '', where: '', dress: '', theme: '', date: '', answer: null, card: [], notes: [], index: at };
        for (const f of ['when', 'where', 'dress', 'theme']) if (str(j[f])) d[f] = str(j[f], 120);
        if (str(j.date)) d.date = str(j.date, 60);
        const ans = norm(j.answer);
        if (str(j.who) && ans) {
            d.answer = { who: str(j.who, 60), yes: /^(yes|accepted|accept|sure|y)/.test(ans), text: str(j.text, 300), index: at };
            if (d.answer.yes) d.date = d.answer.who;
        }
        if (str(j.partner)) d.card.push({ partner: str(j.partner, 60), dance: str(j.dance, 60), note: str(j.note, 160) });
        else if (str(j.note)) d.notes.push(str(j.note, 240));
        if (j.cancelled) d.cancelled = true;
        s.dances.set(id, d);
        return;
    }
    if (kind === 'letter') {
        const text = str(j.text, 2000);
        if (!text) return;
        const from = str(j.from, 60);
        const anonymous = j.signed === false || !from || /admirer|anonymous|unsigned|unknown/i.test(from);
        s.letters.push({ id: 'ltr' + hash32(text + '|' + from) + '_' + at, from: anonymous ? '' : from, anonymous, text, seal: str(j.seal, 20), scent: str(j.scent, 60), index: at, key });
        return;
    }
    if (kind === 'gossip') {
        const t = str(j.text, 300);
        if (!t) return;
        s.gossip.push({ id: key, text: t, about: str(j.about, 80), source: str(j.from || j.source, 80), heat: Math.max(1, Math.min(3, Math.trunc(Number(j.heat)) || 2)), index: at, story: true, at: Date.parse(chatMessages()[index]?.send_date || '') || index });
        return;
    }
    if (kind === 'housechat') {
        const from = str(j.from, 80);
        const t = str(j.text, 600);
        if (!from || !t) return;
        s.chat.push({ id: key, key, from, text: t, mine: false, at: Date.parse(chatMessages()[index]?.send_date || '') || index });
    }
}

export const spellList = (s) => [...s.spells.values()].sort((a, b) => SPELL_STATUS.indexOf(b.status) - SPELL_STATUS.indexOf(a.status) || a.name.localeCompare(b.name));
export const potionList = (s) => [...s.potions.values()].sort((a, b) => a.name.localeCompare(b.name));
export const inviteList = (s) => [...s.invites.values()].filter((i) => !i.cancelled).sort((a, b) => b.index - a.index);
export const homeworkList = (s) => [...s.homework.values()].sort((a, b) => Number(a.done) - Number(b.done) || b.index - a.index);
export const clubList = (s) => [...s.clubs.values()].sort((a, b) => Number(b.joined) - Number(a.joined) || a.name.localeCompare(b.name));

// ---------- school: timetable, grades, clubs, sorting quiz ----------
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export function canonicalDay(v) {
    const n = norm(v);
    return n ? DAYS.find((d) => d.toLowerCase().startsWith(n.slice(0, 3))) || '' : '';
}
/** Wizarding exam grades, best first, with points for averaging. */
export const GRADES = [
    { g: 'O', name: 'Outstanding', pts: 6, pass: true }, { g: 'E', name: 'Exceeds Expectations', pts: 5, pass: true },
    { g: 'A', name: 'Acceptable', pts: 4, pass: true }, { g: 'P', name: 'Poor', pts: 3, pass: false },
    { g: 'D', name: 'Dreadful', pts: 2, pass: false }, { g: 'T', name: 'Troll', pts: 1, pass: false },
];
export function canonicalGrade(v) {
    const t = str(String(v ?? ''), 40);
    if (!t) return '';
    const exact = GRADES.find((x) => x.g === t.toUpperCase());
    if (exact) return exact.g;
    const n = t.toLowerCase();
    return GRADES.find((x) => x.name.toLowerCase().startsWith(n) || n.startsWith(x.name.toLowerCase().split(' ')[0]))?.g || '';
}
export const gradeInfo = (g) => GRADES.find((x) => x.g === g);
export function gradeFromPoints(pts) {
    return GRADES.reduce((best, x) => (Math.abs(x.pts - pts) < Math.abs(best.pts - pts) ? x : best), GRADES[0]).g;
}
/** Grades per subject with a rounded average. */
export function reportCard(s) {
    const subjects = new Map();
    for (const gr of s.grades) {
        const id = norm(gr.subject);
        const sub = subjects.get(id) || { subject: gr.subject, grades: [], teacher: '' };
        sub.grades.push(gr);
        if (gr.by) sub.teacher = gr.by;
        subjects.set(id, sub);
    }
    const list = [...subjects.values()].map((sub) => {
        const avg = sub.grades.reduce((n, x) => n + gradeInfo(x.grade).pts, 0) / sub.grades.length;
        return { ...sub, avg, grade: gradeFromPoints(avg), latest: sub.grades[sub.grades.length - 1] };
    }).sort((a, b) => a.subject.localeCompare(b.subject));
    const all = s.grades.length ? s.grades.reduce((n, x) => n + gradeInfo(x.grade).pts, 0) / s.grades.length : 0;
    return { subjects: list, overall: all ? gradeFromPoints(all) : '' };
}

export const clubId = (name) => 'club-' + norm(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const DEFAULT_CLUBS = [
    { name: 'Duelling Club', icon: 'fa-wand-sparkles', desc: 'Practice duels, shield charms and disarming, under a teacher’s eye.', meets: 'Thursday evenings, Great Hall' },
    { name: 'Gobstones Club', icon: 'fa-circle-dot', desc: 'The old wizarding marbles game, where losing points squirt foul liquid at you.', meets: 'Wednesday after dinner' },
    { name: 'Charms Club', icon: 'fa-wand-magic-sparkles', desc: 'Extra charm work beyond the syllabus, from cheering charms to tricky illusions.', meets: 'Tuesday after classes' },
    { name: 'School Choir', icon: 'fa-music', desc: 'Sings at feasts and festivities, sometimes with rather loud toads.', meets: 'Monday evenings' },
    { name: 'Astronomy Society', icon: 'fa-moon', desc: 'Late nights on the tallest tower, mapping stars and planets.', meets: 'Clear Friday nights, Astronomy Tower' },
    { name: 'Herbology Club', icon: 'fa-seedling', desc: 'Tends the rarest plants in the greenhouses. Earmuffs provided.', meets: 'Saturday mornings, Greenhouse 3' },
    { name: 'Magical Creatures Club', icon: 'fa-paw', desc: 'Care and study of beasts, from flobberworms to the occasional hippogriff.', meets: 'Sunday afternoons by the forest' },
    { name: 'Wizard Chess Club', icon: 'fa-chess-knight', desc: 'Matches with pieces that argue back and smash each other to bits.', meets: 'Wednesday, library alcove' },
    { name: 'Art & Moving Portraits', icon: 'fa-palette', desc: 'Painting, sketching and coaxing your portraits to move.', meets: 'Thursday afternoons' },
    { name: 'House Quidditch Team', icon: 'fa-broom', desc: 'Tryouts each autumn; practices in all weathers.', meets: 'Practice times set by the captain' },
].map((c) => ({ ...c, id: clubId(c.name) }));

// ---------- Hogsmeade, dances, love letters ----------
export const danceId = (name) => 'dance-' + norm(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const HOGSMEADE_PLACES = [
    { name: 'The Three Broomsticks', icon: 'fa-beer-mug-empty', desc: 'Warm, crowded pub. Butterbeer by the fire.' },
    { name: 'Honeydukes', icon: 'fa-candy-cane', desc: 'Sweet shop stacked to the ceiling.' },
    { name: 'Zonko’s Joke Shop', icon: 'fa-face-grin-squint-tears', desc: 'Dungbombs, fanged frisbees and trick wands.' },
    { name: 'Madam Puddifoot’s', icon: 'fa-mug-saucer', desc: 'Tiny tea shop full of frills. Popular with couples.' },
    { name: 'The Hog’s Head', icon: 'fa-skull-crossbones', desc: 'Dingy inn for those who don’t want to be overheard.' },
    { name: 'Scrivenshaft’s Quill Shop', icon: 'fa-feather-pointed', desc: 'Quills, inks and fine parchment.' },
    { name: 'Dervish and Banges', icon: 'fa-gears', desc: 'Magical instruments, repairs and gadgets.' },
    { name: 'Gladrags Wizardwear', icon: 'fa-shirt', desc: 'Robes, hats and very odd socks.' },
    { name: 'Hogsmeade Post Office', icon: 'fa-dove', desc: 'Hundreds of owls, colour-coded by speed.' },
    { name: 'The Shrieking Shack', icon: 'fa-house-crack', desc: 'Said to be the most haunted building in Britain.' },
];
export const tripList = (s) => [...s.trips.values()].filter((t) => !t.cancelled).sort((a, b) => b.index - a.index);
export const danceList = (s) => [...s.dances.values()].filter((d) => !d.cancelled).sort((a, b) => b.index - a.index);
/** Your date for a dance: the story's word, else an accepted invitation to an event with the same name. */
export function danceDate(s, d) {
    if (d.date) return d.date;
    const inv = inviteList(s).find((i) => i.status === 'accepted' && danceId(i.event) === d.id);
    return inv ? inv.from : '';
}
export function savePlan(plan) {
    hogStore().plan = plan ? { ...plan, at: Date.now(), chatLength: chatMessages().length } : null;
    saveMeta();
}
export function askToDance(id, who, note) {
    hogStore().asks[id] = { who: str(who, 60), note: str(note, 300), at: Date.now(), chatLength: chatMessages().length };
    saveMeta();
}
export function cancelAsk(id) { delete hogStore().asks[id]; saveMeta(); }
export function saveOutfit(id, text, color) {
    hogStore().outfits[id] = { text: str(text, 400), color: str(color, 20), at: Date.now(), chatLength: chatMessages().length };
    saveMeta();
}
export function sendLetter(to, text, anonymous, seal) {
    const store = hogStore();
    const letter = { id: 'sent' + Date.now().toString(36), to: str(to, 60), text: str(text, 2000), anonymous: !!anonymous, seal: str(seal, 20), at: Date.now(), chatLength: chatMessages().length };
    store.sentLetters.push(letter);
    if (store.sentLetters.length > 100) store.sentLetters.splice(0, store.sentLetters.length - 100);
    saveMeta();
    return letter;
}
export function guessAdmirer(id, name) {
    const store = hogStore();
    if (str(name)) store.guesses[id] = str(name, 60); else delete store.guesses[id];
    saveMeta();
}

export function setClubJoined(id, joined) {
    hogStore().clubs[id] = { joined: !!joined, at: Date.now(), chatLength: chatMessages().length };
    saveMeta();
}
export function setHomeworkDone(id, done) {
    const store = hogStore();
    if (done) store.homeworkDone[id] = { at: Date.now(), chatLength: chatMessages().length };
    else delete store.homeworkDone[id];
    saveMeta();
}

/** The week: the generated timetable, with classes the story set taking their place. */
export function timetable(s) {
    const slots = hogStore().timetable.map((x) => ({ ...x }));
    for (const c of s.classes.values()) {
        const i = slots.findIndex((x) => x.day === c.day && x.time === c.time);
        if (i >= 0) slots[i] = c; else slots.push(c);
    }
    const minutes = (t) => { const m = /(\d{1,2})[:.](\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : 9999; };
    return slots.sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || minutes(a.time) - minutes(b.time));
}

/** Ask the model for a weekly timetable that fits the story. */
/** A lesson added or changed by hand in the Class Schedule. */
export function saveLesson(slot, oldKey = '') {
    const store = hogStore();
    const x = { day: canonicalDay(slot.day), time: str(slot.time, 20), end: str(slot.end, 20), subject: str(slot.subject, 60), room: str(slot.room, 60), teacher: str(slot.teacher, 60), with: str(slot.with, 60) };
    if (!x.day || !x.subject) throw new Error('Pick a day and a subject.');
    store.timetable = store.timetable.filter((t) => `${t.day}|${t.time}` !== oldKey && `${t.day}|${t.time}` !== `${x.day}|${x.time}`);
    store.timetable.push(x); saveMeta(); return x;
}
export function removeLesson(key) { const store = hogStore(); store.timetable = store.timetable.filter((t) => `${t.day}|${t.time}` !== key); saveMeta(); }

/** Clubs you start yourself, or that the AI finds in your story. */
export function addMyClub(c, founded = false) {
    const store = hogStore(), name = str(c.name, 60); if (!name) throw new Error('Name the club.');
    const id = clubId(name);
    if (DEFAULT_CLUBS.some((d) => d.id === id) || store.myClubs.some((d) => d.id === id)) return null;
    const club = { id, name, icon: str(c.icon, 40) || 'fa-people-group', desc: str(c.desc, 200), meets: str(c.meets, 80), where: str(c.where, 60), leader: str(c.leader, 60) || (founded ? storyName() : ''), founded: !!founded };
    store.myClubs.push(club);
    if (founded) store.clubs[id] = { joined: true, at: Date.now(), chatLength: chatMessages().length };
    saveMeta(); return club;
}
export function updateMyClub(id, patch) { const c = hogStore().myClubs.find((x) => x.id === id); if (!c) return null; for (const k of ['meets', 'where', 'desc']) if (patch[k] !== undefined) c[k] = str(patch[k], k === 'desc' ? 200 : 80); saveMeta(); return c; }
export function removeMyClub(id) { const store = hogStore(); store.myClubs = store.myClubs.filter((x) => x.id !== id); delete store.clubs[id]; saveMeta(); }
export function noteClubTrip(id) { const store = hogStore(); store.clubTrips.push({ id, at: Date.now() }); store.clubTrips = store.clubTrips.slice(-40); saveMeta(); }
export async function findStoryClubs() {
    const s = hogState(), me = storyName();
    const have = [...s.clubs.values()].map((c) => c.name);
    const prompt = `List the school clubs and societies that ${me}${s.house ? ' (' + s.house + ')' : ''} could join at a school of witchcraft and wizardry in this roleplay: any mentioned in the story first, then 3-5 more that fit the story, the people in it and ${me}'s interests. For each give when it meets, where (a real place in the castle or grounds), who runs it (a teacher or student from the story where possible) and one line about it.
Clubs already listed (do not repeat): ${have.join(', ')}
RECENT STORY:
${recentStory(12) || '(the story has just started)'}
Return JSON only: {"clubs":[{"name":"","desc":"","meets":"Thursday after dinner","where":"","leader":"","icon":"fa-people-group"}]}`;
    const obj = parseJsonObject(await generateRaw({ prompt, responseLength: 1200 }));
    let n = 0;
    for (const c of (Array.isArray(obj?.clubs) ? obj.clubs : []).slice(0, 8)) { try { if (addMyClub({ ...c, icon: /^fa-[a-z0-9-]+$/.test(c?.icon || '') ? c.icon : 'fa-people-group' })) n++; } catch { /* skip */ } }
    return n;
}

export async function generateTimetable(year) {
    const s = hogState();
    const me = storyName();
    const known = [...s.classes.values()].map((c) => `${c.day} ${c.time} ${c.subject}${c.teacher ? ' with ' + c.teacher : ''}`).join('; ');
    const prompt = `Write the weekly class timetable for ${me}, a year ${year} student${s.house ? ' in ' + s.house : ''} at a school of witchcraft and wizardry, in an ongoing roleplay.
Use subjects fitting that year (core: Charms, Transfiguration, Potions, Defence Against the Dark Arts, Herbology, Astronomy, History of Magic; from year 3 add two electives such as Care of Magical Creatures, Divination, Arithmancy, Ancient Runes, Muggle Studies).
Use the teachers, rooms and classmates from the story where known, otherwise invent plausible ones. Classes with another house are shared.
${known ? 'Classes already fixed in the story (keep them): ' + known + '\n' : ''}
RECENT STORY:
${recentStory(10) || '(the story has just started)'}

Monday to Friday, 3-5 lessons a day between 9:00 and 17:00, Astronomy at night once a week.
Return JSON only: {"slots":[{"day":"Monday","time":"9:00","end":"10:30","subject":"Potions","room":"Dungeons","teacher":"Professor Name","with":"Slytherin"}]}`;
    const raw = await generateRaw({ prompt, responseLength: 1600 });
    const obj = parseJsonObject(raw);
    const slots = (Array.isArray(obj?.slots) ? obj.slots : []).map((x) => ({
        day: canonicalDay(x?.day), time: str(x?.time, 20), end: str(x?.end, 20), subject: str(x?.subject, 60),
        room: str(x?.room, 60), teacher: str(x?.teacher, 60), with: str(x?.with, 60),
    })).filter((x) => x.day && x.subject).slice(0, 40);
    if (!slots.length) throw new Error('The timetable came back empty. Try again.');
    const store = hogStore();
    store.timetable = slots;
    store.year = year;
    saveMeta();
    return slots.length;
}

// Sorting quiz: each answer leans towards one house. Order of answers is shuffled per question.
export const SORTING_QUIZ = [
    { q: 'A door in the castle you have never seen before is slightly open. You…', a: [
        ['Push it open and walk straight in.', 'Gryffindor'], ['Fetch a friend first, so neither of you goes alone.', 'Hufflepuff'],
        ['Study the carvings on it for clues about where it leads.', 'Ravenclaw'], ['Remember where it is. It might be useful later.', 'Slytherin']] },
    { q: 'Which would you most like to be remembered for?', a: [
        ['Standing up when nobody else would.', 'Gryffindor'], ['Being someone people could always count on.', 'Hufflepuff'],
        ['An idea that changed how people think.', 'Ravenclaw'], ['Building something that outlasts you.', 'Slytherin']] },
    { q: 'You find a purse of Galleons in an empty corridor.', a: [
        ['Hand it in at once, loudly, so the owner hears.', 'Gryffindor'], ['Ask around until you find whose it is.', 'Hufflepuff'],
        ['Work out the owner from what is inside it.', 'Ravenclaw'], ['Return it, and make sure they know they owe you.', 'Slytherin']] },
    { q: 'Pick a subject to be brilliant at.', a: [
        ['Defence Against the Dark Arts', 'Gryffindor'], ['Herbology', 'Hufflepuff'], ['Charms', 'Ravenclaw'], ['Potions', 'Slytherin']] },
    { q: 'A friend is about to fail an exam you have already passed.', a: [
        ['Tell the professor the test was unfair to them.', 'Gryffindor'], ['Spend every evening studying with them.', 'Hufflepuff'],
        ['Write them the clearest revision notes they have ever seen.', 'Ravenclaw'], ['Find out what will be on the paper.', 'Slytherin']] },
    { q: 'What scares you most?', a: [
        ['Being called a coward.', 'Gryffindor'], ['Being left out or forgotten.', 'Hufflepuff'],
        ['Being thought stupid.', 'Ravenclaw'], ['Being ordinary.', 'Slytherin']] },
    { q: 'Choose a creature to keep.', a: [
        ['A hippogriff that has to earn your trust.', 'Gryffindor'], ['A loyal old dog that follows you everywhere.', 'Hufflepuff'],
        ['An owl that seems to know things.', 'Ravenclaw'], ['A sleek snake that only you can handle.', 'Slytherin']] },
    { q: 'The night before a big match, you are…', a: [
        ['Out on the pitch, flying one more lap in the dark.', 'Gryffindor'], ['Making sure everyone on the team has eaten.', 'Hufflepuff'],
        ['Reading up on the other team’s tactics.', 'Ravenclaw'], ['Working out the other team’s weak spot.', 'Slytherin']] },
    { q: 'Pick a smell from the Amortentia cauldron.', a: [
        ['Woodsmoke and rain on a broom handle.', 'Gryffindor'], ['Fresh bread and warm earth.', 'Hufflepuff'],
        ['Old books and new parchment.', 'Ravenclaw'], ['The sea, and expensive candles.', 'Slytherin']] },
    { q: 'Someone has broken a school rule that hurts nobody. You…', a: [
        ['Probably joined in.', 'Gryffindor'], ['Worry they will get caught, and cover for them.', 'Hufflepuff'],
        ['Wonder why the rule exists at all.', 'Ravenclaw'], ['Keep it to yourself, in case you need a favour.', 'Slytherin']] },
];
export function scoreSorting(answers) {
    const scores = Object.fromEntries(HOUSES.map((h) => [h, 0]));
    answers.forEach((house) => { if (scores[house] !== undefined) scores[house] += 1; });
    const best = Math.max(...Object.values(scores));
    // Ties go to the house of the latest answer among the tied ones, like a hat having the last word.
    const tied = HOUSES.filter((h) => scores[h] === best);
    const house = [...answers].reverse().find((h) => tied.includes(h)) || tied[0];
    return { house, scores };
}
export function saveSortingResult(result) {
    hogStore().quiz = { ...result, at: Date.now(), chatLength: chatMessages().length };
    saveMeta();
}

export const standings = (s) => HOUSES.map((h) => ({ house: h, points: s.points[h] })).sort((a, b) => b.points - a.points);

// ---------- what the player does in the phone ----------
export function setHouse(house) {
    hogStore().house = canonicalHouse(house);
    saveMeta();
}
export function answerInvite(id, status, note = '') {
    const store = hogStore();
    store.answers[id] = { status, note: str(note, 300), at: Date.now(), chatLength: chatMessages().length };
    saveMeta();
}

/** Housemates who have spoken in the story or the house chat. */
export function houseMembers(s = hogState()) {
    const me = norm(storyName());
    return [...new Set(s.chat.filter((c) => !c.mine && norm(c.from) !== me).map((c) => c.from))].slice(0, 12);
}

export function parseJsonObject(text) {
    const t = String(text || '');
    const start = t.indexOf('{');
    const end = t.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    return safeJson(t.slice(start, end + 1));
}

export function recentStory(max = 14) {
    const chat = chatMessages();
    const lines = [];
    for (let i = chat.length - 1; i >= 0 && lines.length < max; i--) {
        const m = chat[i];
        if (!m || m.is_system) continue;
        const t = stripThink(String(m.mes || '')).replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        if (t) lines.unshift(`${m.is_user ? storyName() : (m.name || 'Narrator')}: ${t.slice(0, 600)}`);
    }
    return lines.join('\n');
}

/** Send a message to the house group chat and get housemates' replies. */
export async function sendHouseChat(text) {
    const store = hogStore();
    const s = hogState();
    const me = storyName();
    const house = s.house;
    if (!house) throw new Error('Pick your house first.');
    const mine = { id: 'hc' + Date.now().toString(36), from: me, text: str(text, 600), mine: true, at: Date.now() };
    store.chat.push(mine);
    saveMeta();
    const history = s.chat.concat(mine).slice(-30).map((c) => `${c.from}: ${c.text}`).join('\n');
    const members = houseMembers(s);
    const prompt = `You are writing the ${house} house group chat on a magical-school phone in an ongoing roleplay. ${me} is a ${house} student.
Known housemates: ${members.length ? members.join(', ') : 'none yet; use characters from the story who are in ' + house + ', or invent plausible fellow ' + house + ' students'}.
Stay consistent with the story so far. Housemates only know what they could plausibly know; private scenes stay private.

RECENT STORY:
${recentStory() || '(the story has just started)'}

HOUSE CHAT SO FAR:
${history}

Write 1-3 short, natural replies from housemates to ${me}'s latest message. Never write for ${me}. Casual texting style, no narration.
Return JSON only: {"replies":[{"from":"Housemate name","text":"message"}]}`;
    const raw = await generateRaw({ prompt, responseLength: 600 });
    const obj = parseJsonObject(raw);
    const replies = Array.isArray(obj?.replies) ? obj.replies : [];
    let n = 0;
    for (const r of replies.slice(0, 4)) {
        const from = str(r?.from, 80);
        const t = str(r?.text, 600);
        if (!from || !t || norm(from) === norm(me)) continue;
        store.chat.push({ id: 'hc' + Date.now().toString(36) + n, from, text: t, mine: false, at: Date.now() + n });
        n++;
    }
    if (store.chat.length > 300) store.chat.splice(0, store.chat.length - 300);
    saveMeta();
    if (!n) throw new Error('No one replied. Try again.');
    return n;
}

// ---------- house gossip ----------
/** All gossip: overheard in the story plus what the phone's gossip mill brought in, newest first. */
export function gossipList(s = hogState()) {
    const store = hogStore();
    return s.gossip.concat(store.gossip).sort((a, b) => (b.at || 0) - (a.at || 0));
}
export async function generateGossip() {
    const store = hogStore();
    const s = hogState();
    const me = storyName();
    const house = s.house;
    if (!house) throw new Error('Pick your house first.');
    const members = houseMembers(s);
    const known = gossipList(s).slice(0, 12).map((g) => '- ' + g.text).join('\n');
    const prompt = `You are the ${house} common-room gossip mill on a magical-school phone in an ongoing roleplay. ${me} is a ${house} student.
Known housemates: ${members.length ? members.join(', ') : 'use characters from the story, or invent plausible ' + house + ' students'}.
Write 3-4 fresh rumours going around ${house} right now: who fancies whom, who was seen sneaking out, feuds, exam scandals, Quidditch drama, secrets about professors. Base them on the story where you can; some can be wrong or exaggerated, like real gossip. Never reveal private scenes nobody could know about. Never invent facts about ${me}'s own choices, but people may gossip about ${me}.

RECENT STORY:
${recentStory() || '(the story has just started)'}
${known ? '\nALREADY GOING AROUND (do not repeat):\n' + known : ''}

Return JSON only: {"rumours":[{"text":"the rumour, one or two sentences","about":"who it is about","source":"who is spreading it, or 'anonymous'","heat":1}]} where heat is 1 (mild) to 3 (scandalous).`;
    const raw = await generateRaw({ prompt, responseLength: 700 });
    const obj = parseJsonObject(raw);
    const list = Array.isArray(obj?.rumours) ? obj.rumours : Array.isArray(obj?.rumors) ? obj.rumors : [];
    let n = 0;
    for (const r of list.slice(0, 5)) {
        const text = str(r?.text, 300);
        if (!text) continue;
        store.gossip.push({ id: 'gs' + Date.now().toString(36) + n, text, about: str(r?.about, 80), source: str(r?.source, 80), heat: Math.max(1, Math.min(3, Math.trunc(Number(r?.heat)) || 2)), at: Date.now() + n, chatLength: chatMessages().length });
        n++;
    }
    if (store.gossip.length > 60) store.gossip.splice(0, store.gossip.length - 60);
    saveMeta();
    if (!n) throw new Error('The common room is quiet. Try again.');
    return n;
}
export function deleteGossip(id) {
    const store = hogStore();
    const i = store.gossip.findIndex((g) => g.id === id);
    if (i >= 0) { store.gossip.splice(i, 1); saveMeta(); }
}

/** House statistics for the player's house, from points, tournaments and chat. */
export function houseStats(s = hogState()) {
    const house = s.house;
    const rows = standings(s);
    const rank = rows.findIndex((r) => r.house === house) + 1;
    const log = s.pointLog.filter((p) => p.house === house);
    const me = norm(storyName());
    const earners = new Map();
    for (const p of log) if (p.student) earners.set(p.student, (earners.get(p.student) || 0) + p.amount);
    const finished = [...s.events.values()].filter((e) => e.status === 'finished' && e.scores[house] !== undefined);
    const wins = finished.filter((e) => (e.winner ? e.winner === house : Math.max(...Object.values(e.scores)) === e.scores[house])).length;
    const best = log.reduce((m, p) => (!m || p.amount > m.amount ? p : m), null);
    const worst = log.reduce((m, p) => (!m || p.amount < m.amount ? p : m), null);
    return {
        rank, total: s.points[house] || 0,
        gap: rank > 1 ? rows[0].points - (s.points[house] || 0) : (rows[1] ? (s.points[house] || 0) - rows[1].points : 0),
        gained: log.filter((p) => p.amount > 0).reduce((n, p) => n + p.amount, 0),
        lost: log.filter((p) => p.amount < 0).reduce((n, p) => n - p.amount, 0),
        mine: log.filter((p) => norm(p.student) === me).reduce((n, p) => n + p.amount, 0),
        best: best && best.amount > 0 ? best : null, worst: worst && worst.amount < 0 ? worst : null,
        earners: [...earners.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5),
        played: finished.length, wins,
        housemates: houseMembers(s).length,
        messages: s.chat.length,
    };
}

// ---------- notifications for new story events ----------
/** Announce tags the player hasn't seen yet. Returns toast lines. */
export function hogwartsSync({ silent = false } = {}) {
    if (!HOGWARTS_APPS.some((a) => isPhoneAppInstalled(a))) return [];
    const store = hogStore();
    const s = hogState();
    const seen = new Set(store.seen);
    const out = [];
    for (const { key, kind, j } of s.keys) {
        if (seen.has(key)) continue;
        seen.add(key);
        store.seen.push(key);
        if (silent) continue;
        if (kind === 'spell' && isPhoneAppInstalled('spells')) {
            const st = norm(j.status);
            if (j.cast) out.push({ text: `Spellbook · cast ${str(j.name, 60)}${j.result ? ` (${str(j.result, 30)})` : ''}`, icon: 'fa-wand-magic-sparkles', app: 'spells' });
            else out.push({ text: `Spellbook · ${st === 'mastered' ? 'mastered' : st === 'heard of' ? 'heard of' : 'new spell'}: ${str(j.name, 60)}`, icon: 'fa-wand-magic-sparkles', app: 'spells' });
        } else if (kind === 'potion' && isPhoneAppInstalled('potions')) {
            const r = norm(j.result || j.status);
            out.push({ text: r && r !== 'learned' ? `Potions · ${str(j.name, 60)}: ${r}` : `Potions · new recipe: ${str(j.name, 60)}`, icon: 'fa-flask', app: 'potions' });
        } else if (kind === 'ingredient' && isPhoneAppInstalled('potions')) {
            const q = Number(j.qty ?? j.amount ?? 1);
            out.push({ text: `Potions · ${q >= 0 ? '+' : ''}${q} ${str(j.name, 60)}`, icon: 'fa-flask', app: 'potions' });
        } else if (kind === 'points' && isPhoneAppInstalled('house')) {
            const a = Math.trunc(Number(j.amount));
            const h = canonicalHouse(j.house);
            if (h && a) out.push({ text: `${a > 0 ? '+' : ''}${a} points ${a > 0 ? 'to' : 'from'} ${h}${str(j.reason) ? ' · ' + str(j.reason, 60) : ''}`, icon: 'fa-shield-halved', app: 'house' });
        } else if (kind === 'score' && isPhoneAppInstalled('house')) {
            out.push({ text: `${str(j.event, 60)} · ${str(j.winner) ? str(j.winner, 30) + ' wins!' : 'scores updated'}`, icon: 'fa-trophy', app: 'house' });
        } else if (kind === 'invite' && isPhoneAppInstalled('invites')) {
            out.push({ text: `Invitation from ${str(j.from, 40)}: ${str(j.event || j.what, 60)}`, icon: 'fa-envelope-open-text', app: 'invites' });
        } else if (kind === 'gossip' && isPhoneAppInstalled('house')) {
            out.push({ text: `Gossip · ${str(j.text, 70)}`, icon: 'fa-comment-dots', app: 'house' });
        } else if (kind === 'housechat' && isPhoneAppInstalled('house')) {
            out.push({ text: `${s.house || 'House'} chat · ${str(j.from, 30)}: ${str(j.text, 60)}`, icon: 'fa-comments', app: 'house' });
        } else if (kind === 'sorted' && isPhoneAppInstalled('house')) {
            const h = canonicalHouse(j.house);
            if (h) out.push({ text: `Sorted into ${h}!`, icon: 'fa-hat-wizard', app: 'house' });
        } else if (kind === 'class' && isPhoneAppInstalled('timetable')) {
            const day = canonicalDay(j.day);
            if (day) out.push({ text: `Timetable · ${str(j.subject || j.name, 40)} ${j.cancelled ? 'cancelled' : 'on'} ${day}${str(j.time) ? ' ' + str(j.time, 10) : ''}`, icon: 'fa-calendar-week', app: 'timetable' });
        } else if (kind === 'homework' && isPhoneAppInstalled('timetable')) {
            out.push({ text: `Homework · ${str(j.subject, 30)}: ${str(j.task || j.text, 60)}${str(j.due) ? ' (due ' + str(j.due, 30) + ')' : ''}`, icon: 'fa-feather-pointed', app: 'timetable' });
        } else if (kind === 'grade' && isPhoneAppInstalled('report')) {
            const g = canonicalGrade(j.grade);
            if (g) out.push({ text: `Report card · ${str(j.subject, 30)}: ${g} (${gradeInfo(g).name})${str(j.for) ? ' · ' + str(j.for, 40) : ''}`, icon: 'fa-graduation-cap', app: 'report' });
        } else if (kind === 'hogsmeade' && isPhoneAppInstalled('hogsmeade')) {
            if (str(j.place)) out.push({ text: `Hogsmeade · ${str(j.place, 40)}${str(j.with) ? ' with ' + str(j.with, 30) : ''}`, icon: 'fa-signs-post', app: 'hogsmeade' });
            else if (str(j.trip || j.event || j.when)) out.push({ text: `Hogsmeade · ${j.cancelled ? 'cancelled: ' : ''}${str(j.trip || j.event, 40) || 'weekend'}${str(j.when) ? ' · ' + str(j.when, 30) : ''}`, icon: 'fa-signs-post', app: 'hogsmeade' });
            else if (str(j.permission)) out.push({ text: `Hogsmeade · permission slip ${str(j.permission, 20)}`, icon: 'fa-signs-post', app: 'hogsmeade' });
        } else if (kind === 'dance' && isPhoneAppInstalled('dances')) {
            const ans = norm(j.answer);
            if (str(j.who) && ans) out.push({ text: `${str(j.who, 30)} said ${/^(yes|accept|sure|y)/.test(ans) ? 'yes! 💃' : 'no'} · ${str(j.event, 40)}`, icon: 'fa-champagne-glasses', app: 'dances' });
            else out.push({ text: `${str(j.event || j.name, 40)}${str(j.when) ? ' · ' + str(j.when, 30) : ''}${str(j.partner) ? ' · danced with ' + str(j.partner, 30) : ''}`, icon: 'fa-champagne-glasses', app: 'dances' });
        } else if (kind === 'letter' && isPhoneAppInstalled('letters')) {
            const anon = j.signed === false || !str(j.from) || /admirer|anonymous|unsigned|unknown/i.test(str(j.from));
            out.push({ text: anon ? 'A love letter… unsigned 💌' : `A love letter from ${str(j.from, 40)} 💌`, icon: 'fa-heart', app: 'letters' });
        } else if (kind === 'club' && isPhoneAppInstalled('clubs')) {
            const ev = norm(j.event || j.status);
            out.push({ text: `${str(j.name || j.club, 40)} · ${ev === 'joined' ? 'you joined!' : ev === 'left' ? 'you left' : str(j.text, 60) || (ev === 'meeting' ? 'meeting' + (str(j.when) ? ' ' + str(j.when, 30) : '') : 'news')}`, icon: 'fa-people-group', app: 'clubs' });
        }
    }
    out.push(...worldSync(silent));
    if (store.seen.length > 2000) store.seen.splice(0, store.seen.length - 2000);
    if (seen.size !== new Set(hogStore().seen).size || out.length) saveMeta();
    return out;
}

// ---------- instructions for the roleplay model ----------
export function hogwartsInjectBlock() {
    const on = (id) => isPhoneAppInstalled(id);
    if (!HOGWARTS_APPS.some(on)) return '';
    const s = hogState();
    const store = hogStore();
    const me = '{{user}}';
    const parts = ['HOGWARTS APPS: this phone belongs to a student at a school of witchcraft and wizardry. Output these tags only for events that actually happen in the scene, each once, on its own line after the prose.'];
    if (on('house')) {
        parts.push(`HOUSE POINTS: when a professor or prefect awards or takes points: <!--tel:points:{"house":"Gryffindor|Hufflepuff|Ravenclaw|Slytherin","amount":10,"by":"who","reason":"short reason","student":"who earned or lost them"}--> (negative amount to take points).`);
        parts.push('TOURNAMENT/MATCH SCORES (Quidditch, House Cup events, dueling, contests): <!--tel:score:{"event":"exact event name","kind":"Quidditch|Dueling|Contest|Tournament","house":"house or team","score":150,"winner":"only when it is decided","note":"short highlight"}-->. Repeat the same event name for updates.');
        parts.push('HOUSE GROUP CHAT: when a housemate posts in ' + me + '’s house group chat: <!--tel:housechat:{"from":"CharacterName","text":"message"}-->. Use rarely and only when natural.');
        if (!s.house) parts.push('SORTING: if ' + me + ' is sorted into a house in the scene: <!--tel:sorted:{"house":"HouseName"}-->.');
        const st = standings(s).map((x) => `${x.house} ${x.points}`).join(', ');
        parts.push(`${me}’s house: ${s.house || 'not sorted yet'}. House points: ${st}.`);
        const live = [...s.events.values()].filter((e) => e.status !== 'finished').slice(-3);
        if (live.length) parts.push('Ongoing competitions: ' + live.map((e) => `${e.name} (${Object.entries(e.scores).map(([k, v]) => `${k} ${v}`).join(', ') || 'no score yet'})`).join('; ') + '.');
        parts.push('HOUSE GOSSIP: when a rumour starts or spreads among students in the scene: <!--tel:gossip:{"text":"the rumour","about":"who it is about","from":"who is spreading it","heat":1-3}-->. Rumours can be wrong.');
        const rumours = gossipList(s).slice(0, 4);
        if (rumours.length) parts.push('Rumours going around ' + (s.house || 'the school') + ' (students may bring them up; they may be untrue): ' + rumours.map((g) => g.text).join(' | '));
        const recent = s.chat.slice(-6);
        if (recent.length) parts.push('Recent house chat (characters may refer to it):\n' + recent.map((c) => `- ${c.mine ? me : c.from}: ${c.text}`).join('\n'));
    }
    if (on('spells')) {
        parts.push(`SPELLS: when ${me} is taught, reads about, practises, casts or masters a spell: <!--tel:spell:{"name":"Spell name","incantation":"words","effect":"what it does","type":"Charm|Jinx|Hex|Curse|Transfiguration|Defensive|Healing","movement":"wand movement","teacher":"who taught it","status":"heard of|learning|learned|mastered","cast":true,"result":"success|partial|failed|backfired","note":"short detail"}-->. Only ${me}’s own spells. Include "cast":true only when ${me} actually casts it; omit fields you don't know.`);
        const known = spellList(s);
        if (known.length) parts.push(`${me}’s spellbook: ` + known.slice(0, 40).map((x) => `${x.name} (${x.status}${x.casts ? `, cast ${x.casts}×` : ''})`).join(', ') + '. Respect this: unknown or barely-learned spells should be shaky.');
    }
    if (on('potions')) {
        parts.push(`POTIONS: when ${me} learns a recipe or brews: <!--tel:potion:{"name":"Potion name","effect":"what it does","ingredients":["ingredient"],"steps":"short method","difficulty":"easy|moderate|hard|advanced","teacher":"who","result":"success|good|passable|poor|failed|exploded","quality":"short description","note":"short detail"}--> (omit "result" when only learning the recipe). INGREDIENTS ${me} gets or uses up: <!--tel:ingredient:{"name":"ingredient","qty":2}--> (negative qty when used).`);
        const pots = potionList(s);
        if (pots.length) parts.push(`${me}’s potion recipes: ` + pots.slice(0, 30).map((p) => `${p.name}${p.brews ? ` (brewed ${p.brews}×)` : ''}`).join(', ') + '.');
        const ings = [...s.ingredients.values()].filter((x) => x.qty > 0);
        if (ings.length) parts.push(`${me}’s ingredient stores: ` + ings.slice(0, 30).map((x) => `${x.name} ×${x.qty}`).join(', ') + '.');
    }
    if (on('invites')) {
        parts.push(`INVITATIONS: when a character formally invites ${me} to something (a ball, a Hogsmeade trip, a party, a club, a date, a study session): <!--tel:invite:{"from":"CharacterName","event":"what","when":"when","where":"where","dress":"dress code, optional","text":"the invitation in their words"}-->. Same from + event to change details; "status":"cancelled" to call it off. ${me} answers in the phone; do not decide for them.`);
        const invs = inviteList(s);
        const pending = invs.filter((i) => i.status === 'pending');
        if (pending.length) parts.push('Invitations still waiting for ' + me + '’s answer: ' + pending.slice(0, 6).map((i) => `${i.from} → ${i.event}`).join('; ') + '.');
        const len = chatMessages().length;
        const fresh = invs.filter((i) => i.status !== 'pending' && store.answers[i.id] && len - (store.answers[i.id].chatLength || 0) <= 6);
        if (fresh.length) parts.push('RECENT INVITATION ANSWERS (' + me + ' replied by owl/phone; the inviter now knows and may react when it fits): ' + fresh.map((i) => `${me} ${i.status} ${i.from}’s invitation to ${i.event}${i.note ? ` with the note "${i.note}"` : ''}`).join('; ') + '.');
        const accepted = invs.filter((i) => i.status === 'accepted').slice(0, 6);
        if (accepted.length) parts.push('Accepted plans: ' + accepted.map((i) => `${i.event} with ${i.from}${i.when ? ' (' + i.when + ')' : ''}`).join('; ') + '.');
    }
    if (on('timetable')) {
        parts.push(`TIMETABLE: when the story fixes or changes one of ${me}’s lessons: <!--tel:class:{"subject":"Potions","day":"Monday","time":"9:00","end":"10:30","room":"where","teacher":"who","with":"other house"}--> ("cancelled":true to drop it). HOMEWORK set for ${me}: <!--tel:homework:{"subject":"Potions","task":"what to do","due":"when","from":"teacher"}--> (same subject+task with "done":true when handed in).`);
        const week = timetable(s);
        if (week.length) parts.push(`${me}’s timetable: ` + DAYS.map((d) => [d, week.filter((x) => x.day === d)]).filter(([, l]) => l.length).map(([d, l]) => `${d}: ${l.map((x) => `${x.time ? x.time + ' ' : ''}${x.subject}`).join(', ')}`).join('; ') + '. Keep lessons in the story consistent with it.');
        const hw = homeworkList(s);
        const due = hw.filter((x) => !x.done);
        if (due.length) parts.push('Homework still to do: ' + due.slice(0, 8).map((x) => `${x.subject}: ${x.task}${x.due ? ' (due ' + x.due + ')' : ''}`).join('; ') + '.');
        const len = chatMessages().length;
        const fresh = hw.filter((x) => x.done && store.homeworkDone[x.id] && len - (store.homeworkDone[x.id].chatLength || 0) <= 6);
        if (fresh.length) parts.push(`${me} has just finished this homework (ticked off in the phone): ` + fresh.map((x) => `${x.subject}: ${x.task}`).join('; ') + '.');
    }
    if (on('report')) {
        parts.push(`GRADES: when a teacher marks ${me}’s work, test or exam: <!--tel:grade:{"subject":"Charms","grade":"O|E|A|P|D|T","for":"what was marked","by":"teacher","note":"short comment"}--> (O Outstanding, E Exceeds Expectations, A Acceptable, P Poor, D Dreadful, T Troll).`);
        const rc = reportCard(s);
        if (rc.subjects.length) parts.push(`${me}’s grades so far: ` + rc.subjects.map((x) => `${x.subject} ${x.grade}`).join(', ') + '. Teachers know these.');
    }
    if (on('clubs')) {
        parts.push(`CLUBS: when ${me} joins or leaves a club or society, or a club ${me} is in meets or has news: <!--tel:club:{"name":"Club name","event":"joined|left|meeting|news","when":"when","where":"where","text":"short news","leader":"who runs it"}-->.`);
        const mine = clubList(s).filter((c) => c.joined);
        if (mine.length) parts.push(`${me}’s clubs: ` + mine.map((c) => `${c.name}${c.meets || c.where ? ' (' + [c.meets, c.where].filter(Boolean).join(', ') + ')' : ''}${c.founded ? `, started and led by ${me}` : ''}`).join('; ') + '.');
        const len = chatMessages().length;
        const changed = Object.entries(store.clubs).filter(([, c]) => len - (c.chatLength || 0) <= 6).map(([id, c]) => `${c.joined ? 'joined' : 'left'} ${s.clubs.get(id)?.name || id}`);
        if (changed.length) parts.push(`${me} just ${changed.join(' and ')} (signed up in the phone); club members may react.`);
    }
    const len2 = chatMessages().length;
    if (on('hogsmeade')) {
        parts.push(`HOGSMEADE: when a Hogsmeade weekend is announced or changed: <!--tel:hogsmeade:{"trip":"name","when":"date"}-->; permission slips: <!--tel:hogsmeade:{"permission":"signed|missing"}-->; when ${me} visits a place there: <!--tel:hogsmeade:{"place":"The Three Broomsticks","with":"who","note":"what happened"}-->.`);
        const trips = tripList(s);
        if (trips.length) parts.push('Hogsmeade trips: ' + trips.slice(0, 3).map((t) => `${t.name}${t.when ? ' (' + t.when + ')' : ''}`).join('; ') + `. Permission slip: ${s.permission || 'unknown'}.`);
        if (store.plan && store.plan.places?.length) parts.push(`${me}’s plan for ${store.plan.trip || 'the next Hogsmeade weekend'}: ${store.plan.places.join(', ')}${store.plan.with ? ' with ' + store.plan.with : ''}${store.plan.note ? ' (' + store.plan.note + ')' : ''}. Follow it when the trip happens unless the story changes it.`);
    }
    if (on('dances')) {
        parts.push(`DANCES & BALLS: when a ball or dance is announced or changed: <!--tel:dance:{"event":"Yule Ball","when":"when","where":"where","dress":"dress code","theme":"theme"}-->. When ${me} dances with someone there: add "partner":"who","dance":"waltz". When someone answers ${me}’s request to go together: <!--tel:dance:{"event":"Yule Ball","who":"CharacterName","answer":"yes|no","text":"their reply"}-->. If ${me}’s date is settled in the story: "date":"who".`);
        for (const d of danceList(s).slice(0, 3)) {
            const ask = store.asks[d.id];
            const outfit = store.outfits[d.id];
            const date = danceDate(s, d);
            const bits = [`${d.event}${d.when ? ' (' + d.when + ')' : ''}`, date ? `${me}’s date: ${date}` : `${me} has no date yet`];
            if (outfit?.text) bits.push(`${me} will wear: ${outfit.text}`);
            if (ask && !(d.answer && norm(d.answer.who) === norm(ask.who) && d.answer.index >= 0 && (ask.chatLength ?? 0) <= d.answer.index)) bits.push(`${me} has asked ${ask.who} to go with them (by owl${ask.note ? ', note: "' + ask.note + '"' : ''}); ${ask.who} should answer in the story soon with the answer tag`);
            parts.push('Dance: ' + bits.join('; ') + '.');
        }
    }
    if (on('letters')) {
        parts.push(`LOVE LETTERS: when ${me} receives a love letter or note (by owl, slipped in a book, left on a pillow): <!--tel:letter:{"from":"who, or leave empty for a secret admirer","signed":true,"text":"the letter in full","seal":"red|pink|gold|green|blue|black","scent":"optional"}-->. Secret admirers should not reveal themselves until the story is ready.`);
        const sent = store.sentLetters.filter((l) => len2 - (l.chatLength || 0) <= 8);
        if (sent.length) parts.push(sent.map((l) => `${me} has sent ${l.anonymous ? 'an UNSIGNED love letter (they do not know it is from ' + me + ')' : 'a signed love letter'} to ${l.to}: "${l.text.slice(0, 500)}". It arrives by owl; ${l.to} reacts in the story when it fits.`).join('\n'));
    }
    if (on('sorting') && store.quiz && chatMessages().length - (store.quiz.chatLength || 0) <= 6) {
        parts.push(`${me} just took a Sorting quiz on their phone and got ${store.quiz.house}${s.house && s.house !== store.quiz.house ? ` (though they are in ${s.house})` : ''}. Friends may tease or ask about it.`);
    }
    const world = worldInjectBlock();
    if (world) parts.push(world);
    return parts.join('\n');
}

/** Short tracking rules for quiet mode (no incoming messages, but tracking apps keep working). */
export function hogwartsQuietRule() {
    const on = (id) => isPhoneAppInstalled(id);
    const kinds = [on('house') ? 'tel:points, tel:score' : '', on('spells') ? 'tel:spell' : '', on('potions') ? 'tel:potion, tel:ingredient' : '', on('timetable') ? 'tel:class' : '', on('report') ? 'tel:grade' : '', on('clubs') ? 'tel:club' : '', on('hogsmeade') ? 'tel:hogsmeade' : '', on('dances') ? 'tel:dance' : '', on('letters') ? 'tel:letter' : '', ['wand', 'patronus', 'greenhouse', 'divination', 'creatures', 'frogcards', 'quidditch', 'ministry'].some(on) ? 'world' : ''].filter(Boolean);
    if (!kinds.length) return '';
    return hogwartsInjectBlock().split('\n').filter((l) => /^(HOGWARTS|HOUSE POINTS|TOURNAMENT|SPELLS|POTIONS|SORTING|TIMETABLE|GRADES|CLUBS|HOGSMEADE|DANCES|LOVE LETTERS|WAND|PATRONUS|GREENHOUSE|DIVINATION|MAGICAL CREATURES|CHOCOLATE FROGS|QUIDDITCH|MINISTRY)/.test(l)).join('\n');
}
