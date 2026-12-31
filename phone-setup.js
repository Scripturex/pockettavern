// Settings > Set up: start from an empty phone (just App Store, Settings and Appearance)
// and download only the apps you want, or install every app at once.
import { PHONE_APPS } from './phone-apps.js';
import { getSettings, isPhoneAppInstalled, setPhoneAppInstalled } from './state.js';
import { saveSettingsDebounced } from '../../../../script.js';
import { openPhoneSheet, closePhoneSheet } from './phone-modal.js';

const KEEP = ['appstore', 'settings', 'appearance'];

/** 'empty' or 'all'. Returns how many apps changed. */
export function applyPhoneSetup(mode) {
    let n = 0;
    for (const app of PHONE_APPS) {
        if (app.essential) continue;
        const want = mode === 'all' || KEEP.includes(app.id);
        if (isPhoneAppInstalled(app.id) !== want && setPhoneAppInstalled(app.id, want)) n++;
    }
    if (mode === 'all') getSettings().tinder = true;
    getSettings().phoneSetupMode = mode;
    saveSettingsDebounced();
    return n;
}

export function openPhoneSetup(host, api) {
    const count = () => PHONE_APPS.filter((a) => isPhoneAppInstalled(a.id)).length;
    const mode = getSettings().phoneSetupMode;
    const body = `<div class="gp-group-composer gp-fillapps">
        <p>Choose how this phone starts. You can still add or remove any app in the App Store later.</p>
        <p class="gp-fillapps-note">${count()} of ${PHONE_APPS.length} apps are installed now.</p>
        <button type="button" class="gp-save-preset" data-setup="empty"><i class="fa-solid fa-box-open" aria-hidden="true"></i> <b>Empty phone</b><br><small>Only the App Store, Settings and Appearance. Download just the apps you want.</small></button>
        <button type="button" class="gp-save-preset" data-setup="all"><i class="fa-solid fa-mobile-screen-button" aria-hidden="true"></i> <b>Every app</b><br><small>Install all ${PHONE_APPS.length} apps.</small></button>
        ${mode ? `<p class="gp-fillapps-note">Last chosen: ${mode === 'all' ? 'Every app' : 'Empty phone'}.</p>` : ''}
        <p data-status role="status"></p></div>`;
    const shade = openPhoneSheet(host, 'Set up', body);
    shade.querySelectorAll('[data-setup]').forEach((b) => b.addEventListener('click', () => {
        const m = b.dataset.setup;
        if (m === 'empty' && b.dataset.sure !== '1') {
            b.dataset.sure = '1';
            b.innerHTML = '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> <b>Tap again to empty the phone</b><br><small>Your saved app data stays; reinstalled apps bring it back.</small>';
            return;
        }
        const n = applyPhoneSetup(m);
        closePhoneSheet(shade);
        api.changed?.();
        api.toast?.(m === 'all' ? 'Every app installed' : 'Phone emptied: open the App Store to add apps', m === 'all' ? 'fa-mobile-screen-button' : 'fa-box-open');
    }));
}
