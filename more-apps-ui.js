// Screens for the apps in more-apps.js. One file for all three phones; it brings its own styles.
import * as M from './more-apps.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pl = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const ic = (n) => `<i class="fa-solid ${n}" aria-hidden="true"></i>`;
const ui = { tab: {}, view: {}, busy: '', open: new Set(), quiz: null, card: 0, flip: false, sel: new Set(), lastPeek: null, msg: '' };
const info = (id) => M.MORE.find((a) => a[0] === id) || (id === 'pet' ? ['pet', 'Virtual Pet', 'fa-paw', '#a78bfa'] : [id, id, 'fa-circle', '#666']);

function css() {
    if (document.getElementById('gp-ma-css')) return;
    const s = document.createElement('style'); s.id = 'gp-ma-css';
    s.textContent = `
.gp-ma{--a:#3f7fd0;position:absolute;inset:0;display:flex;flex-direction:column;background:#f6f4f8;color:#1d1a22;font:14px/1.45 -apple-system,system-ui,sans-serif;z-index:1}
.gp-ma *{box-sizing:border-box;min-width:0}
.gp-ma-top{display:flex;align-items:center;gap:8px;padding:12px 12px 8px;padding-top:max(12px,env(safe-area-inset-top));background:var(--a);color:#fff}
.gp-ma-top h2{flex:1;margin:0;font-size:18px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gp-ma-ib{width:38px;height:38px;border-radius:12px;border:0;background:rgba(255,255,255,.18);color:#fff;font-size:16px;display:grid;place-items:center;cursor:pointer;flex:none}
.gp-ma-tabs{display:flex;gap:6px;padding:8px 10px;overflow-x:auto;background:#fff;border-bottom:1px solid #e7e2ea;flex:none}
.gp-ma-tabs button{flex:none;min-height:34px;padding:0 12px;border-radius:999px;border:1px solid #e2dbe6;background:#fff;color:#3a3340;font-weight:600;font-size:13px;cursor:pointer}
.gp-ma-tabs button[aria-pressed=true]{background:var(--a);border-color:var(--a);color:#fff}
.gp-ma-body{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px;-webkit-overflow-scrolling:touch}
.gp-ma-card{background:#fff;border:1px solid #ebe5ee;border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:6px}
.gp-ma-card.on{border-color:var(--a);box-shadow:0 0 0 1px var(--a) inset}
.gp-ma-card h3{margin:0;font-size:15px}
.gp-ma-card p{margin:0;white-space:pre-wrap}
.gp-ma-sm{font-size:12px;color:#6c6372}
.gp-ma-row{display:flex;align-items:center;gap:10px}
.gp-ma-row>.gp-ma-grow{flex:1}
.gp-ma-card.gp-ma-row{flex-direction:row;text-align:left}
.gp-ma-dot{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:color-mix(in srgb,var(--a) 14%,#fff);color:var(--a);flex:none}
.gp-ma-btn{min-height:40px;padding:0 14px;border-radius:12px;border:0;background:var(--a);color:#fff;font-weight:700;font-size:14px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}
.gp-ma-btn.alt{background:color-mix(in srgb,var(--a) 12%,#fff);color:var(--a)}
.gp-ma-btn.bad{background:#fdecec;color:#b3261e}
.gp-ma-btn:disabled{opacity:.5;cursor:default}
.gp-ma-btns{display:flex;flex-wrap:wrap;gap:6px}
.gp-ma-big{width:100%;min-height:46px}
.gp-ma-form{display:flex;flex-direction:column;gap:8px}
.gp-ma-form label{display:flex;flex-direction:column;gap:3px;font-size:12px;font-weight:600;color:#6c6372}
.gp-ma input:not([type=checkbox]),.gp-ma select,.gp-ma textarea{width:100%;min-height:40px;padding:8px 10px;border-radius:10px;border:1px solid #ddd5e2;background:#fff;color:#1d1a22;font:16px/1.35 inherit}
.gp-ma textarea{min-height:90px}
.gp-ma-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.gp-ma-empty{text-align:center;color:#6c6372;padding:28px 12px}
.gp-ma-empty i{font-size:34px;color:var(--a);display:block;margin-bottom:8px}
.gp-ma-h{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#7b7182;margin:6px 2px 0}
.gp-ma-chip{display:inline-block;padding:1px 8px;border-radius:999px;background:color-mix(in srgb,var(--a) 14%,#fff);color:var(--a);font-size:11px;font-weight:700}
.gp-ma-chip.red{background:#fdecec;color:#b3261e}
.gp-ma-chk{display:flex;align-items:center;gap:10px;min-height:40px}
.gp-ma-chk input{width:20px;height:20px;accent-color:var(--a);flex:none}
.gp-ma-done{opacity:.5;text-decoration:line-through}
.gp-ma-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
.gp-ma-grid img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:6px;background:#ddd;cursor:pointer}
.gp-ma-pins{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.gp-ma-pin{border-radius:14px;overflow:hidden;background:#fff;border:1px solid #ebe5ee}
.gp-ma-pin .sw{height:90px;display:grid;place-items:center;color:#fff;font-size:22px}
.gp-ma-pin img{width:100%;display:block}
.gp-ma-pin div.t{padding:8px;font-size:12px}
.gp-ma-bar{height:10px;border-radius:99px;background:#eee;overflow:hidden}
.gp-ma-bar i{display:block;height:100%;background:var(--a)}
.gp-ma-bubble{padding:8px 10px;border-radius:14px;background:#efeaf2;max-width:85%;white-space:pre-wrap}
.gp-ma-bubble.me{align-self:flex-end;background:var(--a);color:#fff}
.gp-ma-flash{min-height:150px;display:grid;place-items:center;text-align:center;font-size:17px;font-weight:600;cursor:pointer}
.gp-ma-paper{background:#f4ecd8;border-color:#dccfae;font-family:Georgia,serif}
.gp-ma-paper h3{font-family:Georgia,serif;font-size:17px}
.gp-ma-howl{background:#7a1b14;color:#fff;border-color:#7a1b14}
.gp-ma-howl .gp-ma-sm{color:#f3c9c4}
.gp-ma-big-img{width:100%;border-radius:12px}
@media (prefers-color-scheme:dark){.gp-ma{background:#151218;color:#efe9f2}.gp-ma-tabs,.gp-ma-card,.gp-ma-pin{background:#211c26;border-color:#332b39}.gp-ma-tabs button{background:#211c26;border-color:#3a3141;color:#ddd3e2}.gp-ma input:not([type=checkbox]),.gp-ma select,.gp-ma textarea{background:#1a161e;color:#efe9f2;border-color:#3a3141}.gp-ma-sm,.gp-ma-h,.gp-ma-empty,.gp-ma-form label{color:#a99fb0}.gp-ma-bubble{background:#2c2532}.gp-ma-dot,.gp-ma-chip,.gp-ma-btn.alt{background:color-mix(in srgb,var(--a) 22%,#211c26)}.gp-ma-paper{background:#2b2619;border-color:#4a4029}}
`;
    s.textContent += M.MORE.map(([id, , , c]) => `#gp-phone .gp-app-icon.gp-app-${id}{background:linear-gradient(145deg,color-mix(in srgb,${c} 70%,#000),${c});color:#fff}`).join('');
    document.head.appendChild(s);
}

const btn = (doName, label, icon = '', cls = '', arg = '', dis = false) => `<button type="button" class="gp-ma-btn ${cls}" data-do="${doName}" data-arg="${esc(arg)}" ${dis || ui.busy ? 'disabled' : ''}>${icon ? ic(icon) : ''}${label}</button>`;
const busyBtn = (key, doName, label, icon, cls = 'gp-ma-big', arg = '') => `<button type="button" class="gp-ma-btn ${cls}" data-do="${doName}" data-arg="${esc(arg)}" ${ui.busy ? 'disabled' : ''}>${ui.busy === key ? ic('fa-spinner fa-spin') + ` ${esc(ui.msg || 'Working…')}` : ic(icon) + ' ' + label}</button>`;
const empty = (icon, title, text, extra = '') => `<div class="gp-ma-empty">${ic(icon)}<b>${esc(title)}</b><p>${esc(text)}</p>${extra}</div>`;
const tabs = (id, list) => { const cur = ui.tab[id] || list[0][0]; return `<div class="gp-ma-tabs">${list.map(([k, n]) => `<button type="button" data-tab="${k}" aria-pressed="${k === cur}">${esc(n)}</button>`).join('')}</div>`; };
const tab = (id, first) => ui.tab[id] || first;
const opt = (v, cur, label = v) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(label)}</option>`;

// Each screen returns { title, tabs?, body, act: { name: (arg, el) => …, 'form:name': (data) => … }, right? }
const S = {};

S.mail = () => {
    const s = M.mail(), v = ui.view.mail, m = v && s.items.find((x) => x.id === v);
    if (m) {
        m.unread = false;
        return { title: m.subject, back: true, body: `<div class="gp-ma-card"><div class="gp-ma-row"><span class="gp-ma-dot">${ic('fa-user')}</span><div class="gp-ma-grow"><b>${esc(m.from)}</b><div class="gp-ma-sm">${esc(m.address)} · ${esc(m.at)}</div></div><span class="gp-ma-chip">${esc(m.tag)}</span></div><h3>${esc(m.subject)}</h3><p>${esc(m.body)}</p>
            ${m.amount > 0 ? `<div class="gp-ma-row"><b class="gp-ma-grow">Amount due: ${esc(M.money(m.amount))}</b>${m.paid ? '<span class="gp-ma-chip">Paid</span>' : btn('pay', 'Pay now', 'fa-credit-card', '', m.id)}</div>` : ''}</div>
            ${m.thread.map((t) => `<div class="gp-ma-bubble ${t.me ? 'me' : ''}">${esc(t.text)}</div>`).join('')}
            <form class="gp-ma-form" data-form="reply"><textarea name="text" placeholder="Write a reply…" required></textarea>${busyBtn('reply', '', 'Send reply', 'fa-paper-plane').replace('type="button"', 'type="submit"')}</form>
            ${btn('del', 'Delete', 'fa-trash', 'bad', m.id)}`,
            act: { pay: (id) => { M.payMail(id) ? toast('Paid from your bank', 'fa-check') : toast('Already paid', 'fa-check'); }, del: (id) => { s.items = s.items.filter((x) => x.id !== id); ui.view.mail = null; M.save(); }, 'form:reply': (d) => run('reply', () => M.replyMail(m.id, d.text)) } };
    }
    const t = tab('mail', 'all'), list = s.items.filter((x) => t === 'all' || (t === 'bills' ? x.amount > 0 : x.tag === t));
    return { title: 'Mail', tabs: tabs('mail', [['all', 'Inbox'], ['bills', 'Bills'], ['work', M.PHONE === 'H' ? 'School' : 'Work'], ['personal', 'Personal'], ['spam', 'Spam']]),
        body: `${busyBtn('fetch', 'fetch', s.items.length ? 'Check for new mail' : 'Fill my inbox', 'fa-rotate')}
            ${list.length ? list.map((x) => `<button type="button" class="gp-ma-card" data-do="open" data-arg="${x.id}" style="text-align:left;cursor:pointer;font:inherit;color:inherit"><div class="gp-ma-row"><b class="gp-ma-grow">${x.unread ? '● ' : ''}${esc(x.from)}</b><span class="gp-ma-sm">${esc(x.at)}</span></div><div>${esc(x.subject)}</div><div class="gp-ma-sm">${esc(String(x.body).slice(0, 90))}…</div>${x.amount > 0 ? `<span class="gp-ma-chip ${x.paid ? '' : 'red'}">${x.paid ? 'Paid' : 'Due ' + esc(M.money(x.amount))}</span>` : ''}</button>`).join('')
            : empty('fa-envelope-open', 'No mail here', 'Tap the button to get emails that fit your story.')}`,
        act: { fetch: () => run('fetch', async () => toast(pl(await M.fetchMail(6), 'new email'), 'fa-envelope')), open: (id) => { ui.view.mail = id; } } };
};

S.pantry = () => {
    const s = M.pantry(), t = tab('pantry', 'list');
    const act = {
        fill: () => run('fill', async () => toast(`Added ${pl(await M.fillPantry(), 'item')}`, 'fa-basket-shopping')),
        tick: (id) => { ui.sel.has(id) ? ui.sel.delete(id) : ui.sel.add(id); },
        buy: () => { const n = M.buyList([...ui.sel]); ui.sel.clear(); toast(n ? `Bought ${pl(n, 'item')}; ${n === 1 ? 'it’s' : 'they’re'} in the pantry` : 'Tick what you’re buying first', 'fa-cart-shopping'); },
        rml: (id) => { s.list = s.list.filter((x) => x.id !== id); M.save(); },
        use: (id) => { const it = s.items.find((x) => x.id === id); s.items = s.items.filter((x) => x.id !== id); M.save(); if (it) toast(`Used up ${it.name}`, 'fa-check'); },
        relist: (id) => { const it = s.items.find((x) => x.id === id); if (it && M.addList(it.name)) toast('Added to the list', 'fa-plus'); },
        'form:add': (d) => { if (t === 'list') M.addList(d.name, 'me', d.price); else M.addPantry(d.name, '', d.qty); },
    };
    let body;
    if (t === 'list') body = `${s.list.length ? s.list.map((x) => `<div class="gp-ma-card ${ui.sel.has(x.id) ? 'on' : ''}"><label class="gp-ma-chk"><input type="checkbox" data-do="tick" data-arg="${x.id}" ${ui.sel.has(x.id) ? 'checked' : ''}><span class="gp-ma-grow"><b>${esc(x.name)}</b>${x.price ? ` <span class="gp-ma-sm">~${esc(M.money(x.price))}</span>` : ''}${x.by === 'char' ? ` <span class="gp-ma-chip">added by ${esc(M.charName())}</span>` : ''}</span>${btn('rml', '', 'fa-xmark', 'alt', x.id)}</label></div>`).join('')
            + `<button type="button" class="gp-ma-btn gp-ma-big" data-do="buy">${ic('fa-cart-shopping')} Buy ticked (${ui.sel.size})</button>`
        : empty('fa-list-check', 'Your shopping list is empty', 'Add things below, or fill your pantry from the story.')}
        <form class="gp-ma-form" data-form="add"><div class="gp-ma-two"><label>Item<input name="name" required maxlength="60" placeholder="e.g. milk"></label><label>Price (optional)<input name="price" inputmode="decimal"></label></div><button class="gp-ma-btn" type="submit">${ic('fa-plus')} Add to list</button></form>`;
    else {
        const cats = [...new Set(s.items.map((x) => x.cat))];
        body = `${s.items.length ? cats.map((c) => `<div class="gp-ma-h">${esc(c)}</div>${s.items.filter((x) => x.cat === c).map((x) => `<div class="gp-ma-card"><div class="gp-ma-row"><span class="gp-ma-grow"><b>${esc(x.name)}</b> ${x.qty ? `<span class="gp-ma-sm">${esc(x.qty)}</span>` : ''}${x.from ? ` <span class="gp-ma-sm">· from ${esc(x.from)}</span>` : ''}</span>${btn('relist', '', 'fa-cart-plus', 'alt', x.id)}${btn('use', 'Used', '', 'alt', x.id)}</div></div>`).join('')}`).join('')
            : empty('fa-box-open', 'The pantry is empty', 'Food you buy in the Shop or Stores lands here, not in the Closet.')}
        <form class="gp-ma-form" data-form="add"><div class="gp-ma-two"><label>Food<input name="name" required maxlength="60"></label><label>How much<input name="qty" maxlength="20" placeholder="1 loaf"></label></div><button class="gp-ma-btn" type="submit">${ic('fa-plus')} Add to pantry</button></form>`;
    }
    return { title: 'Groceries', tabs: tabs('pantry', [['list', `List (${s.list.length})`], ['pantry', `Pantry (${s.items.length})`]]), body: busyBtn('fill', 'fill', 'Fill my pantry', 'fa-wand-magic-sparkles', 'gp-ma-big alt') + body, act };
};

S.recipes = () => {
    const s = M.recipes(), v = ui.view.recipes && M.findRecipe(ui.view.recipes);
    const act = {
        'form:find': (d) => run('find', async () => { const n = await M.suggestRecipes(d.craving); toast(pl(n, 'idea'), 'fa-utensils'); }),
        open: (id) => { ui.view.recipes = id; },
        cook: (id) => { const n = M.cookRecipe(id); toast(`Cooked! ${pl(n, 'pantry item')} used`, 'fa-fire-burner'); },
        missing: (id) => toast(`${pl(M.missingToList(id), 'item')} added to your shopping list`, 'fa-cart-plus'),
        save: (id) => M.toggleSaveRecipe(id),
    };
    if (v) {
        const saved = s.saved.some((x) => x.id === v.id);
        return { title: v.name, back: true, act, body: `<div class="gp-ma-card"><h3>${esc(v.name)}</h3><div class="gp-ma-sm">${esc(v.time)} · serves ${v.serves}</div><p>${esc(v.why)}</p></div>
            <div class="gp-ma-h">You have</div><div class="gp-ma-card"><p>${esc(v.uses.join(', ') || '—')}</p></div>
            ${v.missing.length ? `<div class="gp-ma-h">You need</div><div class="gp-ma-card"><p>${esc(v.missing.join(', '))}</p>${M.has('pantry') ? btn('missing', 'Add to shopping list', 'fa-cart-plus', 'alt', v.id) : ''}</div>` : ''}
            <div class="gp-ma-h">Steps</div><div class="gp-ma-card">${v.steps.map((x, i) => `<p><b>${i + 1}.</b> ${esc(x)}</p>`).join('')}</div>
            <div class="gp-ma-btns">${btn('cook', 'Cook it', 'fa-fire-burner', '', v.id)}${btn('save', saved ? 'Saved' : 'Save', saved ? 'fa-bookmark' : 'fa-regular fa-bookmark', 'alt', v.id)}</div>` };
    }
    const t = tab('recipes', 'ideas'), list = t === 'ideas' ? s.ideas : s.saved;
    return { title: 'Recipes', tabs: tabs('recipes', [['ideas', 'Tonight'], ['saved', `Saved (${s.saved.length})`]]), act,
        body: `${t === 'ideas' ? `<form class="gp-ma-form" data-form="find"><label>Craving anything? (optional)<input name="craving" maxlength="120" placeholder="something cosy, quick, for the kids…"></label>${busyBtn('find', '', 'What can I make?', 'fa-utensils').replace('type="button"', 'type="submit"')}</form>
            ${!M.pantry().items.length && M.has('pantry') ? '<div class="gp-ma-sm">Tip: fill your pantry in Groceries first, so ideas use what you have.</div>' : ''}` : ''}
            ${list.length ? list.map((r) => `<button type="button" class="gp-ma-card" data-do="open" data-arg="${r.id}" style="text-align:left;font:inherit;color:inherit;cursor:pointer"><h3>${esc(r.name)}</h3><div class="gp-ma-sm">${esc(r.time)} · ${r.missing.length ? `need ${r.missing.length} more` : 'you have everything'}</div><div>${esc(r.why)}</div></button>`).join('') : empty('fa-bowl-food', t === 'ideas' ? 'No ideas yet' : 'Nothing saved', t === 'ideas' ? 'Ask for ideas from what is in your pantry.' : 'Save recipes you like.')}` };
};

S.photos = () => {
    const all = M.photos(), albums = ['All', ...new Set(all.map((p) => p.album))], cur = albums.includes(ui.tab.photos) ? ui.tab.photos : 'All';
    const list = cur === 'All' ? all : all.filter((p) => p.album === cur), v = ui.view.photos;
    const act = { open: (i) => { ui.view.photos = list[+i]?.src || null; }, hide: (src) => { M.hidePhoto(src); ui.view.photos = null; toast('Removed from Photos', 'fa-eye-slash'); } };
    if (v) return { title: 'Photo', back: true, act, body: `<img class="gp-ma-big-img" src="${esc(v)}" alt=""><div class="gp-ma-btns"><a class="gp-ma-btn alt" href="${esc(v)}" download target="_blank" rel="noopener">${ic('fa-download')} Save</a>${btn('hide', 'Remove from Photos', 'fa-eye-slash', 'bad', v)}</div>` };
    return { title: 'Photos', tabs: `<div class="gp-ma-tabs">${albums.map((a) => `<button type="button" data-tab="${esc(a)}" aria-pressed="${a === cur}">${esc(a)}${a === 'All' ? ` (${all.length})` : ''}</button>`).join('')}</div>`, act,
        body: list.length ? `<div class="gp-ma-grid">${list.map((p, i) => `<img loading="lazy" src="${esc(p.src)}" alt="" data-do="open" data-arg="${i}">`).join('')}</div>` : empty('fa-images', 'No photos yet', 'Pictures you take or get in any app (Camera, Messages, Instagram, Snapchat…) all show up here.') };
};

S.car = () => {
    const s = M.car();
    const act = { fill: () => run('fill', async () => { const n = await M.fillCar(); toast(n ? 'Your car is set up' : 'No car in your story', 'fa-car'); }), gas: () => { const c = M.carFill(); toast(c ? `Filled up for ${M.money(c)}` : 'The tank is already full', 'fa-gas-pump'); }, 'form:drive': (d) => { M.carDrive(d.where, d.miles); toast('Parked', 'fa-square-parking'); }, 'form:service': (d) => { M.carService(d.what, d.cost); toast('Booked', 'fa-wrench'); } };
    if (!s.make) return { title: 'My Car', act, body: `${s.none ? empty('fa-car', 'No car in your story', 'Tap below to try again if that changes.') : empty('fa-car', 'Set up your car', 'The AI reads your persona and story to pick what you drive.')}${busyBtn('fill', 'fill', 'Fill my car', 'fa-wand-magic-sparkles')}` };
    const fuel = Math.round(s.fuel || 0);
    return { title: 'My Car', act, body: `<div class="gp-ma-card"><h3>${esc([s.year || '', s.color, s.make, s.model].filter(Boolean).join(' '))}</h3><div class="gp-ma-sm">Plate ${esc(s.plate || '—')} · ${Number(s.miles || 0).toLocaleString()} mi</div>
            <div class="gp-ma-row"><span>${ic('fa-gas-pump')}</span><div class="gp-ma-grow gp-ma-bar"><i style="width:${fuel}%;${fuel < 20 ? 'background:#d33' : ''}"></i></div><b>${fuel}%</b></div>${btn('gas', 'Fill up', 'fa-gas-pump', 'alt')}</div>
        <div class="gp-ma-card"><div class="gp-ma-row"><span class="gp-ma-dot">${ic('fa-square-parking')}</span><div class="gp-ma-grow"><div class="gp-ma-sm">Parked at</div><b>${esc(s.parked || '—')}</b></div></div></div>
        ${s.issues?.length ? `<div class="gp-ma-card"><b>${ic('fa-triangle-exclamation')} Needs attention</b>${s.issues.map((x) => `<div>${esc(x)}</div>`).join('')}</div>` : ''}
        <div class="gp-ma-h">Drive somewhere</div><form class="gp-ma-form" data-form="drive"><div class="gp-ma-two"><label>Where to<input name="where" required maxlength="80"></label><label>Miles<input name="miles" inputmode="numeric" value="10"></label></div><button class="gp-ma-btn" type="submit">${ic('fa-route')} Drive</button></form>
        <div class="gp-ma-h">Service & repairs</div><form class="gp-ma-form" data-form="service"><div class="gp-ma-two"><label>What<select name="what">${['Oil change', 'Car wash', 'New tyres', 'Repair', 'Inspection'].map((x) => `<option>${x}</option>`).join('')}</select></label><label>Cost<input name="cost" inputmode="decimal" value="60"></label></div><button class="gp-ma-btn" type="submit">${ic('fa-wrench')} Book it</button></form>
        ${s.log.length ? `<div class="gp-ma-h">History</div>${s.log.slice(0, 10).map((l) => `<div class="gp-ma-card gp-ma-row"><span class="gp-ma-grow">${esc(l.text)}<div class="gp-ma-sm">${esc(l.at)}</div></span>${l.cost ? `<b>${esc(M.money(l.cost))}</b>` : ''}</div>`).join('')}` : ''}
        ${busyBtn('fill', 'fill', 'Fill my car again', 'fa-rotate', 'gp-ma-big alt')}` };
};

S.work = () => {
    const s = M.work(), t = tab('work', 'shifts');
    const act = { fill: () => run('fill', async () => { const n = await M.fillWork(); toast(n ? 'Your job is set up' : 'No job in your story', 'fa-briefcase'); }), in: () => M.clock(true), out: () => { M.clock(false); toast('Clocked out', 'fa-clock'); }, paid: () => { const a = M.getPaid(); toast(a ? `Paid ${M.money(a)}` : 'No hours to pay yet', 'fa-money-bill'); }, refresh: () => run('chat', () => M.workChat()), 'form:chat': (d) => run('chat', () => M.workChat(d.text)) };
    if (!s.place) return { title: 'Work', act, body: `${s.none ? empty('fa-briefcase', 'No job in your story', 'Tap below to try again if that changes.') : empty('fa-briefcase', 'Set up your job', 'The AI reads your persona and story for where you work.')}${busyBtn('fill', 'fill', 'Fill my job', 'fa-wand-magic-sparkles')}` };
    let body = `<div class="gp-ma-card"><h3>${esc(s.title)}</h3><div>${esc(s.place)}</div><div class="gp-ma-sm">Boss: ${esc(s.boss || '—')} · ${esc(M.money(s.rate))}/${esc(s.per)} · payday ${esc(s.payday || '—')}</div>
        <div class="gp-ma-btns">${s.clockedAt ? btn('out', `Clock out (in since ${esc(s.clockedText)})`, 'fa-right-from-bracket') : btn('in', 'Clock in', 'fa-right-to-bracket')}${btn('paid', `Get paid (${s.hours} h)`, 'fa-money-bill', 'alt')}</div></div>`;
    if (t === 'shifts') body += s.shifts.length ? s.shifts.map((x) => `<div class="gp-ma-card gp-ma-row ${x.done ? 'gp-ma-done' : ''}"><span class="gp-ma-dot">${ic('fa-calendar-day')}</span><b class="gp-ma-grow">${esc(x.day)}</b><span>${esc(x.start)} – ${esc(x.end)}</span></div>`).join('') : empty('fa-calendar', 'No shifts', '');
    else if (t === 'chat') body += `${btn('refresh', 'New messages', 'fa-rotate', 'alt')}${s.msgs.slice(-30).map((m) => `<div class="gp-ma-bubble ${m.mine ? 'me' : ''}">${m.mine ? '' : `<b>${esc(m.from)}</b><br>`}${esc(m.text)}</div>`).join('')}
        <form class="gp-ma-form" data-form="chat"><input name="text" required maxlength="500" placeholder="Message the team"><button class="gp-ma-btn" type="submit" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'chat' ? ic('fa-spinner fa-spin') : ic('fa-paper-plane')} Send</button></form>`;
    else body += s.slips.length ? s.slips.map((p) => `<div class="gp-ma-card gp-ma-row"><span class="gp-ma-grow"><b>Paycheck</b><div class="gp-ma-sm">${esc(p.at)} · ${p.hours} h</div></span><b>${esc(M.money(p.amount))}</b></div>`).join('') : empty('fa-file-invoice-dollar', 'No payslips yet', 'Clock your shifts, then tap Get paid.');
    return { title: 'Work', tabs: tabs('work', [['shifts', 'Shifts'], ['chat', 'Team chat'], ['pay', 'Pay']]), act, body: body + busyBtn('fill', 'fill', 'Fill my job again', 'fa-rotate', 'gp-ma-big alt') };
};

S.trips = () => {
    const s = M.trips(), v = ui.view.trips && s.items.find((x) => x.id === ui.view.trips);
    const act = { 'form:plan': (d) => run('plan', async () => { const t = await M.planTrip(d); ui.view.trips = t.id; }), open: (id) => { ui.view.trips = id; }, book: (id) => { M.bookTrip(id); toast('Booked!', 'fa-plane'); }, del: (id) => { s.items = s.items.filter((x) => x.id !== id); ui.view.trips = null; M.save(); } };
    if (v) return { title: v.dest, back: true, act, body: `<div class="gp-ma-card"><h3>${esc(v.dest)}</h3><div class="gp-ma-sm">${esc(v.when)} · ${v.nights} nights${v.who ? ` · with ${esc(v.who)}` : ''}</div><div>${ic('fa-route')} ${esc(v.how)}</div><div>${ic('fa-bed')} ${esc(v.stay)}</div><b>${esc(M.money(v.cost))}</b></div>
        <div class="gp-ma-h">Plan</div><div class="gp-ma-card">${v.plan.map((x) => `<p>${esc(x)}</p>`).join('')}</div>
        <div class="gp-ma-h">Packing list</div><div class="gp-ma-card">${v.pack.map((x) => `<label class="gp-ma-chk"><input type="checkbox"> ${esc(x)}</label>`).join('')}</div>
        <div class="gp-ma-btns">${v.booked ? '<span class="gp-ma-chip">Booked</span>' : btn('book', `Book it (${esc(M.money(v.cost))})`, 'fa-plane', '', v.id)}${btn('del', 'Delete', 'fa-trash', 'bad', v.id)}</div>` };
    return { title: 'Trips', act, body: `<form class="gp-ma-form" data-form="plan"><div class="gp-ma-two"><label>Where (optional)<input name="where" maxlength="80" placeholder="surprise me"></label><label>When<input name="when" maxlength="60" placeholder="next weekend"></label><label>Who's coming<input name="who" maxlength="60" value="${esc(M.charName())}"></label><label>Budget<input name="budget" maxlength="30"></label></div>${busyBtn('plan', '', 'Plan a trip', 'fa-map-location-dot').replace('type="button"', 'type="submit"')}</form>
        ${s.items.map((t) => `<button type="button" class="gp-ma-card" data-do="open" data-arg="${t.id}" style="text-align:left;font:inherit;color:inherit;cursor:pointer"><div class="gp-ma-row"><b class="gp-ma-grow">${esc(t.dest)}</b>${t.booked ? '<span class="gp-ma-chip">Booked</span>' : ''}</div><div class="gp-ma-sm">${esc(t.when)} · ${esc(M.money(t.cost))}</div></button>`).join('')}` };
};

S.reserve = () => {
    const s = M.reserve();
    const act = { 'form:find': (d) => run('find', async () => toast(`${pl(await M.findTables(d), 'place')} found`, 'fa-utensils')), book: (arg) => { const [fid, time] = arg.split('|'); M.book(fid, time, document.querySelector('#gp-ma-withchar')?.checked); toast('Table booked', 'fa-champagne-glasses'); }, cancel: (id) => { M.cancelBooking(id); toast('Cancelled', 'fa-xmark'); } };
    return { title: 'Reservations', act, body: `${s.bookings.length ? `<div class="gp-ma-h">Your bookings</div>${s.bookings.map((b) => `<div class="gp-ma-card gp-ma-row"><span class="gp-ma-dot">${ic('fa-calendar-check')}</span><span class="gp-ma-grow"><b>${esc(b.name)}</b><div class="gp-ma-sm">${esc(b.when)} · party of ${b.party}${b.withChar ? ` · with ${esc(M.charName())}` : ''}</div></span>${btn('cancel', '', 'fa-xmark', 'alt', b.id)}</div>`).join('')}` : ''}
        <div class="gp-ma-h">Find a table</div>
        <form class="gp-ma-form" data-form="find"><label>What for<input name="what" maxlength="120" placeholder="date night, brunch, birthday dinner…"></label><div class="gp-ma-two"><label>When<input name="when" maxlength="40" value="Tonight"></label><label>Party<input name="party" inputmode="numeric" value="2"></label></div>${busyBtn('find', '', 'Find places', 'fa-magnifying-glass').replace('type="button"', 'type="submit"')}</form>
        ${s.found.length && M.charName() ? `<label class="gp-ma-chk"><input type="checkbox" id="gp-ma-withchar" checked> Invite ${esc(M.charName())}</label>` : ''}
        ${s.found.map((f) => `<div class="gp-ma-card"><div class="gp-ma-row"><b class="gp-ma-grow">${esc(f.name)}</b><span class="gp-ma-chip">${esc(f.price)}</span></div><div class="gp-ma-sm">${esc(f.cuisine)} · ${esc(f.area)}</div><div>${esc(f.vibe)}</div><div class="gp-ma-btns">${f.times.map((t) => btn('book', esc(t), '', 'alt', `${f.id}|${t}`)).join('')}</div></div>`).join('')}` };
};

S.boards = () => {
    const s = M.boards(), v = ui.view.boards && s.items.find((x) => x.id === ui.view.boards);
    const act = { fillall: () => run('fillall', async () => toast(`${pl(await M.fillBoards(), 'pin')} added`, 'fa-thumbtack')), open: (id) => { ui.view.boards = id; }, more: (id) => run('more', async () => toast(pl(await M.fillBoard(id), 'new pin'), 'fa-thumbtack')), pic: (pid) => run('pic:' + pid, () => M.pinPicture(v.id, pid)), unpin: (pid) => { v.pins = v.pins.filter((p) => p.id !== pid); M.save(); }, delb: (id) => { s.items = s.items.filter((x) => x.id !== id); ui.view.boards = null; M.save(); }, 'form:new': (d) => { const b = M.newBoard(d.name); if (b) { ui.view.boards = b.id; run('more', () => M.fillBoard(b.id)); } } };
    if (v) return { title: v.name, back: true, act, body: `${busyBtn('more', 'more', 'More pins', 'fa-plus', 'gp-ma-big', v.id)}
        <div class="gp-ma-pins">${v.pins.map((p) => `<div class="gp-ma-pin">${p.img ? `<img src="${esc(p.img)}" alt="">` : `<div class="sw" style="background:${esc(p.color)}">${ic('fa-image')}</div>`}<div class="t"><b>${esc(p.title)}</b><div class="gp-ma-sm">${esc(p.note)}</div><div class="gp-ma-btns" style="margin-top:6px">${p.img ? '' : `<button type="button" class="gp-ma-btn alt" data-do="pic" data-arg="${p.id}" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'pic:' + p.id ? ic('fa-spinner fa-spin') : ic('fa-camera')}</button>`}${btn('unpin', '', 'fa-xmark', 'alt', p.id)}</div></div></div>`).join('')}</div>
        ${btn('delb', 'Delete board', 'fa-trash', 'bad', v.id)}` };
    return { title: 'Boards', act, body: `${busyBtn('fillall', 'fillall', 'Fill my boards', 'fa-wand-magic-sparkles')}
        <form class="gp-ma-form" data-form="new"><label>New board<input name="name" required maxlength="40" placeholder="e.g. Dream kitchen, Wedding hair, Tattoo ideas"></label><button class="gp-ma-btn" type="submit">${ic('fa-plus')} Make board</button></form>
        ${s.items.length ? s.items.map((b) => `<button type="button" class="gp-ma-card" data-do="open" data-arg="${b.id}" style="text-align:left;font:inherit;color:inherit;cursor:pointer"><div class="gp-ma-row"><span class="gp-ma-row" style="gap:3px">${b.pins.slice(0, 4).map((p) => `<i style="width:22px;height:30px;border-radius:5px;background:${esc(p.color)}"></i>`).join('')}</span><b class="gp-ma-grow">${esc(b.name)}</b><span class="gp-ma-sm">${b.pins.length} pins</span></div></button>`).join('') : ''}
        <div class="gp-ma-sm">Tap the camera on a pin to make a real picture with your image settings.</div>` };
};

S.forum = () => {
    const s = M.forum(), v = ui.view.forum && s.posts.find((x) => x.id === ui.view.forum), t = tab('forum', 'hot');
    const vc = (x) => x === 'YTA' ? 'red' : '';
    const act = { load: () => run('load', async () => toast(pl(await M.loadForum(), 'new post'), 'fa-comments')), open: (id) => { ui.view.forum = id; }, 'form:ask': (d) => run('ask', async () => { const p = await M.askForum(d.title, d.body); ui.view.forum = p.id; }) };
    if (v) return { title: 'Post', back: true, act, body: `<div class="gp-ma-card"><div class="gp-ma-sm">u/${esc(v.author)}</div><h3>${esc(v.title)}</h3><p>${esc(v.body)}</p>${v.verdict ? `<span class="gp-ma-chip ${vc(v.verdict)}">Verdict: ${esc(v.verdict)}</span>` : ''}</div>
        ${v.replies.map((r) => `<div class="gp-ma-card"><div class="gp-ma-row"><b class="gp-ma-grow gp-ma-sm">u/${esc(r.who)}</b>${r.verdict ? `<span class="gp-ma-chip ${vc(r.verdict)}">${esc(r.verdict)}</span>` : ''}</div><p>${esc(r.text)}</p></div>`).join('')}` };
    const list = t === 'mine' ? s.posts.filter((p) => p.mine) : s.posts.filter((p) => !p.mine);
    return { title: 'Forum', tabs: tabs('forum', [['hot', 'Hot'], ['ask', 'Ask'], ['mine', 'My posts']]), act, body: t === 'ask'
        ? `<form class="gp-ma-form" data-form="ask"><label>Title<input name="title" required maxlength="140" placeholder="Am I wrong for…"></label><label>What happened<textarea name="body" required placeholder="Tell it like it happened in your story. It's anonymous."></textarea></label>${busyBtn('ask', '', 'Post anonymously', 'fa-user-secret').replace('type="button"', 'type="submit"')}</form>`
        : `${t === 'hot' ? busyBtn('load', 'load', 'Load new posts', 'fa-rotate') : ''}${list.length ? list.map((p) => `<button type="button" class="gp-ma-card" data-do="open" data-arg="${p.id}" style="text-align:left;font:inherit;color:inherit;cursor:pointer"><b>${esc(p.title)}</b><div class="gp-ma-sm">u/${esc(p.author)} · ${p.replies.length} replies ${p.verdict ? `· <span class="gp-ma-chip ${vc(p.verdict)}">${esc(p.verdict)}</span>` : ''}</div></button>`).join('') : empty('fa-comments', 'Nothing yet', t === 'mine' ? 'Ask the forum about something from your story.' : 'Load posts from strangers in your world.')}` };
};

const newsScreen = (id, title) => () => {
    const s = M.news(id), v = ui.view[id] && s.items.find((x) => x.id === ui.view[id]), paper = id === 'prophet';
    const act = { load: () => run('load', async () => toast(pl(await M.fetchNews(id), 'new story', 'new stories'), 'fa-newspaper')), open: (x) => { ui.view[id] = x; } };
    if (v) return { title, back: true, act, body: `<div class="gp-ma-card ${paper ? 'gp-ma-paper' : ''}"><span class="gp-ma-chip">${esc(v.section)}</span><h3>${esc(v.headline)}</h3><div class="gp-ma-sm">${esc(v.edition)}</div><p>${esc(v.body)}</p></div>` };
    return { title, act, body: `${busyBtn('load', 'load', paper ? 'Today’s edition' : 'Get the latest news', 'fa-rotate')}${s.items.length ? s.items.map((x, i) => `<button type="button" class="gp-ma-card ${paper ? 'gp-ma-paper' : ''}" data-do="open" data-arg="${x.id}" style="text-align:left;color:inherit;cursor:pointer"><span class="gp-ma-chip">${esc(x.section)}</span><h3 style="${i === 0 ? 'font-size:19px' : ''}">${esc(x.headline)}</h3><div class="gp-ma-sm">${esc(x.edition)} · ${esc(String(x.body).slice(0, 80))}…</div></button>`).join('') : empty('fa-newspaper', 'No news yet', paper ? 'Get today’s edition of the paper. You might be in it.' : 'News from your town, made from what happens in the story.')}` };
};
S.localnews = newsScreen('localnews', 'Local News');
S.prophet = newsScreen('prophet', 'Daily Prophet');

S.family = () => {
    const s = M.family(), t = tab('family', 'kids');
    const who = (w) => w === 'char' ? M.charName() || 'Them' : w === 'both' ? 'Both' : 'Me';
    const act = { fill: () => run('fill', async () => { const n = await M.fillFamily(); toast(n ? `Added ${pl(n, 'child', 'children')}` : 'No kids found in your story', 'fa-children'); }), wardrobe: (id) => run('ward:' + id, async () => toast(`${pl(await M.fillKidWardrobe(id), 'piece')} added to the wardrobe`, 'fa-shirt')), done: (id) => { const e = s.events.find((x) => x.id === id); if (e) { e.done = !e.done; M.save(); if (e.done) M.log(`ticked off "${e.title}" for ${e.kid || 'the kids'}.`); } }, swap: (id) => { const e = s.events.find((x) => x.id === id); if (e) { e.who = e.who === 'me' ? 'char' : e.who === 'char' ? 'both' : 'me'; M.save(); M.log(`asked ${e.who === 'char' ? M.charName() : 'to share'} "${e.title}" (${e.when}).`); } },
        'form:kid': (d) => { s.kids.push({ id: 'k' + Date.now().toString(36), name: M.str(d.name, 40), age: Number(d.age) || 0, school: M.str(d.school, 60), grade: '', note: '', wardrobe: [] }); s.none = false; M.save(); },
        'form:event': (d) => { s.events.push({ id: 'e' + Date.now().toString(36), title: M.str(d.title, 80), kid: M.str(d.kid, 40), when: M.str(d.when, 40), who: d.who, done: false }); M.save(); M.log(`added "${d.title}" (${d.when}) to the family calendar for ${who(d.who)}.`); },
        'form:ms': (d) => { s.milestones.push({ id: 'ms' + Date.now().toString(36), kid: M.str(d.kid, 40), text: M.str(d.text, 160), when: M.timeText() }); M.save(); M.log(`noted a milestone: ${d.kid} ${d.text}.`); } };
    const kidOpts = s.kids.map((k) => opt(k.name, '')).join('');
    let body;
    if (t === 'kids') body = s.kids.length ? s.kids.map((k) => `<div class="gp-ma-card"><div class="gp-ma-row"><span class="gp-ma-dot">${ic('fa-child-reaching')}</span><div class="gp-ma-grow"><b>${esc(k.name)}</b> <span class="gp-ma-sm">${k.age ? `age ${k.age}` : ''}</span><div class="gp-ma-sm">${esc([k.school, k.grade].filter(Boolean).join(' · '))}</div></div></div>${k.note ? `<p>${esc(k.note)}</p>` : ''}
            <div class="gp-ma-h">Wardrobe (${k.wardrobe.length})</div>${k.wardrobe.length ? `<div class="gp-ma-sm">${esc(k.wardrobe.map((w) => w.name).join(' · '))}</div>` : ''}<button type="button" class="gp-ma-btn alt" data-do="wardrobe" data-arg="${k.id}" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'ward:' + k.id ? ic('fa-spinner fa-spin') : ic('fa-shirt')} Fill ${esc(k.name)}’s wardrobe</button></div>`).join('')
        + `<form class="gp-ma-form" data-form="kid"><div class="gp-ma-two"><label>Name<input name="name" required maxlength="40"></label><label>Age<input name="age" inputmode="numeric"></label></div><label>School or nursery<input name="school" maxlength="60"></label><button class="gp-ma-btn alt" type="submit">${ic('fa-plus')} Add a child</button></form>`
        : `${empty('fa-children', s.none ? 'No kids in your story' : 'No kids added', 'Fill from your story or add them yourself.')}<form class="gp-ma-form" data-form="kid"><div class="gp-ma-two"><label>Name<input name="name" required maxlength="40"></label><label>Age<input name="age" inputmode="numeric"></label></div><label>School or nursery<input name="school" maxlength="60"></label><button class="gp-ma-btn alt" type="submit">${ic('fa-plus')} Add a child</button></form>`;
    else if (t === 'week') body = `${s.events.length ? s.events.map((e) => `<div class="gp-ma-card"><div class="gp-ma-row"><label class="gp-ma-chk gp-ma-grow ${e.done ? 'gp-ma-done' : ''}"><input type="checkbox" data-do="done" data-arg="${e.id}" ${e.done ? 'checked' : ''}><span><b>${esc(e.title)}</b><div class="gp-ma-sm">${esc(e.kid)} · ${esc(e.when)}</div></span></label><button type="button" class="gp-ma-btn alt" data-do="swap" data-arg="${e.id}" title="Who's taking this">${esc(who(e.who))}</button></div></div>`).join('') : empty('fa-calendar-week', 'Nothing this week', 'School runs, pickups and appointments go here.')}
        <form class="gp-ma-form" data-form="event"><label>What<input name="title" required maxlength="80" placeholder="School pickup, dentist, swim lesson"></label><div class="gp-ma-two"><label>Who for<select name="kid">${kidOpts}</select></label><label>When<input name="when" maxlength="40" placeholder="Fri 3:15 PM"></label></div><label>Who takes them<select name="who">${opt('me', '', 'Me')}${opt('char', '', M.charName() || 'Them')}${opt('both', '', 'Both')}</select></label><button class="gp-ma-btn" type="submit">${ic('fa-plus')} Add</button></form>`;
    else body = `${s.milestones.length ? s.milestones.slice().reverse().map((m) => `<div class="gp-ma-card gp-ma-row"><span class="gp-ma-dot">${ic('fa-star')}</span><span class="gp-ma-grow"><b>${esc(m.kid)}</b> ${esc(m.text)}<div class="gp-ma-sm">${esc(m.when)}</div></span></div>`).join('') : empty('fa-star', 'No milestones yet', 'First steps, first words, first day of school…')}
        <form class="gp-ma-form" data-form="ms"><div class="gp-ma-two"><label>Who<select name="kid">${kidOpts}</select></label><label>What happened<input name="text" required maxlength="160" placeholder="lost a first tooth"></label></div><button class="gp-ma-btn" type="submit">${ic('fa-star')} Add milestone</button></form>`;
    return { title: 'Family', tabs: tabs('family', [['kids', 'Kids'], ['week', 'This week'], ['ms', 'Milestones']]), act, body: busyBtn('fill', 'fill', 'Fill my family', 'fa-wand-magic-sparkles', 'gp-ma-big alt') + body };
};

S.wishlist = () => {
    const s = M.wishlist();
    const act = { fill: () => run('fill', async () => toast(`${pl(await M.fillWishlist(), 'wish', 'wishes')} added`, 'fa-gift')), hint: (id) => { M.hintWish(id); toast('Hint dropped', 'fa-gift'); }, got: (id) => { const w = s.items.find((x) => x.id === id); if (w) { w.got = !w.got; M.save(); } }, rm: (id) => { s.items = s.items.filter((x) => x.id !== id); M.save(); }, 'form:add': (d) => M.addWish(d.name, d.price, d.store) };
    return { title: 'Wishlist', act, body: `${busyBtn('fill', 'fill', 'Fill my wishlist', 'fa-wand-magic-sparkles')}
        ${s.items.map((w) => `<div class="gp-ma-card ${w.got ? 'gp-ma-done' : ''}"><div class="gp-ma-row"><span class="gp-ma-dot">${ic('fa-gift')}</span><div class="gp-ma-grow"><b>${esc(w.name)}</b><div class="gp-ma-sm">${esc([w.store, w.price ? M.money(w.price) : ''].filter(Boolean).join(' · '))}</div></div>${btn('rm', '', 'fa-xmark', 'alt', w.id)}</div>${w.why ? `<div class="gp-ma-sm">${esc(w.why)}</div>` : ''}
            <div class="gp-ma-btns">${M.charName() ? btn('hint', w.hinted ? 'Hinted' : `Hint to ${esc(M.charName())}`, 'fa-comment-dots', 'alt', w.id) : ''}${btn('got', w.got ? 'Got it!' : 'Mark as got', 'fa-check', 'alt', w.id)}</div></div>`).join('')}
        <form class="gp-ma-form" data-form="add"><label>Wish<input name="name" required maxlength="80"></label><div class="gp-ma-two"><label>Store<input name="store" maxlength="40"></label><label>Price<input name="price" inputmode="decimal"></label></div><button class="gp-ma-btn" type="submit">${ic('fa-plus')} Add</button></form>
        <div class="gp-ma-sm">${esc(M.charName() || 'People close to you')} can see your wishlist in the story and may surprise you.</div>` };
};

S.theirphone = () => {
    const s = M.theirPhone(), p = ui.lastPeek ? s.peeks.find((x) => x.id === ui.lastPeek) : null, who = M.charName() || 'Their';
    const act = { peek: () => run('peek', async () => { const r = await M.peek(document.querySelector('#gp-ma-sneaky')?.checked); ui.lastPeek = r.id; if (r.caught) toast(`${who} caught you!`, 'fa-triangle-exclamation'); }), old: (id) => { ui.lastPeek = id; } };
    const sec = (title, icon, items, f) => items?.length ? `<div class="gp-ma-h">${ic(icon)} ${title}</div>${items.map(f).join('')}` : '';
    return { title: `${who}’s Phone`, act, body: `<div class="gp-ma-card"><p>Pick up ${esc(who)}’s phone while they’re not looking and see what’s really on it.</p><label class="gp-ma-chk"><input type="checkbox" id="gp-ma-sneaky" checked> Be extra careful (less chance of getting caught)</label>${busyBtn('peek', 'peek', 'Unlock their phone', 'fa-unlock')}</div>
        ${p ? `${p.caught ? `<div class="gp-ma-card" style="border-color:#d33"><b style="color:#d33">${ic('fa-triangle-exclamation')} ${esc(who)} saw you looking.</b><div class="gp-ma-sm">The story knows.</div></div>` : ''}
            ${sec('Texts', 'fa-message', p.texts, (t) => `<div class="gp-ma-card"><b>${esc(t.with)}</b>${t.lines.map((l) => `<div class="gp-ma-sm" style="color:inherit">${esc(l)}</div>`).join('')}</div>`)}
            ${sec('Recent searches', 'fa-magnifying-glass', p.searches, (x) => `<div class="gp-ma-card">${esc(x)}</div>`)}
            ${sec('Notes', 'fa-note-sticky', p.notes, (x) => `<div class="gp-ma-card"><p>${esc(x)}</p></div>`)}
            ${sec('Camera roll', 'fa-images', p.photos, (x) => `<div class="gp-ma-card gp-ma-row"><span class="gp-ma-dot">${ic('fa-image')}</span><span class="gp-ma-grow">${esc(x)}</span></div>`)}
            ${p.apps.length ? `<div class="gp-ma-h">Most used</div><div class="gp-ma-btns">${p.apps.map((a) => `<span class="gp-ma-chip">${esc(a)}</span>`).join('')}</div>` : ''}` : ''}
        ${s.peeks.length > 1 ? `<div class="gp-ma-h">Earlier peeks</div><div class="gp-ma-btns">${s.peeks.map((x) => btn('old', esc(x.at), '', 'alt', x.id)).join('')}</div>` : ''}` };
};

S.glam = () => {
    const s = M.glam(), t = tab('glam', 'bag'), secs = M.glamSections(), custom = s.mode === 'custom';
    const err = (e) => toast(e.message, 'fa-circle-exclamation');
    const twice = (key, fn) => { if (ui.glamArm === key) { ui.glamArm = ''; fn(); } else { ui.glamArm = key; toast('Tap again to confirm', 'fa-hand-pointer'); } };
    const act = { fill: () => run('fill', async () => toast(`${pl(await M.fillGlam(), 'product')} added`, 'fa-wand-magic')), tick: (id) => { ui.sel.has(id) ? ui.sel.delete(id) : ui.sel.add(id); }, wear: () => { try { M.wearLook([...ui.sel]); toast('Look saved for today', 'fa-check'); } catch (e) { err(e); } }, rm: (id) => { s.bag = s.bag.filter((x) => x.id !== id); ui.sel.delete(id); M.save(); },
        'form:look': (d) => run('look', async () => { const r = await M.doMyMakeup(d.occ); ui.sel = new Set(r.ids); ui.tab.glam = 'bag'; if (r.ids.length) { M.wearLook(r.ids, r.look); toast(r.look || 'Done', 'fa-wand-magic'); } else toast('Fill your makeup bag first', 'fa-circle-exclamation'); }),
        'form:add': (d) => M.addGlam(d.name, d.cat, d.shade), 'form:appt': (d) => { M.bookAppt(d.kind, d.when, d.price, d.where); toast('Booked', 'fa-calendar-check'); },
        // sections
        mode: (m) => { M.glamSetMode(m); ui.glamArm = ''; toast(m === 'custom' ? 'Build your own: add, rename and remove sections' : 'Back to the standard sections', 'fa-layer-group'); },
        secedit: () => { ui.glamEdit = !ui.glamEdit; ui.glamArm = ''; },
        'form:secadd': (d) => { try { M.glamAddSection(d.name); } catch (e) { err(e); } },
        'form:secname': (d) => { try { M.glamRenameSection(d.from, d.name); toast('Renamed', 'fa-pen'); } catch (e) { err(e); } },
        secup: (n) => M.glamMoveSection(n, -1), secdown: (n) => M.glamMoveSection(n, 1),
        secdel: (n) => twice('del:' + n, () => { M.glamRemoveSection(n); toast(`Removed ${n}. Its products moved to Unsorted.`, 'fa-trash'); }),
        secclear: (n) => twice('clear:' + n, () => { const k = M.glamClearSection(n); ui.sel.clear(); toast(`Cleared ${pl(k, 'product')} from ${n}`, 'fa-broom'); }),
        // hair
        hairfill: () => run('hairfill', async () => toast(`${pl(await M.fillHair(), 'hairstyle')} added`, 'fa-scissors')),
        hairwear: (id) => { try { M.wearHair(id); toast('Hair done for today', 'fa-check'); } catch (e) { err(e); } },
        hairrm: (id) => { s.hair = s.hair.filter((x) => x.id !== id); if (s.hairLook?.id === id) delete s.hairLook; M.save(); },
        hairoff: () => { delete s.hairLook; M.save(); },
        'form:hairdo': (d) => run('hairdo', async () => { try { toast(await M.doMyHair(d.occ), 'fa-scissors'); } catch (e) { err(e); } }),
        'form:hairadd': (d) => { M.addHair(d.name, d.kind, d.note); } };
    const clearBtn = (n) => `<button type="button" class="gp-ma-btn alt" style="padding:4px 10px;font-size:12px;min-height:0;width:auto" data-do="secclear" data-arg="${esc(n)}">${ic('fa-broom')} ${ui.glamArm === 'clear:' + n ? 'Tap again' : 'Clear'}</button>`;
    const head = (n) => `<div class="gp-ma-h" style="display:flex;align-items:center;justify-content:space-between;gap:8px">${esc(n)}${clearBtn(n)}</div>`;
    const card = (x) => `<div class="gp-ma-card ${ui.sel.has(x.id) ? 'on' : ''}"><label class="gp-ma-chk"><input type="checkbox" data-do="tick" data-arg="${x.id}" ${ui.sel.has(x.id) ? 'checked' : ''}><span class="gp-ma-grow"><b>${esc(x.name)}</b>${x.shade ? ` <span class="gp-ma-sm">${esc(x.shade)}</span>` : ''}</span>${btn('rm', '', 'fa-xmark', 'alt', x.id)}</label></div>`;
    let body;
    if (t === 'bag') {
        const unsorted = s.bag.filter((x) => !secs.includes(x.cat));
        const modeBar = `<div class="gp-ma-card"><div class="gp-ma-sm">Sections</div><div class="gp-ma-two">${btn('mode', 'Standard', 'fa-table-cells', custom ? 'alt' : '', 'standard')}${btn('mode', 'Build your own', 'fa-layer-group', custom ? '' : 'alt', 'custom')}</div>${custom ? btn('secedit', ui.glamEdit ? 'Done editing' : 'Edit sections', ui.glamEdit ? 'fa-check' : 'fa-pen', 'alt') : ''}</div>`;
        const editor = custom && ui.glamEdit ? `<div class="gp-ma-card">${secs.map((n, i) => `<form class="gp-ma-form" data-form="secname" style="margin:0 0 8px;padding:0;background:none;border:0"><input type="hidden" name="from" value="${esc(n)}"><div style="display:flex;gap:6px;align-items:center"><input name="name" value="${esc(n)}" maxlength="30" style="flex:1;min-width:0"><button class="gp-ma-btn alt" type="submit" style="width:auto" aria-label="Rename ${esc(n)}">${ic('fa-check')}</button>${btn('secup', '', 'fa-arrow-up', 'alt', n, i === 0)}${btn('secdown', '', 'fa-arrow-down', 'alt', n, i === secs.length - 1)}<button type="button" class="gp-ma-btn alt" style="width:auto" data-do="secdel" data-arg="${esc(n)}" aria-label="Remove ${esc(n)}">${ui.glamArm === 'del:' + n ? 'Sure?' : ic('fa-trash')}</button></div></form>`).join('')}
            <form class="gp-ma-form" data-form="secadd" style="margin:0;padding:0;background:none;border:0"><div style="display:flex;gap:6px"><input name="name" required maxlength="30" placeholder="New section, e.g. Perfume, Travel bag" style="flex:1;min-width:0"><button class="gp-ma-btn" type="submit" style="width:auto">${ic('fa-plus')} Add</button></div></form></div>` : '';
        body = `${s.look ? `<div class="gp-ma-card"><div class="gp-ma-sm">Today’s look · ${esc(s.look.at)}</div><b>${esc(s.look.text)}</b></div>` : ''}
        <form class="gp-ma-form" data-form="look"><label>Do my makeup for…<input name="occ" required maxlength="100" placeholder="date night, work, a funeral, the beach"></label>${busyBtn('look', '', 'Do my makeup', 'fa-wand-magic').replace('type="button"', 'type="submit"')}</form>
        ${modeBar}${editor}
        ${s.bag.length ? secs.filter((c) => s.bag.some((x) => x.cat === c)).map((c) => head(c) + s.bag.filter((x) => x.cat === c).map(card).join('')).join('')
            + (unsorted.length ? head('Unsorted') + unsorted.map(card).join('') : '')
            + `<button type="button" class="gp-ma-btn gp-ma-big" data-do="wear">${ic('fa-check')} Wear ticked (${ui.sel.size})</button>` : empty('fa-wand-magic', 'Your makeup bag is empty', 'Fill it from your persona, or add products. Makeup you buy in the Shop lands here.')}
        ${secs.length ? `<form class="gp-ma-form" data-form="add"><label>Product<input name="name" required maxlength="70"></label><div class="gp-ma-two"><label>Section<select name="cat">${secs.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label><label>Shade<input name="shade" maxlength="30"></label></div><button class="gp-ma-btn alt" type="submit">${ic('fa-plus')} Add</button></form>` : `<p class="gp-ma-sm">Add a section first, then you can add products to it.</p>`}`;
    } else if (t === 'hair') {
        const kinds = M.HAIR_KINDS.filter((k) => s.hair.some((x) => x.kind === k));
        body = `${s.hairLook ? `<div class="gp-ma-card gp-ma-row"><span class="gp-ma-grow"><div class="gp-ma-sm">Today’s hair · ${esc(s.hairLook.at)}</div><b>${esc(s.hairLook.text)}</b></span>${btn('hairoff', '', 'fa-xmark', 'alt')}</div>` : ''}
        <form class="gp-ma-form" data-form="hairdo"><label>Do my hair for…<input name="occ" required maxlength="100" placeholder="a date, the gym, a wedding, a lazy Sunday"></label>${busyBtn('hairdo', '', 'Do my hair', 'fa-scissors').replace('type="button"', 'type="submit"')}</form>
        ${busyBtn('hairfill', 'hairfill', 'Fill my hairstyles', 'fa-wand-magic-sparkles', 'alt')}
        ${s.hair.length ? kinds.map((k) => `<div class="gp-ma-h">${k}</div>${s.hair.filter((x) => x.kind === k).map((x) => `<div class="gp-ma-card gp-ma-row ${s.hairLook?.id === x.id ? 'on' : ''}"><span class="gp-ma-grow"><b>${esc(x.name)}</b>${x.note ? `<div class="gp-ma-sm">${esc(x.note)}</div>` : ''}</span>${btn('hairwear', s.hairLook?.id === x.id ? 'Wearing' : 'Wear', 'fa-check', s.hairLook?.id === x.id ? '' : 'alt', x.id)}${btn('hairrm', '', 'fa-xmark', 'alt', x.id)}</div>`).join('')}`).join('') : empty('fa-scissors', 'No hairstyles yet', 'Fill them from your persona, or add your own. Wear one and the story knows how your hair looks today.')}
        <form class="gp-ma-form" data-form="hairadd"><label>Hairstyle<input name="name" required maxlength="60" placeholder="messy bun, space buns, sleek ponytail"></label><div class="gp-ma-two"><label>Kind<select name="kind">${M.HAIR_KINDS.map((k) => `<option>${k}</option>`).join('')}</select></label><label>Note<input name="note" maxlength="120" placeholder="optional"></label></div><button class="gp-ma-btn alt" type="submit">${ic('fa-plus')} Add</button></form>`;
    } else body = `${s.appts.length ? s.appts.map((a) => `<div class="gp-ma-card gp-ma-row"><span class="gp-ma-dot">${ic('fa-calendar-check')}</span><span class="gp-ma-grow"><b>${esc(a.kind)}</b><div class="gp-ma-sm">${esc(a.when)}${a.where ? ` · ${esc(a.where)}` : ''}</div></span><b>${esc(M.money(a.price))}</b></div>`).join('') : ''}
        <form class="gp-ma-form" data-form="appt"><div class="gp-ma-two"><label>What<select name="kind">${Object.keys(M.APPT_PRICES).map((k) => `<option>${k}</option>`).join('')}</select></label><label>Price<input name="price" inputmode="decimal" value="${M.APPT_PRICES.Nails}"></label></div><div class="gp-ma-two"><label>When<input name="when" required maxlength="40" placeholder="Sat 11 AM"></label><label>Where<input name="where" maxlength="60" placeholder="salon name"></label></div><button class="gp-ma-btn" type="submit">${ic('fa-calendar-plus')} Book</button></form>`;
    return { title: 'Glam', tabs: tabs('glam', [['bag', `Makeup bag (${s.bag.length})`], ['hair', `Hairstyles (${s.hair.length})`], ['appts', 'Appointments']]), act, body: (t === 'bag' ? busyBtn('fill', 'fill', 'Fill my makeup bag', 'fa-wand-magic-sparkles', 'gp-ma-big alt') : '') + body };
};

S.homes = () => {
    const s = M.homes(), t = tab('homes', 'search'), v = ui.view.homes && M.findHome(ui.view.homes);
    const act = { 'form:search': (d) => run('search', async () => toast(`${pl(await M.searchHomes(d), 'home')} found`, 'fa-house')), open: (id) => { ui.view.homes = id; }, save: (id) => M.toggleHome(id), tour: (id) => { M.tourHome(id); toast('Viewing booked', 'fa-calendar-check'); }, take: (id) => { M.takeHome(id); toast(M.findHome(id)?.mode === 'buy' ? 'Offer made' : 'Lease signed!', 'fa-key'); } };
    if (v) { const saved = s.saved.some((x) => x.id === v.id); return { title: v.title, back: true, act, body: `<div class="gp-ma-card"><h3>${esc(v.title)}</h3><b>${esc(M.money(v.price))}${v.mode === 'buy' ? '' : ' / month'}</b><div class="gp-ma-sm">${v.beds} bed · ${v.baths} bath · ${esc(v.size)} · ${esc(v.area)}</div><p>${esc(v.desc)}</p><div class="gp-ma-btns">${v.perks.map((p) => `<span class="gp-ma-chip">${esc(p)}</span>`).join('')}</div></div>
        <div class="gp-ma-btns">${btn('tour', 'Book a viewing', 'fa-calendar-check', 'alt', v.id)}${btn('save', saved ? 'Saved' : 'Save', 'fa-heart', 'alt', v.id)}${btn('take', v.mode === 'buy' ? 'Make an offer' : 'Sign the lease', 'fa-key', '', v.id)}</div>` }; }
    const card = (h) => `<button type="button" class="gp-ma-card" data-do="open" data-arg="${h.id}" style="text-align:left;font:inherit;color:inherit;cursor:pointer"><div class="gp-ma-row"><b class="gp-ma-grow">${esc(h.title)}</b><b>${esc(M.money(h.price))}${h.mode === 'buy' ? '' : '/mo'}</b></div><div class="gp-ma-sm">${h.beds} bed · ${h.baths} bath · ${esc(h.area)}</div></button>`;
    return { title: 'House Hunt', tabs: tabs('homes', [['search', 'Search'], ['saved', `Saved (${s.saved.length})`]]), act, body: t === 'saved' ? (s.saved.length ? s.saved.map(card).join('') : empty('fa-heart', 'No saved homes', '')) : `${s.home ? `<div class="gp-ma-card"><div class="gp-ma-sm">${s.home.mode === 'buy' ? 'Offer made on' : 'Your home'}</div><b>${esc(s.home.title)}</b></div>` : ''}
        <form class="gp-ma-form" data-form="search"><div class="gp-ma-two"><label>Rent or buy<select name="mode">${opt('rent', s.mode, 'Rent')}${opt('buy', s.mode, 'Buy')}</select></label><label>Bedrooms<input name="beds" inputmode="numeric"></label><label>Area<input name="area" maxlength="60"></label><label>Budget<input name="budget" maxlength="30"></label></div>${busyBtn('search', '', 'Search homes', 'fa-magnifying-glass').replace('type="button"', 'type="submit"')}</form>
        ${s.listings.map(card).join('')}` };
};

S.owlpost = () => {
    const s = M.owl(), t = tab('owlpost', 'in'), v = ui.view.owlpost && s.letters.find((x) => x.id === ui.view.owlpost);
    const act = { check: () => run('check', async () => toast(`${pl(await M.checkOwls(), 'owl')} arrived`, 'fa-feather')), open: (id) => { ui.view.owlpost = id; }, reply: (id) => run('reply', () => M.owlReply(id)), 'form:send': (d) => { M.sendOwl(d.to, d.text, d.galleons); ui.tab.owlpost = 'out'; toast('Your owl is on its way', 'fa-feather'); } };
    if (v) {
        if (!v.out) v.unread = false;
        const here = v.out ? M.arrived(v) : true;
        return { title: v.out ? `To ${v.who}` : `From ${v.who}`, back: true, act, body: `<div class="gp-ma-card gp-ma-paper"><div class="gp-ma-sm">${esc(v.at)}</div><p>${esc(v.text)}</p></div>
            ${v.out ? (here ? (v.reply ? `<div class="gp-ma-h">${esc(v.who)} wrote back</div><div class="gp-ma-card gp-ma-paper"><p>${esc(v.reply)}</p></div>` : busyBtn('reply', 'reply', 'The owl is back. Open the reply', 'fa-envelope-open', 'gp-ma-big', v.id)) : `<div class="gp-ma-card">${ic('fa-feather')} Still flying. Owls take a while: check back after some story time passes.</div>`) : ''}` };
    }
    const list = s.letters.filter((l) => (t === 'out') === !!l.out);
    return { title: 'Owl Post', tabs: tabs('owlpost', [['in', 'Received'], ['out', 'Sent'], ['new', 'Write']]), act, body: t === 'new'
        ? `<form class="gp-ma-form" data-form="send"><label>To<input name="to" required maxlength="40" value="${esc(M.charName())}"></label><label>Letter<textarea name="text" required></textarea></label><label>Send Galleons with it (optional)<input name="galleons" inputmode="decimal"></label><button class="gp-ma-btn gp-ma-big" type="submit">${ic('fa-feather')} Send by owl</button></form>`
        : `${t === 'in' ? busyBtn('check', 'check', 'Any owls for me?', 'fa-feather') : ''}${list.length ? list.map((l) => `<button type="button" class="gp-ma-card gp-ma-paper" data-do="open" data-arg="${l.id}" style="text-align:left;color:inherit;cursor:pointer"><div class="gp-ma-row"><b class="gp-ma-grow">${l.unread ? '● ' : ''}${esc(l.who)}</b>${l.out ? `<span class="gp-ma-chip">${M.arrived(l) ? (l.reply ? 'Replied' : 'Delivered') : 'In flight'}</span>` : ''}</div><div class="gp-ma-sm">${esc(String(l.text).slice(0, 80))}…</div></button>`).join('') : empty('fa-feather', 'No letters', t === 'in' ? 'Check for owls from people in your story.' : 'Write a letter and send it by owl.')}` };
};

S.howlers = () => {
    const s = M.howlers(), t = tab('howlers', 'in');
    const act = { check: () => run('check', async () => { const n = await M.checkHowlers(); toast(n ? 'A red envelope is smoking…' : 'Nobody is that angry with you (yet)', 'fa-envelope-open-text'); }), open: (id) => { M.openHowler(id); }, 'form:send': (d) => run('send', async () => { await M.sendHowler(d.to, d.why); ui.tab.howlers = 'out'; toast('Howler sent', 'fa-fire'); }) };
    const list = s.items.filter((h) => (t === 'out') === !!h.out);
    return { title: 'Howlers', tabs: tabs('howlers', [['in', 'Received'], ['out', 'Sent'], ['new', 'Send one']]), act, body: t === 'new'
        ? `<form class="gp-ma-form" data-form="send"><label>To<input name="to" required maxlength="40"></label><label>Why are you so angry?<textarea name="why" required></textarea></label>${busyBtn('send', '', 'Send the Howler', 'fa-fire').replace('type="button"', 'type="submit"')}</form>`
        : `${t === 'in' ? busyBtn('check', 'check', 'Check for Howlers', 'fa-envelope-open-text') : ''}${list.length ? list.map((h) => h.out || h.opened ? `<div class="gp-ma-card gp-ma-howl"><div class="gp-ma-sm">${h.out ? 'To' : 'From'} ${esc(h.who)} · ${esc(h.at)}</div><p>${esc(h.text)}</p></div>` : `<div class="gp-ma-card gp-ma-howl"><b>${ic('fa-envelope')} A red envelope from ${esc(h.who)}</b><div class="gp-ma-sm">It’s starting to smoke. Everyone nearby will hear it.</div>${btn('open', 'Open it', 'fa-envelope-open', '', h.id)}</div>`).join('') : empty('fa-envelope-open-text', 'No Howlers', t === 'in' ? 'Behave and you won’t get any.' : 'Send one when someone deserves it.')}` };
};

S.castlemap = () => {
    const s = M.castle(), h = M.storyTime().getHours(), night = h >= 21 || h < 6;
    const act = { read: () => run('read', async () => { await M.readMap(); }), go: (p) => { const r = M.goTo(p); toast(r.caught ? 'Caught out of bed!' : r.night ? 'Nobody saw you…' : `You’re at ${p}`, r.caught ? 'fa-triangle-exclamation' : 'fa-shoe-prints'); }, mischief: () => { s.managed = !s.managed; M.save(); } };
    return { title: 'Castle Map', act, body: `<div class="gp-ma-card gp-ma-paper"><div class="gp-ma-row"><span class="gp-ma-dot">${ic(night ? 'fa-moon' : 'fa-sun')}</span><div class="gp-ma-grow"><b>${night ? 'After curfew' : 'Daytime'}</b><div class="gp-ma-sm">${esc(M.timeText())}${s.me ? ` · you are at ${esc(s.me)}` : ''}</div></div></div>${night ? '<div class="gp-ma-sm">Leaving your common room now could get you caught by someone on patrol.</div>' : ''}</div>
        ${busyBtn('read', 'read', s.places ? 'Look at the map again' : 'Open the map', 'fa-map')}
        ${(s.places || []).map((p) => `<div class="gp-ma-card gp-ma-paper"><div class="gp-ma-row"><b class="gp-ma-grow">${ic('fa-location-dot')} ${esc(p.name)}</b>${btn('go', 'Go here', 'fa-shoe-prints', 'alt', p.name)}</div>${p.people.length ? p.people.map((x) => `<div class="gp-ma-sm" style="color:inherit"><b>${esc(x.name)}</b> · ${esc(x.doing)}</div>`).join('') : '<div class="gp-ma-sm">Nobody here</div>'}</div>`).join('')}
        ${s.at ? `<div class="gp-ma-sm">Map read at ${esc(s.at)}</div>` : ''}` };
};

S.revision = () => {
    const s = M.revision(), t = tab('revision', 'cards'), subj = ui.subject || M.SUBJECTS[0];
    const subjSel = `<label>Subject<select data-subject>${M.SUBJECTS.map((x) => opt(x, subj)).join('')}</select></label>`;
    const deck = s.decks[subj] || [];
    const act = { make: () => run('make', async () => { ui.card = 0; ui.flip = false; toast(pl(await M.makeCards(subj), 'card'), 'fa-layer-group'); }), flip: () => { ui.flip = !ui.flip; }, next: (d) => { ui.card = (ui.card + Number(d) + deck.length) % deck.length; ui.flip = false; },
        quiz: () => run('quiz', async () => { ui.quiz = { subject: subj, qs: await M.makeQuiz(subj), picks: {} }; }), pick: (arg) => { const [q, o] = arg.split('|').map(Number); if (ui.quiz && ui.quiz.picks[q] === undefined) ui.quiz.picks[q] = o; if (ui.quiz && Object.keys(ui.quiz.picks).length === ui.quiz.qs.length) { const sc = ui.quiz.qs.filter((x, i) => ui.quiz.picks[i] === x.answer).length; M.saveScore(ui.quiz.subject, sc, ui.quiz.qs.length); ui.quiz.done = sc; } },
        plan: () => run('plan', async () => toast(`${pl(await M.makePlan(), 'day')} planned`, 'fa-calendar-week')), pdone: (i) => { const d = s.plan[+i]; if (d) { d.done = !d.done; M.save(); } } };
    let body;
    if (t === 'cards') { const c = deck[ui.card]; body = `<div class="gp-ma-form">${subjSel}</div>${c ? `<div class="gp-ma-card gp-ma-flash" data-do="flip">${esc(ui.flip ? c.a : c.q)}<div class="gp-ma-sm">${ui.flip ? 'Answer' : 'Tap to flip'} · ${ui.card + 1}/${deck.length}</div></div><div class="gp-ma-btns">${btn('next', 'Back', 'fa-arrow-left', 'alt', '-1')}${btn('next', 'Next', 'fa-arrow-right', '', '1')}</div>` : ''}${busyBtn('make', 'make', deck.length ? 'New cards' : 'Make flashcards', 'fa-layer-group', 'gp-ma-big alt')}`; }
    else if (t === 'quiz') { const q = ui.quiz; body = `<div class="gp-ma-form">${subjSel}</div>${busyBtn('quiz', 'quiz', 'Start a practice quiz', 'fa-pen')}${q ? q.qs.map((x, i) => `<div class="gp-ma-card"><b>${i + 1}. ${esc(x.q)}</b><div class="gp-ma-btns">${x.options.map((o, j) => { const p = q.picks[i]; const cls = p === undefined ? 'alt' : j === x.answer ? '' : p === j ? 'bad' : 'alt'; return `<button type="button" class="gp-ma-btn ${cls}" data-do="pick" data-arg="${i}|${j}" ${p !== undefined ? 'disabled' : ''}>${esc(o)}</button>`; }).join('')}</div></div>`).join('') + (q.done !== undefined ? `<div class="gp-ma-card"><h3>You got ${q.done}/${q.qs.length}</h3><div class="gp-ma-sm">Saved to your scores.</div></div>` : '') : ''}
        ${s.scores.length ? `<div class="gp-ma-h">Recent scores</div>${s.scores.slice(0, 8).map((x) => `<div class="gp-ma-card gp-ma-row"><span class="gp-ma-grow">${esc(x.subject)}<div class="gp-ma-sm">${esc(x.at)}</div></span><b>${x.score}/${x.of}</b></div>`).join('')}` : ''}`; }
    else body = `${busyBtn('plan', 'plan', s.plan.length ? 'New study plan' : 'Make my study plan', 'fa-calendar-week')}${s.plan.map((d, i) => `<div class="gp-ma-card"><label class="gp-ma-chk ${d.done ? 'gp-ma-done' : ''}"><input type="checkbox" data-do="pdone" data-arg="${i}" ${d.done ? 'checked' : ''}><span><b>${esc(d.day)} · ${esc(d.subject)}</b><div class="gp-ma-sm">${esc(d.task)}</div></span></label></div>`).join('')}`;
    return { title: 'Revision', tabs: tabs('revision', [['cards', 'Flashcards'], ['quiz', 'Quiz'], ['plan', 'Study plan']]), act, body };
};

// ── Home screen ──
/** tile(id, icon, name) → html for each extra app, in list order. */
export function moreTiles(tile) { css(); return M.MORE.map(([id, name, icon]) => tile(id, icon, name)).join(''); }
export function moreBadge(id) {
    try {
        const m = M.store(id);
        if (id === 'mail') return (m.items || []).filter((x) => x.unread).length || '';
        if (id === 'owlpost') return (m.letters || []).filter((x) => x.unread || (x.out && !x.reply && M.arrived(x))).length || '';
        if (id === 'pet') { const p = m.pet; let n = 0; try { n = SillyTavern.getContext().chat.length; } catch { /* none */ } return p && (n - (p.at?.hunger ?? n) > 18 || n - (p.at?.fun ?? n) > 25) ? '!' : ''; }
        if (id === 'howlers') return (m.items || []).filter((x) => !x.out && !x.opened).length || '';
    } catch { /* no chat yet */ }
    return '';
}

// ── For apps that live in their own file (Wand & Broom on the wizard phones) ──
export const kit = { esc, ic, pl, btn, busyBtn, empty, tabs, tab, opt, run: (k, f) => run(k, f), toast: (t, i) => toast(t, i), ui, open: (id) => current?.api.open?.(id) };
const LAZY = { gear: './gear.js', pet: './pet.js', dungeon: './dungeon.js', recurring: './recurring.js', invites: './invites.js', ourlife: './ourlife.js', pledges: './dd-extras.js', schedule: './dd-extras.js', nights: './dd-extras.js', dungeonwear: './dd-extras.js' };

// ── Frame ──
let current = null;
function toast(t, i) { current?.api.toast(t, i); }
async function run(key, fn) {
    if (ui.busy) return;
    ui.busy = key; ui.msg = ''; current?.api.render();
    try { await fn(); } catch (e) { toast(e.message || 'Something went wrong', 'fa-circle-exclamation'); }
    finally { ui.busy = ''; current?.api.changed(); }
}

export function renderMoreApp(screen, id, api) {
    css();
    current = { id, api };
    const [, , icon, color] = info(id);
    if (!S[id] && LAZY[id]) {
        screen.innerHTML = `<div class="gp-ma" style="--a:${color}"><div class="gp-ma-top"><button type="button" class="gp-ma-ib" aria-label="Back">${ic('fa-house')}</button><h2>${esc(info(id)[1])}</h2></div><div class="gp-ma-body">${empty('fa-spinner fa-spin', 'Opening…', '')}</div></div>`;
        screen.querySelector('.gp-ma-ib').onclick = () => api.home();
        import(LAZY[id]).then((m) => { S[id] = m.screens?.[id] || m.screen; if (current?.id === id) api.render(); }).catch((e) => api.toast(e.message, 'fa-circle-exclamation'));
        return;
    }
    let v;
    try { v = S[id](); } catch (e) { console.error('[phone] app failed', e); v = { title: info(id)[1], body: empty('fa-triangle-exclamation', 'Something went wrong', e.message) }; }
    const prev = screen.querySelector('.gp-ma-body')?.scrollTop || 0, same = screen.querySelector('.gp-ma')?.dataset.app === id + (ui.view[id] || '') + (ui.tab[id] || '');
    screen.innerHTML = `<div class="gp-ma" data-app="${esc(id + (ui.view[id] || '') + (ui.tab[id] || ''))}" style="--a:${color}"><div class="gp-ma-top"><button type="button" class="gp-ma-ib" data-do="${v.back ? 'back' : 'home'}" aria-label="Back">${ic(v.back ? 'fa-chevron-left' : 'fa-house')}</button><h2>${esc(v.title)}</h2><span class="gp-ma-ib" aria-hidden="true">${ic(icon)}</span></div>${v.tabs || ''}<div class="gp-ma-body">${v.body}</div></div>`;
    const root = screen.querySelector('.gp-ma'), body = root.querySelector('.gp-ma-body');
    if (same) body.scrollTop = prev;
    body.querySelectorAll('img').forEach((img) => img.addEventListener('error', () => img.remove(), { once: true }));
    const act = v.act || {};
    root.addEventListener('click', (e) => {
        const t = e.target.closest('[data-tab],[data-do]'); if (!t || t.disabled) return;
        if (t.dataset.tab !== undefined) { ui.tab[id] = t.dataset.tab; ui.view[id] = null; ui.sel.clear(); api.render(); return; }
        const n = t.dataset.do;
        if (n === 'home') { ui.view[id] = null; api.home(); return; }
        if (n === 'back') { ui.view[id] = null; api.render(); return; }
        if (!act[n]) return;
        if (t.tagName === 'INPUT') e.stopPropagation();
        const r = act[n](t.dataset.arg, t);
        if (!(r instanceof Promise) && !ui.busy) api.changed();
    });
    root.addEventListener('change', (e) => { if (e.target.matches('[data-gear-item]')) { ui.gearItem = e.target.value; api.render(); return; } if (e.target.name === 'kind' && e.target.form?.price) e.target.form.price.value = M.APPT_PRICES[e.target.value] || ''; if (e.target.matches('[data-subject]')) { ui.subject = e.target.value; ui.card = 0; ui.flip = false; ui.quiz = null; api.render(); } });
    root.addEventListener('submit', (e) => {
        const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
        const fn = act['form:' + f.dataset.form]; if (!fn) return;
        const r = fn(Object.fromEntries(new FormData(f).entries()));
        if (!(r instanceof Promise) && !ui.busy) api.changed();
    });
}
