// Dom Dungeon: the club app. Two sides in one app: the Dominant side and the submissive side.
// The first time it's opened in a chat you pick your role (Dominant, submissive or Switch), your statuses and
// a mask name. Saved with the chat in getMeta().more.dungeon. The story talks to it with
// <!--tel:dungeon:{...}--> tags (entering and leaving a dungeon, fines, gifts, offers, rules, gossip…).
import { store, save, log, pay, money, str, userName, charName, ask, context, storyTime } from './more-apps.js';
import { kit } from './more-apps-ui.js';
import { getSettings } from './state.js';
import { personaKey, personaName } from './persona-preset.js';
import { saveSettingsDebounced } from '../../../../script.js';

const ui = { role: '', stats: new Set(), sub: '', sure: '', chat: '', unlockedAt: 0, limitKind: 'hard', line: '', pf: {} };
const id8 = () => Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 6);
const arr = (v, n = 60) => (Array.isArray(v) ? v : []).slice(0, n);
const list = (v, n = 20) => (Array.isArray(v) ? v : String(v || '').split(/[,;\n]/)).map((x) => str(x && typeof x === 'object' ? x.text || x.name || x.item || x.goal || '' : x, 60)).filter(Boolean).slice(0, n);
const today = () => Math.floor(storyTime().getTime() / 864e5);
const dateOf = (d) => new Date(d * 864e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const num = (v) => { const n = Number(String(v ?? '').replace(/[^0-9.\-]/g, '')); return Number.isFinite(n) ? n : 0; };
const monthKey = () => { const d = storyTime(); return `${d.getFullYear()}-${d.getMonth()}`; };

export const DOM_STATUSES = ['Dominant', 'Master', 'Owner', 'Daddy Dom', 'Mommy Dom', 'Sir', 'Mistress', 'Goddess', 'Handler', 'Rigger', 'Sadist', 'Top', 'Controller', 'Brat Tamer', 'Caregiver Dom', 'Primal Hunter', 'Mentor'];
export const SUB_STATUSES = ['submissive', 'Slave', 'Little', 'Baby Girl', 'Baby Boy', 'Pet', 'Brat', 'Princess', 'Prince', 'Kitten', 'Puppy', 'Masochist', 'Bottom', 'Rope Bunny', 'Service Sub', 'Worshipper', 'Primal Prey', 'Caregiver-seeking Sub'];
const ROLES = [['dom', 'Dominant'], ['sub', 'submissive'], ['switch', 'Switch']];
const STANDING = { good: ['Good standing', '#3fd0c0'], warning: ['Warning', '#f59e0b'], suspended: ['Suspended', '#f97316'], expelled: ['Expelled', '#ef4444'] };
const ROOMS = [['The Velvet Room', 5000], ['The Red Suite', 8000], ['The Cellar', 4000], ['The Glass Room', 12000], ['The Rope Loft', 6000], ['The Garden Pavilion', 9000]];
const RENTALS = [['Silk rope set', 400], ['Leather cuffs', 300], ['Blindfold and silk ties', 150], ['Padded bench', 900], ['St Andrew’s cross', 1200], ['Candle set', 200], ['Feather and sensation kit', 250]];
const GIFTS = [['Diamond tennis bracelet', 45000], ['Pearl necklace', 18000], ['Luxury watch', 38000], ['Designer handbag', 12000], ['Silk evening gown', 9000], ['White-gold day collar', 60000], ['Weekend in Paris', 25000], ['Sports car', 320000], ['Case of vintage champagne', 7000], ['Private spa day', 3500]];
const YACHTS = [['Day sail on a 60 ft yacht', 15000], ['Sunset cruise on a superyacht', 60000], ['Weekend charter, 200 ft', 400000]];
const CONCIERGE = [['Bottle of vintage champagne', 450], ['Couples massage at the Spa', 900], ['Private chef dinner', 4000], ['Helicopter tour of the island', 6000], ['Beach cabana for the day', 2500], ['Car and driver', 800]];
const PLACES = [['The Harbour', 'Yachts at anchor and the arrival dock'], ['Founders’ Hall', 'The grand hall where the galas are held'], ['The Dungeons', 'Under the east cliffs, reached by a private lift. Phones and watches are handed in at the door.'], ['Law Pavilion', 'The club law team’s offices'], ['Moonlight Beach', 'White sand and bonfire nights'], ['Mansion Row', 'Members’ mansions along the ridge'], ['The Spa', 'Treatments and hot springs'], ['The Lagoon', 'Turquoise water and private cabanas']];
const RIGHTS = [
    'Nothing happens without a signed club standard contract.',
    'Consent is checked all the way through, and you can withdraw it at any moment. When you do, everything stops.',
    'Your hard limits are never crossed, in any scene, for any reason.',
    'Your safeword is respected instantly, by every Dominant and every member of staff.',
    'Each year you choose whether to renew your contract. No one can renew it for you.',
    'No Dominant may approach you while you are under contract with someone else.',
    'You can bring a complaint to the law team, however rich the Dominant is.',
    'Your identity is never revealed, inside or outside the club.',
    'Dungeon staff are always present. Call them and they come.',
];

// ── Saved with the persona ──
// Your club setup (role, statuses, mask, limits, safeword, aftercare, wishlist, privacy) is kept per persona,
// so every new chat with that persona starts with it. Contracts, submissives and events stay with each chat.
const clone = (v) => JSON.parse(JSON.stringify(v ?? null));
function profiles() { const st = getSettings(); if (!st.dungeonPersonas || typeof st.dungeonPersonas !== 'object') st.dungeonPersonas = {}; return st.dungeonPersonas; }
export function personaProfile() { try { const k = personaKey(); return k ? profiles()[k] || null : null; } catch { return null; } }
function personaSnap(s) {
    const m = s.me;
    return clone({ me: { role: m.role, statuses: m.statuses, mask: m.mask, side: m.side, number: m.number, joinedDay: m.joinedDay, standing: m.standing, rep: m.rep, worth: m.worth },
        limits: s.limits, safe: s.safe, aftercare: s.aftercare, wish: s.wish, privacy: { disguise: !!s.privacy?.disguise, pin: s.privacy?.pin || '', vanish: s.privacy?.vanish }, outfit: s.galas?.outfit || '' });
}
function savePersona(s) {
    if (!s.me?.role || s.personaOff) return;
    let k = ''; try { k = personaKey(); } catch { /* no persona */ } if (!k) return;
    profiles()[k] = { name: personaName(), at: Date.now(), data: personaSnap(s) };
    try { saveSettingsDebounced(); } catch { /* settings save is optional */ }
}
function loadPersona(s) {
    const p = personaProfile(); if (!p?.data?.me?.role) return false;
    const d = clone(p.data);
    s.me = { ...(s.me || {}), ...d.me }; s.limits = d.limits || s.limits; s.safe = d.safe || s.safe;
    s.aftercare = d.aftercare || []; s.wish = d.wish || []; s.privacy = { ...(s.privacy || {}), ...(d.privacy || {}) };
    s.galas = s.galas && typeof s.galas === 'object' ? s.galas : { attended: 0, missed: 0, done: {} }; if (d.outfit) s.galas.outfit = d.outfit;
    s.personaLoaded = p.name; s.personaOff = false;
    try { s.from = Math.max(0, (SillyTavern.getContext().chat || []).length - 40); } catch { s.from = 0; }
    return true;
}

// ── Data ──
export function dungeon() {
    const s = store('dungeon');
    if (!s.me?.role && !s.personaOff && personaProfile()) { if (loadPersona(s)) setTimeout(() => { try { save(); } catch { /* later */ } }, 0); }
    s.me = s.me && typeof s.me === 'object' ? s.me : {}; s.me.statuses = arr(s.me.statuses, 20);
    s.char = s.char && typeof s.char === 'object' ? s.char : {}; s.char.statuses = arr(s.char.statuses, 20);
    for (const k of ['subs', 'contracts', 'rules', 'tasks', 'wish', 'gifts', 'checkins', 'aftercare', 'events', 'fines', 'pledges', 'seating', 'rooms', 'rentals', 'gossip', 'rivals', 'clues', 'cases', 'scout', 'alerts', 'offers', 'reviews', 'msgs', 'news', 'allowance']) s[k] = arr(s[k], 80);
    s.limits = s.limits && typeof s.limits === 'object' ? s.limits : {}; for (const k of ['hard', 'soft', 'yes', 'no', 'maybe']) s.limits[k] = arr(s.limits[k], 40);
    s.safe = s.safe && typeof s.safe === 'object' ? s.safe : { word: 'Red', yellow: 'Yellow', green: 'Green' };
    s.privacy = s.privacy && typeof s.privacy === 'object' ? s.privacy : {};
    s.galas = s.galas && typeof s.galas === 'object' ? s.galas : { attended: 0, missed: 0, done: {} };
    s.seen = s.seen && typeof s.seen === 'object' ? s.seen : {};
    if (typeof s.points !== 'number') s.points = 0;
    return s;
}
export const side = (s = dungeon()) => s.me.role === 'sub' ? 'sub' : s.me.role === 'dom' ? 'dom' : (s.me.side === 'sub' ? 'sub' : 'dom');
const roleName = (r) => (ROLES.find((x) => x[0] === r) || [, ''])[1];
const cside = (c) => c.side || (c.subId ? 'dom' : 'sub');
const activeContracts = (s, sd = side(s)) => s.contracts.filter((c) => c.status === 'active' && cside(c) === sd);
const pastContracts = (s, sd = side(s)) => s.contracts.filter((c) => c.status !== 'active' && cside(c) === sd);
const myContract = (s) => activeContracts(s, 'sub')[0] || null;
const daysLeft = (c) => (c?.endDay || 0) - today();
const subById = (s, id) => s.subs.find((x) => x.id === id);
function nextGala() {
    const d = storyTime(); const last = (y, m) => { const x = new Date(Date.UTC(y, m + 1, 0)); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 1) % 7)); return x; };
    let g = last(d.getFullYear(), d.getMonth()); const t = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    if (g.getTime() < t) g = last(d.getFullYear(), d.getMonth() + 1);
    return { day: Math.floor(g.getTime() / 864e5), key: `${g.getUTCFullYear()}-${g.getUTCMonth()}`, inDays: Math.round((g.getTime() - t) / 864e5), label: g.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }) };
}
function repLabel(n) { return n >= 85 ? 'Legendary' : n >= 70 ? 'Trusted' : n >= 50 ? 'Respected' : n >= 35 ? 'Whispered about' : n >= 20 ? 'Distrusted' : 'Notorious'; }
function note(text) { const s = dungeon(); s.news.unshift({ text: str(text, 200), day: today() }); s.news = s.news.slice(0, 30); }

function refreshLine() {
    const s = dungeon(), me = s.me, u = userName(), c = charName() || 'the character';
    if (!me.role) { s.line = ''; return; }
    const sideNow = side(s), con = myContract(s), gala = nextGala();
    const parts = [`Dom Dungeon club (${u}'s club app): ${u} is a ${roleName(me.role)}${me.role === 'switch' ? ` (on the ${sideNow === 'dom' ? 'Dominant' : 'submissive'} side right now)` : ''}${me.statuses.length ? `, ${me.statuses.join(', ')}` : ''}, known inside the club as "${me.mask || u}".`];
    if (s.char.role) parts.push(`${c} is a ${roleName(s.char.role) || s.char.role}${s.char.statuses.length ? ` (${s.char.statuses.join(', ')})` : ''}${s.char.mask ? `, masked as "${s.char.mask}"` : ''}.`);
    if (me.standing && me.standing !== 'good') parts.push(`${u}'s standing in the club: ${STANDING[me.standing]?.[0] || me.standing}.`);
    if (sideNow === 'sub' && con) parts.push(`Contract with ${con.with}: ${daysLeft(con)} days left.${s.limits.hard.length ? ` ${u}'s hard limits (never crossed): ${s.limits.hard.join(', ')}.` : ''} Safeword: ${s.safe.word || 'Red'}.`);
    if (sideNow === 'dom') { const a = activeContracts(s, 'dom'); if (a.length) parts.push(`${u}'s contracts: ${a.map((x) => { const sb = subById(s, x.subId); return `${x.with} (${daysLeft(x)} days left${sb?.hard?.length ? `; hard limits: ${sb.hard.join(', ')}` : ''}${sb?.safeword ? `; safeword: ${sb.safeword}` : ''})`; }).join('; ')}.`); }
    if (s.inside) parts.push(`${u} is inside a dungeon now: their phone and watch are with the dungeon staff.`);
    parts.push('Every member is a consenting adult (18+). Role names such as Little, Baby Girl, Baby Boy or Caregiver describe a dynamic between adults only: every character stays an adult in age, body and description.');
    parts.push(`Next monthly gala: ${gala.inDays === 0 ? 'tonight' : `in ${gala.inDays} days`}.`);
    parts.push(`When these happen in the story, add the hidden tag: entering a dungeon <!--tel:dungeon:{"enter":true}-->; leaving one <!--tel:dungeon:{"exit":true}-->; a fine for ${u} <!--tel:dungeon:{"fine":50000,"why":""}-->; a gift for ${u} <!--tel:dungeon:{"gift":"","from":""}-->; a Dominant's offer to ${u} <!--tel:dungeon:{"offer":"","from":""}-->; a rule or task set for ${u} <!--tel:dungeon:{"rule":""}--> or {"task":""}; club gossip {"gossip":"","who":"mask name"}; a rumour about the founder {"rumour":""}; a law team case {"case":""}; a poaching move on ${u}'s submissive {"alert":""}; a change in ${u}'s standing {"standing":"good|warning|suspended|expelled"} or reputation {"rep":5}.`);
    s.line = parts.join(' ');
}
const sv = () => { refreshLine(); save(); try { savePersona(dungeon()); } catch { /* optional */ } };

// ── Story sync ──
export function dungeonSync() {
    const s = dungeon(); if (!s.me.role) return 0;
    let chat = []; try { chat = SillyTavern.getContext().chat || []; } catch { return 0; }
    const re = /<!--\s*tel:dungeon:(\{[\s\S]*?\})\s*-->/gi; let n = 0;
    for (let i = Math.max(s.from || 0, chat.length - 80); i < chat.length; i++) {
        const m = chat[i]; if (!m || m.is_user || !/tel:dungeon:/i.test(m.mes || '')) continue;
        re.lastIndex = 0; let hit;
        while ((hit = re.exec(m.mes)) !== null) {
            const key = `${i}:${hit.index}:${hit[1].length}`; if (s.seen[key]) continue; s.seen[key] = 1;
            let j; try { j = JSON.parse(hit[1]); } catch { continue; }
            apply(s, j); n++;
        }
    }
    if (n) sv();
    return n;
}
function apply(s, j) {
    const u = userName();
    if (j.enter) { s.inside = true; s.insideAt = Date.now(); note('Handed your phone to the dungeon staff'); }
    if (j.exit) { if (s.inside) note('Collected your phone at the exit'); s.inside = false; s.returned = Date.now(); }
    if (num(j.fine) > 0) { const a = num(j.fine); s.fines.unshift({ why: str(j.why || 'Club fine', 80), amount: a, day: today() }); pay(-a, `Dom Dungeon fine: ${str(j.why || 'club fine', 40)}`, 'другое'); note(`Fined ${money(a)}: ${str(j.why || 'club fine', 80)}`); }
    if (str(j.gift)) { s.gifts.unshift({ id: 'g' + id8(), item: str(j.gift, 80), from: str(j.from || charName(), 40), to: u, day: today() }); note(`Gift from ${str(j.from || charName(), 40)}: ${str(j.gift, 80)}`); }
    if (str(j.offer)) { const breach = !!myContract(s); s.offers.unshift({ id: 'o' + id8(), from: str(j.from || 'A Dominant', 40), text: str(j.offer, 240), day: today(), breach }); note(`New offer from ${str(j.from || 'a Dominant', 40)}${breach ? ' (while you are under contract)' : ''}`); }
    if (str(j.rule)) { s.rules.push({ id: 'r' + id8(), text: str(j.rule, 120), subId: '' }); note(`New rule: ${str(j.rule, 120)}`); }
    if (str(j.task)) { s.tasks.push({ id: 't' + id8(), text: str(j.task, 120), points: 10, subId: '' }); note(`New task: ${str(j.task, 120)}`); }
    if (str(j.gossip)) s.gossip.unshift({ who: str(j.who || 'A masked member', 40), text: str(j.gossip, 240), day: today() });
    if (str(j.rumour)) s.clues.unshift({ text: str(j.rumour, 240), day: today() });
    if (str(j.case)) { s.cases.unshift({ id: 'c' + id8(), text: str(j.case, 240), status: 'open', day: today(), mine: false }); note('The law team opened a case'); }
    if (str(j.alert)) s.alerts.unshift({ text: str(j.alert, 200), day: today() });
    if (STANDING[j.standing]) { s.me.standing = j.standing; note(`Your standing is now: ${STANDING[j.standing][0]}`); }
    if (num(j.rep)) s.me.rep = Math.max(0, Math.min(100, (s.me.rep ?? 50) + num(j.rep)));
}

/** The whole phone shows this while a submissive's phone is with the dungeon staff. */
export function dungeonLockHtml() {
    let s; try { s = dungeon(); } catch { return ''; }
    if (!s.inside || side(s) !== 'sub') return '';
    const { esc, ic } = kit;
    return `<div class="gp-dd-lock" style="position:absolute;inset:0;z-index:50;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:30px;text-align:center;background:radial-gradient(circle at 50% 30%,#4a0f1b,#0d0305 70%);color:#f6ece4">
        <div style="font-size:44px;color:#3fd0c0">${ic('fa-mask')}</div><b style="font-size:20px">Handed to dungeon staff</b>
        <p style="margin:0;opacity:.8;font-size:14px">Your phone and watch are logged at the door. You’ll get them back at the exit.</p>
        <p style="margin:0;opacity:.6;font-size:12px">${esc(s.me.mask || '')}</p>
        <button type="button" data-dd-exit style="margin-top:10px;font:inherit;font-size:15px;font-weight:600;min-height:44px;padding:0 20px;border-radius:999px;border:0;background:#3fd0c0;color:#07201e;cursor:pointer">${ic('fa-door-open')} Collect my phone at the exit</button></div>`;
}
export function dungeonLeave() { const s = dungeon(); if (!s.inside) return; s.inside = false; note('Collected your phone at the exit'); log('collected their phone from the dungeon staff at the exit.'); sv(); }

// ── AI ──
async function fillClub() {
    const s = dungeon(), u = userName(), c = charName() || 'the character', sd = side(s);
    const o = await ask(`${context('Dom Dungeon')}
${u} is a ${roleName(s.me.role)} (${s.me.statuses.join(', ') || 'no statuses'}) in the Dom Dungeon, a secret BDSM club for billionaires on a private island near Fiji. Every member is a consenting adult. Masks and mask names are used inside.
Fill ${u}'s club app from the story, the setting and the character card. Keep it non-explicit. Return JSON only:
{"char":{"role":"dom|sub|switch","statuses":["from: ${[...DOM_STATUSES, ...SUB_STATUSES, 'Switch'].join(', ')}"],"mask":"${c}'s mask name"},
"number":"member number like DD-0417","worthBillions":${sd === 'dom' ? 'number' : 0},"rep":50,
"contract":{"exists":true,"with":"the other party's mask name or name","signedDaysAgo":120,"allowance":0,"exclusive":true,"living":"separate|lives together|on the island","gala":"how they behave together at galas","contact":"how they may contact each other outside the club"},
"events":[{"title":"","kind":"gala|signing|renewal night|private dungeon night|yacht party|beach gathering","inDays":3,"where":""}],
"gossip":[{"who":"mask name","text":""}],"rivals":[{"name":"mask name","kind":"rival|ally","note":""}],"rumours":[""],
${sd === 'dom' ? '"scout":[{"mask":"submissive mask name","dom":"their Dominant","endsInDays":20,"note":""}],' : '"offers":[],'}
"seating":["mask names at the next gala"]}
Give 3-4 events, 4 gossip items, 3 rivals or allies, 2 rumours${sd === 'dom' ? ', 3 scouting notes' : ''}. If ${u} and ${c} have no contract yet, set contract.exists to false.`, 2200);
    const ch = o.char || {};
    if (['dom', 'sub', 'switch'].includes(ch.role)) s.char.role = ch.role;
    s.char.statuses = list(ch.statuses, 6).filter((x) => [...DOM_STATUSES, ...SUB_STATUSES, 'Switch'].some((y) => y.toLowerCase() === x.toLowerCase()));
    if (str(ch.mask)) s.char.mask = str(ch.mask, 40);
    if (str(o.number) && !s.me.number) s.me.number = str(o.number, 20);
    if (sd === 'dom' && num(o.worthBillions) > 0 && !s.me.worth) s.me.worth = Math.max(1, num(o.worthBillions));
    if (num(o.rep) && s.me.rep == null) s.me.rep = Math.max(0, Math.min(100, num(o.rep)));
    const k = o.contract || {};
    if (k.exists && str(k.with) && !activeContracts(s, sd).length) {
        const signed = today() - Math.max(0, Math.min(364, Math.round(num(k.signedDaysAgo))));
        const terms = { allowance: num(k.allowance), exclusive: k.exclusive !== false, living: str(k.living, 40), gala: str(k.gala, 160), contact: str(k.contact, 160), other: '' };
        let subId = '';
        if (sd === 'dom') { const sb = { id: 'b' + id8(), mask: str(k.with, 40), statuses: s.char.statuses.filter((x) => SUB_STATUSES.includes(x)), hard: [], soft: [], safeword: 'Red', likes: '', mood: '', aftercare: [], training: [] }; s.subs.push(sb); subId = sb.id; }
        s.contracts.unshift({ id: 'k' + id8(), with: str(k.with, 40), subId, side: sd, signedDay: signed, endDay: signed + 365, terms, status: 'active' });
    }
    const have = new Set(s.events.map((e) => e.title));
    for (const e of arr(o.events, 5)) if (str(e?.title) && !have.has(str(e.title, 80))) s.events.push({ id: 'e' + id8(), title: str(e.title, 80), kind: str(e.kind, 30), day: today() + Math.max(0, Math.round(num(e.inDays))), where: str(e.where, 60), rsvp: '' });
    for (const g of arr(o.gossip, 6)) if (str(g?.text)) s.gossip.unshift({ who: str(g.who || 'A masked member', 40), text: str(g.text, 240), day: today() });
    for (const r of arr(o.rivals, 5)) if (str(r?.name) && !s.rivals.some((x) => x.name === str(r.name, 40))) s.rivals.push({ id: 'v' + id8(), name: str(r.name, 40), kind: r.kind === 'ally' ? 'ally' : 'rival', note: str(r.note, 120) });
    for (const r of arr(o.rumours, 3)) if (str(r)) s.clues.unshift({ text: str(r, 240), day: today() });
    for (const x of arr(o.scout, 4)) if (str(x?.mask)) s.scout.push({ id: 'x' + id8(), mask: str(x.mask, 40), dom: str(x.dom, 40), endDay: today() + Math.round(num(x.endsInDays)), note: str(x.note, 120) });
    if (arr(o.seating).length) s.seating = list(o.seating, 10);
    s.filled = true; sv();
}
async function moreGossip(kind) {
    const s = dungeon(), sd = side(s);
    const o = await ask(`${context('Dom Dungeon')}
Write 4 new pieces of ${kind === 'rumour' ? 'rumour about the club’s anonymous founder (hints only, never reveal who it is)' : `gossip heard in the ${sd === 'dom' ? 'Dominants’ lounge' : 'submissives’ circle'} of the Dom Dungeon, a secret club on a private island. Mask names only, juicy and non-explicit: renewals, galas, rivalries, poaching, fines, scandal risk`}.
Already heard: ${JSON.stringify((kind === 'rumour' ? s.clues : s.gossip).slice(0, 8).map((x) => x.text))}
Return JSON only: {"items":[{"who":"mask name","text":""}]}`, 900);
    let n = 0;
    for (const g of arr(o.items, 5)) if (str(g?.text)) { (kind === 'rumour' ? s.clues : s.gossip).unshift({ who: str(g.who || 'A masked member', 40), text: str(g.text, 240), day: today() }); n++; }
    sv(); return n;
}
async function fillSeating() {
    const s = dungeon();
    const o = await ask(`${context('Dom Dungeon')}
Seat ${s.me.mask || userName()} at the next Dom Dungeon charity gala. Give 6-8 mask names of members at their table, each with a short note (ally, rival, gossip, someone to avoid).
Return JSON only: {"seats":[{"name":"","note":""}]}`, 700);
    s.seating = arr(o.seats, 10).filter((x) => str(x?.name)).map((x) => `${str(x.name, 40)}${str(x.note) ? ` (${str(x.note, 80)})` : ''}`); sv(); return s.seating.length;
}
async function scoutMore() {
    const s = dungeon();
    const o = await ask(`${context('Dom Dungeon')}
List 3 submissives in the Dom Dungeon whose contracts end soon, for ${s.me.mask || userName()} to consider once they are free. Mask names only.
Already known: ${JSON.stringify(s.scout.map((x) => x.mask))}
Return JSON only: {"items":[{"mask":"","dom":"their current Dominant","endsInDays":30,"note":"what they're like"}]}`, 700);
    let n = 0; for (const x of arr(o.items, 4)) if (str(x?.mask)) { s.scout.push({ id: 'x' + id8(), mask: str(x.mask, 40), dom: str(x.dom, 40), endDay: today() + Math.round(num(x.endsInDays)), note: str(x.note, 120) }); n++; }
    sv(); return n;
}
async function checkOffers() {
    const s = dungeon(), con = myContract(s);
    const o = await ask(`${context('Dom Dungeon')}
${con ? `${userName()} is still under contract with ${con.with} for ${daysLeft(con)} more days, so by club rules no other Dominant may approach them yet. Write 0-1 offers: if one comes, it is a rule breach by that Dominant.` : `${userName()} is a free submissive in the Dom Dungeon. Write 2-3 contract offers from Dominants (mask names), each with what they offer.`}
Return JSON only: {"offers":[{"from":"","text":""}]}`, 700);
    let n = 0; for (const x of arr(o.offers, 3)) if (str(x?.text)) { s.offers.unshift({ id: 'o' + id8(), from: str(x.from || 'A Dominant', 40), text: str(x.text, 240), day: today(), breach: !!con }); n++; }
    sv(); return n;
}
async function checkInvites() {
    const s = dungeon();
    const o = await ask(`${context('Dom Dungeon')}
Write 2-3 invitations ${userName()} (${s.me.mask || ''}) receives on Dungeon Island: yacht parties, beach gatherings, private dungeon nights or dinners, from mask-named members.
Return JSON only: {"items":[{"title":"","from":"","inDays":3,"where":""}]}`, 600);
    let n = 0; for (const e of arr(o.items, 3)) if (str(e?.title)) { s.events.push({ id: 'e' + id8(), title: str(e.title, 80), kind: 'invite', from: str(e.from, 40), day: today() + Math.max(0, Math.round(num(e.inDays))), where: str(e.where, 60), rsvp: '' }); n++; }
    sv(); return n;
}
async function secureReply(threadId) {
    const s = dungeon(), t = s.msgs.find((x) => x.id === threadId); if (!t) return;
    const o = await ask(`${context('Dom Dungeon', 6)}
In the Dom Dungeon's secure club messenger (mask names only, never real names), "${t.with}" replies to ${s.me.mask || userName()}. Stay in character for the club and the story; non-explicit.
CHAT: ${t.thread.slice(-10).map((m) => `${m.me ? s.me.mask || userName() : t.with}: ${m.text}`).join('\n')}
Return JSON only: {"reply":""}`, 500);
    if (str(o.reply)) { t.thread.push({ me: false, text: str(o.reply, 600) }); sv(); }
}

// ── Fill with AI: one button on every section ──
function bg(s) {
    const u = userName(), c = charName() || 'The character';
    return `${u} is a ${roleName(s.me.role) || 'new member'}${s.me.statuses.length ? ` (${s.me.statuses.join(', ')})` : ''}${s.me.mask ? `, mask name "${s.me.mask}"` : ''}${s.me.role ? `, on the ${side(s) === 'dom' ? 'Dominant' : 'submissive'} side` : ''} of the Dom Dungeon, a secret BDSM club for billionaires on a private island near Fiji with strict consent, signed one-year contracts and masks.
${s.char.role ? `${c} is a ${roleName(s.char.role)}${s.char.statuses.length ? ` (${s.char.statuses.join(', ')})` : ''}${s.char.mask ? `, mask "${s.char.mask}"` : ''}.` : ''}
Every member is a consenting adult (18+). Role names such as Little, Baby Girl, Baby Boy or Caregiver describe a dynamic between adults only; every character stays an adult. Keep everything non-explicit, and fit it to the story so far, ${u}'s persona and the character card.`;
}
const ok = (x) => !!str(x);
const inList = (l, pool) => list(l, 10).map((x) => pool.find((y) => y.toLowerCase() === x.toLowerCase())).filter(Boolean);
const AI = {
    setup: () => [`Choose ${userName()}'s role in the club, their statuses and a mask name.`, `{"role":"dom|sub|switch","statuses":["only from: ${[...DOM_STATUSES, ...SUB_STATUSES].join(', ')}"],"mask":""}`,
        (o) => { if (['dom', 'sub', 'switch'].includes(o.role)) ui.role = o.role; const pool = ui.role === 'dom' ? DOM_STATUSES : ui.role === 'sub' ? SUB_STATUSES : [...DOM_STATUSES, ...SUB_STATUSES]; ui.stats = new Set(inList(o.statuses, pool)); if (ok(o.mask)) ui.pf.mask = str(o.mask, 40); return 1; }],
    me: (s) => [`Fill ${userName()}'s member record: net worth in billions (at least 1 for a Dominant), reputation 0-100 and member number.`, '{"worthBillions":5,"rep":50,"number":"DD-0417"}',
        (o) => { if (num(o.worthBillions) >= 1) s.me.worth = num(o.worthBillions); if (num(o.rep)) s.me.rep = Math.max(0, Math.min(100, num(o.rep))); if (ok(o.number)) s.me.number = str(o.number, 12); return 1; }],
    subs: (s) => [`List up to 3 submissives ${userName()} knows or has in the story, by mask name. Known already: ${JSON.stringify(s.subs.map((b) => b.mask))}. Statuses only from: ${SUB_STATUSES.join(', ')}.`, '{"subs":[{"mask":"","statuses":[],"hard":[],"soft":[],"safeword":"Red","likes":"","mood":""}]}',
        (o) => { let n = 0; for (const x of arr(o.subs, 3)) if (ok(x?.mask) && !s.subs.some((b) => b.mask.toLowerCase() === str(x.mask, 40).toLowerCase())) { s.subs.push({ id: 'b' + id8(), mask: str(x.mask, 40), statuses: inList(x.statuses, SUB_STATUSES), hard: list(x.hard), soft: list(x.soft), safeword: str(x.safeword, 30) || 'Red', likes: str(x.likes, 200), mood: str(x.mood, 60), aftercare: [], training: [] }); n++; } return n; }],
    subprofile: (s, b) => b && [`Fill the profile of ${userName()}'s submissive "${b.mask}". Statuses only from: ${SUB_STATUSES.join(', ')}.`, '{"statuses":[],"hard":[],"soft":[],"safeword":"","likes":"","mood":""}',
        (o) => { const st = inList(o.statuses, SUB_STATUSES); if (st.length) b.statuses = [...new Set([...b.statuses, ...st])]; for (const k of ['hard', 'soft']) b[k] = [...new Set([...b[k], ...list(o[k])])]; if (ok(o.safeword)) b.safeword = str(o.safeword, 30); if (ok(o.likes)) b.likes = str(o.likes, 200); if (ok(o.mood)) b.mood = str(o.mood, 60); return 1; }],
    plan: (s, b) => b && [`Suggest a scene for ${b.mask}. Never include their hard limits (${b.hard.join(', ') || 'none listed'}); soft limits (${b.soft.join(', ') || 'none'}) only with asking first. Likes: ${b.likes || 'unknown'}. Pick a room from: ${ROOMS.map((r) => r[0]).join(', ')}. Short, non-explicit items.`, '{"items":["",""],"room":""}',
        (o) => { const items = list(o.items, 8).filter((x) => !b.hard.some((l) => x.toLowerCase().includes(l.toLowerCase()))); ui.pf.plan = items.join(', '); ui.pf.room = ROOMS.some((r) => r[0] === o.room) ? o.room : ''; return items.length; }],
    rules: (s, b) => [`Write 3 house rules or daily rituals ${b ? `for ${b.mask}` : `${userName()}'s Dominant has set`}. Already: ${JSON.stringify(s.rules.map((r) => r.text))}.`, '{"items":[""]}',
        (o) => { let n = 0; for (const x of list(o.items, 3)) if (!s.rules.some((r) => r.text === x)) { s.rules.push({ id: 'r' + id8(), text: str(x, 120), subId: b?.id || '' }); n++; } return n; }],
    tasks: (s, b) => [`Write 3 tasks ${b ? `for ${b.mask}` : `for ${userName()} from their Dominant`}, each with points 5-50.`, '{"items":[{"text":"","points":10}]}',
        (o) => { let n = 0; for (const x of arr(o.items, 3)) if (ok(x?.text)) { s.tasks.push({ id: 't' + id8(), text: str(x.text, 120), points: Math.max(1, Math.min(100, num(x.points) || 10)), subId: b?.id || '' }); n++; } return n; }],
    reward: (s, b) => [`Suggest one reward ${b ? `${userName()} could grant ${b.mask}` : `${userName()} could ask for`}, worth up to ${s.points} points.`, '{"text":"","points":30}',
        (o) => { if (!ok(o.text)) return 0; ui.pf.reward = { text: str(o.text, 100), points: Math.max(1, Math.min(s.points || 1, num(o.points) || 10)) }; return 1; }],
    training: (s, b) => b && [`Suggest 2 training goals for ${b.mask}. Already: ${JSON.stringify(b.training.map((x) => x.goal))}.`, '{"items":[""]}',
        (o) => { let n = 0; for (const x of list(o.items, 2)) { b.training.push({ id: 'n' + id8(), goal: str(x, 80), pct: 0 }); n++; } return n; }],
    subafter: (s, b) => b && [`What does ${b.mask} need for aftercare after a scene? 3 short items.`, '{"items":[""]}',
        (o) => { const l = list(o.items, 3).filter((x) => !b.aftercare.includes(x)); b.aftercare.push(...l); return l.length; }],
    dress: (s, b) => [`Pick a black-tie gala outfit and mask for ${b?.mask || activeContracts(s)[0]?.with || 'their submissive'}.`, '{"outfit":""}', (o) => { if (!ok(o.outfit)) return 0; ui.pf.dress = str(o.outfit, 120); return 1; }],
    draft: () => [`Suggest the terms for ${userName()}'s next club standard contract with a submissive from the story.`, '{"with":"mask name","allowance":20000,"exclusive":true,"living":"Separate homes|Lives with me|A villa on the island|My mansion on weekends","gala":"","contact":"","other":""}',
        (o) => { ui.pf.draft = { with: str(o.with, 40), allowance: num(o.allowance) || '', exclusive: o.exclusive === false ? 'no' : 'yes', living: str(o.living, 40), gala: str(o.gala, 160), contact: str(o.contact, 160), other: str(o.other, 200) }; return 1; }],
    offer: (s, b, id) => { const c = s.contracts.find((x) => x.id === id); return c && [`Write ${userName()}'s renewal offer to ${c.with} for another year (what they offer; the submissive decides).`, '{"text":""}', (o) => { if (!ok(o.text)) return 0; ui.pf['offer:' + id] = str(o.text, 300); return 1; }]; },
    host: () => [`Plan an event ${userName()} could host on the island.`, '{"kind":"Yacht party|Beach gathering|Private dungeon night|Dinner at my mansion","title":"","inDays":7,"where":""}',
        (o) => { ui.pf.host = { kind: str(o.kind, 40), title: str(o.title, 80), inDays: Math.max(0, Math.round(num(o.inDays))) || 7, where: str(o.where, 60) }; return 1; }],
    pledge: () => [`Suggest a charity pledge ${userName()} makes at the gala.`, '{"amount":1000000,"cause":""}', (o) => { ui.pf.pledge = { amount: num(o.amount) || '', cause: str(o.cause, 60) }; return 1; }],
    rivals: (s) => [`List 3 rivals or allies ${userName()} has in the club, by mask name. Known: ${JSON.stringify(s.rivals.map((r) => r.name))}.`, '{"items":[{"name":"","kind":"rival|ally","note":""}]}',
        (o) => { let n = 0; for (const r of arr(o.items, 3)) if (ok(r?.name) && !s.rivals.some((x) => x.name === str(r.name, 40))) { s.rivals.push({ id: 'v' + id8(), name: str(r.name, 40), kind: r.kind === 'ally' ? 'ally' : 'rival', note: str(r.note, 120) }); n++; } return n; }],
    cases: (s) => [`Write 2 cases the club law team is handling (breaches, poaching, disputes), mask names only.`, '{"items":[""]}',
        (o) => { let n = 0; for (const x of list(o.items, 2)) { s.cases.unshift({ id: 'c' + id8(), text: str(x, 240), status: 'open', day: today(), mine: false }); n++; } return n; }],
    safe: (s) => [`Choose ${userName()}'s safewords: stop, slow down and all good.`, '{"word":"Red","yellow":"Yellow","green":"Green"}', (o) => { s.safe = { word: str(o.word, 30) || 'Red', yellow: str(o.yellow, 30) || 'Yellow', green: str(o.green, 30) || 'Green' }; return 1; }],
    limits: (s) => [`Fill ${userName()}'s limits: hard limits (never), soft limits (only with asking), yes, no and maybe. Short, non-explicit words. Already: ${JSON.stringify(s.limits)}.`, '{"hard":[],"soft":[],"yes":[],"no":[],"maybe":[]}',
        (o) => { let n = 0; for (const k of ['hard', 'soft', 'yes', 'no', 'maybe']) for (const x of list(o[k], 8)) if (!s.limits[k].includes(x)) { s.limits[k].push(x); n++; } return n; }],
    aftercare: (s) => [`What does ${userName()} need for aftercare after a scene? 3 short items.`, '{"items":[""]}', (o) => { const l = list(o.items, 3).filter((x) => !s.aftercare.includes(x)); s.aftercare.push(...l); return l.length; }],
    checkin: (s) => [`How did ${userName()} feel after the last scene in the story?`, '{"color":"green|yellow|red","note":""}',
        (o) => { s.checkins.unshift({ id: 'h' + id8(), color: ['green', 'yellow', 'red'].includes(o.color) ? o.color : 'green', note: str(o.note, 160), day: today() }); return 1; }],
    mycontract: () => [`Fill ${userName()}'s current contract as a submissive, if the story has one.`, '{"with":"Dominant mask name","signedDaysAgo":60,"allowance":5000,"exclusive":true,"living":"","gala":"","contact":""}',
        (o) => { if (!ok(o.with)) return 0; ui.pf.mycontract = { with: str(o.with, 40), ago: Math.max(0, Math.min(364, Math.round(num(o.signedDaysAgo)))), allowance: num(o.allowance) || '', exclusive: o.exclusive === false ? 'no' : 'yes', living: str(o.living, 40), gala: str(o.gala, 160), contact: str(o.contact, 160) }; return 1; }],
    proscons: (s) => [`Help ${userName()} weigh renewing their contract with ${myContract(s)?.with || 'their Dominant'}: reasons to stay and reasons to go.`, '{"pros":"","cons":""}', (o) => { s.prosCons = { pros: str(o.pros, 400), cons: str(o.cons, 400) }; return 1; }],
    reviews: (s) => [`Write private reviews ${userName()} keeps of up to 3 Dominants in the club (stars 1-5). Already: ${JSON.stringify(s.reviews.map((r) => r.dom))}.`, '{"items":[{"dom":"","stars":4,"note":""}]}',
        (o) => { let n = 0; for (const r of arr(o.items, 3)) if (ok(r?.dom) && !s.reviews.some((x) => x.dom === str(r.dom, 40))) { s.reviews.unshift({ id: 'w' + id8(), dom: str(r.dom, 40), stars: Math.max(1, Math.min(5, num(r.stars) || 3)), note: str(r.note, 200) }); n++; } return n; }],
    wish: (s) => [`Write 3 things on ${userName()}'s wishlist for their Dominant. Already: ${JSON.stringify(s.wish.map((w) => w.item))}.`, '{"items":[""]}',
        (o) => { let n = 0; for (const x of list(o.items, 3)) if (!s.wish.some((w) => w.item === x)) { s.wish.push({ id: 'l' + id8(), item: str(x, 80) }); n++; } return n; }],
    gifts: (s) => [`List gifts ${userName()} has received in the story from their Dominant or other members.`, '{"items":[{"item":"","from":""}]}',
        (o) => { let n = 0; for (const g of arr(o.items, 4)) if (ok(g?.item) && !s.gifts.some((x) => x.item === str(g.item, 80))) { s.gifts.unshift({ id: 'g' + id8(), item: str(g.item, 80), from: str(g.from, 40) || myContract(s)?.with || charName(), to: userName(), day: today() }); n++; } return n; }],
    outfit: (s) => [`Pick ${userName()}'s black-tie gala outfit and mask.`, '{"outfit":""}', (o) => { if (!ok(o.outfit)) return 0; s.galas.outfit = str(o.outfit, 120); return 1; }],
    complaint: () => [`If something in the story should go to the club law team, write ${userName()}'s complaint. Otherwise leave text empty.`, '{"against":"","text":""}', (o) => { if (!ok(o.text)) return 0; ui.pf.complaint = { against: str(o.against, 40), text: str(o.text, 300) }; return 1; }],
    msg: (s) => { const t = s.msgs.find((x) => x.id === ui.chat); return t && [`Write ${s.me.mask || userName()}'s next message to "${t.with}" in the secure club messenger. Chat so far: ${t.thread.slice(-8).map((m) => `${m.me ? 'me' : t.with}: ${m.text}`).join(' | ') || 'none'}.`, '{"text":""}', (o) => { if (!ok(o.text)) return 0; ui.pf.msg = str(o.text, 600); return 1; }]; },
};
async function aiFill(key) {
    const s = dungeon(), [k, arg] = String(key).split(':'), b = subById(s, ui.sub), f = AI[k];
    const spec = f ? f(s, b, arg) : null; if (!spec) return 0;
    const o = await ask(`${context('Dom Dungeon')}\n${bg(s)}\n${spec[0]}\nReturn JSON only: ${spec[1]}`, 900);
    const n = spec[2](o || {}) || 0; if (s.me.role) sv(); return n;
}

// ── Screen ──
export function screen() {
    const { esc, ic, btn, busyBtn, empty, tabs, tab, toast, run, opt } = kit;
    const s = dungeon(); dungeonSync();
    const err = (e) => toast(e.message, 'fa-circle-exclamation');
    const twice = (key, fn) => { if (ui.sure === key) { ui.sure = ''; fn(); } else { ui.sure = key; toast('Tap again to confirm', 'fa-hand-pointer'); } };
    const h = (t) => `<div class="gp-ma-h">${t}</div>`;
    const card = (inner, extra = '') => `<div class="gp-ma-card" ${extra}>${inner}</div>`;
    const row = (icon, title, sub = '', right = '') => `<div class="gp-ma-card gp-ma-row"><span class="gp-ma-dot">${ic(icon)}</span><span class="gp-ma-grow"><b>${title}</b>${sub ? `<div class="gp-ma-sm">${sub}</div>` : ''}</span>${right}</div>`;
    const badges = (l) => l.map((x) => `<span style="display:inline-block;font-size:11px;padding:2px 8px;border-radius:999px;border:1px solid #3fd0c0;color:#3fd0c0;margin:2px 4px 0 0">${esc(x)}</span>`).join('');
    const sel = (name, opts, cur = '') => `<select name="${name}">${opts.map((o) => Array.isArray(o) ? opt(o[0], cur, o[1]) : opt(o, cur)).join('')}</select>`;
    const form = (name, inner, label, icon = 'fa-check', cls = '') => `<form class="gp-ma-form" data-form="${name}">${inner}<button class="gp-ma-btn ${cls}" type="submit">${ic(icon)} ${label}</button></form>`;
    const tick = (doName, id, on, label, sub = '') => `<div class="gp-ma-card ${on ? 'on' : ''}"><label class="gp-ma-chk"><input type="checkbox" data-do="${doName}" data-arg="${id}" ${on ? 'checked' : ''}><span class="gp-ma-grow"><b>${label}</b>${sub ? `<div class="gp-ma-sm">${sub}</div>` : ''}</span></label></div>`;
    const buyList = (doName, items) => items.map(([n, p], i) => row('fa-gem', esc(n), esc(money(p)), btn(doName, 'Buy', 'fa-bag-shopping', 'alt', String(i)))).join('');
    const spend = (amount, label, cat) => { if (!pay(-amount, label, cat)) toast('Paid (no Bank app to take it from)', 'fa-circle-info'); };

    const act = {
        // setup and settings
        role: (r) => { ui.role = r; },
        stat: (x) => { ui.stats.has(x) ? ui.stats.delete(x) : ui.stats.add(x); },
        'form:setup': (d) => {
            const role = ui.role || s.me.role; if (!role) { toast('Pick your role first', 'fa-circle-exclamation'); return; }
            const first = !s.me.role;
            s.me.role = role; s.me.statuses = [...ui.stats]; s.me.mask = str(d.mask, 40) || s.me.mask || 'The Masked One'; if (role === 'switch' && !s.me.side) s.me.side = 'dom';
            if (first) { s.me.number = s.me.number || `DD-${String(Math.floor(1000 + Math.random() * 9000))}`; s.me.joinedDay = today(); s.me.standing = 'good'; s.me.rep = s.me.rep ?? 50; try { s.from = Math.max(0, (SillyTavern.getContext().chat || []).length - 40); } catch { s.from = 0; } }
            ui.editing = false; kit.ui.tab.dungeon = ''; sv();
            toast(first ? 'Welcome to the Dungeon' : 'Saved', 'fa-mask');
            if (first) log(`joined the Dom Dungeon's app as a ${roleName(role)}${s.me.statuses.length ? ` (${s.me.statuses.join(', ')})` : ''}, mask name "${s.me.mask}".`);
        },
        editrole: () => { ui.editing = true; ui.role = s.me.role; ui.stats = new Set(s.me.statuses); },
        flip: () => { s.me.side = side(s) === 'dom' ? 'sub' : 'dom'; kit.ui.tab.dungeon = ''; sv(); toast(`Now on the ${s.me.side === 'dom' ? 'Dominant' : 'submissive'} side`, 'fa-arrows-rotate'); },
        ai: (k) => run('ai:' + k, async () => { try { const n = await aiFill(k); toast(n ? 'Filled with AI' : 'Nothing new from the story', 'fa-wand-magic-sparkles'); } catch (e) { err(e); } }),
        usepersona: () => { s.personaOff = false; if (loadPersona(s)) { ui.editing = false; sv(); toast(`Loaded ${s.personaLoaded}’s club setup`, 'fa-user-check'); } },
        personaoff: () => { s.personaOff = !s.personaOff; sv(); save(); },
        fill: () => run('fill', async () => { try { await fillClub(); toast('Club app filled from the story', 'fa-wand-magic-sparkles'); } catch (e) { err(e); } }),
        disguise: () => { s.privacy.disguise = !s.privacy.disguise; sv(); toast(s.privacy.disguise ? 'The icon now looks like a Stocks app' : 'Icon back to normal', 'fa-mask'); },
        'form:pin': (d) => { const p = String(d.pin || '').replace(/\D/g, '').slice(0, 8); if (p && p.length < 4) { toast('Use at least 4 digits', 'fa-circle-exclamation'); return; } s.privacy.pin = p; ui.unlockedAt = Date.now(); sv(); toast(p ? 'PIN set' : 'PIN removed', 'fa-lock'); },
        'form:unlock': (d) => { if (String(d.pin || '') === s.privacy.pin) ui.unlockedAt = Date.now(); else toast('Wrong PIN', 'fa-circle-exclamation'); },
        lock: () => { ui.unlockedAt = 0; },
        reset: () => twice('reset', () => { for (const k of Object.keys(s)) delete s[k]; s.personaOff = true; ui.role = ''; ui.stats = new Set(); save(); toast('Club app reset for this chat', 'fa-rotate-left'); }),
        // dungeon
        enter: () => { s.inside = true; s.insideAt = Date.now(); note('Handed your phone to the dungeon staff'); log('handed their phone and watch to the dungeon staff at the door and put on their mask.'); sv(); },
        exit: () => dungeonLeave(),
        staff: () => { log('called the dungeon staff for help.'); note('You called the dungeon staff'); sv(); toast('Staff are on their way', 'fa-bell-concierge'); },
        'form:checkin': (d) => { s.checkins.unshift({ id: 'h' + id8(), color: d.color, note: str(d.note, 160), day: today() }); sv(); },
        rmcheck: (id) => { s.checkins = s.checkins.filter((x) => x.id !== id); sv(); },
        'form:aftercare': (d) => { if (str(d.text)) s.aftercare.push(str(d.text, 80)); sv(); },
        rmafter: (i) => { s.aftercare.splice(+i, 1); sv(); },
        shareafter: () => { log(`told ${charName() || 'their Dominant'} what they need for aftercare: ${s.aftercare.join(', ')}.`); toast('Shared with the story', 'fa-share'); },
        'form:safe': (d) => { s.safe = { word: str(d.word, 30) || 'Red', yellow: str(d.yellow, 30) || 'Yellow', green: str(d.green, 30) || 'Green' }; sv(); toast('Safeword saved', 'fa-shield-heart'); },
        // limits
        limitkind: (k) => { ui.limitKind = k; },
        'form:limit': (d) => { const k = ['hard', 'soft', 'yes', 'no', 'maybe'].includes(d.kind) ? d.kind : 'hard'; for (const x of list(d.text, 10)) if (!s.limits[k].includes(x)) s.limits[k].push(x); ui.limitKind = k; sv(); },
        rmlimit: (a) => { const [k, i] = a.split(':'); s.limits[k]?.splice(+i, 1); sv(); },
        // contracts
        'form:draft': (d) => {
            let sb = subById(s, d.sub); const name = str(d.newsub, 40);
            if (!sb && name) { sb = { id: 'b' + id8(), mask: name, statuses: [], hard: [], soft: [], safeword: 'Red', likes: '', mood: '', aftercare: [], training: [] }; s.subs.push(sb); }
            if (!sb) { toast('Pick a submissive or type a mask name', 'fa-circle-exclamation'); return; }
            if (activeContracts(s).some((c) => c.subId === sb.id)) { toast(`${sb.mask} already has a contract with you`, 'fa-circle-exclamation'); return; }
            const terms = { allowance: num(d.allowance), exclusive: d.exclusive === 'yes', living: str(d.living, 40), gala: str(d.gala, 160), contact: str(d.contact, 160), other: str(d.other, 200) };
            s.contracts.unshift({ id: 'k' + id8(), with: sb.mask, subId: sb.id, side: 'dom', signedDay: today(), endDay: today() + 365, terms, status: 'active' });
            log(`signed a club standard contract with ${sb.mask}, witnessed by the Dom Dungeon law team: ${terms.exclusive ? 'exclusive' : 'not exclusive'}${terms.allowance ? `, ${money(terms.allowance)} a month allowance` : ''}${terms.living ? `, ${terms.living}` : ''}. It runs for one year.`);
            note(`Signed a contract with ${sb.mask}`); sv(); toast('Contract signed with the law team', 'fa-file-signature');
        },
        'form:mycontract': (d) => {
            const w = str(d.with, 40); if (!w) return;
            s.contracts.unshift({ id: 'k' + id8(), with: w, subId: '', side: 'sub', signedDay: today() - Math.max(0, Math.min(364, num(d.ago))), endDay: today() - Math.max(0, Math.min(364, num(d.ago))) + 365, terms: { allowance: num(d.allowance), exclusive: d.exclusive === 'yes', living: str(d.living, 40), gala: str(d.gala, 160), contact: str(d.contact, 160), other: '' }, status: 'active' }); sv();
        },
        'form:offer': (d) => { const c = s.contracts.find((x) => x.id === d.id); if (!c || !str(d.text)) return; c.offer = str(d.text, 300); log(`made ${c.with} a renewal offer for their contract: ${c.offer}`); sv(); toast('Offer sent. The choice is theirs.', 'fa-envelope'); },
        endcontract: (id) => twice('end:' + id, () => { const c = s.contracts.find((x) => x.id === id); if (!c) return; c.status = 'ended'; c.endedDay = today(); c.how = 'Dissolved'; log(`dissolved their contract with ${c.with}.`); sv(); }),
        renew: () => { const c = myContract(s); if (!c) return; s.contracts.unshift({ ...c, id: 'k' + id8(), signedDay: today(), endDay: today() + 365, offer: '' }); c.status = 'ended'; c.endedDay = today(); c.how = 'Renewed'; log(`chose to renew their contract with ${c.with} for another year.`); sv(); toast('Renewed for another year', 'fa-file-signature'); },
        renego: () => { const c = myContract(s); if (!c) return; log(`asked ${c.with} to renegotiate their contract before renewing.`); note('You asked to renegotiate'); sv(); toast('They know you want to renegotiate', 'fa-comments'); },
        dissolve: () => twice('dissolve', () => { const c = myContract(s); if (!c) return; c.status = 'ended'; c.endedDay = today(); c.how = 'Not renewed'; log(`chose not to renew their contract with ${c.with}. The relationship is dissolved.`); sv(); toast('Contract dissolved', 'fa-door-open'); }),
        'form:proscons': (d) => { s.prosCons = { pros: str(d.pros, 400), cons: str(d.cons, 400) }; sv(); toast('Saved', 'fa-check'); },
        report: (id) => { const o = s.offers.find((x) => x.id === id); if (!o) return; s.cases.unshift({ id: 'c' + id8(), text: `Complaint: ${o.from} approached me while I was under contract.`, status: 'open', day: today(), mine: true }); o.reported = true; log(`reported ${o.from} to the law team for approaching them while under contract.`); sv(); toast('Reported to the law team', 'fa-scale-balanced'); },
        rmoffer: (id) => { s.offers = s.offers.filter((x) => x.id !== id); sv(); },
        checkoffers: () => run('offers', async () => { try { toast(`${await checkOffers()} new`, 'fa-envelope'); } catch (e) { err(e); } }),
        'form:review': (d) => { if (!str(d.dom)) return; s.reviews.unshift({ id: 'w' + id8(), dom: str(d.dom, 40), stars: Math.max(1, Math.min(5, num(d.stars) || 3)), note: str(d.note, 200) }); sv(); },
        rmreview: (id) => { s.reviews = s.reviews.filter((x) => x.id !== id); sv(); },
        scout: () => run('scout', async () => { try { toast(`${await scoutMore()} found`, 'fa-binoculars'); } catch (e) { err(e); } }),
        approach: (id) => { const x = s.scout.find((y) => y.id === id); if (!x) return; if (x.endDay > today()) { toast(`${x.mask} is still under contract with ${x.dom}. Approaching now is a breach.`, 'fa-triangle-exclamation'); return; } log(`approached ${x.mask}, whose contract with ${x.dom} has ended, about a contract.`); x.approached = true; sv(); toast('Approach made', 'fa-handshake'); },
        rmscout: (id) => { s.scout = s.scout.filter((x) => x.id !== id); sv(); },
        rmalert: (i) => { s.alerts.splice(+i, 1); sv(); },
        // submissives (Dom side)
        opensub: (id) => { ui.sub = id; },
        subback: () => { ui.sub = ''; },
        'form:addsub': (d) => { if (!str(d.mask)) return; s.subs.push({ id: 'b' + id8(), mask: str(d.mask, 40), statuses: [], hard: [], soft: [], safeword: 'Red', likes: '', mood: '', aftercare: [], training: [] }); sv(); },
        'form:subprofile': (d) => { const b = subById(s, ui.sub); if (!b) return; Object.assign(b, { mask: str(d.mask, 40) || b.mask, statuses: list(d.statuses, 8), hard: list(d.hard), soft: list(d.soft), safeword: str(d.safeword, 30), likes: str(d.likes, 200), mood: str(d.mood, 60) }); s.contracts.forEach((c) => { if (c.subId === b.id) c.with = b.mask; }); sv(); toast('Profile saved', 'fa-check'); },
        'form:rule': (d) => { if (str(d.text)) { s.rules.push({ id: 'r' + id8(), text: str(d.text, 120), subId: ui.sub || '' }); if (ui.sub) log(`set a new house rule for ${subById(s, ui.sub)?.mask}: ${str(d.text, 120)}`); } sv(); },
        rulecheck: (id) => { const r = s.rules.find((x) => x.id === id); if (r) { r.doneDay = r.doneDay === today() ? 0 : today(); sv(); } },
        rmrule: (id) => { s.rules = s.rules.filter((x) => x.id !== id); sv(); },
        'form:task': (d) => { if (str(d.text)) { s.tasks.push({ id: 't' + id8(), text: str(d.text, 120), points: Math.max(1, num(d.points) || 10), subId: ui.sub || '' }); if (ui.sub) log(`gave ${subById(s, ui.sub)?.mask} a task: ${str(d.text, 120)}`); } sv(); },
        taskdone: (id) => { const t = s.tasks.find((x) => x.id === id); if (!t || t.done) return; t.done = true; s.points += t.points; note(`Task done: ${t.text} (+${t.points})`); if (!ui.sub && side(s) === 'sub') log(`finished the task "${t.text}".`); sv(); },
        rmtask: (id) => { s.tasks = s.tasks.filter((x) => x.id !== id); sv(); },
        'form:reward': (d) => { const p = Math.max(1, num(d.points)); if (p > s.points) { toast('Not enough points', 'fa-circle-exclamation'); return; } s.points -= p; log(`${side(s) === 'dom' ? 'granted' : 'claimed'} a reward for ${p} points: ${str(d.text, 100)}.`); sv(); toast('Reward given', 'fa-star'); },
        'form:train': (d) => { const b = subById(s, ui.sub); if (b && str(d.goal)) b.training.push({ id: 'n' + id8(), goal: str(d.goal, 80), pct: 0 }); sv(); },
        trainup: (id) => { const b = subById(s, ui.sub); const t = b?.training.find((x) => x.id === id); if (t) { t.pct = Math.min(100, t.pct + 10); if (t.pct === 100) note(`${b.mask} mastered: ${t.goal}`); sv(); } },
        rmtrain: (id) => { const b = subById(s, ui.sub); if (b) b.training = b.training.filter((x) => x.id !== id); sv(); },
        'form:subafter': (d) => { const b = subById(s, ui.sub); if (b && str(d.text)) b.aftercare.push(str(d.text, 80)); sv(); },
        rmsubafter: (i) => { const b = subById(s, ui.sub); b?.aftercare.splice(+i, 1); sv(); },
        'form:plan': (d) => {
            const b = subById(s, ui.sub); if (!b) return; const items = list(d.items, 12);
            const clash = items.filter((x) => b.hard.some((l) => x.toLowerCase().includes(l.toLowerCase()) || l.toLowerCase().includes(x.toLowerCase())));
            if (clash.length) { ui.planWarn = `Hard limit! ${clash.join(', ')} can’t be part of any scene with ${b.mask}.`; return; }
            const soft = items.filter((x) => b.soft.some((l) => x.toLowerCase().includes(l.toLowerCase())));
            ui.planWarn = ''; b.plan = { items, room: str(d.room, 40), day: today() };
            log(`planned a scene with ${b.mask}${b.plan.room ? ` in ${b.plan.room}` : ''}, checking in with them throughout${soft.length ? ` and asking first about ${soft.join(', ')} (soft limits)` : ''}.`);
            sv(); toast(soft.length ? 'Planned. Ask first about the soft limits.' : 'Scene planned', 'fa-clipboard-check');
        },
        collar: (id) => twice('collar:' + id, () => { const b = subById(s, id); if (!b) return; b.collared = today(); log(`held a collaring ceremony for ${b.mask} at the club.`); note(`Collaring ceremony for ${b.mask}`); sv(); toast('A collaring ceremony', 'fa-ring'); }),
        'form:dress': (d) => { const b = subById(s, d.sub || ui.sub); if (!b || !str(d.outfit)) return; b.galaOutfit = str(d.outfit, 120); log(`chose what ${b.mask} will wear to the gala, with their OK: ${b.galaOutfit}.`); sv(); toast('Outfit chosen', 'fa-shirt'); },
        rmsub: (id) => twice('rmsub:' + id, () => { s.subs = s.subs.filter((x) => x.id !== id); ui.sub = ''; sv(); }),
        // money and gifts
        payallow: (id) => { const c = s.contracts.find((x) => x.id === id); if (!c?.terms?.allowance) return; const k = monthKey(); if (c.paid === k) { toast('Already paid this month', 'fa-circle-info'); return; } c.paid = k; spend(c.terms.allowance, `Allowance: ${c.with}`, 'перевод'); s.allowance.unshift({ amount: c.terms.allowance, with: c.with, day: today(), out: true }); log(`paid ${c.with} their monthly allowance of ${money(c.terms.allowance)}.`); sv(); toast('Allowance paid', 'fa-money-bill-transfer'); },
        getallow: () => { const c = myContract(s); if (!c?.terms?.allowance) return; const k = monthKey(); if (c.paid === k) { toast('Already arrived this month', 'fa-circle-info'); return; } c.paid = k; pay(c.terms.allowance, `Allowance from ${c.with}`, 'перевод'); s.allowance.unshift({ amount: c.terms.allowance, with: c.with, day: today(), out: false }); sv(); toast(`${money(c.terms.allowance)} arrived`, 'fa-money-bill-transfer'); },
        gift: (i) => { const g = GIFTS[+i]; const to = ui.giftTo || activeContracts(s)[0]?.with || charName(); if (!g) return; spend(g[1], `Gift: ${g[0]}`, 'подарок'); s.gifts.unshift({ id: 'g' + id8(), item: g[0], to, from: userName(), price: g[1], day: today() }); log(`sent ${to} a gift: ${g[0]}.`); sv(); toast(`Sent to ${to}`, 'fa-gift'); },
        giftto: (n) => { ui.giftTo = n; },
        'form:wish': (d) => { if (str(d.item)) s.wish.push({ id: 'l' + id8(), item: str(d.item, 80) }); sv(); },
        rmwish: (id) => { s.wish = s.wish.filter((x) => x.id !== id); sv(); },
        sharewish: () => { log(`shared their wishlist with ${myContract(s)?.with || charName() || 'their Dominant'}: ${s.wish.map((x) => x.item).join(', ')}.`); toast('Your Dominant can see it now', 'fa-share'); },
        'form:gotgift': (d) => { if (str(d.item)) s.gifts.unshift({ id: 'g' + id8(), item: str(d.item, 80), from: str(d.from, 40) || myContract(s)?.with || charName(), to: userName(), day: today() }); sv(); },
        // events
        rsvp: (a) => { const g = nextGala(); s.galas.rsvp = { key: g.key, answer: a }; log(a === 'yes' ? `RSVP'd to the Dom Dungeon's monthly charity gala on ${g.label}${s.galas.bring ? `, bringing ${s.galas.bring}` : ''}.` : `told the club they will miss the monthly gala on ${g.label}.`); sv(); },
        bring: (n) => { s.galas.bring = n; sv(); },
        attended: () => { const g = nextGala(); if (s.galas.done[g.key]) return; s.galas.done[g.key] = 'attended'; s.galas.attended++; s.me.rep = Math.min(100, (s.me.rep ?? 50) + 2); sv(); toast('Marked as attended', 'fa-check'); },
        missed: () => { const g = nextGala(); if (s.galas.done[g.key]) return; s.galas.done[g.key] = 'missed'; s.galas.missed++; if (side(s) === 'dom') { s.fines.unshift({ why: 'Missed the monthly gala', amount: 100000, day: today() }); spend(100000, 'Dom Dungeon fine: missed gala', 'другое'); log('missed the mandatory monthly gala and was fined by the club.'); } sv(); },
        'form:outfit': (d) => { s.galas.outfit = str(d.outfit, 120); log(`picked their outfit for the gala: ${s.galas.outfit}.`); sv(); toast('Outfit saved', 'fa-shirt'); },
        'form:pledge': (d) => { const a = num(d.amount); if (a <= 0) return; spend(a, `Gala pledge: ${str(d.cause, 30) || 'charity'}`, 'подарок'); s.pledges.unshift({ amount: a, cause: str(d.cause, 60), day: today() }); s.me.rep = Math.min(100, (s.me.rep ?? 50) + (a >= 1e6 ? 3 : 1)); log(`pledged ${money(a)} to ${str(d.cause, 60) || 'the gala charity'} at the gala.`); sv(); toast('Pledge made', 'fa-hand-holding-heart'); },
        'form:host': (d) => { const kinds = { 'Yacht party': 250000, 'Beach gathering': 80000, 'Private dungeon night': 150000, 'Dinner at my mansion': 60000 }; const cost = kinds[d.kind] || 50000; spend(cost, `Hosting: ${d.kind}`, 'развлечения'); s.events.push({ id: 'e' + id8(), title: str(d.title, 80) || d.kind, kind: d.kind, day: today() + Math.max(0, Math.round(num(d.inDays))), where: str(d.where, 60), rsvp: 'host', host: true }); log(`is hosting a ${d.kind.toLowerCase()} on Dungeon Island: ${str(d.title, 80) || d.kind}.`); sv(); toast('Invitations sent', 'fa-champagne-glasses'); },
        evrsvp: (a) => { const [id, v] = a.split(':'); const e = s.events.find((x) => x.id === id); if (!e) return; e.rsvp = v; if (v === 'yes') log(`accepted an invitation: ${e.title}.`); sv(); },
        rmevent: (id) => { s.events = s.events.filter((x) => x.id !== id); sv(); },
        seating: () => run('seating', async () => { try { toast(`${await fillSeating()} seats`, 'fa-chair'); } catch (e) { err(e); } }),
        invites: () => run('invites', async () => { try { toast(`${await checkInvites()} new`, 'fa-envelope-open-text'); } catch (e) { err(e); } }),
        // club
        room: (i) => { const r = ROOMS[+i]; if (!r) return; spend(r[1], `Dungeon room: ${r[0]}`, 'развлечения'); s.rooms.unshift({ room: r[0], day: today() }); log(`reserved ${r[0]} in the dungeons for tonight.`); sv(); toast(`${r[0]} is yours tonight`, 'fa-key'); },
        rent: (i) => { const r = RENTALS[+i]; if (!r) return; spend(r[1], `Club rental: ${r[0]}`, 'развлечения'); s.rentals.unshift({ item: r[0], day: today() }); log(`rented ${r[0].toLowerCase()} from the club for the night.`); sv(); toast('Rented', 'fa-box'); },
        yacht: (i) => { const y = YACHTS[+i]; if (!y) return; spend(y[1], `Yacht: ${y[0]}`, 'развлечения'); log(`booked a yacht: ${y[0].toLowerCase()}.`); note(`Booked: ${y[0]}`); sv(); toast('Yacht booked', 'fa-sailboat'); },
        conc: (i) => { const c = CONCIERGE[+i]; if (!c) return; spend(c[1], `Concierge: ${c[0]}`, 'развлечения'); log(`ordered from the island concierge: ${c[0].toLowerCase()}.`); sv(); toast('On its way', 'fa-bell-concierge'); },
        go: (i) => { const p = PLACES[+i]; if (p) { log(`headed to ${p[0]} on Dungeon Island.`); toast(`Heading to ${p[0]}`, 'fa-location-dot'); } },
        'form:worth': (d) => { const w = num(d.worth); if (w < 1) { toast('Dominants need at least $1 billion', 'fa-circle-exclamation'); return; } s.me.worth = w; sv(); },
        gossip: () => run('gossip', async () => { try { toast(`${await moreGossip('gossip')} new`, 'fa-user-secret'); } catch (e) { err(e); } }),
        rumour: () => run('rumour', async () => { try { toast(`${await moreGossip('rumour')} new`, 'fa-eye'); } catch (e) { err(e); } }),
        'form:rival': (d) => { if (str(d.name)) s.rivals.push({ id: 'v' + id8(), name: str(d.name, 40), kind: d.kind === 'ally' ? 'ally' : 'rival', note: str(d.note, 120) }); sv(); },
        rmrival: (id) => { s.rivals = s.rivals.filter((x) => x.id !== id); sv(); },
        'form:complaint': (d) => { if (!str(d.text)) return; s.cases.unshift({ id: 'c' + id8(), text: str(d.text, 300), against: str(d.against, 40), anon: d.anon === 'on', status: 'open', day: today(), mine: true }); log(`filed a complaint with the club law team${d.anon === 'on' ? ' anonymously' : ''}${str(d.against) ? ` about ${str(d.against, 40)}` : ''}.`); sv(); toast('The law team has your complaint', 'fa-scale-balanced'); },
        closecase: (id) => { const c = s.cases.find((x) => x.id === id); if (c) { c.status = c.status === 'open' ? 'closed' : 'open'; sv(); } },
        // messenger
        openchat: (id) => { ui.chat = id; },
        chatback: () => { if (s.privacy.vanish !== false) { const t = s.msgs.find((x) => x.id === ui.chat); if (t) t.thread = []; } ui.chat = ''; sv(); },
        vanish: () => { s.privacy.vanish = s.privacy.vanish === false; sv(); },
        'form:newchat': (d) => { const w = str(d.with, 40); if (!w) return; let t = s.msgs.find((x) => x.with === w); if (!t) { t = { id: 'm' + id8(), with: w, thread: [] }; s.msgs.push(t); } ui.chat = t.id; sv(); },
        'form:send': (d) => { const t = s.msgs.find((x) => x.id === ui.chat); if (!t || !str(d.text)) return; t.thread.push({ me: true, text: str(d.text, 600) }); sv(); return run('send', async () => { try { await secureReply(t.id); } catch (e) { err(e); } }); },
    };

    for (const k of Object.keys(act)) if (k.startsWith('form:')) { const f = act[k]; act[k] = (...a) => { const r = f(...a); ui.pf = {}; return r; }; }
    const ai = (k, label = 'Fill with AI') => busyBtn('ai:' + k, 'ai', label, 'fa-wand-magic-sparkles', 'alt', k);
    const pf = ui.pf;
    // PIN (Dominant side)
    if (s.me.role && side(s) === 'dom' && s.privacy.pin && Date.now() - ui.unlockedAt > 120000) {
        return { title: s.privacy.disguise ? 'Stocks' : 'Dom Dungeon', act, body: card(`<div style="text-align:center;font-size:32px">${ic('fa-lock')}</div>${form('unlock', `<label>PIN<input name="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" required></label>`, 'Unlock', 'fa-unlock')}`) };
    }
    if (ui.unlockedAt) ui.unlockedAt = Date.now();

    // First time: pick your role
    if (!s.me.role || ui.editing) {
        if (!ui.role && s.me.role) ui.role = s.me.role;
        const r = ui.role;
        const chips = (l) => `<div style="display:flex;flex-wrap:wrap;gap:6px">${l.map((x) => `<button type="button" class="gp-ma-btn ${ui.stats.has(x) ? '' : 'alt'}" style="width:auto;padding:6px 12px;min-height:36px;font-size:13px" data-do="stat" data-arg="${esc(x)}" aria-pressed="${ui.stats.has(x)}">${esc(x)}</button>`).join('')}</div>`;
        const body = `${card(`<div style="text-align:center"><div style="font-size:36px;color:#3fd0c0">${ic('fa-mask')}</div><h3 style="margin:4px 0">${s.me.role ? 'Your role in the club' : 'Welcome to the Dungeon'}</h3><p class="gp-ma-sm">Who are you inside the club? ${s.me.role ? '' : 'You only do this once in this chat, and you can change it later.'}</p></div>`)}
            ${h('Your role')}<div class="gp-ma-two" style="grid-template-columns:repeat(3,1fr)">${ROLES.map(([k, n]) => btn('role', n, '', r === k ? '' : 'alt', k)).join('')}</div>
            ${r === 'switch' ? '<p class="gp-ma-sm">A Switch can flip between the Dominant side and the submissive side at any time.</p>' : ''}
            ${r && r !== 'sub' ? h('Dominant statuses · pick any') + chips(DOM_STATUSES) : ''}
            ${r && r !== 'dom' ? h('submissive statuses · pick any') + chips(SUB_STATUSES) : ''}
            ${ai('setup', 'Fill my role with AI')}${!ui.editing && s.personaOff && personaProfile() ? btn('usepersona', `Use ${esc(personaProfile().name)}’s saved club setup`, 'fa-user-check', 'alt') : ''}
            ${r ? form('setup', `<label>Mask name (what you're called inside)<input name="mask" maxlength="40" value="${esc(pf.mask || s.me.mask || '')}" placeholder="The Raven, Velvet, Mr. Black"></label>`, s.me.role ? 'Save' : 'Enter the club', 'fa-door-open', 'gp-ma-big') : ''}
            ${ui.editing ? btn('editcancel', 'Cancel', 'fa-xmark', 'alt') : ''}`;
        act.editcancel = () => { ui.editing = false; };
        return { title: 'Dom Dungeon', act, body };
    }

    const sd = side(s), me = s.me, u = userName();
    const tabList = sd === 'dom'
        ? [['club', 'Club'], ['subs', 'submissives'], ['contracts', 'Contracts'], ['events', 'Events'], ['whispers', 'Whispers'], ['msgs', 'Messages'], ['settings', 'Settings']]
        : [['me', 'Me'], ['contract', 'Contract'], ['dom', 'My Dominant'], ['events', 'Events'], ['club', 'Club'], ['msgs', 'Messages'], ['settings', 'Settings']];
    let t = tab('dungeon', tabList[0][0]); if (!tabList.some((x) => x[0] === t)) { t = tabList[0][0]; kit.ui.tab.dungeon = t; }
    const gala = nextGala(), std = STANDING[me.standing || 'good'];
    const memberCard = () => card(`<div style="background:linear-gradient(135deg,#4a0f1b,#1c070b);color:#f6ece4;border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:4px">
        <div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:12px;letter-spacing:.5px;opacity:.8">DOM DUNGEON · ${sd === 'dom' ? 'DOMINANT' : 'SUBMISSIVE'}</b><span style="color:#3fd0c0">${ic('fa-mask')}</span></div>
        <b style="font-size:20px">${esc(me.mask)}</b><div>${badges(me.statuses.length ? me.statuses : [roleName(me.role)])}</div>
        <div style="font-size:12px;opacity:.8;margin-top:4px">${esc(me.number || '')} · Member since ${esc(dateOf(me.joinedDay || today()))}</div>
        <div style="font-size:12px"><span style="color:${std[1]}">● ${std[0]}</span>${sd === 'sub' && myContract(s) ? ` · Contracted to ${esc(myContract(s).with)}` : ''}</div></div>`);
    const fillBtn = !s.filled ? busyBtn('fill', 'fill', 'Fill everything with AI', 'fa-wand-magic-sparkles', 'gp-ma-big alt') : '';
    const news = s.news.length ? h('Latest') + s.news.slice(0, 4).map((n) => `<div class="gp-ma-sm">• ${esc(n.text)}</div>`).join('') : '';
    const galaCard = () => {
        const rs = s.galas.rsvp?.key === gala.key ? s.galas.rsvp.answer : '';
        return card(`<div class="gp-ma-sm">Monthly charity gala · Founders’ Hall</div><b style="font-size:18px">${gala.inDays === 0 ? 'Tonight' : `In ${gala.inDays} day${gala.inDays === 1 ? '' : 's'}`}</b><div class="gp-ma-sm">${esc(gala.label)} · Masks, black tie${sd === 'dom' ? ' · Mandatory for Dominants (missing it means a fine)' : ''}</div>
            <div class="gp-ma-two">${btn('rsvp', rs === 'yes' ? 'Going' : 'RSVP yes', 'fa-check', rs === 'yes' ? '' : 'alt', 'yes')}${btn('rsvp', rs === 'no' ? 'Not going' : 'Can’t go', 'fa-xmark', rs === 'no' ? '' : 'alt', 'no')}</div>`);
    };
    const mapBlock = () => h('Island map') + PLACES.map(([n, d], i) => row('fa-location-dot', esc(n), esc(d), btn('go', 'Go', 'fa-person-walking', 'alt', String(i)))).join('')
        + (sd === 'dom' ? h('Yacht charters') + buyList('yacht', YACHTS) : '') + h('Concierge') + buyList('conc', CONCIERGE);
    const gossipBlock = (title) => `${h(title)}${busyBtn('gossip', 'gossip', 'Fill gossip with AI', 'fa-wand-magic-sparkles', 'alt')}${s.gossip.slice(0, 8).map((g) => row('fa-user-secret', esc(g.who), esc(g.text))).join('') || '<p class="gp-ma-sm">Nothing heard yet.</p>'}`;
    const rulesList = (rules, canEdit) => rules.map((r) => `<div class="gp-ma-card gp-ma-row ${r.doneDay === today() ? 'on' : ''}"><label class="gp-ma-chk gp-ma-grow"><input type="checkbox" data-do="rulecheck" data-arg="${r.id}" ${r.doneDay === today() ? 'checked' : ''}><span><b>${esc(r.text)}</b><div class="gp-ma-sm">${r.doneDay === today() ? 'Done today' : 'Daily'}</div></span></label>${canEdit ? btn('rmrule', '', 'fa-xmark', 'alt', r.id) : ''}</div>`).join('');
    const tasksList = (tasks, canEdit) => tasks.map((x) => row(x.done ? 'fa-circle-check' : 'fa-list-check', esc(x.text), `${x.points} points${x.done ? ' · done' : ''}`, `${x.done ? '' : btn('taskdone', 'Done', 'fa-check', 'alt', x.id)}${canEdit ? btn('rmtask', '', 'fa-xmark', 'alt', x.id) : ''}`)).join('');
    const msgs = () => {
        const th = s.msgs.find((x) => x.id === ui.chat);
        if (th) return `${btn('chatback', 'All chats', 'fa-arrow-left', 'alt')}${card(`<b>${esc(th.with)}</b><div class="gp-ma-sm">${ic('fa-lock')} End-to-end, club only${s.privacy.vanish !== false ? ' · messages vanish when you leave' : ''}</div>`)}
            ${th.thread.map((m) => `<div style="display:flex;justify-content:${m.me ? 'flex-end' : 'flex-start'}"><div class="gp-ma-card" style="max-width:80%;${m.me ? 'background:#123a39;color:#f6ece4' : ''}">${esc(m.text)}</div></div>`).join('') || '<p class="gp-ma-sm">Say something. Mask names only.</p>'}
            ${ai('msg', 'Write it with AI')}${form('send', `<label>Message<input name="text" maxlength="600" required autocomplete="off" value="${esc(pf.msg || '')}"></label>`, kit.ui.busy === 'send' ? 'Sending…' : 'Send', 'fa-paper-plane')}`;
        const who = [...new Set([s.char.mask, ...activeContracts(s).map((c) => c.with), ...s.rivals.map((r) => r.name), 'Club concierge', 'The law team'].filter(Boolean))];
        return `${card(`<b>${ic('fa-lock')} Secure club messenger</b><div class="gp-ma-sm">Only club members, by mask name. Nothing here reaches your normal texts.</div><label class="gp-ma-chk"><input type="checkbox" data-do="vanish" ${s.privacy.vanish !== false ? 'checked' : ''}><span>Messages vanish when I leave a chat</span></label>`)}
            ${s.msgs.map((x) => row('fa-user-secret', esc(x.with), x.thread.length ? esc(x.thread[x.thread.length - 1].text.slice(0, 60)) : 'No messages', btn('openchat', 'Open', 'fa-comment', 'alt', x.id))).join('')}
            ${form('newchat', `<label>New chat with<input name="with" list="dd-who" maxlength="40" required placeholder="mask name"></label><datalist id="dd-who">${who.map((w) => `<option value="${esc(w)}">`).join('')}</datalist>`, 'Start chat', 'fa-plus', 'alt')}`;
    };
    const settings = () => `${memberCard()}${btn('editrole', 'Change role, statuses or mask', 'fa-pen', 'gp-ma-big alt')}
        ${me.role === 'switch' ? btn('flip', `Switch to the ${sd === 'dom' ? 'submissive' : 'Dominant'} side`, 'fa-arrows-rotate', 'gp-ma-big') : ''}
        ${s.char.role ? card(`<div class="gp-ma-sm">${esc(charName() || 'The character')} in the club</div><b>${esc(s.char.mask || charName())}</b><div>${badges([roleName(s.char.role), ...s.char.statuses])}</div>`) : ''}
        ${busyBtn('fill', 'fill', s.filled ? 'Fill everything again with AI' : 'Fill everything with AI', 'fa-wand-magic-sparkles', 'alt')}
        ${h('Saved with your persona')}${card(`<label class="gp-ma-chk"><input type="checkbox" data-do="personaoff" ${s.personaOff ? '' : 'checked'}><span class="gp-ma-grow"><b>Save my club setup with ${esc(personaName())}</b><div class="gp-ma-sm">Your role, statuses, mask, limits, safeword, aftercare, wishlist and privacy. Every new chat with ${esc(personaName())} starts with them. Contracts, submissives and events stay with each chat.</div></span></label>${s.personaLoaded ? `<div class="gp-ma-sm">${ic('fa-circle-check')} This chat started from ${esc(s.personaLoaded)}’s saved setup.</div>` : ''}`)}
        ${sd === 'dom' ? `${h('Privacy')}${card(`<label class="gp-ma-chk"><input type="checkbox" data-do="disguise" ${s.privacy.disguise ? 'checked' : ''}><span class="gp-ma-grow"><b>Disguised icon</b><div class="gp-ma-sm">On the home screen the app looks like a Stocks app.</div></span></label>`)}
            ${form('pin', `<label>${s.privacy.pin ? 'Change PIN (leave empty to remove it)' : 'PIN lock (4-8 digits)'}<input name="pin" type="password" inputmode="numeric" autocomplete="new-password" maxlength="8"></label>`, s.privacy.pin ? 'Save PIN' : 'Set PIN', 'fa-lock', 'alt')}${s.privacy.pin ? btn('lock', 'Lock now', 'fa-lock', 'alt') : ''}` : ''}
        ${h('Start over')}${btn('reset', ui.sure === 'reset' ? 'Tap again to reset' : 'Reset the club app for this chat', 'fa-rotate-left', 'alt')}`;

    let body = '';
    if (sd === 'dom' && ui.sub && subById(s, ui.sub) && t === 'subs') {
        const b = subById(s, ui.sub), con = activeContracts(s).find((c) => c.subId === b.id);
        const rules = s.rules.filter((r) => r.subId === b.id), tasks = s.tasks.filter((x) => x.subId === b.id);
        body = `${btn('subback', 'All submissives', 'fa-arrow-left', 'alt')}
            ${card(`<b style="font-size:18px">${esc(b.mask)}</b><div>${badges(b.statuses)}</div><div class="gp-ma-sm">${con ? `Contract: ${daysLeft(con)} days left` : 'No contract yet: nothing may happen until one is signed.'}${b.mood ? ` · Mood: ${esc(b.mood)}` : ''}${b.collared ? ` · Collared ${esc(dateOf(b.collared))}` : ''}</div>
                ${b.hard.length ? `<div class="gp-ma-sm" style="color:#ef4444">Hard limits: ${esc(b.hard.join(', '))}</div>` : ''}${b.soft.length ? `<div class="gp-ma-sm" style="color:#f59e0b">Soft limits: ${esc(b.soft.join(', '))}</div>` : ''}<div class="gp-ma-sm">Safeword: ${esc(b.safeword || 'Red')}</div>`)}
            ${h('Profile')}${ai('subprofile')}${form('subprofile', `<div class="gp-ma-two"><label>Mask name<input name="mask" maxlength="40" value="${esc(b.mask)}"></label><label>Safeword<input name="safeword" maxlength="30" value="${esc(b.safeword || '')}"></label></div>
                <label>Statuses<input name="statuses" value="${esc(b.statuses.join(', '))}" placeholder="Brat, Rope bunny"></label><label>Hard limits<input name="hard" value="${esc(b.hard.join(', '))}" placeholder="comma separated"></label>
                <label>Soft limits<input name="soft" value="${esc(b.soft.join(', '))}"></label><div class="gp-ma-two"><label>Likes<input name="likes" maxlength="200" value="${esc(b.likes || '')}"></label><label>Mood<input name="mood" maxlength="60" value="${esc(b.mood || '')}"></label></div>`, 'Save profile', 'fa-check', 'alt')}
            ${h('Scene planner')}${con ? `${ai('plan', 'Suggest a scene with AI')}${ui.planWarn ? `<div class="gp-ma-card" style="border-color:#ef4444;color:#ef4444"><b>${ic('fa-triangle-exclamation')} ${esc(ui.planWarn)}</b></div>` : ''}${b.plan ? `<div class="gp-ma-sm">Last plan: ${esc(b.plan.items.join(', '))}${b.plan.room ? ` in ${esc(b.plan.room)}` : ''}</div>` : ''}
                ${form('plan', `<label>What you'd like to do (comma separated)<input name="items" required maxlength="300" value="${esc(pf.plan || '')}"></label><label>Room${sel('room', [['', 'Not decided'], ...ROOMS.map((r) => r[0])], pf.room || '')}</label>`, 'Check against limits and plan', 'fa-clipboard-check')}` : '<p class="gp-ma-sm">Sign a contract with them first.</p>'}
            ${h('House rules')}${ai('rules')}${rulesList(rules, true)}${form('rule', '<label>New rule or ritual<input name="text" maxlength="120" required placeholder="Good-morning text before 9"></label>', 'Add rule', 'fa-plus', 'alt')}
            ${h(`Tasks and rewards · ${s.points} points`)}${ai('tasks')}${tasksList(tasks, true)}${form('task', '<div class="gp-ma-two"><label>Task<input name="text" maxlength="120" required></label><label>Points<input name="points" inputmode="numeric" value="10"></label></div>', 'Give task', 'fa-plus', 'alt')}
            ${s.points ? ai('reward', 'Suggest a reward with AI') + form('reward', `<div class="gp-ma-two"><label>Reward<input name="text" maxlength="100" required placeholder="A day at the Spa" value="${esc(pf.reward?.text || '')}"></label><label>Points<input name="points" inputmode="numeric" value="${esc(String(pf.reward?.points || 50))}"></label></div>`, 'Grant reward', 'fa-star', 'alt') : ''}
            ${h('Training progress')}${ai('training')}${b.training.map((x) => `<div class="gp-ma-card"><div class="gp-ma-row"><b class="gp-ma-grow">${esc(x.goal)}</b>${btn('trainup', '+10%', 'fa-arrow-up', 'alt', x.id, x.pct >= 100)}${btn('rmtrain', '', 'fa-xmark', 'alt', x.id)}</div><div style="height:8px;border-radius:4px;background:rgba(127,127,127,.25)"><div style="height:100%;width:${x.pct}%;background:#3fd0c0;border-radius:4px"></div></div></div>`).join('')}
                ${form('train', '<label>Working on<input name="goal" maxlength="80" required placeholder="Posture, protocol, patience"></label>', 'Add goal', 'fa-plus', 'alt')}
            ${h('Aftercare plan')}${ai('subafter')}${b.aftercare.map((x, i) => row('fa-heart', esc(x), '', btn('rmsubafter', '', 'fa-xmark', 'alt', String(i)))).join('')}${form('subafter', '<label>What they need after a scene<input name="text" maxlength="80" required placeholder="Water, a blanket, quiet praise"></label>', 'Add', 'fa-plus', 'alt')}
            ${h('Gala outfit')}${ai('dress')}${b.galaOutfit ? `<div class="gp-ma-sm">Chosen: ${esc(b.galaOutfit)}</div>` : ''}${form('dress', `<input type="hidden" name="sub" value="${b.id}"><label>What they'll wear (with their OK)<input name="outfit" maxlength="120" required placeholder="Emerald silk gown, silver mask" value="${esc(pf.dress || '')}"></label>`, 'Choose outfit', 'fa-shirt', 'alt')}
            ${h('Collaring ceremony')}${b.collared ? `<p class="gp-ma-sm">Collared on ${esc(dateOf(b.collared))}.</p>` : btn('collar', ui.sure === 'collar:' + b.id ? 'Tap again: hold the ceremony' : 'Hold a collaring ceremony', 'fa-ring', 'alt', b.id, !con)}
            ${h('Remove')}${btn('rmsub', ui.sure === 'rmsub:' + b.id ? 'Tap again to remove' : 'Remove from my list', 'fa-trash', 'alt', b.id)}`;
    } else if (sd === 'dom') {
        if (t === 'club') {
            const rep = me.rep ?? 50;
            body = `${fillBtn}${memberCard()}${ai('me', 'Fill my member record with AI')}
                ${card(`<div class="gp-ma-row"><span class="gp-ma-grow"><b>${ic('fa-circle-check')} Net worth verified</b><div class="gp-ma-sm">${me.worth ? `$${esc(String(me.worth))} billion · cleared the $1 billion check` : 'Not on file yet'}</div></span></span></div>${form('worth', `<label>Net worth (billions)<input name="worth" inputmode="decimal" value="${esc(String(me.worth || ''))}"></label>`, 'Update', 'fa-check', 'alt')}`)}
                ${card(`<b>Reputation: ${repLabel(rep)}</b><div style="height:8px;border-radius:4px;background:rgba(127,127,127,.25);margin-top:6px"><div style="height:100%;width:${rep}%;background:#3fd0c0;border-radius:4px"></div></div><div class="gp-ma-sm">Goes up with galas, pledges and fair dealing; down with breaches and fines.</div>`)}
                ${card(`<b>Galas and fines</b><div class="gp-ma-sm">Attended ${s.galas.attended} · Missed ${s.galas.missed} · Fines paid ${esc(money(s.fines.reduce((a, f) => a + f.amount, 0)))}</div>${s.galas.done[gala.key] ? `<div class="gp-ma-sm">This month: ${esc(s.galas.done[gala.key])}</div>` : `<div class="gp-ma-two">${btn('attended', 'I attended', 'fa-check', 'alt')}${btn('missed', 'I missed it', 'fa-xmark', 'alt')}</div>`}${s.fines.slice(0, 4).map((f) => `<div class="gp-ma-sm">• ${esc(f.why)}: ${esc(money(f.amount))}</div>`).join('')}`)}
                ${news}${h('Reserve a dungeon room')}${ROOMS.map(([n, p], i) => row('fa-door-closed', esc(n), `${esc(money(p))} a night`, btn('room', 'Reserve', 'fa-key', 'alt', String(i)))).join('')}
                ${h('Equipment rental')}${RENTALS.map(([n, p], i) => row('fa-box', esc(n), esc(money(p)), btn('rent', 'Rent', 'fa-plus', 'alt', String(i)))).join('')}
                ${mapBlock()}`;
        } else if (t === 'subs') {
            body = `${ai('subs', 'Fill my submissives with AI')}${s.subs.length ? s.subs.map((b) => { const c = activeContracts(s).find((x) => x.subId === b.id); return row('fa-user', esc(b.mask), `${esc(b.statuses.join(', ') || 'submissive')} · ${c ? `${daysLeft(c)} days left` : 'no contract'}${b.mood ? ` · ${esc(b.mood)}` : ''}`, btn('opensub', 'Open', 'fa-chevron-right', 'alt', b.id)); }).join('') : empty('fa-user', 'No submissives yet', 'Draft a contract in Contracts, or add someone here.')}
                ${form('addsub', '<label>Add a submissive (mask name)<input name="mask" maxlength="40" required></label>', 'Add', 'fa-plus', 'alt')}`;
        } else if (t === 'contracts') {
            const act2 = activeContracts(s), past = pastContracts(s);
            body = `${card(`<div class="gp-ma-sm">${ic('fa-scale-balanced')} Every contract is drawn up and witnessed by the club law team and lasts exactly one year. Nothing happens without one.</div>`)}
                ${h('Renewal countdowns')}${act2.length ? act2.map((c) => { const dl = daysLeft(c); return `<div class="gp-ma-card"><div class="gp-ma-row"><b class="gp-ma-grow">${esc(c.with)}</b><b style="color:${dl <= 30 ? '#ef4444' : dl <= 60 ? '#f59e0b' : '#3fd0c0'}">${dl} days</b></div>
                    <div class="gp-ma-sm">Signed ${esc(dateOf(c.signedDay))} · ends ${esc(dateOf(c.endDay))} · ${c.terms.exclusive ? 'Exclusive' : 'Not exclusive'}${c.terms.allowance ? ` · ${esc(money(c.terms.allowance))}/month` : ''}${c.terms.living ? ` · ${esc(c.terms.living)}` : ''}</div>
                    ${c.terms.gala ? `<div class="gp-ma-sm">At galas: ${esc(c.terms.gala)}</div>` : ''}${c.terms.contact ? `<div class="gp-ma-sm">Outside contact: ${esc(c.terms.contact)}</div>` : ''}
                    <div class="gp-ma-btns">${c.terms.allowance ? btn('payallow', c.paid === monthKey() ? 'Allowance paid' : 'Pay allowance', 'fa-money-bill-transfer', 'alt', c.id, c.paid === monthKey()) : ''}${btn('endcontract', ui.sure === 'end:' + c.id ? 'Tap again' : 'Dissolve', 'fa-xmark', 'alt', c.id)}</div>
                    ${c.offer ? `<div class="gp-ma-sm">Your renewal offer: ${esc(c.offer)}</div>` : ''}${dl <= 90 ? ai('offer:' + c.id, 'Write the offer with AI') + form('offer', `<input type="hidden" name="id" value="${c.id}"><label>Renewal offer (they decide)<input name="text" maxlength="300" required placeholder="What you offer for another year" value="${esc(pf['offer:' + c.id] || '')}"></label>`, 'Send offer', 'fa-envelope', 'alt') : ''}</div>`; }).join('') : '<p class="gp-ma-sm">No active contracts.</p>'}
                ${h('Draft a contract')}${ai('draft', 'Suggest terms with AI')}${(() => { const d = pf.draft || {}; const known = s.subs.find((b) => d.with && b.mask.toLowerCase() === d.with.toLowerCase() && !act2.some((c) => c.subId === b.id)); return form('draft', `<div class="gp-ma-two"><label>With${sel('sub', [['', 'Someone new…'], ...s.subs.filter((b) => !act2.some((c) => c.subId === b.id)).map((b) => [b.id, b.mask])], known?.id || '')}</label><label>New mask name<input name="newsub" maxlength="40" value="${esc(known ? '' : d.with || '')}"></label></div>
                    <div class="gp-ma-two"><label>Allowance a month<input name="allowance" inputmode="decimal" placeholder="0" value="${esc(String(d.allowance || ''))}"></label><label>Exclusive${sel('exclusive', [['yes', 'Yes'], ['no', 'No']], d.exclusive || 'yes')}</label></div>
                    <label>Living arrangements${sel('living', ['Separate homes', 'Lives with me', 'A villa on the island', 'My mansion on weekends'], d.living || '')}</label>
                    <label>Behaviour at galas<input name="gala" maxlength="160" placeholder="At my side, my mask colours" value="${esc(d.gala || '')}"></label><label>Contact outside the club<input name="contact" maxlength="160" placeholder="Secure messenger only" value="${esc(d.contact || '')}"></label><label>Other terms<input name="other" maxlength="200" value="${esc(d.other || '')}"></label>`, 'Sign with the law team', 'fa-file-signature'); })()}
                ${h('Poaching alerts')}${s.alerts.length ? s.alerts.slice(0, 6).map((a, i) => row('fa-triangle-exclamation', esc(a.text), esc(dateOf(a.day)), btn('rmalert', '', 'fa-xmark', 'alt', String(i)))).join('') : '<p class="gp-ma-sm">No one is circling your submissives. For now.</p>'}
                ${h('Scouting')}<p class="gp-ma-sm">You may approach a submissive only once their contract has ended.</p>${busyBtn('scout', 'scout', 'Scout submissives with AI', 'fa-wand-magic-sparkles', 'alt')}
                ${s.scout.map((x) => { const dl = x.endDay - today(); return row('fa-binoculars', esc(x.mask), `${dl > 0 ? `Contracted to ${esc(x.dom)} for ${dl} more days` : `Free: contract with ${esc(x.dom)} ended`}${x.note ? ` · ${esc(x.note)}` : ''}${x.approached ? ' · approached' : ''}`, `${btn('approach', 'Approach', 'fa-handshake', dl > 0 ? 'alt' : '', x.id)}${btn('rmscout', '', 'fa-xmark', 'alt', x.id)}`); }).join('')}
                ${h('Past contracts')}${past.length ? past.map((c) => row('fa-file', esc(c.with), `${esc(dateOf(c.signedDay))} to ${esc(dateOf(c.endedDay || c.endDay))} · ${esc(c.how || 'Ended')}`)).join('') : '<p class="gp-ma-sm">None yet.</p>'}`;
        } else if (t === 'events') {
            const subsC = activeContracts(s);
            body = `${galaCard()}${subsC.length ? `${h('Bringing')}<div class="gp-ma-btns">${subsC.map((c) => btn('bring', esc(c.with), 'fa-user', s.galas.bring === c.with ? '' : 'alt', c.with)).join('')}</div>` : ''}
                ${h('Dress your submissive')}${subsC.length ? ai('dress') + form('dress', `<label>Who${sel('sub', subsC.map((c) => [c.subId, c.with]))}</label><label>Outfit (with their OK)<input name="outfit" maxlength="120" required placeholder="Emerald silk gown, silver mask" value="${esc(pf.dress || '')}"></label>`, 'Choose outfit', 'fa-shirt', 'alt') + subsC.map((c) => { const b = subById(s, c.subId); return b?.galaOutfit ? `<div class="gp-ma-sm">${esc(b.mask)}: ${esc(b.galaOutfit)}</div>` : ''; }).join('') : '<p class="gp-ma-sm">Sign a contract first.</p>'}
                ${h('Seating chart')}${busyBtn('seating', 'seating', 'Fill the seating with AI', 'fa-wand-magic-sparkles', 'alt')}${s.seating.map((x) => `<div class="gp-ma-sm">• ${esc(x)}</div>`).join('')}
                ${h('Charity pledges')}${ai('pledge')}${form('pledge', `<div class="gp-ma-two"><label>Amount<input name="amount" inputmode="decimal" required placeholder="1000000" value="${esc(String(pf.pledge?.amount || ''))}"></label><label>Cause<input name="cause" maxlength="60" placeholder="Ocean conservation" value="${esc(pf.pledge?.cause || '')}"></label></div>`, 'Pledge', 'fa-hand-holding-heart', 'alt')}${s.pledges.slice(0, 4).map((p) => `<div class="gp-ma-sm">• ${esc(money(p.amount))} to ${esc(p.cause || 'the gala charity')}</div>`).join('')}
                ${h('Club calendar')}${busyBtn('invites', 'invites', 'Fill events with AI', 'fa-wand-magic-sparkles', 'alt')}${s.events.sort((a, b) => a.day - b.day).filter((e) => e.day >= today() - 1).map((e) => row(e.host ? 'fa-champagne-glasses' : 'fa-calendar', esc(e.title), `${esc(e.kind || '')} · ${e.day === today() ? 'today' : esc(dateOf(e.day))}${e.where ? ` · ${esc(e.where)}` : ''}${e.host ? ' · you’re hosting' : e.rsvp === 'yes' ? ' · going' : ''}`, `${e.host || e.rsvp === 'yes' ? '' : btn('evrsvp', 'Go', 'fa-check', 'alt', e.id + ':yes')}${btn('rmevent', '', 'fa-xmark', 'alt', e.id)}`)).join('') || '<p class="gp-ma-sm">Nothing on the calendar.</p>'}
                ${h('Host an event')}${ai('host', 'Plan it with AI')}${form('host', `<label>Kind${sel('kind', ['Yacht party', 'Beach gathering', 'Private dungeon night', 'Dinner at my mansion'], pf.host?.kind || '')}</label><label>Name<input name="title" maxlength="80" value="${esc(pf.host?.title || '')}"></label><div class="gp-ma-two"><label>In how many days<input name="inDays" inputmode="numeric" value="${esc(String(pf.host?.inDays ?? 7))}"></label><label>Where<input name="where" maxlength="60" value="${esc(pf.host?.where || '')}"></label></div>`, 'Send invitations', 'fa-champagne-glasses', 'alt')}
                ${h('Gift shop')}${activeContracts(s).length > 1 ? `<div class="gp-ma-btns">${activeContracts(s).map((c) => btn('giftto', esc(c.with), 'fa-user', (ui.giftTo || activeContracts(s)[0].with) === c.with ? '' : 'alt', c.with)).join('')}</div>` : ''}${buyList('gift', GIFTS)}
                ${s.gifts.length ? h('Gifts given') + s.gifts.slice(0, 6).map((g) => `<div class="gp-ma-sm">• ${esc(g.item)} to ${esc(g.to)}</div>`).join('') : ''}`;
        } else if (t === 'whispers') {
            body = `${gossipBlock('Dominants’ lounge')}
                ${h('Rivals and allies')}${ai('rivals')}${s.rivals.map((r) => row(r.kind === 'ally' ? 'fa-handshake' : 'fa-crosshairs', esc(r.name), `${r.kind === 'ally' ? 'Ally' : 'Rival'}${r.note ? ` · ${esc(r.note)}` : ''}`, btn('rmrival', '', 'fa-xmark', 'alt', r.id))).join('')}
                ${form('rival', `<div class="gp-ma-two"><label>Mask name<input name="name" maxlength="40" required></label><label>They are${sel('kind', [['rival', 'A rival'], ['ally', 'An ally']])}</label></div><label>Note<input name="note" maxlength="120"></label>`, 'Add', 'fa-plus', 'alt')}
                ${h('Founder rumours')}${busyBtn('rumour', 'rumour', 'Fill rumours with AI', 'fa-wand-magic-sparkles', 'alt')}${s.clues.slice(0, 8).map((c) => row('fa-eye', esc(c.text), esc(dateOf(c.day)))).join('') || '<p class="gp-ma-sm">No one knows who founded the club. Yet.</p>'}
                ${h('Law team cases')}${ai('cases')}${s.cases.length ? s.cases.map((c) => row('fa-scale-balanced', esc(c.text), `${c.status === 'open' ? 'Open' : 'Closed'} · ${esc(dateOf(c.day))}`, btn('closecase', c.status === 'open' ? 'Close' : 'Reopen', '', 'alt', c.id))).join('') : '<p class="gp-ma-sm">No cases. Keep it that way.</p>'}`;
        } else if (t === 'msgs') body = msgs();
        else body = settings();
    } else {
        const con = myContract(s);
        if (t === 'me') {
            body = `${fillBtn}${memberCard()}
                ${card(`<div class="gp-ma-row"><span class="gp-ma-grow"><b>${ic('fa-shield-heart')} Safeword: ${esc(s.safe.word || 'Red')}</b><div class="gp-ma-sm">${esc(s.safe.green || 'Green')}: all good · ${esc(s.safe.yellow || 'Yellow')}: slow down · ${esc(s.safe.word || 'Red')}: stop</div></span></div>
                    ${ai('safe', 'Choose my safewords with AI')}<details><summary class="gp-ma-sm">Edit</summary>${form('safe', `<div class="gp-ma-two"><label>Stop<input name="word" maxlength="30" value="${esc(s.safe.word || 'Red')}"></label><label>Slow down<input name="yellow" maxlength="30" value="${esc(s.safe.yellow || 'Yellow')}"></label></div><label>All good<input name="green" maxlength="30" value="${esc(s.safe.green || 'Green')}"></label>`, 'Save', 'fa-check', 'alt')}</details>`)}
                ${h('In the dungeon')}${card(`<div class="gp-ma-sm">Phones and watches are handed to the staff at the door. While it’s with them, your phone is locked.</div>${btn('enter', 'Hand my phone to the staff', 'fa-mask', 'gp-ma-big')}`)}
                ${btn('staff', 'Call dungeon staff', 'fa-bell-concierge', 'gp-ma-big')}
                ${h('How I felt')}${ai('checkin', 'Log it from the story with AI')}${form('checkin', `<label>After the scene${sel('color', [['green', 'Green: felt good'], ['yellow', 'Yellow: mixed'], ['red', 'Red: not OK']])}</label><label>Note<input name="note" maxlength="160"></label>`, 'Log it', 'fa-plus', 'alt')}
                ${s.checkins.slice(0, 8).map((c) => row('fa-circle', `<span style="color:${c.color === 'green' ? '#22c55e' : c.color === 'yellow' ? '#f59e0b' : '#ef4444'}">${c.color === 'green' ? 'Green' : c.color === 'yellow' ? 'Yellow' : 'Red'}</span>`, `${esc(dateOf(c.day))}${c.note ? ` · ${esc(c.note)}` : ''}`, btn('rmcheck', '', 'fa-xmark', 'alt', c.id))).join('')}
                ${h('Aftercare requests')}${ai('aftercare')}${s.aftercare.map((x, i) => row('fa-heart', esc(x), '', btn('rmafter', '', 'fa-xmark', 'alt', String(i)))).join('')}
                ${form('aftercare', '<label>What I need after a scene<input name="text" maxlength="80" required placeholder="A blanket, water, to be held"></label>', 'Add', 'fa-plus', 'alt')}${s.aftercare.length ? btn('shareafter', 'Tell my Dominant', 'fa-share', 'alt') : ''}
                ${h('Know your rights')}${card(RIGHTS.map((r) => `<div class="gp-ma-sm">• ${esc(r)}</div>`).join(''))}${news}`;
        } else if (t === 'contract') {
            const past = pastContracts(s);
            body = con ? `${card(`<div class="gp-ma-sm">Contracted to</div><b style="font-size:18px">${esc(con.with)}</b><div class="gp-ma-sm">Signed ${esc(dateOf(con.signedDay))} · ends ${esc(dateOf(con.endDay))}</div><b style="color:${daysLeft(con) <= 30 ? '#ef4444' : '#3fd0c0'}">${daysLeft(con)} days left</b>`)}
                ${h('Privileges')}${card(`<div class="gp-ma-sm">${con.terms.exclusive ? 'Exclusive' : 'Not exclusive'}${con.terms.allowance ? ` · Allowance ${esc(money(con.terms.allowance))} a month` : ''}${con.terms.living ? ` · ${esc(con.terms.living)}` : ''}</div>${con.terms.gala ? `<div class="gp-ma-sm">At galas: ${esc(con.terms.gala)}</div>` : ''}${con.terms.contact ? `<div class="gp-ma-sm">Outside contact: ${esc(con.terms.contact)}</div>` : ''}${con.terms.other ? `<div class="gp-ma-sm">${esc(con.terms.other)}</div>` : ''}`)}
                ${h('Renewal decision')}${con.offer ? card(`<div class="gp-ma-sm">Their renewal offer</div><b>${esc(con.offer)}</b>`) : ''}<p class="gp-ma-sm">Only you decide whether to renew.</p>
                <div class="gp-ma-btns">${btn('renew', 'Renew', 'fa-file-signature', '')}${btn('renego', 'Renegotiate', 'fa-comments', 'alt')}${btn('dissolve', ui.sure === 'dissolve' ? 'Tap again' : 'Walk away', 'fa-door-open', 'alt')}</div>
                ${ai('proscons', 'Help me decide with AI')}${form('proscons', `<label>Reasons to stay<textarea name="pros" rows="2" maxlength="400">${esc(s.prosCons?.pros || '')}</textarea></label><label>Reasons to go<textarea name="cons" rows="2" maxlength="400">${esc(s.prosCons?.cons || '')}</textarea></label>`, 'Save', 'fa-check', 'alt')}`
                : `${empty('fa-file-signature', 'No contract', 'You’re free. Dominants may approach you, and nothing happens without a signed contract.')}${fillBtn}
                ${ai('mycontract', 'Fill my contract with AI')}${(() => { const d = pf.mycontract || {}; return form('mycontract', `<label>Contracted to (mask name)<input name="with" maxlength="40" required value="${esc(d.with || '')}"></label><div class="gp-ma-two"><label>Signed how many days ago<input name="ago" inputmode="numeric" value="${esc(String(d.ago ?? 0))}"></label><label>Allowance a month<input name="allowance" inputmode="decimal" value="${esc(String(d.allowance || ''))}"></label></div><div class="gp-ma-two"><label>Exclusive${sel('exclusive', [['yes', 'Yes'], ['no', 'No']], d.exclusive || 'yes')}</label><label>Living<input name="living" maxlength="40" value="${esc(d.living || '')}"></label></div><label>At galas<input name="gala" maxlength="160" value="${esc(d.gala || '')}"></label><label>Outside contact<input name="contact" maxlength="160" value="${esc(d.contact || '')}"></label>`, 'Add my contract', 'fa-plus', 'alt'); })()}`;
            const L = s.limits, kinds = [['hard', 'Hard limits'], ['soft', 'Soft limits'], ['yes', 'Yes'], ['no', 'No'], ['maybe', 'Maybe']];
            body += `${h('My limits')}${ai('limits', 'Fill my limits with AI')}<div class="gp-ma-btns">${kinds.map(([k, n]) => btn('limitkind', `${n} (${L[k].length})`, '', ui.limitKind === k ? '' : 'alt', k)).join('')}</div>
                ${L[ui.limitKind].map((x, i) => row(ui.limitKind === 'hard' ? 'fa-ban' : ui.limitKind === 'soft' ? 'fa-hand' : ui.limitKind === 'yes' ? 'fa-check' : ui.limitKind === 'no' ? 'fa-xmark' : 'fa-question', esc(x), '', btn('rmlimit', '', 'fa-xmark', 'alt', `${ui.limitKind}:${i}`))).join('') || `<p class="gp-ma-sm">${ui.limitKind === 'hard' ? 'Hard limits are never crossed, for any reason.' : 'Nothing here yet.'}</p>`}
                ${form('limit', `<input type="hidden" name="kind" value="${ui.limitKind}"><label>Add (comma separated)<input name="text" maxlength="200" required></label>`, 'Add', 'fa-plus', 'alt')}
                ${h('Offers inbox')}${busyBtn('offers', 'checkoffers', 'Fill offers with AI', 'fa-wand-magic-sparkles', 'alt')}
                ${s.offers.map((o) => `<div class="gp-ma-card" ${o.breach ? 'style="border-color:#ef4444"' : ''}><b>${esc(o.from)}</b><div class="gp-ma-sm">${esc(dateOf(o.day))}</div><div>${esc(o.text)}</div>${o.breach ? `<div class="gp-ma-sm" style="color:#ef4444">${ic('fa-triangle-exclamation')} You were under contract: this approach breaks club rules.</div>` : ''}<div class="gp-ma-btns">${o.breach && !o.reported ? btn('report', 'Report to the law team', 'fa-scale-balanced', '', o.id) : ''}${btn('rmoffer', '', 'fa-xmark', 'alt', o.id)}</div></div>`).join('')}
                ${h('Dominant reviews')}<p class="gp-ma-sm">Private notes for renewal season. No one else sees them.</p>${ai('reviews')}${s.reviews.map((r) => row('fa-star', `${esc(r.dom)} ${'★'.repeat(r.stars)}<span style="opacity:.3">${'★'.repeat(5 - r.stars)}</span>`, esc(r.note), btn('rmreview', '', 'fa-xmark', 'alt', r.id))).join('')}
                ${form('review', `<div class="gp-ma-two"><label>Dominant<input name="dom" maxlength="40" required></label><label>Stars${sel('stars', ['5', '4', '3', '2', '1'])}</label></div><label>Notes<input name="note" maxlength="200"></label>`, 'Save review', 'fa-plus', 'alt')}
                ${h('Past contracts')}${past.length ? past.map((c) => row('fa-file', esc(c.with), `${esc(dateOf(c.signedDay))} to ${esc(dateOf(c.endedDay || c.endDay))} · ${esc(c.how || 'Ended')}`)).join('') : '<p class="gp-ma-sm">None yet.</p>'}`;
        } else if (t === 'dom') {
            const rules = s.rules.filter((r) => !r.subId), tasks = s.tasks.filter((x) => !x.subId);
            body = `${con ? card(`<div class="gp-ma-sm">My Dominant</div><b style="font-size:18px">${esc(con.with)}</b>${s.char.mask === con.with ? `<div>${badges(s.char.statuses)}</div>` : ''}`) : ''}
                ${h('Rules and rituals')}${ai('rules')}${rulesList(rules, true) || '<p class="gp-ma-sm">No rules yet. Rules your Dominant sets in the story appear here.</p>'}${form('rule', '<label>Add a rule<input name="text" maxlength="120" required></label>', 'Add', 'fa-plus', 'alt')}
                ${h(`Tasks and rewards · ${s.points} points`)}${ai('tasks')}${tasksList(tasks, true) || '<p class="gp-ma-sm">No tasks right now.</p>'}${form('task', '<div class="gp-ma-two"><label>Task<input name="text" maxlength="120" required></label><label>Points<input name="points" inputmode="numeric" value="10"></label></div>', 'Add', 'fa-plus', 'alt')}
                ${s.points ? ai('reward', 'Suggest a reward with AI') + form('reward', `<div class="gp-ma-two"><label>Ask for a reward<input name="text" maxlength="100" required placeholder="Pick the restaurant" value="${esc(pf.reward?.text || '')}"></label><label>Points<input name="points" inputmode="numeric" value="${esc(String(pf.reward?.points || 30))}"></label></div>`, 'Claim reward', 'fa-star', 'alt') : ''}
                ${h('Wishlist')}${ai('wish')}${s.wish.map((w) => row('fa-gift', esc(w.item), '', btn('rmwish', '', 'fa-xmark', 'alt', w.id))).join('')}${form('wish', '<label>I’d love<input name="item" maxlength="80" required></label>', 'Add', 'fa-plus', 'alt')}${s.wish.length ? btn('sharewish', 'Share my wishlist', 'fa-share', 'alt') : ''}
                ${h('Gifts received')}${ai('gifts', 'Fill from the story with AI')}${s.gifts.filter((g) => g.to === u).map((g) => row('fa-gift', esc(g.item), `From ${esc(g.from)} · ${esc(dateOf(g.day))}`)).join('') || '<p class="gp-ma-sm">Gifts from the story appear here.</p>'}
                ${form('gotgift', '<div class="gp-ma-two"><label>Gift<input name="item" maxlength="80" required></label><label>From<input name="from" maxlength="40"></label></div>', 'Add gift', 'fa-plus', 'alt')}`;
        } else if (t === 'events') {
            body = `${galaCard()}${h('Gala outfit')}${ai('outfit')}${s.galas.outfit ? `<div class="gp-ma-sm">Wearing: ${esc(s.galas.outfit)}</div>` : ''}${form('outfit', `<label>What I'm wearing<input name="outfit" maxlength="120" required value="${esc(s.galas.outfit || '')}" placeholder="Black silk gown, lace mask"></label>`, 'Save outfit', 'fa-shirt', 'alt')}
                ${h('Invites')}${busyBtn('invites', 'invites', 'Fill my invites with AI', 'fa-wand-magic-sparkles', 'alt')}
                ${s.events.sort((a, b) => a.day - b.day).filter((e) => e.day >= today() - 1).map((e) => row('fa-envelope-open-text', esc(e.title), `${e.from ? `From ${esc(e.from)} · ` : ''}${e.day === today() ? 'today' : esc(dateOf(e.day))}${e.where ? ` · ${esc(e.where)}` : ''}${e.rsvp === 'yes' ? ' · going' : e.rsvp === 'no' ? ' · declined' : ''}`, `${e.rsvp ? '' : btn('evrsvp', 'Go', 'fa-check', 'alt', e.id + ':yes') + btn('evrsvp', 'No', 'fa-xmark', 'alt', e.id + ':no')}${btn('rmevent', '', 'fa-trash', 'alt', e.id)}`)).join('') || '<p class="gp-ma-sm">No invites yet.</p>'}`;
        } else if (t === 'club') {
            body = `${gossipBlock('submissives’ circle')}
                ${h('Allowance received')}${con?.terms?.allowance ? `${btn('getallow', con.paid === monthKey() ? 'This month’s allowance arrived' : `Collect this month’s allowance (${money(con.terms.allowance)})`, 'fa-money-bill-transfer', con.paid === monthKey() ? 'alt' : '', '', con.paid === monthKey())}${s.allowance.filter((a) => !a.out).slice(0, 4).map((a) => `<div class="gp-ma-sm">• ${esc(money(a.amount))} from ${esc(a.with)} · ${esc(dateOf(a.day))}</div>`).join('')}` : '<p class="gp-ma-sm">Your contract has no allowance.</p>'}
                ${h('File a complaint')}${ai('complaint', 'Write it from the story with AI')}${form('complaint', `<label>About (mask name, optional)<input name="against" maxlength="40" value="${esc(pf.complaint?.against || '')}"></label><label>What happened<textarea name="text" rows="3" maxlength="300" required>${esc(pf.complaint?.text || '')}</textarea></label><label class="gp-ma-chk"><input type="checkbox" name="anon"><span>Keep my name out of it</span></label>`, 'Send to the law team', 'fa-scale-balanced')}
                ${s.cases.filter((c) => c.mine).map((c) => row('fa-scale-balanced', esc(c.text), `${c.status === 'open' ? 'Open' : 'Closed'}${c.anon ? ' · anonymous' : ''} · ${esc(dateOf(c.day))}`)).join('')}
                ${mapBlock()}`;
        } else if (t === 'msgs') body = msgs();
        else body = settings();
    }
    return { title: s.privacy.disguise && sd === 'dom' ? 'Stocks' : 'Dom Dungeon', tabs: tabs('dungeon', tabList), act, body: `<div class="gp-dd">${body}</div>` };
}

/** Home screen badge: a contract about to end, or an offer waiting. */
export function dungeonBadge() {
    try { const s = dungeon(); if (!s.me.role) return '!'; if (side(s) === 'sub' && s.offers.some((o) => o.breach && !o.reported)) return '!'; return activeContracts(s).some((c) => daysLeft(c) <= 30) ? '!' : ''; } catch { return ''; }
}
/** Leaving the app locks it again (when there's a PIN). */
export function dungeonAway() { ui.unlockedAt = 0; }
export function dungeonDisguised() { try { const s = dungeon(); return !!(s.me.role && s.privacy.disguise && side(s) === 'dom'); } catch { return false; } }
