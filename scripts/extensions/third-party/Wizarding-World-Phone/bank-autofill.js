// Bank → "Set up from story": fills the account for this roleplay from the scenario and bios.
// Runs by itself the first time the bank opens in a new chat (it can be turned off in the sheet).
import { getMeta, saveMeta, getSettings } from './state.js';
import { saveSettingsDebounced } from '../../../../script.js';
import { getBank, setUserBalance, addRecurring, addTransaction, harvestBankTags } from './bank.js';
import { generateBankSetup } from './social.js';
import { openPhoneSheet, closePhoneSheet } from './phone-modal.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let running = null;

export function applyBankSetup(r, { replaceBills = true } = {}) {
    const b = getBank();
    setUserBalance(Number(r.balance));
    const bills = (Array.isArray(r.bills) ? r.bills : []).filter((x) => x?.name && Number(x.amount)).slice(0, 8);
    if (replaceBills && bills.length) b.recurring = b.recurring.filter((x) => x.fromStory !== true);
    for (const x of bills) {
        if (b.recurring.some((y) => y.name.toLowerCase() === String(x.name).toLowerCase())) continue;
        const rec = addRecurring({ name: x.name, amount: Number(x.amount), day: x.day, category: x.category || 'bills' }); if (rec) rec.fromStory = true;
    }
    for (const t of (Array.isArray(r.recent) ? r.recent : []).slice(0, 6).reverse()) {
        if (!Number(t?.amount)) continue;
        const tx = addTransaction({ amount: Number(t.amount), label: t.label, category: t.category || 'other', silent: true, historyOnly: true }); if (tx) tx.fromStory = true;
    }
    if (r.payday?.amount) b.payday = { label: String(r.payday.label || 'Paycheck').slice(0, 60), amount: Math.abs(Number(r.payday.amount)), day: Math.max(1, Math.min(31, parseInt(r.payday.day) || 1)) };
    if (r.job) b.job = String(r.job).slice(0, 80);
    b.storySetup = { at: Date.now(), reason: String(r.reason || '').slice(0, 400) };
    saveMeta();
}

/** First bank visit in a chat: set the account up from the story once, quietly. */
export function maybeAutoBank(api) {
    const m = getMeta(), b = getBank();
    if (getSettings().bankAutoSetup === false || b.storySetup || b.autoTried || b.manualBalanceSet || b.transactions.length || running) return;
    b.autoTried = true; saveMeta();
    running = generateBankSetup(b.currency).then((r) => { if (getMeta() !== m) return; applyBankSetup(r); api.toast?.('Bank set up from your story', 'fa-building-columns'); api.render?.(); })
        .catch(() => {}).finally(() => { running = null; });
}

export function openBankSetup(host, api) {
    harvestBankTags();
    const b = getBank(), owner = getMeta();
    const shade = openPhoneSheet(host, 'Set up from story', `<div class="gp-group-composer gp-bank-setup">
        <p>Reads the scenario, the character bios and your persona, then fills in your balance, pay, bills and a few recent purchases for this roleplay.</p>
        ${b.job ? `<p><b>Income:</b> ${esc(b.job)}${b.payday ? ` · ${esc(b.payday.label)} on day ${b.payday.day}` : ''}</p>` : ''}
        ${b.storySetup?.reason ? `<p><small>${esc(b.storySetup.reason)}</small></p>` : ''}
        <label class="gp-imgproxy-on"><input type="checkbox" data-auto ${getSettings().bankAutoSetup === false ? '' : 'checked'}> Set up new chats by itself</label>
        <button type="button" class="gp-save-preset gp-primary" data-go>Set up from story</button>
        <p data-status role="status"></p></div>`);
    const status = shade.querySelector('[data-status]'), go = shade.querySelector('[data-go]');
    shade.querySelector('[data-auto]').onchange = (e) => { getSettings().bankAutoSetup = e.target.checked; saveSettingsDebounced(); };
    go.onclick = async () => {
        if (running) { status.textContent = 'Already working on it…'; return; }
        go.disabled = true; status.textContent = 'Reading the story, bios and persona…';
        try {
            running = generateBankSetup(b.currency); const r = await running;
            if (getMeta() !== owner) return;
            applyBankSetup(r); closePhoneSheet(shade); api.changed?.(); api.render?.(); api.toast?.('Bank set up from your story', 'fa-check');
        } catch (e) { if (shade.isConnected) status.textContent = e.message || 'Could not set up the bank'; }
        finally { running = null; if (shade.isConnected) go.disabled = false; }
    };
}
