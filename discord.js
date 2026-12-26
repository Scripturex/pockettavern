// Дискорд: серверы/каналы/сообщения. Всё генерируется лениво (по кнопкам),
// хранится per-chat в meta. Нагрузки на инжект нет — только строки журнала.

import { getMeta, saveMeta } from './state.js';
import { generateDiscordServers, generateOwnDiscordServer, generateDiscordFeed, generateDiscordFill, logSocialToChat, getUserName } from './social.js';

function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

export function getDiscord() {
    const m = getMeta();
    if (!m.discord || typeof m.discord !== 'object') m.discord = {};
    if (!Array.isArray(m.discord.servers)) m.discord.servers = [];
    if (!m.discord.readVersion) {
        for (const server of m.discord.servers) for (const channel of server.channels || []) {
            for (const message of channel.messages || []) message.read = true;
        }
        m.discord.readVersion = 1;
        saveMeta();
    }
    return m.discord;
}

export function markDChannelRead(sid, cid) {
    const channel = findDChannel(sid, cid);
    let changed = false;
    for (const message of channel?.messages || []) if (!message.read) { message.read = true; changed = true; }
    if (changed) saveMeta();
}

export function findDServer(sid) { return getDiscord().servers.find(s => s.id === sid) || null; }
export function findDChannel(sid, cid) { return findDServer(sid)?.channels.find(c => c.id === cid) || null; }

let _inflight = false;

export async function refreshDiscordServers() {
    if (_inflight) throw new Error('already generating');
    _inflight = true;
    try {
        const d = getDiscord();
        const arr = await generateDiscordServers(d.servers.map(s => s.name));
        if (!Array.isArray(arr) || !arr.length) throw new Error('Servers failed to generate — try again');
        const fresh = arr.filter(s => s && s.name).slice(0, 4).map(s => ({
            id: genId(),
            name: String(s.name).slice(0, 60),
            desc: String(s.desc || '').slice(0, 160),
            members: (Array.isArray(s.members) ? s.members : []).map(x => String(x).slice(0, 32)).slice(0, 14),
            ...sizes(s),
            channels: (Array.isArray(s.channels) ? s.channels : []).filter(c => c && c.name).slice(0, 5).map(c => ({
                id: genId(),
                name: String(c.name).replace(/^#/, '').slice(0, 40),
                topic: String(c.topic || '').slice(0, 120),
                messages: [],
            })),
        })).filter(s => s.channels.length);
        d.servers = [...d.servers, ...fresh].slice(0, 8);
        saveMeta();
        return fresh.length;
    } finally {
        _inflight = false;
    }
}

// Свой сервер: юзер задаёт имя+тему, модель наполняет каналами/участниками.
// mine:true — она владелец (в UI отдельная пометка, кнопка выхода = удалить).
const count = (v, max) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : null; };
const botList = (v) => (Array.isArray(v) ? v : []).map((x) => String(x?.name || x || '').trim().slice(0, 32)).filter(Boolean).slice(0, 8);
function sizes(s) {
    const out = {}, mc = count(s.memberCount, 5e6), oc = count(s.onlineCount, 5e6), bots = botList(s.bots);
    if (mc !== null) out.memberCount = mc; if (oc !== null) out.onlineCount = Math.min(oc, mc ?? oc); if (bots.length) out.bots = bots;
    return out;
}
const chan = (c) => ({ id: genId(), name: String(c.name || c).replace(/^#/, '').trim().toLowerCase().replace(/\s+/g, '-').slice(0, 40) || 'general', topic: String(c.topic || '').slice(0, 120), messages: [] });

/**
 * Server settings: name, description, how many people / online / bots, and which channels.
 * `want` = {members, channels, bots} asks the AI to fill named members, channels and bots up to those numbers.
 */
export function saveDServerSettings(sid, v) {
    const srv = findDServer(sid); if (!srv) return null;
    if (v.name?.trim()) srv.name = v.name.trim().slice(0, 60);
    srv.desc = String(v.desc ?? srv.desc ?? '').slice(0, 160);
    const mc = count(v.memberCount, 5e6), oc = count(v.onlineCount, 5e6);
    if (mc === null) delete srv.memberCount; else srv.memberCount = Math.max(mc, srv.members.length);
    if (oc === null) delete srv.onlineCount; else srv.onlineCount = Math.min(oc, srv.memberCount ?? oc);
    if (Array.isArray(v.bots)) srv.bots = botList(v.bots);
    if (Array.isArray(v.channels)) {
        const keep = [];
        for (const name of v.channels) {
            const clean = chan({ name }).name, old = srv.channels.find((c) => c.name === clean);
            if (!keep.some((c) => c.name === clean)) keep.push(old || chan({ name: clean }));
        }
        if (keep.length) srv.channels = keep.slice(0, 20);
    }
    saveMeta();
    return srv;
}
export async function fillDServer(sid, want) {
    const srv = findDServer(sid); if (!srv) return null;
    if (_inflight) throw new Error('already generating');
    _inflight = true;
    try {
        const gen = await generateDiscordFill(srv, want);
        if (!gen) throw new Error('Could not fill the server — try again');
        const members = (Array.isArray(gen.members) ? gen.members : []).map((x) => String(x).trim().slice(0, 32)).filter((x) => x && !srv.members.includes(x));
        srv.members = [...srv.members, ...members].slice(0, Math.max(srv.members.length, Math.min(40, want.members || 40)));
        for (const c of (Array.isArray(gen.channels) ? gen.channels : [])) {
            if (srv.channels.length >= Math.min(20, want.channels || 20)) break;
            const ch = chan(c); if (!srv.channels.some((x) => x.name === ch.name)) srv.channels.push(ch);
        }
        const bots = botList(gen.bots).filter((b) => !(srv.bots || []).includes(b));
        if (want.bots) srv.bots = [...(srv.bots || []), ...bots].slice(0, Math.min(8, want.bots));
        saveMeta();
        return srv;
    } finally { _inflight = false; }
}

export async function createOwnDServer(name, theme, opts = {}) {
    name = String(name || '').trim();
    if (!name) throw new Error('Name the server');
    if (_inflight) throw new Error('already generating');
    _inflight = true;
    try {
        const d = getDiscord();
        const gen = await generateOwnDiscordServer(name, theme, opts);
        const mine = (opts.channels || []).map((n) => chan({ name: n }));
        const channels = mine.length ? mine : (gen && Array.isArray(gen.channels) ? gen.channels : [])
            .filter(c => c && c.name).slice(0, Math.min(12, opts.channelCount || 6)).map(c => ({
                id: genId(),
                name: String(c.name).replace(/^#/, '').slice(0, 40),
                topic: String(c.topic || '').slice(0, 120),
                messages: [],
            }));
        // Фолбэк: хотя бы один канал, даже если модель не расщедрилась
        if (!channels.length) channels.push({ id: genId(), name: 'general', topic: '', messages: [] });
        const srv = {
            id: genId(),
            name: name.slice(0, 60),
            desc: String(gen?.desc || theme || '').slice(0, 160),
            mine: true,
            members: (gen && Array.isArray(gen.members) ? gen.members : [])
                .map(x => String(x).slice(0, 32)).slice(0, Math.min(30, opts.memberCount || 16)),
            channels,
        };
        if (opts.memberCount) srv.memberCount = Math.max(srv.members.length, Math.min(5e6, opts.memberCount));
        if (opts.onlineCount != null) srv.onlineCount = Math.min(opts.onlineCount, srv.memberCount ?? opts.onlineCount);
        const bots = botList(opts.bots?.length ? opts.bots : gen?.bots).slice(0, opts.botCount ?? 8);
        if (bots.length) srv.bots = bots;
        d.servers = [srv, ...d.servers].slice(0, 10);
        saveMeta();
        logSocialToChat(`${getUserName()} creates a Discord server “${srv.name}»${srv.desc ? ` (${srv.desc})` : ''}`);
        return srv;
    } finally {
        _inflight = false;
    }
}

function pushMessages(ch, arr, cap = 60) {
    const fresh = (Array.isArray(arr) ? arr : []).filter(x => x && x.author && x.text).map(x => ({
        id: genId(),
        author: String(x.author).slice(0, 32),
        read: false,
        text: String(x.text).slice(0, 500),
        ts: Date.now(),
    }));
    ch.messages = [...ch.messages, ...fresh].slice(-cap);
    return fresh.length;
}

// Оживить канал (кнопка ↻): свежий срез разговора
export async function refreshDChannel(sid, cid) {
    if (_inflight) throw new Error('already generating');
    const srv = findDServer(sid);
    const ch = findDChannel(sid, cid);
    if (!srv || !ch) return 0;
    _inflight = true;
    try {
        const before = (ch.messages || []).length;
        const n = pushMessages(ch, await generateDiscordFeed(srv, ch, ch.messages));
        if (!n) throw new Error('The channel is quiet — try again');
        saveMeta();
        // Иначе переписка на сервере для ролевой не существует
        const fresh = (ch.messages || []).slice(before, before + 4);
        if (fresh.length) {
            logSocialToChat(
                `On Discord, in the server “${srv.name}” in channel #${ch.name}, people write — `
                + fresh.map(m => `${m.author}: «${String(m.text || '').slice(0, 140)}»`).join(' | '),
            );
        }
        return n;
    } finally {
        _inflight = false;
    }
}

// Пост юзера: сообщение сразу в канал + журнал, ответы участников следом.
// replyTo = {author, text} — она ответила на конкретное сообщение (реплай как в дискорде)
export async function postToDChannel(sid, cid, text, replyTo = null) {
    const srv = findDServer(sid);
    const ch = findDChannel(sid, cid);
    if (!srv || !ch || !text) return 0;
    const entry = { id: genId(), author: getUserName(), text: String(text).slice(0, 500), ts: Date.now(), user: true };
    if (replyTo && replyTo.author) {
        entry.replyTo = { author: String(replyTo.author).slice(0, 32), text: String(replyTo.text || '').slice(0, 120) };
    }
    ch.messages = [...ch.messages, entry].slice(-60);
    saveMeta();
    logSocialToChat(entry.replyTo
        ? `${getUserName()} replies in Discord channel #${ch.name} («${srv.name}”) to a message from ${entry.replyTo.author} «${entry.replyTo.text}»: «${text}»`
        : `${getUserName()} writes in Discord channel #${ch.name} of the server “${srv.name}»: «${text}»`);
    if (_inflight) return 0;
    _inflight = true;
    try {
        const n = pushMessages(ch, await generateDiscordFeed(srv, ch, ch.messages, text, entry.replyTo));
        saveMeta();
        return n;
    } finally {
        _inflight = false;
    }
}

// Участники сервера правятся руками: пригласить/выгнать.
// На своём сервере это её действие — уходит строкой в ролевую;
// на чужом она просто правит список у себя (админка не её).
export function addDMember(sid, name) {
    const srv = findDServer(sid);
    const n = String(name || '').trim().slice(0, 32);
    if (!srv || !n) return false;
    if (!Array.isArray(srv.members)) srv.members = [];
    if (srv.members.some(m => m.toLowerCase() === n.toLowerCase())) return false;
    srv.members.push(n);
    saveMeta();
    if (srv.mine) logSocialToChat(`${getUserName()} invites ${n} to their Discord server “${srv.name}»`);
    return true;
}

export function delDMember(sid, name) {
    const srv = findDServer(sid);
    if (!srv || !Array.isArray(srv.members)) return false;
    const before = srv.members.length;
    srv.members = srv.members.filter(m => m !== name);
    if (srv.members.length === before) return false;
    saveMeta();
    if (srv.mine) logSocialToChat(`${getUserName()} kicks ${name} from their Discord server “${srv.name}»`);
    return true;
}

export function deleteDServer(sid) {
    const d = getDiscord();
    d.servers = d.servers.filter(s => s.id !== sid);
    saveMeta();
}
