// Bank → more accounts: savings, cards, joint accounts, and {{char}}'s accounts that {{user}} can use.
// The main "Personal account" stays the phone's balance; these sit beside it, each with its own
// balance and history, and money can move between them and the main account.
import { getMeta, saveMeta, isPhoneAppInstalled } from './state.js';
import { getBank, addTransaction, roundMoney, fmtMoney } from './bank.js';
import { generateBankAccounts } from './social.js';
import { openPhoneSheet, closePhoneSheet } from './phone-modal.js';

/** The wizard phones set this to true (Gringotts vaults). */
export const WIZARD = false;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const genId = () => 'ac' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const str = (v, n = 80) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

export const KINDS = WIZARD
    ? [['vault', 'Gringotts vault', 'fa-key'], ['savings', 'Savings vault', 'fa-piggy-bank'], ['purse', 'Purse / pocket money', 'fa-sack-dollar'], ['card', 'Muggle bank card', 'fa-credit-card'], ['trust', 'Family trust', 'fa-landmark'], ['joint', 'Shared vault', 'fa-people-arrows'], ['other', 'Other', 'fa-wallet']]
    : [['checking', 'Checking', 'fa-wallet'], ['savings', 'Savings', 'fa-piggy-bank'], ['credit', 'Credit card', 'fa-credit-card'], ['joint', 'Joint account', 'fa-people-arrows'], ['business', 'Business', 'fa-briefcase'], ['trust', 'Trust fund', 'fa-landmark'], ['cash', 'Cash / allowance', 'fa-money-bill-wave'], ['other', 'Other', 'fa-wallet']];
const ACCESS = [['full', 'Full access (can spend and move money)'], ['card', 'Has their card (can spend)'], ['view', 'Can only see it']];
const kindOf = (k) => KINDS.find((x) => x[0] === k) || KINDS.at(-1);

function charName() { try { return SillyTavern.getContext().name2 || ''; } catch { return ''; } }
function userName() { try { return SillyTavern.getContext().name1 || ''; } catch { return ''; } }

export function accounts() {
    const b = getBank();
    if (!Array.isArray(b.accounts)) b.accounts = [];
    return b.accounts;
}
export const findAccount = (id) => accounts().find((a) => a.id === id) || null;

function clean(a, old = {}) {
    const alias = WIZARD ? { credit: 'card', checking: 'vault', business: 'other', cash: 'purse' } : { vault: 'checking', card: 'credit', purse: 'cash' };
    const k0 = String(a.kind || '').toLowerCase(), k1 = alias[k0] || k0;
    const kind = KINDS.some((k) => k[0] === k1) ? k1 : (old.kind || (a.kind ? 'other' : KINDS[0][0]));
    const owner = ['me', 'char', 'joint'].includes(a.owner) ? a.owner : (old.owner || 'me');
    const access = owner === 'me' ? 'full' : (ACCESS.some((x) => x[0] === a.access) ? a.access : (old.access || 'card'));
    const holder = owner === 'me' ? '' : str(a.holder, 50) || old.holder || charName();
    const balance = roundMoney(Number(String(a.balance ?? old.balance ?? 0).replace(/[^0-9.\-]/g, '')) || 0);
    return { id: old.id || genId(), name: str(a.name, 50) || old.name || kindOf(kind)[1], kind, owner, holder, access, balance, limit: Number(a.limit) > 0 ? roundMoney(Number(a.limit)) : (old.limit || 0), note: str(a.note ?? old.note ?? '', 160), history: old.history || [], fromStory: a.fromStory ?? old.fromStory ?? false };
}

export function addAccount(data) { const a = clean(data); accounts().push(a); saveMeta(); return a; }
export function updateAccount(id, data) { const list = accounts(), i = list.findIndex((a) => a.id === id); if (i < 0) return null; list[i] = clean(data, list[i]); saveMeta(); return list[i]; }
export function removeAccount(id) { const b = getBank(); b.accounts = accounts().filter((a) => a.id !== id); saveMeta(); }

function record(a, amount, label) {
    a.history.unshift({ id: genId(), at: Date.now(), amount: roundMoney(amount), label: str(label, 60) });
    a.history = a.history.slice(0, 60);
}

/** Spend from (negative) or add to (positive) an extra account. */
export function accountTx(id, amount, label) {
    const a = findAccount(id), amt = roundMoney(amount);
    if (!a || !Number.isFinite(amt) || !amt) return null;
    if (amt < 0 && a.access === 'view') throw new Error(`You can only look at ${a.holder || 'this'}’s account`);
    a.balance = roundMoney(a.balance + amt); record(a, amt, label || (amt < 0 ? 'Payment' : 'Money in')); saveMeta(); return a;
}

/** Move money between an extra account and the main account. toMain=true pulls into the main account. */
export function moveMoney(id, amount, toMain) {
    const a = findAccount(id), amt = roundMoney(Math.abs(amount));
    if (!a || !(amt > 0)) return null;
    if (toMain && a.access === 'view') throw new Error(`You can only look at ${a.holder || 'this'}’s account`);
    a.balance = roundMoney(a.balance + (toMain ? -amt : amt));
    record(a, toMain ? -amt : amt, toMain ? 'To my personal account' : 'From my personal account');
    addTransaction({ amount: toMain ? amt : -amt, label: toMain ? `From ${a.name}${a.owner !== 'me' ? ` (${a.holder})` : ''}` : `To ${a.name}${a.owner !== 'me' ? ` (${a.holder})` : ''}`, category: 'перевод' });
    saveMeta(); return a;
}

/** Adds the story-made accounts, skipping names that are already there. */
export function applyStoryAccounts(list) {
    const have = new Set(accounts().map((a) => (a.name + '|' + a.holder).toLowerCase()));
    let n = 0;
    for (const x of (Array.isArray(list) ? list : []).slice(0, 8)) {
        if (!x?.name) continue;
        const a = clean({ ...x, fromStory: true });
        if (have.has((a.name + '|' + a.holder).toLowerCase())) continue;
        have.add((a.name + '|' + a.holder).toLowerCase()); accounts().push(a); n++;
    }
    saveMeta(); return n;
}

const whose = (a) => a.owner === 'me' ? 'yours' : a.owner === 'joint' ? `joint with ${a.holder}` : `${a.holder}’s`;

/** One line for the roleplay prompt, so the story knows these accounts exist. */
export function bankAccountsLine() {
    const list = getMeta().bank?.accounts;
    if (!Array.isArray(list) || !list.length || !isPhoneAppInstalled('bank')) return '';
    const parts = list.map((a) => `${a.name} (${kindOf(a.kind)[1].toLowerCase()}, ${a.owner === 'me' ? 'their own' : a.owner === 'joint' ? `joint with ${a.holder}` : `${a.holder}'s account, ${a.access === 'view' ? 'they can only see it' : a.access === 'card' ? 'they have the card' : 'they have full access'}`}): ${fmtMoney(a.balance)}${a.limit ? ` of ${fmtMoney(a.limit)} limit` : ''}${a.note ? ` — ${a.note}` : ''}`);
    return `- Their other bank accounts besides the main one: ${parts.join('; ')}. When someone uses an account they do not own, the owner can notice the spending.`;
}

// ── UI ──
export function accountsSectionHtml(icon) {
    const list = accounts();
    const rows = list.map((a) => `<button type="button" class="gp-acct" data-acct="${esc(a.id)}"><span class="gp-acct-ic gp-acct-${a.owner}"><i class="fa-solid ${kindOf(a.kind)[2]}" aria-hidden="true"></i></span><span class="gp-acct-main"><b>${esc(a.name)}</b><small>${esc(kindOf(a.kind)[1])} · ${esc(whose(a))}${a.owner !== 'me' && a.access !== 'full' ? ` · ${a.access === 'card' ? 'card' : 'view only'}` : ''}</small></span><strong class="${a.balance < 0 ? 'is-negative' : ''}">${esc(fmtMoney(a.balance))}</strong></button>`).join('');
    return `<div class="gp-wallet-section-title"><h3>${WIZARD ? 'Vaults & accounts' : 'Accounts'}</h3><button type="button" data-acct-story title="Find accounts from the story"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> From story</button></div>
        <section class="gp-accts">${rows || `<p class="gp-acct-empty">Add savings, cards, joint accounts, or ${esc(charName() || 'your character')}’s accounts you can use.</p>`}<button type="button" class="gp-acct-add" data-acct-new><i class="fa-solid fa-plus" aria-hidden="true"></i> Add account</button></section>`;
}

/** Wires the Accounts section. api: {render, toast, updateInjection} */
export function bindAccounts(host, api) {
    const root = host.querySelector('.gp-accts')?.parentElement; if (!root) return;
    host.querySelector('[data-acct-new]')?.addEventListener('click', () => openAccountForm(host, api));
    host.querySelector('[data-acct-story]')?.addEventListener('click', () => openAccountStory(host, api));
    host.querySelectorAll('[data-acct]').forEach((b) => b.addEventListener('click', () => openAccount(host, api, b.dataset.acct)));
}
const done = (api) => { api.updateInjection?.(); api.render?.(); };

function openAccountForm(host, api, id = '') {
    const a = id ? findAccount(id) : null, owner = getMeta(), ch = charName();
    const v = a || { owner: 'me', kind: KINDS[0][0], access: 'card', holder: ch, balance: '' };
    const shade = openPhoneSheet(host, a ? 'Edit account' : 'Add account', `<form class="gp-group-composer gp-acct-form">
        <label>Name<input name="name" maxlength="50" value="${esc(a?.name || '')}" placeholder="${WIZARD ? 'e.g. Vault 713' : 'e.g. High-yield savings'}"></label>
        <label>Type<select name="kind">${KINDS.map(([k, l]) => `<option value="${k}"${v.kind === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        <label>Whose is it?<select name="owner"><option value="me"${v.owner === 'me' ? ' selected' : ''}>Mine</option><option value="char"${v.owner === 'char' ? ' selected' : ''}>Someone else’s that I can use</option><option value="joint"${v.owner === 'joint' ? ' selected' : ''}>Joint (shared)</option></select></label>
        <label data-other>Account holder<input name="holder" maxlength="50" value="${esc(v.holder || ch)}" placeholder="${esc(ch || 'Their name')}"></label>
        <label data-other>My access<select name="access">${ACCESS.map(([k, l]) => `<option value="${k}"${v.access === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        <label>Balance${v.kind === 'credit' ? ' (negative = owed)' : ''}<input name="balance" inputmode="decimal" value="${esc(v.balance ?? '')}" placeholder="0"></label>
        <label>Credit limit (optional)<input name="limit" inputmode="decimal" value="${esc(a?.limit || '')}" placeholder="0"></label>
        <label>Note (optional)<input name="note" maxlength="160" value="${esc(a?.note || '')}" placeholder="e.g. ${esc(ch || 'They')} gave me the card for groceries"></label>
        <button type="submit" class="gp-save-preset gp-primary">${a ? 'Save' : 'Add account'}</button></form>`);
    const form = shade.querySelector('form');
    const sync = () => { const other = form.elements.owner.value !== 'me'; form.querySelectorAll('[data-other]').forEach((el) => { el.hidden = !other; }); if (form.elements.owner.value === 'joint') form.elements.access.value = 'full'; };
    form.elements.owner.onchange = sync; sync();
    form.onsubmit = (e) => {
        e.preventDefault(); if (getMeta() !== owner) return;
        const f = Object.fromEntries(new FormData(form));
        if (a) updateAccount(a.id, f); else addAccount(f);
        closePhoneSheet(shade); done(api); api.toast?.(a ? 'Account saved' : 'Account added', 'fa-check');
    };
}

function openAccount(host, api, id) {
    const a = findAccount(id); if (!a) return;
    const owner = getMeta(), canSpend = a.access !== 'view';
    const hist = a.history.slice(0, 20).map((t) => `<div class="gp-acct-tx"><span>${esc(t.label)}<small>${esc(new Date(t.at).toLocaleDateString())}</small></span><b class="${t.amount > 0 ? 'is-income' : ''}">${t.amount > 0 ? '+' : ''}${esc(fmtMoney(t.amount))}</b></div>`).join('');
    const shade = openPhoneSheet(host, a.name, `<div class="gp-group-composer gp-acct-sheet">
        <p class="gp-acct-sum"><span>${esc(kindOf(a.kind)[1])} · ${esc(whose(a))}</span><strong class="${a.balance < 0 ? 'is-negative' : ''}">${esc(fmtMoney(a.balance))}</strong>${a.limit ? `<small>Limit ${esc(fmtMoney(a.limit))}</small>` : ''}</p>
        ${a.note ? `<p><small>${esc(a.note)}</small></p>` : ''}
        ${a.owner !== 'me' && !canSpend ? `<p><small>You can see ${esc(a.holder)}’s balance but not spend from it.</small></p>` : ''}
        <form class="gp-acct-move"><label>Amount<input name="amount" inputmode="decimal" placeholder="0" required></label><label>What for (optional)<input name="label" maxlength="60" placeholder="e.g. Groceries"></label>
        <div class="gp-acct-btns">${canSpend ? '<button type="submit" value="spend">Pay with it</button>' : ''}<button type="submit" value="add">Add money</button>${canSpend ? '<button type="submit" value="tomain">Move to my account</button>' : ''}<button type="submit" value="frommain">Move from my account</button></div>
        <p class="gp-wallet-error" role="alert" data-err></p></form>
        <h4>History</h4><div class="gp-acct-hist">${hist || '<p><small>Nothing yet.</small></p>'}</div>
        <div class="gp-acct-btns"><button type="button" data-edit>Edit</button><button type="button" data-del class="gp-acct-del">Delete</button></div></div>`);
    const form = shade.querySelector('form'), err = shade.querySelector('[data-err]');
    form.onsubmit = (e) => {
        e.preventDefault(); if (getMeta() !== owner) return;
        const how = e.submitter?.value || 'spend', amt = Math.abs(Number(String(form.elements.amount.value).replace(/[^0-9.]/g, '')));
        if (!(amt > 0)) { err.textContent = 'Enter an amount above zero'; return; }
        try {
            const label = form.elements.label.value;
            if (how === 'spend') accountTx(a.id, -amt, label || 'Payment');
            else if (how === 'add') accountTx(a.id, amt, label || 'Money in');
            else moveMoney(a.id, amt, how === 'tomain');
        } catch (x) { err.textContent = x.message; return; }
        closePhoneSheet(shade); done(api); api.toast?.('Done', 'fa-check');
    };
    shade.querySelector('[data-edit]').onclick = () => { closePhoneSheet(shade); openAccountForm(host, api, a.id); };
    shade.querySelector('[data-del]').onclick = (e) => {
        if (e.target.dataset.sure) { removeAccount(a.id); closePhoneSheet(shade); done(api); api.toast?.('Account removed', 'fa-trash'); return; }
        e.target.dataset.sure = '1'; e.target.textContent = 'Tap again to delete';
    };
}

let running = null;
function openAccountStory(host, api) {
    const owner = getMeta(), ch = charName() || 'your character';
    const shade = openPhoneSheet(host, 'Accounts from story', `<div class="gp-group-composer">
        <p>Reads the scenario, the character bios and your persona, then adds the other accounts ${esc(userName() || 'you')} would have: savings, cards, joint accounts, and any of ${esc(ch)}’s accounts or cards you have access to.</p>
        <button type="button" class="gp-save-preset gp-primary" data-go>Find my accounts</button><p data-status role="status"></p></div>`);
    const go = shade.querySelector('[data-go]'), status = shade.querySelector('[data-status]');
    go.onclick = async () => {
        if (running) { status.textContent = 'Already working on it…'; return; }
        go.disabled = true; status.textContent = 'Reading the story, bios and persona…';
        try {
            running = generateBankAccounts(getBank().currency, accounts().map((a) => a.name), WIZARD); const r = await running;
            if (getMeta() !== owner) return;
            const n = applyStoryAccounts(r);
            closePhoneSheet(shade); done(api); api.toast?.(n ? `Added ${n} account${n === 1 ? '' : 's'}` : 'No new accounts found', 'fa-building-columns');
        } catch (e) { if (shade.isConnected) status.textContent = e.message || 'Could not read the story'; }
        finally { running = null; if (shade.isConnected) go.disabled = false; }
    };
}
