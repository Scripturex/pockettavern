// Wand & Broom: stats, info, condition, wear, repair shops and repair jobs. Wizard phones only.
// The wand's wood, core, length, flexibility and maker are the ones in the Wand app (hogwarts-world.js);
// everything else is saved with the chat in getMeta().more.gear.
import { store, save, ask, context, log, pay, money, storyTime, timeText, str, PHONE } from './more-apps.js';
import { worldState, worldStore, saveWand, WAND_CORES, WAND_OPTIONS } from './hogwarts-world.js';
import { kit } from './more-apps-ui.js';

const STUDENT = PHONE === 'H';
const clamp = (n, a = 0, b = 100) => Math.max(a, Math.min(b, Math.round(Number(n) || 0)));
const id8 = () => Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 6);
const arr = (v, n = 20) => (Array.isArray(v) ? v : []).slice(0, n);

export const WAND_STATS = [['power', 'Power'], ['precision', 'Precision'], ['speed', 'Casting speed'], ['defence', 'Defence'], ['charms', 'Charms'], ['transfig', 'Transfiguration'], ['duelling', 'Duelling'], ['loyalty', 'Loyalty']];
export const BROOM_STATS = [['acceleration', 'Acceleration'], ['handling', 'Handling'], ['braking', 'Braking'], ['stability', 'Stability'], ['comfort', 'Comfort']];
const WOOD_LORE = [
    [/holly/i, 'Protective; suits owners who need help overcoming anger and impetuousness.'], [/yew/i, 'Gives power over life and death; never chooses a mediocre owner.'],
    [/oak/i, 'A friend in fair weather and foul; likes strength, courage and fidelity.'], [/ash/i, 'Cleaves to its first owner and loses power if passed on.'],
    [/elder/i, 'Rarest of woods; said to be unlucky, and wants an owner of remarkable destiny.'], [/willow/i, 'Favours those with hidden insecurity but great potential; excels at healing.'],
    [/vine/i, 'Seeks owners with hidden depths; known to sense a match before the owner does.'], [/cherry/i, 'Rare with a strong core; lethal power, best with self-control.'],
    [/ebony/i, 'Jet-black and impressive; suits those with the courage to be themselves.'], [/hawthorn/i, 'Strange and contradictory; good at healing and curses alike.'],
    [/walnut/i, 'For highly intelligent witches and wizards; will do anything its owner asks.'], [/rowan/i, 'Protective; excels at defensive charms and never served a dark wizard well.'],
    [/cedar/i, 'Fiercely loyal owners with strong character; hard to fool.'], [/birch/i, 'Light and steady, a sensible everyday wand.'],
];
const CORE_EXTRA = [[/thestral/i, 'Thestral tail hair: very rare and hard to master; for owners who have accepted death.'], [/veela/i, 'Veela hair: brilliant but temperamental and hard to control.'], [/kelpie/i, 'Kelpie hair: unstable, used mostly in older wands.'], [/thunderbird/i, 'Thunderbird tail feather: very powerful, can sense danger and cast on its own.']];

const DEFAULT_SHOPS = [
    { name: 'The Diagon Alley Wandmaker', kind: 'wand', where: 'Diagon Alley, London', rating: 4.9, note: 'The best for repairs and fittings; pricey and slow.' },
    { name: 'Knotroot Wand Repairs', kind: 'wand', where: 'Knockturn Alley', rating: 3.6, note: 'Cheap, quick, asks no questions. Results vary.' },
    { name: 'Hogsmeade Wand & Quill', kind: 'wand', where: 'Hogsmeade High Street', rating: 4.3, note: 'Handy for students; tune-ups while you wait.' },
    { name: 'Quality Broom Works', kind: 'broom', where: 'Diagon Alley, London', rating: 4.8, note: 'Official servicing for the big racing brooms.' },
    { name: 'Twig & Varnish', kind: 'broom', where: 'Hogsmeade', rating: 4.4, note: 'Family workshop; tail-twig work is the best around.' },
    { name: 'Second Wind Brooms', kind: 'both', where: 'Godric’s Hollow', rating: 4.0, note: 'Used brooms, part-exchange and fair repairs.' },
];
export const SERVICES = {
    wand: [
        { id: 'polish', name: 'Polish & tune', cond: 15, cost: 5, hours: 1, note: 'Cleans residue and settles the core.' },
        { id: 'check', name: 'Core check', cond: 10, cost: 8, hours: 2, note: 'Finds hidden cracks before they spread.' },
        { id: 'balance', name: 'Rebalance', cond: 20, cost: 12, hours: 4, stat: ['precision', 1], note: 'Better aim; small precision boost.' },
        { id: 'crack', name: 'Repair a crack', cond: 40, cost: 25, hours: 24, note: 'For a damaged wand that misfires.' },
        { id: 'mend', name: 'Mend a snapped wand', cond: 60, cost: 60, hours: 72, risky: true, note: 'Not always possible. If the core is torn it may never work right again.' },
    ],
    broom: [
        { id: 'trim', name: 'Tail-twig trim', cond: 15, cost: 4, hours: 1, stat: ['handling', 1], note: 'Sharper turns.' },
        { id: 'varnish', name: 'Re-varnish & polish', cond: 10, cost: 6, hours: 6, note: 'Smoother, faster handle.' },
        { id: 'brakes', name: 'Braking Charm tune', cond: 10, cost: 10, hours: 3, stat: ['braking', 1], note: 'Stops on a Knut.' },
        { id: 'cushion', name: 'Cushioning Charm', cond: 5, cost: 8, hours: 2, stat: ['comfort', 2], note: 'Much comfier long flights.' },
        { id: 'restore', name: 'Full restore', cond: 60, cost: 45, hours: 48, note: 'For crashes and badly bent handles.' },
        { id: 'speed', name: 'Speed upgrade', cond: 0, cost: 70, hours: 24, stat: ['acceleration', 1], mph: 10, note: '+10 mph top speed, better acceleration.' },
    ],
};

export function gear() {
    const s = store('gear');
    if (!s.wand || typeof s.wand !== 'object') s.wand = {};
    if (!s.broom || typeof s.broom !== 'object') s.broom = {};
    if (!Array.isArray(s.shops) || !s.shops.length) s.shops = DEFAULT_SHOPS.map((x) => ({ ...x, id: 's' + id8() }));
    if (!Array.isArray(s.jobs)) s.jobs = [];
    if (!Array.isArray(s.log)) s.log = [];
    const w = s.wand; if (!w.stats) w.stats = {}; if (w.cond == null) w.cond = 90;
    const b = s.broom; if (!b.stats) b.stats = {}; if (b.cond == null) b.cond = 85; if (!Array.isArray(b.upgrades)) b.upgrades = [];
    return s;
}
/** The wand's basics from the Wand app, plus whether the story says it is broken. */
export function wandBasics() {
    try { const ws = worldState().wand, st = worldStore().wand; const f = (k) => ws[k] || st[k] || ''; return { wood: f('wood'), core: f('core'), length: f('length'), flexibility: f('flexibility'), maker: f('maker'), broken: !!ws.broken, history: ws.history || [] }; }
    catch { return { wood: '', core: '', length: '', flexibility: '', maker: '', broken: false, history: [] }; }
}
const nowMs = () => storyTime().getTime();
const jobReady = (j) => nowMs() >= j.readyMs || Date.now() - j.realAt > Math.min(10, j.hours) * 6e4;
export const inShop = (item) => gear().jobs.find((j) => j.item === item && !j.collected);

/** A line for the story prompt. */
function refreshLine() {
    const s = gear(), b = s.broom, wb = wandBasics(), p = [];
    if (wb.wood || wb.core || s.wand.quirks) p.push(`Wand condition ${s.wand.cond}%${s.wand.cond < 40 ? ' (unreliable: it misfires and sparks)' : s.wand.cond < 65 ? ' (a little sluggish)' : ''}${s.wand.quirks ? `; quirk: ${s.wand.quirks}` : ''}.`);
    if (b.model) p.push(`Broom: ${b.model}${b.color ? ' (' + b.color + ')' : ''}, top speed ${b.mph || '?'} mph, condition ${b.cond}%${b.cond < 40 ? ' (wobbly and pulling to one side)' : ''}.`);
    for (const j of s.jobs.filter((x) => !x.collected)) p.push(`${j.item === 'wand' ? 'Wand' : 'Broom'} is at ${j.shop} for ${j.service.toLowerCase()}${jobReady(j) ? ', ready to collect' : ', not ready yet'}${j.item === 'wand' ? ' — casting needs a borrowed wand until then' : ''}.`);
    s.line = p.length ? `[WAND & BROOM] ${p.join(' ')}` : '';
}
function note(text) { const s = gear(); s.log.unshift({ at: timeText(), text }); s.log = s.log.slice(0, 40); }

export async function fillGear() {
    const s = gear(), wb = wandBasics();
    const o = await ask(`${context('Wand & Broom', 14)}
Describe ${STUDENT ? 'this student' : 'this witch or wizard'}'s wand and broom as the story, persona and card show them. Keep any wand details already set: ${JSON.stringify(wb)}.
Wand stats are 1-10 and should fit the wood, core and owner. Give quirks (one line), when and where they got it, and any previous owner. Broom: the model they fly${STUDENT ? ' (a school broom is fine for younger years)' : ''}, maker, year, colour, top speed in mph, stats 1-10, and any upgrades. If they have no broom, set "broom":null.
Also name 2-3 wand or broom repair shops near where the story happens (invented names, not ones already listed: ${JSON.stringify(s.shops.map((x) => x.name))}).
Return JSON only: {"wand":{"wood":"","core":"","length":"","flexibility":"","maker":"","got":"when and where","previous":"","quirks":"","condition":90,"stats":{"power":7,"precision":6,"speed":6,"defence":5,"charms":7,"transfig":5,"duelling":6,"loyalty":8}},"broom":{"model":"","maker":"","year":"","color":"","mph":0,"condition":85,"stats":{"acceleration":6,"handling":6,"braking":5,"stability":6,"comfort":5},"upgrades":[""]},"shops":[{"name":"","kind":"wand|broom|both","where":"","rating":4.2,"note":""}]}`, 1600);
    const w = o.wand || {};
    if (!wb.wood && !wb.core && (str(w.wood) || str(w.core))) saveWand({ wood: w.wood, core: w.core, length: w.length, flexibility: w.flexibility, maker: w.maker });
    Object.assign(s.wand, { got: str(w.got, 80), previous: str(w.previous, 60), quirks: str(w.quirks, 160), cond: clamp(w.condition ?? s.wand.cond) });
    for (const [k] of WAND_STATS) if (w.stats?.[k] != null) s.wand.stats[k] = clamp(w.stats[k], 1, 10);
    if (o.broom && str(o.broom.model)) {
        const b = o.broom;
        Object.assign(s.broom, { model: str(b.model, 50), maker: str(b.maker, 50), year: str(b.year, 10), color: str(b.color, 30), mph: clamp(b.mph, 0, 250), cond: clamp(b.condition ?? 85), upgrades: arr(b.upgrades, 6).map((x) => str(x, 40)).filter(Boolean), none: false });
        for (const [k] of BROOM_STATS) if (b.stats?.[k] != null) s.broom.stats[k] = clamp(b.stats[k], 1, 10);
    } else if (o.broom === null && !s.broom.model) s.broom.none = true;
    let n = 0; for (const x of arr(o.shops, 4)) if (str(x?.name) && !s.shops.some((y) => y.name === x.name)) { s.shops.push({ id: 's' + id8(), name: str(x.name, 50), kind: ['wand', 'broom', 'both'].includes(x.kind) ? x.kind : 'both', where: str(x.where, 50), rating: Math.min(5, Math.max(1, Number(x.rating) || 4)), note: str(x.note, 120), story: true }); n++; }
    s.filled = true; refreshLine(); save();
    return `wand${s.broom.model ? ' and ' + s.broom.model : ''} set up${n ? `, ${n} new shop${n === 1 ? '' : 's'}` : ''}`;
}

export function book(item, serviceId, shopId) {
    const s = gear(), svc = SERVICES[item].find((x) => x.id === serviceId), shop = s.shops.find((x) => x.id === shopId);
    if (!svc || !shop) throw new Error('Pick a service and a shop.');
    if (inShop(item)) throw new Error(`Your ${item} is already in a shop.`);
    const mult = shop.rating >= 4.7 ? 1.4 : shop.rating < 3.8 ? 0.7 : 1, cost = Math.round(svc.cost * mult);
    pay(-cost, `${shop.name}: ${svc.name}`, 'другое');
    const hours = Math.max(1, Math.round(svc.hours * (shop.rating < 3.8 ? 0.5 : 1)));
    s.jobs.unshift({ id: 'j' + id8(), item, service: svc.name, svc: svc.id, shop: shop.name, rating: shop.rating, cost, hours, readyMs: nowMs() + hours * 36e5, realAt: Date.now(), at: timeText() });
    note(`Took the ${item} to ${shop.name} for ${svc.name.toLowerCase()} (${money(cost)}).`);
    refreshLine(); save();
    log(`takes their ${item} to ${shop.name} (${shop.where}) for ${svc.name.toLowerCase()}, ${money(cost)}; it'll be ready in about ${hours < 24 ? hours + ' hours' : Math.round(hours / 24) + ' days'}.${item === 'wand' ? ' Until then they have no wand of their own.' : ''}`);
}
export function collect(jobId) {
    const s = gear(), j = s.jobs.find((x) => x.id === jobId); if (!j || j.collected) return null;
    if (!jobReady(j)) throw new Error('Not ready yet. Check back after some story time passes.');
    const svc = SERVICES[j.item].find((x) => x.id === j.svc) || {}, t = j.item === 'wand' ? s.wand : s.broom;
    let ok = true;
    if (svc.risky) ok = Math.random() < (j.rating >= 4.5 ? 0.85 : j.rating < 3.8 ? 0.5 : 0.7);
    if (ok) {
        const shoddy = j.rating < 3.8 && Math.random() < 0.35;
        t.cond = clamp(t.cond + (shoddy ? Math.round(svc.cond / 2) : svc.cond));
        if (svc.stat) t.stats[svc.stat[0]] = clamp((t.stats[svc.stat[0]] || 5) + svc.stat[1], 1, 10);
        if (svc.mph) t.mph = (t.mph || 0) + svc.mph;
        if (j.item === 'broom' && ['speed', 'cushion', 'brakes'].includes(j.svc)) t.upgrades = [...new Set([...(t.upgrades || []), svc.name])];
        if (j.item === 'wand' && j.svc === 'mend') t.mendedAt = wandBasics().history.length;
        j.result = shoddy ? 'Done, but rushed: only half as good as promised.' : 'Good as promised.';
    } else j.result = 'They couldn’t save it. The core is too damaged; you may need a new wand.';
    j.collected = true; note(`Collected the ${j.item} from ${j.shop}: ${j.result}`); refreshLine(); save();
    log(`collects their ${j.item} from ${j.shop} after ${j.service.toLowerCase()}. ${j.result}`);
    return j;
}
export function fly(where) {
    const s = gear(), b = s.broom; if (!b.model) throw new Error('Set up your broom first.');
    if (inShop('broom')) throw new Error('Your broom is in the shop.');
    const wear = 2 + Math.floor(Math.random() * 6), top = Math.round((b.mph || 60) * (0.6 + Math.random() * 0.4) * (0.6 + b.cond / 250));
    b.cond = clamp(b.cond - wear); b.flights = (b.flights || 0) + 1; b.best = Math.max(b.best || 0, top);
    const wobble = b.cond < 35 && Math.random() < 0.4;
    note(`Flew ${where ? 'to ' + where : 'around'}; top speed ${top} mph${wobble ? ', and the broom bucked badly' : ''}.`); refreshLine(); save();
    log(`flies their ${b.model}${where ? ' to ' + where : ''}, hitting ${top} mph${wobble ? '. The worn broom bucks and nearly throws them' : ''}.`);
    return { top, wear, wobble };
}
export function practise(kind) {
    const s = gear(), w = s.wand; if (inShop('wand')) throw new Error('Your wand is in the shop.');
    const wear = kind === 'duel' ? 4 + Math.floor(Math.random() * 6) : 1 + Math.floor(Math.random() * 3);
    w.cond = clamp(w.cond - wear); const misfire = w.cond < 40 && Math.random() < 0.5;
    if (kind === 'duel' && Math.random() < 0.25) w.stats.duelling = clamp((w.stats.duelling || 5) + 1, 1, 10);
    note(`${kind === 'duel' ? 'Duelling practice' : 'Spell practice'}${misfire ? '; the wand misfired' : ''}.`); refreshLine(); save();
    log(`${kind === 'duel' ? 'practises duelling' : 'practises spells'}${misfire ? '; their worn wand misfires with a shower of sparks' : ''}.`);
    return { wear, misfire };
}
export function care(item) {
    const s = gear(), t = item === 'wand' ? s.wand : s.broom; t.cond = clamp(t.cond + 3); note(item === 'wand' ? 'Wiped the wand down and kept it in its case.' : 'Gave the broom a polish with the care kit.'); refreshLine(); save();
}
export function setBroom(d) { const s = gear(); Object.assign(s.broom, { model: str(d.model, 50), maker: str(d.maker, 50), color: str(d.color, 30), mph: clamp(d.mph, 0, 250), none: false }); note(`New broom details: ${s.broom.model}.`); refreshLine(); save(); }
export function addShop(d) { const s = gear(); if (!str(d.name)) throw new Error('Name the shop.'); s.shops.push({ id: 's' + id8(), name: str(d.name, 50), kind: d.kind, where: str(d.where, 50), rating: 4, note: str(d.note, 120) }); save(); }

// ── Screen ──
const bar = (v, max = 10) => `<div class="gp-ma-row"><div class="gp-ma-grow gp-ma-bar"><i style="width:${Math.round(v / max * 100)}%;${max === 100 && v < 40 ? 'background:#d33' : ''}"></i></div><b style="width:34px;text-align:right">${v}${max === 100 ? '%' : ''}</b></div>`;
const condWord = (c) => c >= 85 ? 'Excellent' : c >= 65 ? 'Good' : c >= 40 ? 'Worn' : c > 0 ? 'Poor' : 'Ruined';

export function screen() {
    const { esc, ic, btn, busyBtn, empty, tabs, tab, run, toast, open } = kit;
    const s = gear(), t = tab('gear', 'wand'), wb = wandBasics();
    for (const j of s.jobs) if (!j.collected && jobReady(j)) j.ready = true;
    const act = {
        fill: () => run('fill', async () => toast(await fillGear(), 'fa-wand-sparkles')),
        edit: () => { kit.ui.gearEdit = !kit.ui.gearEdit; },
        'form:wand': (d) => { saveWand(d); s.wand.got = str(d.got, 80); s.wand.quirks = str(d.quirks, 160); kit.ui.gearEdit = false; refreshLine(); save(); toast('Wand saved', 'fa-wand-sparkles'); },
        care: (item) => { care(item); toast(item === 'wand' ? 'Wand cleaned' : 'Broom polished', 'fa-hand-sparkles'); },
        practise: (k) => { try { const r = practise(k); toast(r.misfire ? 'It misfired!' : `Done (-${r.wear}% condition)`, r.misfire ? 'fa-burst' : 'fa-wand-sparkles'); } catch (e) { toast(e.message, 'fa-circle-exclamation'); } },
        fly: () => { try { const r = fly(document.querySelector('#gp-ma-flyto')?.value || ''); toast(r.wobble ? `It bucked at ${r.top} mph!` : `Top speed ${r.top} mph`, 'fa-broom'); } catch (e) { toast(e.message, 'fa-circle-exclamation'); } },
        collect: (id) => { try { const j = collect(id); toast(j.result, 'fa-check'); } catch (e) { toast(e.message, 'fa-hourglass-half'); } },
        'form:book': (d) => { try { book(d.item, d.svc, d.shop); toast('Booked in', 'fa-screwdriver-wrench'); } catch (e) { toast(e.message, 'fa-circle-exclamation'); } },
        'form:broom': (d) => { setBroom(d); toast('Broom saved', 'fa-broom'); },
        'form:shop': (d) => { try { addShop(d); toast('Shop added', 'fa-store'); } catch (e) { toast(e.message, 'fa-circle-exclamation'); } },
    };
    const jobCard = (j) => `<div class="gp-ma-card ${j.ready && !j.collected ? 'on' : ''}"><div class="gp-ma-row"><span class="gp-ma-dot">${ic(j.item === 'wand' ? 'fa-wand-sparkles' : 'fa-broom')}</span><div class="gp-ma-grow"><b>${esc(j.service)}</b><div class="gp-ma-sm">${esc(j.shop)} · ${esc(money(j.cost))} · booked ${esc(j.at)}</div></div>${j.collected ? '<span class="gp-ma-chip">Collected</span>' : j.ready ? btn('collect', 'Collect', 'fa-hand', '', j.id) : `<span class="gp-ma-chip">In the shop</span>`}</div>${j.result ? `<div class="gp-ma-sm">${esc(j.result)}</div>` : ''}</div>`;
    let body = '';
    const wandForm = () => `<div class="gp-ma-h">Wand details</div><form class="gp-ma-form" data-form="wand">${[['wood', 'Wood'], ['core', 'Core'], ['length', 'Length'], ['flexibility', 'Flexibility'], ['maker', 'Wandmaker']].map(([f, l]) => `<label>${l}<input name="${f}" list="gp-gear-${f}" maxlength="80" value="${esc(wb[f] || '')}"><datalist id="gp-gear-${f}">${(WAND_OPTIONS[f] || []).map((o) => `<option value="${esc(o)}">`).join('')}</datalist></label>`).join('')}
        <label>When and where you got it<input name="got" maxlength="80" value="${esc(s.wand.got || '')}"></label><label>Quirk<input name="quirks" maxlength="160" value="${esc(s.wand.quirks || '')}"></label>
        <button class="gp-ma-btn" type="submit">${ic('fa-check')} Save wand</button></form>`;
    if (t === 'wand' && (kit.ui.gearEdit || !(wb.wood || wb.core))) body = (wb.wood || wb.core ? '' : empty('fa-wand-sparkles', 'No wand on record', 'Fill it from your story, or enter it below.')) + wandForm();
    else if (t === 'wand') {
        const lore = [...WAND_CORES, ...CORE_EXTRA].find(([re]) => re.test(wb.core))?.[1], wl = WOOD_LORE.find(([re]) => re.test(wb.wood))?.[1], job = inShop('wand');
        const broken = wb.broken && !(s.wand.mendedAt != null && wb.history.length <= s.wand.mendedAt);
        body = (wb.wood || wb.core) ? `<div class="gp-ma-card"><div class="gp-ma-row"><span class="gp-ma-dot">${ic('fa-wand-sparkles')}</span><div class="gp-ma-grow"><h3>${esc([wb.wood, wb.core].filter(Boolean).join(', '))}</h3><div class="gp-ma-sm">${esc([wb.length, wb.flexibility].filter(Boolean).join(' · '))}</div></div>${btn('edit', '', 'fa-pen', 'alt')}</div>
                ${wb.maker ? `<div class="gp-ma-sm">Made by ${esc(wb.maker)}</div>` : ''}${s.wand.got ? `<div class="gp-ma-sm">Got it: ${esc(s.wand.got)}</div>` : ''}${s.wand.previous ? `<div class="gp-ma-sm">Previous owner: ${esc(s.wand.previous)}</div>` : ''}
                ${s.wand.quirks ? `<div><b>Quirk:</b> ${esc(s.wand.quirks)}</div>` : ''}
                ${broken ? `<span class="gp-ma-chip red">${ic('fa-heart-crack')} Broken: book "Mend a snapped wand"</span>` : ''}${job ? `<span class="gp-ma-chip">${ic('fa-screwdriver-wrench')} At ${esc(job.shop)}</span>` : ''}</div>
            <div class="gp-ma-h">Condition · ${condWord(s.wand.cond)}</div><div class="gp-ma-card">${bar(s.wand.cond, 100)}<div class="gp-ma-sm">Below 40% it starts to misfire. Practice wears it down; a tune-up brings it back.</div>
                <div class="gp-ma-btns">${btn('care', 'Clean it', 'fa-hand-sparkles', 'alt', 'wand')}${btn('practise', 'Practise spells', 'fa-wand-magic-sparkles', 'alt', 'spell')}${btn('practise', 'Duel practice', 'fa-bolt', 'alt', 'duel')}</div></div>
            <div class="gp-ma-h">Stats</div><div class="gp-ma-card">${WAND_STATS.map(([k, n]) => `<div class="gp-ma-sm" style="color:inherit">${n}</div>${bar(s.wand.stats[k] || 0)}`).join('')}${Object.keys(s.wand.stats).length ? '' : '<div class="gp-ma-sm">Tap Fill from my story for stats that fit your wand.</div>'}</div>
            ${wl || lore ? `<div class="gp-ma-h">Wand lore</div><div class="gp-ma-card">${wl ? `<p><b>${esc(wb.wood)}:</b> ${esc(wl)}</p>` : ''}${lore ? `<p>${esc(lore)}</p>` : ''}</div>` : ''}`
            : '';
    } else if (t === 'broom') {
        const b = s.broom, job = inShop('broom');
        body = b.model ? `<div class="gp-ma-card"><div class="gp-ma-row"><span class="gp-ma-dot">${ic('fa-broom')}</span><div class="gp-ma-grow"><h3>${esc(b.model)}</h3><div class="gp-ma-sm">${esc([b.maker, b.year, b.color].filter(Boolean).join(' · '))}</div></div><b>${b.mph || '?'} mph</b></div>
                <div class="gp-ma-sm">${b.flights || 0} flight${b.flights === 1 ? '' : 's'}${b.best ? ` · fastest ${b.best} mph` : ''}</div>${b.upgrades.length ? `<div class="gp-ma-btns">${b.upgrades.map((u) => `<span class="gp-ma-chip">${esc(u)}</span>`).join('')}</div>` : ''}${job ? `<span class="gp-ma-chip">${ic('fa-screwdriver-wrench')} At ${esc(job.shop)}</span>` : ''}</div>
            <div class="gp-ma-h">Condition · ${condWord(b.cond)}</div><div class="gp-ma-card">${bar(b.cond, 100)}<div class="gp-ma-sm">Flying wears it down. Below 35% it can buck you off.</div>
                <div class="gp-ma-form"><input id="gp-ma-flyto" maxlength="60" placeholder="Where to? (optional)"></div><div class="gp-ma-btns">${btn('fly', 'Go for a fly', 'fa-wind')}${btn('care', 'Polish it', 'fa-hand-sparkles', 'alt', 'broom')}</div></div>
            <div class="gp-ma-h">Stats</div><div class="gp-ma-card">${BROOM_STATS.map(([k, n]) => `<div class="gp-ma-sm" style="color:inherit">${n}</div>${bar(b.stats[k] || 0)}`).join('')}</div>`
            : empty('fa-broom', b.none ? 'No broom in your story' : 'No broom yet', 'Fill from your story or enter it below.');
        body += `<div class="gp-ma-h">${b.model ? 'Change broom' : 'Enter your broom'}</div><form class="gp-ma-form" data-form="broom"><div class="gp-ma-two"><label>Model<input name="model" required maxlength="50" value="${esc(b.model || '')}"></label><label>Maker<input name="maker" maxlength="50" value="${esc(b.maker || '')}"></label><label>Colour<input name="color" maxlength="30" value="${esc(b.color || '')}"></label><label>Top speed (mph)<input name="mph" inputmode="numeric" value="${b.mph || ''}"></label></div><button class="gp-ma-btn alt" type="submit">${ic('fa-check')} Save broom</button></form>`;
    } else if (t === 'repair') {
        const open1 = s.jobs.filter((j) => !j.collected);
        const svcOpts = (item) => SERVICES[item].map((x) => `<option value="${x.id}">${esc(x.name)} · from ${x.cost} G</option>`).join('');
        body = `${open1.length ? `<div class="gp-ma-h">In the shop</div>${open1.map(jobCard).join('')}` : ''}
            <div class="gp-ma-h">Book a repair</div><form class="gp-ma-form" data-form="book">
                <label>What<select name="item" data-gear-item>${['wand', 'broom'].map((x) => `<option value="${x}" ${x === (kit.ui.gearItem || 'wand') ? 'selected' : ''}>${x === 'wand' ? 'My wand' : 'My broom'}</option>`).join('')}</select></label>
                <label>Service<select name="svc">${svcOpts(kit.ui.gearItem || 'wand')}</select></label>
                <label>Shop<select name="shop">${s.shops.filter((x) => x.kind === 'both' || x.kind === (kit.ui.gearItem || 'wand')).map((x) => `<option value="${x.id}">${esc(x.name)} · ${x.rating}★</option>`).join('')}</select></label>
                <div class="gp-ma-sm">Top shops (4.7★+) cost 40% more; cheap ones (under 3.8★) are half the time but can rush the job.</div>
                <button class="gp-ma-btn gp-ma-big" type="submit">${ic('fa-screwdriver-wrench')} Book it</button></form>
            <div class="gp-ma-h">Services</div>${['wand', 'broom'].map((item) => SERVICES[item].map((x) => `<div class="gp-ma-card gp-ma-row"><span class="gp-ma-dot">${ic(item === 'wand' ? 'fa-wand-sparkles' : 'fa-broom')}</span><div class="gp-ma-grow"><b>${esc(x.name)}</b><div class="gp-ma-sm">${esc(x.note)} · +${x.cond}% condition · ~${x.hours < 24 ? x.hours + ' h' : x.hours / 24 + ' days'}</div></div><b>${x.cost} G</b></div>`).join('')).join('')}
            ${s.jobs.some((j) => j.collected) ? `<div class="gp-ma-h">Past repairs</div>${s.jobs.filter((j) => j.collected).slice(0, 8).map(jobCard).join('')}` : ''}`;
    } else {
        body = `${s.shops.map((x) => `<div class="gp-ma-card"><div class="gp-ma-row"><span class="gp-ma-dot">${ic(x.kind === 'wand' ? 'fa-wand-sparkles' : x.kind === 'broom' ? 'fa-broom' : 'fa-store')}</span><div class="gp-ma-grow"><b>${esc(x.name)}</b><div class="gp-ma-sm">${esc(x.where)} · ${x.kind === 'both' ? 'wands & brooms' : x.kind + 's'}${x.story ? ' · from your story' : ''}</div></div><span class="gp-ma-chip">${x.rating}★</span></div>${x.note ? `<div class="gp-ma-sm">${esc(x.note)}</div>` : ''}</div>`).join('')}
            <div class="gp-ma-h">Add a shop</div><form class="gp-ma-form" data-form="shop"><label>Name<input name="name" required maxlength="50"></label><div class="gp-ma-two"><label>Fixes<select name="kind"><option value="wand">Wands</option><option value="broom">Brooms</option><option value="both">Both</option></select></label><label>Where<input name="where" maxlength="50"></label></div><label>Note<input name="note" maxlength="120"></label><button class="gp-ma-btn alt" type="submit">${ic('fa-plus')} Add shop</button></form>`;
    }
    if (s.log.length && t !== 'shops') body += `<div class="gp-ma-h">Log</div>${s.log.slice(0, 6).map((l) => `<div class="gp-ma-card"><div>${esc(l.text)}</div><div class="gp-ma-sm">${esc(l.at)}</div></div>`).join('')}`;
    const ready = s.jobs.filter((j) => !j.collected && j.ready).length;
    return { title: 'Wand & Broom', tabs: tabs('gear', [['wand', 'Wand'], ['broom', 'Broom'], ['repair', `Repairs${ready ? ` (${ready} ready)` : ''}`], ['shops', 'Shops']]), act,
        body: (t === 'wand' || t === 'broom' ? busyBtn('fill', 'fill', s.filled ? 'Fill again from my story' : 'Fill from my story', 'fa-wand-magic-sparkles', 'gp-ma-big alt') : '') + body };
}
