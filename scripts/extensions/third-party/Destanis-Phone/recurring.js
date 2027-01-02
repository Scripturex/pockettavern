// Recurring deliveries (inside Shop): things that arrive on a schedule (groceries every week, flowers every month…).
// Paid from the Bank when they arrive; food goes to the pantry; the story is told.
import { store, save, log, pay, money, str, ask, context, storyTime, has, pantryFromPurchase, FOOD_RE } from './more-apps.js';
import { kit } from './more-apps-ui.js';

const id8 = () => Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 6);
const num = (v) => { const n = Number(String(v ?? '').replace(/[^0-9.\-]/g, '')); return Number.isFinite(n) ? n : 0; };
const today = () => Math.floor(storyTime().getTime() / 864e5);
const dateOf = (d) => new Date(d * 864e5).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
export const EVERY = [[1, 'Every day'], [7, 'Every week'], [14, 'Every 2 weeks'], [30, 'Every month']];
export function recurring() { const s = store('recurring'); s.items = Array.isArray(s.items) ? s.items.slice(0, 40) : []; s.log = Array.isArray(s.log) ? s.log.slice(0, 40) : []; return s; }
/** Deliver anything that's due. Returns what arrived. */
export function recurringTick() {
    if (!has('recurring')) return [];
    const s = recurring(), d = today(), out = [];
    for (const it of s.items) {
        if (it.paused || !(it.next <= d)) continue;
        let guard = 0;
        while (it.next <= d && guard++ < 6) {
            if (it.price > 0) pay(-it.price, `Recurring: ${it.name}`, 'покупки');
            if (FOOD_RE.test(it.name) || it.food) try { pantryFromPurchase(it.name, it.from, true); } catch { /* optional */ }
            s.log.unshift({ name: it.name, from: it.from, price: it.price, day: it.next });
            out.push(it);
            it.next += Math.max(1, it.every);
        }
    }
    if (out.length) { save(); log(`got a recurring delivery: ${out.map((x) => `${x.name}${x.from ? ` from ${x.from}` : ''}`).join(', ')}.`); }
    return out;
}
export function screen() {
    const { esc, ic, btn, busyBtn, empty, opt, toast, run } = kit;
    const s = recurring(); recurringTick();
    const act = {
        'form:add': (f) => {
            const name = str(f.name, 80); if (!name) return;
            s.items.unshift({ id: 'r' + id8(), name, from: str(f.from, 40), price: num(f.price), every: num(f.every) || 7, next: today() + (f.start === 'now' ? 0 : num(f.every) || 7), paused: false });
            save(); recurringTick(); toast(`Set up: ${name}`, 'fa-repeat');
        },
        pause: (id) => { const it = s.items.find((x) => x.id === id); if (it) { it.paused = !it.paused; if (!it.paused && it.next < today()) it.next = today(); save(); } },
        now: (id) => { const it = s.items.find((x) => x.id === id); if (it) { it.next = today(); save(); recurringTick(); toast(`${it.name} is on its way`, 'fa-truck'); } },
        rm: (id) => { s.items = s.items.filter((x) => x.id !== id); save(); },
        fill: () => run('fill', async () => {
            const o = await ask(`${context('Recurring deliveries', 10)}
Suggest 4-6 things this person would plausibly have delivered on a schedule (groceries, coffee, flowers, pet food, meal kits, toiletries, a magazine…), fitting the story and their life. Return JSON only: {"items":[{"name":"","from":"store name","price":0,"every":7}]} (every is days: 1, 7, 14 or 30).`, 700);
            let n = 0;
            for (const x of Array.isArray(o?.items) ? o.items.slice(0, 6) : []) {
                const name = str(x?.name, 80); if (!name || s.items.some((y) => y.name.toLowerCase() === name.toLowerCase())) continue;
                const every = [1, 7, 14, 30].includes(num(x.every)) ? num(x.every) : 7;
                s.items.push({ id: 'r' + id8(), name, from: str(x.from, 40), price: Math.max(0, num(x.price)), every, next: today() + every, paused: false }); n++;
            }
            save(); toast(n ? `${n} recurring deliveries added` : 'Nothing new from the story', 'fa-repeat');
        }),
    };
    const every = (n) => (EVERY.find(([d]) => d === n) || [n, `Every ${n} days`])[1];
    const card = (it) => `<div class="gp-ma-card${it.paused ? ' gp-ma-done' : ''}"><div class="gp-ma-row"><span class="gp-ma-dot">${ic('fa-repeat')}</span><div class="gp-ma-grow"><b>${esc(it.name)}</b><div class="gp-ma-sm">${esc([it.from, it.price ? money(it.price) : '', every(it.every)].filter(Boolean).join(' · '))}</div><div class="gp-ma-sm">${it.paused ? 'Paused' : `Next: ${dateOf(it.next)}`}</div></div>${btn('rm', '', 'fa-xmark', 'alt gp-ma-x', it.id)}</div>
        <div class="gp-ma-btns">${btn('now', 'Deliver now', 'fa-truck', 'alt', it.id, it.paused)}${btn('pause', it.paused ? 'Resume' : 'Pause', it.paused ? 'fa-play' : 'fa-pause', 'alt', it.id)}</div></div>`;
    return { title: 'Recurring deliveries', act, body: `${busyBtn('fill', 'fill', 'Fill with AI', 'fa-wand-magic-sparkles')}
        ${s.items.length ? s.items.map(card).join('') : empty('fa-repeat', 'No recurring deliveries', 'Set up things that arrive on a schedule. They are paid from your Bank when they arrive.')}
        <form class="gp-ma-form" data-form="add"><label>What<input name="name" required maxlength="80" placeholder="Weekly groceries, fresh flowers…"></label>
        <div class="gp-ma-two"><label>From<input name="from" maxlength="40" placeholder="Store"></label><label>Price<input name="price" inputmode="decimal"></label></div>
        <div class="gp-ma-two"><label>How often<select name="every">${EVERY.map(([d, l]) => opt(String(d), '7', l)).join('')}</select></label><label>First one<select name="start">${opt('now', 'now', 'Today')}${opt('later', 'now', 'Next time')}</select></label></div>
        <button class="gp-ma-btn" type="submit">${ic('fa-plus')} Set up delivery</button></form>
        ${s.log.length ? `<div class="gp-ma-h">${ic('fa-clock-rotate-left')} Delivered</div>${s.log.slice(0, 10).map((l) => `<div class="gp-ma-sm">${dateOf(l.day)} · ${esc(l.name)}${l.from ? ` from ${esc(l.from)}` : ''}${l.price ? ` · ${money(l.price)}` : ''}</div>`).join('')}` : ''}` };
}
