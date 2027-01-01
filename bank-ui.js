import {
    getBank, fmtMoney, roundMoney, addTransaction, deleteTransaction, incomeExpenseTotals,
    getBankReminders, monthlyObligations, monthlyLoanPayment, spendingByCategory,
    takeLoan, calculateLoan, loanSchedule, loanPaymentAmount, loanPaidThisMonth, payLoanInstallment, deleteLoan,
    addRecurring, payRecurring, delRecurring, billPaid, bankToday,
} from './bank.js';
import { getMeta } from './state.js';
import { currencyInfo, currencyStep } from './currencies.js';
import { openCurrencyPicker } from './currency-picker.js';
import { openPhoneSheet, closePhoneSheet } from './phone-modal.js';
import { bankIcon as icon } from './bank-icons.js';
import { trDom, lang } from './i18n.js';
import { accountsSectionHtml, bindAccounts, openBillsFill, sharedBillsHtml, bindSharedBills } from './bank-accounts.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CATS = ['еда','транспорт','жильё','подписка','одежда','развлечения','красота','здоровье','подарок','зарплата','перевод','другое'];
const catIcons = {'еда':'Utensils','транспорт':'Car','жильё':'House','ипотека':'House','подписка':'Repeat2','одежда':'ShoppingBag','здоровье':'Heart','подарок':'Gift','зарплата':'BriefcaseBusiness','перевод':'ArrowRightLeft','кредит':'CreditCard'};
const drafts = new WeakMap();
function state() {
    const owner = getMeta();
    if (!drafts.has(owner)) drafts.set(owner, { sign:-1, transfer:false, all:false, tx:{} });
    return drafts.get(owner);
}
const moneyInput = (name, value = '', required = true) => `<input name="${name}" type="number" min="0" step="${currencyStep(getBank().currency)}" inputmode="decimal" value="${esc(value)}" placeholder="0" ${required ? 'required' : ''}>`;
const field = (label, input) => `<label class="gp-wallet-field"><span>${label}</span>${input}</label>`;
const selectCats = selected => `<select name="category">${CATS.map(c => `<option value="${esc(c)}" ${c === selected ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`;
const button = (name, label, action, cls = '') => `<button type="button" class="gp-wallet-button ${cls}" data-wallet="${action}">${icon(name)}<span>${label}</span></button>`;
function header(title, back = 'home', action = '') {
    return `<header class="gp-wallet-header"><button type="button" class="gp-wallet-icon-button" data-wallet="${back}" aria-label="Back">${icon('ChevronLeft')}</button><h2>${title}</h2>${action || '<span></span>'}</header>`;
}
const empty = text => `<div class="gp-wallet-empty">${text}</div>`;
const payerLabel = payer => (lang() === 'en' ? 'Paid by: ' : 'Плательщик: ') + payer;
function amountRow(tx) {
    return `<button type="button" class="gp-wallet-operation ${tx.external ? 'is-external' : ''}" data-wallet-tx="${esc(tx.id)}"><span class="gp-wallet-operation-icon ${tx.amount > 0 ? 'is-income' : ''}">${icon(tx.external ? 'Gift' : catIcons[tx.category] || (tx.amount > 0 ? 'ArrowDownLeft' : 'ReceiptText'))}</span><span class="gp-wallet-operation-copy"><b>${esc(tx.label)}</b><small>${esc(tx.external ? payerLabel(tx.payer) : tx.category)}</small></span><strong class="${tx.amount > 0 ? 'is-income' : ''}">${tx.amount > 0 ? '+' : ''}${esc(fmtMoney(tx.external ? Math.abs(tx.amount) : tx.amount))}</strong></button>`;
}
function mainHtml() {
    const b = getBank(), s = state(), totals = incomeExpenseTotals(), due = getBankReminders();
    const info = currencyInfo(b.currency), monthly = monthlyObligations() + monthlyLoanPayment();
    const personalDebt = b.loans.reduce((sum,l)=>sum+(!l.paidOff && l.kind !== 'mortgage' ? l.remaining : 0),0);
    const homeDebt = b.loans.reduce((sum,l)=>sum+(!l.paidOff && l.kind === 'mortgage' ? l.remaining : 0),0);
    const categories = spendingByCategory(3), max = categories[0]?.sum || 1;
    return `${header('Bank', 'home', `<button type="button" class="gp-wallet-currency" data-wallet="currency" aria-label="Choose currency: ${esc(info.name)}">${esc(info.code)}${icon('ChevronRight')}</button>`)}
        <div class="gp-wallet-scroll">
            <section class="gp-wallet-balance-card">
                <div class="gp-wallet-card-top"><span>${icon('WalletCards')} Personal account</span><span class="gp-wallet-card-mark" aria-hidden="true"><i></i><i></i></span></div>
                <span class="gp-wallet-caption">Available</span><strong class="gp-wallet-balance ${b.balance < 0 ? 'is-negative' : ''}">${esc(fmtMoney(b.balance))}</strong>
                <div class="gp-wallet-card-foot"><span>${esc(info.name)}</span><span>${esc(info.code)}</span></div>
            </section>
            <nav class="gp-wallet-quick" aria-label="Account actions">
                ${button('Plus','Add money','income')}${button('ArrowUpRight','Pay','spend')}${button('ArrowRightLeft','Transfer','transfer')}${button('CalendarDays','Bills','bills')}
            </nav>
            ${accountsSectionHtml(icon)}
            ${due.length ? `<button type="button" class="gp-wallet-due" data-wallet="bills"><span class="gp-wallet-operation-icon">${icon('CalendarDays')}</span><span><b>Due · ${due.length}</b><small>${esc(due.slice(0,2).map(r=>r.name).join(', '))}</small></span><strong>${esc(fmtMoney(due.reduce((sum,r)=>sum+r.amount,0)))}</strong>${icon('ChevronRight')}</button>` : ''}
            <div class="gp-wallet-section-title"><h3>Plans and possibilities</h3></div>
            <div class="gp-wallet-products">
                <button type="button" data-wallet="loans">${icon('CreditCard')}<b>Loans</b><small>${personalDebt > 0 ? esc(fmtMoney(personalDebt)) : 'For what matters'}</small>${icon('ChevronRight')}</button>
                <button type="button" data-wallet="mortgage">${icon('House')}<b>Mortgage</b><small>${homeDebt > 0 ? esc(fmtMoney(homeDebt)) : 'A place of your own'}</small>${icon('ChevronRight')}</button>
            </div>
            ${monthly > 0 ? `<div class="gp-wallet-monthly"><span>Monthly payments</span><b>${esc(fmtMoney(monthly))}</b></div>` : ''}
            <section class="gp-wallet-activity"><div><small>Money in</small><b class="is-income">+${esc(fmtMoney(totals.income))}</b></div><div><small>Spending</small><b>${esc(fmtMoney(totals.expense))}</b></div></section>
            ${categories.length ? `<section class="gp-wallet-categories">${categories.map(c => `<div><span>${icon(catIcons[c.category] || 'ReceiptText')}${esc(c.category)}</span><b>${esc(fmtMoney(c.sum))}</b><i><em style="width:${Math.round(c.sum/max*100)}%"></em></i></div>`).join('')}</section>` : ''}
            <div class="gp-wallet-section-title"><h3>History</h3>${b.transactions.length > 8 ? `<button type="button" data-wallet="all">${s.all ? 'Show less' : 'All'}</button>` : ''}</div>
            <section class="gp-wallet-operations">${b.transactions.slice(0,s.all ? 200 : 8).map(amountRow).join('') || empty('Purchases and transfers will appear here')}${Number.isFinite(b.openingBalance) ? `<div class="gp-wallet-opening"><span>Opening balance</span><b>${esc(fmtMoney(b.openingBalance))}</b></div>` : ''}</section>
        </div>`;
}

function txHtml() {
    const s = state(), income = s.sign > 0;
    const title = s.transfer ? 'Transfer' : income ? 'Add money' : 'Payment';
    return `${header(title,'bank')}<div class="gp-wallet-scroll"><form class="gp-wallet-form" data-wallet-form="tx">
        <div class="gp-wallet-amount-entry"><span>Amount · ${esc(currencyInfo(getBank().currency).code)}</span>${moneyInput('amount',s.tx.amount || '')}</div>
        ${s.transfer ? field('Recipient', '<input name="recipient" value="'+esc(s.tx.recipient || '')+'" maxlength="50" placeholder="Recipient name" required>') : ''}
        ${field(s.transfer ? 'Transfer message' : 'Description', '<input name="label" value="'+esc(s.tx.label || '')+'" maxlength="60" placeholder="'+(income ? 'For example, salary' : 'For example, coffee')+'">')}
        ${!s.transfer ? field('Category', selectCats(s.tx.category || (income ? 'зарплата' : 'еда'))) : ''}
        <p class="gp-wallet-error" role="alert" hidden></p><button class="gp-wallet-submit" type="submit">${s.transfer ? 'Transfer' : income ? 'Add to account' : 'Pay'}${icon('ArrowRight')}</button>
    </form></div>`;
}

function loanCard(loan) {
    const closed = loan.paidOff, paid = loanPaidThisMonth(loan), schedule = loanSchedule(loan);
    const progress = loan.principal > 0 ? Math.max(0, Math.min(100, (1-loan.remaining/loan.principal)*100)) : 0;
    return `<article class="gp-wallet-loan ${closed ? 'is-closed' : ''}"><div class="gp-wallet-loan-head"><span class="gp-wallet-operation-icon">${icon(loan.kind === 'mortgage' ? 'House' : 'CreditCard')}</span><span><b>${esc(loan.name)}</b><small>${closed ? 'Paid off' : loan.interestModel === 'annuity' ? 'Principal balance' : 'Remaining to pay'}</small></span><button type="button" class="gp-wallet-icon-button" data-wallet-loan-menu="${esc(loan.id)}" aria-label="Loan actions">${icon('Ellipsis')}</button></div>
        <strong class="gp-wallet-loan-amount">${esc(fmtMoney(loan.remaining))}</strong><div class="gp-wallet-progress"><i style="width:${progress}%"></i></div>
        <div class="gp-wallet-loan-meta"><span>${Math.round((loan.rate||0)*10000)/100}% a year</span><span>${closed ? 'Closed' : `${schedule.length || '—'} mo. left`}</span></div>
        ${loan.lastPayment?.payer && loan.lastPayment.payer !== 'user' ? `<p class="gp-wallet-payment-payer">${esc(payerLabel(loan.lastPayment.payer))}</p>` : ''}
        ${closed ? '' : `<div class="gp-wallet-loan-next"><span>${paid ? 'Paid this month' : `Payment · ${loan.day || 1}th of the month`}</span><b>${esc(fmtMoney(loanPaymentAmount(loan)))}</b></div><div class="gp-wallet-loan-actions"><button type="button" data-wallet-pay-loan="${esc(loan.id)}" ${paid ? 'disabled' : ''}>${paid ? icon('Check')+' Paid' : 'Make payment'}</button><button type="button" data-wallet-early-loan="${esc(loan.id)}">Pay early</button></div>`}
    </article>`;
}

function loansHtml(mortgage) {
    const b = getBank(), loans = b.loans.filter(l => mortgage ? l.kind === 'mortgage' : l.kind !== 'mortgage');
    return `${header(mortgage ? 'Mortgage' : 'Loans','bank', `<button type="button" class="gp-wallet-icon-button" data-wallet="new-loan" aria-label="Take out a ${mortgage ? 'mortgage' : 'loan'}">${icon('Plus')}</button>`)}<div class="gp-wallet-scroll">
        <section class="gp-wallet-product-intro">${icon(mortgage ? 'House' : 'CreditCard')}<h3>${mortgage ? 'A place of your own' : 'Big plans, a little closer'}</h3><p>${mortgage ? 'Home price, down payment and a suitable term. All payments in one place.' : 'A loan, instalments or a car. See the payment before taking it out.'}</p><button type="button" class="gp-wallet-submit" data-wallet="new-loan">${mortgage ? 'Calculate mortgage' : 'Choose terms'}${icon('ArrowRight')}</button></section>
        <div class="gp-wallet-section-title"><h3>${mortgage ? 'My mortgage' : 'My loans'}</h3></div>${loans.map(loanCard).join('') || empty('Nothing taken out yet')}
    </div>`;
}

function billCard(bill) {
    const paid = billPaid(bill), once = bill.repeat === 'once';
    return `<article class="gp-wallet-bill"><div class="gp-wallet-loan-head"><span class="gp-wallet-operation-icon">${icon(catIcons[bill.category] || 'ReceiptText')}</span><span><b>${esc(bill.name)}</b><small>${once ? esc(bill.date) : `Every month · ${bill.day}th`}</small></span><button type="button" class="gp-wallet-icon-button" data-wallet-del-bill="${esc(bill.id)}" aria-label="Delete bill">${icon('Trash2')}</button></div><div class="gp-wallet-bill-bottom"><strong>${esc(fmtMoney(bill.amount))}</strong><button type="button" data-wallet-pay-bill="${esc(bill.id)}" ${paid ? 'disabled' : ''}>${paid ? icon('Check')+' Paid' : 'Pay'}</button></div></article>`;
}

function billsHtml() {
    const b = getBank(), creditDue = getBankReminders().filter(r=>r.kind === 'loan');
    return `${header('Bills','bank',`<button type="button" class="gp-wallet-icon-button" data-wallet="new-bill" aria-label="Add a bill">${icon('Plus')}</button>`)}<div class="gp-wallet-scroll">
        <button type="button" class="gp-wallet-fillbills" data-wallet="fill-bills">${icon('Sparkles')}<span>Fill my bills</span></button>
        <div class="gp-wallet-bill-templates">${[['House','Utilities','жильё'],['Smartphone','Mobile service','подписка'],['Repeat2','Subscriptions','подписка'],['ReceiptText','Other','другое']].map(([i,label,cat])=>`<button type="button" data-wallet-template="${cat}" data-wallet-template-name="${label}">${icon(i)}<span>${label}</span></button>`).join('')}</div>
        ${creditDue.length ? `<div class="gp-wallet-section-title"><h3>Due now</h3></div>${creditDue.map(r=>`<button type="button" class="gp-wallet-due" data-wallet-pay-loan="${esc(r.id)}"><span class="gp-wallet-operation-icon">${icon('CreditCard')}</span><span><b>${esc(r.name)}</b><small>${r.overdue ? 'Payment overdue' : 'Payment due today'}</small></span><strong>${esc(fmtMoney(r.amount))}</strong>${icon('ChevronRight')}</button>`).join('')}` : ''}
        <div class="gp-wallet-section-title"><h3>My bills</h3></div>${b.recurring.map(billCard).join('') || empty('Add utilities, subscriptions or a custom bill')}
        ${sharedBillsHtml()}
    </div>`;
}

function sheet(host, api, title, body) {
    const shade = openPhoneSheet(host,title,body,api.view);
    shade.classList.add('gp-wallet-sheet');
    shade.querySelector('[data-sheet-close]').innerHTML = icon('X');
    trDom(shade);
    return shade;
}

function showError(form, text) {
    const error = form.querySelector('.gp-wallet-error'); error.textContent = text; error.hidden = false;
}

function openLoanForm(host, api) {
    const mortgage = api.view === 'bankmortgage', owner = getMeta();
    const shade = sheet(host,api,mortgage ? 'New mortgage' : 'New loan',`<form class="gp-wallet-form" data-loan-form>
        ${!mortgage ? field('Product', '<select name="kind"><option value="personal">Personal loan</option><option value="auto">Car loan</option><option value="installment">Instalments</option></select>') : ''}
        ${field(mortgage ? 'Home' : 'Title', '<input name="name" maxlength="40" placeholder="'+(mortgage ? 'An apartment near the park' : 'For my plans')+'">')}
        ${field(mortgage ? 'Home price' : 'Amount', moneyInput('amount'))}
        ${mortgage ? field('Down payment', moneyInput('down',0,false)) : ''}
        <div class="gp-wallet-form-grid">${field('Term, months','<input name="months" type="number" min="1" max="480" step="1" value="'+(mortgage ? 240 : 12)+'" required>')}${field('Annual rate, %','<input name="rate" type="number" min="0" max="200" step="0.01" value="'+(mortgage ? 8 : 18)+'" required>')}</div>
        ${field('Monthly payment day','<input name="day" type="number" min="1" max="31" step="1" value="10" required>')}
        <div class="gp-wallet-calculation" aria-live="polite"><span>Monthly payment</span><strong data-loan-monthly>—</strong><small data-loan-total>Enter the amount and terms</small></div>
        ${mortgage ? '<p class="gp-wallet-hint">The loan pays for the home. The down payment comes out of your account; the mortgage itself is not added to your card.</p>' : ''}
        <p class="gp-wallet-error" role="alert" hidden></p><button class="gp-wallet-submit" type="submit">Take it out${icon('ArrowRight')}</button></form>`);
    const form = shade.querySelector('form'), f = form.elements;
    const read = () => ({ name:f.name.value.trim(), amount:roundMoney(f.amount.value), months:Number(f.months.value), rate:Number(f.rate.value)/100, day:Number(f.day.value), kind:mortgage ? 'mortgage' : f.kind.value, propertyPrice:mortgage ? roundMoney(f.amount.value) : 0, downPayment:mortgage ? roundMoney(f.down.value) : 0 });
    function preview() {
        const data = read(), amount = mortgage ? data.propertyPrice-data.downPayment : data.amount;
        const result = calculateLoan({...data,amount});
        form.querySelector('[data-loan-monthly]').textContent = amount > 0 ? fmtMoney(result.monthly) : '—';
        form.querySelector('[data-loan-total]').textContent = amount > 0 ? `Loan ${fmtMoney(result.principal)} · about ${fmtMoney(result.total)}` : 'Enter the amount and terms';
    }
    form.oninput = preview;
    if (!mortgage) f.kind.onchange = () => { f.rate.value = f.kind.value === 'installment' ? 0 : f.kind.value === 'auto' ? 12 : 18; preview(); };
    form.onsubmit = event => {
        event.preventDefault(); if (owner !== getMeta()) { closePhoneSheet(shade); return; }
        const data = read();
        if (data.amount <= 0 || (mortgage && (data.downPayment < 0 || data.downPayment >= data.propertyPrice))) { showError(form,'Check the price and the down payment'); return; }
        const loan = takeLoan(data); if (!loan) { showError(form,'Enter an amount above zero'); return; }
        closePhoneSheet(shade); api.updateInjection(); api.render(); api.toast(mortgage ? 'Mortgage taken out' : 'Loan taken out','fa-check');
    };
}

function openBillForm(host, api, category = 'другое', name = '') {
    const owner = getMeta();
    const shade = sheet(host,api,'New bill',`<form class="gp-wallet-form">
        ${field('Title','<input name="name" maxlength="40" value="'+esc(name === 'Другое' || name === 'Other' ? '' : name)+'" placeholder="What is it for?" required>')}
        ${field('Amount',moneyInput('amount'))}${field('Repeat','<select name="repeat"><option value="monthly">Every month</option><option value="once">Once</option></select>')}
        <div data-bill-day>${field('Day of month','<input name="day" type="number" min="1" max="31" step="1" value="1" required>')}</div>
        <div data-bill-date hidden>${field('Date','<input name="date" type="date" value="'+bankToday()+'">')}</div>
        ${field('Category',selectCats(category))}<p class="gp-wallet-hint">Pay with a tap. Your phone reminds you on the due date.</p><p class="gp-wallet-error" role="alert" hidden></p><button type="submit" class="gp-wallet-submit">Add bill${icon('Plus')}</button></form>`);
    const form = shade.querySelector('form'), f = form.elements;
    f.repeat.onchange = () => { const once = f.repeat.value === 'once'; form.querySelector('[data-bill-day]').hidden=once; form.querySelector('[data-bill-date]').hidden=!once; f.date.required=once; f.day.required=!once; };
    form.onsubmit = event => {
        event.preventDefault(); if (owner !== getMeta()) { closePhoneSheet(shade); return; }
        const result = addRecurring({ name:f.name.value.trim(), amount:f.amount.value, repeat:f.repeat.value, date:f.date.value, day:f.day.value, category:f.category.value });
        if (!result) { showError(form,'Check the amount and date'); return; }
        closePhoneSheet(shade); api.updateInjection(); api.render(); api.toast('Bill added','fa-check');
    };
}

function openLoanMenu(host, api, loan) {
    const shade = sheet(host,api,loan.name,`<div class="gp-wallet-menu">${button('CalendarDays','Payment schedule','schedule')}${!loan.paidOff ? button('ArrowDownLeft','Early repayment','early') : ''}${button('Trash2','Remove from list','delete','is-destructive')}</div>`);
    shade.querySelector('[data-wallet=schedule]').onclick = () => {
        const rows = loanSchedule(loan);
        const schedule = sheet(host,api,'Payment schedule',`<div class="gp-wallet-schedule"><div><span>Payment</span><span>Amount</span><span>Balance</span></div>${rows.map(r=>`<div><span>Month ${r.month}</span><b>${esc(fmtMoney(r.payment))}</b><span>${esc(fmtMoney(r.remaining))}</span></div>`).join('') || empty('Loan paid off')}</div>`);
        schedule.querySelector('.gp-wallet-schedule').setAttribute('aria-label','Estimated schedule if you pay on time');
    };
    shade.querySelector('[data-wallet=early]')?.addEventListener('click',()=>openEarly(host,api,loan));
    shade.querySelector('[data-wallet=delete]').onclick = () => {
        confirmSheet(host,api,'Delete loan?', 'The entry will be removed. Existing transactions and the balance will be kept.', ()=>{deleteLoan(loan.id);api.updateInjection();api.render();});
    };
}

function confirmSheet(host, api, title, text, done) {
    const owner = getMeta();
    const shade = sheet(host,api,title,`<div class="gp-wallet-form"><p class="gp-wallet-hint">${esc(text)}</p><button type="button" class="gp-wallet-submit is-destructive" data-wallet-confirm>Delete</button></div>`);
    shade.querySelector('[data-wallet-confirm]').onclick = () => { if (owner !== getMeta()) { closePhoneSheet(shade); return; } closePhoneSheet(shade);done(); };
}

function openEarly(host, api, loan) {
    const owner = getMeta();
    const shade = sheet(host,api,'Early repayment',`<form class="gp-wallet-form"><p class="gp-wallet-hint">Balance: ${esc(fmtMoney(loan.remaining))}. This lowers the debt and the term; your next monthly payment stays on schedule.</p>${field('Amount',moneyInput('amount',loan.remaining))}<p class="gp-wallet-error" role="alert" hidden></p><button class="gp-wallet-submit" type="submit">Pay${icon('ArrowRight')}</button></form>`);
    const form = shade.querySelector('form');
    form.onsubmit = event => {
        event.preventDefault(); if (owner !== getMeta()) { closePhoneSheet(shade); return; }
        const amount = roundMoney(form.elements.amount.value);
        if (!(amount > 0)) { showError(form,'Enter an amount above zero');return; }
        payLoanInstallment(loan.id,amount); closePhoneSheet(shade);api.updateInjection();api.render();api.toast('Payment made','fa-check');
    };
}

export function renderBankApp(host, api) {
    const top = host.querySelector('.gp-wallet-scroll')?.scrollTop || 0;
    const focusedForm = host.querySelector('[data-wallet-form]');
    if (api.view === 'banktx' && focusedForm?.contains(document.activeElement) && focusedForm.ownerRoot === getMeta()) return;
    host.innerHTML = `<div class="gp-wallet">${api.view === 'banktx' ? txHtml() : api.view === 'bankrec' ? billsHtml() : api.view === 'bankloan' || api.view === 'bankmortgage' ? loansHtml(api.view === 'bankmortgage') : mainHtml()}</div>`;
    const scroll = host.querySelector('.gp-wallet-scroll'); if (scroll) scroll.scrollTop = top;
    if (api.view === 'bank') bindAccounts(host, { render: api.render, toast: api.toast, updateInjection: api.updateInjection });
    if (api.view === 'bankrec') bindSharedBills(host, { render: api.render, toast: api.toast, updateInjection: api.updateInjection });
    const s = state(), b = getBank();
    const navigate = view => api.navigate(view);
    host.querySelector('.gp-wallet').onclick = event => {
        const action = event.target.closest('[data-wallet]')?.dataset.wallet;
        if (action === 'home') navigate('home');
        if (action === 'bank') navigate('bank');
        if (action === 'currency') openCurrencyPicker(host, ()=>{api.updateInjection();api.render();});
        if (['income','spend','transfer'].includes(action)) { s.sign=action==='income'?1:-1;s.transfer=action==='transfer';s.tx={};navigate('banktx'); }
        if (action === 'bills') navigate('bankrec');
        if (action === 'fill-bills') openBillsFill(host, { render: api.render, toast: api.toast, updateInjection: api.updateInjection });
        if (action === 'loans') navigate('bankloan');
        if (action === 'mortgage') navigate('bankmortgage');
        if (action === 'all') { s.all=!s.all;api.render(); }
        if (action === 'new-loan') openLoanForm(host,api);
        if (action === 'new-bill') openBillForm(host,api);
        const template = event.target.closest('[data-wallet-template]');
        if (template) openBillForm(host,api,template.dataset.walletTemplate,template.dataset.walletTemplateName);
        const tx = event.target.closest('[data-wallet-tx]');
        if (tx) { const item=b.transactions.find(t=>t.id===tx.dataset.walletTx);if(item)confirmSheet(host,api,'Delete transaction?',`${item.label} · ${fmtMoney(item.external ? Math.abs(item.amount) : item.amount)}. ${item.external ? payerLabel(item.payer) + '. ' : ''}The balance will be recalculated if this transaction changed it.${item.loanPayment ? ' The paid-off part of the debt comes back.' : ''}`,()=>{deleteTransaction(item.id);api.updateInjection();api.render();}); }
        const menu = event.target.closest('[data-wallet-loan-menu]');
        if (menu) { const loan=b.loans.find(l=>l.id===menu.dataset.walletLoanMenu);if(loan)openLoanMenu(host,api,loan); }
        const early = event.target.closest('[data-wallet-early-loan]');
        if (early) { const loan=b.loans.find(l=>l.id===early.dataset.walletEarlyLoan);if(loan)openEarly(host,api,loan); }
        const payLoan = event.target.closest('[data-wallet-pay-loan]');
        if (payLoan && payLoanInstallment(payLoan.dataset.walletPayLoan)) {api.updateInjection();api.render();api.toast('Payment made','fa-check');}
        const payBill = event.target.closest('[data-wallet-pay-bill]');
        if (payBill && payRecurring(payBill.dataset.walletPayBill)) {api.updateInjection();api.render();api.toast('Bill paid','fa-check');}
        const delBill = event.target.closest('[data-wallet-del-bill]');
        if (delBill) confirmSheet(host,api,'Delete bill?','Completed payments will remain in history.',()=>{delRecurring(delBill.dataset.walletDelBill);api.updateInjection();api.render();});
    };
    const form = host.querySelector('[data-wallet-form=tx]');
    if (form) {
        form.ownerRoot = getMeta();
        form.oninput = () => { const f=form.elements;s.tx={amount:f.amount.value,label:f.label.value,recipient:f.recipient?.value,category:f.category?.value}; };
        form.onsubmit = event => {
            event.preventDefault(); if (form.ownerRoot !== getMeta()) return;
            const f=form.elements, amount=roundMoney(f.amount.value);
            if (!(amount>0)) {showError(form,'Enter an amount above zero');return;}
            const note = f.label.value.trim();
            const recipient = s.transfer ? f.recipient.value.trim() : '';
            if (s.transfer && !recipient) { showError(form, 'Enter a recipient'); return; }
            const transfer = s.transfer ? { recipient, note } : null;
            const label = transfer ? ['Transfer', recipient, note].filter(Boolean).join(' · ') : note;
            addTransaction({ amount: s.sign * amount, label, category: transfer ? 'перевод' : f.category.value, transfer });
            s.tx={};
            api.updateInjection();navigate('bank');api.toast('Done','fa-check');
        };
    }
}
