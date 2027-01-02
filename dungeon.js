// Dom Dungeon: the club app. Two sides in one app: the Dominant side and the submissive side.
// The first time it's opened in a chat you pick your role (Dominant, submissive or Switch), your statuses and
// a mask name. Saved with the chat in getMeta().more.dungeon. The story talks to it with
// <!--tel:dungeon:{...}--> tags (entering and leaving a dungeon, fines, gifts, offers, rules, gossip…).
import { store, save, log, pay, money, str, userName, charName, ask, context, storyTime } from './more-apps.js';
import { kit } from './more-apps-ui.js';
import { getSettings } from './state.js';
import { personaKey, personaName } from './persona-preset.js';
import { saveSettingsDebounced } from '../../../../script.js';

const ui = { role: '', stats: new Set(), sub: '', sure: '', chat: '', line: '', pf: {}, cmp: new Set(), cmpText: '' };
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
const WORKSHOPS = [['Rope basics with a master rigger', 2000], ['Protocol and etiquette', 0], ['Negotiation and consent', 0], ['Aftercare done right', 0], ['Impact play safety', 1500], ['Mask making', 800], ['Primal play: the chase', 1200]];
const SUITES = [['The Moonlight aftercare suite', 3000], ['Ocean-view recovery villa', 7000], ['Spa aftercare package for two', 2500], ['Quiet room with a fireplace', 1800]];
const MASKS = [['Black lace masquerade mask', 1200], ['Venetian gold mask', 4500], ['Silver filigree mask', 3800], ['Leather half mask', 900], ['Feathered gala mask', 2600], ['Crystal-studded mask', 9500], ['Satin eye mask, midnight blue', 400], ['Masked-ball cape', 3200]];

// ── Saved with the persona ──
// Your club setup (role, statuses, mask, limits, safeword, aftercare, wishlist, privacy) is kept per persona,
// so every new chat with that persona starts with it. Contracts, submissives and events stay with each chat.
const clone = (v) => JSON.parse(JSON.stringify(v ?? null));
function profiles() { const st = getSettings(); if (!st.dungeonPersonas || typeof st.dungeonPersonas !== 'object') st.dungeonPersonas = {}; return st.dungeonPersonas; }
export function personaProfile() { try { const k = personaKey(); return k ? profiles()[k] || null : null; } catch { return null; } }
// Our Life things that belong to the persona rather than one chat.
const LIFE_KEEP = ['titles', 'agreement', 'affirm', 'comfort', 'spoil', 'caregiver', 'pet', 'collar', 'service', 'showAllExtras'];
function personaSnap(s) {
    const m = s.me;
    return clone({ me: { role: m.role, statuses: m.statuses, mask: m.mask, side: m.side, number: m.number, joinedDay: m.joinedDay, standing: m.standing, rep: m.rep, worth: m.worth },
        limits: s.limits, safe: s.safe, aftercare: s.aftercare, wish: s.wish, admirers: s.admirers, life: LIFE_KEEP.reduce((o, k) => { if (s.life?.[k] !== undefined) o[k] = s.life[k]; return o; }, {}), privacy: { disguise: !!s.privacy?.disguise, pin: s.privacy?.pin || '', vanish: s.privacy?.vanish }, outfit: s.galas?.outfit || '' });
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
    s.aftercare = d.aftercare || []; s.wish = d.wish || []; if (Array.isArray(d.admirers)) s.admirers = d.admirers; if (d.life && typeof d.life === 'object') s.life = { ...(s.life || {}), ...d.life }; s.privacy = { ...(s.privacy || {}), ...(d.privacy || {}) };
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
    for (const k of ['subs', 'contracts', 'rules', 'tasks', 'wish', 'gifts', 'checkins', 'aftercare', 'events', 'fines', 'pledges', 'seating', 'rooms', 'rentals', 'gossip', 'rivals', 'clues', 'cases', 'scout', 'alerts', 'offers', 'reviews', 'msgs', 'news', 'allowance', 'poachers', 'evidence', 'admirers', 'secretNotes', 'anonGifts', 'refs', 'waiting', 'market', 'interviews', 'auction', 'workshops', 'suites', 'wardrobe']) s[k] = arr(s[k], 80);
    s.profile = s.profile && typeof s.profile === 'object' ? s.profile : {};
    s.life = s.life && typeof s.life === 'object' ? s.life : {};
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
    parts.push('Every member is a consenting adult (18+). Role names such as Little, Baby Girl, Baby Boy or Caregiver describe a dynamic between adults only: every character stays an adult in age, body and description.');
    parts.push(`Next monthly gala: ${gala.inDays === 0 ? 'tonight' : `in ${gala.inDays} days`}.`);
    const L = s.life || {};
    if (L.titles?.mine || L.titles?.theirs) parts.push(`Titles and pet names: ${u} is called "${L.titles.mine || ''}"${L.titles.theirs ? `, and ${u} calls ${c} "${L.titles.theirs}"` : ''}.`);
    if (L.collar?.kind) parts.push(`${u} wears ${c === 'the character' ? 'their Dominant' : c}'s collar: ${L.collar.kind}${L.collar.since ? `, since ${dateOf(L.collar.since)}` : ''}.`);
    if (arr(L.agreement).length) parts.push(`Their agreement (Our Life app): ${arr(L.agreement, 8).map((x) => x.text).join('; ')}.`);
    if (L.jealousy?.level >= 60) parts.push(`${u} is feeling jealous right now (${L.jealousy.level}/100)${L.jealousy.note ? `: ${L.jealousy.note}` : ''}.`);
    const poach = s.poachers.filter((x) => (x.threat ?? 50) >= 50).slice(0, 3);
    if (poach.length) parts.push(`Poachers circling: ${poach.map((x) => `${x.mask}${x.target ? ` (after ${x.target})` : ''}`).join(', ')}. Club rules forbid approaching anyone under contract.`);
    parts.push(`When these happen in the story, add the hidden tag: a fine for ${u} <!--tel:dungeon:{"fine":50000,"why":""}-->; a gift for ${u} <!--tel:dungeon:{"gift":"","from":""}-->; an anonymous gift {"anongift":"","hint":""}; a secret admirer's note {"secretnote":"","who":"mask name (kept hidden)"}; someone showing interest in ${u} {"admirer":"mask name","text":""}; a Dominant's offer to ${u} <!--tel:dungeon:{"offer":"","from":""}-->; someone trying to poach ${u} or ${u}'s partner {"poacher":"mask name","target":"who","text":""}; a rule or task set for ${u} <!--tel:dungeon:{"rule":""}--> or {"task":""}; a note from ${u}'s Dominant {"note":""}; praise for ${u} {"praise":""}; an answer to ${u}'s permission request {"permission":"granted|denied"}; club gossip {"gossip":"","who":"mask name"}; a law team case {"case":""}; a change in ${u}'s standing {"standing":"good|warning|suspended|expelled"} or reputation {"rep":5}.`);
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
    try { contractDates(s); } catch { /* calendar is optional */ }
    return n;
}
const pops = [];
/** Pop-ups from the story, shown by the phone after it syncs. */
export function dungeonPops() { return pops.splice(0); }
function apply(s, j) {
    const u = userName();
    if (j.enter || j.exit) s.inside = false;
    if (num(j.fine) > 0) { const a = num(j.fine); s.fines.unshift({ why: str(j.why || 'Club fine', 80), amount: a, day: today() }); pay(-a, `Dom Dungeon fine: ${str(j.why || 'club fine', 40)}`, 'другое'); note(`Fined ${money(a)}: ${str(j.why || 'club fine', 80)}`); }
    if (str(j.gift)) { s.gifts.unshift({ id: 'g' + id8(), item: str(j.gift, 80), from: str(j.from || charName(), 40), to: u, day: today() }); note(`Gift from ${str(j.from || charName(), 40)}: ${str(j.gift, 80)}`); }
    if (str(j.offer)) { const breach = !!myContract(s); s.offers.unshift({ id: 'o' + id8(), from: str(j.from || 'A Dominant', 40), text: str(j.offer, 240), day: today(), breach }); note(`New offer from ${str(j.from || 'a Dominant', 40)}${breach ? ' (while you are under contract)' : ''}`); }
    if (str(j.rule)) { s.rules.push({ id: 'r' + id8(), text: str(j.rule, 120), subId: '' }); note(`New rule: ${str(j.rule, 120)}`); }
    if (str(j.task)) { s.tasks.push({ id: 't' + id8(), text: str(j.task, 120), points: 10, subId: '' }); note(`New task: ${str(j.task, 120)}`); }
    if (str(j.gossip)) s.gossip.unshift({ who: str(j.who || 'A masked member', 40), text: str(j.gossip, 240), day: today() });
    if (str(j.case)) { s.cases.unshift({ id: 'c' + id8(), text: str(j.case, 240), status: 'open', day: today(), mine: false }); note('The law team opened a case'); }
    if (str(j.alert)) { s.alerts.unshift({ text: str(j.alert, 200), day: today() }); pop('Poaching alert', 'fa-triangle-exclamation'); }
    const pop = (t, i) => { pops.push([str(t, 90), i]); };
    if (str(j.anongift)) { s.anonGifts.unshift({ id: 'y' + id8(), item: str(j.anongift, 80), hint: str(j.hint, 120), day: today() }); note(`An anonymous gift: ${str(j.anongift, 80)}`); pop(`Anonymous gift: ${str(j.anongift, 60)}`, 'fa-gift'); }
    if (str(j.secretnote)) { s.secretNotes.unshift({ id: 'q' + id8(), text: str(j.secretnote, 240), who: str(j.who, 40), guesses: 0, day: today() }); pop('A secret note arrived', 'fa-envelope'); }
    if (str(j.admirer)) { let a = s.admirers.find((x) => x.mask.toLowerCase() === str(j.admirer, 40).toLowerCase()); if (!a) { a = { id: 'a' + id8(), mask: str(j.admirer, 40), note: '', interest: 50, day: today() }; s.admirers.unshift(a); } a.note = str(j.text, 160) || a.note; a.interest = Math.min(100, (a.interest || 50) + 10); pop(`${a.mask} is interested in you`, 'fa-heart'); }
    if (str(j.poacher)) { let x = s.poachers.find((y) => y.mask.toLowerCase() === str(j.poacher, 40).toLowerCase()); if (!x) { x = { id: 'p' + id8(), mask: str(j.poacher, 40), target: str(j.target, 40), threat: 50, note: '' }; s.poachers.unshift(x); } x.threat = Math.min(100, (x.threat || 50) + 15); if (str(j.text)) x.note = str(j.text, 160); s.alerts.unshift({ text: `${x.mask}${x.target ? ` is after ${x.target}` : ' is circling'}${str(j.text) ? `: ${str(j.text, 120)}` : ''}`, day: today() }); pop(`Poacher alert: ${x.mask}`, 'fa-triangle-exclamation'); }
    if (str(j.note)) { const L = s.life; L.notes = arr(L.notes, 60); L.notes.unshift({ id: 'n' + id8(), text: str(j.note, 240), day: today() }); pop('A note from your Dominant', 'fa-feather'); }
    if (str(j.praise)) { const L = s.life; L.praise = arr(L.praise, 80); L.praise.unshift({ id: 'z' + id8(), text: str(j.praise, 160), day: today() }); pop('Praise for the jar', 'fa-jar'); }
    if (['granted', 'denied'].includes(j.permission)) { const r = arr(s.life.perms).find((x) => x.status === 'asked'); if (r) { r.status = j.permission; pop(`Permission ${j.permission}: ${str(r.text, 50)}`, j.permission === 'granted' ? 'fa-circle-check' : 'fa-circle-xmark'); } }
    if (str(j.offer)) pop(`New offer from ${str(j.from || 'a Dominant', 40)}`, 'fa-envelope');
    if (str(j.gift)) pop(`Gift from ${str(j.from || charName(), 40)}`, 'fa-gift');
    if (STANDING[j.standing]) { s.me.standing = j.standing; note(`Your standing is now: ${STANDING[j.standing][0]}`); }
    if (num(j.rep)) s.me.rep = Math.max(0, Math.min(100, (s.me.rep ?? 50) + num(j.rep)));
}

/** The whole phone shows this while a submissive's phone is with the dungeon staff. */
/** Phone surrender was removed: the phone never locks. */
export function dungeonLockHtml() { try { const s = dungeon(); if (s.inside) { s.inside = false; save(); } } catch { /* no chat */ } return ''; }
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
"gossip":[{"who":"mask name","text":""}],"admirers":[{"mask":"","note":"why they're interested","interest":60}],"poachers":[{"mask":"","target":"whose partner they are after","threat":50,"note":""}],
${sd === 'dom' ? '"scout":[{"mask":"submissive mask name","dom":"their Dominant","endsInDays":20,"note":""}]' : '"offers":[]'}}
Give 3-4 events, 4 gossip items, 2 admirers, 1-2 poachers${sd === 'dom' ? ', 3 scouting notes' : ''}. If ${u} and ${c} have no contract yet, set contract.exists to false.`, 2200);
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
    for (const x of arr(o.admirers, 3)) if (str(x?.mask) && !s.admirers.some((y) => y.mask === str(x.mask, 40))) s.admirers.push({ id: 'a' + id8(), mask: str(x.mask, 40), note: str(x.note, 160), interest: Math.max(0, Math.min(100, num(x.interest) || 50)), day: today() });
    for (const x of arr(o.poachers, 3)) if (str(x?.mask) && !s.poachers.some((y) => y.mask === str(x.mask, 40))) s.poachers.push({ id: 'p' + id8(), mask: str(x.mask, 40), target: str(x.target, 40), threat: Math.max(0, Math.min(100, num(x.threat) || 50)), note: str(x.note, 160) });
    for (const x of arr(o.scout, 4)) if (str(x?.mask)) s.scout.push({ id: 'x' + id8(), mask: str(x.mask, 40), dom: str(x.dom, 40), endDay: today() + Math.round(num(x.endsInDays)), note: str(x.note, 120) });
    s.filled = true; sv();
}
async function moreGossip(kind) {
    const s = dungeon(), sd = side(s);
    const o = await ask(`${context('Dom Dungeon')}
Write 4 new pieces of ${`gossip heard in the ${sd === 'dom' ? 'Dominants’ lounge' : 'submissives’ circle'} of the Dom Dungeon, a secret club on a private island. Mask names only, juicy and non-explicit: renewals, galas, rivalries, poaching, fines, scandal risk`}.
Already heard: ${JSON.stringify(s.gossip.slice(0, 8).map((x) => x.text))}
Return JSON only: {"items":[{"who":"mask name","text":""}]}`, 900);
    let n = 0;
    for (const g of arr(o.items, 5)) if (str(g?.text)) { s.gossip.unshift({ who: str(g.who || 'A masked member', 40), text: str(g.text, 240), day: today() }); n++; }
    sv(); return n;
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
Write 3 upcoming Dom Dungeon club events on Dungeon Island for the club calendar: signing nights, private dungeon nights, yacht parties, beach gatherings, workshops or masked balls, hosted by mask-named members.
Return JSON only: {"items":[{"title":"","from":"host mask name","inDays":3,"where":""}]}`, 600);
    let n = 0; for (const e of arr(o.items, 3)) if (str(e?.title)) { s.events.push({ id: 'e' + id8(), title: str(e.title, 80), kind: 'club event', from: str(e.from, 40), day: today() + Math.max(0, Math.round(num(e.inDays))), where: str(e.where, 60), rsvp: '' }); n++; }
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
    cases: (s) => [`Write 2 cases the club law team is handling (breaches, poaching, disputes), mask names only.`, '{"items":[""]}',
        (o) => { let n = 0; for (const x of list(o.items, 2)) { s.cases.unshift({ id: 'c' + id8(), text: str(x, 240), status: 'open', day: today(), mine: false }); n++; } return n; }],
    aftercare: (s) => [`What does ${userName()} need for aftercare after a scene? 3 short items.`, '{"items":[""]}', (o) => { const l = list(o.items, 3).filter((x) => !s.aftercare.includes(x)); s.aftercare.push(...l); return l.length; }],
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
    poachers: (s) => [`Who is trying to poach in the club? List up to 3 members (mask names) circling ${userName()}${side(s) === 'dom' ? "'s submissives" : ' or their Dominant'}, with who they're after and how serious it is (0-100). Known: ${JSON.stringify(s.poachers.map((x) => x.mask))}.`, '{"items":[{"mask":"","target":"","threat":50,"note":""}]}',
        (o) => { let n = 0; for (const x of arr(o.items, 3)) if (ok(x?.mask) && !s.poachers.some((y) => y.mask === str(x.mask, 40))) { s.poachers.unshift({ id: 'p' + id8(), mask: str(x.mask, 40), target: str(x.target, 40), threat: Math.max(0, Math.min(100, num(x.threat) || 50)), note: str(x.note, 160) }); n++; } return n; }],
    admirers: (s) => [`Who in the club is interested in ${userName()}? Up to 3 admirers by mask name, why, and how interested (0-100). Known: ${JSON.stringify(s.admirers.map((x) => x.mask))}.`, '{"items":[{"mask":"","note":"","interest":60}]}',
        (o) => { let n = 0; for (const x of arr(o.items, 3)) if (ok(x?.mask) && !s.admirers.some((y) => y.mask === str(x.mask, 40))) { s.admirers.unshift({ id: 'a' + id8(), mask: str(x.mask, 40), note: str(x.note, 160), interest: Math.max(0, Math.min(100, num(x.interest) || 50)), day: today() }); n++; } return n; }],
    secretnotes: (s) => [`Write 2 anonymous notes a secret admirer in the club leaves for ${userName()}. Give the admirer's real mask name separately (it stays hidden until ${userName()} guesses).`, '{"items":[{"text":"","who":""}]}',
        (o) => { let n = 0; for (const x of arr(o.items, 2)) if (ok(x?.text)) { s.secretNotes.unshift({ id: 'q' + id8(), text: str(x.text, 240), who: str(x.who, 40), guesses: 0, day: today() }); n++; } return n; }],
    anongifts: (s) => [`List 2 anonymous gifts left for ${userName()} at the club, each with a small hint about the sender.`, '{"items":[{"item":"","hint":""}]}',
        (o) => { let n = 0; for (const x of arr(o.items, 2)) if (ok(x?.item)) { s.anonGifts.unshift({ id: 'y' + id8(), item: str(x.item, 80), hint: str(x.hint, 120), day: today() }); n++; } return n; }],
    refs: (s) => [`Write 2-3 references about ${userName()} from past contract partners or club members (mask names): how ${userName()} treated them and kept the rules.`, '{"items":[{"from":"","text":"","stars":5}]}',
        (o) => { let n = 0; for (const x of arr(o.items, 3)) if (ok(x?.text)) { s.refs.unshift({ id: 'f' + id8(), from: str(x.from, 40) || 'A member', text: str(x.text, 240), stars: Math.max(1, Math.min(5, num(x.stars) || 5)) }); n++; } return n; }],
    market: (s) => [`List 3 ${side(s) === 'dom' ? 'submissives' : 'Dominants'} on the Dom Dungeon contract market (mask names), each with what they offer or want, and in how many days they're free (0 if free now).`, '{"items":[{"mask":"","note":"","freeIn":0}]}',
        (o) => { let n = 0; for (const x of arr(o.items, 3)) if (ok(x?.mask) && !s.market.some((y) => y.mask === str(x.mask, 40))) { s.market.unshift({ id: 'm' + id8(), mask: str(x.mask, 40), note: str(x.note, 160), freeDay: today() + Math.max(0, Math.round(num(x.freeIn))) }); n++; } return n; }],
    waiting: (s) => [`Who is waiting for ${userName()}'s current contract to end, hoping to sign with them next? Up to 3 mask names with a note.`, '{"items":[{"mask":"","note":""}]}',
        (o) => { let n = 0; for (const x of arr(o.items, 3)) if (ok(x?.mask) && !s.waiting.some((y) => y.mask === str(x.mask, 40))) { s.waiting.unshift({ id: 'w' + id8(), mask: str(x.mask, 40), note: str(x.note, 160), mine: false }); n++; } return n; }],
    auction: (s) => [`The charity date auction at the next gala: list 4 members (mask names) who put up a date for charity, what the date is and the starting bid in dollars.`, '{"items":[{"mask":"","date":"","bid":50000}]}',
        (o) => { let n = 0; s.auction = s.auction.filter((x) => x.mine || x.won); for (const x of arr(o.items, 4)) if (ok(x?.mask)) { s.auction.push({ id: 'u' + id8(), mask: str(x.mask, 40), date: str(x.date, 120), bid: Math.max(1000, num(x.bid) || 50000) }); n++; } return n; }],
    interview: (s) => [`${userName()} interviews a Dominant before deciding on a contract. Pick a Dominant from the story or the club (mask name) and write their honest answers to: what they expect, how they handle limits, aftercare, and what they offer.`, '{"dom":"","answers":""}',
        (o) => { if (!ok(o.dom)) return 0; ui.pf.interview = { dom: str(o.dom, 40), answers: str(o.answers, 600) }; return 1; }],
    compare: (s) => { const l = s.offers.filter((x) => ui.cmp.has(x.id)); return l.length >= 2 && [`Compare these contract offers for ${userName()} honestly (pros, cons, red flags): ${l.map((x) => `${x.from}: ${x.text}`).join(' || ')}`, '{"text":""}', (o) => { if (!ok(o.text)) return 0; ui.cmpText = str(o.text, 700); return 1; }]; },
    profile: (s) => [`Write ${userName()}'s listing on the club's contract market: a short headline and what they are looking for.`, '{"headline":"","looking":""}', (o) => { s.profile.headline = str(o.headline, 80); s.profile.looking = str(o.looking, 200); return 1; }],
    evidence: (s) => [`From the story, note evidence ${userName()} has against a poacher or rule-breaker in the club (messages seen, who saw what). Leave text empty if there's none.`, '{"about":"","text":""}', (o) => { if (!ok(o.text)) return 0; s.evidence.unshift({ id: 'v' + id8(), about: str(o.about, 40), text: str(o.text, 240), day: today() }); return 1; }],
};
export async function aiFill(key, subId) {
    const s = dungeon(), [k, arg] = String(key).split(':'), b = subById(s, subId ?? ui.sub), f = AI[k];
    const spec = f ? f(s, b, arg) : null; if (!spec) return 0;
    const o = await ask(`${context('Dom Dungeon')}\n${bg(s)}\n${spec[0]}\nReturn JSON only: ${spec[1]}`, 900);
    const n = spec[2](o || {}) || 0; if (s.me.role) sv(); return n;
}

// ── Shared with Our Life and the tabs in other apps ──
const iso = (d) => new Date(d * 864e5).toISOString().slice(0, 10);
/** Put a date in the phone's Calendar once (by key). */
export async function calAdd(key, text, day, who = 'user') {
    const s = dungeon(); s.cal = s.cal && typeof s.cal === 'object' ? s.cal : {}; if (s.cal[key]) return false;
    s.cal[key] = 1;
    try { const P = await import('./plans.js'); P.addPlan({ text, date: iso(day), who, source: 'dungeon' }); save(); return true; } catch { delete s.cal[key]; return false; }
}
// Contract dates go in the Calendar once they're 30 days away or less (a date far ahead can confuse the story clock
// in chats that never say the date). Checked every time the phone syncs.
function contractDates(s) {
    const near = (d) => d >= today() && d - today() <= 30;
    for (const c of s.contracts.filter((x) => x.status === 'active')) {
        if (near(c.endDay)) calAdd(`sign:${c.id}`, `Contract anniversary with ${c.with}: renew or walk away`, c.endDay, 'both');
        if (near(c.endDay - 30)) calAdd(`renew:${c.id}`, `Contract renewal decision due: ${c.with} (30 days left)`, c.endDay - 30, 'both');
    }
}
const spendMoney = (amount, label, cat) => { if (!pay(-amount, label, cat)) kit.toast('Paid (no Bank app to take it from)', 'fa-circle-info'); };
export const dd = { dungeon, side, save: () => sv(), note, today, dateOf, id8, list, num, arr, activeContracts, myContract, subById, roleName, bg, calAdd, spend: spendMoney, GIFTS, SUB_STATUSES, DOM_STATUSES, ui, aiFill, contractDates };

/** Small UI helpers shared by the Dom Dungeon app, Our Life and the club tabs in other apps. */
export function ddKit(ui2 = ui) {
    const { esc, ic, btn, busyBtn, opt, toast } = kit;
    const h = (t) => `<div class="gp-ma-h">${t}</div>`;
    const card = (inner, extra = '') => `<div class="gp-ma-card" ${extra}>${inner}</div>`;
    const row = (icon, title, sub = '', right = '') => `<div class="gp-ma-card gp-ma-row"><span class="gp-ma-dot">${ic(icon)}</span><span class="gp-ma-grow"><b>${title}</b>${sub ? `<div class="gp-ma-sm">${sub}</div>` : ''}</span>${right}</div>`;
    const sel = (name, opts, cur = '') => `<select name="${name}">${opts.map((o) => Array.isArray(o) ? opt(o[0], cur, o[1]) : opt(o, cur)).join('')}</select>`;
    const form = (name, inner, label, icon = 'fa-check', cls = '') => `<form class="gp-ma-form" data-form="${name}">${inner}<button class="gp-ma-btn ${cls}" type="submit">${ic(icon)} ${label}</button></form>`;
    const meter = (pct, color = '#3fd0c0') => `<div style="height:8px;border-radius:4px;background:rgba(127,127,127,.25);margin-top:4px"><div style="height:100%;width:${Math.max(0, Math.min(100, pct))}%;background:${color};border-radius:4px"></div></div>`;
    const ai = (k, label = 'Fill with AI') => busyBtn('ai:' + k, 'ai', label, 'fa-wand-magic-sparkles', 'alt', k);
    const twice = (key, fn) => { if (ui2.sure === key) { ui2.sure = ''; fn(); } else { ui2.sure = key; toast('Tap again to confirm', 'fa-hand-pointer'); } };
    return { h, card, row, sel, form, meter, ai, twice, esc, ic, btn, busyBtn };
}

// ── Screen ──
export function screen() {
    const { esc, ic, btn, busyBtn, empty, tabs, tab, toast, run } = kit;
    const { h, card, row, sel, form, meter, ai, twice } = ddKit();
    const s = dungeon(); dungeonSync();
    const err = (e) => toast(e.message, 'fa-circle-exclamation');
    const badges = (l) => l.map((x) => `<span style="display:inline-block;font-size:11px;padding:2px 8px;border-radius:999px;border:1px solid #3fd0c0;color:#3fd0c0;margin:2px 4px 0 0">${esc(x)}</span>`).join('');
    const buyList = (doName, items, label = 'Buy', icon = 'fa-bag-shopping') => items.map(([n, p], i) => row('fa-gem', esc(n), p ? esc(money(p)) : 'Free', btn(doName, label, icon, 'alt', String(i)))).join('');
    const spend = spendMoney;
    const thr = (n) => (n >= 70 ? '#ef4444' : n >= 40 ? '#f59e0b' : '#3fd0c0');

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
        reset: () => twice('reset', () => { for (const k of Object.keys(s)) delete s[k]; s.personaOff = true; ui.role = ''; ui.stats = new Set(); save(); toast('Club app reset for this chat', 'fa-rotate-left'); }),
        staff: () => { log('called the dungeon staff for help.'); note('You called the dungeon staff'); sv(); toast('Staff are on their way', 'fa-bell-concierge'); },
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
            const w = str(d.with, 40); if (!w) return; const ago = Math.max(0, Math.min(364, num(d.ago)));
            s.contracts.unshift({ id: 'k' + id8(), with: w, subId: '', side: 'sub', signedDay: today() - ago, endDay: today() - ago + 365, terms: { allowance: num(d.allowance), exclusive: d.exclusive === 'yes', living: str(d.living, 40), gala: str(d.gala, 160), contact: str(d.contact, 160), other: '' }, status: 'active' });
            sv(); toast('Contract added', 'fa-file-signature');
        },
        'form:offer': (d) => { const c = s.contracts.find((x) => x.id === d.id); if (!c || !str(d.text)) return; c.offer = str(d.text, 300); log(`made ${c.with} a renewal offer for their contract: ${c.offer}`); sv(); toast('Offer sent. The choice is theirs.', 'fa-envelope'); },
        endcontract: (id) => twice('end:' + id, () => { const c = s.contracts.find((x) => x.id === id); if (!c) return; c.status = 'ended'; c.endedDay = today(); c.how = 'Dissolved'; log(`dissolved their contract with ${c.with}.`); sv(); }),
        renew: () => { const c = myContract(s); if (!c) return; s.contracts.unshift({ ...c, id: 'k' + id8(), signedDay: today(), endDay: today() + 365, offer: '' }); c.status = 'ended'; c.endedDay = today(); c.how = 'Renewed'; log(`chose to renew their contract with ${c.with} for another year.`); sv(); contractDates(s); toast('Renewed for another year', 'fa-file-signature'); },
        renego: () => { const c = myContract(s); if (!c) return; log(`asked ${c.with} to renegotiate their contract before renewing.`); note('You asked to renegotiate'); sv(); toast('They know you want to renegotiate', 'fa-comments'); },
        dissolve: () => twice('dissolve', () => { const c = myContract(s); if (!c) return; c.status = 'ended'; c.endedDay = today(); c.how = 'Not renewed'; log(`chose not to renew their contract with ${c.with}. The relationship is dissolved.`); sv(); toast('Contract dissolved', 'fa-door-open'); }),
        'form:proscons': (d) => { s.prosCons = { pros: str(d.pros, 400), cons: str(d.cons, 400) }; sv(); toast('Saved', 'fa-check'); },
        payallow: (id) => { const c = s.contracts.find((x) => x.id === id); if (!c?.terms?.allowance) return; const k = monthKey(); if (c.paid === k) { toast('Already paid this month', 'fa-circle-info'); return; } c.paid = k; spend(c.terms.allowance, `Allowance: ${c.with}`, 'перевод'); s.allowance.unshift({ amount: c.terms.allowance, with: c.with, day: today(), out: true }); log(`paid ${c.with} their monthly allowance of ${money(c.terms.allowance)}.`); sv(); toast('Allowance paid', 'fa-money-bill-transfer'); },
        getallow: () => { const c = myContract(s); if (!c?.terms?.allowance) return; const k = monthKey(); if (c.paid === k) { toast('Already arrived this month', 'fa-circle-info'); return; } c.paid = k; pay(c.terms.allowance, `Allowance from ${c.with}`, 'перевод'); s.allowance.unshift({ amount: c.terms.allowance, with: c.with, day: today(), out: false }); sv(); toast(`${money(c.terms.allowance)} arrived`, 'fa-money-bill-transfer'); },
        'form:interview': (d) => { if (!str(d.dom)) return; s.interviews.unshift({ id: 'i' + id8(), dom: str(d.dom, 40), answers: str(d.answers, 600), day: today() }); log(`interviewed ${str(d.dom, 40)} about what a contract with them would be like.`); sv(); toast('Interview saved', 'fa-clipboard-question'); },
        rminterview: (id) => { s.interviews = s.interviews.filter((x) => x.id !== id); sv(); },
        // reviews and references
        'form:review': (d) => { if (!str(d.dom)) return; s.reviews.unshift({ id: 'w' + id8(), dom: str(d.dom, 40), stars: Math.max(1, Math.min(5, num(d.stars) || 3)), note: str(d.note, 200) }); sv(); },
        rmreview: (id) => { s.reviews = s.reviews.filter((x) => x.id !== id); sv(); },
        askref: () => { log(`asked a past contract partner for a reference for the club's files.`); toast('Reference requested', 'fa-paper-plane'); },
        rmref: (id) => { s.refs = s.refs.filter((x) => x.id !== id); sv(); },
        // inbox
        rmoffer: (id) => { s.offers = s.offers.filter((x) => x.id !== id); ui.cmp.delete(id); sv(); },
        checkoffers: () => run('offers', async () => { try { toast(`${await checkOffers()} new`, 'fa-envelope'); } catch (e) { err(e); } }),
        report: (id) => { const o = s.offers.find((x) => x.id === id); if (!o) return; s.cases.unshift({ id: 'c' + id8(), text: `Complaint: ${o.from} approached me while I was under contract.`, status: 'open', day: today(), mine: true }); o.reported = true; log(`reported ${o.from} to the law team for approaching them while under contract.`); sv(); toast('Reported to the law team', 'fa-scale-balanced'); },
        react: (a) => { const [id, how] = a.split(':'); const x = s.admirers.find((y) => y.id === id); if (!x) return; x.reaction = how;
            const words = { flirt: `flirted back with ${x.mask}, who has been showing interest in them at the club.`, friendly: `kept things friendly with ${x.mask}, who has been showing interest in them.`, decline: `politely turned down ${x.mask}'s interest.` };
            if (how === 'decline') x.interest = Math.max(0, (x.interest || 50) - 30); if (how === 'flirt') x.interest = Math.min(100, (x.interest || 50) + 10);
            log(words[how] || `answered ${x.mask}.`); sv(); toast('They’ll know', 'fa-heart'); },
        rmadmirer: (id) => { s.admirers = s.admirers.filter((x) => x.id !== id); sv(); },
        thankgift: (id) => { const g = s.anonGifts.find((x) => x.id === id); if (!g) return; g.done = 'thanked'; log(`left a thank-you at the club for whoever sent the anonymous gift (${g.item}).`); sv(); },
        returngift: (id) => { const g = s.anonGifts.find((x) => x.id === id); if (!g) return; g.done = 'returned'; log(`handed the anonymous gift (${g.item}) back to the club staff to return.`); sv(); },
        rmanon: (id) => { s.anonGifts = s.anonGifts.filter((x) => x.id !== id); sv(); },
        rmnote: (id) => { s.secretNotes = s.secretNotes.filter((x) => x.id !== id); sv(); },
        // market
        'form:profile': (d) => { s.profile = { headline: str(d.headline, 80), looking: str(d.looking, 200), open: d.open === 'on' }; if (s.profile.open) log(`listed themselves on the club's contract market: "${s.profile.headline}".`); sv(); toast(s.profile.open ? 'You’re on the market' : 'Saved, not listed', 'fa-id-card'); },
        approachm: (id) => { const x = s.market.find((y) => y.id === id); if (!x) return; if (x.freeDay > today()) { toast(`${x.mask} isn’t free for ${x.freeDay - today()} more days`, 'fa-triangle-exclamation'); return; } x.approached = true; log(`approached ${x.mask} on the club's contract market about a contract.`); sv(); toast('Approached', 'fa-handshake'); },
        waitfor: (id) => { const x = s.market.find((y) => y.id === id); if (!x) return; if (!s.waiting.some((w) => w.mine && w.mask === x.mask)) s.waiting.push({ id: 'w' + id8(), mask: x.mask, note: `Free ${dateOf(x.freeDay)}`, mine: true }); log(`put their name on ${x.mask}'s waiting list for when their contract ends.`); sv(); toast('On their waiting list', 'fa-hourglass-half'); },
        rmmarket: (id) => { s.market = s.market.filter((x) => x.id !== id); sv(); },
        rmwait: (id) => { s.waiting = s.waiting.filter((x) => x.id !== id); sv(); },
        cmp: (id) => { ui.cmp.has(id) ? ui.cmp.delete(id) : ui.cmp.add(id); ui.cmpText = ''; },
        scout: () => run('scout', async () => { try { toast(`${await scoutMore()} found`, 'fa-binoculars'); } catch (e) { err(e); } }),
        approach: (id) => { const x = s.scout.find((y) => y.id === id); if (!x) return; if (x.endDay > today()) { toast(`${x.mask} is still under contract with ${x.dom}. Approaching now is a breach.`, 'fa-triangle-exclamation'); return; } log(`approached ${x.mask}, whose contract with ${x.dom} has ended, about a contract.`); x.approached = true; sv(); toast('Approached', 'fa-handshake'); },
        rmscout: (id) => { s.scout = s.scout.filter((x) => x.id !== id); sv(); },
        rmalert: (i) => { s.alerts.splice(+i, 1); sv(); },
        'form:poacher': (d) => { if (!str(d.mask)) return; s.poachers.unshift({ id: 'p' + id8(), mask: str(d.mask, 40), target: str(d.target, 40), threat: Math.max(0, Math.min(100, num(d.threat) || 50)), note: str(d.note, 160) }); sv(); },
        threat: (a) => { const [id, dlt] = a.split(':'); const x = s.poachers.find((y) => y.id === id); if (x) { x.threat = Math.max(0, Math.min(100, (x.threat ?? 50) + Number(dlt))); sv(); } },
        rmpoacher: (id) => { s.poachers = s.poachers.filter((x) => x.id !== id); sv(); },
        'form:evidence': (d) => { if (!str(d.text)) return; s.evidence.unshift({ id: 'v' + id8(), about: str(d.about, 40), text: str(d.text, 240), day: today() }); sv(); toast('In the locker', 'fa-box-archive'); },
        sendev: (id) => { const e = s.evidence.find((x) => x.id === id); if (!e) return; s.cases.unshift({ id: 'c' + id8(), text: `Evidence${e.about ? ` against ${e.about}` : ''}: ${e.text}`, status: 'open', day: today(), mine: true }); e.sent = true; log(`handed evidence${e.about ? ` about ${e.about}` : ''} to the club law team.`); sv(); toast('Sent to the law team', 'fa-scale-balanced'); },
        rmev: (id) => { s.evidence = s.evidence.filter((x) => x.id !== id); sv(); },
        'form:poach': (d) => { const w = str(d.target, 40); if (!w) return; const key = 'poach:' + w.toLowerCase();
            if (ui.sure !== key) { ui.sure = key; ui.pf.poach = { target: w, partner: str(d.partner, 40), how: str(d.how, 160) }; toast('They’re under contract: this breaks club rules. Tap again to do it anyway.', 'fa-triangle-exclamation'); return; }
            ui.sure = ''; s.me.rep = Math.max(0, (s.me.rep ?? 50) - 10);
            log(`broke club rules and made a move on ${w}${str(d.partner) ? `, who is under contract with ${str(d.partner, 40)}` : ''}${str(d.how) ? `: ${str(d.how, 160)}` : ''}. If they're caught, the law team will open a case.`);
            note(`You made a move on ${w}. Your reputation took a hit.`); sv(); toast('Done. Watch your back.', 'fa-user-secret'); },
        'form:guess': (d) => { const n = s.secretNotes.find((x) => x.id === d.id); if (!n || !str(d.who)) return; n.guesses = (n.guesses || 0) + 1;
            if (n.who && str(d.who).toLowerCase() === n.who.toLowerCase()) { n.revealed = true; toast(`Yes! It was ${n.who}`, 'fa-face-grin-hearts'); log(`worked out that ${n.who} is the one leaving them secret notes.`); }
            else if (n.guesses >= 3 && n.who) { n.revealed = true; toast(`Not quite. It was ${n.who}`, 'fa-eye'); }
            else toast(`Not them. ${3 - n.guesses} guesses left`, 'fa-circle-question'); sv(); },
        // events and the main page
        rsvp: (a) => { const g = nextGala(); s.galas.rsvp = { key: g.key, answer: a }; log(a === 'yes' ? `RSVP'd to the Dom Dungeon's monthly charity gala on ${g.label}${s.galas.bring ? `, bringing ${s.galas.bring}` : ''}.` : `told the club they will miss the monthly gala on ${g.label}.`); if (a === 'yes') calAdd('gala:' + g.key, 'Dom Dungeon charity gala (black tie, masks)', g.day, 'user'); sv(); },
        bring: (n) => { s.galas.bring = n; sv(); },
        attended: () => { const g = nextGala(); if (s.galas.done[g.key]) return; s.galas.done[g.key] = 'attended'; s.galas.attended++; s.me.rep = Math.min(100, (s.me.rep ?? 50) + 2); sv(); toast('Marked as attended', 'fa-check'); },
        missed: () => { const g = nextGala(); if (s.galas.done[g.key]) return; s.galas.done[g.key] = 'missed'; s.galas.missed++; if (side(s) === 'dom') { s.fines.unshift({ why: 'Missed the monthly gala', amount: 100000, day: today() }); spend(100000, 'Dom Dungeon fine: missed gala', 'другое'); log('missed the mandatory monthly gala and was fined by the club.'); } sv(); },
        'form:host': (d) => { const kinds = { 'Yacht party': 250000, 'Beach gathering': 80000, 'Private dungeon night': 150000, 'Dinner at my mansion': 60000, 'Masked ball': 300000 }; const cost = kinds[d.kind] || 50000; const day = today() + Math.max(0, Math.round(num(d.inDays))); spend(cost, `Hosting: ${d.kind}`, 'развлечения'); s.events.push({ id: 'e' + id8(), title: str(d.title, 80) || d.kind, kind: d.kind, day, where: str(d.where, 60), rsvp: 'host', host: true }); calAdd('host:' + id8(), `Hosting: ${str(d.title, 80) || d.kind}`, day, 'user'); log(`is hosting a ${String(d.kind).toLowerCase()} on Dungeon Island: ${str(d.title, 80) || d.kind}.`); sv(); toast('Invitations sent', 'fa-champagne-glasses'); },
        evrsvp: (a) => { const [id, v] = a.split(':'); const e = s.events.find((x) => x.id === id); if (!e) return; e.rsvp = v; if (v === 'yes') { log(`is going to ${e.title}.`); calAdd('ev:' + e.id, e.title, e.day, 'user'); } sv(); },
        rmevent: (id) => { s.events = s.events.filter((x) => x.id !== id); sv(); },
        events: () => run('events', async () => { try { toast(`${await checkInvites()} new`, 'fa-calendar-plus'); } catch (e) { err(e); } }),
        bid: (id) => { const l = s.auction.find((x) => x.id === id); if (!l) return; const amt = Math.round((l.bid || 50000) * 1.2); l.bid = amt; l.won = true; spend(amt, `Charity date auction: ${l.mask}`, 'подарок'); log(`won the charity date auction at the gala with a bid of ${money(amt)}: a date with ${l.mask}${l.date ? ` (${l.date})` : ''}. The money goes to charity.`); s.me.rep = Math.min(100, (s.me.rep ?? 50) + 1); sv(); toast('You won the date', 'fa-gavel'); },
        'form:lot': (d) => { if (!str(d.date)) return; s.auction.unshift({ id: 'u' + id8(), mask: s.me.mask || userName(), date: str(d.date, 120), bid: Math.max(1000, num(d.bid) || 50000), mine: true }); log(`put themselves up for a date in the gala's charity auction: ${str(d.date, 120)}.`); sv(); toast('You’re in the auction', 'fa-gavel'); },
        rmlot: (id) => { s.auction = s.auction.filter((x) => x.id !== id); sv(); },
        workshop: (i) => { const w = WORKSHOPS[+i]; if (!w) return; if (w[1]) spend(w[1], `Club workshop: ${w[0]}`, 'развлечения'); const day = today() + 3 + (+i % 4); s.workshops.unshift({ name: w[0], day }); calAdd('ws:' + i + ':' + day, `Club workshop: ${w[0]}`, day, 'user'); log(`signed up for the club workshop "${w[0]}".`); sv(); toast('Signed up. It’s in your Calendar.', 'fa-chalkboard-user'); },
        poachers: () => run('ai:poachers', async () => { try { const n = await aiFill('poachers'); toast(n ? `${n} poacher${n === 1 ? '' : 's'} added to Market` : 'No one new', 'fa-user-secret'); } catch (e) { err(e); } }),
        // rentals and shop
        room: (i) => { const r = ROOMS[+i]; if (!r) return; spend(r[1], `Dungeon room: ${r[0]}`, 'развлечения'); s.rooms.unshift({ room: r[0], day: today() }); log(`reserved ${r[0]} in the dungeons for tonight.`); sv(); toast(`${r[0]} is yours tonight`, 'fa-key'); },
        rent: (i) => { const r = RENTALS[+i]; if (!r) return; spend(r[1], `Club rental: ${r[0]}`, 'развлечения'); s.rentals.unshift({ item: r[0], day: today() }); log(`rented ${r[0].toLowerCase()} from the club for the night.`); sv(); toast('Rented', 'fa-box'); },
        yacht: (i) => { const y = YACHTS[+i]; if (!y) return; spend(y[1], `Yacht: ${y[0]}`, 'развлечения'); log(`booked a yacht: ${y[0].toLowerCase()}.`); note(`Booked: ${y[0]}`); sv(); toast('Yacht booked', 'fa-sailboat'); },
        suite: (i) => { const x = SUITES[+i]; if (!x) return; spend(x[1], `Aftercare suite: ${x[0]}`, 'развлечения'); s.suites.unshift({ item: x[0], day: today() }); log(`booked ${x[0].toLowerCase()} at the club for aftercare.`); sv(); toast('Booked for aftercare', 'fa-spa'); },
        mask: (i) => { const m = MASKS[+i]; if (!m) return; spend(m[1], `Mask boutique: ${m[0]}`, 'одежда'); s.wardrobe.unshift({ id: 'd' + id8(), item: m[0], day: today() }); log(`bought a ${m[0].toLowerCase()} at the club's mask boutique.`); sv(); toast('Bought. It’s in Vanity → Dungeon.', 'fa-masks-theater'); },
        conc: (i) => { const c = CONCIERGE[+i]; if (!c) return; spend(c[1], `Concierge: ${c[0]}`, 'развлечения'); log(`ordered from the island concierge: ${c[0].toLowerCase()}.`); sv(); toast('On its way', 'fa-bell-concierge'); },
        go: (i) => { const p = PLACES[+i]; if (p) { log(`headed to ${p[0]} on Dungeon Island.`); toast(`Heading to ${p[0]}`, 'fa-location-dot'); } },
        'form:worth': (d) => { const w = num(d.worth); if (w < 1) { toast('Dominants need at least $1 billion', 'fa-circle-exclamation'); return; } s.me.worth = w; sv(); },
        gossip: () => run('gossip', async () => { try { toast(`${await moreGossip('gossip')} new`, 'fa-user-secret'); } catch (e) { err(e); } }),
        // legal
        'form:complaint': (d) => { if (!str(d.text)) return; const ev = d.withev === 'on' ? s.evidence.filter((x) => !x.sent) : []; ev.forEach((x) => { x.sent = true; }); s.cases.unshift({ id: 'c' + id8(), text: str(d.text, 300) + (ev.length ? ` (with ${ev.length} piece${ev.length === 1 ? '' : 's'} of evidence)` : ''), against: str(d.against, 40), anon: d.anon === 'on', status: 'open', day: today(), mine: true }); log(`filed a complaint with the club law team${d.anon === 'on' ? ' anonymously' : ''}${str(d.against) ? ` about ${str(d.against, 40)}` : ''}.`); sv(); toast('The law team has your complaint', 'fa-scale-balanced'); },
        closecase: (id) => { const c = s.cases.find((x) => x.id === id); if (c) { c.status = c.status === 'open' ? 'closed' : 'open'; sv(); } },
        // messenger
        openchat: (id) => { ui.chat = id; },
        chatback: () => { if (s.privacy.vanish !== false) { const t = s.msgs.find((x) => x.id === ui.chat); if (t) t.thread = []; } ui.chat = ''; sv(); },
        vanish: () => { s.privacy.vanish = s.privacy.vanish === false; sv(); },
        'form:newchat': (d) => { const w = str(d.with, 40); if (!w) return; let t = s.msgs.find((x) => x.with === w); if (!t) { t = { id: 'm' + id8(), with: w, thread: [] }; s.msgs.push(t); } ui.chat = t.id; sv(); },
        'form:send': (d) => { const t = s.msgs.find((x) => x.id === ui.chat); if (!t || !str(d.text)) return; t.thread.push({ me: true, text: str(d.text, 600) }); sv(); return run('send', async () => { try { await secureReply(t.id); } catch (e) { err(e); } }); },
    };
    for (const k of Object.keys(act)) if (k.startsWith('form:')) { const f = act[k]; act[k] = (...a) => { const r = f(...a); if (k !== 'form:poach' || !ui.sure) ui.pf = {}; return r; }; }
    const pf = ui.pf;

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

    const sd = side(s), me = s.me;
    const tabList = [['club', 'Club'], ['contract', sd === 'dom' ? 'Contracts' : 'Contract'], ['inbox', 'Inbox'], ['market', 'Market'], ['events', 'Events'], ['rentals', 'Rentals'], ['shop', 'Shop'], ['social', 'Social'], ['legal', 'Legal'], ['settings', 'Settings']];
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
            <div class="gp-ma-two">${btn('rsvp', rs === 'yes' ? 'Going' : 'RSVP yes', 'fa-check', rs === 'yes' ? '' : 'alt', 'yes')}${btn('rsvp', rs === 'no' ? 'Not going' : 'Can’t go', 'fa-xmark', rs === 'no' ? '' : 'alt', 'no')}</div>
            <div class="gp-ma-sm">Your gala outfit is in Vanity → Dungeon. Pledges are in Bank → Pledges.</div>`);
    };
    const subsC = activeContracts(s);
    const msgs = () => {
        const th = s.msgs.find((x) => x.id === ui.chat);
        if (th) return `${btn('chatback', 'All chats', 'fa-arrow-left', 'alt')}${card(`<b>${esc(th.with)}</b><div class="gp-ma-sm">${ic('fa-lock')} End-to-end, club only${s.privacy.vanish !== false ? ' · messages vanish when you leave' : ''}</div>`)}
            ${th.thread.map((m) => `<div style="display:flex;justify-content:${m.me ? 'flex-end' : 'flex-start'}"><div class="gp-ma-card" style="max-width:80%;${m.me ? 'background:#123a39;color:#f6ece4' : ''}">${esc(m.text)}</div></div>`).join('') || '<p class="gp-ma-sm">Say something. Mask names only.</p>'}
            ${ai('msg', 'Write it with AI')}${form('send', `<label>Message<input name="text" maxlength="600" required autocomplete="off" value="${esc(pf.msg || '')}"></label>`, kit.ui.busy === 'send' ? 'Sending…' : 'Send', 'fa-paper-plane')}`;
        const who = [...new Set([s.char.mask, ...subsC.map((c) => c.with), ...s.admirers.map((r) => r.mask), 'Club concierge', 'The law team'].filter(Boolean))];
        return `${h('Secure messenger')}${card(`<b>${ic('fa-lock')} Secure club messenger</b><div class="gp-ma-sm">Only club members, by mask name. Nothing here reaches your normal texts.</div><label class="gp-ma-chk"><input type="checkbox" data-do="vanish" ${s.privacy.vanish !== false ? 'checked' : ''}><span>Messages vanish when I leave a chat</span></label>`)}
            ${s.msgs.map((x) => row('fa-user-secret', esc(x.with), x.thread.length ? esc(x.thread[x.thread.length - 1].text.slice(0, 60)) : 'No messages', btn('openchat', 'Open', 'fa-comment', 'alt', x.id))).join('')}
            ${form('newchat', `<label>New chat with<input name="with" list="dd-who" maxlength="40" required placeholder="mask name"></label><datalist id="dd-who">${who.map((w) => `<option value="${esc(w)}">`).join('')}</datalist>`, 'Start chat', 'fa-plus', 'alt')}`;
    };
    const pastList = () => { const past = pastContracts(s); return `${h('Past contracts')}${past.length ? past.map((c) => row('fa-file', esc(c.with), `${esc(dateOf(c.signedDay))} to ${esc(dateOf(c.endedDay || c.endDay))} · ${esc(c.how || 'Ended')}`)).join('') : '<p class="gp-ma-sm">None yet.</p>'}`; };
    const refsBlock = () => `${h('References')}<p class="gp-ma-sm">What past partners and members say about you, for the club’s files.</p>${ai('refs')}${s.refs.map((r) => row('fa-quote-left', `${esc(r.from)} ${'★'.repeat(r.stars || 5)}`, esc(r.text), btn('rmref', '', 'fa-xmark', 'alt', r.id))).join('')}${btn('askref', 'Ask a past partner for a reference', 'fa-paper-plane', 'alt')}`;
    const hostBlock = () => `${h('Host an event')}${ai('host', 'Plan it with AI')}${form('host', `<label>Kind${sel('kind', ['Yacht party', 'Beach gathering', 'Private dungeon night', 'Dinner at my mansion', 'Masked ball'], pf.host?.kind || '')}</label><label>Name<input name="title" maxlength="80" value="${esc(pf.host?.title || '')}"></label><div class="gp-ma-two"><label>In how many days<input name="inDays" inputmode="numeric" value="${esc(String(pf.host?.inDays ?? 7))}"></label><label>Where<input name="where" maxlength="60" value="${esc(pf.host?.where || '')}"></label></div>`, 'Send invitations', 'fa-champagne-glasses', 'alt')}`;
    const auctionBlock = () => `${h('Charity date auction')}<p class="gp-ma-sm">At the gala, members put up a date for charity. Winning bids go to the gala’s cause.</p>${ai('auction', 'Fill the auction with AI')}
        ${s.auction.map((l) => row(l.mine ? 'fa-user' : 'fa-gavel', `${esc(l.mask)}${l.mine ? ' (you)' : ''}`, `${esc(l.date || 'A date')} · ${l.won ? `won for ${esc(money(l.bid))}` : `bids from ${esc(money(l.bid))}`}`, `${l.mine || l.won ? '' : btn('bid', 'Bid', 'fa-gavel', 'alt', l.id)}${btn('rmlot', '', 'fa-xmark', 'alt', l.id)}`)).join('')}
        <details><summary class="gp-ma-sm">Put yourself up for a date</summary>${form('lot', '<label>The date you offer<input name="date" maxlength="120" required placeholder="Sunset sail and dinner on my yacht"></label><label>Starting bid<input name="bid" inputmode="decimal" value="50000"></label>', 'Enter the auction', 'fa-gavel', 'alt')}</details>`;
    const workshopBlock = () => `${h('Club workshops')}${buyList('workshop', WORKSHOPS, 'Sign up', 'fa-chalkboard-user')}${s.workshops.slice(0, 3).map((w) => `<div class="gp-ma-sm">• Signed up: ${esc(w.name)} · ${esc(dateOf(w.day))}</div>`).join('')}`;
    const islandBlock = () => `${h('Island map')}${PLACES.map(([n, d], i) => row('fa-location-dot', esc(n), esc(d), btn('go', 'Go', 'fa-person-walking', 'alt', String(i)))).join('')}${h('Concierge')}${buyList('conc', CONCIERGE)}`;

    let body = '';
    if (t === 'club') {
        const rep = me.rep ?? 50;
        body = `${fillBtn}${memberCard()}${sd === 'dom' ? ai('me', 'Fill my member record with AI') : ''}
            ${sd === 'dom' ? card(`<div class="gp-ma-row"><span class="gp-ma-grow"><b>${ic('fa-circle-check')} Net worth verified</b><div class="gp-ma-sm">${me.worth ? `$${esc(String(me.worth))} billion · cleared the $1 billion check` : 'Not on file yet'}</div></span></div>${form('worth', `<label>Net worth (billions)<input name="worth" inputmode="decimal" value="${esc(String(me.worth || ''))}"></label>`, 'Update', 'fa-check', 'alt')}`) : ''}
            ${card(`<b>Reputation: ${repLabel(rep)}</b>${meter(rep)}<div class="gp-ma-sm">Goes up with galas, pledges and fair dealing; down with breaches and fines.</div>`)}
            ${galaCard()}${card(`<b>Galas and fines</b><div class="gp-ma-sm">Attended ${s.galas.attended} · Missed ${s.galas.missed} · Fines paid ${esc(money(s.fines.reduce((a, f) => a + f.amount, 0)))}</div>${s.galas.done[gala.key] ? `<div class="gp-ma-sm">This month: ${esc(s.galas.done[gala.key])}</div>` : `<div class="gp-ma-two">${btn('attended', 'I attended', 'fa-check', 'alt')}${btn('missed', 'I missed it', 'fa-xmark', 'alt')}</div>`}${s.fines.slice(0, 4).map((f) => `<div class="gp-ma-sm">• ${esc(f.why)}: ${esc(money(f.amount))}</div>`).join('')}`)}
            ${subsC.length && sd === 'dom' ? `${h('Bringing to the gala')}<div class="gp-ma-btns">${subsC.map((c) => btn('bring', esc(c.with), 'fa-user', s.galas.bring === c.with ? '' : 'alt', c.with)).join('')}</div>` : ''}
            ${news}
            ${sd === 'dom' ? `${h('Draft a contract')}${ai('draft', 'Suggest terms with AI')}${(() => { const d = pf.draft || {}; const known = s.subs.find((b) => d.with && b.mask.toLowerCase() === d.with.toLowerCase() && !subsC.some((c) => c.subId === b.id)); return form('draft', `<div class="gp-ma-two"><label>With${sel('sub', [['', 'Someone new…'], ...s.subs.filter((b) => !subsC.some((c) => c.subId === b.id)).map((b) => [b.id, b.mask])], known?.id || '')}</label><label>New mask name<input name="newsub" maxlength="40" value="${esc(known ? '' : d.with || '')}"></label></div>
                <div class="gp-ma-two"><label>Allowance a month<input name="allowance" inputmode="decimal" placeholder="0" value="${esc(String(d.allowance || ''))}"></label><label>Exclusive${sel('exclusive', [['yes', 'Yes'], ['no', 'No']], d.exclusive || 'yes')}</label></div>
                <label>Living arrangements${sel('living', ['Separate homes', 'Lives with me', 'A villa on the island', 'My mansion on weekends'], d.living || '')}</label>
                <label>Behaviour at galas<input name="gala" maxlength="160" placeholder="At my side, my mask colours" value="${esc(d.gala || '')}"></label><label>Contact outside the club<input name="contact" maxlength="160" placeholder="Secure messenger only" value="${esc(d.contact || '')}"></label><label>Other terms<input name="other" maxlength="200" value="${esc(d.other || '')}"></label>`, 'Sign with the law team', 'fa-file-signature'); })()}`
                : `${h('Dominant reviews')}<p class="gp-ma-sm">Private notes for renewal season. No one else sees them.</p>${ai('reviews')}${s.reviews.map((r) => row('fa-star', `${esc(r.dom)} ${'★'.repeat(r.stars)}<span style="opacity:.3">${'★'.repeat(5 - r.stars)}</span>`, esc(r.note), btn('rmreview', '', 'fa-xmark', 'alt', r.id))).join('')}
                ${form('review', `<div class="gp-ma-two"><label>Dominant<input name="dom" maxlength="40" required></label><label>Stars${sel('stars', ['5', '4', '3', '2', '1'])}</label></div><label>Notes<input name="note" maxlength="200"></label>`, 'Save review', 'fa-plus', 'alt')}`}
            ${refsBlock()}${hostBlock()}${auctionBlock()}${workshopBlock()}
            ${h('Poachers')}${busyBtn('ai:poachers', 'poachers', 'Fill poachers with AI', 'fa-wand-magic-sparkles', 'alt')}<p class="gp-ma-sm">They go on your watchlist in Market.</p>
            ${btn('staff', 'Call dungeon staff', 'fa-bell-concierge', 'gp-ma-big')}
            ${islandBlock()}`;
    } else if (t === 'contract') {
        if (sd === 'dom') {
            body = `${card(`<div class="gp-ma-sm">${ic('fa-scale-balanced')} Every contract is drawn up and witnessed by the club law team and lasts exactly one year. Nothing happens without one. Draft a new one on the Club page.</div>`)}
                ${h('Renewal countdowns')}${subsC.length ? subsC.map((c) => { const dl = daysLeft(c); return `<div class="gp-ma-card"><div class="gp-ma-row"><b class="gp-ma-grow">${esc(c.with)}</b><b style="color:${dl <= 30 ? '#ef4444' : dl <= 60 ? '#f59e0b' : '#3fd0c0'}">${dl} days</b></div>
                    <div class="gp-ma-sm">Signed ${esc(dateOf(c.signedDay))} · ends ${esc(dateOf(c.endDay))} · ${c.terms.exclusive ? 'Exclusive' : 'Not exclusive'}${c.terms.allowance ? ` · ${esc(money(c.terms.allowance))}/month` : ''}${c.terms.living ? ` · ${esc(c.terms.living)}` : ''}</div>
                    ${c.terms.gala ? `<div class="gp-ma-sm">At galas: ${esc(c.terms.gala)}</div>` : ''}${c.terms.contact ? `<div class="gp-ma-sm">Outside contact: ${esc(c.terms.contact)}</div>` : ''}
                    <div class="gp-ma-btns">${c.terms.allowance ? btn('payallow', c.paid === monthKey() ? 'Allowance paid' : 'Pay allowance', 'fa-money-bill-transfer', 'alt', c.id, c.paid === monthKey()) : ''}${btn('endcontract', ui.sure === 'end:' + c.id ? 'Tap again' : 'Dissolve', 'fa-xmark', 'alt', c.id)}</div>
                    ${c.offer ? `<div class="gp-ma-sm">Your renewal offer: ${esc(c.offer)}</div>` : ''}${dl <= 90 ? ai('offer:' + c.id, 'Write the offer with AI') + form('offer', `<input type="hidden" name="id" value="${c.id}"><label>Renewal offer (they decide)<input name="text" maxlength="300" required placeholder="What you offer for another year" value="${esc(pf['offer:' + c.id] || '')}"></label>`, 'Send offer', 'fa-envelope', 'alt') : ''}</div>`; }).join('') : '<p class="gp-ma-sm">No active contracts.</p>'}
                ${pastList()}`;
        } else {
            const con = myContract(s);
            body = con ? `${card(`<div class="gp-ma-sm">Contracted to</div><b style="font-size:18px">${esc(con.with)}</b><div class="gp-ma-sm">Signed ${esc(dateOf(con.signedDay))} · ends ${esc(dateOf(con.endDay))}</div>`)}
                ${h('Freedom countdown')}${daysLeft(con) <= 0 ? card(`<b>${ic('fa-door-open')} Your year is up</b><div class="gp-ma-sm">You’re free to choose: renew, renegotiate or walk away.</div>`) : card(`<div style="text-align:center"><b style="font-size:28px;color:${daysLeft(con) <= 30 ? '#ef4444' : '#3fd0c0'}">${daysLeft(con)}</b><div class="gp-ma-sm">day${daysLeft(con) === 1 ? '' : 's'} until you’re free to choose again</div></div>${meter(100 - Math.round(daysLeft(con) / 3.65))}<div class="gp-ma-sm">${365 - daysLeft(con)} of 365 days done</div>`)}
                ${h('Privileges')}${card(`<div class="gp-ma-sm">${con.terms.exclusive ? 'Exclusive' : 'Not exclusive'}${con.terms.allowance ? ` · Allowance ${esc(money(con.terms.allowance))} a month` : ''}${con.terms.living ? ` · ${esc(con.terms.living)}` : ''}</div>${con.terms.gala ? `<div class="gp-ma-sm">At galas: ${esc(con.terms.gala)}</div>` : ''}${con.terms.contact ? `<div class="gp-ma-sm">Outside contact: ${esc(con.terms.contact)}</div>` : ''}${con.terms.other ? `<div class="gp-ma-sm">${esc(con.terms.other)}</div>` : ''}`)}
                ${con.terms.allowance ? `${h('Allowance')}${btn('getallow', con.paid === monthKey() ? 'This month’s allowance arrived' : `Collect this month’s allowance (${money(con.terms.allowance)})`, 'fa-money-bill-transfer', con.paid === monthKey() ? 'alt' : '', '', con.paid === monthKey())}` : ''}
                ${h('Renewal decision')}${con.offer ? card(`<div class="gp-ma-sm">Their renewal offer</div><b>${esc(con.offer)}</b>`) : ''}<p class="gp-ma-sm">Only you decide whether to renew.</p>
                <div class="gp-ma-btns">${btn('renew', 'Renew', 'fa-file-signature', '')}${btn('renego', 'Renegotiate', 'fa-comments', 'alt')}${btn('dissolve', ui.sure === 'dissolve' ? 'Tap again' : 'Walk away', 'fa-door-open', 'alt')}</div>
                ${ai('proscons', 'Help me decide with AI')}${form('proscons', `<label>Reasons to stay<textarea name="pros" rows="2" maxlength="400">${esc(s.prosCons?.pros || '')}</textarea></label><label>Reasons to go<textarea name="cons" rows="2" maxlength="400">${esc(s.prosCons?.cons || '')}</textarea></label>`, 'Save', 'fa-check', 'alt')}`
                : `${empty('fa-file-signature', 'No contract', 'You’re free. Dominants may approach you, and nothing happens without a signed contract.')}${fillBtn}
                ${ai('mycontract', 'Fill my contract with AI')}${(() => { const d = pf.mycontract || {}; return form('mycontract', `<label>Contracted to (mask name)<input name="with" maxlength="40" required value="${esc(d.with || '')}"></label><div class="gp-ma-two"><label>Signed how many days ago<input name="ago" inputmode="numeric" value="${esc(String(d.ago ?? 0))}"></label><label>Allowance a month<input name="allowance" inputmode="decimal" value="${esc(String(d.allowance || ''))}"></label></div><div class="gp-ma-two"><label>Exclusive${sel('exclusive', [['yes', 'Yes'], ['no', 'No']], d.exclusive || 'yes')}</label><label>Living<input name="living" maxlength="40" value="${esc(d.living || '')}"></label></div><label>At galas<input name="gala" maxlength="160" value="${esc(d.gala || '')}"></label><label>Outside contact<input name="contact" maxlength="160" value="${esc(d.contact || '')}"></label>`, 'Add my contract', 'fa-plus', 'alt'); })()}`;
            const iv = pf.interview || {};
            body += `${h('Interview a Dominant')}<p class="gp-ma-sm">Before you sign, ask what they expect, how they handle limits and aftercare, and what they offer.</p>${ai('interview', 'Hold the interview with AI')}
                ${form('interview', `<label>Dominant (mask name)<input name="dom" maxlength="40" required value="${esc(iv.dom || '')}"></label><label>What they said<textarea name="answers" rows="3" maxlength="600">${esc(iv.answers || '')}</textarea></label>`, 'Save the interview', 'fa-clipboard-question', 'alt')}
                ${s.interviews.map((x) => `<div class="gp-ma-card"><div class="gp-ma-row"><b class="gp-ma-grow">${esc(x.dom)}</b>${btn('rminterview', '', 'fa-xmark', 'alt', x.id)}</div><div class="gp-ma-sm">${esc(dateOf(x.day))}</div><div>${esc(x.answers)}</div></div>`).join('')}
                ${pastList()}`;
        }
    } else if (t === 'inbox') {
        body = `${sd === 'sub' ? `${h('Offers inbox')}${busyBtn('offers', 'checkoffers', 'Fill offers with AI', 'fa-wand-magic-sparkles', 'alt')}
            ${s.offers.map((o) => `<div class="gp-ma-card" ${o.breach ? 'style="border-color:#ef4444"' : ''}><b>${esc(o.from)}</b><div class="gp-ma-sm">${esc(dateOf(o.day))}</div><div>${esc(o.text)}</div>${o.breach ? `<div class="gp-ma-sm" style="color:#ef4444">${ic('fa-triangle-exclamation')} You were under contract: this approach breaks club rules.</div>` : ''}<div class="gp-ma-btns">${o.breach && !o.reported ? btn('report', 'Report to the law team', 'fa-scale-balanced', '', o.id) : ''}${btn('rmoffer', '', 'fa-xmark', 'alt', o.id)}</div></div>`).join('') || '<p class="gp-ma-sm">No offers yet.</p>'}` : ''}
            ${h('Admirers')}<p class="gp-ma-sm">Members who’ve shown interest in you. Your reaction goes into the story.</p>${ai('admirers', 'Fill admirers with AI')}
            ${s.admirers.map((a) => `<div class="gp-ma-card"><div class="gp-ma-row"><b class="gp-ma-grow">${ic('fa-heart')} ${esc(a.mask)}</b>${btn('rmadmirer', '', 'fa-xmark', 'alt', a.id)}</div>${a.note ? `<div class="gp-ma-sm">${esc(a.note)}</div>` : ''}<div class="gp-ma-sm">Interest ${a.interest ?? 50}/100${a.reaction ? ` · you ${a.reaction === 'flirt' ? 'flirted back' : a.reaction === 'friendly' ? 'kept it friendly' : 'turned them down'}` : ''}</div>${meter(a.interest ?? 50, '#e0569a')}
                <div class="gp-ma-btns">${btn('react', 'Flirt back', 'fa-face-smile-wink', 'alt', a.id + ':flirt')}${btn('react', 'Keep it friendly', 'fa-handshake', 'alt', a.id + ':friendly')}${btn('react', 'Decline', 'fa-hand', 'alt', a.id + ':decline')}</div></div>`).join('') || '<p class="gp-ma-sm">No admirers yet. Interest from the story shows up here.</p>'}
            ${h('Secret notes')}${ai('secretnotes', 'Fill secret notes with AI')}${s.secretNotes.map((n) => row('fa-envelope', esc(n.text), `${esc(dateOf(n.day))}${n.revealed ? ` · from ${esc(n.who)}` : ' · unsigned (guess who in Market)'}`, btn('rmnote', '', 'fa-xmark', 'alt', n.id))).join('') || '<p class="gp-ma-sm">No notes yet.</p>'}
            ${h('Anonymous gifts')}${ai('anongifts', 'Fill anonymous gifts with AI')}${s.anonGifts.map((g) => `<div class="gp-ma-card"><b>${ic('fa-gift')} ${esc(g.item)}</b><div class="gp-ma-sm">${esc(dateOf(g.day))}${g.hint ? ` · ${esc(g.hint)}` : ''}${g.done ? ` · ${esc(g.done)}` : ''}</div><div class="gp-ma-btns">${g.done ? '' : btn('thankgift', 'Leave a thank-you', 'fa-heart', 'alt', g.id) + btn('returngift', 'Return it', 'fa-rotate-left', 'alt', g.id)}${btn('rmanon', '', 'fa-xmark', 'alt', g.id)}</div></div>`).join('') || '<p class="gp-ma-sm">Nothing yet.</p>'}
            ${msgs()}`;
    } else if (t === 'market') {
        const p = s.profile || {}, offersC = s.offers.filter((o) => ui.cmp.has(o.id));
        const interest = [...s.admirers.map((a) => [a.mask, a.interest ?? 50, 'Admirer', '#e0569a']), ...s.poachers.map((x) => [x.mask, x.threat ?? 50, x.target ? `After ${x.target}` : 'Poacher', thr(x.threat ?? 50)])];
        body = `${h('Contract market')}<p class="gp-ma-sm">${sd === 'dom' ? 'Submissives' : 'Dominants'} whose contracts have ended, or soon will. No one may be approached while under contract.</p>${ai('market', 'Fill the market with AI')}
            ${s.market.map((x) => { const dl = x.freeDay - today(); return row('fa-user', esc(x.mask), `${dl > 0 ? `Free in ${dl} days` : 'Free now'}${x.note ? ` · ${esc(x.note)}` : ''}${x.approached ? ' · approached' : ''}`, `${dl > 0 ? btn('waitfor', 'Wait', 'fa-hourglass-half', 'alt', x.id) : btn('approachm', 'Approach', 'fa-handshake', '', x.id)}${btn('rmmarket', '', 'fa-xmark', 'alt', x.id)}`); }).join('') || '<p class="gp-ma-sm">The market is quiet.</p>'}
            ${sd === 'dom' ? `${h('Scouting')}<p class="gp-ma-sm">You may approach a submissive only once their contract has ended.</p>${busyBtn('scout', 'scout', 'Scout submissives with AI', 'fa-wand-magic-sparkles', 'alt')}
            ${s.scout.map((x) => { const dl = x.endDay - today(); return row('fa-binoculars', esc(x.mask), `${dl > 0 ? `Contracted to ${esc(x.dom)} for ${dl} more days` : `Free: contract with ${esc(x.dom)} ended`}${x.note ? ` · ${esc(x.note)}` : ''}${x.approached ? ' · approached' : ''}`, `${btn('approach', 'Approach', 'fa-handshake', dl > 0 ? 'alt' : '', x.id)}${btn('rmscout', '', 'fa-xmark', 'alt', x.id)}`); }).join('')}` : ''}
            ${h('My market profile')}${ai('profile', 'Write it with AI')}${form('profile', `<label>Headline<input name="headline" maxlength="80" value="${esc(p.headline || '')}" placeholder="Devoted, discreet, looking for structure"></label><label>Looking for<input name="looking" maxlength="200" value="${esc(p.looking || '')}"></label><label class="gp-ma-chk"><input type="checkbox" name="open" ${p.open ? 'checked' : ''}><span>List me on the market (open to offers)</span></label>`, 'Save profile', 'fa-id-card', 'alt')}
            ${sd === 'sub' ? `${h('Compare offers')}${s.offers.length >= 2 ? `<p class="gp-ma-sm">Tick two or more offers.</p>${s.offers.map((o) => `<div class="gp-ma-card ${ui.cmp.has(o.id) ? 'on' : ''}"><label class="gp-ma-chk"><input type="checkbox" data-do="cmp" data-arg="${o.id}" ${ui.cmp.has(o.id) ? 'checked' : ''}><span class="gp-ma-grow"><b>${esc(o.from)}</b><div class="gp-ma-sm">${esc(o.text)}</div></span></label></div>`).join('')}
                ${offersC.length >= 2 ? `<div class="gp-ma-two">${offersC.slice(0, 2).map((o) => card(`<b>${esc(o.from)}</b><div class="gp-ma-sm">${esc(o.text)}</div>${o.breach ? '<div class="gp-ma-sm" style="color:#ef4444">Approached you under contract</div>' : ''}`)).join('')}</div>${ai('compare', 'Compare them with AI')}${ui.cmpText ? card(`<div class="gp-ma-sm">${esc(ui.cmpText)}</div>`) : ''}` : ''}` : '<p class="gp-ma-sm">You need two offers in your Inbox to compare.</p>'}` : ''}
            ${h('Poacher watchlist')}${sd === 'dom' ? s.alerts.slice(0, 4).map((a, i) => row('fa-triangle-exclamation', esc(a.text), esc(dateOf(a.day)), btn('rmalert', '', 'fa-xmark', 'alt', String(i)))).join('') : ''}${ai('poachers', 'Fill poachers with AI')}
            ${s.poachers.map((x) => `<div class="gp-ma-card"><div class="gp-ma-row"><b class="gp-ma-grow">${ic('fa-user-secret')} ${esc(x.mask)}</b>${btn('threat', '', 'fa-minus', 'alt', x.id + ':-10')}${btn('threat', '', 'fa-plus', 'alt', x.id + ':10')}${btn('rmpoacher', '', 'fa-xmark', 'alt', x.id)}</div><div class="gp-ma-sm">${x.target ? `After ${esc(x.target)} · ` : ''}Threat ${x.threat ?? 50}/100${x.note ? ` · ${esc(x.note)}` : ''}</div>${meter(x.threat ?? 50, thr(x.threat ?? 50))}</div>`).join('') || '<p class="gp-ma-sm">No one is circling. For now. Poachers from the story pop up here.</p>'}
            ${form('poacher', `<div class="gp-ma-two"><label>Mask name<input name="mask" maxlength="40" required></label><label>After who<input name="target" maxlength="40"></label></div><label>Note<input name="note" maxlength="160"></label>`, 'Add to watchlist', 'fa-plus', 'alt')}
            ${h('Evidence locker')}${ai('evidence', 'Log evidence from the story with AI')}${s.evidence.map((e) => row('fa-box-archive', `${e.about ? `${esc(e.about)}: ` : ''}${esc(e.text)}`, `${esc(dateOf(e.day))}${e.sent ? ' · with the law team' : ''}`, `${e.sent ? '' : btn('sendev', 'Send', 'fa-scale-balanced', 'alt', e.id)}${btn('rmev', '', 'fa-xmark', 'alt', e.id)}`)).join('')}
            ${form('evidence', '<label>About (mask name)<input name="about" maxlength="40"></label><label>What you have<input name="text" maxlength="240" required placeholder="Saw them slip a note to my submissive"></label>', 'Lock it away', 'fa-box-archive', 'alt')}
            ${h('Be the poacher')}<p class="gp-ma-sm">Make a move on someone who’s under contract. It breaks club rules: your reputation drops, and if you’re caught the law team opens a case.</p>
            ${form('poach', `<div class="gp-ma-two"><label>Who<input name="target" maxlength="40" required value="${esc(pf.poach?.target || '')}"></label><label>Their partner<input name="partner" maxlength="40" value="${esc(pf.poach?.partner || '')}"></label></div><label>Your move<input name="how" maxlength="160" value="${esc(pf.poach?.how || '')}" placeholder="A note slipped under their glass at the gala"></label>`, ui.sure?.startsWith('poach:') ? 'Tap again: do it anyway' : 'Make my move', 'fa-user-secret', 'alt')}
            ${h('Interest meter')}${interest.length ? interest.sort((a, b) => b[1] - a[1]).map(([m, n, k, c]) => `<div class="gp-ma-card"><div class="gp-ma-row"><b class="gp-ma-grow">${esc(m)}</b><span class="gp-ma-sm">${esc(k)} · ${n}</span></div>${meter(n, c)}</div>`).join('') : '<p class="gp-ma-sm">No one yet.</p>'}
            ${h('Guess the admirer')}${s.secretNotes.length ? s.secretNotes.map((n) => `<div class="gp-ma-card"><div>${esc(n.text)}</div>${n.revealed ? `<div class="gp-ma-sm">${ic('fa-eye')} It was ${esc(n.who || 'someone who stays a mystery')}</div>` : form('guess', `<input type="hidden" name="id" value="${n.id}"><label>Who sent it? (${3 - (n.guesses || 0)} guesses left)<input name="who" maxlength="40" required list="dd-adm"></label><datalist id="dd-adm">${[...s.admirers.map((a) => a.mask), ...s.poachers.map((x) => x.mask)].map((w) => `<option value="${esc(w)}">`).join('')}</datalist>`, 'Guess', 'fa-circle-question', 'alt')}</div>`).join('') : '<p class="gp-ma-sm">Secret notes in your Inbox can be guessed here.</p>'}
            ${h('The waiting list')}${ai('waiting', 'Fill who’s waiting with AI')}${s.waiting.map((w) => row(w.mine ? 'fa-hourglass-half' : 'fa-user-clock', esc(w.mask), `${w.mine ? 'You’re waiting for them' : 'Waiting for you'}${w.note ? ` · ${esc(w.note)}` : ''}`, btn('rmwait', '', 'fa-xmark', 'alt', w.id))).join('') || '<p class="gp-ma-sm">No one’s waiting yet.</p>'}`;
    } else if (t === 'events') {
        body = `${galaCard()}
            ${h('Club calendar')}${busyBtn('events', 'events', 'Fill events with AI', 'fa-wand-magic-sparkles', 'alt')}${s.events.sort((a, b) => a.day - b.day).filter((e) => e.day >= today() - 1).map((e) => row(e.host ? 'fa-champagne-glasses' : 'fa-calendar', esc(e.title), `${esc(e.kind || '')}${e.from ? ` · ${esc(e.from)}` : ''} · ${e.day === today() ? 'today' : esc(dateOf(e.day))}${e.where ? ` · ${esc(e.where)}` : ''}${e.host ? ' · you’re hosting' : e.rsvp === 'yes' ? ' · going' : e.rsvp === 'no' ? ' · not going' : ''}`, `${e.host || e.rsvp ? '' : btn('evrsvp', 'Go', 'fa-check', 'alt', e.id + ':yes') + btn('evrsvp', '', 'fa-xmark', 'alt', e.id + ':no')}${btn('rmevent', '', 'fa-trash', 'alt', e.id)}`)).join('') || '<p class="gp-ma-sm">Nothing on the calendar.</p>'}
            ${card(`<div class="gp-ma-sm">${ic('fa-circle-info')} Invitations go to the Invites app. Date nights, brunches, collaring ceremonies, chase nights and mentor lessons are in Events → Our nights. Events you’re going to are added to your Calendar.</div>`)}`;
    } else if (t === 'rentals') {
        body = `${h('Yacht charters')}${buyList('yacht', YACHTS, 'Book', 'fa-sailboat')}
            ${h('Reserve a dungeon room')}${ROOMS.map(([n, p], i) => row('fa-door-closed', esc(n), `${esc(money(p))} a night`, btn('room', 'Reserve', 'fa-key', 'alt', String(i)))).join('')}
            ${h('Equipment rental')}${RENTALS.map(([n, p], i) => row('fa-box', esc(n), esc(money(p)), btn('rent', 'Rent', 'fa-plus', 'alt', String(i)))).join('')}
            ${h('Aftercare suites')}${SUITES.map(([n, p], i) => row('fa-spa', esc(n), esc(money(p)), btn('suite', 'Book', 'fa-calendar-check', 'alt', String(i)))).join('')}
            ${[...s.rooms.slice(0, 2).map((r) => `Room: ${r.room}`), ...s.rentals.slice(0, 2).map((r) => `Rented: ${r.item}`), ...s.suites.slice(0, 2).map((r) => `Suite: ${r.item}`)].map((x) => `<div class="gp-ma-sm">• ${esc(x)}</div>`).join('')}`;
    } else if (t === 'shop') {
        body = `${h('Mask boutique')}<p class="gp-ma-sm">Masks and gala pieces. What you buy goes to Vanity → Dungeon.</p>${MASKS.map(([n, p], i) => row('fa-masks-theater', esc(n), esc(money(p)), btn('mask', 'Buy', 'fa-bag-shopping', 'alt', String(i)))).join('')}
            ${s.wardrobe.length ? h('Yours') + s.wardrobe.slice(0, 8).map((w) => `<div class="gp-ma-sm">• ${esc(w.item)}</div>`).join('') : ''}`;
    } else if (t === 'social') {
        body = `${news || `${h('Latest')}<p class="gp-ma-sm">Club news shows up here.</p>`}
            ${h(sd === 'dom' ? 'Latest gossip · Dominants’ lounge' : 'Latest gossip · submissives’ circle')}${busyBtn('gossip', 'gossip', 'Fill gossip with AI', 'fa-wand-magic-sparkles', 'alt')}${s.gossip.slice(0, 10).map((g) => row('fa-user-secret', esc(g.who), esc(g.text))).join('') || '<p class="gp-ma-sm">Nothing heard yet.</p>'}`;
    } else if (t === 'legal') {
        const open = s.evidence.filter((x) => !x.sent).length;
        body = `${h('File a complaint')}${ai('complaint', 'Write it from the story with AI')}${form('complaint', `<label>About (mask name, optional)<input name="against" maxlength="40" value="${esc(pf.complaint?.against || '')}"></label><label>What happened<textarea name="text" rows="3" maxlength="300" required>${esc(pf.complaint?.text || '')}</textarea></label><label class="gp-ma-chk"><input type="checkbox" name="anon"><span>Keep my name out of it</span></label>${open ? `<label class="gp-ma-chk"><input type="checkbox" name="withev" checked><span>Attach my evidence (${open})</span></label>` : ''}`, 'Send to the law team', 'fa-scale-balanced')}
            ${h('Law team cases')}${ai('cases')}${s.cases.length ? s.cases.map((c) => row('fa-scale-balanced', esc(c.text), `${c.status === 'open' ? 'Open' : 'Closed'}${c.anon ? ' · anonymous' : ''}${c.mine ? ' · yours' : ''} · ${esc(dateOf(c.day))}`, btn('closecase', c.status === 'open' ? 'Close' : 'Reopen', '', 'alt', c.id))).join('') : '<p class="gp-ma-sm">No cases. Keep it that way.</p>'}`;
    } else {
        body = `${memberCard()}${btn('editrole', 'Change role, statuses or mask', 'fa-pen', 'gp-ma-big alt')}
            ${me.role === 'switch' ? btn('flip', `Switch to the ${sd === 'dom' ? 'submissive' : 'Dominant'} side`, 'fa-arrows-rotate', 'gp-ma-big') : ''}
            ${s.char.role ? card(`<div class="gp-ma-sm">${esc(charName() || 'The character')} in the club</div><b>${esc(s.char.mask || charName())}</b><div>${badges([roleName(s.char.role), ...s.char.statuses])}</div>`) : ''}
            ${busyBtn('fill', 'fill', s.filled ? 'Fill everything again with AI' : 'Fill everything with AI', 'fa-wand-magic-sparkles', 'alt')}
            ${h('Saved with your persona')}${card(`<label class="gp-ma-chk"><input type="checkbox" data-do="personaoff" ${s.personaOff ? '' : 'checked'}><span class="gp-ma-grow"><b>Save my club setup with ${esc(personaName())}</b><div class="gp-ma-sm">Your role, statuses, mask, admirers, aftercare, titles and Our Life setup. Every new chat with ${esc(personaName())} starts with them. Contracts, submissives and events stay with each chat.</div></span></label>${s.personaLoaded ? `<div class="gp-ma-sm">${ic('fa-circle-check')} This chat started from ${esc(s.personaLoaded)}’s saved setup.</div>` : ''}`)}
            ${h('Start over')}${btn('reset', ui.sure === 'reset' ? 'Tap again to reset' : 'Reset the club app for this chat', 'fa-rotate-left', 'alt')}`;
    }
    return { title: 'Dom Dungeon', tabs: tabs('dungeon', tabList), act, body: `<div class="gp-dd">${body}</div>` };
}

/** Home screen badge: a contract about to end, an offer or a poacher. */
export function dungeonBadge() {
    try { const s = dungeon(); if (!s.me.role) return '!'; if (side(s) === 'sub' && s.offers.some((o) => o.breach && !o.reported)) return '!'; if (s.poachers.some((x) => (x.threat ?? 0) >= 80)) return '!'; return activeContracts(s).some((c) => daysLeft(c) <= 30) ? '!' : ''; } catch { return ''; }
}
export function dungeonAway() { /* nothing to lock any more */ }
export function dungeonDisguised() { return false; }
