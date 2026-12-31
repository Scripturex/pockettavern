// Grown-up Greenhouse (Wizarding World phone): buy seeds, plant them at home, look after them,
// harvest and sell to the apothecary. Plants from the story show up here too.
import { worldState, worldStore, CARE_ACTIONS, careForPlant, PLANT_STAGES } from './hogwarts-world.js';
import { esc, ic, header, tabs, keepScroll } from './hogwarts-ui.js';
import { saveMeta } from './state.js';
import { pay, log, money } from './more-apps.js';

// [name, seed price, harvest sells for, care, danger]
export const SEEDS = [
    ['Dittany', 4, 22, 'Bright sun, very little water', ''],
    ['Fluxweed', 3, 14, 'Pick it at the full moon', ''],
    ['Moondew', 5, 24, 'Gather the drops at night', ''],
    ['Asphodel', 3, 12, 'Cool shade and damp soil', ''],
    ['Puffapod', 2, 9, 'Don’t drop the pods: they flower on the spot', ''],
    ['Gillyweed', 6, 30, 'Keep the roots in salt water', ''],
    ['Bubotuber', 4, 18, 'Dragon-hide gloves for the pus', 'Pus burns bare skin'],
    ['Aconite (Wolfsbane)', 7, 35, 'Gloves on, keep away from pets', 'Poisonous'],
    ['Mandrake', 9, 45, 'Earmuffs on for repotting', 'A grown one’s cry can kill'],
    ['Venomous Tentacula', 12, 70, 'Keep it well out of reach', 'Bites and grabs'],
];
export const SPOTS = ['Greenhouse', 'Back garden', 'Windowsill', 'Allotment', 'Shop garden'];
const GROW_EVERY = 2;                 // cares per stage
const REST_MS = 2 * 60 * 1000;        // a plant only counts one care every 2 minutes
const ui = { tab: 'garden', spot: SPOTS[0] };
const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + 'm ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago'; };
const cap = (s) => String(s || '').replace(/^./, (c) => c.toUpperCase());

export function garden() {
    const st = worldStore();
    if (!st.garden || typeof st.garden !== 'object') st.garden = {};
    const g = st.garden;
    if (!Array.isArray(g.plants)) g.plants = [];
    if (!Array.isArray(g.basket)) g.basket = [];
    if (typeof g.earned !== 'number') g.earned = 0;
    return g;
}
export function plantSeed(name, spot) {
    const seed = SEEDS.find((s) => s[0] === name); if (!seed) return null;
    const g = garden();
    const p = { id: 'gp' + Date.now().toString(36), name, stage: 'seed', cares: 0, lastCare: 0, where: spot, care: seed[3], danger: seed[4], sell: seed[2], at: Date.now() };
    g.plants.unshift(p);
    pay(-seed[1], `${name} seeds`, 'shopping');
    saveMeta();
    log(`bought ${name} seeds and planted them (${spot.toLowerCase()}).`);
    return p;
}
/** Look after a home plant. Returns 'grew', 'ok' or 'rest'. */
export function tendPlant(id, action) {
    const p = garden().plants.find((x) => x.id === id); if (!p) return null;
    if (Date.now() - p.lastCare < REST_MS) return 'rest';
    p.lastCare = Date.now(); p.lastAction = action; p.cares += 1;
    let res = 'ok';
    const at = PLANT_STAGES.indexOf(p.stage);
    if (at >= 0 && at < 3 && p.cares % GROW_EVERY === 0) { p.stage = PLANT_STAGES[at + 1]; res = 'grew'; }
    saveMeta();
    return res;
}
export function harvest(id) {
    const g = garden(), p = g.plants.find((x) => x.id === id);
    if (!p || p.stage !== 'flowering') return 0;
    const qty = 1 + Math.floor(Math.random() * 3);
    const b = g.basket.find((x) => x.name === p.name);
    if (b) b.qty += qty; else g.basket.push({ name: p.name, qty, sell: p.sell });
    p.stage = 'harvested';
    saveMeta();
    log(`harvested ${qty} ${p.name} from their ${p.where.toLowerCase()}.`);
    return qty;
}
export function replant(id) { const p = garden().plants.find((x) => x.id === id); if (!p) return; Object.assign(p, { stage: 'seed', cares: 0, lastCare: 0, at: Date.now() }); saveMeta(); }
export function removePlant(id) { const g = garden(); g.plants = g.plants.filter((x) => x.id !== id); saveMeta(); }
export function sell(name, qty) {
    const g = garden(), b = g.basket.find((x) => x.name === name); if (!b) return 0;
    const n = Math.min(b.qty, qty || b.qty), total = n * b.sell;
    b.qty -= n; if (b.qty <= 0) g.basket = g.basket.filter((x) => x !== b);
    g.earned += total;
    pay(total, `Sold ${n} ${name} to the apothecary`, 'income');
    saveMeta();
    log(`sold ${n} ${name} from their garden to the apothecary for ${money(total)}.`);
    return total;
}
/** One line for the story prompt. */
export function gardenLine() {
    const g = worldStore().garden; if (!g) return '';
    const growing = (g.plants || []).filter((p) => p.stage !== 'harvested');
    const parts = [];
    if (growing.length) parts.push('growing at home: ' + growing.slice(0, 8).map((p) => `${p.name} (${p.stage}, ${p.where.toLowerCase()})`).join(', '));
    if (g.basket?.length) parts.push('harvest to sell or use: ' + g.basket.map((b) => `${b.qty} ${b.name}`).join(', '));
    return parts.length ? parts.join('; ') + '.' : '';
}

export function renderGarden(screen, api) {
    const w = worldState(), st = worldStore(), g = garden();
    const story = [...w.plants.values()].sort((a, b) => b.index - a.index);
    const bar = (stage) => { const at = PLANT_STAGES.indexOf(stage); return at >= 0 ? `<div class="gp-hog-progress gp-hog-grow"><i style="width:${Math.round((at + 1) / PLANT_STAGES.length * 100)}%"></i></div>` : ''; };
    const icon = (s) => ic(s === 'dead' ? 'fa-skull' : s === 'flowering' ? 'fa-spa' : s === 'harvested' ? 'fa-basket-shopping' : 'fa-seedling');
    const home = (p) => {
        const resting = Date.now() - p.lastCare < REST_MS;
        return `<div class="gp-hog-card gp-hog-plant gp-hog-plant-${p.stage}">
            <div class="gp-hog-club-head"><span class="gp-hog-sigil">${icon(p.stage)}</span>
                <span class="gp-hog-row-main"><b>${esc(p.name)}</b><small>${esc([cap(p.stage), p.where, p.danger && '⚠ ' + p.danger].filter(Boolean).join(' · '))}</small></span></div>
            ${bar(p.stage)}<p>${ic('fa-hand-holding-droplet')} ${esc(p.care)}</p>
            ${p.stage === 'flowering' ? `<button type="button" class="gp-hog-big" data-g-harvest="${esc(p.id)}">${ic('fa-basket-shopping')} Harvest it</button>`
                : p.stage === 'harvested' ? `<div class="gp-hog-actions"><button type="button" class="gp-hog-big" data-g-replant="${esc(p.id)}">${ic('fa-rotate')} Replant</button><button type="button" class="gp-hog-link" data-g-remove="${esc(p.id)}">Dig it up</button></div>`
                : `<div class="gp-hog-care">${CARE_ACTIONS.map(([a, ico, label]) => `<button type="button" data-g-tend="${esc(p.id)}" data-action="${a}" ${resting ? 'disabled' : ''} title="${label}">${ic(ico)}<small>${label}</small></button>`).join('')}</div>
                <small class="gp-hog-muted">${resting ? 'Resting. Come back in a couple of minutes.' : p.lastCare ? `Last: ${esc(CARE_ACTIONS.find((x) => x[0] === p.lastAction)?.[2] || 'cared for')} · ${ago(p.lastCare)}` : 'Look after it to help it grow.'}</small>`}
        </div>`;
    };
    const fromStory = (p) => `<div class="gp-hog-card gp-hog-plant gp-hog-plant-${p.stage}">
        <div class="gp-hog-club-head"><span class="gp-hog-sigil">${icon(p.stage)}</span><span class="gp-hog-row-main"><b>${esc(p.name)}</b><small>${esc([cap(p.stage), p.where, p.danger && '⚠ ' + p.danger, 'from the story'].filter(Boolean).join(' · '))}</small></span></div>
        ${bar(p.stage)}${p.care ? `<p>${ic('fa-hand-holding-droplet')} ${esc(p.care)}</p>` : ''}${p.note ? `<p class="gp-hog-muted">${esc(p.note)}</p>` : ''}
        ${!['harvested', 'dead'].includes(p.stage) ? `<div class="gp-hog-care">${CARE_ACTIONS.map(([a, ico, label]) => `<button type="button" data-hog-care="${esc(p.id)}" data-action="${a}" title="${label}">${ic(ico)}<small>${label}</small></button>`).join('')}</div>` : ''}
        ${st.care[p.id] ? `<small class="gp-hog-muted">Last: ${esc(CARE_ACTIONS.find((x) => x[0] === st.care[p.id].action)?.[2] || '')} · ${ago(st.care[p.id].at)}</small>` : ''}
    </div>`;
    let body;
    if (ui.tab === 'shop') body = `<div class="gp-hog-section">Seed shop</div>
        <label class="gp-hog-field"><span>Plant them in</span><select data-g-spot>${SPOTS.map((s) => `<option ${s === ui.spot ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
        ${SEEDS.map(([name, price, sellFor, care, danger]) => `<div class="gp-hog-row"><span class="gp-hog-sigil">${ic('fa-seedling')}</span>
            <span class="gp-hog-row-main"><b>${esc(name)}</b><small>${esc([care, danger && '⚠ ' + danger, 'harvest sells for about ' + money(sellFor * 2)].filter(Boolean).join(' · '))}</small></span>
            <button type="button" class="gp-hog-big" data-g-buy="${esc(name)}">${money(price)}</button></div>`).join('')}`;
    else if (ui.tab === 'harvest') body = g.basket.length
        ? `<div class="gp-hog-section">Your harvest${g.earned ? ` · earned ${money(g.earned)} so far` : ''}</div>` + g.basket.map((b) => `<div class="gp-hog-row"><span class="gp-hog-sigil">${ic('fa-basket-shopping')}</span>
            <span class="gp-hog-row-main"><b>${esc(b.name)} × ${b.qty}</b><small>${money(b.sell)} each at the apothecary</small></span>
            <button type="button" class="gp-hog-big" data-g-sell="${esc(b.name)}">Sell all · ${money(b.sell * b.qty)}</button></div>`).join('')
        : `<div class="gp-hog-empty">Nothing harvested yet. When a plant flowers, harvest it and sell it to the apothecary here.${g.earned ? ` You’ve earned ${money(g.earned)} so far.` : ''}</div>`;
    else body = (g.plants.length || story.length)
        ? `${g.plants.length ? '<div class="gp-hog-section">Growing at home</div>' + g.plants.map(home).join('') : ''}${story.length ? '<div class="gp-hog-section">From the story</div>' + story.map(fromStory).join('') : ''}`
        : `<div class="gp-hog-empty">Your greenhouse is empty. Buy seeds in the Seed shop and plant them at home, then water, feed, prune or sing to them until they flower. Plants you grow in the story show up here too.</div><button type="button" class="gp-hog-big" data-g-goshop>${ic('fa-seedling')} Go to the seed shop</button>`;
    const ready = g.plants.filter((p) => p.stage === 'flowering').length;
    keepScroll(screen, `<div class="gp-hog gp-hog-greenhouse">${header('Greenhouse')}
        ${tabs([['garden', 'My garden', ready || ''], ['shop', 'Seed shop'], ['harvest', 'Harvest', g.basket.reduce((n, b) => n + b.qty, 0) || '']], ui.tab, 'g-tab')}
        <div class="gp-hog-scroll">${body}</div></div>`);
    const $$ = (sel, fn) => screen.querySelectorAll(sel).forEach((b) => b.onclick = () => fn(b));
    $$('[data-g-tab]', (b) => { ui.tab = b.dataset.gTab; api.render(); });
    $$('[data-g-goshop]', () => { ui.tab = 'shop'; api.render(); });
    const spot = screen.querySelector('[data-g-spot]'); if (spot) spot.onchange = () => { ui.spot = spot.value; };
    $$('[data-g-buy]', (b) => { const p = plantSeed(b.dataset.gBuy, ui.spot); if (p) { ui.tab = 'garden'; api.toast(`Planted ${p.name}`, 'fa-seedling'); api.changed(); } });
    $$('[data-g-tend]', (b) => {
        const r = tendPlant(b.dataset.gTend, b.dataset.action), p = g.plants.find((x) => x.id === b.dataset.gTend);
        api.toast(r === 'rest' ? 'It needs a rest first' : r === 'grew' ? `${p.name} grew: ${p.stage}!` : `${CARE_ACTIONS.find((x) => x[0] === b.dataset.action)?.[2] || 'Done'}: ${p.name}`, 'fa-seedling');
        api.changed();
    });
    $$('[data-g-harvest]', (b) => { const n = harvest(b.dataset.gHarvest); api.toast(`Harvested ${n}`, 'fa-basket-shopping'); api.changed(); });
    $$('[data-g-replant]', (b) => { replant(b.dataset.gReplant); api.changed(); });
    $$('[data-g-remove]', (b) => { removePlant(b.dataset.gRemove); api.changed(); });
    $$('[data-g-sell]', (b) => { const t = sell(b.dataset.gSell); api.toast(`Sold for ${money(t)}`, 'fa-coins'); api.changed(); });
    $$('[data-hog-care]', (b) => { careForPlant(b.dataset.hogCare, b.dataset.action); api.toast('Done', 'fa-seedling'); api.changed(); });
}
