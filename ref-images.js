// Settings → Reference images: base pictures for every character and persona.
// They are saved per character / persona and used by themselves whenever that bot or persona
// is in the chat, so every app that makes pictures keeps faces and looks the same.
import { getSettings } from './state.js';
import { saveSettingsDebounced, user_avatar } from '../../../../script.js';
import { openPhoneSheet, closePhoneSheet } from './phone-modal.js';
import { preparePhotoUpload, persistPhoto } from './photo-upload.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MAX = 4;
const store = () => { const s = getSettings(); if (!s.refImages || typeof s.refImages !== 'object') s.refImages = {}; return s.refImages; };
const keyOf = (kind, key) => `${kind}:${key}`;
const norm = (n) => String(n || '').trim().toLowerCase();

/** Saved references for one person: {name, images:[url], note} or null. */
export function getRefEntry(kind, key) { const e = store()[keyOf(kind, key)]; return e && (e.images?.length || e.note) ? e : null; }
/** Find saved references by name (for contacts and group members that match a character or persona). */
export function refEntryByName(name) { const n = norm(name); if (!n) return null; return Object.values(store()).find((e) => norm(e.name) === n && (e.images?.length || e.note)) || null; }

/** The character(s) and persona in the open chat. */
export function activeRefPeople() {
    const ctx = SillyTavern.getContext();
    const chars = ctx.groupId ? (ctx.characters || []).filter((c) => (ctx.groups?.find((g) => g.id === ctx.groupId)?.members || []).includes(c.avatar) || ctx.version === 'PocketTavern')
        : [ctx.characters?.[ctx.characterId]].filter(Boolean);
    return { chars: chars.map((c) => ({ key: c.avatar, name: c.name })), persona: user_avatar ? { key: user_avatar, name: ctx.name1 } : null };
}
export function currentCharRefs() { const p = activeRefPeople().chars[0]; return p ? getRefEntry('char', p.key) || refEntryByName(p.name) : null; }
export function currentPersonaRefs() { const p = activeRefPeople().persona; return p ? getRefEntry('persona', p.key) || refEntryByName(p.name) : null; }

/** Everyone you have made: SillyTavern lists all cards; PocketTavern hands the phone its own list. */
export async function listRefRoster() {
    const ctx = SillyTavern.getContext();
    if (typeof ctx.pocketTavernRoster === 'function') {
        const r = await ctx.pocketTavernRoster();
        return { characters: r.characters || [], personas: r.personas || [] };
    }
    const characters = (ctx.characters || []).filter((c) => c?.avatar && c.avatar !== 'none').map((c) => ({ key: c.avatar, name: c.name, avatar: `/thumbnail?type=avatar&file=${encodeURIComponent(c.avatar)}`, full: `/characters/${encodeURIComponent(c.avatar)}` }));
    const personas = Object.entries(ctx.powerUserSettings?.personas || {}).map(([file, name]) => ({ key: file, name: String(name || file), avatar: `/thumbnail?type=persona&file=${encodeURIComponent(file)}`, full: `/User Avatars/${encodeURIComponent(file)}` }));
    return { characters, personas };
}

let tab = 'char', filter = '';
export async function openRefImages(host, api) {
    const shade = openPhoneSheet(host, 'Reference images', `<div class="gp-refs"><p>Give each character and persona base pictures. The phone uses them for every picture it makes of that person, whenever they are in the chat. No pictures set = it uses their avatar.</p>
        <div class="gp-refs-tabs" role="tablist"><button type="button" role="tab" data-rtab="char">Characters</button><button type="button" role="tab" data-rtab="persona">Personas</button></div>
        <input type="search" class="gp-refs-search" placeholder="Search names" aria-label="Search names" value="${esc(filter)}">
        <div class="gp-refs-list" role="list"><p class="gp-refs-empty">Loading…</p></div></div>`);
    const list = shade.querySelector('.gp-refs-list');
    let roster = { characters: [], personas: [] };
    try { roster = await listRefRoster(); } catch (e) { list.innerHTML = `<p class="gp-refs-empty">${esc(e.message || 'Could not load the list')}</p>`; return; }
    const draw = () => {
        if (!shade.isConnected) return;
        shade.querySelectorAll('[data-rtab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.rtab === tab)));
        const active = activeRefPeople(), activeKeys = new Set(tab === 'char' ? active.chars.map((c) => c.key) : [active.persona?.key]);
        const people = (tab === 'char' ? roster.characters : roster.personas).filter((p) => !filter || norm(p.name).includes(norm(filter)))
            .sort((a, b) => (activeKeys.has(b.key) - activeKeys.has(a.key)) || String(a.name).localeCompare(String(b.name)));
        list.innerHTML = people.map((p) => {
            const e = getRefEntry(tab, p.key), n = e?.images?.length || 0;
            return `<button type="button" role="listitem" class="gp-refs-row" data-rkey="${esc(p.key)}"><span class="gp-refs-ava">${p.avatar ? `<img src="${esc(p.avatar)}" alt="" loading="lazy">` : esc(String(p.name).slice(0, 1))}</span>
                <span class="gp-refs-main"><b>${esc(p.name)}</b><small>${activeKeys.has(p.key) ? '<em>In this chat</em> · ' : ''}${n ? `${n} reference picture${n === 1 ? '' : 's'}` : 'Using avatar'}${e?.note ? ' · notes' : ''}</small></span>
                <span class="gp-refs-thumbs">${(e?.images || []).slice(0, 3).map((u) => `<img src="${esc(u)}" alt="">`).join('')}</span><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>`;
        }).join('') || `<p class="gp-refs-empty">${filter ? 'No one by that name.' : tab === 'char' ? 'No characters yet.' : 'No personas yet.'}</p>`;
        list.querySelectorAll('[data-rkey]').forEach((b) => b.onclick = () => { const p = people.find((x) => String(x.key) === b.dataset.rkey); if (p) editPerson(host, api, tab, p, () => openRefImages(host, api)); });
    };
    shade.querySelectorAll('[data-rtab]').forEach((b) => b.onclick = () => { tab = b.dataset.rtab; draw(); });
    shade.querySelector('.gp-refs-search').oninput = (e) => { filter = e.target.value; draw(); };
    draw();
}

function editPerson(host, api, kind, person, back) {
    const all = store(), k = keyOf(kind, person.key);
    const entry = { name: person.name, images: [...(all[k]?.images || [])], note: all[k]?.note || '' };
    const shade = openPhoneSheet(host, esc(person.name), `<form class="gp-refs-edit">
        <p>${kind === 'char' ? 'Character' : 'Persona'} reference pictures (up to ${MAX}). Clear face shots work best; add a full-body one for outfits and build.</p>
        <div class="gp-refs-grid"></div>
        <div class="gp-refs-actions"><button type="button" class="gp-save-preset" data-add>Add pictures</button>${person.full || person.avatar ? '<button type="button" class="gp-save-preset" data-ava>Use avatar</button>' : ''}</div>
        <input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden>
        <label>Appearance notes <small>(optional, added to every picture of ${esc(person.name)})</small><textarea name="note" rows="3" maxlength="600" placeholder="e.g. freckles, septum piercing, long black hair with bangs, tattoo sleeve on left arm">${esc(entry.note)}</textarea></label>
        <p data-status role="status"></p>
        <div class="gp-refs-actions"><button type="button" class="gp-save-preset" data-back>Back</button><button class="gp-save-preset gp-primary">Save</button></div></form>`);
    const grid = shade.querySelector('.gp-refs-grid'), status = shade.querySelector('[data-status]'), file = shade.querySelector('input[type=file]'), form = shade.querySelector('form');
    const draw = () => {
        grid.innerHTML = entry.images.map((u, i) => `<div class="gp-refs-pic"><img src="${esc(u)}" alt="Reference ${i + 1}">${i === 0 ? '<em>Main</em>' : `<button type="button" data-main="${i}" aria-label="Make this the main picture">Main</button>`}<button type="button" class="gp-refs-x" data-del="${i}" aria-label="Remove picture ${i + 1}">×</button></div>`).join('') || '<p class="gp-refs-empty">No pictures yet. The avatar is used until you add some.</p>';
        grid.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => { entry.images.splice(+b.dataset.del, 1); draw(); });
        grid.querySelectorAll('[data-main]').forEach((b) => b.onclick = () => { const [x] = entry.images.splice(+b.dataset.main, 1); entry.images.unshift(x); draw(); });
        shade.querySelector('[data-add]').disabled = entry.images.length >= MAX;
    };
    shade.querySelector('[data-add]').onclick = () => file.click();
    file.onchange = async () => {
        const picks = [...file.files].slice(0, MAX - entry.images.length); file.value = '';
        for (const f of picks) {
            status.textContent = 'Adding…';
            try { const prepared = await preparePhotoUpload(f, { maxDimension: 1280, quality: .9 }); entry.images.push(await persistPhoto(prepared, 'ref')); draw(); }
            catch (e) { status.textContent = e.message || 'Could not add that picture'; return; }
        }
        status.textContent = '';
    };
    shade.querySelector('[data-ava]')?.addEventListener('click', () => { const u = person.full || person.avatar; if (u && !entry.images.includes(u) && entry.images.length < MAX) { entry.images.push(u); draw(); } });
    shade.querySelector('[data-back]').onclick = () => { closePhoneSheet(shade); back(); };
    form.onsubmit = (e) => {
        e.preventDefault(); entry.note = form.elements.note.value.trim();
        if (entry.images.length || entry.note) all[k] = entry; else delete all[k];
        saveSettingsDebounced(); api.toast?.(`Saved for ${person.name}`, 'fa-image'); closePhoneSheet(shade); back();
    };
    draw();
}
