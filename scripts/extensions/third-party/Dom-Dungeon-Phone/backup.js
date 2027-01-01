// Settings > Backup: download every phone setting (and, if you like, this chat's phone) as a file,
// and load it back later, on this device or another one. Image API keys stay out unless you tick the box.
import { getSettings, getMeta, saveMeta, EXT_NAME } from './state.js';
import { extension_settings } from '../../../extensions.js';
import { saveSettingsDebounced, chat_metadata } from '../../../../script.js';
import { openPhoneSheet, closePhoneSheet } from './phone-modal.js';
import { PHONE } from './more-list.js';

const NAMES = { D: 'Dom Dungeon Phone', W: 'Wizarding World Phone', H: 'Hogwarts Phone' };
const META_KEY = 'glassphone';
const clone = (o) => JSON.parse(JSON.stringify(o ?? null));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function stripKeys(s) {
    const img = s?.phoneImage;
    if (img && typeof img === 'object') {
        if (img.apiKey) img.apiKey = '';
        if (Array.isArray(img.keys)) img.keys = img.keys.map((k) => ({ ...k, key: '' })).filter((k) => k.label || k.name);
    }
    return s;
}
async function version() { try { return (await (await fetch(new URL('./manifest.json', import.meta.url))).json()).version || ''; } catch { return ''; } }

export async function makeBackup({ chat = false, keys = false } = {}) {
    const settings = clone(getSettings());
    if (!keys) stripKeys(settings);
    const out = { kind: 'phone-backup', phone: PHONE, phoneName: NAMES[PHONE], version: await version(), savedAt: new Date().toISOString(), hasKeys: !!keys, settings };
    if (chat) { try { out.chat = clone(getMeta()); out.chatName = SillyTavern.getContext().chatId || ''; } catch { /* no chat open */ } }
    return out;
}

/** Puts a backup back. Returns what was restored. */
export function restoreBackup(data, { chat = false } = {}) {
    if (!data || data.kind !== 'phone-backup' || !data.settings || typeof data.settings !== 'object') throw new Error('That isn’t a phone backup file.');
    const cur = extension_settings[EXT_NAME] || (extension_settings[EXT_NAME] = {});
    const keepImg = clone(cur.phoneImage || {});
    for (const k of Object.keys(cur)) delete cur[k];
    Object.assign(cur, clone(data.settings));
    // A backup made without keys keeps the keys already on this device.
    if (!data.hasKeys && keepImg) {
        cur.phoneImage = { ...(cur.phoneImage || {}) };
        if (!cur.phoneImage.apiKey && keepImg.apiKey) cur.phoneImage.apiKey = keepImg.apiKey;
        if (Array.isArray(keepImg.keys) && keepImg.keys.length) cur.phoneImage.keys = keepImg.keys;
    }
    cur.phoneAppVersions = (Number(cur.phoneAppVersions) || 0) + 1;
    cur.phoneActivityVersion = (Number(cur.phoneActivityVersion) || 0) + 1;
    getSettings(); saveSettingsDebounced();
    let chatDone = false;
    if (chat && data.chat && typeof data.chat === 'object') { chat_metadata[META_KEY] = clone(data.chat); getMeta(); saveMeta(); chatDone = true; }
    return { settings: true, chat: chatDone };
}

function download(name, text) {
    const blob = new Blob([text], { type: 'application/json' }), url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function openBackup(host, api = {}) {
    const name = NAMES[PHONE];
    const shade = openPhoneSheet(host, 'Backup', `<div class="gp-group-composer gp-fillapps">
        <p class="gp-fillapps-note">Save all of ${esc(name)}’s settings to a file: themes, wallpapers, app layout, installed apps, persona presets, reference images and every other setting. Load it back here, or on another phone or browser.</p>
        <label class="gp-fillapps-row" style="display:flex;flex-direction:row;align-items:center;gap:10px;text-align:left;font-size:14px;padding:10px 12px"><input type="checkbox" data-bk-chat style="flex:none;width:22px;height:22px;margin:0"><span style="flex:1">Also save this chat’s phone (texts, bank, apps and everything else in it)</span></label>
        <label class="gp-fillapps-row" style="display:flex;flex-direction:row;align-items:center;gap:10px;text-align:left;font-size:14px;padding:10px 12px"><input type="checkbox" data-bk-keys style="flex:none;width:22px;height:22px;margin:0"><span style="flex:1">Include my image API keys <small>(keep the file private if you do)</small></span></label>
        <button type="button" class="gp-save-preset gp-primary" data-bk="download"><i class="fa-solid fa-download" aria-hidden="true"></i> Download backup</button>
        <button type="button" class="gp-save-preset" data-bk="copy"><i class="fa-solid fa-copy" aria-hidden="true"></i> Copy backup as text</button>
        <hr style="border:0;border-top:1px solid rgba(127,127,127,.3);margin:10px 0">
        <b>Restore</b>
        <p class="gp-fillapps-note">This replaces the phone’s current settings.</p>
        <label class="gp-fillapps-row" style="display:flex;flex-direction:row;align-items:center;gap:10px;text-align:left;font-size:14px;padding:10px 12px"><input type="checkbox" data-bk-rchat style="flex:none;width:22px;height:22px;margin:0"><span style="flex:1">Also restore the chat phone into this chat (if the backup has one)</span></label>
        <input type="file" accept=".json,application/json,text/plain" data-bk-file hidden>
        <button type="button" class="gp-save-preset" data-bk="upload"><i class="fa-solid fa-upload" aria-hidden="true"></i> Load a backup file</button>
        <textarea class="text_pole" rows="3" data-bk-text placeholder="…or paste backup text here"></textarea>
        <button type="button" class="gp-save-preset" data-bk="paste"><i class="fa-solid fa-paste" aria-hidden="true"></i> Restore from pasted text</button>
        <p data-status role="status"></p></div>`);
    const $ = (s) => shade.querySelector(s), status = (t) => { $('[data-status]').textContent = t; };
    const opts = () => ({ chat: $('[data-bk-chat]').checked, keys: $('[data-bk-keys]').checked });
    const stamp = () => new Date().toISOString().slice(0, 10);
    $('[data-bk="download"]').onclick = async () => {
        const b = await makeBackup(opts());
        download(`${name.replace(/[’']/g, '').replace(/[^A-Za-z]+/g, '-').replace(/-+$/, '')}-backup-${stamp()}.json`, JSON.stringify(b, null, 1));
        status('Backup downloaded. Keep the file somewhere safe.');
    };
    $('[data-bk="copy"]').onclick = async () => {
        const text = JSON.stringify(await makeBackup(opts()));
        try { await navigator.clipboard.writeText(text); status('Backup copied. Paste it into Notes or a message to yourself to keep it.'); }
        catch { $('[data-bk-text]').value = text; $('[data-bk-text]').select(); status('Couldn’t copy automatically: the backup is in the box below. Select it all and copy.'); }
    };
    let armed = '';
    const restore = (text, from) => {
        let data; try { data = JSON.parse(String(text || '').trim()); } catch { status('That isn’t a phone backup (the text couldn’t be read).'); return; }
        if (data?.kind !== 'phone-backup') { status('That isn’t a phone backup file.'); return; }
        if (armed !== from) {
            armed = from;
            status(`Backup from ${data.phoneName || 'a phone'}${data.version ? ' ' + data.version : ''}, saved ${String(data.savedAt || '').slice(0, 10)}${data.phone && data.phone !== PHONE ? ' (a different phone: most settings still carry over)' : ''}. Tap again to restore it.`);
            return data;
        }
        armed = '';
        try {
            const r = restoreBackup(data, { chat: $('[data-bk-rchat]').checked });
            closePhoneSheet(shade);
            api.toast?.(r.chat ? 'Settings and chat phone restored' : 'Settings restored', 'fa-rotate-left');
            api.changed?.();
        } catch (e) { status(e.message); }
    };
    let fileText = '';
    $('[data-bk="upload"]').onclick = () => { if (fileText && armed === 'file') { restore(fileText, 'file'); return; } $('[data-bk-file]').click(); };
    $('[data-bk-file]').onchange = async (e) => {
        const f = e.target.files?.[0]; if (!f) return;
        fileText = await f.text(); armed = '';
        if (restore(fileText, 'file')) $('[data-bk="upload"]').innerHTML = '<i class="fa-solid fa-rotate-left" aria-hidden="true"></i> Tap to restore this backup';
    };
    $('[data-bk="paste"]').onclick = () => restore($('[data-bk-text]').value, 'paste');
}
