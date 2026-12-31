// A small entry in SillyTavern's Extensions list, so the phone is easy to find there.
// All the phone's settings still live in the Settings app inside the phone.
import { PHONE } from './more-list.js';
import { openPhone, openPhoneApp } from './ui.js';

const NAME = { D: 'Scripture’s Phone', W: 'Wizarding World Phone', H: 'Hogwarts Phone' }[PHONE];
const ID = 'gp-ext-entry-' + PHONE;

export async function addExtensionsEntry() {
    const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!host || document.getElementById(ID)) return;
    let version = '';
    try { version = (await (await fetch(new URL('./manifest.json', import.meta.url))).json()).version || ''; } catch { /* optional */ }
    const box = document.createElement('div');
    box.id = ID;
    box.className = 'gp-ext-entry';
    box.innerHTML = `<div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header"><b>${NAME}</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div>
        <div class="inline-drawer-content">
            <p style="margin:6px 0">${version ? 'Version ' + version + '. ' : ''}All of this phone’s settings are in the Settings app inside the phone.</p>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px">
                <div class="menu_button" data-gp-ext="open"><i class="fa-solid fa-mobile-screen-button"></i> Open phone</div>
                <div class="menu_button" data-gp-ext="settings"><i class="fa-solid fa-gear"></i> Phone settings</div>
            </div>
        </div></div>`;
    host.appendChild(box);
    box.querySelector('[data-gp-ext="open"]').addEventListener('click', () => { try { openPhone(); } catch (e) { console.warn(e); } });
    box.querySelector('[data-gp-ext="settings"]').addEventListener('click', () => { try { openPhoneApp('settings'); } catch (e) { console.warn(e); } });
}
