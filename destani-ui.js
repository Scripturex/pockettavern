// Screens for Destani's Phone's extra apps (data and logic in destani.js).
import * as D from './destani.js';
import { petSvg } from './pets.js';
import * as N from './netflix.js';
import * as O from './obgyn.js';
import * as L from './life.js';
import { enqueueSms } from './sms-batch.js';
import { canMakeImages, makeImage } from './photo-gen.js';
import { getThreadList, clock12 } from './state.js';
import { setSmsAttachment } from './sms-attachments.js';
import { openPhone } from './ui.js';
import { getBank, fmtMoney, setUserBalance } from './bank.js';

export const DP_APPS = D.DP_APPS;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n) => `<i class="fa-solid ${n}" aria-hidden="true"></i>`;
const ui = { tab: {}, view: {}, busy: '', pick: null, photo: null, ticket: null, sel: new Set(), card: null, petLine: '', styleWhy: '' };
const tabOf = (app, def) => ui.tab[app] || def;
const cap = (t) => String(t || '').replace(/^./, (c) => c.toUpperCase());
const usd = (n) => D.money(n);
const fmtNum = (n) => (n >= 1000 ? n.toLocaleString('en-US', { maximumFractionDigits: 0 }) : n >= 1 ? n.toFixed(2) : n >= .01 ? n.toFixed(4) : n.toFixed(6));

const TITLES = { stores: 'Stores', food: 'DoorDash', music: 'Music', findmy: 'Find My', camera: 'Camera', weather: 'Weather', health: 'Health', burner: 'Burner', snoop: 'Snoop',
    cash: 'Cash App', stocks: 'Stocks & Crypto', bets: 'Bets', gigs: 'Gigs', horoscope: 'Horoscope', tod: 'Truth or Dare', pet: 'Pet', voicemail: 'Voicemail', cryptids: 'Cryptid Map',
    dreams: 'Dream Journal', exfiles: 'Ex Files', closet: 'Closet', scratch: 'Scratch-Offs', netflix: 'Netflix', obgyn: 'OBGYN', snap: 'Snapchat', door: 'Doorbell', tarot: 'Tarot', couple: 'Couples', wedding: 'Wedding' };

// ---------- building blocks ----------
const tabs = (list, cur) => `<div class="dp-tabs" role="tablist">${list.map(([id, label, badge]) => `<button type="button" role="tab" aria-selected="${id === cur}" data-tab="${id}">${label}${badge ? `<span class="dp-badge">${badge}</span>` : ''}</button>`).join('')}</div>`;
const empty = (icon, title, text, btn = '') => `<div class="dp-empty">${ic(icon)}<h3>${title}</h3><p>${text}</p>${btn}</div>`;
const row = (icon, title, sub = '', right = '', attrs = '') => `<div class="dp-row" ${attrs}><span class="dp-row-ic">${icon.startsWith('<') ? icon : ic(icon)}</span><span class="dp-row-main"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${right}</div>`;
const btn = (label, doIt, arg = '', cls = '') => `<button type="button" class="dp-btn ${cls}" data-do="${doIt}" data-arg="${esc(arg)}" ${ui.busy ? 'disabled' : ''}>${label}</button>`;
const spin = (what) => (ui.busy === what ? `<span class="dp-spin">${ic('fa-spinner fa-spin')}</span>` : '');
const peopleList = () => `<datalist id="dp-people">${D.people().map((p) => `<option value="${esc(p)}">`).join('')}</datalist>`;
const meter = (label, v, color) => `<div class="dp-meter"><span>${label}</span><div><i style="width:${Math.round(v)}%;background:${color}"></i></div><b>${Math.round(v)}</b></div>`;
const dots = (n, max = 5) => Array.from({ length: max }, (_, i) => `<i class="dp-dot ${i < n ? 'on' : ''}"></i>`).join('');
const balanceChip = () => `<span class="dp-chip-bal">${ic('fa-building-columns')} ${esc(fmtMoney(getBank().balance))}</span>`;

function shell(screen, app, body, { title = TITLES[app], tabList = null, cur = '', extra = '', back = null } = {}) {
    const prev = screen.querySelector('.dp-scroll')?.scrollTop ?? null;
    const same = screen.querySelector(`.dp-app-${app}`) && screen.dataset.dpView === `${app}:${cur}:${back || ''}`;
    screen.dataset.dpView = `${app}:${cur}:${back || ''}`;
    screen.innerHTML = `<div class="dp-app dp-app-${app}">
        <div class="gp-header dp-header"><button type="button" class="gp-iconbtn" data-do="${back ? 'back' : 'home'}" aria-label="Back">${ic('fa-chevron-left')}</button>
        <div class="gp-title dp-title">${title}</div>${extra || '<span style="width:34px"></span>'}</div>
        ${tabList ? tabs(tabList, cur) : ''}<div class="dp-scroll">${body}</div></div>`;
    const sc = screen.querySelector('.dp-scroll');
    if (sc && prev !== null && same) sc.scrollTop = prev;
    return screen.querySelector('.dp-app');
}

export function renderDpApp(screen, id, api) {
    const R = RENDER[id];
    let root;
    const handlers = { do: {}, form: {} };
    try { root = R(screen, api, handlers); } catch (e) {
        console.error("[Destani's Phone] render failed", e);
        root = shell(screen, id, `<div class="dp-empty">${ic('fa-triangle-exclamation')}<h3>Something went wrong</h3><p>${esc(e.message)}</p></div>`);
    }
    if (!root) return;
    root.addEventListener('click', (e) => {
        const t = e.target.closest('[data-tab],[data-do]');
        if (!t || !root.contains(t) || t.disabled) return;
        if (t.dataset.tab) { ui.tab[id] = t.dataset.tab; ui.view[id] = null; api.render(); return; }
        const name = t.dataset.do;
        if (name === 'home') { ui.view[id] = null; api.home(); return; }
        if (name === 'back') { ui.view[id] = null; api.render(); return; }
        handlers.do[name]?.(t.dataset.arg, t);
    });
    root.addEventListener('input', (e) => {
        if (e.target.type === 'range' && e.target.previousElementSibling?.tagName === 'OUTPUT') e.target.previousElementSibling.value = e.target.value;
    });
    root.addEventListener('submit', (e) => {
        const f = e.target.closest('form[data-form]'); if (!f) return;
        e.preventDefault();
        const data = Object.fromEntries(new FormData(f).entries());
        for (const cb of f.querySelectorAll('input[type=checkbox][name]')) data[cb.name] = f.querySelectorAll(`input[name="${cb.name}"]`).length > 1 ? [...f.querySelectorAll(`input[name="${cb.name}"]:checked`)].map((x) => x.value) : cb.checked;
        handlers.form[f.dataset.form]?.(data, f);
    });
}
async function busy(api, what, fn, ok, icon = 'fa-check') {
    if (ui.busy) return;
    ui.busy = what; api.render();
    try { const r = await fn(); const note = L.takeImageNote(); if (note) api.toast(note, 'fa-image'); else if (ok) api.toast(typeof ok === 'function' ? ok(r) : ok, icon); }
    catch (e) { api.toast(e.message || 'Something went wrong', 'fa-circle-exclamation'); }
    finally { ui.busy = ''; api.changed(); }
}
function act(api, fn, ok, icon = 'fa-check') {
    try { const r = fn(); if (ok) api.toast(typeof ok === 'function' ? ok(r) : ok, icon); api.changed(); return r; }
    catch (e) { api.toast(e.message || 'Something went wrong', 'fa-circle-exclamation'); return null; }
}

// ---------- Stores & DoorDash ----------
function renderShop(mode) {
    return (screen, api, h) => {
        const app = mode === 'food' ? 'food' : 'stores';
        const g = D.dpStore(); const s = D.dpState();
        const cart = g.cart.filter((c) => (c.mode === 'food') === (mode === 'food'));
        const cartN = cart.reduce((n, c) => n + c.qty, 0);
        const cur = tabOf(app, 'search');
        const orders = g.orders.filter((o) => (o.mode === 'food') === (mode === 'food'));
        const live = orders.filter((o) => D.orderStatus(o, s) !== 'delivered').length;
        const v = ui.view[app];
        let body = '';
        const tipKey = app + 'tip';
        if (v?.store) {
            const st = D.findStore(v.store);
            if (!st) { ui.view[app] = null; return renderShop(mode)(screen, api, h); }
            body = `<div class="dp-store-hero"><h2>${esc(st.name)}</h2><p>${esc(st.tagline)}</p><div class="dp-store-meta"><span>${ic('fa-star')} ${st.rating.toFixed(1)}</span><span>${ic('fa-clock')} ${esc(st.eta)}</span><span>${ic('fa-truck')} ${usd(st.fee)} fee</span></div></div>
                <div class="dp-list">${st.items.map((it, i) => `<div class="dp-item"><div><b>${esc(it.name)}</b><small>${esc(it.desc)}</small><span class="dp-price">${usd(it.price)}</span></div><button type="button" class="dp-add" data-do="add" data-arg="${i}" aria-label="Add">${ic('fa-plus')}</button></div>`).join('')}</div>
                ${cartN ? `<button type="button" class="dp-cartbar" data-do="gocart">${ic('fa-bag-shopping')} View cart (${cartN}) · ${usd(D.cartTotal().sub)}</button>` : ''}`;
            h.do.add = (i) => act(api, () => D.addToCart(st.id, Number(i)), 'Added to cart', 'fa-cart-plus');
            h.do.gocart = () => { ui.tab[app] = 'cart'; ui.view[app] = null; api.render(); };
            h.do.fav = () => { const on = D.toggleFavStore(st.id); api.toast(on ? 'Added to favorites' : 'Removed from favorites', on ? 'fa-heart' : 'fa-heart-crack'); api.render(); };
            const fav = D.isFavStore(st.id);
            return shell(screen, app, body, { title: esc(st.name), back: 'store', extra: `<button type="button" class="dp-iconbtn dp-fav ${fav ? 'on' : ''}" data-do="fav" aria-pressed="${fav}" aria-label="${fav ? 'Remove from favorites' : 'Add to favorites'}" title="Favorite store"><i class="fa-${fav ? 'solid' : 'regular'} fa-heart" aria-hidden="true"></i></button>` });
        }
        if (cur === 'search') {
            const chips = mode === 'food' ? D.FOOD_CHIPS : D.STORE_CHIPS;
            const searches = g.searches.filter((q) => q.mode === mode);
            const shown = searches.find((q) => q.id === ui.view[app + 'q']) || searches[0];
            body = `<form class="dp-search" data-form="search"><span>${ic('fa-magnifying-glass')}</span><input name="q" placeholder="${mode === 'food' ? 'Pizza, sushi, tacos…' : 'Search anything: weed delivery, flowers…'}" value="${esc(shown?.query || '')}" autocomplete="off"><button type="submit" class="dp-btn dp-primary" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'search' ? ic('fa-spinner fa-spin') : 'Go'}</button></form>
                <div class="dp-chips">${chips.map((c) => `<button type="button" class="dp-chipbtn" data-do="chip" data-arg="${esc(c)}">${esc(c)}</button>`).join('')}</div>
                ${D.favStores(mode).length ? `<div class="dp-sub">${ic('fa-heart')} Favorites</div><div class="dp-list">${D.favStores(mode).map((st) => `<button type="button" class="dp-storecard" data-do="open" data-arg="${st.id}"><span class="dp-store-logo" style="--h:${D.hash32(st.name) % 360}">${esc(st.name.slice(0, 1))}</span><span class="dp-row-main"><b>${esc(st.name)}</b><small>${esc(st.tagline)}</small></span><span class="dp-fav on">${ic('fa-heart')}</span></button>`).join('')}</div>` : ''}
                ${searches.length > 1 ? `<div class="dp-sub">Recent</div><div class="dp-chips">${searches.slice(0, 8).map((q) => `<button type="button" class="dp-chipbtn ${q === shown ? 'on' : ''}" data-do="recent" data-arg="${q.id}">${ic('fa-clock-rotate-left')} ${esc(q.query)}</button>`).join('')}</div>` : ''}
                ${shown ? `<div class="dp-sub">${shown.stores.length} results for “${esc(shown.query)}”</div><div class="dp-list">${shown.stores.map((st) => `<button type="button" class="dp-storecard" data-do="open" data-arg="${st.id}"><span class="dp-store-logo" style="--h:${D.hash32(st.name) % 360}">${esc(st.name.slice(0, 1))}</span><span class="dp-row-main"><b>${esc(st.name)}</b><small>${esc(st.tagline)}</small><small class="dp-meta">${ic('fa-star')} ${st.rating.toFixed(1)} · ${esc(st.eta)} · ${usd(st.fee)} delivery</small></span>${ic('fa-chevron-right')}</button>`).join('')}</div>`
        : empty(mode === 'food' ? 'fa-utensils' : 'fa-store', mode === 'food' ? 'Hungry?' : 'Find a store', mode === 'food' ? 'Search for any food. Restaurants near you in the story come up.' : 'Search for anything. Local stores and sellers that deliver come up, with menus.')}`;
            const run = (q) => busy(api, 'search', async () => { const r = await D.searchStores(q, mode); ui.view[app + 'q'] = r.id; });
            h.form.search = (d) => run(d.q);
            h.do.chip = (c) => run(c);
            h.do.recent = (id) => { ui.view[app + 'q'] = id; api.render(); };
            h.do.open = (id) => { ui.view[app] = { store: id }; api.render(); };
        } else if (cur === 'cart') {
            const tip = ui[tipKey] ?? (mode === 'food' ? 3 : 0);
            const t = D.cartTotal(tip);
            body = cart.length ? `<div class="dp-sub">From ${esc(cart[0].store)}</div><div class="dp-list">${g.cart.map((c, i) => ((c.mode === 'food') === (mode === 'food') ? `<div class="dp-item"><div><b>${esc(c.item)}</b><span class="dp-price">${usd(c.price * c.qty)}</span></div><div class="dp-qty"><button type="button" data-do="qty" data-arg="${i}:-1">−</button><b>${c.qty}</b><button type="button" data-do="qty" data-arg="${i}:1">+</button></div></div>` : '')).join('')}</div>
                <div class="dp-card"><div class="dp-sub">Tip your driver</div><div class="dp-chips">${[0, 2, 3, 5, 10].map((x) => `<button type="button" class="dp-chipbtn ${x === tip ? 'on' : ''}" data-do="tip" data-arg="${x}">${x ? usd(x) : 'None'}</button>`).join('')}</div>
                <div class="dp-total"><span>Subtotal</span><b>${usd(t.sub)}</b></div><div class="dp-total"><span>Delivery fee</span><b>${usd(t.fee)}</b></div><div class="dp-total"><span>Tip</span><b>${usd(t.tip)}</b></div><div class="dp-total dp-grand"><span>Total</span><b>${usd(t.total)}</b></div>
                <div class="dp-total"><span>Pay from</span>${balanceChip()}</div>${btn(`${ic('fa-lock')} Place order`, 'pay', '', 'dp-primary dp-wide')}</div>`
                : empty('fa-bag-shopping', 'Your cart is empty', 'Search for a store and add something.');
            h.do.qty = (a) => { const [i, d] = a.split(':').map(Number); act(api, () => D.changeCart(i, d)); };
            h.do.tip = (x) => { ui[tipKey] = Number(x); api.render(); };
            h.do.pay = () => act(api, () => { const amt = D.checkout(tip); ui.tab[app] = 'orders'; return amt; }, (amt) => `Order placed: ${fmtMoney(amt)}. On its way!`, 'fa-truck-fast');
        } else {
            body = orders.length ? `<div class="dp-list">${orders.map((o) => { const st = D.orderStatus(o, s); const step = { preparing: 1, 'on the way': 2, arrived: 3, delivered: 3 }[st] || 2;
                return `<div class="dp-card dp-order"><div class="dp-order-top"><b>${esc(o.store)}</b><span class="dp-pill dp-pill-${st.replace(/\s/g, '')}">${esc(cap(st))}</span></div><small>${esc(o.items)}</small>
                    <div class="dp-steps">${['Preparing', 'On the way', 'Delivered'].map((x, i) => `<span class="${i < step ? 'on' : ''}">${x}</span>`).join('')}</div><small class="dp-meta">${esc(fmtMoney(o.total))} · ${D.ago(o)}</small></div>`; }).join('')}</div>`
                : empty('fa-receipt', 'No orders yet', 'Orders you place show up here, and the story brings them to your door.');
        }
        return shell(screen, app, body, { tabList: [['search', 'Search'], ['cart', 'Cart', cartN || ''], ['orders', 'Orders', live || '']], cur });
    };
}

// ---------- Music ----------
function renderMusic(screen, api, h) {
    const g = D.dpStore(); const s = D.dpState();
    const cur = tabOf('music', g.playing ? 'now' : 'lists');
    let body = '';
    const art = (seed, big = false) => `<span class="dp-album ${big ? 'big' : ''}" style="--h:${D.hash32(seed) % 360}">${ic('fa-music')}</span>`;
    const open = g.playlists.find((p) => p.id === ui.view.music);
    if (cur === 'now') {
        const p = g.playing;
        body = p ? `<div class="dp-now">${art(p.title + p.artist, true)}<h2>${esc(p.title)}</h2><p>${esc(p.artist)}</p>
            <div class="dp-progress"><i></i></div><div class="dp-controls"><button type="button" data-do="stop">${ic('fa-stop')}</button><button type="button" class="dp-play">${ic('fa-pause')}</button><button type="button" data-do="next">${ic('fa-forward-step')}</button></div>
            <button type="button" class="dp-btn ${p.share ? 'dp-primary' : ''}" data-do="share">${ic('fa-volume-high')} ${p.share ? 'Playing out loud' : 'Play out loud (people nearby hear it)'}</button></div>`
            : empty('fa-headphones', 'Nothing playing', 'Pick a playlist and tap a song.');
        h.do.stop = () => act(api, () => D.stopMusic());
        h.do.share = () => act(api, () => D.play(p, !p.share), p.share ? 'Headphones in' : 'Playing out loud', 'fa-volume-high');
        h.do.next = () => { const pl = g.playlists.find((x) => x.songs.some((y) => y.title === p.title)); if (!pl) return; const i = pl.songs.findIndex((y) => y.title === p.title); act(api, () => D.play(pl.songs[(i + 1) % pl.songs.length], p.share)); };
    } else if (cur === 'lists' && open) {
        body = `<div class="dp-pl-hero">${art(open.title, true)}<h2>${esc(open.title)}</h2><p>${open.songs.length} songs · ${esc(open.mood)}</p></div><div class="dp-list">${open.songs.map((x, i) => row(art(x.title + x.artist), esc(x.title), esc(x.artist), `<button type="button" class="dp-iconbtn" data-do="play" data-arg="${i}">${ic('fa-play')}</button>`)).join('')}</div>`;
        h.do.play = (i) => { act(api, () => D.play(open.songs[Number(i)])); ui.tab.music = 'now'; ui.view.music = null; api.render(); };
        return shell(screen, 'music', body, { title: esc(open.title), back: 'list' });
    } else if (cur === 'lists') {
        body = `<form class="dp-search" data-form="mood"><span>${ic('fa-wand-magic-sparkles')}</span><input name="mood" placeholder="Make a playlist for… any mood" autocomplete="off"><button class="dp-btn dp-primary" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'pl' ? ic('fa-spinner fa-spin') : 'Make'}</button></form>
            <div class="dp-chips">${D.MOODS.map((m) => `<button type="button" class="dp-chipbtn" data-do="mood" data-arg="${esc(m)}">${esc(m)}</button>`).join('')}</div>
            ${g.playlists.length ? `<div class="dp-grid2">${g.playlists.map((p) => `<button type="button" class="dp-plcard" data-do="openpl" data-arg="${p.id}">${art(p.title, true)}<b>${esc(p.title)}</b><small>${p.songs.length} songs</small></button>`).join('')}</div>` : empty('fa-compact-disc', 'No playlists yet', 'Tap a mood and a playlist gets made for you.')}`;
        const mk = (m) => busy(api, 'pl', () => D.makePlaylist(m), 'Playlist ready', 'fa-music');
        h.form.mood = (d) => mk(d.mood); h.do.mood = mk;
        h.do.openpl = (id) => { ui.view.music = id; api.render(); };
    } else {
        body = s.songs.length ? `<div class="dp-list">${s.songs.slice().reverse().map((x, i) => row(art(x.title), esc(x.title), `${esc(x.artist)}${x.from ? ` · from ${esc(x.from)}` : ''}${x.note ? `<br><i>“${esc(x.note)}”</i>` : ''}`, `<button type="button" class="dp-iconbtn" data-do="playshared" data-arg="${s.songs.length - 1 - i}">${ic('fa-play')}</button>`)).join('')}</div>` : empty('fa-share-nodes', 'Nothing shared yet', 'Songs people send you in the story show up here.');
        h.do.playshared = (i) => { act(api, () => D.play(s.songs[Number(i)])); ui.tab.music = 'now'; api.render(); };
    }
    return shell(screen, 'music', body, { tabList: [['now', 'Now playing'], ['lists', 'Playlists'], ['shared', 'Shared', s.songs.length || '']], cur });
}

// ---------- Find My ----------
function renderFindMy(screen, api, h) {
    const g = D.dpStore(); const s = D.dpState();
    const list = D.people().map((name) => {
        const tag = s.loc.get(D.norm(name)); const mine = g.located[D.norm(name)];
        const loc = tag && (!mine || tag.index >= mine.chatLength - 1) ? { place: tag.place, note: tag.note || 'from the story' } : mine ? { place: mine.place, note: `${mine.note || ''} · ${D.ago(mine)}` } : null;
        return { name, loc, sharing: !!g.sharing[D.norm(name)] };
    });
    const map = `<div class="dp-map">${list.filter((p) => p.loc).map((p) => { const r = D.seeded(p.name + p.loc.place); return `<span class="dp-pin" style="left:${12 + r() * 76}%;top:${14 + r() * 66}%"><b>${esc(p.name.slice(0, 1))}</b><small>${esc(p.name)}</small></span>`; }).join('')}<span class="dp-pin dp-me" style="left:50%;top:52%"><b>${ic('fa-location-arrow')}</b></span></div>`;
    const body = `${map}<div class="dp-sub">People</div><div class="dp-list">${list.length ? list.map((p) => row(`<span class="dp-av" style="--h:${D.hash32(p.name) % 360}">${esc(p.name.slice(0, 1))}</span>`, esc(p.name), p.loc ? `${ic('fa-location-dot')} ${esc(p.loc.place)}<br><span class="dp-meta">${esc(p.loc.note)}</span>` : 'Location unknown',
        `<span class="dp-rowbtns"><button type="button" class="dp-iconbtn" data-do="locate" data-arg="${esc(p.name)}" title="Locate" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'loc' + p.name ? ic('fa-spinner fa-spin') : ic('fa-satellite-dish')}</button><button type="button" class="dp-iconbtn ${p.sharing ? 'on' : ''}" data-do="share" data-arg="${esc(p.name)}" title="Share my location">${ic('fa-tower-broadcast')}</button></span>`)).join('') : empty('fa-user-group', 'No one here yet', 'People you text show up here.')}</div>
        <p class="dp-hint">${ic('fa-tower-broadcast')} lights up when you share your live location with them. They can see where you are in the story.</p>`;
    h.do.locate = (n) => busy(api, 'loc' + n, () => D.locate(n), `Found ${n}`, 'fa-location-dot');
    h.do.share = (n) => act(api, () => D.setSharing(n, !g.sharing[D.norm(n)]), () => (g.sharing[D.norm(n)] ? `Sharing your location with ${n}` : `Stopped sharing with ${n}`), 'fa-tower-broadcast');
    return shell(screen, 'findmy', body);
}

// ---------- Camera & Photos ----------
function renderCamera(screen, api, h) {
    const g = D.dpStore();
    const cur = tabOf('camera', 'camera');
    const filter = ui.filter || 'none';
    if (ui.canImg === undefined) { ui.canImg = null; canMakeImages().then((ok) => { ui.canImg = ok; if (ui.real === undefined) ui.real = ok; if (screen.querySelector('.dp-app-camera')) api.render(); }); }
    const real = ui.canImg && ui.real !== false;
    const photo = (p) => `<button type="button" class="dp-photo dp-f-${p.filter} ${p.image ? 'real' : ''}" data-do="view" data-arg="${p.id}" style="--h:${p.hue}">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : ''}<span>${esc(p.caption)}</span></button>`;
    const open = g.photos.find((p) => p.id === ui.photo);
    if (open) {
        const threads = (() => { try { return getThreadList().filter((t) => !t.isGroup).slice(0, 12); } catch { return []; } })();
        const body = `<div class="dp-photo-big dp-f-${open.filter} ${open.image ? 'real' : ''}" style="--h:${open.hue}">${open.image ? `<img src="${esc(open.image)}" alt="${esc(open.description)}">` : `<span>${esc(open.caption)}</span>`}</div>
            <div class="dp-card"><b>${esc(open.caption)}</b><p>${esc(open.description)}</p><small class="dp-meta">${esc(D.FILTERS.find((f) => f[0] === open.filter)?.[1] || '')} · ${D.ago(open)}</small></div>
            ${open.image && threads.length ? `<div class="dp-sub">Send in Messages</div><div class="dp-chips">${threads.map((t) => `<button type="button" class="dp-chipbtn" data-do="send" data-arg="${esc(t.key)}">${ic('fa-paper-plane')} ${esc(t.name)}</button>`).join('')}</div>` : ''}
            ${!open.image && ui.canImg ? btn(`${ui.busy === 'dev' ? ic('fa-spinner fa-spin') : ic('fa-wand-magic-sparkles')} Make it a real photo`, 'develop', open.id, 'dp-primary dp-wide') : ''}
            ${btn(`${ic('fa-trash')} Delete`, 'del', open.id, 'dp-danger dp-wide')}`;
        h.do.del = (id) => act(api, () => { D.deletePhoto(id); ui.photo = null; }, 'Deleted', 'fa-trash');
        h.do.send = (key) => { setSmsAttachment(key, { image: open.image, description: open.description }); openPhone(key); };
        h.do.develop = () => busy(api, 'dev', async () => { open.image = await makeImage(`${open.subject}. ${open.description}`, { aspect: open.aspect || '1:1' }); D.saveMetaNow(); }, 'Photo ready', 'fa-image');
        const root = shell(screen, 'camera', body, { title: 'Photo', back: 'photo' });
        root.querySelector('[data-do="back"]')?.addEventListener('click', () => { ui.photo = null; }, true);
        return root;
    }
    let body;
    if (cur === 'camera') {
        const char = D.charName();
        const quick = [
            char && ['fa-user', char, `${char}, how they look right now in the story`],
            ['fa-camera-rotate', 'Selfie', 'a selfie of me, how I look right now'],
            char && ['fa-user-group', 'Us', `me and ${char} together, a photo of the two of us right now`],
            ['fa-person-half-dress', 'Mirror pic', 'a mirror pic of me, full body, in what I\'m wearing'],
            ['fa-mountain-city', 'The scene', 'what is in front of me right now, the scene'],
            ...D.people().filter((p) => p !== char).slice(0, 3).map((p) => ['fa-user', p, `${p}, how they look right now`]),
        ].filter(Boolean);
        body = `<div class="dp-viewfinder dp-f-${filter} ${ui.camShot ? 'has-shot' : ''}">${ui.camShot ? `<img src="${esc(ui.camShot)}" alt="">` : ''}<span class="dp-vf-c tl"></span><span class="dp-vf-c tr"></span><span class="dp-vf-c bl"></span><span class="dp-vf-c br"></span><span class="dp-vf-rec">${ic('fa-circle')} REC</span>${ui.busy === 'snap' ? `<span class="dp-flash"></span><span class="dp-vf-status">${esc(ui.camStatus || 'Taking the photo…')}</span>` : ''}</div>
            <div class="dp-chips dp-center">${D.FILTERS.map(([id, n]) => `<button type="button" class="dp-chipbtn ${id === filter ? 'on' : ''}" data-do="filter" data-arg="${id}">${n}</button>`).join('')}</div>
            <div class="dp-sub">Who or what?</div>
            <div class="dp-chips">${quick.map(([icon, label, text]) => `<button type="button" class="dp-chipbtn" data-do="subject" data-arg="${esc(text)}">${ic(icon)} ${esc(label)}</button>`).join('')}</div>
            <form data-form="snap" class="dp-form"><input name="subject" id="dp-cam-subject" placeholder="Describe the photo (empty = the scene)" autocomplete="off" value="${esc(ui.camSubject || '')}">
                <div class="dp-cam-opts">${ui.canImg ? `<label class="dp-cam-real"><input type="checkbox" name="real" ${real ? 'checked' : ''}> Real photo</label><select name="aspect">${['9:16', '1:1', '16:9'].map((a) => `<option ${a === (ui.camAspect || '9:16') ? 'selected' : ''}>${a}</option>`).join('')}</select>` : `<small class="dp-hint">${ui.canImg === null ? 'Checking for image generation…' : 'Turn on image generation to get real photos. For now photos are described in words.'}</small>`}</div>
                <button type="submit" class="dp-shutter" aria-label="Take photo" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'snap' ? ic('fa-spinner fa-spin') : ''}</button></form>
            ${g.photos[0] ? `<div class="dp-sub">Last shot</div>${photo(g.photos[0])}` : ''}`;
        h.do.filter = (f) => { ui.camSubject = screen.querySelector('#dp-cam-subject')?.value || ''; ui.filter = f; api.render(); };
        h.do.subject = (t) => { const i = screen.querySelector('#dp-cam-subject'); if (i) { i.value = t; i.focus(); } ui.camSubject = t; };
        h.form.snap = (d) => {
            ui.real = !!d.real; ui.camAspect = d.aspect || ui.camAspect; ui.camSubject = ''; ui.camStatus = ''; ui.camShot = '';
            busy(api, 'snap', async () => { const p = await D.snapPhoto(d.subject, filter, { real: ui.canImg && !!d.real, aspect: d.aspect || '9:16', onStatus: (t) => { ui.camStatus = t; const el = screen.querySelector('.dp-vf-status'); if (el) el.textContent = t; } }); ui.camShot = p.image || ''; return p; }, 'Saved to Photos', 'fa-image');
        };
    } else {
        body = g.photos.length ? `<div class="dp-photogrid">${g.photos.map(photo).join('')}</div>` : empty('fa-images', 'No photos yet', 'Snap something with the Camera.');
    }
    h.do.view = (id) => { ui.photo = id; api.render(); };
    return shell(screen, 'camera', body, { tabList: [['camera', 'Camera'], ['photos', 'Photos', g.photos.length || '']], cur });
}

// ---------- Weather ----------
function renderWeather(screen, api, h) {
    const g = D.dpStore(); const s = D.dpState(); const w = g.weather;
    const tag = s.wx && (!w || s.wx.index >= w.chatLength - 1) ? s.wx : null;
    const now = tag ? { place: tag.place || w?.place || 'Here', temp: Number.isFinite(tag.temp) ? tag.temp : w?.temp, cond: tag.cond || w?.cond, high: Number.isFinite(tag.high) ? tag.high : w?.high, low: Number.isFinite(tag.low) ? tag.low : w?.low } : w;
    const moon = D.moonPhase();
    const deg = (n) => (Number.isFinite(n) ? `${Math.round(n)}°` : '–');
    const moonCard = `<div class="dp-card dp-moon"><span class="dp-moonball" style="--f:${moon.frac}"></span><div><b>${moon.name}</b><small>${moon.name === 'Full Moon' ? 'Strange things happen tonight.' : moon.name === 'New Moon' ? 'The darkest night. Good for new beginnings.' : 'Moon phase in the story'}</small></div></div>`;
    const body = now ? `<div class="dp-wx dp-wx-${D.weatherIcon(now.cond).replace('fa-', '')}"><small>${ic('fa-location-dot')} ${esc(now.place)}</small><h1>${deg(now.temp)}</h1><p>${ic(D.weatherIcon(now.cond))} ${esc(now.cond)}</p><small>H: ${deg(now.high)}  L: ${deg(now.low)}</small>${w?.note ? `<em>${esc(w.note)}</em>` : ''}</div>
        ${w?.hourly?.length ? `<div class="dp-card"><div class="dp-hourly">${w.hourly.map((x) => `<span><small>${esc(x.time)}</small>${ic(D.weatherIcon(x.cond))}<b>${deg(x.temp)}</b></span>`).join('')}</div></div>` : ''}
        ${w?.days?.length ? `<div class="dp-card">${w.days.map((x) => `<div class="dp-day"><b>${esc(x.day)}</b>${ic(D.weatherIcon(x.cond))}<span>${deg(x.low)}</span><div class="dp-bar"><i></i></div><span>${deg(x.high)}</span></div>`).join('')}</div>` : ''}
        ${moonCard}${w ? `<div class="dp-card dp-wxmore"><span>${ic('fa-droplet')} ${w.humidity}%</span><span>${ic('fa-wind')} ${esc(w.wind || '–')}</span></div>` : ''}${btn(`${spin('wx') || ic('fa-rotate')} Update from story`, 'wx', '', 'dp-wide')}`
        : `${empty('fa-cloud-moon', 'What\'s it like out?', 'Get the forecast for wherever the story is right now.', btn(`${spin('wx') || ic('fa-cloud-sun')} Check the weather`, 'wx', '', 'dp-primary'))}${moonCard}`;
    h.do.wx = () => busy(api, 'wx', () => D.weatherFromStory());
    return shell(screen, 'weather', body);
}

// ---------- Health ----------
function renderHealth(screen, api, h) {
    const g = D.dpStore(); const s = D.dpState(); const t = D.healthToday();
    const cur = tabOf('health', 'today');
    let body;
    if (cur === 'today') {
        const ring = (v, max, color, icon, label, unit) => `<div class="dp-ring" style="--p:${Math.min(1, v / max)};--c:${color}"><span>${ic(icon)}<b>${v}</b><small>${unit}</small></span><em>${label}</em></div>`;
        body = `<div class="dp-rings">${ring(t.steps, 10000, '#34d399', 'fa-shoe-prints', 'Steps', `${t.miles} mi`)}${ring(t.heart, 140, '#f43f5e', 'fa-heart-pulse', 'Heart', 'bpm')}${ring(t.sleep, 9, '#818cf8', 'fa-bed', 'Sleep', 'hrs')}</div>
            ${s.health.length ? `<div class="dp-sub">From the story</div><div class="dp-list">${s.health.slice().reverse().slice(0, 8).map((x) => row(/heal|better|fine|recover/.test(x.status) ? 'fa-circle-check' : 'fa-kit-medical', esc(cap(x.event)), esc(x.note || cap(x.status || 'new')))).join('')}</div>` : ''}
            <div class="dp-sub">How are you feeling?</div><form class="dp-card dp-form" data-form="mood"><div class="dp-chips">${D.MOODS_HEALTH.map(([id, icon, n], i) => `<label class="dp-chipbtn dp-radio"><input type="radio" name="mood" value="${id}" ${i === 1 ? 'checked' : ''}>${ic(icon)} ${n}</label>`).join('')}</div>
            <div class="dp-2col"><label>Slept (hrs)<input name="sleep" type="number" min="0" max="16" step=".5" value="7"></label><label>Water (glasses)<input name="water" type="number" min="0" max="20" value="4"></label></div>
            <input name="note" placeholder="Note (optional)"><button class="dp-btn dp-primary dp-wide">Log it</button></form>`;
        h.form.mood = (d) => act(api, () => D.logMood(d), 'Logged', 'fa-heart');
    } else {
        body = g.moods.length ? `<div class="dp-list">${g.moods.map((m) => { const mm = D.MOODS_HEALTH.find((x) => x[0] === m.mood) || D.MOODS_HEALTH[1]; return row(mm[1], mm[2], `${m.sleep ? `${m.sleep}h sleep · ` : ''}${m.water} water${m.note ? `<br>${esc(m.note)}` : ''}`, `<small class="dp-meta">${D.ago(m)}</small>`); }).join('')}</div>` : empty('fa-notes-medical', 'No logs yet', 'Log how you feel on the Today tab.');
    }
    return shell(screen, 'health', body, { tabList: [['today', 'Today'], ['log', 'Mood log']], cur });
}

// ---------- Burner ----------
function renderBurner(screen, api, h) {
    const g = D.dpStore(); const s = D.dpState();
    const th = g.burner.find((t) => t.id === ui.view.burner);
    if (th) {
        const body = `<div class="dp-bubbles">${th.msgs.map((m) => `<div class="dp-bubble ${m.mine ? 'mine' : ''}">${esc(m.text)}${m.guess ? `<small>${ic('fa-eye')} thinks it's ${esc(m.guess)}</small>` : ''}</div>`).join('')}${ui.busy === 'bsend' ? `<div class="dp-bubble dp-typing"><i></i><i></i><i></i></div>` : ''}</div>
            <form class="dp-compose" data-form="send"><input name="text" placeholder="Anonymous text…" autocomplete="off"><button class="dp-iconbtn dp-primary" ${ui.busy ? 'disabled' : ''}>${ic('fa-arrow-up')}</button></form>`;
        h.form.send = (d) => busy(api, 'bsend', () => D.burnerSend(th.to, d.text));
        const root = shell(screen, 'burner', body, { title: esc(th.to), back: 'th', extra: `<button type="button" class="gp-iconbtn" data-do="delth" title="Delete">${ic('fa-trash')}</button>` });
        h.do.delth = () => act(api, () => { D.deleteBurnerThread(th.id); ui.view.burner = null; });
        root.querySelector('.dp-bubbles')?.lastElementChild?.scrollIntoView?.({ block: 'end' });
        return root;
    }
    const body = `<div class="dp-card dp-burner-id">${ic('fa-user-secret')}<div><small>Your burner number</small><b>${esc(D.burnerNumber())}</b></div>${btn('New number', 'newnum')}</div>
        <form class="dp-card dp-form" data-form="new">${peopleList()}<input name="to" list="dp-people" placeholder="Text who? (name)" autocomplete="off" required><textarea name="text" rows="2" placeholder="Say something. They won't know it's you." required></textarea><button class="dp-btn dp-primary dp-wide" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'bsend' ? ic('fa-spinner fa-spin') : ic('fa-paper-plane')} Send anonymously</button></form>
        ${s.burnerIn.length ? `<div class="dp-sub">Texts to your burner</div><div class="dp-list">${s.burnerIn.slice().reverse().map((x) => row('fa-comment-dots', esc(x.from), esc(x.text))).join('')}</div>` : ''}
        ${g.burner.length ? `<div class="dp-sub">Conversations</div><div class="dp-list">${g.burner.map((t) => `<button type="button" class="dp-rowbtn" data-do="open" data-arg="${t.id}">${row('fa-mask', esc(t.to), esc(t.msgs.at(-1)?.text || ''), ic('fa-chevron-right'))}</button>`).join('')}</div>` : ''}`;
    h.do.newnum = () => act(api, () => D.newBurnerNumber(), 'New burner number', 'fa-user-secret');
    h.do.open = (id) => { ui.view.burner = id; api.render(); };
    h.form.new = (d) => busy(api, 'bsend', async () => { await D.burnerSend(d.to, d.text); ui.view.burner = D.dpStore().burner.find((t) => D.norm(t.to) === D.norm(d.to))?.id; });
    return shell(screen, 'burner', body);
}

// ---------- Snoop ----------
function renderSnoop(screen, api, h) {
    const g = D.dpStore();
    const d = g.dossiers.find((x) => x.id === ui.view.snoop);
    if (d) {
        const list = (title, icon, arr) => (arr.length ? `<div class="dp-sub">${title}</div><div class="dp-card">${arr.map((x) => `<div class="dp-line">${ic(icon)} ${esc(x)}</div>`).join('')}</div>` : '');
        const body = `<div class="dp-dossier"><span class="dp-av big" style="--h:${D.hash32(d.name) % 360}">${esc(d.name.slice(0, 1))}</span><h2>${esc(d.name)}</h2><p>${[d.age && `${esc(d.age)}`, esc(d.job), esc(d.area)].filter(Boolean).join(' · ')}</p>${d.status ? `<span class="dp-pill">${ic('fa-heart')} ${esc(d.status)}</span>` : ''}<em>${esc(d.vibe)}</em></div>
            ${d.flags.length ? `<div class="dp-chips dp-center">${d.flags.map((f) => `<span class="dp-flag ${f.red ? 'red' : 'green'}">${ic('fa-flag')} ${esc(f.text)}</span>`).join('')}</div>` : ''}
            ${list('Socials', 'fa-at', d.socials)}${list('Hangs out at', 'fa-location-dot', d.hangouts)}${list('Rumors', 'fa-comment-dots', d.rumors)}${btn(`${ic('fa-trash')} Delete file`, 'del', d.id, 'dp-danger')}`;
        h.do.del = (id) => act(api, () => { D.deleteDossier(id); ui.view.snoop = null; });
        return shell(screen, 'snoop', body, { title: 'Dossier', back: 'd' });
    }
    const body = `<form class="dp-search" data-form="look">${peopleList()}<span>${ic('fa-eye')}</span><input name="name" list="dp-people" placeholder="Look anyone up…" autocomplete="off"><button class="dp-btn dp-primary" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'snoop' ? ic('fa-spinner fa-spin') : 'Snoop'}</button></form>
        ${g.dossiers.length ? `<div class="dp-list">${g.dossiers.map((x) => `<button type="button" class="dp-rowbtn" data-do="open" data-arg="${x.id}">${row(`<span class="dp-av" style="--h:${D.hash32(x.name) % 360}">${esc(x.name.slice(0, 1))}</span>`, esc(x.name), esc(x.vibe), `<span class="dp-flagcount">${x.flags.filter((f) => f.red).length}${ic('fa-flag')}</span>`)}</button>`).join('')}</div>` : empty('fa-user-secret', 'Who are we looking up?', 'Socials, relationship status, rumors and red flags. They won\'t know.')}`;
    h.form.look = (dd) => busy(api, 'snoop', async () => { const r = await D.snoop(dd.name); ui.view.snoop = r.id; });
    h.do.open = (id) => { ui.view.snoop = id; api.render(); };
    return shell(screen, 'snoop', body);
}

// ---------- Cash App ----------
function renderCash(screen, api, h) {
    const g = D.dpStore(); const s = D.dpState();
    const pending = s.cash.filter((c) => !g.cashDone[c.key]);
    const mode = ui.cashMode || 'send';
    const body = `<div class="dp-cash-hero"><small>${esc(D.cashtag())}</small><h1>${esc(fmtMoney(getBank().balance))}</h1><small>Cash balance (your bank)</small><br><button type="button" class="dp-btn dp-ghost" data-do="cashedit">${ic('fa-pen')} Edit</button></div>
        ${ui.cashEdit ? `<form class="dp-card dp-form" data-form="cashedit"><label>Your $cashtag<input name="tag" value="${esc(D.cashtag())}" maxlength="24"></label><label>Balance ($)<input name="balance" type="number" step="0.01" value="${esc(getBank().balance)}"></label><button type="submit" class="dp-btn">${ic('fa-check')} Save</button></form>` : ''}
        ${pending.length ? `<div class="dp-sub">Waiting on you</div><div class="dp-list">${pending.map((c) => `<div class="dp-card dp-cashreq">${ic(c.type === 'sent' ? 'fa-arrow-down' : 'fa-hand-holding-dollar')}<div><b>${esc(c.who)} ${c.type === 'sent' ? 'sent you' : 'requests'} ${esc(fmtMoney(c.amount))}</b>${c.note ? `<small>“${esc(c.note)}”</small>` : ''}</div><span class="dp-rowbtns">${c.type === 'sent' ? btn('Accept', 'ans', c.key + '|claim', 'dp-primary') : `${btn('Pay', 'ans', c.key + '|pay', 'dp-primary')}${btn('Decline', 'ans', c.key + '|decline')}`}</span></div>`).join('')}</div>` : ''}
        <div class="dp-seg"><button type="button" class="${mode === 'send' ? 'on' : ''}" data-do="mode" data-arg="send">Pay</button><button type="button" class="${mode === 'req' ? 'on' : ''}" data-do="mode" data-arg="req">Request</button></div>
        <form class="dp-card dp-form" data-form="cash">${peopleList()}<div class="dp-bigamount">$<input name="amount" type="number" min="1" step="0.01" placeholder="0" required></div><input name="who" list="dp-people" placeholder="To: name or $cashtag" autocomplete="off" required><input name="note" placeholder="For: pizza 🍕, rent, you know why…"><button class="dp-btn dp-primary dp-wide">${mode === 'send' ? 'Pay' : 'Request'}</button></form>
        ${g.cashTx.length ? `<div class="dp-sub">Activity</div><div class="dp-list">${g.cashTx.slice(0, 20).map((t) => row(`<span class="dp-av" style="--h:${D.hash32(t.who) % 360}">${esc(t.who.slice(0, 1))}</span>`, esc(t.who), esc(t.note || (t.dir === 'out' ? 'Payment' : 'Request')), `<b class="${t.dir === 'out' ? 'dp-neg' : 'dp-req'}">${t.dir === 'out' ? '−' : 'req '}${esc(fmtMoney(t.amount))}</b>`)).join('')}</div>` : ''}`;
    h.do.mode = (m) => { ui.cashMode = m; api.render(); };
    h.do.cashedit = () => { ui.cashEdit = !ui.cashEdit; api.render(); };
    h.form.cashedit = (d) => act(api, () => { const t = String(d.tag || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 20); g.cashtag = t ? '$' + t : ''; const v = Number(d.balance); if (Number.isFinite(v) && v !== getBank().balance) setUserBalance(v); ui.cashEdit = false; D.saveDp(); }, 'Saved', 'fa-check');
    h.do.ans = (a) => { const [k, action] = a.split('|'); act(api, () => D.cashAnswer(k, action), { claim: 'Money added', pay: 'Paid', decline: 'Declined' }[action], 'fa-dollar-sign'); };
    h.form.cash = (d) => act(api, () => (mode === 'send' ? D.cashSend(d.who, d.amount, d.note) : D.cashRequest(d.who, d.amount, d.note)), mode === 'send' ? `Sent to ${d.who}` : `Requested from ${d.who}`, 'fa-paper-plane');
    return shell(screen, 'cash', body);
}

// ---------- Stocks & Crypto ----------
function spark(series, w = 70, hgt = 26) {
    const mn = Math.min(...series), mx = Math.max(...series); const rng = mx - mn || 1;
    const pts = series.map((v, i) => `${(i / Math.max(1, series.length - 1)) * w},${hgt - ((v - mn) / rng) * (hgt - 2) - 1}`).join(' ');
    const up = series.at(-1) >= series[0];
    return `<svg class="dp-spark" width="${w}" height="${hgt}" viewBox="0 0 ${w} ${hgt}"><polyline points="${pts}" fill="none" stroke="${up ? '#22c55e' : '#ef4444'}" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
}
function renderStocks(screen, api, h) {
    const g = D.dpStore(); const s = D.dpState();
    const cur = tabOf('stocks', 'stock');
    const series = (sym, back = 30) => D.priceSeries(sym, D.chatLen(), back, s.shocks);
    const tk = D.TICKERS.find((t) => t.sym === ui.view.stocks);
    if (tk) {
        const ser = series(tk.sym, 60); const p = ser.at(-1); const ch = (p / ser[Math.max(0, ser.length - 11)] - 1) * 100;
        const hold = g.holdings[tk.sym]; const val = hold ? hold.qty * p : 0;
        const news = s.shocks.filter((x) => x.symbol === tk.sym).slice(-3).reverse();
        const body = `<div class="dp-tk-hero"><small>${esc(tk.name)} · ${tk.type}</small><h1>$${fmtNum(p)}</h1><b class="${ch >= 0 ? 'dp-pos' : 'dp-neg'}">${ch >= 0 ? '▲' : '▼'} ${Math.abs(ch).toFixed(2)}% <small>last 10 messages</small></b></div>
            <div class="dp-card dp-chart">${spark(ser, 300, 120)}</div>
            ${hold ? `<div class="dp-card"><div class="dp-total"><span>You own</span><b>${fmtNum(hold.qty)} ${tk.sym}</b></div><div class="dp-total"><span>Worth</span><b>$${val.toFixed(2)}</b></div><div class="dp-total"><span>Gain</span><b class="${val >= hold.cost ? 'dp-pos' : 'dp-neg'}">${val >= hold.cost ? '+' : '−'}$${Math.abs(val - hold.cost).toFixed(2)}</b></div></div>` : ''}
            ${news.map((n) => `<div class="dp-card dp-news">${ic('fa-newspaper')} <b>${n.move > 0 ? '+' : ''}${n.move}%</b> ${esc(n.note)}</div>`).join('')}
            <form class="dp-card dp-form" data-form="trade"><div class="dp-bigamount">$<input name="amount" type="number" min="1" step="0.01" placeholder="0"></div><div class="dp-2col"><button class="dp-btn dp-primary" name="side" value="buy" data-side="buy">Buy</button><button type="button" class="dp-btn" data-do="sell" ${hold ? '' : 'disabled'}>Sell</button></div>${hold ? btn('Sell all', 'sellall', '', 'dp-wide') : ''}<small class="dp-meta">Prices move with every message. ${balanceChip()}</small></form>`;
        h.form.trade = (d) => act(api, () => D.trade(tk.sym, d.amount, 'buy'), `Bought ${tk.sym}`, 'fa-chart-line');
        h.do.sell = (_, el) => { const amt = el.closest('form').querySelector('[name=amount]').value; act(api, () => D.trade(tk.sym, amt, 'sell'), `Sold ${tk.sym}`, 'fa-chart-line'); };
        h.do.sellall = () => act(api, () => D.trade(tk.sym, 'all', 'sell'), `Sold all ${tk.sym}`, 'fa-chart-line');
        return shell(screen, 'stocks', body, { title: tk.sym, back: 'tk' });
    }
    const line = (t) => { const ser = series(t.sym); const p = ser.at(-1); const ch = (p / ser[0] - 1) * 100;
        return `<button type="button" class="dp-rowbtn dp-tkrow" data-do="open" data-arg="${t.sym}"><span class="dp-row-main"><b>${t.sym}</b><small>${esc(t.name)}</small></span>${spark(ser)}<span class="dp-tkp"><b>$${fmtNum(p)}</b><small class="${ch >= 0 ? 'dp-pos' : 'dp-neg'}">${ch >= 0 ? '+' : ''}${ch.toFixed(2)}%</small></span></button>`; };
    let body;
    if (cur === 'port') {
        const rows = Object.entries(g.holdings).map(([sym, ho]) => ({ sym, ho, val: ho.qty * D.priceNow(sym, s.shocks) }));
        const tot = rows.reduce((n, r) => n + r.val, 0); const cost = rows.reduce((n, r) => n + r.ho.cost, 0);
        body = `<div class="dp-tk-hero"><small>Portfolio value</small><h1>$${tot.toFixed(2)}</h1><b class="${tot >= cost ? 'dp-pos' : 'dp-neg'}">${tot >= cost ? '+' : '−'}$${Math.abs(tot - cost).toFixed(2)} all time</b></div>
            ${rows.length ? `<div class="dp-list">${rows.map((r) => `<button type="button" class="dp-rowbtn dp-tkrow" data-do="open" data-arg="${r.sym}"><span class="dp-row-main"><b>${r.sym}</b><small>${fmtNum(r.ho.qty)} shares</small></span><span class="dp-tkp"><b>$${r.val.toFixed(2)}</b><small class="${r.val >= r.ho.cost ? 'dp-pos' : 'dp-neg'}">${r.val >= r.ho.cost ? '+' : '−'}$${Math.abs(r.val - r.ho.cost).toFixed(2)}</small></span></button>`).join('')}</div>` : empty('fa-seedling', 'Nothing yet', 'Buy a stock or a coin to start.')}`;
    } else body = `<div class="dp-list">${D.TICKERS.filter((t) => t.type === cur).map(line).join('')}</div><p class="dp-hint">Prices move a little with every message in the story. Big news in the story can move them a lot.</p>`;
    h.do.open = (sym) => { ui.view.stocks = sym; api.render(); };
    return shell(screen, 'stocks', body, { tabList: [['stock', 'Stocks'], ['crypto', 'Crypto'], ['port', 'Portfolio']], cur });
}

// ---------- Sports Betting ----------
function renderBets(screen, api, h) {
    const g = D.dpStore();
    const sl = D.slate();
    const left = sl.endsAt - D.chatLen();
    const cur = tabOf('bets', 'games');
    const open = g.bets.filter((b) => !b.settled);
    let body;
    if (cur === 'games') {
        body = `<div class="dp-card dp-slate">${ic('fa-stopwatch')} Games finish in <b>${left}</b> message${left === 1 ? '' : 's'}. Winnings go straight to your bank.</div>
            ${sl.games.map((gm) => `<div class="dp-card dp-game"><small>${ic({ Football: 'fa-football', Basketball: 'fa-basketball', Hockey: 'fa-hockey-puck', Soccer: 'fa-futbol' }[gm.sport])} ${gm.sport}</small>
                <div class="dp-odds">${[[gm.away, gm.awayOdds], [gm.home, gm.homeOdds]].map(([team, o]) => `<button type="button" class="${ui.pick?.game === gm.id && ui.pick.team === team ? 'on' : ''}" data-do="pick" data-arg="${gm.id}|${esc(team)}"><span>${esc(team)}</span><b>${o.toFixed(2)}x</b></button>`).join('<em>@</em>')}</div>
                ${ui.pick?.game === gm.id ? `<form class="dp-form dp-slip" data-form="bet"><div class="dp-bigamount">$<input name="stake" type="number" min="1" step="1" placeholder="10" required></div><button class="dp-btn dp-primary">Bet on ${esc(ui.pick.team)}</button></form>` : ''}</div>`).join('')}`;
        h.do.pick = (a) => { const [game, team] = a.split('|'); ui.pick = ui.pick?.game === game && ui.pick.team === team ? null : { game, team }; api.render(); };
        h.form.bet = (d) => { const pk = ui.pick; act(api, () => { D.placeBet(pk.game, pk.team, d.stake); ui.pick = null; }, `Bet placed on the ${pk.team}`, 'fa-ticket'); };
    } else {
        body = g.bets.length ? `<div class="dp-list">${g.bets.slice(0, 30).map((b) => row(b.settled ? (b.won ? 'fa-trophy' : 'fa-xmark') : 'fa-hourglass-half', `${esc(b.pick)} · ${esc(fmtMoney(b.stake))} at ${b.odds.toFixed(2)}x`, `${esc(b.label)}${b.result ? `<br>${esc(b.result)}` : ''}`, `<b class="${b.settled ? (b.won ? 'dp-pos' : 'dp-neg') : ''}">${b.settled ? (b.won ? '+' + esc(fmtMoney(b.payout)) : 'Lost') : 'Live'}</b>`)).join('')}</div>` : empty('fa-ticket', 'No bets yet', 'Pick a team on the Games tab.');
    }
    return shell(screen, 'bets', body, { tabList: [['games', 'Games'], ['mine', 'My bets', open.length || '']], cur, extra: balanceChip() });
}

// ---------- Gigs ----------
function renderGigs(screen, api, h) {
    const g = D.dpStore();
    const earned = g.gigDone.reduce((n, x) => n + x.pay + x.tip, 0);
    const body = `${g.gig ? `<div class="dp-card dp-gignow"><small>${ic('fa-person-running')} On the job · ${esc(g.gig.app)}</small><h3>${esc(g.gig.title)}</h3>${g.gig.where ? `<p>${ic('fa-location-dot')} ${esc(g.gig.where)}</p>` : ''}<b>${usd(g.gig.pay)}</b><div class="dp-2col">${btn(`${ic('fa-check')} Finish & get paid`, 'finish', '', 'dp-primary')}${btn('Bail', 'quit', '', 'dp-danger')}</div></div>` : ''}
        <div class="dp-card dp-earn"><span>${ic('fa-sack-dollar')} Earned</span><b>${usd(earned)}</b><span>${g.gigDone.length} gigs</span></div>
        <div class="dp-sub">Available near you ${btn(`${spin('gigs') || ic('fa-rotate')} New gigs`, 'find', '', 'dp-small')}</div>
        <div class="dp-list">${D.gigBoard().map((x) => `<div class="dp-card dp-gig"><span class="dp-row-ic">${ic(x.icon)}</span><div class="dp-row-main"><b>${esc(x.title)}</b><small>${esc(x.app)}${x.where ? ` · ${esc(x.where)}` : ''}</small>${x.note ? `<small>${esc(x.note)}</small>` : ''}</div><div class="dp-gigpay"><b>${usd(x.pay)}</b>${btn('Take', 'take', x.id, 'dp-primary dp-small')}</div></div>`).join('')}</div>
        ${g.gigDone.length ? `<div class="dp-sub">Done</div><div class="dp-list">${g.gigDone.slice(0, 10).map((x) => row('fa-circle-check', esc(x.title), `${'★'.repeat(Math.round(x.rating))} ${x.rating.toFixed(1)}${x.tip ? ` · tip ${usd(x.tip)}` : ''}`, `<b class="dp-pos">+${usd(x.pay + x.tip)}</b>`)).join('')}</div>` : ''}`;
    h.do.take = (id) => act(api, () => D.takeGig(id), 'Gig accepted. Go!', 'fa-briefcase');
    h.do.finish = () => act(api, () => D.finishGig(), (amt) => `Paid ${fmtMoney(amt)}`, 'fa-sack-dollar');
    h.do.quit = () => act(api, () => D.quitGig(), 'You bailed', 'fa-person-walking-arrow-right');
    h.do.find = () => busy(api, 'gigs', () => D.findGigs());
    return shell(screen, 'gigs', body);
}

// ---------- Horoscope ----------
function renderHoroscope(screen, api, h) {
    const g = D.dpStore();
    const picking = !g.sign || ui.view.horoscope === 'pick';
    if (picking) {
        const body = `<div class="dp-sub dp-center">What's your sign?</div><div class="dp-signs">${D.SIGNS.map(([n, sym, dates]) => `<button type="button" class="${g.sign === n ? 'on' : ''}" data-do="sign" data-arg="${n}"><span>${sym}</span><b>${n}</b><small>${dates}</small></button>`).join('')}</div>`;
        h.do.sign = (n) => act(api, () => { D.setSign(n); ui.view.horoscope = null; });
        return shell(screen, 'horoscope', body, g.sign ? { back: 'pick' } : {});
    }
    const sg = D.SIGNS.find((x) => x[0] === g.sign); const r = D.todayReading(); const moon = D.moonPhase();
    const other = ui.compat || 'Scorpio'; const pct = D.compatibility(g.sign, other);
    const body = `<div class="dp-astro"><span>${sg[1]}</span><h2>${sg[0]}</h2><small>${sg[2]} · ${sg[3]} sign · ${moon.name}</small></div>
        ${r ? `<div class="dp-card"><p class="dp-reading">${esc(r.reading)}</p>${meter('Love', r.love * 20, '#f472b6')}${meter('Money', r.money * 20, '#34d399')}${meter('Chaos', r.chaos * 20, '#f59e0b')}
            <div class="dp-luck"><span>${ic('fa-dice')} Lucky number <b>${esc(r.lucky)}</b></span><span>${ic('fa-palette')} <b>${esc(r.color)}</b></span><span>${ic('fa-heart')} Best match <b>${esc(r.match)}</b></span></div>
            <div class="dp-line">${ic('fa-check')} <b>Do:</b> ${esc(r.doThis)}</div><div class="dp-line">${ic('fa-ban')} <b>Avoid:</b> ${esc(r.avoid)}</div></div>`
        : empty('fa-moon', 'Today\'s reading', 'See what the stars have planned.', btn(`${spin('astro') || ic('fa-star')} Read my stars`, 'read', '', 'dp-primary'))}
        <div class="dp-sub">Compatibility</div><div class="dp-card dp-compat"><b>${sg[1]} ${sg[0]}</b><span>+</span><select data-compat>${D.SIGNS.map(([n, sym]) => `<option ${n === other ? 'selected' : ''} value="${n}">${sym} ${n}</option>`).join('')}</select><div class="dp-compat-pct" style="--p:${pct}"><b>${pct}%</b></div></div>
        ${btn('Change my sign', 'pick', '', 'dp-wide')}`;
    h.do.read = () => busy(api, 'astro', () => D.horoscope());
    h.do.pick = () => { ui.view.horoscope = 'pick'; api.render(); };
    const root = shell(screen, 'horoscope', body);
    root.querySelector('[data-compat]')?.addEventListener('change', (e) => { ui.compat = e.target.value; api.render(); });
    return root;
}

// ---------- Truth or Dare ----------
function renderTod(screen, api, h) {
    const g = D.dpStore();
    const ppl = D.people();
    const who = ui.todWho || ppl[0] || '';
    const spice = ui.todSpice || 'mild';
    const card = ui.card;
    const body = `<div class="dp-card dp-form"><label>Playing with<select data-todwho>${ppl.map((p) => `<option ${p === who ? 'selected' : ''}>${esc(p)}</option>`).join('')}<option value="">Someone else…</option></select></label>
        ${!ppl.includes(who) ? `<input data-todother placeholder="Their name" value="${esc(who)}">` : ''}
        <div class="dp-seg">${[['mild', 'Mild'], ['flirty', 'Flirty'], ['spicy', 'Spicy 18+']].map(([id, n]) => `<button type="button" class="${spice === id ? 'on' : ''}" data-do="spice" data-arg="${id}">${n}</button>`).join('')}</div></div>
        <div class="dp-todbtns"><button type="button" class="dp-tod truth" data-do="draw" data-arg="truth">TRUTH</button><button type="button" class="dp-tod dare" data-do="draw" data-arg="dare">DARE</button></div>
        ${card ? `<div class="dp-card dp-todcard ${card.kind}"><small>${card.kind.toUpperCase()} · ${spice}</small><textarea data-todtext rows="3">${esc(card.text)}</textarea><div class="dp-2col">${btn(`${ic('fa-shuffle')} Another`, 'draw', card.kind)}${btn(`${ic('fa-paper-plane')} Send to ${esc(who || '…')}`, 'send', '', 'dp-primary')}</div><small class="dp-meta">They answer in the story. You can edit the card first.</small></div>` : ''}
        ${g.tod.length ? `<div class="dp-sub">Sent</div><div class="dp-list">${g.tod.slice(0, 12).map((t) => row(t.kind === 'truth' ? 'fa-comment-dots' : 'fa-fire', `${esc(t.who)} · ${t.kind}`, esc(t.text), `<small class="dp-meta">${D.ago(t)}</small>`)).join('')}</div>` : ''}`;
    h.do.spice = (s) => { ui.todSpice = s; ui.card = null; api.render(); };
    h.do.draw = (k) => { ui.card = { kind: k, text: D.drawCard(k, spice) }; api.render(); };
    const root = shell(screen, 'tod', body);
    root.querySelector('[data-todwho]')?.addEventListener('change', (e) => { ui.todWho = e.target.value; api.render(); });
    root.querySelector('[data-todother]')?.addEventListener('change', (e) => { ui.todWho = e.target.value; });
    root.querySelector('[data-todtext]')?.addEventListener('input', (e) => { if (ui.card) ui.card.text = e.target.value; });
    h.do.send = () => { const to = ui.todWho || who; act(api, () => { D.sendTod(to, ui.card.kind, spice, ui.card.text); ui.card = null; }, `Sent to ${to}`, 'fa-paper-plane'); };
    return root;
}

// ---------- Virtual Pet ----------
function renderPet(screen, api, h) {
    const g = D.dpStore(); const s = D.dpState();
    if (!g.pet) {
        const sel = ui.petPick || 'bunny';
        const p = D.PETS.find((x) => x.id === sel);
        const body = `<div class="dp-sub dp-center">Choose your spooky pet</div><div class="dp-petgrid">${D.PETS.map((x) => `<button type="button" class="${x.id === sel ? 'on' : ''}" data-do="pickpet" data-arg="${x.id}">${petSvg(x.id, 64)}<small>${esc(x.name)}</small></button>`).join('')}</div>
            <form class="dp-card dp-form dp-adopt" data-form="adopt">${petSvg(sel, 110)}<b>${esc(p.name)}</b><small>${esc(p.blurb)}</small><input name="name" placeholder="Name your ${esc(p.name.toLowerCase())}" maxlength="24"><button class="dp-btn dp-primary dp-wide">${ic('fa-heart')} Adopt</button></form>`;
        h.do.pickpet = (id) => { ui.petPick = id; api.render(); };
        h.form.adopt = (d) => act(api, () => D.adoptPet(sel, d.name), 'Welcome home!', 'fa-paw');
        return shell(screen, 'pet', body);
    }
    const pet = g.pet; const st = D.petStats(pet); const kind = D.PETS.find((x) => x.id === pet.kind);
    const news = s.petNews.filter((x) => x.index >= (pet.bornLen || 0)).slice(-3).reverse();
    const body = `<div class="dp-pethome dp-mood-${st.mood}"><div class="dp-petstage">${petSvg(pet.kind, 150)}</div><h2>${esc(pet.name)}</h2><small>${esc(kind.name)} · Level ${st.level} · ${cap(st.mood)}</small>${ui.petLine ? `<p class="dp-petline">${esc(ui.petLine)}</p>` : ''}</div>
        <div class="dp-card">${meter('Hunger', st.hunger, '#f59e0b')}${meter('Happy', st.fun, '#f472b6')}${meter('Spooky', st.spook, '#a78bfa')}</div>
        <div class="dp-petbtns"><button type="button" data-do="care" data-arg="feed">${ic('fa-bowl-food')}<span>Feed</span></button><button type="button" data-do="care" data-arg="play">${ic('fa-hand')}<span>Pet</span></button><button type="button" data-do="care" data-arg="walk">${ic('fa-moon')}<span>Night walk</span></button></div>
        ${pet.gifts?.length ? `<div class="dp-sub">Gifts ${esc(pet.name)} found</div><div class="dp-chips">${pet.gifts.map((x) => `<span class="dp-chipbtn">${ic('fa-gift')} ${esc(x)}</span>`).join('')}</div>` : ''}
        ${news.map((n) => `<div class="dp-card dp-news">${ic('fa-paw')} ${esc(n.note)}</div>`).join('')}
        <form class="dp-form dp-inline" data-form="rename"><input name="name" placeholder="Rename ${esc(pet.name)}" maxlength="24"><button class="dp-btn">Rename</button></form>
        ${btn('Say goodbye', 'release', '', 'dp-danger dp-wide')}`;
    h.do.care = (a) => { ui.petLine = D.petCare(a); api.changed(); const el = screen.querySelector('.dp-pet-svg'); el?.classList.add('dp-bounce'); };
    h.form.rename = (d) => act(api, () => D.renamePet(d.name), 'Renamed', 'fa-pen');
    h.do.release = (_, el) => { if (el.dataset.sure) { ui.petLine = ''; act(api, () => D.releasePet()); } else { el.dataset.sure = '1'; el.textContent = 'Tap again to say goodbye'; } };
    return shell(screen, 'pet', body);
}

// ---------- Voicemail ----------
function renderVoicemail(screen, api, h) {
    const g = D.dpStore(); const s = D.dpState();
    const list = s.vm.slice().reverse();
    const body = list.length ? `<div class="dp-list">${list.map((v) => { const open = ui.view.voicemail === v.key; const heard = g.vmHeard[v.key];
        return `<div class="dp-card dp-vm ${open ? 'open' : ''}"><button type="button" class="dp-vmhead" data-do="play" data-arg="${esc(v.key)}">${heard ? '' : '<i class="dp-unread"></i>'}<span class="dp-row-main"><b>${esc(v.from)}</b><small>${v.mood ? esc(cap(v.mood)) + ' · ' : ''}0:${String(v.secs).padStart(2, '0')}</small></span>${ic(open ? 'fa-pause' : 'fa-play')}</button>
        ${open ? `<div class="dp-wave">${Array.from({ length: 34 }, (_, i) => `<i style="--d:${(i % 7) * .09}s;--hh:${20 + (D.hash32(v.key + i) % 70)}%"></i>`).join('')}</div><p class="dp-transcript">“${esc(v.text)}”</p><div class="dp-2col">${btn(`${ic('fa-phone')} Call back`, 'call')}${btn(`${ic('fa-comment')} Text`, 'text')}</div>` : ''}</div>`; }).join('')}</div>`
        : empty('fa-voicemail', 'No voicemails', 'When you miss a call in the story, people can leave you a message here.');
    h.do.play = (k) => { ui.view.voicemail = ui.view.voicemail === k ? null : k; D.markHeard(k); api.changed(); };
    h.do.call = () => api.open?.('phone');
    h.do.text = () => api.open?.('list');
    const un = D.vmUnheard(s);
    return shell(screen, 'voicemail', body, { extra: un ? `<span class="dp-badge dp-badge-hd">${un}</span>` : '' });
}

// ---------- Cryptid Map ----------
function renderCryptids(screen, api, h) {
    const g = D.dpStore(); const s = D.dpState();
    const all = [...s.cryptids.map((c) => { const r = D.seeded(c.key); return { id: c.key, creature: c.creature, place: c.place, text: c.note, user: 'from the story', when: 'in the story', cred: 5, story: true, x: 10 + r() * 80, y: 12 + r() * 70 }; }).reverse(), ...g.sightings];
    const sel = all.find((x) => x.id === ui.view.cryptids);
    const ghostIcon = (c) => (/light|ufo|orb/i.test(c) ? 'fa-circle-radiation' : /lake|water|sea|ship/i.test(c) ? 'fa-water' : /moth|bird|wing/i.test(c) ? 'fa-feather' : /foot|squatch|wendigo|skinwalker/i.test(c) ? 'fa-shoe-prints' : 'fa-ghost');
    const body = `<div class="dp-cmap">${all.map((c) => `<button type="button" class="dp-cpin ${c.story ? 'story' : ''} ${c.mine ? 'mine' : ''} ${sel === c ? 'on' : ''}" style="left:${c.x}%;top:${c.y}%" data-do="sel" data-arg="${esc(c.id)}">${ic(ghostIcon(c.creature))}</button>`).join('')}<span class="dp-cme">${ic('fa-location-crosshairs')}</span></div>
        ${sel ? `<div class="dp-card dp-sighting"><b>${ic(ghostIcon(sel.creature))} ${esc(sel.creature)}</b><small>${esc(sel.place)} · ${esc(sel.when || '')} · ${esc(sel.user)}</small><p>${esc(sel.text)}</p><div class="dp-cred">Credibility ${dots(sel.cred)}</div></div>` : ''}
        ${btn(`${spin('scan') || ic('fa-satellite-dish')} Scan the area`, 'scan', '', 'dp-wide dp-primary')}
        <div class="dp-sub">Recent sightings</div><div class="dp-list">${all.length ? all.slice(0, 20).map((c) => `<button type="button" class="dp-rowbtn" data-do="sel" data-arg="${esc(c.id)}">${row(ghostIcon(c.creature), esc(c.creature), `${esc(c.place)}${c.text ? ` · ${esc(c.text.slice(0, 80))}` : ''}`, c.story ? '<span class="dp-pill">REAL?</span>' : '')}</button>`).join('') : empty('fa-ghost', 'All quiet… for now', 'Scan the area to see what people have spotted.')}</div>
        <div class="dp-sub">Report a sighting</div><form class="dp-card dp-form" data-form="post"><input name="creature" list="dp-crypt" placeholder="What did you see?" required><datalist id="dp-crypt">${D.CRYPTIDS.map((c) => `<option value="${c}">`).join('')}</datalist><input name="place" placeholder="Where?"><textarea name="text" rows="2" placeholder="Describe it…"></textarea><button class="dp-btn dp-primary dp-wide">${ic('fa-bullhorn')} Post</button></form>`;
    h.do.sel = (id) => { ui.view.cryptids = ui.view.cryptids === id ? null : id; api.render(); };
    h.do.scan = () => busy(api, 'scan', () => D.scanCryptids());
    h.form.post = (d) => act(api, () => D.postSighting(d.creature, d.place, d.text), 'Sighting posted', 'fa-ghost');
    return shell(screen, 'cryptids', body);
}

// ---------- Dream Journal ----------
function renderDreams(screen, api, h) {
    const g = D.dpStore();
    const d = g.dreams.find((x) => x.id === ui.view.dreams);
    if (d) {
        const body = `<div class="dp-card dp-dream"><small>${esc(cap(d.mood))} · ${D.ago(d)}</small><h2>${esc(d.title)}</h2><p>${esc(d.text)}</p></div>
            ${d.meaning ? `<div class="dp-card dp-meaning"><b>${ic('fa-eye')} What it means</b><p>${esc(d.meaning)}</p>${(d.symbols || []).map((x) => `<div class="dp-line">${ic('fa-star')} ${esc(x)}</div>`).join('')}</div>` : btn(`${spin('dream') || ic('fa-eye')} Interpret this dream`, 'interp', '', 'dp-wide dp-primary')}
            <button type="button" class="dp-toggle ${d.haunt ? 'on' : ''}" data-do="haunt"><span>${ic('fa-ghost')} Let it haunt the story<small>It may come back as an omen or déjà vu.</small></span><i></i></button>
            ${btn(`${ic('fa-trash')} Delete`, 'del', '', 'dp-danger dp-wide')}`;
        h.do.interp = () => busy(api, 'dream', () => D.interpretDream(d.id));
        h.do.haunt = () => act(api, () => D.toggleHaunt(d.id));
        h.do.del = () => act(api, () => { D.deleteDream(d.id); ui.view.dreams = null; });
        return shell(screen, 'dreams', body, { title: 'Dream', back: 'd' });
    }
    const moods = ['strange', 'scary', 'sweet', 'sad', 'lucid', 'spicy', 'prophetic'];
    const body = `<form class="dp-card dp-form" data-form="save"><input name="title" placeholder="Title (optional)"><textarea name="text" rows="4" placeholder="Last night I dreamt…" required></textarea><div class="dp-chips">${moods.map((m, i) => `<label class="dp-chipbtn dp-radio"><input type="radio" name="mood" value="${m}" ${i === 0 ? 'checked' : ''}>${cap(m)}</label>`).join('')}</div>
        <label class="dp-check"><input type="checkbox" name="haunt"> Let it haunt the story (comes back as an omen)</label><button class="dp-btn dp-primary dp-wide">${ic('fa-feather')} Save dream</button></form>
        ${g.dreams.length ? `<div class="dp-list">${g.dreams.map((x) => `<button type="button" class="dp-rowbtn" data-do="open" data-arg="${x.id}">${row(x.haunt ? 'fa-ghost' : 'fa-cloud-moon', esc(x.title), `${esc(cap(x.mood))} · ${D.ago(x)}`, ic('fa-chevron-right'))}</button>`).join('')}</div>` : ''}`;
    h.form.save = (dd) => act(api, () => D.saveDream(dd), 'Dream saved', 'fa-cloud-moon');
    h.do.open = (id) => { ui.view.dreams = id; api.render(); };
    return shell(screen, 'dreams', body);
}

// ---------- Ex Files ----------
function renderExes(screen, api, h) {
    const g = D.dpStore(); const s = D.dpState();
    const v = ui.view.exfiles;
    if (v === 'new' || v?.startsWith?.('edit:')) {
        const ex = v === 'new' ? {} : g.exes.find((x) => x.id === v.slice(5)) || {};
        const body = `<form class="dp-card dp-form" data-form="save"><input name="name" placeholder="Their name" value="${esc(ex.name || '')}" required><div class="dp-2col"><input name="when" placeholder="When (e.g. 2022)" value="${esc(ex.when || '')}"><input name="length" placeholder="How long (e.g. 8 months)" value="${esc(ex.length || '')}"></div>
            <textarea name="ended" rows="2" placeholder="How it ended…">${esc(ex.ended || '')}</textarea><div class="dp-sub">Red flags</div><div class="dp-chips">${D.RED_FLAGS.map((f) => `<label class="dp-chipbtn dp-radio dp-redflag"><input type="checkbox" name="flags" value="${esc(f)}" ${ex.flags?.includes(f) ? 'checked' : ''}>${ic('fa-flag')} ${esc(f)}</label>`).join('')}</div>
            <label>Rating <output>${ex.rating ?? 5}</output>/10<input type="range" name="rating" min="0" max="10" value="${ex.rating ?? 5}"></label>
            <label>Would I go back? <output>${ex.back ?? 0}</output>%<input type="range" name="back" min="0" max="100" step="5" value="${ex.back ?? 0}"></label>
            <textarea name="notes" rows="3" placeholder="Notes, receipts, the tea…">${esc(ex.notes || '')}</textarea><button class="dp-btn dp-primary dp-wide">Save file</button></form>`;
        h.form.save = (d) => act(api, () => { D.saveEx({ ...d, flags: Array.isArray(d.flags) ? d.flags : d.flags ? [d.flags] : [] }, ex.id); ui.view.exfiles = null; }, 'File saved', 'fa-folder');
        return shell(screen, 'exfiles', body, { title: ex.name ? esc(ex.name) : 'New file', back: 'e' });
    }
    const ex = g.exes.find((x) => x.id === v);
    if (ex) {
        const news = s.exNews.filter((x) => D.norm(x.name) === D.norm(ex.name)).reverse();
        const body = `<div class="dp-exfile"><span class="dp-stamp">CLASSIFIED</span><h2>${esc(ex.name)}</h2><small>${[ex.when, ex.length].filter(Boolean).map(esc).join(' · ')}</small><div class="dp-exnums"><span><b>${ex.rating}/10</b>rating</span><span><b>${ex.back}%</b>would go back</span></div>${ex.ended ? `<p><b>How it ended:</b> ${esc(ex.ended)}</p>` : ''}</div>
            ${ex.flags.length ? `<div class="dp-chips">${ex.flags.map((f) => `<span class="dp-flag red">${ic('fa-flag')} ${esc(f)}</span>`).join('')}</div>` : ''}
            ${ex.notes ? `<div class="dp-card"><p>${esc(ex.notes)}</p></div>` : ''}
            ${news.map((n) => `<div class="dp-card dp-news">${ic('fa-bell')} ${esc(n.note)}</div>`).join('')}
            ${ex.tea ? `<div class="dp-card dp-tea"><b>${ic('fa-mug-hot')} The tea</b><p>${esc(ex.tea)}</p></div>` : ''}
            <div class="dp-2col">${btn(`${spin('tea') || ic('fa-mug-hot')} Get the tea`, 'tea', '', 'dp-primary')}${btn(`${ic('fa-pen')} Edit`, 'edit')}</div>${btn(`${ic('fa-trash')} Shred file`, 'del', '', 'dp-danger dp-wide')}`;
        h.do.tea = () => busy(api, 'tea', () => D.exTea(ex.id));
        h.do.edit = () => { ui.view.exfiles = 'edit:' + ex.id; api.render(); };
        h.do.del = (_, el) => { if (el.dataset.sure) { act(api, () => { D.deleteEx(ex.id); ui.view.exfiles = null; }, 'Shredded', 'fa-trash'); } else { el.dataset.sure = '1'; el.textContent = 'Tap again to shred'; } };
        return shell(screen, 'exfiles', body, { title: 'Ex File', back: 'e' });
    }
    const body = `${btn(`${ic('fa-folder-plus')} New ex file`, 'new', '', 'dp-wide dp-primary')}${g.exes.length ? `<div class="dp-folders">${g.exes.map((x) => `<button type="button" class="dp-folder" data-do="open" data-arg="${x.id}"><b>${esc(x.name)}</b><small>${x.flags.length} red flag${x.flags.length === 1 ? '' : 's'} · ${x.rating}/10</small>${s.exNews.some((n) => D.norm(n.name) === D.norm(x.name)) ? '<i class="dp-unread"></i>' : ''}</button>`).join('')}</div>` : empty('fa-heart-crack', 'No files yet', 'Keep receipts on your exes. They might show up in the story…')}
        ${s.exNews.length ? `<div class="dp-sub">Ex alerts</div><div class="dp-list">${s.exNews.slice(-5).reverse().map((n) => row('fa-bell', esc(n.name), esc(n.note))).join('')}</div>` : ''}`;
    h.do.new = () => { ui.view.exfiles = 'new'; api.render(); };
    h.do.open = (id) => { ui.view.exfiles = id; api.render(); };
    return shell(screen, 'exfiles', body);
}

// ---------- Closet ----------
function renderCloset(screen, api, h) {
    const g = D.dpStore(); const items = D.closet();
    if (items.some((x) => x.isNew)) setTimeout(() => { let c = false; for (const x of D.closet()) if (x.isNew && Date.now() - (x.at || 0) > 5000) { delete x.isNew; c = true; } if (c) D.saveDp(); }, 6000);
    if (!ui.sel.size && g.outfit?.items?.length) g.outfit.items.forEach((i) => ui.sel.add(i));
    const body = `${g.outfit ? `<div class="dp-card dp-wearing"><small>${ic('fa-shirt')} Wearing today</small><b>${esc(g.outfit.text)}</b></div>` : ''}
        <div class="dp-fill-row"><button type="button" class="dp-btn dp-fill-closet" data-do="fillcloset" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'fillcloset' ? ic('fa-spinner fa-spin') + ` <span data-fill-msg>${esc(ui.fillMsg || 'Filling your closet…')}</span>` : ic('fa-wand-magic-sparkles') + ' Fill my closet'}</button>
            <button type="button" class="dp-btn dp-reorg" data-do="reorg" ${ui.busy ? 'disabled' : ''} title="The AI moves pieces in the wrong section and takes out anything that is not clothing">${ui.busy === 'reorg' ? ic('fa-spinner fa-spin') + ` <span data-fill-msg>${esc(ui.fillMsg || 'Tidying…')}</span>` : ic('fa-arrows-rotate') + ' Reorganize'}</button>
            <label class="dp-fill-n"><span>Per section</span><select data-fill-n ${ui.busy ? 'disabled' : ''}>${[10, 25, 50].map((x) => `<option value="${x}" ${x === (g.fillPer || 50) ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
        <label class="dp-cl-style dp-cl-style-all"><span>${ic('fa-palette')} Style choices for my whole closet</span><input data-cl-style="_all" maxlength="300" value="${esc(g.closetStyle?._all || '')}" placeholder="e.g. goth, pastel, Y2K, cozy oversized…" autocomplete="off"></label>
        <form class="dp-search" data-form="style"><span>${ic('fa-wand-magic-sparkles')}</span><input name="occ" placeholder="Style me for… date night, funeral, club" autocomplete="off"><button class="dp-btn dp-primary" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'style' ? ic('fa-spinner fa-spin') : 'Style'}</button></form>
        ${ui.styleWhy ? `<div class="dp-card dp-news">${ic('fa-wand-magic-sparkles')} ${esc(ui.styleWhy)}<div class="dp-row-btns">${btn(`${ic('fa-bookmark')} Save this look`, 'savestyled', '', 'dp-small')}</div></div>` : ''}
        ${(() => {
            const open = (ui.clOpen ||= new Set()), saved = D.savedOutfits(), looks = D.lookbooks();
            const head = (key, label, n, extra = '') => `<div class="dp-sub dp-cl-head"><button type="button" class="dp-cl-toggle" data-do="toggleslot" data-arg="${key}" aria-expanded="${open.has(key)}">${ic(open.has(key) ? 'fa-chevron-down' : 'fa-chevron-right')} ${label}${n ? ` · ${n}` : ''}</button>${extra}</div>`;
            const pieces = (arr) => `<div class="dp-of-pieces">${arr.map((p) => `<span><i class="dp-swatch" style="background:${esc(p.color || '#888')}"></i>${esc(p.name)}${p.isNew ? '<em class="dp-new">NEW</em>' : ''}</span>`).join('')}</div>`;
            const byId = Object.fromEntries(items.map((x) => [x.id, x]));
            return head('_saved', `${ic('fa-bookmark')} Saved outfits`, saved.length) + (!open.has('_saved') ? '' : `
                <form class="dp-search dp-of-save" data-form="saveoutfit"><input name="name" maxlength="60" placeholder="Name the picked pieces (${ui.sel.size})… e.g. Date night" autocomplete="off"><button class="dp-btn dp-primary">${ic('fa-bookmark')} Save</button></form>
                ${saved.length ? saved.map((o) => `<div class="dp-card dp-of"><b>${esc(o.name)}</b>${o.note ? `<small>${esc(o.note)}</small>` : ''}${pieces(o.items.map((id, i) => byId[id] ? { name: byId[id].name, color: byId[id].color } : { name: o.names[i] + ' (gone)', color: '#555' }))}<div class="dp-row-btns">${btn(`${ic('fa-shirt')} Wear`, 'wearsaved', o.id, 'dp-small dp-primary')}${btn(`${ic('fa-pen')} Pick`, 'picksaved', o.id, 'dp-small')}${btn(`${ic('fa-trash')}`, 'rmsaved', o.id, 'dp-small')}</div></div>`).join('') : '<div class="dp-empty-s">No saved outfits yet. Pick pieces and tap Save, or save a styled look.</div>'}`)
            + head('_looks', `${ic('fa-book-open')} Look books`, looks.length) + (!open.has('_looks') ? '' : `
                <form class="dp-search" data-form="lookbook"><span>${ic('fa-wand-magic-sparkles')}</span><input name="theme" maxlength="120" placeholder="Theme (optional)… soft girl, rock show, brunch" autocomplete="off"><button class="dp-btn dp-primary" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'looks' ? ic('fa-spinner fa-spin') : 'New looks'}</button></form>
                ${looks.length ? looks.map((l) => `<div class="dp-card dp-of dp-look"><b>${esc(l.title)}</b>${l.vibe ? `<small>${esc(l.vibe)}</small>` : ''}${pieces(l.pieces)}<div class="dp-row-btns">${btn(`${ic('fa-shirt')} Wear`, 'wearlook', l.id, 'dp-small dp-primary')}${btn(`${ic('fa-bookmark')} Save`, 'savelook', l.id, 'dp-small')}${btn(`${ic('fa-trash')}`, 'rmlook', l.id, 'dp-small')}</div></div>`).join('') : '<div class="dp-empty-s">Tap New looks and the AI styles outfits for what is happening in your story. NEW pieces get added to your closet when you wear or save a look.</div>'}`);
        })()}
        <div class="dp-seg dp-cl-mode"><button type="button" class="${D.closetMode() === 'standard' ? 'on' : ''}" data-do="clmode" data-arg="standard">Standard closet</button><button type="button" class="${D.closetMode() === 'custom' ? 'on' : ''}" data-do="clmode" data-arg="custom">${ic('fa-hammer')} Build your own</button></div>
        ${D.closetMode() !== 'custom' ? '' : `<div class="dp-card dp-form dp-cl-build"><b>${ic('fa-hammer')} Your sections</b>${D.customSections().length ? '' : `<small>Make sections the way you want them, like "Work clothes", "Gym" or "Cosplay". Or start from the standard ones and change them.</small>${btn(`${ic('fa-copy')} Start from the standard sections`, 'clcopy', '', 'dp-small')}`}
            <form class="dp-search" data-form="addsection"><input name="name" maxlength="40" placeholder="New section name" required autocomplete="off"><input name="what" maxlength="200" placeholder="What goes in it (helps the AI fill it)" autocomplete="off"><button class="dp-btn dp-primary">${ic('fa-plus')} Add</button></form></div>`}
        ${[...D.slots(), ...(D.closetMode() === 'custom' && items.some((x) => !D.slots().some((sl) => sl[0] === x.slot)) ? [['_other', 'Unsorted', 'fa-box', '', '']] : [])].map(([slot, label0, , fill0]) => { const label = D.slotText(label0), fillLabel = D.slotText(fill0); const list = slot === '_other' ? items.filter((x) => !D.slots().some((sl) => sl[0] === x.slot)) : items.filter((x) => x.slot === slot); const fb = slot === '_other' ? '' : `<button type="button" class="dp-fill-slot" data-do="fillslot" data-arg="${slot}" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'fill:' + slot ? ic('fa-spinner fa-spin') + ' Filling…' : ic('fa-wand-magic-sparkles') + ' ' + fillLabel}</button>`; const open = (ui.clOpen ||= new Set()).has(slot); return `<div class="dp-sub dp-cl-head"><button type="button" class="dp-cl-toggle" data-do="toggleslot" data-arg="${slot}" aria-expanded="${open}">${ic(open ? 'fa-chevron-down' : 'fa-chevron-right')} ${label}${list.length ? ` · ${list.length}` : ''}</button>${fb}</div>` + (!open ? '' : `<div class="dp-row-btns dp-cl-tools">${list.length ? `<button type="button" class="dp-btn dp-small dp-ghost" data-do="clearslot" data-arg="${slot}">${ic('fa-broom')} ${ui.clearSure === slot ? 'Tap again to clear' : 'Clear section'}</button>` : ''}${D.closetMode() === 'custom' && slot !== '_other' ? `<button type="button" class="dp-btn dp-small dp-ghost" data-do="renslot" data-arg="${slot}">${ic('fa-pen')} Rename</button><button type="button" class="dp-btn dp-small dp-ghost" data-do="rmslot" data-arg="${slot}">${ic('fa-trash')} ${ui.rmSure === slot ? 'Tap again to delete' : 'Delete section'}</button>` : ''}</div>`) + (!open || slot === '_other' ? '' : `<label class="dp-cl-style"><span>${ic('fa-palette')} Style choices</span><input data-cl-style="${slot}" maxlength="300" value="${esc(g.closetStyle?.[slot] || '')}" placeholder="e.g. goth, pastel, Y2K, cozy oversized…" autocomplete="off"></label>`) + (!list.length || !open ? '' : `<div class="dp-closet">${list.map((x) => `<div class="dp-cloth-row"><button type="button" class="dp-cloth ${ui.sel.has(x.id) ? 'on' : ''}" data-do="sel" data-arg="${x.id}"><span class="dp-swatch" style="background:${esc(x.color)}"></span><span>${esc(x.name)}${x.isNew ? '<em class="dp-new">NEW</em>' : ''}${x.from ? `<small class="dp-from">${esc(x.from)}</small>` : ''}</span><i data-do="rm" data-arg="${x.id}" title="Remove">${ic('fa-xmark')}</i></button><select class="dp-cl-move" data-cl-move="${x.id}" aria-label="Move ${esc(x.name)} to another section"><option value="" selected disabled>Move</option>${D.slots().filter((sl) => sl[0] !== slot).map((sl) => `<option value="${sl[0]}">${esc(D.slotText(sl[1]))}</option>`).join('')}</select></div>`).join('')}</div>`); }).join('')}
        <div class="dp-stickybar dp-wear-bar">${btn(`${ic('fa-check')} Wear this (${ui.sel.size})`, 'wear', '', 'dp-primary dp-wide')}${btn(`${ic('fa-bookmark')} Save`, 'saveoutfit', '', 'dp-save-of')}</div>
        <div class="dp-sub">Add to closet</div><form class="dp-card dp-form" data-form="add"><input name="name" placeholder="e.g. Black velvet corset" required><div class="dp-2col"><select name="slot">${D.slots().map(([id, n]) => `<option value="${id}">${esc(D.slotText(n))}</option>`).join('')}</select><input type="color" name="color" value="#222222"></div><button class="dp-btn dp-wide">${ic('fa-plus')} Add</button></form>`;
    h.do.sel = (id, el) => {
        if (el.closest('[data-do="rm"]')) return;
        if (ui.sel.has(id)) ui.sel.delete(id);
        else { const items = D.closet(), it = items.find((x) => x.id === id); if (it?.slot === 'scent') for (const x of items) if (x.slot === 'scent') ui.sel.delete(x.id); ui.sel.add(id); }
        api.render();
    };
    h.do.rm = (id) => { ui.sel.delete(id); act(api, () => D.removeCloset(id)); };
    h.do.clmode = (m) => { D.setClosetMode(m); ui.clearSure = ui.rmSure = ''; api.render(); };
    h.do.clcopy = () => act(api, () => D.copyStandardSections(), 'Sections copied: change them however you like', 'fa-copy');
    h.form.addsection = (d) => act(api, () => { D.addSection(d.name, d.what); (ui.clOpen ||= new Set()).add(D.customSections().at(-1).id); }, 'Section added', 'fa-plus');
    h.do.clearslot = (slot) => { if (ui.clearSure !== slot) { ui.clearSure = slot; api.render(); return; } ui.clearSure = ''; const n = D.clearSlot(slot); for (const id of [...ui.sel]) if (!D.closet().some((x) => x.id === id)) ui.sel.delete(id); api.toast(`Cleared ${n} piece${n === 1 ? '' : 's'}`, 'fa-broom'); api.changed(); };
    h.do.rmslot = (slot) => { if (ui.rmSure !== slot) { ui.rmSure = slot; api.render(); return; } ui.rmSure = ''; act(api, () => D.removeSection(slot), 'Section deleted: its pieces are in Unsorted', 'fa-trash'); };
    h.do.renslot = (slot) => { const cur = D.customSections().find((x) => x.id === slot); const name = prompt('Rename section', cur?.name || ''); if (name) act(api, () => D.renameSection(slot, name), 'Renamed', 'fa-pen'); };
    const after = (ids) => { ui.sel = new Set(ids); api.changed(); };
    h.do.saveoutfit = () => act(api, () => D.saveOutfit('', [...ui.sel]), 'Outfit saved', 'fa-bookmark');
    h.form.saveoutfit = (d) => act(api, () => D.saveOutfit(d.name, [...ui.sel]), 'Outfit saved', 'fa-bookmark');
    h.do.savestyled = () => act(api, () => { D.saveOutfit(ui.styleOcc ? `Styled: ${ui.styleOcc}` : 'Styled look', [...ui.sel], ui.styleWhy); ui.styleWhy = ''; (ui.clOpen ||= new Set()).add('_saved'); }, 'Look saved', 'fa-bookmark');
    h.do.wearsaved = (id) => { try { after(D.wearSaved(id)); api.toast('Outfit on. People will notice.', 'fa-shirt'); } catch (e) { api.toast(e.message, 'fa-circle-exclamation'); } };
    h.do.picksaved = (id) => { const o = D.savedOutfits().find((x) => x.id === id); if (o) { ui.sel = new Set(o.items); api.render(); api.toast('Pieces picked. Change them, then Wear or Save.', 'fa-pen'); } };
    h.do.rmsaved = (id) => act(api, () => D.removeOutfit(id));
    h.form.lookbook = (d) => busy(api, 'looks', async () => { const n = await D.generateLookbook(d.theme); api.toast(`${n} new looks`, 'fa-book-open'); });
    h.do.wearlook = (id) => { try { after(D.wearLook(id)); api.toast('Look on. New pieces were added to your closet.', 'fa-shirt'); } catch (e) { api.toast(e.message, 'fa-circle-exclamation'); } };
    h.do.savelook = (id) => act(api, () => D.saveLook(id), 'Look saved to your outfits', 'fa-bookmark');
    h.do.rmlook = (id) => act(api, () => D.removeLook(id));
    h.do.wear = () => act(api, () => D.wearOutfit([...ui.sel]), 'Outfit on. People will notice.', 'fa-shirt');
    h.form.add = (d) => act(api, () => D.addCloset(d.name, d.slot, d.color), 'Added', 'fa-plus');
    h.do.toggleslot = (slot) => { const o = (ui.clOpen ||= new Set()); o.has(slot) ? o.delete(slot) : o.add(slot); api.render(); };
    h.do.fillslot = (slot) => busy(api, 'fill:' + slot, async () => {
        (ui.clOpen ||= new Set()).add(slot);
        const n = await D.fillCloset({ perSlot: g.fillPer || 50, only: slot });
        api.toast(n ? `Added ${n} pieces` : 'That section is already full', 'fa-shirt');
    });
    h.do.reorg = () => busy(api, 'reorg', async () => {
        ui.fillMsg = '';
        const r = await D.reorganizeCloset((m) => { ui.fillMsg = m; const el = document.querySelector('#gp-phone [data-fill-msg]'); if (el) el.textContent = m; });
        api.toast(r.moved || r.removed ? `Moved ${r.moved} piece${r.moved === 1 ? '' : 's'}${r.removed ? `, took out ${r.removed} that weren't clothes` : ''}` : 'Everything is already in the right place', 'fa-arrows-rotate');
    });
    setTimeout(() => document.querySelectorAll('#gp-phone [data-cl-move]').forEach((sel) => { sel.onclick = (e) => e.stopPropagation(); sel.onchange = () => { const it = D.moveCloset(sel.dataset.clMove, sel.value); if (it) { (ui.clOpen ||= new Set()).add(sel.value); api.changed(); api.toast(`Moved to ${D.slotText(D.slots().find((x) => x[0] === sel.value)[1])}`, 'fa-arrow-right'); } }; }), 0);
    h.do.fillcloset = () => busy(api, 'fillcloset', async () => {
        ui.fillMsg = '';
        const n = await D.fillCloset({ perSlot: g.fillPer || 50, onProgress: (m) => { ui.fillMsg = m; const el = document.querySelector('#gp-phone [data-fill-msg]'); if (el) el.textContent = m; } });
        api.toast(n ? `Added ${n} pieces to your closet` : 'Nothing new to add', 'fa-shirt');
    });
    setTimeout(() => document.querySelectorAll('#gp-phone [data-cl-style]').forEach((inp) => { inp.onchange = inp.onblur = () => D.setClosetStyle(inp.dataset.clStyle, inp.value); }), 0);
    setTimeout(() => { const sel = document.querySelector('#gp-phone [data-fill-n]'); if (sel) sel.onchange = () => { g.fillPer = Number(sel.value); D.saveDp(); }; }, 0);
    h.form.style = (d) => busy(api, 'style', async () => { ui.styleOcc = String(d.occ || '').trim().slice(0, 40); const r = await D.styleMe(d.occ); ui.sel = new Set(r.ids); ui.styleWhy = r.why; });
    return shell(screen, 'closet', body);
}

// ---------- Scratch-Offs ----------
function renderScratch(screen, api, h) {
    const g = D.dpStore();
    const t = g.tickets.find((x) => x.id === ui.ticket);
    if (t) {
        const game = D.SCRATCH.find((x) => x.id === t.game);
        const body = `<div class="dp-ticket" style="--tc:${game.color}"><div class="dp-ticket-top"><b>${esc(game.name)}</b><small>Match 3 to win · top prize $${game.top.toLocaleString()}</small></div>
            <div class="dp-scratch-area"><div class="dp-cells">${t.cells.map((c) => `<span>${c}</span>`).join('')}</div>${t.scratched ? '' : '<canvas class="dp-foil"></canvas>'}</div>
            ${t.scratched ? `<div class="dp-result ${t.prize ? 'win' : ''}">${t.prize ? `${ic('fa-sack-dollar')} You won $${t.prize.toLocaleString()}!` : 'No match. Better luck next time.'}</div>` : btn('Reveal all', 'reveal', '', 'dp-wide')}</div>
            ${t.scratched ? `<div class="dp-2col">${btn(`Another (${usd(game.cost)})`, 'buy', game.id, 'dp-primary')}${btn('Back to tickets', 'back')}</div>` : ''}`;
        h.do.reveal = () => { const prize = D.revealTicket(t.id); api.toast(prize ? `Winner! +${fmtMoney(D.local(prize))}` : 'No luck', prize ? 'fa-sack-dollar' : 'fa-face-frown'); api.changed(); };
        h.do.buy = (id) => { const nt = act(api, () => D.buyTicket(id)); if (nt) { ui.ticket = nt.id; api.render(); } };
        const root = shell(screen, 'scratch', body, { title: esc(game.name), back: 't', extra: balanceChip() });
        root.querySelector('[data-do="back"]')?.addEventListener('click', () => { ui.ticket = null; }, true);
        if (!t.scratched) setupFoil(root.querySelector('.dp-foil'), () => h.do.reveal());
        return root;
    }
    const body = `<div class="dp-list">${D.SCRATCH.map((gm) => `<button type="button" class="dp-ticketcard" style="--tc:${gm.color}" data-do="buy" data-arg="${gm.id}"><span class="dp-tsyms">${gm.symbols.slice(0, 3).join(' ')}</span><span class="dp-row-main"><b>${esc(gm.name)}</b><small>Top prize $${gm.top.toLocaleString()}</small></span><b class="dp-tcost">${usd(gm.cost)}</b></button>`).join('')}</div>
        ${g.tickets.length ? `<div class="dp-sub">Your tickets</div><div class="dp-list">${g.tickets.slice(0, 15).map((x) => { const gm = D.SCRATCH.find((y) => y.id === x.game); return `<button type="button" class="dp-rowbtn" data-do="open" data-arg="${x.id}">${row('fa-ticket', esc(gm?.name || ''), x.scratched ? (x.prize ? `Won $${x.prize.toLocaleString()}` : 'No win') : 'Not scratched yet!', x.scratched ? (x.prize ? `<b class="dp-pos">+$${x.prize.toLocaleString()}</b>` : '') : '<span class="dp-pill">NEW</span>')}</button>`; }).join('')}</div>` : ''}
        <p class="dp-hint">Scratch with your finger. Winnings go straight to your bank.</p>`;
    h.do.buy = (id) => { const nt = act(api, () => D.buyTicket(id)); if (nt) { ui.ticket = nt.id; api.render(); } };
    h.do.open = (id) => { ui.ticket = id; api.render(); };
    return shell(screen, 'scratch', body, { extra: balanceChip() });
}
function setupFoil(cv, onDone) {
    if (!cv) return;
    const box = cv.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.max(10, box.width * dpr); cv.height = Math.max(10, box.height * dpr);
    const c = cv.getContext('2d');
    const grd = c.createLinearGradient(0, 0, cv.width, cv.height);
    grd.addColorStop(0, '#b8bcc6'); grd.addColorStop(.5, '#e9ecf2'); grd.addColorStop(1, '#9aa0ad');
    c.fillStyle = grd; c.fillRect(0, 0, cv.width, cv.height);
    c.fillStyle = 'rgba(60,64,78,.55)'; c.font = `700 ${16 * dpr}px sans-serif`; c.textAlign = 'center';
    c.fillText('SCRATCH HERE', cv.width / 2, cv.height / 2 + 6 * dpr);
    c.globalCompositeOperation = 'destination-out';
    let down = false; let n = 0; let done = false;
    const at = (e) => { const r = cv.getBoundingClientRect(); const p = e.touches?.[0] || e; return [(p.clientX - r.left) * dpr, (p.clientY - r.top) * dpr]; };
    const scratch = (e) => {
        if (!down || done) return; e.preventDefault();
        const [x, y] = at(e); c.beginPath(); c.arc(x, y, 18 * dpr, 0, Math.PI * 2); c.fill();
        if (++n % 12 === 0) {
            const px = c.getImageData(0, 0, cv.width, cv.height).data; let clear = 0;
            for (let i = 3; i < px.length; i += 64) if (px[i] === 0) clear++;
            if (clear / (px.length / 64) > .6) { done = true; onDone(); }
        }
    };
    cv.addEventListener('pointerdown', (e) => { down = true; cv.setPointerCapture?.(e.pointerId); scratch(e); });
    cv.addEventListener('pointermove', scratch);
    cv.addEventListener('pointerup', () => { down = false; });
    cv.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
}


// ---------- Netflix ----------
function renderNetflix(screen, api, h) {
    const n = N.nf(); const s = D.dpState();
    N.absorbRecs(s.nf);
    const v = ui.view.netflix || '';
    const poster = (sh, cls = '') => sh ? `<button type="button" class="dp-nf-poster ${cls} ${sh.haunted ? 'haunted' : ''}" style="--h:${sh.hue}" data-do="show" data-arg="${sh.id}"><span class="dp-nf-n">N</span><b>${esc(sh.title)}</b><small>${esc(sh.genre)}</small></button>` : '';
    const rowOf = (title, ids) => (ids?.length ? `<div class="dp-sub">${title}</div><div class="dp-nf-row">${ids.map((id) => poster(N.findShow(id))).join('')}</div>` : '');
    const tabList = [['home', 'Home'], ['list', 'My List', n.list.length || ''], ['profiles', 'Profiles'], ['account', 'Account']];
    h.do.show = (id) => { ui.view.netflix = 'show:' + id; ui.nfSeason = 1; ui.nfRecap = ''; api.render(); };
    h.do.play = (arg) => { const [id, se, ep] = String(arg).split(':'); act(api, () => { N.startWatching(id, Number(se) || 1, Number(ep) || 1); ui.view.netflix = 'now'; }); };
    h.do.now = () => { ui.view.netflix = 'now'; api.render(); };
    h.do.mylist = (id) => act(api, () => N.toggleList(id), (on) => (on ? 'Added to My List' : 'Removed from My List'), 'fa-list');

    // ----- show page -----
    if (v.startsWith('show:')) {
        const sh = N.findShow(v.slice(5));
        if (!sh) { ui.view.netflix = null; return renderNetflix(screen, api, h); }
        const se = Math.min(ui.nfSeason || 1, sh.seasons);
        const w = n.watching?.showId === sh.id ? n.watching : null;
        const lastEp = n.history.find((x) => x.showId === sh.id);
        const eps = Array.from({ length: sh.movie ? 1 : sh.eps }, (_, i) => i + 1);
        const rc = (ep) => n.recaps[`${sh.id}:${se}:${ep}`];
        const body = `<div class="dp-nf-hero ${sh.haunted ? 'haunted' : ''}" style="--h:${sh.hue}"><span class="dp-nf-n">N</span><h2>${esc(sh.title)}</h2></div>
            <div class="dp-nf-meta"><b class="dp-pos">${sh.haunted ? '??% match' : `${sh.match}% match`}</b><span>${sh.year || '????'}</span><span class="dp-nf-mat">${esc(sh.maturity)}</span><span>${sh.movie ? `${sh.mins} min` : `${sh.seasons} season${sh.seasons > 1 ? 's' : ''}`}</span><span>${esc(sh.genre)}</span></div>
            ${sh.haunted ? `<p class="dp-nf-ghost">${ic('fa-eye')} Only you can see this one. It isn't in anyone else's app.</p>` : ''}
            ${sh.recBy ? `<p class="dp-nf-rec">${ic('fa-heart')} Recommended by <b>${esc(sh.recBy)}</b>${sh.recNote ? `: “${esc(sh.recNote)}”` : ''}</p>` : ''}
            <p class="dp-nf-desc">${esc(sh.desc)}</p>
            <div class="dp-2col">${btn(`${ic('fa-play')} ${w ? 'Resume' : lastEp ? `Play S${lastEp.season}:E${lastEp.ep}` : 'Play'}`, w ? 'now' : 'play', `${sh.id}:${lastEp?.season || 1}:${lastEp?.ep || 1}`, 'dp-nf-play dp-wide')}${btn(`${ic(N.inList(sh.id) ? 'fa-check' : 'fa-plus')} My List`, 'mylist', sh.id, 'dp-wide')}</div>
            ${sh.movie ? '' : `${sh.seasons > 1 ? `<div class="dp-chips">${Array.from({ length: sh.seasons }, (_, i) => `<button type="button" class="dp-chipbtn ${se === i + 1 ? 'on' : ''}" data-do="season" data-arg="${i + 1}">Season ${i + 1}</button>`).join('')}</div>` : ''}
            <div class="dp-sub">Episodes</div><div class="dp-list">${eps.map((ep) => `<div class="dp-card dp-nf-ep"><div class="dp-nf-ephead"><span class="dp-nf-thumb" style="--h:${(sh.hue + ep * 23) % 360}">${ep}</span><div><b>${rc(ep) ? esc(rc(ep).title) : `Episode ${ep}`}</b><small>${sh.mins} min${n.history.some((x) => x.showId === sh.id && x.season === se && x.ep === ep) ? ' · watched' : ''}</small></div>
                <button type="button" class="dp-iconbtn" data-do="recap" data-arg="${ep}" title="Recap" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'rc' + ep ? ic('fa-spinner fa-spin') : ic('fa-book-open')}</button><button type="button" class="dp-iconbtn" data-do="play" data-arg="${sh.id}:${se}:${ep}" title="Play">${ic('fa-play')}</button></div>
                ${ui.nfRecap === `${se}:${ep}` && rc(ep) ? `<p class="dp-nf-recap">${esc(rc(ep).text)}${rc(ep).cliff ? `<br><i>${esc(rc(ep).cliff)}</i>` : ''}</p>` : ''}</div>`).join('')}</div>`}`;
        h.do.season = (x) => { ui.nfSeason = Number(x); ui.nfRecap = ''; api.render(); };
        h.do.recap = (ep) => { if (n.recaps[`${sh.id}:${se}:${ep}`]) { ui.nfRecap = ui.nfRecap === `${se}:${ep}` ? '' : `${se}:${ep}`; api.render(); return; } ui.nfRecap = `${se}:${ep}`; busy(api, 'rc' + ep, () => N.recap(sh.id, se, Number(ep))); };
        return shell(screen, 'netflix', body, { title: 'Netflix', back: 'show' });
    }

    // ----- now playing -----
    if (v === 'now') {
        const w = n.watching; const sh = w && N.findShow(w.showId);
        if (!w || !sh) { ui.view.netflix = null; return renderNetflix(screen, api, h); }
        const p = N.progress(w); const left = Math.max(0, Math.round(sh.mins * (100 - p) / 100));
        const adOn = w.ads && p < 3;
        const body = `<div class="dp-nf-screen ${sh.haunted ? 'haunted' : ''}" style="--h:${sh.hue}">${adOn ? `<div class="dp-nf-ad"><span>Ad · 0:15</span><b>Night Owl Diner: pie till 4 AM</b>${btn('Skip ad', 'skipad', '', 'dp-small')}</div>` : `<span class="dp-nf-n big">N</span>`}
                ${!adOn && p < 8 ? btn('Skip Intro', 'skip', '', 'dp-nf-skip dp-small') : ''}</div>
            <h2 class="dp-nf-nowtitle">${esc(sh.title)}</h2><p class="dp-nf-nowsub">${sh.movie ? 'Movie' : `S${w.season}:E${w.ep}`}${n.recaps[`${sh.id}:${w.season}:${w.ep}`] ? ` · ${esc(n.recaps[`${sh.id}:${w.season}:${w.ep}`].title)}` : ''}</p>
            <div class="dp-nf-bar"><i style="width:${p.toFixed(1)}%"></i></div><div class="dp-nf-time"><span>${Math.round(sh.mins * p / 100)} min</span><span>${p >= 100 ? 'Finished' : `${left} min left`}</span></div>
            <div class="dp-controls"><button type="button" data-do="stop" aria-label="Stop">${ic('fa-stop')}</button><button type="button" class="dp-play" data-do="pause" aria-label="Pause">${ic(w.paused ? 'fa-play' : 'fa-pause')}</button>${sh.movie ? '' : `<button type="button" data-do="next" aria-label="Next episode">${ic('fa-forward-step')}</button>`}</div>
            <p class="dp-hint">${w.paused ? 'Paused.' : 'It keeps playing as the story goes on. People nearby can see what\'s on.'}</p>
            <div class="dp-card dp-form">${w.with ? `<div class="dp-nf-with">${ic(w.chill ? 'fa-couch' : 'fa-users')} ${w.chill ? 'Netflix and chill' : 'Watch Party'} with <b>${esc(w.with)}</b></div>` : '<div class="dp-sub">Watch with someone</div>'}
                <input list="dp-people" id="dp-nf-who" placeholder="Who? (pick or type a name)" value="${esc(w.with || '')}" autocomplete="off">${peopleList()}
                <div class="dp-2col">${btn(`${ic('fa-users')} Watch Party`, 'party', '', 'dp-primary dp-wide')}${btn(`${ic('fa-couch')} Netflix and chill`, 'chill', '', 'dp-wide')}</div></div>`;
        const who = () => screen.querySelector('#dp-nf-who')?.value || '';
        h.do.pause = () => act(api, () => N.togglePause());
        h.do.skip = () => act(api, () => N.skipIntro());
        h.do.skipad = () => act(api, () => N.skipAd());
        h.do.next = () => act(api, () => N.nextEpisode(), (r) => (r ? `Next: S${r.season}:E${r.ep}` : 'That was the last episode'), 'fa-forward-step');
        h.do.stop = () => act(api, () => { N.stopWatching(); ui.view.netflix = null; });
        h.do.party = () => act(api, () => N.watchParty(who()), 'Watch Party started', 'fa-users');
        h.do.chill = () => act(api, () => N.netflixAndChill(who()), 'Couch time', 'fa-couch');
        return shell(screen, 'netflix', body, { title: 'Now Playing', back: 'now' });
    }

    // ----- a profile on your account -----
    if (v.startsWith('profile:')) {
        const name = v.slice(8); const pr = n.profiles[D.norm(name)];
        const body = `<div class="dp-nf-prohead"><span class="dp-nf-avatar" style="--h:${D.hash32(name) % 360}">${esc(name.slice(0, 1))}</span><h2>${esc(name)}</h2>${pr?.vibe ? `<p>${esc(pr.vibe)}</p>` : ''}</div>
            ${pr ? `<div class="dp-sub">Continue Watching for ${esc(name)}</div><div class="dp-list">${pr.items.map((x) => row(`<span class="dp-nf-thumb" style="--h:${D.hash32(x.title) % 360}">N</span>`, esc(x.title), `${esc(x.genre)}${x.progress ? ` · ${esc(x.progress)}` : ''}${x.when ? ` · ${esc(x.when)}` : ''}${x.note ? `<br><i>${esc(x.note)}</i>` : ''}`)).join('')}</div>` : empty('fa-user-secret', `Peek at ${esc(name)}'s profile`, 'See what they\'ve been watching. They won\'t know.')}
            ${btn(`${ui.busy === 'pro' ? ic('fa-spinner fa-spin') : ic('fa-eye')} ${pr ? 'Look again' : 'Open their Continue Watching'}`, 'peek', name, 'dp-primary dp-wide')}`;
        h.do.peek = (nm) => busy(api, 'pro', () => N.snoopProfile(nm));
        return shell(screen, 'netflix', body, { title: 'Profiles', back: 'profile' });
    }

    const cur = tabOf('netflix', 'home');
    let body = '';
    if (cur === 'home') {
        const r = n.rows; const ghost = N.haunted();
        const drama = N.aheadDrama(s.nf.filter((x) => x.type === 'ahead'));
        const w = n.watching; const wsh = w && N.findShow(w.showId);
        body = `${!N.plan() ? `<div class="dp-card dp-nf-noplan">${ic('fa-circle-info')} Pick a plan in <b>Account</b> to start watching. You can browse for free.</div>` : ''}
            <form class="dp-search" data-form="search"><span>${ic('fa-magnifying-glass')}</span><input name="q" placeholder="Shows, movies, moods…" autocomplete="off"><button class="dp-btn dp-primary" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'search' ? ic('fa-spinner fa-spin') : 'Search'}</button></form>
            ${drama ? `<div class="dp-card dp-nf-drama"><b>${ic('fa-triangle-exclamation')} Who's been watching?</b><p><b>${esc(drama.who)}</b> ${esc(drama.note)} on <i>${esc(drama.title)}</i>.</p><div class="dp-2col">${btn('Call them out', 'callout', '', 'dp-primary dp-wide')}${btn('Let it go', 'letgo', '', 'dp-wide')}</div></div>` : ''}
            ${wsh ? `<button type="button" class="dp-card dp-nf-continue" data-do="now"><span class="dp-nf-thumb" style="--h:${wsh.hue}">N</span><span><b>${esc(wsh.title)}</b><small>${wsh.movie ? 'Movie' : `S${w.season}:E${w.ep}`}${w.with ? ` · with ${esc(w.with)}` : ''}</small><span class="dp-nf-bar small"><i style="width:${N.progress(w).toFixed(1)}%"></i></span></span>${ic('fa-play')}</button>` : ''}
            ${ghost ? `<div class="dp-sub dp-nf-ghostlabel">Recommended for you</div><button type="button" class="dp-card dp-nf-haunt" data-do="show" data-arg="${ghost.id}"><span class="dp-nf-n">N</span><span><b>${esc(ghost.title)}</b><small>${esc(ghost.desc)}</small></span></button>` : ''}
            ${n.searches.map((x) => rowOf(`Results for “${esc(x.query)}”`, x.ids)).join('')}
            ${r.trending?.length ? `${rowOf(`Trending in ${esc(r.town || 'your town')}`, r.trending)}${rowOf(r.because ? `Because you watched ${esc(r.because)}` : 'Picked for you', r.becauseIds)}
                ${N.isMidnight() ? rowOf(`${ic('fa-moon')} Midnight picks`, r.midnight) : `<div class="dp-card dp-nf-locked">${ic('fa-moon')} <b>Midnight picks</b><small>This row only shows up after midnight.</small></div>`}
                ${btn(`${ui.busy === 'home' ? ic('fa-spinner fa-spin') : ic('fa-rotate')} New shows`, 'load', '', 'dp-wide')}`
            : empty('fa-film', 'What are we watching?', 'Shows from your story\'s world, made up just for you.', btn(`${ui.busy === 'home' ? ic('fa-spinner fa-spin') : ic('fa-wand-magic-sparkles')} Load shows`, 'load', '', 'dp-primary'))}`;
        h.do.load = () => busy(api, 'home', () => N.loadHome());
        h.form.search = (d) => busy(api, 'search', () => N.searchShows(d.q));
        h.do.callout = () => act(api, () => N.settleDrama(drama, true), `Called out ${drama.who}`, 'fa-bullhorn');
        h.do.letgo = () => act(api, () => N.settleDrama(drama, false));
    } else if (cur === 'list') {
        const shows = n.list.map(N.findShow).filter(Boolean);
        body = shows.length ? `<div class="dp-nf-grid">${shows.map((x) => poster(x)).join('')}</div>
            ${shows.some((x) => x.recBy) ? `<div class="dp-sub">From friends</div><div class="dp-list">${shows.filter((x) => x.recBy).map((x) => row('fa-heart', esc(x.title), `${esc(x.recBy)}${x.recNote ? `: “${esc(x.recNote)}”` : ''}`)).join('')}</div>` : ''}`
            : empty('fa-list', 'Your list is empty', 'Tap + My List on any show. Shows people recommend in the story land here too.');
    } else if (cur === 'profiles') {
        const ps = N.profiles();
        body = `<h3 class="dp-nf-who">Who's watching?</h3><div class="dp-nf-profiles"><div class="dp-nf-prof"><span class="dp-nf-avatar me">${esc(D.storyName().slice(0, 1))}</span><b>${esc(D.storyName())}</b></div>
            ${ps.map((p) => `<button type="button" class="dp-nf-prof ${p.kicked ? 'kicked' : ''}" data-do="profile" data-arg="${esc(p.name)}"><span class="dp-nf-avatar" style="--h:${p.hue}">${esc(p.name.slice(0, 1))}</span><b>${esc(p.name)}</b>${p.kicked ? '<small>kicked off</small>' : ''}</button>`).join('')}</div>
            ${ps.length ? '<p class="dp-hint">Tap a profile to see their Continue Watching.</p>' : empty('fa-user-group', 'Just you so far', 'People you text show up here as profiles on your account.')}`;
        h.do.profile = (nm) => { ui.view.netflix = 'profile:' + nm; api.render(); };
    } else {
        const pl = N.plan(); const st = N.stats(); const ps = N.profiles();
        body = `<div class="dp-sub">Your plan</div><div class="dp-list">${N.PLANS.map((p) => `<button type="button" class="dp-card dp-nf-plan ${pl?.id === p.id ? 'on' : ''}" data-do="plan" data-arg="${p.id}"><span><b>${p.name}</b><small>${p.note}</small></span><b>${usd(p.price)}<small>/mo</small></b>${pl?.id === p.id ? ic('fa-circle-check') : ''}</button>`).join('')}</div>
            <p class="dp-hint">${pl ? `Billed monthly from your Bank. It shows up there as a monthly bill.` : 'Pick a plan to start watching. The first month is charged now.'}</p>
            ${pl ? btn('Cancel membership', 'cancel', '', 'dp-danger dp-wide') : ''}
            <div class="dp-sub">Your watching</div><div class="dp-card dp-nf-stats"><div><b>${st.hours}</b><small>hours this week</small></div><div><b>${st.episodes}</b><small>plays this week</small></div><div><b>${esc(st.topGenre || '—')}</b><small>top genre</small></div></div>
            ${st.most ? `<div class="dp-card">${row('fa-trophy', esc(st.most), `Most watched · ${st.count} play${st.count > 1 ? 's' : ''}`, st.rewatched ? '<span class="dp-nf-badge">Most rewatched</span>' : '')}</div>` : ''}
            <div class="dp-sub">Who has your password</div>${ps.length ? `<div class="dp-list">${ps.map((p) => row(`<span class="dp-nf-avatar small" style="--h:${p.hue}">${esc(p.name.slice(0, 1))}</span>`, esc(p.name), p.kicked ? 'Kicked off' : 'Watching on your account', btn(p.kicked ? 'Let back on' : 'Kick off', p.kicked ? 'unkick' : 'kick', p.name, p.kicked ? 'dp-small' : 'dp-small dp-danger'))).join('')}</div>` : '<p class="dp-hint">Nobody else yet.</p>'}`;
        h.do.plan = (id) => act(api, () => N.subscribe(id), (p) => `${p.name}: ${usd(p.price)}/mo`, 'fa-film');
        h.do.cancel = () => act(api, () => N.cancelPlan(), 'Membership cancelled', 'fa-film');
        h.do.kick = (nm) => act(api, () => N.kick(nm, true), `${nm} is kicked off`, 'fa-user-slash');
        h.do.unkick = (nm) => act(api, () => N.kick(nm, false), `${nm} is back on`, 'fa-user-check');
    }
    return shell(screen, 'netflix', body, { tabList, cur });
}

// ---------- OBGYN ----------
// '14:30' → '2:30 PM'
const t12 = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '')); return m ? clock12(+m[1], +m[2]) : String(t || ''); };
function renderObgyn(screen, api, h) {
    const o = O.ob(); const s = D.dpState();
    O.absorbObTags(s.ob);
    const t = O.today(); const c = O.cycleInfo(); const p = O.pregnancy(); const b = O.bcStatus();
    const v = ui.view.obgyn || '';
    const cur = tabOf('obgyn', 'today');
    const who = (id) => `<input list="dp-people" id="${id}" placeholder="Who?" autocomplete="off">${peopleList()}`;
    const val = (id) => screen.querySelector('#' + id)?.value || '';
    const usFan = (u) => `<div class="dp-us"><div class="dp-us-fan"><span class="dp-us-baby" style="--s:${Math.min(1, .25 + (u.week || 8) / 40)}"></span></div><div class="dp-us-text"><b>${esc(o.doctor.office.toUpperCase())}</b><span>GA ${u.week || '?'}w</span></div></div>`;

    // ----- symptom log for a day -----
    if (v.startsWith('day:')) {
        const d = Number(v.slice(4)); const cur2 = o.symptoms[d] || { list: [], flow: '' };
        const body = `<h3 class="dp-ob-h">${esc(O.fmtLong(d))}</h3><form class="dp-card dp-form" data-form="sym">
            <div class="dp-sub">Flow</div><div class="dp-chips">${O.FLOWS.map((f) => `<label class="dp-chipbtn dp-radio"><input type="radio" name="flow" value="${f}" ${cur2.flow === f ? 'checked' : ''}>${f || 'None'}</label>`).join('')}</div>
            <div class="dp-sub">How you feel</div><div class="dp-chips">${O.SYMPTOMS.map((x) => `<label class="dp-chipbtn dp-radio"><input type="checkbox" name="sym" value="${x}" ${cur2.list.includes(x) ? 'checked' : ''}>${x}</label>`).join('')}</div>
            <textarea name="note" rows="2" placeholder="Notes…">${esc(cur2.note || '')}</textarea><button class="dp-btn dp-primary dp-wide">Save</button></form>
            ${O.dayKind(d) === 'period' ? btn(`${ic('fa-trash')} Remove this period`, 'rmperiod', o.periods.find((x) => d >= x.start && d <= (x.end ?? x.start + 4))?.start ?? '', 'dp-danger dp-wide') : `${btn(`${ic('fa-droplet')} Period started this day`, 'startday', d, 'dp-wide')}`}`;
        h.form.sym = (data) => act(api, () => { O.logSymptoms(d, Array.isArray(data.sym) ? data.sym : data.sym ? [data.sym] : [], data.flow, data.note); ui.view.obgyn = null; }, 'Saved', 'fa-check');
        h.do.startday = (x) => act(api, () => { O.startPeriod(Number(x)); ui.view.obgyn = null; }, 'Period logged', 'fa-droplet');
        h.do.rmperiod = (x) => act(api, () => { O.removePeriod(Number(x)); ui.view.obgyn = null; }, 'Removed', 'fa-trash');
        return shell(screen, 'obgyn', body, { title: 'Log a day', back: 'day' });
    }
    // ----- Customize: your own cycle, pregnancy and doctor details -----
    if (v === 'custom') {
        const cu = o.custom; const last = c.known ? c.last : null; const pr = o.pregnancy;
        const pm = ui.obPregMode || (pr ? 'keep' : 'weeks');
        const opt = (val, cur2, label) => `<option value="${val}" ${String(val) === String(cur2) ? 'selected' : ''}>${label}</option>`;
        const body = `<p class="dp-hint">Set things the way they are in your story. Leave a box on Auto and the app works it out from what you log.</p>
            <form class="dp-card dp-form" data-form="cyc"><div class="dp-sub">${ic('fa-droplet')} Your cycle</div>
                <div class="dp-2col"><label>Last period started<input type="date" name="lastStart" value="${last ? O.dayToIso(last.start) : ''}"></label><label>It ended (optional)<input type="date" name="lastEnd" value="${last?.end != null ? O.dayToIso(last.end) : ''}"></label></div>
                <label>Cycle length<select name="cycleLen">${opt(0, cu.cycleLen, `Auto${c.known && !cu.cycleLen ? ` (${c.len} days)` : ''}`)}${Array.from({ length: 43 }, (_, i) => i + 18).map((n) => opt(n, cu.cycleLen, `${n} days`)).join('')}</select></label>
                <div class="dp-2col"><label>Period lasts<select name="periodLen">${opt(0, cu.periodLen, 'Auto')}${Array.from({ length: 12 }, (_, i) => i + 1).map((n) => opt(n, cu.periodLen, `${n} day${n > 1 ? 's' : ''}`)).join('')}</select></label>
                <label>Ovulation<select name="luteal">${opt(0, cu.luteal, 'Auto (14 days before)')}${Array.from({ length: 11 }, (_, i) => i + 8).map((n) => opt(n, cu.luteal, `${n} days before period`)).join('')}</select></label></div>
                <button class="dp-btn dp-primary dp-wide">Save cycle</button>
                ${c.known ? `<small class="dp-meta">Next period ${esc(O.fmtLong(c.next))} · ovulation ${esc(O.fmtDay(c.ov))} · fertile ${esc(O.fmtDay(c.fertileFrom))}–${esc(O.fmtDay(c.fertileTo))}</small>` : ''}</form>
            <form class="dp-card dp-form" data-form="past"><div class="dp-sub">${ic('fa-clock-rotate-left')} Add an earlier period</div>
                <div class="dp-2col"><label>Started<input type="date" name="start" required></label><label>Ended<input type="date" name="end"></label></div><button class="dp-btn dp-wide">Add to history</button>
                ${o.periods.length ? `<div class="dp-list">${[...o.periods].reverse().slice(0, 8).map((x) => row('fa-droplet', esc(O.fmtLong(x.start)), x.end != null ? `${x.end - x.start + 1} days` : 'no end logged', btn(ic('fa-trash'), 'rmp', x.start, 'dp-small'))).join('')}</div>` : ''}</form>
            <form class="dp-card dp-form" data-form="preg"><div class="dp-sub">${ic('fa-baby')} Pregnancy</div>
                <label class="dp-check"><input type="checkbox" name="pregnant" ${pr ? 'checked' : ''}> I’m pregnant</label>
                <label>Set how far along by<select name="mode" data-pmode>${pr ? opt('keep', pm, `Keep as is (${p.week}w ${p.day}d, due ${O.fmtDay(p.due)})`) : ''}${opt('weeks', pm, 'Weeks and days')}${opt('due', pm, 'Due date')}${opt('lmp', pm, 'First day of last period')}${opt('conceived', pm, 'Conception date')}</select></label>
                <div class="dp-2col" data-pf="weeks" ${pm === 'weeks' ? '' : 'hidden'}><label>Weeks<input type="number" name="weeks" min="0" max="42" value="${p ? p.week : ''}" placeholder="8"></label><label>Days<input type="number" name="days" min="0" max="6" value="${p ? p.day : ''}" placeholder="0"></label></div>
                ${[['due', 'Due date', p?.due], ['lmp', 'First day of last period', p?.lmp], ['conceived', 'Conception date', p ? p.lmp + 14 : null]].map(([k, label, d]) => `<label data-pf="${k}" ${pm === k ? '' : 'hidden'}>${label}<input type="date" name="date_${k}" value="${d != null ? O.dayToIso(d) : ''}"></label>`).join('')}
                <div class="dp-2col"><label>Babies<select name="babies">${opt(1, pr?.babies || 1, 'One')}${opt(2, pr?.babies || 1, 'Twins')}${opt(3, pr?.babies || 1, 'Triplets')}</select></label>
                <label>Sex<select name="sex">${O.SEXES.map(([k, n]) => opt(k, pr?.sex || '', n)).join('')}</select></label></div>
                <div class="dp-2col"><label>Baby’s name<input name="babyName" maxlength="40" value="${esc(pr?.babyName || '')}" placeholder="Not picked yet"></label><label>Bump nickname<input name="nickname" maxlength="40" value="${esc(pr?.nickname || '')}" placeholder="Peanut, Bean…"></label></div>
                <label>Other parent<input name="parent" list="dp-people" value="${esc(pr?.parent || '')}" placeholder="Optional">${peopleList()}</label>
                <button class="dp-btn dp-primary dp-wide">Save pregnancy</button></form>
            <form class="dp-card dp-form" data-form="doc"><div class="dp-sub">${ic('fa-user-doctor')} Your doctor’s office</div>
                <label>Doctor<input name="name" value="${esc(o.doctor.name)}"></label><label>Nurse<input name="nurse" value="${esc(o.doctor.nurse)}"></label><label>Office<input name="office" value="${esc(o.doctor.office)}"></label>
                <button class="dp-btn dp-wide">Save office</button></form>
            ${btn('Put cycle settings back on Auto', 'resetcyc', '', 'dp-wide')}`;
        h.form.cyc = (d) => act(api, () => O.saveCycleSettings(d), 'Cycle saved', 'fa-droplet');
        h.form.past = (d) => act(api, () => O.addPastPeriod(d.start, d.end), 'Added to your history', 'fa-clock-rotate-left');
        h.do.rmp = (x) => act(api, () => O.removePeriod(Number(x)), 'Removed', 'fa-trash');
        h.form.preg = (d) => act(api, () => O.savePregnancySettings({ ...d, date: d['date_' + d.mode] || '', mode: d.mode === 'keep' ? '' : d.mode, pregnant: !!d.pregnant }), (r) => (r ? `Saved: ${r.week} weeks ${r.day} days` : 'Pregnancy tracker off'), 'fa-baby');
        h.form.doc = (d) => act(api, () => O.saveDoctor(d), 'Office saved', 'fa-user-doctor');
        h.do.resetcyc = () => act(api, () => O.resetCycleSettings(), 'Back on Auto', 'fa-rotate');
        const root = shell(screen, 'obgyn', body, { title: 'Customize', back: 'custom' });
        root.querySelector('[data-pmode]')?.addEventListener('change', (e) => { ui.obPregMode = e.target.value; root.querySelectorAll('[data-pf]').forEach((el) => { el.hidden = el.dataset.pf !== e.target.value; }); });
        return root;
    }
    // ----- home pregnancy test -----
    if (v === 'hpt') {
        const left = ui.hptEnd ? Math.max(0, Math.ceil((ui.hptEnd - Date.now()) / 1000)) : 180;
        const res = ui.hptRes;
        const body = `<div class="dp-hpt ${res ? res.result : ''}"><div class="dp-hpt-stick"><span class="dp-hpt-win"><i class="c"></i>${res?.result === 'positive' ? '<i class="t"></i>' : ''}</span></div>
            ${res ? `<h2>${res.result === 'positive' ? 'Positive' : 'Negative'}</h2>${res.line ? `<p>${esc(res.line)}</p>` : ''}` : ui.hptEnd ? `<h2 class="dp-hpt-timer">${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</h2><p>Waiting for the result…</p>` : `<h2>Home pregnancy test</h2><p>Take the test, then wait 3 minutes.</p>`}</div>
            ${res ? `${res.result === 'positive' && !p ? btn(`${ic('fa-baby')} Start the pregnancy tracker`, 'startpreg', '', 'dp-primary dp-wide') : ''}<div class="dp-card dp-form"><div class="dp-sub">Tell someone</div>${who('dp-hpt-who')}${btn(`${ic('fa-paper-plane')} Text them the result`, 'sharehpt', '', 'dp-wide')}</div>${btn('Done', 'hptdone', '', 'dp-wide')}`
            : !ui.hptEnd ? btn(`${ic('fa-hourglass-start')} Take the test`, 'hptgo', '', 'dp-primary dp-wide')
            : left > 0 ? btn('Skip the wait', 'hptskip', '', 'dp-wide')
            : `<div class="dp-sub">Who decides the result?</div>${btn(`${ui.busy === 'hpt' ? ic('fa-spinner fa-spin') : ic('fa-wand-magic-sparkles')} Let the story decide`, 'hptfate', '', 'dp-primary dp-wide')}<div class="dp-2col">${btn('Positive', 'hptpick', 'positive', 'dp-wide')}${btn('Negative', 'hptpick', 'negative', 'dp-wide')}</div>`}`;
        h.do.hptgo = () => { ui.hptEnd = Date.now() + 180e3; api.render(); };
        h.do.hptskip = () => { ui.hptEnd = Date.now() - 1; api.render(); };
        h.do.hptfate = () => busy(api, 'hpt', async () => { ui.hptRes = await O.hptResult('fate'); });
        h.do.hptpick = (r) => busy(api, 'hpt', async () => { ui.hptRes = await O.hptResult(r); });
        h.do.startpreg = () => act(api, () => O.startPregnancy(), (x) => `Tracker started: week ${x.week}`, 'fa-baby');
        h.do.sharehpt = () => act(api, () => O.shareNews(val('dp-hpt-who'), `a photo of their ${res.result} home pregnancy test`), 'Sent', 'fa-paper-plane');
        h.do.hptdone = () => { ui.hptEnd = 0; ui.hptRes = null; ui.view.obgyn = null; api.render(); };
        const root = shell(screen, 'obgyn', body, { title: 'Pregnancy test', back: 'hpt' });
        clearTimeout(ui.hptTimer); if (ui.hptEnd && !res && left > 0) ui.hptTimer = setTimeout(() => { if (ui.view.obgyn === 'hpt' && screen.querySelector('.dp-app-obgyn')) api.render(); }, 1000);
        return root;
    }

    let body = '';
    if (cur === 'today') {
        const alerts = O.obAlerts();
        const ck = o.checks[t] || {};
        const hero = p
            ? `<div class="dp-ob-hero preg"><div class="dp-ob-ring" style="--p:${p.pct}"><b>${p.week}</b><small>weeks</small></div><div><h2>${esc(p.who)} is the size of ${esc(p.fruit)}</h2><p>Week ${p.week}, day ${p.day} · trimester ${p.trimester}<br>Due ${esc(O.fmtLong(p.due))} · ${p.dueIn} days to go</p></div></div>`
            : c.known
                ? `<div class="dp-ob-hero ${c.onPeriod ? 'period' : c.late ? 'late' : c.fertile ? 'fertile' : ''}"><div class="dp-ob-ring" style="--p:${Math.min(100, c.cycleDay / c.len * 100)}"><b>${c.onPeriod ? c.periodDay : c.late ? c.late : Math.max(0, c.dueIn)}</b><small>${c.onPeriod ? 'period day' : c.late ? 'days late' : 'days left'}</small></div><div><h2>${c.onPeriod ? 'On your period' : c.late ? 'Your period is late' : c.fertile ? 'Fertile window' : 'Cycle day ' + c.cycleDay}</h2><p>Next period ${esc(O.fmtDay(c.next))} · ovulation ${esc(O.fmtDay(c.ov))}<br>${c.len}-day cycle</p></div></div>`
                : `<div class="dp-card dp-form"><b>Start tracking</b><p class="dp-hint">When did your last period start?</p><input type="date" id="dp-ob-last" value="${O.dayToIso(t - 7)}">${btn('Save', 'firstperiod', '', 'dp-primary dp-wide')}</div>`;
        body = `${alerts.length ? `<div class="dp-list">${alerts.map((a) => row(a.icon, esc(a.text))).join('')}</div>` : ''}${hero}
            ${!p ? `<div class="dp-2col">${c.known && c.onPeriod && !c.last.end ? btn(`${ic('fa-circle-stop')} Period ended`, 'endperiod', '', 'dp-wide') : btn(`${ic('fa-droplet')} Period started`, 'startperiod', '', 'dp-primary dp-wide')}${btn(`${ic('fa-pen')} Log today`, 'logday', t, 'dp-wide')}</div>` : btn(`${ic('fa-pen')} Log how you feel today`, 'logday', t, 'dp-wide')}
            <div class="dp-sub">Today's check-offs</div><div class="dp-card dp-form dp-ob-checks">
                <button type="button" class="dp-ob-check ${ck.vit ? 'on' : ''}" data-do="vit">${ic(ck.vit ? 'fa-square-check' : 'fa-square')} ${p ? 'Prenatal vitamin' : 'Vitamins'}${O.vitaminStreak() > 1 ? ` <small>${O.vitaminStreak()}-day streak</small>` : ''}</button>
                ${b?.kind === 'pill' ? `<button type="button" class="dp-ob-check ${b.takenToday ? 'on' : ''}" data-do="pill">${ic(b.takenToday ? 'fa-square-check' : 'fa-square')} Birth control pill <small>${esc(t12(o.bc.time))}</small></button>${b.missed ? `<p class="dp-ob-warn">${ic('fa-triangle-exclamation')} Missed ${b.missed} pill${b.missed > 1 ? 's' : ''}</p>` : ''}` : ''}
                ${b && b.kind !== 'pill' && b.dueIn !== undefined ? `<button type="button" class="dp-ob-check ${b.due ? '' : 'on'}" data-do="dose">${ic(b.due ? 'fa-square' : 'fa-square-check')} ${esc(cap(b.kind))} ${b.due ? 'is due' : `· next in ${b.dueIn} days`}</button>` : ''}
                <div class="dp-2col"><input id="dp-ob-weight" placeholder="Weight" value="${esc(ck.weight || '')}" inputmode="decimal"><input id="dp-ob-bp" placeholder="Blood pressure" value="${esc(ck.bp || '')}"></div>${btn('Save', 'savechecks', '', 'dp-small')}</div>
            <div class="dp-sub">Birth control</div><div class="dp-card dp-form"><div class="dp-2col"><select id="dp-ob-bc">${O.BC.map(([id, n]) => `<option value="${id}" ${o.bc.method === id ? 'selected' : ''}>${n}</option>`).join('')}</select><input type="time" id="dp-ob-bctime" value="${esc(o.bc.time || '21:00')}"></div>${btn('Save', 'savebc', '', 'dp-small')}</div>
            <div class="dp-sub">Partner access</div><div class="dp-card"><p class="dp-hint">They can see your ${p ? 'pregnancy' : 'cycle'} updates and may bring them up.</p><div class="dp-chips">${D.people().slice(0, 8).map((n) => `<button type="button" class="dp-chipbtn ${O.partners().includes(n) ? 'on' : ''}" data-do="partner" data-arg="${esc(n)}">${O.partners().includes(n) ? ic('fa-eye') : ic('fa-eye-slash')} ${esc(n)}</button>`).join('') || '<small class="dp-hint">People you text show up here.</small>'}</div></div>`;
        h.do.firstperiod = () => act(api, () => O.startPeriod(O.isoToDay(val('dp-ob-last')) ?? t), 'Tracking started', 'fa-droplet');
        h.do.startperiod = () => act(api, () => O.startPeriod(), 'Period logged', 'fa-droplet');
        h.do.endperiod = () => act(api, () => O.endPeriod(), 'Period ended', 'fa-check');
        h.do.vit = () => act(api, () => O.check(t, { vit: !ck.vit }));
        h.do.pill = () => act(api, () => O.takePill(), 'Pill taken', 'fa-pills');
        h.do.dose = () => act(api, () => O.takePill(), 'Logged', 'fa-check');
        h.do.savechecks = () => act(api, () => O.check(t, { weight: D.str(val('dp-ob-weight'), 12), bp: D.str(val('dp-ob-bp'), 12) }), 'Saved', 'fa-check');
        h.do.savebc = () => act(api, () => O.setBirthControl(val('dp-ob-bc'), val('dp-ob-bctime')), 'Saved', 'fa-check');
        h.do.partner = (n) => act(api, () => O.setPartner(n, !O.partners().includes(n)), (x) => (O.partners().includes(n) ? `${n} can see your updates` : `${n} can't see them anymore`), 'fa-eye');
    } else if (cur === 'cycle') {
        const base = ui.obMonth ?? 0; const now = new Date(t * 864e5); const m0 = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + base, 1));
        const first = Math.floor(m0.getTime() / 864e5); const daysIn = new Date(Date.UTC(m0.getUTCFullYear(), m0.getUTCMonth() + 1, 0)).getUTCDate();
        const cells = []; for (let i = 0; i < m0.getUTCDay(); i++) cells.push('<span></span>');
        for (let i = 0; i < daysIn; i++) { const d = first + i; const k = O.dayKind(d); const has = o.symptoms[d]?.list?.length || o.symptoms[d]?.flow; cells.push(`<button type="button" class="dp-ob-day ${k} ${d === t ? 'today' : ''}" data-do="logday" data-arg="${d}">${i + 1}${has ? '<i></i>' : ''}</button>`); }
        body = `<div class="dp-ob-monthbar"><button type="button" class="dp-iconbtn" data-do="month" data-arg="-1">${ic('fa-chevron-left')}</button><b>${m0.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><button type="button" class="dp-iconbtn" data-do="month" data-arg="1">${ic('fa-chevron-right')}</button></div>
            <div class="dp-card"><div class="dp-ob-cal">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x) => `<small>${x}</small>`).join('')}${cells.join('')}</div>
            <div class="dp-ob-legend"><span class="period">Period</span><span class="predicted">Predicted</span><span class="fertile">Fertile</span><span class="ovulation">Ovulation</span></div></div>
            <p class="dp-hint">Tap a day to log flow and symptoms.</p>
            ${o.periods.length ? `<div class="dp-sub">Past periods</div><div class="dp-list">${[...o.periods].reverse().slice(0, 6).map((x) => row('fa-droplet', esc(O.fmtLong(x.start)), x.end ? `${x.end - x.start + 1} days` : t - x.start < 10 ? 'in progress' : '')).join('')}</div>` : ''}`;
        h.do.month = (dlt) => { ui.obMonth = base + Number(dlt); api.render(); };
    } else if (cur === 'baby') {
        if (!p) {
            body = `<div class="dp-empty">${ic('fa-baby')}<h3>Not tracking a pregnancy</h3><p>Take a home test, or start the tracker if you already know.</p></div>
                ${btn(`${ic('fa-vial')} Take a home pregnancy test`, 'hpt', '', 'dp-primary dp-wide')}${btn(`${ic('fa-baby')} Start the pregnancy tracker`, 'startpreg', '', 'dp-wide')}
                ${o.hpt.length ? `<div class="dp-sub">Past tests</div><div class="dp-list">${o.hpt.slice(0, 5).map((x) => row(x.result === 'positive' ? 'fa-plus' : 'fa-minus', cap(x.result), D.ago(x))).join('')}</div>` : ''}`;
        } else {
            const k = o.kicks; const kOn = k.start && Date.now() - k.start < 2 * 3600e3; const cs = O.contractionStats(); const timing = o.contractions[0] && !o.contractions[0].end;
            const lastUs = o.ultrasounds[0]; const bump = o.bumps.find((x) => x.week === p.week);
            body = `<div class="dp-ob-hero preg"><div class="dp-ob-ring" style="--p:${p.pct}"><b>${p.week}</b><small>weeks</small></div><div><h2>${esc(p.nickname || p.who)}: the size of ${esc(p.fruit)}${p.babies > 1 ? ' each' : ''}</h2><p>Due ${esc(O.fmtLong(p.due))}${p.babies > 1 ? ` · ${p.babies === 2 ? 'Twins' : 'Triplets'}` : ''}${p.sex && p.sex !== 'surprise' ? ` · ${esc(O.SEXES.find((x) => x[0] === p.sex)?.[1] || '')}` : ''}</p></div></div>
                <div class="dp-sub">Ultrasounds</div>${o.ultrasounds.length ? `<div class="dp-us-row">${o.ultrasounds.slice(0, 6).map((u) => `<div class="dp-us-card">${usFan(u)}<small>${esc(u.caption || `Week ${u.week}`)}</small></div>`).join('')}</div>` : '<p class="dp-hint">Ultrasound photos from your visits show up here. Book one in the Portal tab.</p>'}
                <div class="dp-sub">Bump photos</div><div class="dp-form"><input id="dp-ob-bumpcap" class="dp-ob-bumpcap" placeholder="Caption for this week's photo (optional)"></div><div class="dp-bump-row">${o.bumps.slice(0, 8).map((x) => `<div class="dp-bump" style="--w:${x.week}"><span class="dp-bump-fig"></span><b>${x.week}w</b>${x.caption ? `<small>${esc(x.caption)}</small>` : ''}</div>`).join('')}<button type="button" class="dp-bump add" data-do="bump">${ic(bump ? 'fa-rotate' : 'fa-camera')}<small>${bump ? 'Retake' : 'Week ' + p.week}</small></button></div>
                ${p.week >= 20 ? `<div class="dp-sub">Kick counter</div><div class="dp-card dp-ob-kick"><button type="button" class="dp-ob-kickbtn" data-do="kick"><b>${kOn ? k.count : 0}</b><small>tap for each kick</small></button><p class="dp-hint">${kOn ? `Started ${Math.round((Date.now() - k.start) / 60000)} min ago.` : 'Count until you feel 10.'}${k.best ? ` Last time: 10 kicks in ${k.best} min.` : ''}</p>${kOn ? btn('Reset', 'kickreset', '', 'dp-small') : ''}</div>` : ''}
                ${p.week >= 28 ? `<div class="dp-sub">Contraction timer</div><div class="dp-card">${btn(timing ? `${ic('fa-stop')} Stop (contraction over)` : `${ic('fa-play')} Start (contraction began)`, 'contr', '', timing ? 'dp-danger dp-wide' : 'dp-primary dp-wide')}${cs ? `<p class="dp-hint">Average: ${cs.dur}s long, every ${cs.gap} min.${cs.fiveOneOne ? ' <b class="dp-neg">5-1-1: time to call the doctor.</b>' : ''}</p>` : ''}${o.contractions.length ? btn('Clear', 'contrclear', '', 'dp-small') : ''}</div>` : ''}
                <div class="dp-sub">Baby names</div><div class="dp-card dp-form"><div class="dp-chips">${o.names.map((n) => `<span class="dp-chipbtn dp-ob-name ${n.fav ? 'on' : ''}"><button type="button" data-do="fav" data-arg="${n.id}">${ic(n.fav ? 'fa-heart' : 'fa-heart')}</button>${esc(n.name)}${n.from ? ` <small>(${esc(n.from)})</small>` : ''}<button type="button" data-do="rmname" data-arg="${n.id}">${ic('fa-xmark')}</button></span>`).join('') || '<small class="dp-hint">No names yet.</small>'}</div>
                    <div class="dp-2col"><input id="dp-ob-name" placeholder="Add a name"><button type="button" class="dp-btn" data-do="addname">Add</button></div><div class="dp-2col">${who('dp-ob-namewho')}<button type="button" class="dp-btn" data-do="asknames" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'names' ? ic('fa-spinner fa-spin') : 'Ask for ideas'}</button></div>${ui.nameLine ? `<p class="dp-hint">“${esc(ui.nameLine)}”</p>` : ''}</div>
                <div class="dp-sub">Share news</div><div class="dp-card dp-form">${who('dp-ob-sharewho')}<select id="dp-ob-sharewhat"><option value="week">This week's update</option>${lastUs ? '<option value="us">The latest ultrasound photo</option>' : ''}${bump ? '<option value="bump">This week\'s bump photo</option>' : ''}<option value="due">The due date</option></select>${btn(`${ic('fa-paper-plane')} Send`, 'share', '', 'dp-primary dp-wide')}</div>
                ${btn(`${ic('fa-vial')} Take a home test`, 'hpt', '', 'dp-wide')}${btn('Stop tracking this pregnancy', 'endpreg', '', 'dp-danger dp-wide')}`;
            h.do.kick = () => act(api, () => O.kick());
            h.do.kickreset = () => act(api, () => O.resetKicks());
            h.do.contr = () => act(api, () => O.contraction());
            h.do.contrclear = () => act(api, () => O.clearContractions());
            h.do.bump = () => act(api, () => O.bumpPhoto(val('dp-ob-bumpcap')), 'Bump photo saved', 'fa-camera');
            h.do.fav = (id) => act(api, () => O.favName(id));
            h.do.rmname = (id) => act(api, () => O.removeName(id));
            h.do.addname = () => act(api, () => O.addName(val('dp-ob-name')), 'Added', 'fa-heart');
            h.do.asknames = () => busy(api, 'names', async () => { const r = await O.askNames(val('dp-ob-namewho')); ui.nameLine = r.line; });
            h.do.share = () => { const what = { week: `their pregnancy update: ${p.week} weeks, baby is the size of ${p.fruit}`, us: `their latest ultrasound photo (week ${lastUs?.week}${lastUs?.caption ? `: ${lastUs.caption}` : ''})`, bump: `their week ${p.week} bump photo`, due: `their due date: ${O.fmtLong(p.due)}` }[val('dp-ob-sharewhat')]; act(api, () => O.shareNews(val('dp-ob-sharewho'), what), 'Sent', 'fa-paper-plane'); };
            h.do.endpreg = () => { if (window.confirm?.('Stop tracking this pregnancy?') === false) return; act(api, () => O.endPregnancy()); };
        }
        h.do.hpt = () => { ui.view.obgyn = 'hpt'; ui.hptEnd = 0; ui.hptRes = null; api.render(); };
        h.do.startpreg = () => act(api, () => O.startPregnancy(), (x) => `Tracker started: week ${x.week}`, 'fa-baby');
    } else {
        O.markRead();
        const sec = ui.obSec || 'msgs';
        const msgs = o.msgs.slice(-30);
        const upcoming = o.appts.filter((a) => a.status === 'booked');
        const past = o.appts.filter((a) => a.status === 'done').slice(-6).reverse();
        body = `<div class="dp-ob-office">${ic('fa-hospital')} <b>${esc(o.doctor.office)}</b><small>${esc(o.doctor.name)} · ${esc(o.doctor.nurse)}</small></div>
            <div class="dp-chips dp-center">${[['msgs', 'Messages'], ['appts', 'Appointments'], ['results', 'Results'], ['rx', 'Prescriptions']].map(([id, n]) => `<button type="button" class="dp-chipbtn ${sec === id ? 'on' : ''}" data-do="sec" data-arg="${id}">${n}</button>`).join('')}</div>`;
        if (sec === 'msgs') {
            body += `<div class="dp-ob-thread">${msgs.map((m) => `<div class="dp-ob-msg ${m.from === 'me' ? 'me' : ''}">${m.from !== 'me' ? `<b>${esc(m.from)}</b>` : ''}${esc(m.text)}</div>`).join('') || '<p class="dp-hint">Message your doctor or the nurse line. Replies come right back.</p>'}${ui.busy === 'portal' ? `<div class="dp-ob-msg">${ic('fa-ellipsis fa-beat-fade')}</div>` : ''}</div>
                <form class="dp-card dp-form" data-form="portal"><div class="dp-chips"><label class="dp-chipbtn dp-radio"><input type="radio" name="line" value="doctor" ${ui.obLine !== 'nurse' ? 'checked' : ''}>${esc(o.doctor.name)}</label><label class="dp-chipbtn dp-radio"><input type="radio" name="line" value="nurse" ${ui.obLine === 'nurse' ? 'checked' : ''}>Nurse line</label></div><textarea name="text" rows="2" placeholder="Write a message…"></textarea><button class="dp-btn dp-primary dp-wide" ${ui.busy ? 'disabled' : ''}>Send</button></form>`;
            h.form.portal = (d) => { ui.obLine = d.line; busy(api, 'portal', () => O.sendPortal(d.text, d.line)); };
        } else if (sec === 'appts') {
            body += `<form class="dp-card dp-form" data-form="book"><div class="dp-sub">Book a visit</div><select name="type">${O.APPTS.map(([n, cost]) => `<option value="${esc(n)}">${esc(n)} · ${usd(cost)} copay</option>`).join('')}</select><div class="dp-2col"><input type="date" name="date" value="${O.dayToIso(t + 3)}"><input type="time" name="time" value="10:30"></div><button class="dp-btn dp-primary dp-wide">Book</button></form>
                ${upcoming.length ? `<div class="dp-sub">Upcoming</div><div class="dp-list">${upcoming.map((a) => row('fa-calendar-day', esc(a.type), `${esc(O.fmtLong(a.day))} at ${esc(t12(a.time))}`, `${a.day <= t ? btn('Notes', 'notes', a.id, 'dp-small') : ''}${btn('Cancel', 'cancelappt', a.id, 'dp-small dp-danger')}`)).join('')}</div>` : ''}
                ${past.length ? `<div class="dp-sub">After-visit notes</div>${past.map((a) => `<div class="dp-card"><b>${esc(a.type)} · ${esc(O.fmtDay(a.day))}</b><p>${esc(a.notes || 'No notes yet.')}</p>${a.next ? `<small class="dp-meta">Next: ${esc(a.next)}</small>` : ''}</div>`).join('')}` : ''}`;
            h.form.book = (d) => act(api, () => O.book(d.type, d.date, d.time), (a) => `Booked: ${a.type}, ${O.fmtDay(a.day)}`, 'fa-calendar-check');
            h.do.cancelappt = (id) => act(api, () => O.cancelAppt(id), 'Cancelled', 'fa-xmark');
            h.do.notes = (id) => busy(api, 'notes', () => O.visitNotes(id), 'Visit notes posted', 'fa-file-medical');
        } else if (sec === 'results') {
            body += `<form class="dp-card dp-form" data-form="test"><div class="dp-sub">Order a test</div><select name="test">${O.TESTS.map((x) => `<option>${esc(x)}</option>`).join('')}</select><button class="dp-btn dp-primary dp-wide">Order</button></form>
                <div class="dp-list">${o.tests.map((x) => `<div class="dp-card dp-ob-test"><b>${esc(x.test)}</b>${x.status === 'pending' ? `<small>Pending…</small>${O.testReady(x) ? btn(`${ui.busy === 'res' + x.id ? ic('fa-spinner fa-spin') : ic('fa-rotate')} Check the portal`, 'check', x.id, 'dp-small') : '<small class="dp-hint">Results take a little while (a few messages).</small>'}` : `<span class="dp-ob-result ${/positive|abnormal/i.test(x.result) ? 'pos' : ''}">${esc(x.result)}</span>${x.note ? `<p>${esc(x.note)}</p>` : ''}`}</div>`).join('') || '<p class="dp-hint">No results yet.</p>'}</div>
                ${o.ultrasounds.length ? `<div class="dp-sub">Ultrasound photos</div><div class="dp-us-row">${o.ultrasounds.map((u) => `<div class="dp-us-card">${usFan(u)}<small>${esc(u.caption || `Week ${u.week}`)}</small></div>`).join('')}</div>` : ''}`;
            h.form.test = (d) => act(api, () => O.orderTest(d.test), 'Test ordered', 'fa-vial');
            h.do.check = (id) => busy(api, 'res' + id, () => O.checkResult(id), 'Result is in', 'fa-file-medical');
        } else {
            const list = O.rxList();
            body += `<div class="dp-list">${list.map((r) => row('fa-prescription-bottle-medical', esc(r.name), r.status === 'requested' && !O.rxReady(r) ? 'Refill requested' : O.rxReady(r) && r.status !== 'active' ? 'Ready at the pharmacy' : 'Active', O.rxReady(r) && r.status !== 'active' ? btn(`Pick up · ${usd(10)}`, 'pickup', r.id, 'dp-small dp-primary') : r.status === 'requested' ? '' : btn('Refill', 'refill', `${r.id}|${r.name}`, 'dp-small'))).join('') || '<p class="dp-hint">No prescriptions yet.</p>'}</div>
                <form class="dp-card dp-form" data-form="newrx"><input name="name" placeholder="Request a prescription (name)"><button class="dp-btn dp-wide">Request</button></form>`;
            h.do.refill = (x) => { const [id, name] = String(x).split('|'); act(api, () => O.requestRefill(id.startsWith('rx-') ? '' : id, name), 'Refill requested', 'fa-prescription-bottle-medical'); };
            h.do.pickup = (id) => act(api, () => O.pickUp(id), 'Picked up', 'fa-bag-shopping');
            h.form.newrx = (d) => act(api, () => { if (!D.str(d.name)) throw new Error('Type the medicine name.'); O.requestRefill('', d.name); }, 'Requested', 'fa-prescription-bottle-medical');
        }
        h.do.sec = (x) => { ui.obSec = x; api.render(); };
    }
    h.do.logday = (d) => { ui.view.obgyn = 'day:' + d; api.render(); };
    h.do.custom = () => { ui.view.obgyn = 'custom'; ui.obPregMode = null; api.render(); };
    const unread = O.unreadMsgs();
    return shell(screen, 'obgyn', body, { extra: `<button type="button" class="gp-iconbtn" data-do="custom" aria-label="Customize" title="Customize">${ic('fa-sliders')}</button>`, tabList: [['today', 'Today'], ['cycle', 'Cycle'], ['baby', p ? 'Pregnancy' : 'Baby'], ['portal', 'Portal', unread || '']], cur });
}

const RENDER = { snap: renderSnap, door: renderDoor, tarot: renderTarot, couple: renderCouple, wedding: renderWedding, obgyn: renderObgyn, netflix: renderNetflix, stores: renderShop('stores'), food: renderShop('food'), music: renderMusic, findmy: renderFindMy, camera: renderCamera, weather: renderWeather, health: renderHealth,
    burner: renderBurner, snoop: renderSnoop, cash: renderCash, stocks: renderStocks, bets: renderBets, gigs: renderGigs, horoscope: renderHoroscope, tod: renderTod, pet: renderPet,
    voicemail: renderVoicemail, cryptids: renderCryptids, dreams: renderDreams, exfiles: renderExes, closet: renderCloset, scratch: renderScratch };

/** Little red numbers on the home screen icons. */
export function dpBadge(id) {
    try {
        if (id === 'voicemail') return D.vmUnheard();
        if (id === 'cash') { const g = D.dpStore(); return D.dpState().cash.filter((c) => !g.cashDone[c.key]).length; }
        if (id === 'stores' || id === 'food') { const s = D.dpState(); return D.dpStore().orders.filter((o) => (o.mode === 'food') === (id === 'food') && D.orderStatus(o, s) !== 'delivered').length; }
        if (id === 'bets') return D.dpStore().bets.filter((b) => !b.settled).length;
        if (id === 'scratch') return D.dpStore().tickets.filter((t) => !t.scratched).length;
        if (id === 'obgyn') return O.obAlerts().length;
        if (['snap', 'door', 'tarot', 'couple', 'wedding'].includes(id)) return L.lifeBadge(id);
        if (id === 'pet') return 0; // the shared pet app (pet.js) has its own badge
    } catch { /* no chat yet */ }
    return 0;
}

// =====================================================================
// Snapchat, Doorbell, Tarot, Couples, Wedding (logic in life.js)
// =====================================================================
function imgCheck(screen, api) {
    if (ui.canImg === undefined) {
        ui.canImg = null;
        canMakeImages().then((ok) => {
            ui.canImg = ok; if (ui.real === undefined) ui.real = ok;
            const typed = [...screen.querySelectorAll('input:not([type=checkbox]):not([type=radio]), textarea')].some((e) => e.value && e.defaultValue !== e.value);
            if (ok && !typed && screen.querySelector('.dp-app')) api.render();
        });
    }
    return !!ui.canImg;
}
const realBox = (label = 'Make a real photo') => (ui.canImg ? `<label class="dp-check"><input type="checkbox" name="real" ${ui.real !== false ? 'checked' : ''}> ${label}</label>` : '');
const genStatus = (screen) => (t) => { const el = screen.querySelector('.dp-gen-status'); if (el) el.textContent = t; };
const statusLine = () => (ui.busy ? `<div class="dp-gen-status dp-meta dp-center"></div>` : '');
const sendChips = (label = 'Send in Messages') => { const th = L.threads(); return th.length ? `<div class="dp-sub">${label}</div><div class="dp-chips">${th.map((t) => `<button type="button" class="dp-chipbtn" data-do="sendto" data-arg="${esc(t.key)}">${ic('fa-paper-plane')} ${esc(t.name)}</button>`).join('')}</div>` : ''; };
const shot = (image, text, cls = '', hue = 0) => `<div class="dp-shot ${cls}" style="--h:${hue}">${image ? `<img src="${esc(image)}" alt="${esc(text)}">` : `<span>${esc(text)}</span>`}</div>`;
const dayLabel = (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 0 ? `${-n} days ago` : `in ${n} days`);

// ---------- Snapchat ----------
function renderSnap(screen, api, h) {
    const s = L.snap(); imgCheck(screen, api);
    const v = ui.view.snap || ''; const cur = tabOf('snap', 'chats');
    const go = (view) => { ui.view.snap = view; api.render(); };
    h.do.go = go;
    h.do.compose = (to) => go('compose:' + (to || ''));
    if (v.startsWith('open:')) {
        const c = L.openSnap(v.slice(5)); if (!c) { ui.view.snap = null; return renderSnap(screen, api, h); }
        const body = `<div class="dp-snap-view">${shot(c.image, c.scene, 'tall', hash(c.scene))}${c.caption ? `<div class="dp-snap-cap">${esc(c.caption)}</div>` : ''}</div>
            <div class="dp-card"><small class="dp-meta">${c.from === 'me' ? `You → ${esc(c.with)}` : `From ${esc(c.from)}`} · ${D.ago(c)}</small><p>${esc(c.scene)}</p></div>
            ${!c.image && ui.canImg ? btn(`${spin('dev') || ic('fa-wand-magic-sparkles')} Make it a real photo`, 'develop', c.id, 'dp-primary dp-wide') : ''}${statusLine()}
            ${c.from !== 'me' ? btn(`${ic('fa-camera')} Snap back`, 'compose', c.with, 'dp-wide') : ''}`;
        h.do.develop = (id) => busy(api, 'dev', () => L.developSnap(id, genStatus(screen)), 'Photo ready', 'fa-image');
        return shell(screen, 'snap', body, { title: 'Snap', back: 'open' });
    }
    if (v.startsWith('compose:') || v === 'story') {
        const story = v === 'story'; const to = story ? '' : v.slice(8);
        const body = `<form class="dp-form dp-card" data-form="snap">${story ? '' : `<label>Send to<input name="to" list="dp-people" value="${esc(to)}" placeholder="Who gets it?" required></label>`}
            <label>What does the ${story ? 'story' : 'snap'} show?<textarea name="scene" rows="3" placeholder="${story ? 'Getting ready for tonight, outfit check…' : 'Me in bed with messy hair pouting…'}" required></textarea></label>
            <label>Caption<input name="caption" maxlength="80" placeholder="optional"></label>${realBox()}
            <button class="dp-btn dp-primary" ${ui.busy ? 'disabled' : ''}>${spin('send') || ic(story ? 'fa-circle-plus' : 'fa-paper-plane')} ${story ? 'Post to My Story' : 'Send snap'}</button></form>${statusLine()}${peopleList()}`;
        h.form.snap = (d) => { ui.real = !!d.real; busy(api, 'send', async () => {
            if (story) { const st = await L.postStory({ scene: d.scene, caption: d.caption, real: !!d.real, onStatus: genStatus(screen) }); ui.view.snap = 'st:' + st.id; return st; }
            const r = await L.sendSnap(d.to, { scene: d.scene, caption: d.caption, real: !!d.real, onStatus: genStatus(screen) }); ui.view.snap = 'chat:' + d.to; return r;
        }, story ? 'Posted to your story' : (r) => (r ? `${r.from} answered` : 'Delivered… they left you on opened'), story ? 'fa-circle-plus' : 'fa-ghost'); };
        return shell(screen, 'snap', body, { title: story ? 'New story' : 'New snap', back: 'compose' });
    }
    if (v.startsWith('st:')) {
        const st = s.stories.find((x) => x.id === v.slice(3)); if (!st) { ui.view.snap = null; return renderSnap(screen, api, h); }
        const views = [...st.views].sort((a, b) => b.replays - a.replays);
        const body = `${shot(st.image, st.scene, 'tall', hash(st.scene))}${st.caption ? `<div class="dp-snap-cap">${esc(st.caption)}</div>` : ''}
            <div class="dp-sub"><span>${ic('fa-eye')} ${views.length} view${views.length === 1 ? '' : 's'}</span></div>
            ${views.length ? views.map((x) => row('fa-user', esc(x.name), x.reply ? `Replied: “${esc(x.reply)}”` : x.replays ? 'Keeps rewatching 👀' : 'Viewed', x.replays ? `<b class="dp-snap-replay">${ic('fa-rotate-right')} ${x.replays}</b>` : '')).join('') : '<p class="dp-meta dp-center">No views yet.</p>'}
            ${btn(`${ic('fa-trash')} Delete story`, 'delst', st.id, 'dp-danger dp-wide')}`;
        h.do.delst = (id) => act(api, () => { L.deleteStory(id); ui.view.snap = null; }, 'Story deleted', 'fa-trash');
        return shell(screen, 'snap', body, { title: 'My Story', back: 'st' });
    }
    if (v.startsWith('chat:')) {
        const who = v.slice(5); const f = L.friend(who);
        const msgs = s.chats.filter((c) => D.norm(c.with) === D.norm(who));
        for (const m of msgs) if (m.kind === 'chat' && m.from !== 'me' && !m.opened) m.opened = true;
        const bub = (m) => m.kind === 'snap'
            ? `<button type="button" class="dp-snap-bub ${m.from === 'me' ? 'mine' : ''} ${m.opened || m.from === 'me' ? '' : 'new'}" data-do="go" data-arg="open:${m.id}">${ic(m.opened ? 'fa-square' : 'fa-square')} ${m.from === 'me' ? (m.opened ? 'Opened' : 'Delivered') : m.opened ? 'Opened' : 'New Snap · tap to view'}</button>`
            : `<div class="dp-bubble ${m.from === 'me' ? 'mine' : ''}">${m.re ? `<small>${ic('fa-reply')} to your story</small>` : ''}${esc(m.text)}</div>`;
        const st = L.streakState(f);
        const body = `${st === 'dying' ? `<div class="dp-card dp-warn">${ic('fa-hourglass-half')} Your ${f.streak}-day streak ends tonight. Snap each other today!</div>` : ''}
            <div class="dp-bubbles">${msgs.map(bub).join('') || '<p class="dp-meta dp-center">Say hi with a snap.</p>'}${ui.busy === 'chat' ? '<div class="dp-bubble dp-typing"><i></i><i></i><i></i></div>' : ''}</div>
            <form class="dp-compose" data-form="chat"><button type="button" class="dp-iconbtn" data-do="compose" data-arg="${esc(f.name)}" aria-label="Send a snap">${ic('fa-camera')}</button><input name="text" placeholder="Send a chat" autocomplete="off"><button class="dp-iconbtn dp-primary" ${ui.busy ? 'disabled' : ''}>${ic('fa-arrow-up')}</button></form>`;
        h.form.chat = (d) => busy(api, 'chat', () => L.sendSnapText(f.name, d.text), null);
        const root = shell(screen, 'snap', body, { title: `${esc(f.name)} ${L.friendEmoji(f)}`, back: 'chat' });
        root.querySelector('.dp-bubbles')?.lastElementChild?.scrollIntoView?.({ block: 'end' });
        D.saveMetaNow();
        return root;
    }
    let body = '';
    if (cur === 'chats') {
        const names = [...new Set(s.chats.slice().reverse().map((c) => c.with))];
        const dying = L.bestFriends().filter((f) => L.streakState(f) === 'dying');
        body = `${btn(`${ic('fa-camera')} New snap`, 'compose', '', 'dp-primary dp-wide')}
            ${dying.map((f) => `<div class="dp-card dp-warn">${ic('fa-hourglass-half')} Your ${f.streak}-day streak with <b>${esc(f.name)}</b> ends tonight!</div>`).join('')}
            ${names.length ? names.map((n) => { const f = L.friend(n); const last = s.chats.filter((c) => D.norm(c.with) === D.norm(n)).at(-1); const fresh = last.from !== 'me' && !last.opened;
                const sub = last.from === 'me' ? (last.opened ? 'Opened' : 'Delivered') : fresh ? (last.kind === 'snap' ? 'New Snap' : 'New Chat') : 'Received';
                return `<button type="button" class="dp-rowbtn" data-do="go" data-arg="chat:${esc(n)}">${row(`<i class="fa-solid ${last.kind === 'snap' ? 'fa-square' : 'fa-comment'} dp-snap-ic ${fresh ? (last.kind === 'snap' ? 'red' : 'blue') : ''}"></i>`, `${esc(n)} <span class="dp-snap-emo">${L.friendEmoji(f)}</span>`, `${sub} · ${D.ago(last)}`)}</button>`; }).join('')
            : empty('fa-ghost', 'No snaps yet', 'Send someone a snap to start a streak.')}`;
    } else if (cur === 'stories') {
        body = `${btn(`${ic('fa-circle-plus')} Add to My Story`, 'go', 'story', 'dp-primary dp-wide')}
            ${s.stories.length ? `<div class="dp-snap-stories">${s.stories.map((st) => `<button type="button" data-do="go" data-arg="st:${st.id}">${shot(st.image, st.caption || st.scene, '', hash(st.scene))}<small>${ic('fa-eye')} ${st.views.length}${st.views.some((x) => x.replays) ? ` · ${ic('fa-rotate-right')} ${st.views.reduce((a, x) => a + x.replays, 0)}` : ''}</small></button>`).join('')}</div>` : empty('fa-circle-plus', 'Nothing on your story', 'Post a moment and see who watches (and who keeps rewatching).')}`;
    } else {
        const best = L.bestFriends();
        body = `<div class="dp-card"><small class="dp-meta">💛 #1 best friend · 😊 best friend · 🔥 streak (days) · ⌛ ends tonight · 💔 streak lost</small></div>
            ${best.length ? best.map((f, i) => row(`<b>${i + 1}</b>`, `${esc(f.name)} <span class="dp-snap-emo">${L.friendEmoji(f)}</span>`, `${f.score} snaps & chats${f.lost ? ` · lost a ${f.lost}-day streak` : ''}`, btn(ic('fa-camera'), 'compose', f.name, 'dp-small'))).join('') : empty('fa-user-group', 'No best friends yet', 'The people you snap most show up here.')}`;
    }
    return shell(screen, 'snap', body, { title: 'Snapchat', tabList: [['chats', 'Chats', L.unopenedSnaps() || ''], ['stories', 'Stories'], ['friends', 'Best friends']], cur });
}
const hash = (t) => D.hash32(String(t || '')) % 360;

// ---------- Doorbell camera ----------
function renderDoor(screen, api, h) {
    const d = L.door(); imgCheck(screen, api); L.markDoorSeen();
    const v = ui.view.door || ''; const cur = tabOf('door', 'live');
    const feed = (ev) => `<div class="dp-door-feed ${ev?.night ? 'night' : ''} ${ev?.kind === 'creepy' ? 'creepy' : ''}">${ev?.image ? `<img src="${esc(ev.image)}" alt="${esc(ev.scene)}">` : `<span class="dp-door-txt">${esc(ev ? ev.scene : 'Tap “Check camera” to look outside.')}</span>`}
        <b class="dp-door-rec">● ${ev ? 'REC' : 'LIVE'}</b><small class="dp-door-time">${esc(ev?.time || '')}${ev?.night ? ' · NIGHT' : ''}</small></div>`;
    const evPanel = (ev) => {
        const k = L.DOOR_KINDS[ev.kind] || L.DOOR_KINDS.motion;
        let out = `<div class="dp-card">${row(k[0], esc(k[1]) + (ev.who ? ` · ${esc(ev.who)}` : ''), esc(ev.scene), `<small class="dp-meta">${D.ago(ev)}</small>`)}</div>`;
        if (ev.talk?.length) out += `<div class="dp-bubbles">${ev.talk.map((t) => `<div class="dp-bubble ${t.from === 'me' ? 'mine' : ''}">${esc(t.text || '…')}${t.action ? `<small>${esc(t.action)}</small>` : ''}</div>`).join('')}</div>`;
        if (L.canTalk(ev)) out += `<form class="dp-compose" data-form="talk"><input name="text" placeholder="Talk through the door…" autocomplete="off"><button class="dp-iconbtn dp-primary" ${ui.busy ? 'disabled' : ''}>${spin('talk') || ic('fa-microphone')}</button></form>`;
        if (!ev.order) {
            if (ev.image) out += sendChips('Share this clip');
            else if (ui.canImg) out += btn(`${spin('still') || ic('fa-image')} Save a still`, 'still', ev.id, 'dp-wide');
            out += statusLine();
        }
        h.form.talk = (f) => busy(api, 'talk', () => L.talkAtDoor(ev.id, f.text), null);
        h.do.still = (id) => busy(api, 'still', () => L.stillFor(id, genStatus(screen)), 'Still saved', 'fa-image');
        h.do.sendto = (key) => { setSmsAttachment(key, { image: ev.image, description: `Doorbell camera: ${ev.scene}` }); openPhone(key); };
        return out;
    };
    if (v.startsWith('ev:')) {
        const ev = L.visitorLog().find((e) => e.id === v.slice(3)); if (!ev) { ui.view.door = null; return renderDoor(screen, api, h); }
        return shell(screen, 'door', feed(ev) + evPanel(ev), { title: 'Clip', back: 'ev' });
    }
    let body = '';
    if (cur === 'live') {
        const ev = d.events[0];
        body = `${feed(ev)}<form class="dp-form" data-form="check">${realBox('Save a real still')}<button class="dp-btn dp-primary dp-wide" ${ui.busy ? 'disabled' : ''}>${spin('check') || ic('fa-video')} Check camera</button></form>${ui.busy === 'check' ? statusLine() : ''}
            ${ev ? evPanel(ev) : ''}`;
        h.form.check = (f) => { ui.real = !!f.real; busy(api, 'check', () => L.checkCamera({ real: !!f.real, onStatus: genStatus(screen) }), (e) => (e.kind === 'clear' ? 'All clear' : L.DOOR_KINDS[e.kind][1]), 'fa-video'); };
    } else if (cur === 'log') {
        const log = L.visitorLog();
        body = log.length ? log.map((e) => { const k = L.DOOR_KINDS[e.kind] || L.DOOR_KINDS.motion; return `<button type="button" class="dp-rowbtn" data-do="open" data-arg="${e.id}">${row(k[0], esc(e.who || k[1]), esc(e.scene), `<small class="dp-meta">${esc(e.time || '')}</small>`, e.kind === 'creepy' ? 'data-creepy' : '')}</button>`; }).join('')
            : empty('fa-door-closed', 'No visitors yet', 'Rings, motion and package drop-offs show up here.');
        h.do.open = (id) => { ui.view.door = 'ev:' + id; api.render(); };
    } else {
        body = `<div class="dp-sub">Alerts</div>${[['motion', 'Motion', 'Someone walks up'], ['ring', 'Doorbell & knocks', 'Someone rings or knocks'], ['package', 'Packages', 'Deliveries dropped off'], ['creepy', 'Unexplained activity', 'Things the camera can’t explain']]
            .map(([k, t, sub]) => `<button type="button" class="dp-toggle ${d.alerts[k] ? 'on' : ''}" data-do="alert" data-arg="${k}"><span>${esc(t)}<small>${esc(sub)}</small></span><i></i></button>`).join('')}
            ${btn(`${ic('fa-trash')} Clear history`, 'clear', '', 'dp-danger dp-wide')}`;
        h.do.alert = (k) => act(api, () => { d.alerts[k] = !d.alerts[k]; D.saveMetaNow(); });
        h.do.clear = () => act(api, () => { d.events = []; D.saveMetaNow(); }, 'Cleared', 'fa-trash');
    }
    return shell(screen, 'door', body, { title: 'Doorbell', tabList: [['live', 'Live'], ['log', 'Visitors'], ['alerts', 'Alerts']], cur });
}

// ---------- Tarot ----------
const tarotCard = (c, deck, { big = false, arg = '' } = {}) => {
    const info = L.cardInfo(c.name); const art = L.tarot().art[L.artKey(deck, c.name)];
    return `<button type="button" class="dp-tarot-card dp-deck-${deck} ${c.rev ? 'rev' : ''} ${big ? 'big' : ''}" ${arg ? `data-do="card" data-arg="${esc(arg)}"` : 'tabindex="-1"'}>${art ? `<img src="${esc(art)}" alt="${esc(c.name)}">` : `<span class="dp-tc-mark">${esc(info.mark)}</span><i class="fa-solid ${info.icon}"></i><span class="dp-tc-name">${esc(c.name)}</span>`}</button>`;
};
function renderTarot(screen, api, h) {
    const t = L.tarot(); imgCheck(screen, api);
    const v = ui.view.tarot || ''; const cur = tabOf('tarot', 'today');
    h.do.card = (arg) => { ui.view.tarot = 'card:' + arg; api.render(); };
    h.do.read = (id) => { ui.view.tarot = 'read:' + id; api.render(); };
    if (v.startsWith('card:')) {
        const [id, i] = v.slice(5).split('|'); const e = t.journal.find((x) => x.id === id); const c = e?.cards[+i];
        if (!c) { ui.view.tarot = null; return renderTarot(screen, api, h); }
        const has = !!t.art[L.artKey(e.deck, c.name)];
        const body = `<div class="dp-center dp-tarot-one">${tarotCard(c, e.deck, { big: true })}</div><div class="dp-card"><small class="dp-meta">${esc(c.pos)}</small><b>${esc(c.name)}${c.rev ? ' · reversed' : ''}</b><p>${esc(c.meaning)}</p></div>
            ${ui.canImg ? btn(`${spin('art') || ic('fa-wand-magic-sparkles')} ${has ? 'Redraw the card art' : 'Make card art'}`, 'art', '', has ? 'dp-wide' : 'dp-primary dp-wide') : ''}${statusLine()}`;
        h.do.art = () => busy(api, 'art', () => L.cardArt(c.name, e.deck, genStatus(screen)), 'Card art ready', 'fa-image');
        return shell(screen, 'tarot', body, { title: 'Card', back: 'card' });
    }
    if (v.startsWith('read:')) {
        const e = t.journal.find((x) => x.id === v.slice(5)); if (!e) { ui.view.tarot = null; return renderTarot(screen, api, h); }
        const th = e.about ? L.threads().find((x) => D.norm(x.name) === D.norm(e.about)) : null;
        const body = `${e.question ? `<div class="dp-card dp-center"><i>“${esc(e.question)}”</i>${e.answer ? `<b class="dp-tarot-ans">${esc(e.answer)}</b>` : ''}</div>` : ''}
            <div class="dp-tarot-spread n${e.cards.length}">${e.cards.map((c, i) => `<div>${tarotCard(c, e.deck, { arg: `${e.id}|${i}` })}<small>${esc(c.pos)}</small></div>`).join('')}</div>
            <div class="dp-card"><p class="dp-reading">${esc(e.reading)}</p>${e.advice ? `<div class="dp-line">${ic('fa-star')} ${esc(e.advice)}</div>` : ''}</div>
            ${e.cards.map((c) => `<div class="dp-line">${ic(L.cardInfo(c.name).icon)} <span><b>${esc(c.pos)}: ${esc(c.name)}${c.rev ? ' (reversed)' : ''}</b> ${esc(c.meaning)}</span></div>`).join('')}
            <div class="dp-sub">Did it come true?</div><div class="dp-chips"><button type="button" class="dp-chipbtn ${e.cameTrue === true ? 'on' : ''}" data-do="ct" data-arg="1">${ic('fa-check')} It came true</button><button type="button" class="dp-chipbtn ${e.cameTrue === false ? 'on' : ''}" data-do="ct" data-arg="0">${ic('fa-xmark')} It didn’t</button></div>
            ${th ? btn(`${ic('fa-paper-plane')} Send this reading to ${esc(th.name)}`, 'sendto', th.key, 'dp-primary dp-wide') : sendChips('Send this reading to')}
            ${btn(`${ic('fa-trash')} Delete`, 'del', e.id, 'dp-danger dp-wide')}`;
        h.do.ct = (x) => act(api, () => L.setCameTrue(e.id, x === '1'));
        h.do.sendto = (key) => { enqueueSms(key, { text: L.readingAsText(e) }); const art = t.art[L.artKey(e.deck, e.cards[0].name)]; if (art) setSmsAttachment(key, { image: art, description: `Tarot card: ${e.cards[0].name}` }); openPhone(key); api.toast('Ready to send: tap the arrow', 'fa-paper-plane'); };
        h.do.del = (id) => act(api, () => { L.deleteReading(id); ui.view.tarot = null; }, 'Deleted', 'fa-trash');
        return shell(screen, 'tarot', body, { title: e.spread === 'daily' ? 'Card of the day' : L.SPREADS[e.spread]?.[0] || 'Reading', back: 'read' });
    }
    let body = '';
    if (cur === 'today') {
        const dc = L.dailyCard(); const next = L.DECKS.find(([id, , , need]) => need && !t.decks.includes(id));
        const entry = dc && t.journal.find((x) => x.spread === 'daily' && x.cards[0]?.name === dc.name);
        body = `<div class="dp-tarot-streak">${ic('fa-fire')} ${t.streak || 0}-day streak${next ? ` · <small>${esc(next[1])} deck at ${next[3]} days</small>` : ''}</div>
            ${dc ? `<div class="dp-center dp-tarot-one">${tarotCard(dc, dc.deck, { big: true, arg: entry ? `${entry.id}|0` : '' })}</div>
                <div class="dp-card dp-center"><b>${esc(dc.name)}${dc.rev ? ' · reversed' : ''}</b><small class="dp-meta">${esc(dc.meaning)}</small><p class="dp-reading">${esc(dc.reading)}</p>${dc.advice ? `<div class="dp-line dp-center">${ic('fa-star')} ${esc(dc.advice)}</div>` : ''}</div>
                ${entry ? btn(`${ic('fa-paper-plane')} Send or save`, 'read', entry.id, 'dp-wide') : ''}`
            : `<div class="dp-center dp-tarot-one"><button type="button" class="dp-tarot-card back dp-deck-${t.deck} big" data-do="pull">${ic('fa-moon')}</button></div>
                ${btn(`${spin('pull') || ic('fa-hand-sparkles')} Pull today’s card`, 'pull', '', 'dp-primary dp-wide')}`}`;
        h.do.pull = () => busy(api, 'pull', () => L.pullDaily(), (r) => (r.unlocked.length ? `New deck unlocked: ${r.unlocked.join(', ')}!` : 'Your card is here'), 'fa-moon');
    } else if (cur === 'spreads') {
        const sp = ui.spread || 'three';
        body = `<form class="dp-form dp-card" data-form="spread"><div class="dp-chips">${Object.entries(L.SPREADS).map(([k, [name, pos]]) => `<label class="dp-chipbtn dp-radio"><input type="radio" name="kind" value="${k}" ${k === sp ? 'checked' : ''}>${esc(name)} <small>${pos.length}</small></label>`).join('')}</div>
            <label>Your question<input name="question" maxlength="160" placeholder="${sp === 'love' ? 'Will they text me back?' : 'What do I need to know?'}"></label>
            <label>About someone? (optional)<input name="about" list="dp-people" placeholder="A name"></label>
            <button class="dp-btn dp-primary" ${ui.busy ? 'disabled' : ''}>${spin('spread') || ic('fa-wand-sparkles')} Shuffle & read</button></form>${peopleList()}
            ${ui.busy === 'spread' ? `<div class="dp-tarot-shuffle">${'<i></i>'.repeat(5)}</div>` : ''}`;
        h.form.spread = (d) => { ui.spread = d.kind; busy(api, 'spread', async () => { const e = await L.readSpread(d.kind, d.question, d.about); ui.view.tarot = 'read:' + e.id; }, null); };
    } else if (cur === 'journal') {
        body = t.journal.length ? t.journal.map((e) => `<button type="button" class="dp-rowbtn" data-do="read" data-arg="${e.id}">${row(L.cardInfo(e.cards[0]?.name).icon, esc(e.spread === 'daily' ? `Daily: ${e.cards[0].name}` : (e.question || L.SPREADS[e.spread]?.[0] || 'Reading')), `${e.about ? `About ${esc(e.about)} · ` : ''}${D.ago(e)}`, e.cameTrue === true ? '✅' : e.cameTrue === false ? '❌' : '')}</button>`).join('')
            : empty('fa-book-open', 'No readings yet', 'Your pulls and spreads are saved here, so you can see what came true.');
    } else {
        body = `<div class="dp-sub">${t.decks.length} of ${L.DECKS.length} decks</div><div class="dp-tarot-decks">${[...L.DECKS].sort((x, y) => (t.decks.includes(y[0]) - t.decks.includes(x[0]))).map(([id, name, about, need, price]) => { const own = t.decks.includes(id);
            return `<div class="dp-card dp-tarot-deck"><div class="dp-tarot-card dp-deck-${id}"><span class="dp-tc-mark">XVII</span><i class="fa-solid fa-star"></i><span class="dp-tc-name">The Star</span></div>
                <div><b>${esc(name)}</b><small class="dp-meta">${esc(about)}</small>${own ? (t.deck === id ? `<span class="dp-pill">${ic('fa-check')} In use</span>` : btn('Use this deck', 'use', id, 'dp-small')) : `${need ? `<small class="dp-meta">${ic('fa-lock')} Unlocks at a ${need}-day streak</small>` : ''}${btn(`Buy · ${D.money(price)}`, 'buy', id, 'dp-small')}`}</div></div>`; }).join('')}</div>`;
        h.do.use = (id) => act(api, () => L.setDeck(id), 'Deck changed', 'fa-layer-group');
        h.do.buy = (id) => act(api, () => L.buyDeck(id), 'New deck!', 'fa-layer-group');
    }
    return shell(screen, 'tarot', body, { title: 'Tarot', tabList: [['today', 'Today'], ['spreads', 'Spreads'], ['journal', 'Journal'], ['decks', 'Decks']], cur });
}

// ---------- Couples ----------
function renderCouple(screen, api, h) {
    const c = L.couple(); imgCheck(screen, api);
    if (!c.partner && !c.autoTried && !ui.busy) { ui.busy = 'coupleauto'; setTimeout(() => { ui.busy = ''; busy(api, 'coupleauto', async () => { if (await L.autoSetupCouple()) api.toast('Set up from your story', 'fa-heart'); }); }, 0); }
    if (!c.partner || ui.view.couple === 'setup') {
        const body = `${empty('fa-heart', 'Your couples app', 'Just for the two of you: countdowns, love notes, a shared album and a question a day.')}
            ${ui.busy === 'coupleauto' ? `<div class="dp-card dp-news">${ic('fa-spinner fa-spin')} Checking your story to see if you two are already together…</div>` : `<button type="button" class="dp-btn dp-wide dp-fill-couple" data-do="couplefill">${ic('fa-wand-magic-sparkles')} Fill my couples app</button>`}
            <form class="dp-form dp-card" data-form="setup"><label>Your partner<input name="partner" list="dp-people" value="${esc(c.partner || D.charName())}" required></label>
            <label>Together since<input type="date" name="since" value="${esc(c.since || O.dayToIso(O.today()))}"></label><button class="dp-btn dp-primary">${ic('fa-heart')} ${c.partner ? 'Save' : 'Start'}</button></form>${peopleList()}`;
        h.form.setup = (d) => act(api, () => { L.setupCouple(d.partner, d.since); ui.view.couple = null; });
        h.do.couplefill = () => busy(api, 'coupleauto', async () => { if (await L.autoSetupCouple({ force: true })) { ui.view.couple = null; api.toast('Set up from your story', 'fa-heart'); } else api.toast('The story doesn’t say you two are together yet. Fill it in below.', 'fa-heart'); });
        return shell(screen, 'couple', body, c.partner ? { title: 'Edit', back: 'setup' } : {});
    }
    const cur = tabOf('couple', 'us'); const tg = L.together(); const me = D.storyName();
    let body = '';
    if (cur === 'us') {
        const cds = c.countdowns.map((x) => ({ ...x, n: O.isoToDay(x.iso) - O.today() })).sort((a, b) => a.n - b.n);
        body = `<div class="dp-couple-hero"><b>${esc(me)} ${ic('fa-heart')} ${esc(c.partner)}</b><span>${tg ? tg.days : 0}</span><small>days together</small></div>
            ${tg ? `<div class="dp-grid2"><div class="dp-card dp-center"><b>${tg.nextIn === 0 ? '🎉 Today!' : tg.nextIn}</b><small class="dp-meta">${tg.nextIn === 0 ? `${tg.nextYears}-year anniversary` : `days to your ${tg.nextYears}-year anniversary`}</small></div><div class="dp-card dp-center"><b>${tg.monthIn === 0 ? '💗 Today' : tg.monthIn}</b><small class="dp-meta">${tg.monthIn === 0 ? 'monthiversary' : 'days to your monthiversary'}</small></div></div>` : ''}
            <div class="dp-sub">Countdowns</div>${cds.map((x) => row('fa-hourglass-half', esc(x.title), `${O.fmtDay(O.isoToDay(x.iso))} · ${dayLabel(x.n)}`, btn(ic('fa-xmark'), 'rm', 'countdowns|' + x.id, 'dp-small'))).join('')}
            <form class="dp-form dp-row-form" data-form="cd"><input name="title" placeholder="Date night, trip…" required><input type="date" name="iso" required><button class="dp-btn dp-small">${ic('fa-plus')}</button></form>
            <div class="dp-sub">Our timeline</div><div class="dp-timeline">${c.since ? `<div><b>${O.fmtDay(O.isoToDay(c.since))}</b><span>We got together 💞</span></div>` : ''}${c.milestones.map((m) => `<div><b>${O.fmtDay(O.isoToDay(m.iso))}</b><span>${esc(m.title)}</span><button type="button" data-do="rm" data-arg="milestones|${m.id}" aria-label="Remove">${ic('fa-xmark')}</button></div>`).join('')}</div>
            <form class="dp-form dp-row-form" data-form="ms"><input name="title" placeholder="First kiss, moved in…" required><input type="date" name="iso" required><button class="dp-btn dp-small">${ic('fa-plus')}</button></form>
            ${btn(`${ic('fa-pen')} Edit partner or date`, 'setup', '', 'dp-wide')}`;
        h.form.cd = (d) => act(api, () => L.addCountdown(d.title, d.iso), 'Countdown added', 'fa-hourglass-half');
        h.form.ms = (d) => act(api, () => L.addMilestone(d.title, d.iso), 'Added to your timeline', 'fa-heart');
        h.do.setup = () => { ui.view.couple = 'setup'; api.render(); };
    } else if (cur === 'notes') {
        L.markNotesRead(); const tt = L.tapsToday();
        body = `<button type="button" class="dp-couple-tap" data-do="tap">${ic('fa-heart')}<b>Thinking of you</b><small>You ${tt.mine} · ${esc(c.partner)} ${tt.theirs}</small></button>
            <div class="dp-sub">Love notes</div><div class="dp-bubbles">${c.notes.map((n) => `<div class="dp-bubble dp-note ${n.from === 'me' ? 'mine' : ''}">${esc(n.text)}<small>${n.from === 'me' ? 'You' : esc(n.from)} · ${D.ago(n)}</small></div>`).join('') || '<p class="dp-meta dp-center">Leave the first note.</p>'}${ui.busy === 'note' ? '<div class="dp-bubble dp-typing"><i></i><i></i><i></i></div>' : ''}</div>
            <form class="dp-compose" data-form="note"><input name="text" placeholder="Leave a love note…" autocomplete="off"><button class="dp-iconbtn dp-primary" ${ui.busy ? 'disabled' : ''}>${ic('fa-paper-plane')}</button></form>`;
        h.do.tap = () => act(api, () => L.sendTap(), (back) => (back ? `💗 ${c.partner} tapped back` : 'Tap sent 💗'), 'fa-heart');
        h.form.note = (d) => busy(api, 'note', () => L.leaveNote(d.text), null);
    } else if (cur === 'album') {
        const roll = D.dpStore().photos.filter((p) => p.image).slice(0, 12);
        body = `<form class="dp-form dp-card" data-form="album"><label>New photo of you two<input name="scene" placeholder="Us at the beach at sunset…"></label><label>Caption<input name="caption" maxlength="80" placeholder="optional"></label>${realBox()}
            <button class="dp-btn dp-primary" ${ui.busy ? 'disabled' : ''}>${spin('album') || ic('fa-images')} Add to album</button></form>${statusLine()}
            ${roll.length ? `<div class="dp-sub">From your Camera roll</div><div class="dp-chips">${roll.map((p) => `<button type="button" class="dp-roll" data-do="roll" data-arg="${p.id}"><img src="${esc(p.image)}" alt=""></button>`).join('')}</div>` : ''}
            ${c.album.length ? `<div class="dp-album">${c.album.map((a) => `<figure>${shot(a.image, a.caption || a.scene, '', a.hue)}<figcaption>${esc(a.caption || '')}</figcaption></figure>`).join('')}</div>` : ''}
            <div class="dp-sub">Bucket list <span>${c.bucket.filter((b) => b.done).length}/${c.bucket.length}</span></div>
            ${c.bucket.map((b) => `<label class="dp-check dp-bucket ${b.done ? 'done' : ''}"><input type="checkbox" data-bucket="${b.id}" ${b.done ? 'checked' : ''}> <span>${esc(b.text)}${b.doneAt ? ` <small class="dp-meta">· ${O.fmtDay(O.isoToDay(b.doneAt))}</small>` : ''}</span><button type="button" data-do="rm" data-arg="bucket|${b.id}" aria-label="Remove">${ic('fa-xmark')}</button></label>`).join('')}
            <form class="dp-form dp-row-form" data-form="bucket"><input name="text" placeholder="See the northern lights…" required><button class="dp-btn dp-small">${ic('fa-plus')}</button></form>
            ${btn(`${spin('ideas') || ic('fa-lightbulb')} Ideas from ${esc(c.partner)}`, 'ideas', '', 'dp-wide')}`;
        h.form.album = (d) => { ui.real = !!d.real; busy(api, 'album', () => L.addAlbum({ scene: d.scene, caption: d.caption, real: !!d.real, onStatus: genStatus(screen) }), 'Added to your album', 'fa-images'); };
        h.do.roll = (id) => busy(api, 'album', () => L.addAlbum({ photoId: id }), 'Added to your album', 'fa-images');
        h.form.bucket = (d) => act(api, () => L.addBucket(d.text));
        h.do.ideas = () => busy(api, 'ideas', () => L.bucketIdeas(), (n) => `${n} new ideas`, 'fa-lightbulb');
    } else {
        const a = L.todaysAnswer(); const m = L.todaysMood(); const q = c.quiz || {};
        const mo = (k) => L.MOODS.find((x) => x[0] === k) || L.MOODS[1];
        body = `<div class="dp-sub">Today’s question</div><div class="dp-card"><b>${esc(L.todaysQuestion())}</b>
                ${a ? `<div class="dp-line">${ic('fa-user')} <span><b>You:</b> ${esc(a.mine)}</span></div><div class="dp-line">${ic('fa-heart')} <span><b>${esc(c.partner)}:</b> ${esc(a.theirs)}</span></div>${a.reaction ? `<small class="dp-meta">${esc(c.partner)}: “${esc(a.reaction)}”</small>` : ''}`
                : `<form class="dp-form" data-form="ans"><textarea name="text" rows="2" placeholder="Your answer (they see it after they answer too)"></textarea><button class="dp-btn dp-primary" ${ui.busy ? 'disabled' : ''}>${spin('ans') || ic('fa-paper-plane')} Answer</button></form>`}</div>
            <div class="dp-sub">Mood check-in</div>
            ${m ? `<div class="dp-grid2"><div class="dp-card dp-center"><span class="dp-big-emo">${mo(m.mine)[1]}</span><small class="dp-meta">You · ${esc(mo(m.mine)[2])}</small></div><div class="dp-card dp-center"><span class="dp-big-emo">${mo(m.theirs)[1]}</span><small class="dp-meta">${esc(c.partner)} · ${esc(m.why || mo(m.theirs)[2])}</small></div></div>`
                : `<form class="dp-form dp-card" data-form="mood"><div class="dp-chips">${L.MOODS.map(([k, e, t]) => `<label class="dp-chipbtn dp-radio"><input type="radio" name="mood" value="${k}">${e} ${t}</label>`).join('')}</div><input name="note" placeholder="Why? (optional)"><button class="dp-btn dp-primary" ${ui.busy ? 'disabled' : ''}>${spin('mood') || ic('fa-heart-pulse')} Check in</button></form>`}
            <div class="dp-sub">Love languages</div>
            ${q.mine ? `<div class="dp-card">${row('fa-user', `You: ${esc(L.LOVE_LANGS[q.mine])}`, '')}${q.theirs ? row('fa-heart', `${esc(c.partner)}: ${esc(L.LOVE_LANGS[q.theirs])}`, esc(q.why || '')) : btn(`${spin('guess') || ic('fa-wand-sparkles')} Ask ${esc(c.partner)} to take it`, 'guess', '', 'dp-wide')}${btn('Retake the quiz', 'retake', '', 'dp-small')}</div>`
                : `<form class="dp-form dp-card" data-form="quiz">${L.QUIZ.map(([qq, opts], i) => `<b>${esc(qq)}</b><div class="dp-chips">${opts.map(([k, t]) => `<label class="dp-chipbtn dp-radio"><input type="radio" name="q${i}" value="${k}">${esc(t)}</label>`).join('')}</div>`).join('')}<button class="dp-btn dp-primary">See my love language</button></form>`}`;
        h.form.ans = (d) => busy(api, 'ans', () => L.answerQuestion(d.text), null);
        h.form.mood = (d) => busy(api, 'mood', () => L.checkMood(d.mood, d.note), null);
        h.form.quiz = (d) => act(api, () => L.saveQuiz(L.QUIZ.map((_, i) => d['q' + i])), (k) => `Yours: ${L.LOVE_LANGS[k]}`, 'fa-heart');
        h.do.guess = () => busy(api, 'guess', () => L.guessPartnerLanguage(), null);
        h.do.retake = () => act(api, () => { c.quiz = null; D.saveMetaNow(); });
    }
    h.do.rm = (arg) => act(api, () => { const [list, id] = arg.split('|'); L.removeFrom(list, id); });
    const root = shell(screen, 'couple', body, { title: esc(c.partner) + ' 💞', tabList: [['us', 'Us'], ['notes', 'Notes', L.lifeBadge('couple') || ''], ['album', 'Album'], ['daily', 'Daily']], cur });
    root.querySelectorAll('[data-bucket]').forEach((el) => el.addEventListener('change', () => act(api, () => L.toggleBucket(el.dataset.bucket), el.checked ? 'Done! 🎉' : null, 'fa-check')));
    if (cur === 'notes') root.querySelector('.dp-bubbles')?.lastElementChild?.scrollIntoView?.({ block: 'end' });
    return root;
}

// ---------- Wedding planner ----------
function renderWedding(screen, api, h) {
    const w = L.wed();
    if (!w.partner || ui.view.wedding === 'setup') {
        const body = `${empty('fa-ring', 'Plan your wedding', 'Guests, seating, vendors, your wedding party, vows, the registry and the big day itself.')}
            <form class="dp-form dp-card" data-form="setup"><label>Marrying<input name="partner" list="dp-people" value="${esc(w.partner || L.couple().partner || D.charName())}" required></label>
            <label>Wedding date<input type="date" name="date" value="${esc(w.date || O.dayToIso(O.today() + 180))}" required></label>
            <label>Budget (US dollars)<input type="number" name="budget" min="500" step="500" value="${esc(w.budget || 20000)}"></label><button class="dp-btn dp-primary">${ic('fa-ring')} ${w.partner ? 'Save' : 'Start planning'}</button></form>${peopleList()}`;
        h.form.setup = (d) => act(api, () => { L.setupWedding(d.partner, d.date, d.budget); ui.view.wedding = null; });
        return shell(screen, 'wedding', body, w.partner ? { title: 'Edit', back: 'setup' } : { title: 'Wedding' });
    }
    const v = ui.view.wedding || ''; const cur = tabOf('wedding', 'plan'); const n = L.daysToWedding();
    if (v === 'seat') {
        const yes = w.guests.filter((g) => g.rsvp !== 'no'); const warns = L.seatingWarnings();
        const sel = (g) => `<select data-seat="${g.id}"><option value="0">Not seated</option>${Array.from({ length: w.tables }, (_, i) => `<option value="${i + 1}" ${g.table === i + 1 ? 'selected' : ''}>Table ${i + 1}</option>`).join('')}</select>`;
        const body = `<div class="dp-card dp-form"><label>Tables<input type="number" min="1" max="30" value="${w.tables}" data-tables></label></div>
            ${warns.map((x) => `<div class="dp-card dp-warn">${ic('fa-triangle-exclamation')} ${x.table ? `<b>Table ${x.table}:</b> ` : ''}${esc(x.why)}</div>`).join('')}
            ${Array.from({ length: w.tables }, (_, i) => { const at = yes.filter((g) => g.table === i + 1); return `<div class="dp-card dp-table"><b>${ic('fa-circle')} Table ${i + 1} <small class="dp-meta">${at.length} seats</small></b>${at.map((g) => `<div class="dp-seat"><span>${esc(g.name)}${g.plusOne ? ` <small>+ ${esc(g.plusOne)}</small>` : ''}</span>${sel(g)}</div>`).join('') || '<small class="dp-meta">Empty</small>'}</div>`; }).join('')}
            <div class="dp-sub">Not seated yet</div>${yes.filter((g) => !g.table).map((g) => `<div class="dp-seat dp-card"><span>${esc(g.name)}</span>${sel(g)}</div>`).join('') || '<p class="dp-meta dp-center">Everyone has a seat.</p>'}
            ${btn(`${spin('seat') || ic('fa-user-shield')} Check for drama`, 'chk', '', 'dp-primary dp-wide')}`;
        h.do.chk = () => busy(api, 'seat', () => L.checkSeating(), (k) => (k ? `${k} seating problem${k > 1 ? 's' : ''} found` : 'No drama spotted'), 'fa-user-shield');
        const root = shell(screen, 'wedding', body, { title: 'Seating chart', back: 'seat' });
        root.querySelectorAll('[data-seat]').forEach((el) => el.addEventListener('change', () => { L.setTable(el.dataset.seat, el.value); api.render(); }));
        root.querySelector('[data-tables]')?.addEventListener('change', (e) => { L.setTables(e.target.value); api.render(); });
        return root;
    }
    let body = '';
    if (cur === 'plan') {
        const sp = L.spent(); const cm = L.committed(); const tasks = [...w.tasks].sort((a, b) => a.before === b.before ? 0 : b.before - a.before);
        body = `<div class="dp-wed-hero"><small>${esc(D.storyName())} & ${esc(w.partner)}</small><b>${n > 0 ? n : n === 0 ? 'Today!' : 'Married'}</b><span>${n > 0 ? `days to go · ${O.fmtLong(O.isoToDay(w.date))}` : O.fmtLong(O.isoToDay(w.date))}</span></div>
            <div class="dp-card">${meter('Budget', Math.min(100, (cm / w.budget) * 100), cm > w.budget ? '#f87171' : '#e8b4c8')}<small class="dp-meta">${D.money(cm)} booked of ${D.money(w.budget)} · ${D.money(sp)} paid so far</small></div>
            <div class="dp-sub">Checklist <span>${w.tasks.filter((t) => t.done).length}/${w.tasks.length}</span></div>
            ${tasks.map((t) => { const due = L.taskDue(t); const late = !t.done && due !== null && due < O.today(); return `<label class="dp-check dp-bucket ${t.done ? 'done' : ''}"><input type="checkbox" data-task="${t.id}" ${t.done ? 'checked' : ''}> <span>${esc(t.t)} <small class="dp-meta ${late ? 'dp-late' : ''}">${due === null ? '' : late ? `overdue · was ${O.fmtDay(due)}` : `by ${O.fmtDay(due)}`}</small></span></label>`; }).join('')}
            <form class="dp-form dp-row-form" data-form="task"><input name="t" placeholder="Add a task…" required><button class="dp-btn dp-small">${ic('fa-plus')}</button></form>
            ${btn(`${ic('fa-pen')} Edit date, partner or budget`, 'setup', '', 'dp-wide')}`;
        h.form.task = (d) => act(api, () => L.addTask(d.t));
        h.do.setup = () => { ui.view.wedding = 'setup'; api.render(); };
    } else if (cur === 'guests') {
        const c = { yes: 0, no: 0, pending: 0 }; let heads = 0; for (const g of w.guests) { c[g.rsvp]++; if (g.rsvp === 'yes') heads += g.plusOne ? 2 : 1; }
        body = `<div class="dp-grid3"><div class="dp-card dp-center"><b>${c.yes}</b><small class="dp-meta">coming (${heads})</small></div><div class="dp-card dp-center"><b>${c.no}</b><small class="dp-meta">can’t come</small></div><div class="dp-card dp-center"><b>${c.pending}</b><small class="dp-meta">waiting</small></div></div>
            <form class="dp-form dp-row-form" data-form="guest"><input name="name" list="dp-people" placeholder="Guest name" required><select name="side"><option value="both">Both</option><option value="mine">Yours</option><option value="theirs">${esc(w.partner)}’s</option></select><button class="dp-btn dp-small">${ic('fa-plus')}</button></form>${peopleList()}
            <div class="dp-grid2">${btn(`${spin('inv') || ic('fa-envelope')} Send invites`, 'invite', '', 'dp-primary')}${btn(`${ic('fa-chair')} Seating chart`, 'seat')}</div>
            ${w.guests.map((g) => row(g.rsvp === 'yes' ? 'fa-circle-check' : g.rsvp === 'no' ? 'fa-circle-xmark' : 'fa-clock', `${esc(g.name)}${g.plusOne ? ` <small>+ ${esc(g.plusOne)}</small>` : ''}`, g.note ? `“${esc(g.note)}”` : g.invited ? 'Invited · waiting' : 'Not invited yet', btn(ic('fa-xmark'), 'rmg', g.id, 'dp-small'), `data-rsvp="${g.rsvp}"`)).join('') || '<p class="dp-meta dp-center">Add people from your story.</p>'}`;
        h.form.guest = (d) => act(api, () => L.addGuest(d.name, d.side));
        h.do.invite = () => busy(api, 'inv', () => L.sendInvites(), (k) => `${k} RSVP${k === 1 ? '' : 's'} came back`, 'fa-envelope-open');
        h.do.seat = () => { ui.view.wedding = 'seat'; api.render(); };
        h.do.rmg = (id) => act(api, () => L.removeGuest(id));
    } else if (cur === 'vendors') {
        body = `<div class="dp-card">${row('fa-wallet', `${D.money(L.committed())} booked`, `Budget ${D.money(w.budget)}`, balanceChip())}</div>` + L.VENDORS.map(([k, name, icon]) => {
            const b = w.vendors[k]; const opts = w.options[k] || [];
            if (b) return `<div class="dp-card">${row(icon, `${esc(name)}: ${esc(b.name)}`, `${D.money(b.price)} · paid ${D.money(b.paid || 0)}${b.paid >= b.price ? ' ✓' : ''}`)}<div class="dp-chips">${b.paid < b.price ? btn(`Pay the rest · ${D.money(b.price - b.paid)}`, 'rest', k, 'dp-small dp-primary') : ''}${btn('Cancel', 'cancel', k, 'dp-small dp-danger')}</div></div>`;
            return `<div class="dp-card"><b>${ic(icon)} ${esc(name)}</b>${opts.map((o, i) => `<div class="dp-wed-opt"><span><b>${esc(o.name)}</b><small class="dp-meta">${esc(o.pitch)}</small></span><span><b>${D.money(o.price)}</b>${btn(`Book · ${D.money(Math.round(o.price * 0.25))} deposit`, 'book', `${k}|${i}`, 'dp-small')}</span></div>`).join('')}
                ${btn(`${spin('v' + k) || ic('fa-magnifying-glass')} ${opts.length ? 'More options' : 'Find options'}`, 'shop', k, 'dp-small dp-wide')}</div>`;
        }).join('');
        h.do.shop = (k) => busy(api, 'v' + k, () => L.shopVendor(k), null);
        h.do.book = (arg) => act(api, () => { const [k, i] = arg.split('|'); return L.bookVendor(k, i); }, 'Booked! Deposit paid', 'fa-calendar-check');
        h.do.rest = (k) => act(api, () => L.payRest(k), 'Paid in full', 'fa-check');
        h.do.cancel = (k) => act(api, () => L.cancelVendor(k), 'Cancelled (deposit not refunded)', 'fa-xmark');
    } else if (cur === 'party') {
        if (!w.party.length || ui.view.wedding === 'pickparty') {
            const opts = [...new Set([...D.people(), ...w.guests.map((g) => g.name), ...w.party])];
            body = `<form class="dp-form dp-card" data-form="party"><b>Who’s in your wedding party?</b>${opts.map((p) => `<label class="dp-check"><input type="checkbox" name="m" value="${esc(p)}" ${w.party.includes(p) ? 'checked' : ''}> ${esc(p)}</label>`).join('')}
                <label>Someone else<input name="other" placeholder="A name"></label><button class="dp-btn dp-primary">${ic('fa-people-group')} Save</button></form>`;
            h.form.party = (d, f) => act(api, () => { const m = [...f.querySelectorAll('input[name="m"]:checked')].map((x) => x.value); L.setParty([...m, d.other].filter((x) => typeof x === 'string' && x)); ui.view.wedding = null; });
        } else {
            body = `<div class="dp-card">${row('fa-people-group', 'Wedding party', esc(w.party.join(', ')), btn(ic('fa-pen'), 'pick', '', 'dp-small'))}</div>
                <div class="dp-card"><b>${ic('fa-champagne-glasses')} Bachelorette / bachelor party</b>${w.bach ? `<p><b>${esc(w.bach.title)}</b>${w.bach.where ? ` · ${esc(w.bach.where)}` : ''}<br><small class="dp-meta">${esc(w.bach.vibe)}</small></p>` : ''}
                ${!w.bach && w.bachOptions.length ? w.bachOptions.map((p, i) => `<div class="dp-wed-opt"><span><b>${esc(p.title)}</b><small class="dp-meta">${esc(p.where)} · ${esc(p.vibe)}</small></span>${btn('Pick', 'bach', i, 'dp-small')}</div>`).join('') : ''}
                ${btn(`${spin('bach') || ic('fa-wand-sparkles')} ${w.bach ? 'Plan something else' : 'Plan it'}`, 'plan', '', 'dp-small dp-wide')}</div>
                <div class="dp-sub">Group chat</div><div class="dp-bubbles">${w.partyChat.map((m) => `<div class="dp-bubble ${m.from === 'me' ? 'mine' : ''}">${m.from === 'me' ? '' : `<small>${esc(m.from)}</small>`}${esc(m.text)}</div>`).join('') || '<p class="dp-meta dp-center">Say hi to your crew.</p>'}${ui.busy === 'pc' ? '<div class="dp-bubble dp-typing"><i></i><i></i><i></i></div>' : ''}</div>
                <form class="dp-compose" data-form="pc"><input name="text" placeholder="Message the wedding party…" autocomplete="off"><button class="dp-iconbtn dp-primary" ${ui.busy ? 'disabled' : ''}>${ic('fa-arrow-up')}</button></form>`;
            h.do.pick = () => { ui.view.wedding = 'pickparty'; api.render(); };
            h.do.plan = () => { w.bach = null; busy(api, 'bach', () => L.planBach(), null); };
            h.do.bach = (i) => act(api, () => L.chooseBach(i), 'It’s decided! 🎉', 'fa-champagne-glasses');
            h.form.pc = (d) => busy(api, 'pc', () => L.partyChat(d.text), null);
        }
    } else if (cur === 'vows') {
        body = `<form class="dp-form dp-card" data-form="vows"><label>Your vows to ${esc(w.partner)}<textarea name="text" rows="8" placeholder="From the day I met you…">${esc(ui.vowsText || '')}</textarea></label>
            <label>Tone<select name="tone">${['Heartfelt', 'Funny', 'Poetic', 'Short and sweet', 'Dramatic'].map((t) => `<option ${t === ui.vowsTone ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
            <div class="dp-grid2"><button type="submit" name="act" value="help" class="dp-btn" ${ui.busy ? 'disabled' : ''}>${spin('vows') || ic('fa-wand-sparkles')} Help me write</button><button type="submit" name="act" value="save" class="dp-btn dp-primary">${ic('fa-floppy-disk')} Save draft</button></div></form>
            ${w.vows.final ? `<div class="dp-sub">Final vows</div><div class="dp-card dp-vows"><p>${esc(w.vows.final)}</p>${n !== null && n <= 0 ? btn(`${ic('fa-microphone')} Read them out loud`, 'readv', '', 'dp-primary dp-wide') : ''}</div>` : ''}
            ${w.vows.drafts.length ? `<div class="dp-sub">Drafts</div>${w.vows.drafts.map((d) => `<div class="dp-card"><p>${esc(d.text.slice(0, 220))}${d.text.length > 220 ? '…' : ''}</p><div class="dp-chips">${btn('Edit', 'editv', d.id, 'dp-small')}${w.vows.final === d.text ? '<span class="dp-pill">Final</span>' : btn('Use as final', 'finalv', d.id, 'dp-small')}</div></div>`).join('')}` : ''}`;
        h.do.editv = (id) => { ui.vowsText = w.vows.drafts.find((x) => x.id === id)?.text || ''; api.render(); };
        h.do.finalv = (id) => act(api, () => L.finalVows(id), 'These are your vows 💍', 'fa-ring');
        h.do.readv = () => act(api, () => L.readVows(), 'You read your vows', 'fa-microphone');
    } else if (cur === 'registry') {
        body = `<form class="dp-form dp-row-form" data-form="reg"><input name="item" placeholder="Stand mixer, honeymoon fund…" required><input name="price" type="number" min="0" placeholder="$" style="max-width:80px"><button class="dp-btn dp-small">${ic('fa-plus')}</button></form>
            <div class="dp-grid2">${btn(`${spin('sug') || ic('fa-lightbulb')} Suggest items`, 'sug')}${btn(`${spin('gifts') || ic('fa-gift')} Check for gifts`, 'gifts', '', 'dp-primary')}</div>
            ${w.registry.map((r) => row(r.from ? 'fa-gift' : 'fa-tag', `${esc(r.item)}${r.price ? ` <small>${D.money(r.price)}</small>` : ''}`, r.from ? `From ${esc(r.from)}${r.note ? `: “${esc(r.note)}”` : ''}` : 'Still on the list', r.from ? '🎁' : btn(ic('fa-xmark'), 'rmr', r.id, 'dp-small'))).join('') || '<p class="dp-meta dp-center">Add what you’d love to get.</p>'}`;
        h.form.reg = (d) => act(api, () => L.addRegistry(d.item, d.price));
        h.do.sug = () => busy(api, 'sug', () => L.suggestRegistry(), (k) => `${k} ideas added`, 'fa-lightbulb');
        h.do.gifts = () => busy(api, 'gifts', () => L.checkRegistry(), (k) => (k ? `${k} new gift${k > 1 ? 's' : ''}! 🎁` : 'No new gifts yet'), 'fa-gift');
        h.do.rmr = (id) => act(api, () => L.removeRegistry(id));
    } else {
        const live = w.dayStarted || (n !== null && n <= 0);
        body = live ? `<div class="dp-wed-feed">${w.feed.map((f) => `<div class="dp-card dp-wed-up ${f.kind}"><small class="dp-meta">${esc(f.time)}</small><p>${esc(f.text)}</p>${f.chose ? `<small>${ic('fa-reply')} ${esc(f.chose)}</small>` : f.choices.length ? `<div class="dp-chips">${f.choices.map((c, i) => `<button type="button" class="dp-chipbtn" data-do="react" data-arg="${f.id}|${i}">${esc(c)}</button>`).join('')}</div>` : ''}</div>`).join('') || '<p class="dp-meta dp-center">The big day is here. Let’s see how it goes…</p>'}</div>
            ${btn(`${spin('up') || ic('fa-forward')} ${w.feed.length ? 'What happens next?' : 'Start the day'}`, 'next', '', 'dp-primary dp-wide')}`
            : `${empty('fa-champagne-glasses', `${n} days to go`, 'On the wedding day this turns into live updates: the good, the sweet and the drama.', btn('Start the big day now', 'start', '', 'dp-small'))}`;
        h.do.start = () => act(api, () => L.startDay(), 'It’s the big day! 💍', 'fa-ring');
        h.do.next = () => { if (!w.dayStarted) L.startDay(); busy(api, 'up', () => L.nextUpdate(), null); };
        h.do.react = (arg) => act(api, () => { const [id, i] = arg.split('|'); L.reactUpdate(id, i); });
    }
    const root = shell(screen, 'wedding', body, { title: 'Wedding', tabList: [['plan', 'Plan'], ['guests', 'Guests'], ['vendors', 'Vendors'], ['party', 'Party'], ['vows', 'Vows'], ['registry', 'Registry'], ['day', 'Big day']], cur });
    root.querySelectorAll('[data-task]').forEach((el) => el.addEventListener('change', () => act(api, () => L.toggleTask(el.dataset.task))));
    const vf = root.querySelector('form[data-form="vows"]');
    if (vf) {
        let which = 'save';
        vf.querySelectorAll('button[name="act"]').forEach((b) => b.addEventListener('click', () => { which = b.value; }));
        h.form.vows = (d) => {
            ui.vowsText = d.text; ui.vowsTone = d.tone;
            if (which === 'help') busy(api, 'vows', async () => { ui.vowsText = await L.helpVows(d.text, d.tone); }, 'Here’s a draft: change anything', 'fa-wand-sparkles');
            else act(api, () => L.saveVows(d.text), 'Draft saved', 'fa-floppy-disk');
        };
    }
    if (cur === 'party') root.querySelector('.dp-bubbles')?.lastElementChild?.scrollIntoView?.({ block: 'end' });
    return root;
}
