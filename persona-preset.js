// Persona presets: save the phone's persona-level setup (bank, closet, followers, car, job…)
// once, and every new chat with that persona starts with it already filled in.
// Saved in the extension settings, one list per phone, keyed by the persona.
import { getMeta, saveMeta, getSettings, onFreshMeta } from './state.js';
import { saveSettingsDebounced, user_avatar } from '../../../../script.js';
import { getBank } from './bank.js';
import { userValueSnapshot, applyUserValues } from './user-values.js';
import { PHONE, MORE_APPS } from './more-list.js';
import { openPhoneSheet } from './phone-modal.js';

const KEY = 'personaPresets' + PHONE;
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BANK_SKIP = ['transactions', 'syncQueue', 'txKeys', 'seenTags', 'seenRpBalances'];
const DP_CLOSET = ['closet', 'closetSeeded', 'closetStyle', 'closetV2', 'outfit', 'outfits', 'looks'];
const MORE_PARTS = [['car', 'My Car'], ['work', 'Work'], ['family', 'Family'], ['wishlist', 'Wishlist'], ['glam', 'Glam'], ['boards', 'Boards'], ['pantry', 'Groceries'], ['gear', 'Wand & Broom']];

export function personaKey() {
    if (typeof user_avatar === 'string' && user_avatar) return user_avatar;
    try { const n = SillyTavern.getContext().name1; return n ? 'name:' + n : ''; } catch { return ''; }
}
export function personaName() { try { return SillyTavern.getContext().name1 || 'this persona'; } catch { return 'this persona'; } }
function all() { const s = getSettings(); if (!s[KEY] || typeof s[KEY] !== 'object') s[KEY] = {}; return s[KEY]; }
export const presetFor = (key = personaKey()) => (key ? all()[key] || null : null);

/** The parts this phone can save, with a short summary of what's in this chat now. */
export function parts() {
    const m = getMeta(), out = [];
    const b = m.bank; if (b) out.push(['bank', 'Bank: balance, bills, accounts', `${(b.recurring || []).length} bills, ${(b.accounts || []).length} accounts`]);
    const cl = PHONE === 'D' ? m.destani?.closet : m.wizcloset?.items; if (cl?.length) out.push(['closet', 'Closet & outfits', `${cl.length} pieces`]);
    out.push(['values', 'Followers, counts & @handle', m.userHandle ? '@' + m.userHandle : '']);
    if (PHONE !== 'D' && m.hogwarts) out.push(['school', PHONE === 'H' ? 'House, year, wand, timetable & clubs' : 'Wand & house', [m.hogwarts.house, m.hogwarts.world?.wand?.wood].filter(Boolean).join(', ')]);
    for (const [id, label] of MORE_PARTS.filter(([x]) => MORE_APPS.includes(x))) { const v = m.more?.[id]; if (v && Object.keys(v).length) out.push(['more:' + id, label, '']); }
    return out;
}

function snapshot(pick) {
    const m = getMeta(), d = {};
    if (pick.includes('bank') && m.bank) { d.bank = clone(m.bank); for (const k of BANK_SKIP) delete d.bank[k]; }
    if (pick.includes('closet')) d.closet = PHONE === 'D' ? Object.fromEntries(DP_CLOSET.filter((k) => m.destani?.[k] !== undefined).map((k) => [k, clone(m.destani[k])])) : (() => { const c = clone(m.wizcloset || {}); delete c.seen; return c; })();
    if (pick.includes('values')) { try { const v = userValueSnapshot(); delete v.balance; delete v.currency; delete v.channelId; d.values = v; } catch { /* no social data */ } d.handle = m.userHandle || ''; }
    if (pick.includes('school') && m.hogwarts) { const h = m.hogwarts; d.school = clone({ house: h.house, year: h.year, timetable: h.timetable, myClubs: h.myClubs, clubs: h.clubs, wand: h.world?.wand }); }
    for (const p of pick.filter((x) => x.startsWith('more:'))) { const id = p.slice(5); if (m.more?.[id]) (d.more || (d.more = {}))[id] = clone(m.more[id]); }
    return d;
}

export function savePreset(pick, auto = true) {
    const key = personaKey(); if (!key) throw new Error('Pick a persona first.');
    all()[key] = { name: personaName(), savedAt: Date.now(), auto, pick, data: snapshot(pick) };
    saveSettingsDebounced();
    return all()[key];
}
export function deletePreset(key) { delete all()[key]; saveSettingsDebounced(); }
export function setAuto(key, on) { const p = all()[key]; if (p) { p.auto = !!on; saveSettingsDebounced(); } }

/** Copy a preset into this chat's phone. Replaces only the parts the preset has. */
export function applyPreset(p = presetFor()) {
    if (!p) return false;
    const m = getMeta(), d = clone(p.data);
    if (d.bank) { const b = getBank(); for (const k of Object.keys(b)) if (!BANK_SKIP.includes(k)) delete b[k]; Object.assign(b, d.bank); }
    if (d.closet) { if (PHONE === 'D') { m.destani = m.destani || {}; Object.assign(m.destani, d.closet); } else m.wizcloset = { ...d.closet, seen: {} }; }
    if (d.values) { try { const base = userValueSnapshot(); const vals = Object.fromEntries(Object.entries(d.values).filter(([, v]) => v != null)); applyUserValues({ ...vals, balance: getBank().balance }, base, m); } catch { /* counts are optional */ } }
    if (typeof d.handle === 'string' && d.handle) m.userHandle = d.handle;
    if (d.school) { const h = m.hogwarts || (m.hogwarts = {}); for (const k of ['house', 'year', 'timetable', 'myClubs', 'clubs']) if (d.school[k] !== undefined) h[k] = d.school[k]; if (d.school.wand) { h.world = h.world || {}; h.world.wand = d.school.wand; } }
    if (d.more) { m.more = m.more || {}; Object.assign(m.more, d.more); }
    m.presetLoaded = { name: p.name, at: Date.now() };
    saveMeta();
    return true;
}

// New chat: once the phone makes a fresh record for it, fill it from this persona's preset.
let loaded = null;
onFreshMeta((m) => {
    setTimeout(() => {
        try {
            const ctx = SillyTavern.getContext();
            if (!(ctx.chatId || ctx.getCurrentChatId?.()) || getMeta() !== m || m.presetLoaded) return;
            const p = presetFor(); if (!p || p.auto === false) return;
            if (applyPreset(p)) { loaded = p.name; window.dispatchEvent(new CustomEvent('phone-preset-loaded', { detail: p.name })); }
        } catch (e) { console.warn('[phone] preset not loaded', e); }
    }, 0);
});
export const lastAutoLoaded = () => loaded;

// ── Settings sheet ──
export function openPersonaPresets(host, api) {
    const draw = () => {
        const key = personaKey(), me = personaName(), p = presetFor(key), list = Object.entries(all()), m = getMeta();
        const ps = parts();
        const html = `<div class="gp-group-composer gp-fillapps">
            <p>Save this phone for <b>${esc(me)}</b>. Every new chat with ${esc(me)} then starts with it already filled in, so you don’t have to fill it again.</p>
            ${m.presetLoaded ? `<p class="gp-fillapps-note"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> This chat started from ${esc(m.presetLoaded.name)}’s preset.</p>` : ''}
            ${p ? `<p><b>Saved</b> ${esc(new Date(p.savedAt).toLocaleString())}: ${esc(p.pick.map((x) => ps.find((y) => y[0] === x)?.[1] || MORE_PARTS.find((y) => 'more:' + y[0] === x)?.[1] || x).join(', '))}.</p>
                <label class="gp-fillapps-row" style="grid-template-columns:auto 1fr"><input type="checkbox" data-auto ${p.auto !== false ? 'checked' : ''}><span>Load it automatically in new chats</span></label>
                <button type="button" class="gp-save-preset" data-load><i class="fa-solid fa-download" aria-hidden="true"></i> Load into this chat now</button>` : ''}
            <div class="gp-fillapps-list">${ps.map(([id, label, sum]) => `<label class="gp-fillapps-row" style="grid-template-columns:auto 1fr"><input type="checkbox" data-part="${id}" ${!p || p.pick.includes(id) ? 'checked' : ''}><span>${esc(label)}${sum ? ` <small>· ${esc(sum)}</small>` : ''}</span></label>`).join('')}</div>
            <button type="button" class="gp-save-preset gp-primary" data-save><i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> ${p ? 'Update' : 'Save'} ${esc(me)}’s preset from this chat</button>
            ${p ? `<button type="button" class="gp-save-preset" data-del="${esc(key)}"><i class="fa-solid fa-trash" aria-hidden="true"></i> Delete ${esc(me)}’s preset</button>` : ''}
            ${list.filter(([k]) => k !== key).length ? `<p><b>Other personas</b></p>${list.filter(([k]) => k !== key).map(([k, x]) => `<div class="gp-fillapps-row" style="grid-template-columns:1fr auto"><span>${esc(x.name)} <small>· saved ${esc(new Date(x.savedAt).toLocaleDateString())}</small></span><button type="button" class="gp-save-preset" data-del="${esc(k)}" aria-label="Delete ${esc(x.name)}’s preset"><i class="fa-solid fa-trash" aria-hidden="true"></i></button></div>`).join('')}` : ''}
            <p data-status role="status"></p></div>`;
        return html;
    };
    const shade = openPhoneSheet(host, 'Persona presets', draw());
    const bind = () => {
        const body = shade.querySelector('.gp-fillapps'), status = () => shade.querySelector('[data-status]');
        const redraw = (msg) => { body.outerHTML = draw(); bind(); if (msg) status().textContent = msg; };
        shade.querySelector('[data-save]')?.addEventListener('click', () => {
            const pick = [...shade.querySelectorAll('[data-part]:checked')].map((x) => x.dataset.part);
            if (!pick.length) { status().textContent = 'Tick at least one thing to save.'; return; }
            try { savePreset(pick, shade.querySelector('[data-auto]')?.checked !== false); api.toast?.(`Saved ${personaName()}’s phone`, 'fa-floppy-disk'); redraw('Saved. New chats with this persona will start with it.'); } catch (e) { status().textContent = e.message; }
        });
        shade.querySelector('[data-auto]')?.addEventListener('change', (e) => setAuto(personaKey(), e.target.checked));
        shade.querySelector('[data-load]')?.addEventListener('click', (e) => {
            if (e.currentTarget.dataset.sure !== '1') { e.currentTarget.dataset.sure = '1'; e.currentTarget.innerHTML = '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Tap again: this replaces those parts in this chat'; return; }
            applyPreset(); api.changed?.(); api.toast?.('Preset loaded', 'fa-download'); redraw('Loaded into this chat.');
        });
        shade.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
            if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.classList.add('gp-danger'); b.title = 'Tap again to delete'; if (b.textContent.trim()) b.lastChild.textContent = ' Tap again to delete'; return; }
            deletePreset(b.dataset.del); redraw('Deleted.');
        }));
    };
    bind();
}
