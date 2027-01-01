// Destani's Phone: Netflix. Shows are made up by the AI for the story's world (never real Netflix titles).
// Saved with the chat in getMeta().destani.nf. The story can write:
//   <!--tel:nf:{"from":"Liam","show":"Title","note":"you NEED to watch this"}-->   a recommendation → My List
//   <!--tel:nf:{"from":"Liam","show":"Title","type":"ahead","note":"watched 2 episodes without you"}-->
import { saveMeta, getRpNow } from './state.js';
import { getBank, addRecurring, delRecurring, payRecurring, fmtMoney } from './bank.js';
import { dpStore, logAction, str, norm, hash32, seeded, chatLen, stamp, fresh, people, recentStory, storyName, local, parseJsonObject } from './destani.js';
import { generateRaw } from '../../../../script.js';

const ADULT = 'Everyone involved is an adult. Anyone under 18 is never part of sexual or flirty content.';
const num = (v, d = 0) => { if (v === undefined || v === null || v === '') return d; const n = Number(String(v ?? '').replace(/[^0-9.+-]/g, '')); return Number.isFinite(n) ? n : d; };
async function ask(prompt, length = 1200) {
    const obj = parseJsonObject(await generateRaw({ prompt, responseLength: length }));
    if (!obj) throw new Error('Nothing came back. Try again.');
    return obj;
}
const storyBlock = () => `RECENT STORY:\n${recentStory(8)}`;

export const PLANS = [
    { id: 'ads', name: 'Standard with ads', price: 7.99, note: 'An ad before every episode' },
    { id: 'standard', name: 'Standard', price: 17.99, note: 'No ads · HD · 2 screens' },
    { id: 'premium', name: 'Premium', price: 24.99, note: 'No ads · 4K · 4 screens' },
];

// Shows that nobody added. They only ever show up for you.
const HAUNTED = [
    ['The Girl in Apartment 4B', 'She has been watching you through the wall since the pilot.'],
    ['Nobody Else Is Home', 'A woman films her empty house every night. On night 9 the footage shows her sleeping.'],
    ['Channel 0', 'Static, then a room that looks exactly like yours.'],
    ['Do Not Rewind', 'A cooking show. The host keeps saying your name.'],
    ['The Last Viewer', 'Episode 1 of 1. Runtime: as long as you keep watching.'],
    ['Under the Floorboards', 'A renovation show where they never open the floor.'],
    ['Still Watching?', 'It asks you first.'],
    ['Lights Out, Destani', 'A documentary with no credits.'],
];

export function nf() {
    const g = dpStore();
    if (!g.nf || typeof g.nf !== 'object' || Array.isArray(g.nf)) g.nf = {};
    const n = g.nf;
    for (const k of ['shows', 'list', 'history', 'searches']) if (!Array.isArray(n[k])) n[k] = [];
    for (const k of ['recaps', 'profiles', 'kicked', 'drama', 'rows']) if (!n[k] || typeof n[k] !== 'object' || Array.isArray(n[k])) n[k] = {};
    if (n.watching !== null && typeof n.watching !== 'object') n.watching = null;
    if (typeof n.plan !== 'string') n.plan = '';
    return n;
}
const showId = (title) => 'nf' + hash32(norm(title)).toString(36);
export const findShow = (id) => nf().shows.find((s) => s.id === id) || null;
function addShow(raw, extra = {}) {
    const title = str(raw?.title, 60); if (!title) return null;
    const n = nf(); const id = showId(title);
    let s = n.shows.find((x) => x.id === id);
    if (!s) {
        const r = seeded(id);
        s = { id, title, genre: str(raw?.genre, 30) || 'Drama', year: Math.round(num(raw?.year, 2026)), desc: str(raw?.desc, 280),
            seasons: Math.max(1, Math.min(8, Math.round(num(raw?.seasons, 1)))), eps: Math.max(1, Math.min(16, Math.round(num(raw?.episodes, 8)))),
            mins: Math.max(20, Math.min(150, Math.round(num(raw?.minutes, 45)))), maturity: str(raw?.maturity, 8) || 'TV-MA',
            match: 80 + Math.floor(r() * 19), hue: Math.floor(r() * 360), movie: /movie|film/i.test(str(raw?.type)) };
        n.shows.push(s);
        if (n.shows.length > 160) n.shows.splice(0, n.shows.length - 160);
    }
    Object.assign(s, extra);
    return s;
}

// ---------- browse & search ----------
export const lastWatched = () => { const h = nf().history[0]; return h ? findShow(h.showId) : null; };
export async function loadHome() {
    const last = lastWatched();
    const obj = await ask(`You are the Netflix home screen on ${storyName()}'s phone in an ongoing roleplay. Make up shows and movies that exist in the story's world.
Never use real titles; invent fun, specific, believable ones that fit the story's setting and tone.
Rows:
- "trending": 6 titles trending in the story's town right now.
- "because": 6 titles because they watched ${last ? `"${last.title}" (${last.genre})` : 'something cozy last night'}.
- "midnight": 6 horror or deeply unsettling titles for after midnight.
${storyBlock()}

Return JSON only: {"town":"the town or city name","trending":[{"title":"","type":"series|movie","genre":"","year":2026,"seasons":1,"episodes":8,"minutes":45,"maturity":"TV-MA","desc":"one or two juicy sentences"}],"because":[...],"midnight":[...]}`, 2400);
    const n = nf();
    const row = (k) => (Array.isArray(obj[k]) ? obj[k] : []).slice(0, 8).map((x) => addShow(x)?.id).filter(Boolean);
    n.rows = { town: str(obj.town, 40), because: last?.title || '', trending: row('trending'), becauseIds: row('because'), midnight: row('midnight'), ...stamp() };
    if (!n.rows.trending.length) throw new Error('No shows came back. Try again.');
    saveMeta();
}
export async function searchShows(query) {
    query = str(query, 80); if (!query) throw new Error('Type a show, genre or mood.');
    const obj = await ask(`Netflix search on ${storyName()}'s phone in a roleplay. They searched: "${query}". Make up 6 shows or movies from the story's world that match. Never use real titles.
${storyBlock()}
Return JSON only: {"results":[{"title":"","type":"series|movie","genre":"","year":2026,"seasons":1,"episodes":8,"minutes":45,"maturity":"TV-14","desc":""}]}`, 1600);
    const ids = (Array.isArray(obj.results) ? obj.results : []).slice(0, 8).map((x) => addShow(x)?.id).filter(Boolean);
    if (!ids.length) throw new Error('Nothing matched. Try other words.');
    const n = nf(); n.searches = [{ query, ids }, ...n.searches.filter((s) => norm(s.query) !== norm(query))].slice(0, 6);
    saveMeta();
}
/** Midnight row only shows between midnight and 5 AM story time. */
export const isMidnight = () => { const h = getRpNow().getHours(); return h >= 0 && h < 5; };

// Haunted: every ~15 messages there's a chance a show nobody added is "Recommended for you".
export function haunted() {
    const bucket = Math.floor(chatLen() / 15);
    const r = seeded('haunt' + bucket + storyName());
    if (r() > .4 || chatLen() < 4) return null;
    const [title, desc] = HAUNTED[Math.floor(r() * HAUNTED.length)];
    return addShow({ title, genre: 'Unknown', year: 0, seasons: 1, episodes: 1, minutes: 66, maturity: '??', desc }, { haunted: true });
}

// ---------- My List ----------
export const inList = (id) => nf().list.includes(id);
export function toggleList(id) { const n = nf(); n.list = inList(id) ? n.list.filter((x) => x !== id) : [id, ...n.list]; saveMeta(); return inList(id); }

// ---------- plans & billing (a monthly bill in Bank) ----------
export const plan = () => PLANS.find((p) => p.id === nf().plan) || null;
export function subscribe(id) {
    const p = PLANS.find((x) => x.id === id); if (!p) throw new Error('Pick a plan.');
    const n = nf(); const amt = local(p.price);
    if (n.billId) delRecurring(n.billId);
    if (getBank().balance < amt) throw new Error(`Not enough money (${fmtMoney(amt)} needed).`);
    const rec = addRecurring({ name: `Netflix ${p.name}`, amount: amt, day: getRpNow().getDate(), category: 'подписка' });
    if (rec) payRecurring(rec.id);
    n.plan = p.id; n.billId = rec?.id || ''; saveMeta();
    return p;
}
export function cancelPlan() {
    const n = nf(); if (n.billId) delRecurring(n.billId);
    n.plan = ''; n.billId = ''; n.watching = null; saveMeta();
}

// ---------- watching ----------
const MIN_PER_MSG = 7; // story minutes that pass per chat message while something plays
export function startWatching(id, season = 1, ep = 1) {
    const s = findShow(id); if (!s) throw new Error('That show is gone. Try another.');
    if (!plan()) throw new Error('Pick a plan first (Account tab).');
    const n = nf(); const old = n.watching;
    const keep = old && old.showId === id ? { with: old.with, chill: old.chill } : { with: '', chill: false };
    n.watching = { showId: id, title: s.title, season, ep, base: 0, paused: false, pausedAt: 0, ads: plan().id === 'ads', ...keep, ...stamp() };
    n.history.unshift({ showId: id, title: s.title, genre: s.genre, season, ep, mins: s.mins, day: dayOf(), with: keep.with, ...stamp() });
    n.history = n.history.slice(0, 200);
    if (s.haunted) logAction('netflix', `pressed play on "${s.title}", a Netflix show that showed up as "Recommended for you" even though nobody added it. Nobody else can find it on their account. Let it echo very subtly and creepily later (a detail from it shows up in real life, a sound, a coincidence); never explain it.`);
    saveMeta();
    return n.watching;
}
const dayOf = () => { const d = getRpNow(); return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 864e5); };
/** 0-100 through the episode. Moves with the story while it's playing. */
export function progress(w = nf().watching) {
    if (!w) return 0;
    const s = findShow(w.showId); const mins = s?.mins || 45;
    const ran = w.paused ? w.pausedAt : w.base + Math.max(0, chatLen() - w.chatLength) * MIN_PER_MSG / mins * 100;
    return Math.max(0, Math.min(100, ran));
}
export function togglePause() {
    const w = nf().watching; if (!w) return;
    if (w.paused) { w.base = w.pausedAt; w.chatLength = chatLen(); w.paused = false; }
    else { w.pausedAt = progress(w); w.paused = true; }
    saveMeta();
}
export function skipIntro() { const w = nf().watching; if (!w) return; w.ads = false; w.base = Math.max(progress(w), 8.5); w.pausedAt = w.paused ? w.base : 0; w.chatLength = chatLen(); saveMeta(); }
export function skipAd() { const w = nf().watching; if (w) { w.ads = false; saveMeta(); } }
export function nextEpisode() {
    const w = nf().watching; const s = w && findShow(w.showId); if (!s) return null;
    let { season, ep } = w; ep++;
    if (ep > s.eps) { ep = 1; season++; }
    if (season > s.seasons) { nf().watching = null; saveMeta(); return null; }
    return startWatching(s.id, season, ep);
}
export function stopWatching() { nf().watching = null; saveMeta(); }

export function watchParty(who) {
    who = str(who, 60); const w = nf().watching; if (!w) throw new Error('Start a show first.'); if (!who) throw new Error('Pick who to watch with.');
    w.with = who; w.chill = false; saveMeta();
    logAction('netflix', `started a Netflix Watch Party with ${who}: "${w.title}" season ${w.season} episode ${w.ep}. ${who} watches along and reacts in the story (out loud if together, by text if apart), in character.`);
}
export function netflixAndChill(who) {
    who = str(who, 60); const w = nf().watching; if (!w) throw new Error('Pick something to put on first.'); if (!who) throw new Error('Pick who.');
    w.with = who; w.chill = true; saveMeta();
    logAction('netflix', `put on "${w.title}" for Netflix and chill with ${who}. They're on the couch together with the show on; where it goes is up to the roleplay and ${who}'s own choices. ${ADULT}`);
}

// ---------- episode recaps ----------
export async function recap(id, season, ep) {
    const s = findShow(id); if (!s) throw new Error('That show is gone.');
    const key = `${id}:${season}:${ep}`; const n = nf();
    if (n.recaps[key]) return n.recaps[key];
    const obj = await ask(`Write a dramatic, spoiler-y recap of season ${season} episode ${ep} of the made-up show "${s.title}" (${s.genre}): ${s.desc}
Keep it consistent with earlier episodes if any are given: ${Object.entries(n.recaps).filter(([k]) => k.startsWith(id + ':')).slice(-3).map(([k, v]) => `${k.split(':').slice(1).join('x')}: ${v.title}`).join('; ') || 'none'}.
Return JSON only: {"title":"episode title","recap":"3-4 punchy sentences","cliffhanger":"one line"}`, 600);
    n.recaps[key] = { title: str(obj.title, 60) || `Episode ${ep}`, text: str(obj.recap, 700), cliff: str(obj.cliffhanger, 200) };
    saveMeta();
    return n.recaps[key];
}

// ---------- profiles on your account ----------
export const profiles = () => people().slice(0, 4).map((name) => ({ name, kicked: !!nf().kicked[norm(name)], hue: hash32(name) % 360 }));
export async function snoopProfile(name) {
    const obj = await ask(`On ${storyName()}'s shared Netflix account, ${name} has their own profile. Using what you know about ${name} from the story, make up their "Continue Watching" row: 5 made-up titles (never real ones) that are revealing, funny or a little embarrassing, with how far they got and what time they watched.
${storyBlock()}
Return JSON only: {"items":[{"title":"","genre":"","progress":"S2:E4","when":"3:12 AM","note":"what it says about them, short and funny"}],"vibe":"one-line summary of their taste"}`, 900);
    const items = (Array.isArray(obj.items) ? obj.items : []).slice(0, 6).map((x) => ({ title: str(x?.title, 60), genre: str(x?.genre, 30), progress: str(x?.progress, 20), when: str(x?.when, 20), note: str(x?.note, 160) })).filter((x) => x.title);
    if (!items.length) throw new Error('Nothing came back. Try again.');
    nf().profiles[norm(name)] = { items, vibe: str(obj.vibe, 160), ...stamp() };
    saveMeta();
}
export function kick(name, on = true) {
    const n = nf(); if (on) n.kicked[norm(name)] = name; else delete n.kicked[norm(name)];
    saveMeta();
    logAction('netflix', on
        ? `kicked ${name} off their Netflix account and changed the password. ${name} finds out next time they try to watch (a "Who's watching?" screen that no longer has them) and may react.`
        : `let ${name} back on their Netflix account and texted them the new password.`);
}

// ---------- "who's been watching my show?" ----------
/** Someone on the account watched ahead on a show you're watching. Story tags first, then a small random chance. */
export function aheadDrama(story = []) {
    const n = nf();
    for (const a of story) if (!n.drama[a.key]) return { key: a.key, who: a.from, title: a.show, note: a.note };
    const last = n.history[0]; if (!last || n.history.length < 2) return null;
    const ppl = profiles().filter((p) => !p.kicked); if (!ppl.length) return null;
    const bucket = Math.floor(chatLen() / 12); const key = `rand:${last.showId}:${bucket}`;
    if (n.drama[key]) return null;
    const r = seeded(key); if (r() > .3) return null;
    const p = ppl[Math.floor(r() * ppl.length)];
    return { key, who: p.name, title: last.title, note: `watched episodes ${last.ep + 1} and ${last.ep + 2} on your profile and marked them watched` };
}
export function settleDrama(d, callOut) {
    nf().drama[d.key] = callOut ? 'called' : 'let go'; saveMeta();
    if (callOut) logAction('netflix', `caught ${d.who} watching ahead on "${d.title}" without them (${d.note}) and called them out. ${d.who} reacts in character: guilty, defensive or spoiling it on purpose.`);
}

// ---------- stats ----------
export function stats() {
    const n = nf(); const today = dayOf();
    const week = n.history.filter((h) => today - (h.day ?? today) < 7);
    const hours = Math.round(week.reduce((t, h) => t + (h.mins || 45), 0) / 6) / 10;
    const genres = {}; for (const h of n.history) genres[h.genre] = (genres[h.genre] || 0) + 1;
    const topGenre = Object.entries(genres).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
    const plays = {}; for (const h of n.history) plays[h.title] = (plays[h.title] || 0) + 1;
    const [most, count] = Object.entries(plays).sort((a, b) => b[1] - a[1])[0] || ['', 0];
    const eps = {}; for (const h of n.history) { const k = `${h.showId}:${h.season}:${h.ep}`; eps[k] = (eps[k] || 0) + 1; }
    const rewatched = Object.values(eps).some((c) => c >= 2);
    return { hours, episodes: week.length, topGenre, most, count, rewatched };
}

export function nfInjectState() {
    const n = nf(); const out = [];
    const w = n.watching;
    if (w && fresh(w, 12)) out.push(`On the TV/phone screen right now: "${w.title}" S${w.season}:E${w.ep}${w.paused ? ' (paused)' : ''}${w.with ? `, watching with ${w.with}` : ''}. People nearby can see and hear it.`);
    if (n.plan) out.push(`{{user}} has Netflix (${plan()?.name}).`);
    const kicked = Object.values(n.kicked).filter((x) => typeof x === 'string'); if (kicked.length) out.push(`{{user}} kicked ${kicked.join(', ')} off their Netflix account.`);
    return out.join(' ');
}
export function storyRecs(s) { return s.nf.filter((x) => x.type !== 'ahead'); }

/** Shows characters recommended in the story land on My List once. */
export function absorbRecs(recs) {
    const n = nf(); if (!n.recsSeen || typeof n.recsSeen !== 'object') n.recsSeen = {};
    let changed = false;
    for (const r of recs) {
        if (r.type === 'ahead' || n.recsSeen[r.key]) continue;
        const s = addShow({ title: r.show, genre: 'Recommended', desc: r.note }, { recBy: r.from, recNote: r.note });
        n.recsSeen[r.key] = true; changed = true;
        if (s && !n.list.includes(s.id)) n.list.unshift(s.id);
    }
    if (changed) saveMeta();
}
