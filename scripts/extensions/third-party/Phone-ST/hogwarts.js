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

export const HOUSES = ['Gryffindor', 'Hufflepuff', 'Ravenclaw', 'Slytherin'];
export const HOUSE_STYLE = {
    Gryffindor: { color: '#9c1c22', accent: '#d4a72c', animal: 'fa-shield-cat', motto: 'Courage, daring and nerve' },
    Hufflepuff: { color: '#c79a16', accent: '#2b2b2b', animal: 'fa-shield-dog', motto: 'Loyalty, patience and hard work' },
    Ravenclaw: { color: '#1d3b78', accent: '#a7743a', animal: 'fa-feather-pointed', motto: 'Wit, learning and wisdom' },
    Slytherin: { color: '#1a5c38', accent: '#a9b4ad', animal: 'fa-staff-snake', motto: 'Ambition, cunning and resourcefulness' },
};
export const HOGWARTS_APPS = ['house', 'spells', 'potions', 'invites'];

const TAG_RE = /<!--\s*tel:(points|score|spell|potion|ingredient|invite|housechat|sorted):(\{[\s\S]*?\})\s*-->/gi;
const SPELL_STATUS = ['heard of', 'learning', 'learned', 'mastered'];

function hash32(str) {
    let h = 2166136261;
    for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
}
function safeJson(raw) {
    try { return JSON.parse(raw); } catch { /* fall through */ }
    try { return JSON.parse(String(raw).replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, '$1')); } catch { return null; }
}
const str = (v, max = 400) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const norm = (v) => str(v).toLowerCase();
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
    return h;
}

function chatMessages() {
    try { return SillyTavern.getContext()?.chat || []; } catch { return []; }
}
function storyName(fallback = 'You') {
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
        brews: [], invites: new Map(), chat: [], keys: [],
    };
    for (let i = 0; i < chat.length; i++) {
        const msg = chat[i];
        if (!msg || msg.is_user) continue;
        const raw = getPhoneMessageText(msg, i);
        if (!raw || !/tel:(points|score|spell|potion|ingredient|invite|housechat|sorted)/i.test(raw)) continue;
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

function parseJsonObject(text) {
    const t = String(text || '');
    const start = t.indexOf('{');
    const end = t.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    return safeJson(t.slice(start, end + 1));
}

function recentStory(max = 14) {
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
        } else if (kind === 'housechat' && isPhoneAppInstalled('house')) {
            out.push({ text: `${s.house || 'House'} chat · ${str(j.from, 30)}: ${str(j.text, 60)}`, icon: 'fa-comments', app: 'house' });
        } else if (kind === 'sorted' && isPhoneAppInstalled('house')) {
            const h = canonicalHouse(j.house);
            if (h) out.push({ text: `Sorted into ${h}!`, icon: 'fa-hat-wizard', app: 'house' });
        }
    }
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
    return parts.join('\n');
}

/** Short tracking rules for quiet mode (no incoming messages, but tracking apps keep working). */
export function hogwartsQuietRule() {
    const on = (id) => isPhoneAppInstalled(id);
    const kinds = [on('house') ? 'tel:points, tel:score' : '', on('spells') ? 'tel:spell' : '', on('potions') ? 'tel:potion, tel:ingredient' : ''].filter(Boolean);
    if (!kinds.length) return '';
    return hogwartsInjectBlock().split('\n').filter((l) => /^(HOGWARTS|HOUSE POINTS|TOURNAMENT|SPELLS|POTIONS|SORTING)/.test(l)).join('\n');
}
