// Settings → Fill my apps: one button that fills every installed app from the persona, the
// character card and the story, one app after another. Each app is topped up, not wiped.
import { getMeta, saveMeta, isPhoneAppInstalled } from './state.js';
import { getBank } from './bank.js';
import { applyBankSetup } from './bank-autofill.js';
import { applyStoryAccounts, accounts, applyBills, sharedBills, WIZARD } from './bank-accounts.js';
import { generateBankSetup, generateBankAccounts, generateBankBills, generateUserValues, generateCalendarBirthdays } from './social.js';
import { userValueSnapshot, parseUserValue, applyUserValues } from './user-values.js';
import { getBirthdays, saveBirthday } from './plans.js';
import { refreshDiscordServers, getDiscord } from './discord.js';
import { openPhoneSheet } from './phone-modal.js';
import { trDom } from './i18n.js';
import { MORE_FILLS } from './more-apps.js';
import { APP_FILLS, appFillDone } from './app-fills.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const has = (...ids) => ids.some((id) => { try { return isPhoneAppInstalled(id); } catch { return false; } });
async function optional(path) { try { return await import(path); } catch { return null; } }
const closetModule = () => optional(WIZARD ? './closet.js' : './destani.js');
const wizardPhone = async () => WIZARD;

/** The jobs, in order. Each: id, label, icon, ready() → shown?, done() → already filled?, run(opts, say) → summary text. */
const JOBS = [
    { id: 'values', label: 'Followers & counts', icon: 'fa-users', ready: () => has('tw', 'ig', 'of', 'chans'),
        done: () => false,
        async run() {
            const owner = getMeta(), base = userValueSnapshot();
            const r = await generateUserValues(base); const out = {};
            for (const [k, v] of Object.entries(r?.values || {})) if (k !== 'balance' && v != null) { try { out[k] = parseUserValue(v, k); } catch { /* not a number */ } }
            if (!Object.keys(out).length) return 'nothing found';
            applyUserValues({ ...out, balance: base.balance }, base, owner); return `${Object.keys(out).length} counts set`;
        } },
    { id: 'bank', label: 'Bank: balance, pay & bills', icon: 'fa-building-columns', ready: () => has('bank'),
        done: () => !!getBank().storySetup || !!getBank().manualBalanceSet,
        async run() { applyBankSetup(await generateBankSetup(getBank().currency)); return 'set up'; } },
    { id: 'bills', label: 'Bank: more bills & shared bills', icon: 'fa-receipt', ready: () => has('bank'),
        done: () => sharedBills().length > 0 || getBank().recurring.length >= 6,
        async run() { const b = getBank(); const n = applyBills(await generateBankBills(b.currency, [...b.recurring.map((x) => x.name), ...sharedBills().map((x) => x.name)], await wizardPhone())); return `${n.mine} bills${n.shared ? `, ${n.shared} shared` : ''}`; } },
    { id: 'accounts', label: 'Bank: other accounts', icon: 'fa-wallet', ready: () => has('bank'),
        done: () => accounts().length > 0,
        async run() { const n = applyStoryAccounts(await generateBankAccounts(getBank().currency, accounts().map((a) => a.name), await wizardPhone())); return `${n} accounts`; } },
    { id: 'closet', label: 'Closet', icon: 'fa-shirt', ready: () => has('closet'),
        done: () => false,
        async run(opts, say) { const m = await closetModule(); if (!m) return 'skipped'; const n = await m.fillCloset({ perSlot: opts.per, onProgress: say }); return `${n} pieces`; } },
    { id: 'couple', label: 'Couples', icon: 'fa-heart', ready: () => !WIZARD && has('couple'),
        done: () => !!getMeta().destani?.couple?.partner,
        async run() { const m = WIZARD ? null : await optional('./life.js'); if (!m?.autoSetupCouple) return 'skipped'; return (await m.autoSetupCouple({ force: true })) ? 'set up' : 'not together in the story yet'; } },
    { id: 'birthdays', label: 'Calendar birthdays', icon: 'fa-cake-candles', ready: () => has('calendar'),
        done: () => getBirthdays().length > 0,
        async run() { const r = await generateCalendarBirthdays(getBirthdays().map((b) => ({ ...b }))); let n = 0; for (const e of r?.birthdays || []) if (saveBirthday({ ...e, source: 'context' })?.changed) n++; saveMeta(); return `${n} birthdays`; } },
    { id: 'discord', label: 'Discord servers', icon: 'fa-brands fa-discord', ready: () => has('discord'),
        done: () => getDiscord().servers.length > 0,
        async run() { getDiscord().autoFilled = true; await refreshDiscordServers(); return `${getDiscord().servers.length} servers`; } },
    // Mail, Groceries, My Car, Work, Family, Wishlist, Glam, Boards, Forum, News, Owl Post…
    ...MORE_FILLS.map(([id, label, icon, done, run]) => ({ id: 'more-' + id, label, icon, ready: () => has(id), done, run })),
    // Contacts, Calendar, Channels, Instagram, Amazon/Shop, DoorDash, Stores, Ex Files, Health
    ...APP_FILLS.map(([id, label, icon, run]) => ({ id: 'app-' + id, label, icon, ready: () => has(id), done: () => appFillDone(id), run: () => run() })),
];

let running = false;
/** api: {render, toast, changed} */
export function openFillApps(host, api) {
    const jobs = JOBS.filter((j) => { try { return j.ready(); } catch { return false; } });
    const shade = openPhoneSheet(host, 'Fill my apps', `<div class="gp-group-composer gp-fillapps">
        <p>Reads your persona, the character card, the scenario and the story, then fills each app below one after another. Apps are topped up, not wiped. Apps you already filled are unticked.</p>
        <div class="gp-fillapps-list">${jobs.map((j) => { let d = false; try { d = j.done(); } catch { /* fine */ } return `<label class="gp-fillapps-row"><input type="checkbox" data-job="${j.id}" ${d ? '' : 'checked'}><i class="${j.icon.includes('fa-brands') ? j.icon : 'fa-solid ' + j.icon}" aria-hidden="true"></i><span>${esc(j.label)}${d ? ' <small>(already filled)</small>' : ''}</span><em data-state="${j.id}"></em></label>`; }).join('') || '<p>No apps to fill. Install some from the App Store first.</p>'}</div>
        ${jobs.some((j) => j.id === 'closet') ? `<label class="gp-fillapps-per">Closet pieces per section <select data-per>${[10, 25, 50].map((n) => `<option value="${n}" ${n === 25 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
        <button type="button" class="gp-save-preset gp-primary" data-go ${jobs.length ? '' : 'disabled'}><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> Fill my apps</button>
        <p data-status role="status"></p></div>`);
    const go = shade.querySelector('[data-go]'), status = shade.querySelector('[data-status]');
    go.onclick = async () => {
        if (running) { status.textContent = 'Already filling…'; return; }
        const owner = getMeta(), picked = jobs.filter((j) => shade.querySelector(`[data-job="${j.id}"]`)?.checked);
        if (!picked.length) { status.textContent = 'Tick at least one app.'; return; }
        const per = Number(shade.querySelector('[data-per]')?.value) || 25;
        running = true; go.disabled = true; shade.querySelectorAll('[data-job],[data-per]').forEach((x) => { x.disabled = true; });
        let ok = 0, bad = 0;
        try {
            for (const [i, j] of picked.entries()) {
                if (getMeta() !== owner) { status.textContent = 'The chat changed, so I stopped.'; break; }
                const st = shade.querySelector(`[data-state="${j.id}"]`), say = (m) => { if (st) st.textContent = m; };
                status.textContent = `Filling ${j.label} (${i + 1}/${picked.length})…`; say('working…'); if (st) st.className = 'is-busy';
                try { const r = await j.run({ per }, say); say('✓ ' + r); if (st) st.className = 'is-ok'; ok++; }
                catch (e) { say('✗ ' + String(e?.message || e).slice(0, 60)); if (st) { st.className = 'is-bad'; try { trDom(st); } catch { /* fine */ } } bad++; }
                api.changed?.();
            }
            if (getMeta() === owner) status.textContent = bad ? `Done: ${ok} filled, ${bad} couldn’t be filled. You can try those again.` : `Done! ${ok} app${ok === 1 ? '' : 's'} filled.`;
            api.toast?.(`Filled ${ok} app${ok === 1 ? '' : 's'}`, 'fa-wand-magic-sparkles');
        } finally {
            running = false; if (shade.isConnected) { go.disabled = false; shade.querySelectorAll('[data-job],[data-per]').forEach((x) => { x.disabled = false; }); }
        }
    };
}
