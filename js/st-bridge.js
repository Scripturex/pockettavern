// SillyTavern compatibility layer.
//
// Lets SillyTavern extensions written against ST's own modules (script.js,
// scripts/extensions.js, scripts/utils.js) and SillyTavern.getContext() run
// inside PocketTavern. The extension files live where ST keeps them
// (scripts/extensions/third-party/<name>/), so their relative imports land on
// the small shim files at the same paths, which re-export from here.
//
// PocketTavern messages are { id, role, swipes, swipeIdx, ts, hidden, name, … }.
// ST messages are { mes, is_user, is_system, name, swipes, swipe_id, send_date, extra }.
// Rather than copying between the two, every PocketTavern message gets the ST
// fields as non-enumerable accessors, so both sides read and write the same
// object and nothing extra is stored. Plain ST objects an extension pushes into
// the chat are converted in place, so the extension's reference stays live.

import * as db from './db.js';

// ---------- host (filled in by app.js) ----------
const noop = () => {};
let host = {
  getChat: () => null, getChar: () => null, getGroup: () => null, getMembers: () => [],
  getPersona: () => ({ id: '', name: 'User', description: '', avatar: null }),
  getPreset: () => ({}), isChatCompletion: () => true,
  saveChat: async () => {}, render: noop, macros: (t) => t,
  generate: async () => { throw new Error('No API connection set up.'); },
  worldInfo: async () => ({ worldInfoBefore: '', worldInfoAfter: '' }),
  sendUserMessage: async () => {}, deleteMessage: async () => {},
};
export function connectHost(h) { host = { ...host, ...h }; }

// ---------- events ----------
export const event_types = {
  APP_READY: 'app_ready',
  MESSAGE_SENT: 'message_sent',
  MESSAGE_RECEIVED: 'message_received',
  MESSAGE_EDITED: 'message_edited',
  MESSAGE_DELETED: 'message_deleted',
  MESSAGE_UPDATED: 'message_updated',
  MESSAGE_SWIPED: 'message_swiped',
  USER_MESSAGE_RENDERED: 'user_message_rendered',
  CHARACTER_MESSAGE_RENDERED: 'character_message_rendered',
  GENERATION_STARTED: 'generation_started',
  GENERATION_ENDED: 'generation_ended',
  GENERATION_STOPPED: 'generation_stopped',
  CHAT_CHANGED: 'chat_id_changed',
  SETTINGS_UPDATED: 'settings_updated',
};

const listeners = new Map();
export const eventSource = {
  on(name, fn) { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(fn); },
  makeFirst(name, fn) { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).unshift(fn); },
  makeLast(name, fn) { this.on(name, fn); },
  once(name, fn) { const w = (...a) => { this.removeListener(name, w); return fn(...a); }; this.on(name, w); },
  removeListener(name, fn) { const l = listeners.get(name); if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } },
  off(name, fn) { this.removeListener(name, fn); },
  async emit(name, ...args) {
    for (const fn of [...(listeners.get(name) || [])]) {
      try { await fn(...args); } catch (e) { console.error(`[ST bridge] listener for ${name} failed`, e); }
    }
  },
};
/** Fire an event without waiting; errors are logged, never thrown into the app. */
export function emit(name, ...args) {
  if (!ready) return Promise.resolve();
  return eventSource.emit(event_types[name] || name, ...args);
}

// ---------- extension settings (stored on the device) ----------
export const extension_settings = {};
export let extensionNames = [];
const EXT_KEY = 'stExtensionSettings';
let settingsTimer = 0;
async function writeSettings() {
  clearTimeout(settingsTimer);
  settingsTimer = 0;
  try { await db.put('kv', JSON.parse(JSON.stringify(extension_settings)), EXT_KEY); } catch (e) { console.warn('[ST bridge] saving extension settings failed', e); }
}
export function saveSettingsDebounced() {
  clearTimeout(settingsTimer);
  settingsTimer = setTimeout(writeSettings, 500);
}
export const saveSettings = writeSettings;

// ---------- chat metadata ----------
export let chat_metadata = {};
let metaTimer = 0;
let metaChat = null;
export function saveMetadataDebounced() {
  metaChat = host.getChat();
  clearTimeout(metaTimer);
  metaTimer = setTimeout(flushMetadata, 500);
}
async function flushMetadata() {
  clearTimeout(metaTimer);
  metaTimer = 0;
  const chat = metaChat;
  metaChat = null;
  if (chat) await host.saveChat(chat);
}
export const saveMetadata = flushMetadata;

/** Write anything still waiting to be saved (call before a chat is reloaded from storage). */
export function flushPending() {
  const p = [];
  if (metaTimer) p.push(flushMetadata());
  if (settingsTimer) p.push(writeSettings());
  return Promise.all(p);
}

// ---------- the persona ----------
export let user_avatar = '';

// ---------- messages ----------
const AUG = new WeakSet();
const isIndex = (k) => typeof k === 'string' && /^(0|[1-9]\d*)$/.test(k);
const parseDate = (v) => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  const t = Date.parse(String(v || ''));
  return Number.isFinite(t) ? t : 0;
};

/** Give a PocketTavern message the fields of a SillyTavern message (in place). */
export function stify(m) {
  if (!m || typeof m !== 'object' || AUG.has(m)) return m;
  if (!Array.isArray(m.swipes) || typeof m.swipeIdx !== 'number' || !m.role) {
    // A plain ST message pushed by an extension: turn it into a PocketTavern one.
    const mes = String(m.mes ?? '');
    const swipes = Array.isArray(m.swipes) && m.swipes.length ? m.swipes.map((s) => String(s ?? '')) : [mes];
    let idx = Number.isInteger(m.swipe_id) ? m.swipe_id : 0;
    idx = Math.max(0, Math.min(swipes.length - 1, idx));
    swipes[idx] = mes;
    const role = m.is_user ? 'user' : 'assistant';
    const hidden = !!m.is_system;
    const ts = parseDate(m.send_date) || Date.now();
    for (const k of ['mes', 'is_user', 'is_system', 'swipe_id', 'send_date']) delete m[k];
    if (!m.id) m.id = db.uid();
    m.role = role;
    m.swipes = swipes;
    m.swipeIdx = idx;
    m.ts = ts;
    if (hidden) m.hidden = true;
    if (m.role === 'user') delete m.name;
  }
  const acc = (get, set) => ({ get, set, enumerable: false, configurable: true });
  Object.defineProperties(m, {
    mes: acc(function () { return this.swipes[this.swipeIdx] ?? ''; }, function (v) { this.swipes[this.swipeIdx] = String(v ?? ''); }),
    is_user: acc(function () { return this.role === 'user'; }, function (v) { if (v) this.role = 'user'; else if (this.role === 'user') this.role = 'assistant'; }),
    is_system: acc(function () { return !!this.hidden; }, function (v) { if (v) this.hidden = true; else delete this.hidden; }),
    swipe_id: acc(function () { return this.swipeIdx; }, function (v) { const n = Number(v) || 0; this.swipeIdx = Math.max(0, Math.min(this.swipes.length - 1, n)); }),
    send_date: acc(function () { return new Date(this.ts || Date.now()).toISOString(); }, function (v) { const t = parseDate(v); if (t) this.ts = t; }),
  });
  if (!Object.prototype.hasOwnProperty.call(m, 'name')) {
    Object.defineProperty(m, 'name', {
      enumerable: false, configurable: true,
      get() { return this.role === 'user' ? (host.getPersona().name || 'User') : ((host.getChar() || {}).name || 'Character'); },
      // Writing a name makes it a real (saved) field, like in SillyTavern.
      set(v) { Object.defineProperty(this, 'name', { value: v, writable: true, enumerable: true, configurable: true }); },
    });
  }
  AUG.add(m);
  return m;
}

const chatViews = new WeakMap();
/** The chat as SillyTavern's `chat` array: the same array, with ST messages going in and coming out. */
function stChat(arr) {
  if (!chatViews.has(arr)) {
    chatViews.set(arr, new Proxy(arr, {
      get(t, k, r) { const v = Reflect.get(t, k, r); return isIndex(k) ? stify(v) : v; },
      set(t, k, v, r) { return Reflect.set(t, k, isIndex(k) ? stify(v) : v, r); },
    }));
  }
  return chatViews.get(arr);
}
const EMPTY_CHAT = [];
function currentChatArray() {
  const chat = host.getChat();
  if (!chat) return stChat(EMPTY_CHAT);
  if (!Array.isArray(chat.messages)) chat.messages = [];
  chat.messages.forEach(stify);
  return stChat(chat.messages);
}

// ---------- characters ----------
const CARD_FIELDS = ['name', 'description', 'personality', 'scenario', 'first_mes', 'mes_example', 'creator_notes', 'system_prompt', 'post_history_instructions', 'alternate_greetings', 'tags', 'creator', 'character_version'];
const charCache = new WeakMap();
function stChar(c) {
  if (!c) return null;
  if (charCache.has(c)) return charCache.get(c);
  const data = { extensions: c.extensions || {} };
  for (const f of CARD_FIELDS) if (c[f] !== undefined) data[f] = c[f];
  if (c.character_book) data.character_book = c.character_book;
  const out = { ...data, avatar: c.id, chat: c.lastChatId || '', data, spec: 'chara_card_v2', spec_version: '2.0' };
  charCache.set(c, out);
  return out;
}
function characterList() {
  const group = host.getGroup();
  if (group) return host.getMembers().map(stChar).filter(Boolean);
  const c = host.getChar();
  return c ? [stChar(c)] : [];
}
function avatarOf(kind, id) {
  if (kind === 'persona') {
    const p = host.getPersona();
    return (p && p.id === id && p.avatar) || '';
  }
  const group = host.getGroup();
  const c = group ? host.getMembers().find((m) => m.id === id) : host.getChar();
  return (c && c.id === id && c.avatar) || '';
}
export function getThumbnailUrl(kind, file) { return avatarOf(kind, file) || 'icons/icon-192.png'; }

// ---------- prompt injections (setExtensionPrompt) ----------
export const extension_prompt_types = { NONE: -1, IN_PROMPT: 0, IN_CHAT: 1, BEFORE_PROMPT: 2 };
export const extension_prompt_roles = { SYSTEM: 0, USER: 1, ASSISTANT: 2 };
export const extensionPrompts = {};
export function setExtensionPrompt(key, value, position, depth, scan = false, role = extension_prompt_roles.SYSTEM, filter = null) {
  extensionPrompts[key] = { value: String(value || ''), position: Number(position), depth: Number(depth) || 0, scan: !!scan, role: Number(role) || 0, filter };
}
const ROLE_NAMES = ['system', 'user', 'assistant'];
/** Extension prompts for buildPrompt: [{ position: 'chat'|'prompt'|'before', depth, role, content }]. */
export function promptInjections() {
  const out = [];
  for (const p of Object.values(extensionPrompts)) {
    if (!p.value.trim()) continue;
    if (typeof p.filter === 'function') { try { if (!p.filter()) continue; } catch { continue; } }
    const position = p.position === 1 ? 'chat' : p.position === 0 ? 'prompt' : p.position === 2 ? 'before' : null;
    if (position) out.push({ position, depth: p.depth, role: ROLE_NAMES[p.role] || 'system', content: p.value });
  }
  return out;
}

// ---------- generation ----------
/** OpenAI-style messages (content may be an array with image parts) → PocketTavern's { role, content, images }. */
function toHostMessages(messages) {
  return (messages || []).map((m) => {
    const role = ['system', 'user', 'assistant'].includes(m.role) ? m.role : 'user';
    if (!Array.isArray(m.content)) return { role, content: String(m.content ?? '') };
    const text = m.content.filter((p) => p && p.type === 'text').map((p) => p.text || '').join('\n');
    const images = m.content.filter((p) => p && p.type === 'image_url').map((p) => (p.image_url && p.image_url.url) || p.url).filter(Boolean);
    return images.length ? { role, content: text, images } : { role, content: text };
  });
}
async function runGen(messages, maxTokens, signal) {
  return String(await host.generate(toHostMessages(messages), { maxTokens: Number(maxTokens) || 0, signal }) || '');
}
const asData = (text) => ({ choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }], content: text });
function rawMessages({ prompt, systemPrompt = '', prefill = '' }) {
  const msgs = [];
  if (systemPrompt) msgs.push({ role: 'system', content: String(systemPrompt) });
  if (Array.isArray(prompt)) msgs.push(...prompt);
  else msgs.push({ role: 'user', content: String(prompt ?? '') });
  if (prefill) msgs.push({ role: 'assistant', content: String(prefill) });
  return msgs;
}
export async function generateRaw(opts = {}) {
  if (typeof opts === 'string') opts = { prompt: opts };
  return runGen(rawMessages(opts), opts.responseLength);
}
export async function generateRawData(opts = {}) {
  if (typeof opts === 'string') opts = { prompt: opts };
  return asData(await runGen(rawMessages(opts), opts.responseLength));
}
export async function generateQuietPrompt(opts = {}) {
  const quietPrompt = typeof opts === 'string' ? opts : opts.quietPrompt;
  return runGen([{ role: 'user', content: String(quietPrompt || '') }], opts.responseLength);
}
const ChatCompletionService = {
  async processRequest(data = {}, _options = {}, extractData = true, signal = null) {
    const text = await runGen(data.messages, data.max_tokens, signal);
    return extractData ? { content: text, reasoning: '' } : asData(text);
  },
};

// ---------- chat operations ----------
export async function saveChatConditional() { const chat = host.getChat(); if (chat) await host.saveChat(chat); }
export const saveChatDebounced = () => { saveChatConditional().catch((e) => console.warn('[ST bridge] save failed', e)); };
export async function sendMessageAsUser(text) { await host.sendUserMessage(String(text ?? '')); }
export async function saveBase64AsFile(base64, _folder, _name, ext = 'png') {
  const e = String(ext || 'png').toLowerCase();
  const mime = e === 'jpg' || e === 'jpeg' ? 'image/jpeg' : e === 'mp4' || e === 'm4v' ? 'video/mp4' : e === 'webm' ? 'video/webm'
    : e === 'gif' ? 'image/gif' : e === 'webp' ? 'image/webp' : e === 'mp3' ? 'audio/mpeg' : e === 'wav' ? 'audio/wav' : `image/${e}`;
  // No server to upload to: keep the file as a data URL (saved with the chat on the device).
  return `data:${mime};base64,${base64}`;
}

// ---------- SillyTavern.getContext() ----------
function cardFields() {
  const c = host.getChar() || {};
  const sub = (t) => host.macros(String(t || ''));
  return {
    system: sub(c.system_prompt), mesExamples: sub(c.mes_example), description: sub(c.description), personality: sub(c.personality),
    persona: sub(host.getPersona().description), scenario: sub(c.scenario), jailbreak: sub(c.post_history_instructions),
    version: c.character_version || '', charDepthPrompt: sub(c.extensions && c.extensions.depth_prompt && c.extensions.depth_prompt.prompt),
    creatorNotes: sub(c.creator_notes),
  };
}
export function getContext() {
  const chat = host.getChat();
  const group = host.getGroup();
  const char = host.getChar();
  const persona = host.getPersona();
  const preset = host.getPreset() || {};
  const chatArr = currentChatArray();
  return {
    version: 'PocketTavern',
    chat: chatArr,
    chatId: chat ? chat.id : undefined,
    getCurrentChatId: () => (chat ? chat.id : undefined),
    characters: characterList(),
    characterId: group || !char ? undefined : 0,
    groupId: group ? group.id : null,
    groups: group ? [{ id: group.id, name: group.name, members: host.getMembers().map((m) => m.id), avatar_url: '' }] : [],
    name1: persona.name || 'User',
    name2: (char && char.name) || '',
    chatMetadata: chat_metadata,
    extensionSettings: extension_settings,
    extensionPrompts,
    powerUserSettings: { persona_description: persona.description || '' },
    maxContext: Number(preset.context_size) || 8192,
    mainApi: host.isChatCompletion() ? 'openai' : 'textgenerationwebui',
    chatCompletionSettings: { chat_completion_source: 'custom' },
    ChatCompletionService,
    CONNECT_API_MAP: {},
    eventSource, eventTypes: event_types, event_types,
    substituteParams: (text) => host.macros(String(text ?? '')),
    substituteParamsExtended: (text, extra = {}) => host.macros(String(text ?? ''), extra),
    getCharacterCardFields: () => cardFields(),
    // PocketTavern only: make a photo with the app's own image generator (Settings → Extensions → Image generation).
    pocketTavernImage: host.generateImage ? (description, options) => host.generateImage(description, options) : undefined,
    // PocketTavern only: every character and persona ({characters, personas}: [{key, name, avatar}]).
    pocketTavernRoster: host.roster ? () => host.roster() : undefined,
    getWorldInfoPrompt: (messages, maxContext, isDryRun, scanData) => host.worldInfo(messages, scanData),
    generateRaw, generateRawData, generateQuietPrompt,
    setExtensionPrompt,
    saveChat: saveChatConditional,
    saveChatConditional,
    saveMetadata: flushMetadata,
    saveMetadataDebounced,
    saveSettingsDebounced,
    printMessages: () => host.render(),
    reloadCurrentChat: async () => host.render(),
    deleteMessage: (i) => host.deleteMessage(i),
    shouldSendOnEnter: () => (host.sendsOnEnter ? host.sendsOnEnter() : true),
    sendMessageAsUser,
    getThumbnailUrl,
  };
}

// ---------- lifecycle ----------
let ready = false;
let lastChatId = null;

/** Point chat_metadata at the open chat (or nothing). Fires CHAT_CHANGED when the chat changes. */
export function chatOpened(chat) {
  if (chat) {
    if (!chat.stMeta || typeof chat.stMeta !== 'object') chat.stMeta = {};
    chat_metadata = chat.stMeta;
  } else chat_metadata = {};
  const p = host.getPersona();
  user_avatar = (p && p.id) || '';
  const id = chat ? chat.id : null;
  if (!ready) { lastChatId = id; return; }
  if (id !== lastChatId) {
    lastChatId = id;
    emit('CHAT_CHANGED', id);
  } else if (chat) {
    // Same chat, fresh copy from storage: let extensions rebuild their caches.
    emit('MESSAGE_UPDATED', chat.messages.length - 1);
  }
}

/** Load stored settings, then the extensions. */
export async function loadExtensions(folders) {
  try {
    const stored = await db.get('kv', EXT_KEY);
    if (stored && typeof stored === 'object') Object.assign(extension_settings, stored);
  } catch (e) { console.warn('[ST bridge] loading extension settings failed', e); }
  window.SillyTavern = { getContext, libs: {} };
  if (!window.jQuery) await import('./vendor/jquery.min.js');
  if (!document.getElementById('fa-css')) {
    const link = document.createElement('link');
    link.id = 'fa-css';
    link.rel = 'stylesheet';
    link.href = new URL('../css/vendor/fontawesome/css/all.min.css', import.meta.url).href;
    document.head.appendChild(link);
  }
  // Extensions read the chat during their startup: point at it first.
  chatOpened(host.getChat());
  extensionNames = folders.map((f) => `third-party/${f}`);
  ready = true;
  for (const folder of folders) {
    try {
      await import(new URL(`../scripts/extensions/third-party/${folder}/index.js`, import.meta.url).href);
    } catch (e) {
      console.error(`[ST bridge] extension ${folder} failed to load`, e);
    }
  }
  emit('APP_READY');
}
