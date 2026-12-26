// Destani's Phone: emoji packs for every text box (Messages, Discord, Twitch, Snapchat, Couples…).
// A small smiley button sits next to each box; tap it for Cute, Kawaii, Coquette, Little, Daddy Dom,
// Soft Goth and Hearts packs, plus "Mine" for your own emojis and text faces.
import { getSettings } from './state.js';
import { saveSettingsDebounced } from '../../../../script.js';

export const EMOJI_PACKS = [
    ['cute', 'Cute', '🥺', '🥺 🥹 😚 🫶 💕 💗 💞 💖 🌸 🌷 🌼 🧸 🐰 🐻 🐱 🐶 🐥 🍓 🍰 🧁 🍡 🌈 ✨ 💫 🦋 🌙 ⭐ 🍬 🫧 😊 🤭 😳 🙈 💐 🎈'],
    ['kawaii', 'Kawaii', '(˶ᵔ ᵕ ᵔ˶)', '(˶ᵔ ᵕ ᵔ˶)|(｡•ᴗ•｡)|ʕ•ᴥ•ʔ|(づ｡◕‿‿◕｡)づ|૮ ˶ᵔ ᵕ ᵔ˶ ა|(っ˘ω˘ς )|(〃▽〃)|(≧◡≦) ♡|⸜(｡˃ ᵕ ˂ )⸝♡|(๑>◡<๑)|(｡>﹏<｡)|ପ(๑•ᴗ•๑)ଓ ♡|(ᵔᴥᵔ)|/ᐠ｡ꞈ｡ᐟ\\|૮₍ ˃ ⤙ ˂ ₎ა|( ˘ ³˘)♥|(˘︶˘).｡*♡|(*ᴗ͈ˬᴗ͈)ꕤ*.ﾟ|(⁄ ⁄•⁄ω⁄•⁄ ⁄)|(｡•́︿•̀｡)|٩(◕‿◕)۶|ᕙ(⇀‸↼‶)ᕗ|(´｡• ω •｡`)|(=^･ω･^=)'],
    ['coquette', 'Coquette', '🎀', '🎀 🩰 🦢 🍒 💌 🩷 🤍 🫧 🕯️ 🪞 💄 👑 🌹 🥀 🍓 🧁 🫖 💋 🩵 🐚 🦪 🍰 🪷 💍 👛 🧴 🥂 🌷|⋆˚࿔ 🎀 ˚⋆|♡ ༘⋆|✧˖°|₊˚⊹♡ 🎀|˚₊‧꒰ა 🩷 ໒꒱ ‧₊˚'],
    ['little', 'Little', '🧸', '🧸 🍼 🍭 🎀 🦄 🖍️ 🧃 🌈 🐣 🍪 ⭐ 🌙 💤 🎠 🫧 🩷 🐰 🧁 🍬 🎈 🪀 🧩 🛝 🌟 🦋|🥺👉👈|(｡•́︿•̀｡)|sowwy 🥺|pwease? 🥺🎀|snuggles 🧸'],
    ['daddy', 'Daddy Dom', '🖤', '🖤 ⛓️ 🥃 👔 ⌚ 🗝️ 🔒 🕶️ 💼 🐺 🔥 😈 🤵 🫦 💋 👑 🥀 🚘 💸 🍷 🪢 🌑 ♠️|good girl 🖤|yes sir 🖤|come here. 🖤|that’s my girl 😈|behave 🔒|mine. ⛓️'],
    ['goth', 'Soft Goth', '🦇', '🦇 🕸️ 🖤 🌙 🔮 🥀 ⚰️ 🕯️ 🩸 💀 👻 🌑 🪦 🐈‍⬛ 🍷 🗡️ 🌹 ⛓️ 🧛‍♀️ 🦴 🪄 🌫️|†|⛧|☾|✟'],
    ['hearts', 'Hearts', '💗', '❤️ 🩷 🧡 💛 💚 🩵 💙 💜 🖤 🤍 🤎 💕 💞 💓 💗 💖 💘 💝 💟 ❣️ 💔 ❤️‍🔥 ❤️‍🩹 ♡ ♥ ღ ❥ ꨄ'],
];
const split = (text) => text.split('|').flatMap((part) => (/\s/.test(part.trim()) && /^\p{Extended_Pictographic}/u.test(part.trim()) && !/[a-z]/i.test(part) ? part.trim().split(/\s+/) : [part.trim()])).filter(Boolean);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BOXES = '#gp-input, #gp-d-input, #gp-st-input, #gp-chan-text, #gp-anon-text, #gp-of-caption, .dp-compose input[name="text"], .dp-compose textarea, textarea[data-emoji]';

let panel = null, target = null, tab = null;
function insert(text) {
    if (!target?.isConnected) return;
    const el = target, start = el.selectionStart ?? el.value.length, end = el.selectionEnd ?? el.value.length;
    const before = el.value.slice(0, start), pad = before && !/\s$/.test(before) && /[a-z]/i.test(text) ? ' ' : '';
    el.value = before + pad + text + el.value.slice(end);
    const at = start + pad.length + text.length; try { el.setSelectionRange(at, at); } catch { /* inputs without selection */ }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    const s = getSettings(); s.recentEmojis = [text, ...(s.recentEmojis || []).filter((x) => x !== text)].slice(0, 16); saveSettingsDebounced();
}
function closePanel() { panel?.remove(); panel = null; }
function draw() {
    const s = getSettings(), mine = Array.isArray(s.myEmojis) ? s.myEmojis : [];
    const tabs = [['recent', 'Recent', '🕘'], ...EMOJI_PACKS.map(([id, name, icon]) => [id, name, icon]), ['mine', 'Mine', '⭐']];
    if (!tab) tab = (s.recentEmojis || []).length ? 'recent' : 'cute';
    const items = tab === 'recent' ? (s.recentEmojis || []) : tab === 'mine' ? mine : split(EMOJI_PACKS.find((p) => p[0] === tab)[3]);
    panel.innerHTML = `<div class="gp-emoji-tabs" role="tablist">${tabs.map(([id, name, icon]) => `<button type="button" role="tab" data-etab="${id}" aria-selected="${tab === id}" title="${name}"><span>${esc(icon)}</span><small>${name}</small></button>`).join('')}</div>
        <div class="gp-emoji-grid">${items.map((x, i) => `<button type="button" data-emo="${i}" class="${[...x].length > 3 ? 'wide' : ''}">${esc(x)}${tab === 'mine' ? `<i data-del="${i}" aria-label="Remove">×</i>` : ''}</button>`).join('') || `<p>${tab === 'mine' ? 'Add your own emojis or text faces below.' : 'Emojis you use show up here.'}</p>`}</div>
        ${tab === 'mine' ? '<form class="gp-emoji-add"><input name="e" maxlength="40" placeholder="Type or paste an emoji or text face" autocomplete="off"><button>Add</button></form>' : ''}`;
    panel.querySelectorAll('[data-etab]').forEach((b) => b.onclick = () => { tab = b.dataset.etab; draw(); });
    panel.querySelectorAll('[data-emo]').forEach((b) => b.onclick = (e) => {
        if (e.target.closest('[data-del]')) { s.myEmojis = mine.filter((_, i) => i !== +e.target.dataset.del); saveSettingsDebounced(); draw(); return; }
        insert(items[+b.dataset.emo]);
    });
    const form = panel.querySelector('.gp-emoji-add');
    if (form) form.onsubmit = (e) => { e.preventDefault(); const v = form.elements.e.value.trim(); if (!v) return; s.myEmojis = [...mine.filter((x) => x !== v), v].slice(-80); saveSettingsDebounced(); draw(); };
}
function openPanel(box) {
    if (panel && target === box) { closePanel(); return; }
    closePanel(); target = box;
    const phone = document.getElementById('gp-phone'); if (!phone) return;
    panel = document.createElement('div'); panel.className = 'gp-emoji-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Emojis');
    const r = box.getBoundingClientRect(), pr = phone.getBoundingClientRect();
    panel.style.bottom = Math.max(60, pr.bottom - r.top + 8) + 'px';
    phone.appendChild(panel); draw();
}
function addButtons(root) {
    root.querySelectorAll(BOXES).forEach((box) => {
        if (box.dataset.emojiReady) return; box.dataset.emojiReady = '1';
        const b = document.createElement('button'); b.type = 'button'; b.className = 'gp-emoji-btn'; b.setAttribute('aria-label', 'Emojis'); b.title = 'Emojis';
        b.innerHTML = '<i class="fa-regular fa-face-smile" aria-hidden="true"></i>';
        b.onclick = (e) => { e.preventDefault(); openPanel(box); };
        box.insertAdjacentElement('beforebegin', b);
    });
}
/** Watch the phone screen and add the emoji button to every text box that appears. */
export function installEmojiButtons() {
    const screen = document.getElementById('gp-screen');
    if (!screen || screen.dataset.emojiWatch) return; screen.dataset.emojiWatch = '1';
    addButtons(screen);
    new MutationObserver(() => { addButtons(screen); if (panel && !target?.isConnected) closePanel(); }).observe(screen, { childList: true, subtree: true });
    document.addEventListener('pointerdown', (e) => { if (panel && !panel.contains(e.target) && !e.target.closest('.gp-emoji-btn') && e.target !== target) closePanel(); }, true);
}
