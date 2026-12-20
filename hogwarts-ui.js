// Screens for the Hogwarts apps (see hogwarts.js for the data).
import {
    HOUSES, HOUSE_STYLE, hogState, hogStore, setHouse, answerInvite, sendHouseChat, houseMembers,
    spellList, potionList, inviteList, standings, gossipList, generateGossip, deleteGossip, houseStats,
} from './hogwarts.js';
import { league } from './hogwarts-world.js';
import { saveMeta } from './state.js';
import { renderSchoolApp, SCHOOL_APPS } from './hogwarts-school-ui.js';
import { renderLifeApp, LIFE_APPS } from './hogwarts-life-ui.js';
import { renderWorldApp, WORLD_APPS } from './hogwarts-world-ui.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ic = (name) => `<i class="fa-solid ${name}" aria-hidden="true"></i>`;
const cap = (s) => String(s || '').replace(/^./, (c) => c.toUpperCase());

const ui = { gossiping: false, houseTab: 'points', potionTab: 'recipes', inviteTab: 'pending', spellOpen: null, potionOpen: null, spellFilter: '', answering: null, sending: false };

export function header(title, extra = '') {
    return `<div class="gp-header gp-hog-header">
        <button type="button" class="gp-iconbtn" data-hog-home aria-label="Home">${ic('fa-chevron-left')}</button>
        <div class="gp-title gp-hog-title">${title}</div>${extra || '<span style="width:34px"></span>'}
    </div>`;
}
export function tabs(list, current, attr) {
    return `<div class="gp-hog-tabs" role="tablist">${list.map(([id, label, badge]) => `<button type="button" role="tab" aria-selected="${id === current}" data-${attr}="${id}">${label}${badge ? `<span class="gp-hog-badge">${badge}</span>` : ''}</button>`).join('')}</div>`;
}
export function crest(house, size = 'md') {
    const st = HOUSE_STYLE[house];
    if (!st) return `<span class="gp-hog-crest gp-hog-crest-${size} gp-hog-crest-none">${ic('fa-hat-wizard')}</span>`;
    return `<span class="gp-hog-crest gp-hog-crest-${size}" style="--hc:${st.color};--ha:${st.accent}">${ic(st.animal)}</span>`;
}
export function keepScroll(screen, html) {
    const prev = screen.querySelector('.gp-hog-scroll')?.scrollTop ?? null;
    screen.innerHTML = html;
    const el = screen.querySelector('.gp-hog-scroll');
    if (el && prev !== null) el.scrollTop = prev;
    return el;
}

export function renderHogwartsApp(screen, id, api) {
    try {
        if (id === 'house') renderHouse(screen, api);
        else if (id === 'spells') renderSpells(screen, api);
        else if (id === 'potions') renderPotions(screen, api);
        else if (id === 'invites') renderInvites(screen, api);
        else if (SCHOOL_APPS.includes(id)) renderSchoolApp(screen, id, api);
        else if (LIFE_APPS.includes(id)) renderLifeApp(screen, id, api);
        else if (WORLD_APPS.includes(id)) renderWorldApp(screen, id, api);
    } catch (e) {
        console.error('[Hogwarts] render failed', e);
        screen.innerHTML = header('Hogwarts') + `<div class="gp-hog-empty">Something went wrong: ${esc(e.message)}</div>`;
    }
    screen.querySelector('[data-hog-home]')?.addEventListener('click', api.home);
}

// ---------- House ----------
function renderHouse(screen, api) {
    const s = hogState();
    const house = s.house;
    const st = HOUSE_STYLE[house];
    const live = [...s.events.values()].filter((e) => e.status !== 'finished').length;
    let body = '';
    if (!house) {
        body = `<div class="gp-hog-sort">
            ${crest('', 'lg')}
            <h3>Which house are you in?</h3>
            <p>Pick your house, or get sorted in the story and the phone will follow.</p>
            <div class="gp-hog-house-pick">${HOUSES.map((h) => `<button type="button" data-hog-house="${h}" style="--hc:${HOUSE_STYLE[h].color};--ha:${HOUSE_STYLE[h].accent}">${crest(h, 'sm')}<b>${h}</b><small>${HOUSE_STYLE[h].motto}</small></button>`).join('')}</div>
        </div>`;
    } else if (ui.houseTab === 'points') {
        const rows = standings(s);
        const top = Math.max(1, ...rows.map((r) => Math.abs(r.points)));
        body = `<div class="gp-hog-card gp-hog-cup">
            <div class="gp-hog-card-title">${ic('fa-trophy')} House Cup</div>
            ${rows.map((r, i) => `<div class="gp-hog-standing${r.house === house ? ' gp-hog-mine' : ''}" style="--hc:${HOUSE_STYLE[r.house].color};--ha:${HOUSE_STYLE[r.house].accent}">
                <span class="gp-hog-rank">${i + 1}</span>${crest(r.house, 'sm')}
                <span class="gp-hog-standing-name">${r.house}</span>
                <span class="gp-hog-bar"><i style="width:${Math.max(4, Math.round(Math.max(0, r.points) / top * 100))}%"></i></span>
                <b>${r.points}</b>
            </div>`).join('')}
        </div>
        <div class="gp-hog-section">Recent points</div>
        ${s.pointLog.length ? s.pointLog.slice(-40).reverse().map((p) => `<div class="gp-hog-row">
            <span class="gp-hog-amount ${p.amount > 0 ? 'gp-hog-up' : 'gp-hog-down'}">${p.amount > 0 ? '+' : ''}${p.amount}</span>
            <span class="gp-hog-row-main"><b>${esc(p.house)}</b>${p.reason ? ` · ${esc(p.reason)}` : ''}<small>${[p.by && 'by ' + p.by, p.student && 'for ' + p.student].filter(Boolean).map(esc).join(' · ')}</small></span>
        </div>`).join('') : '<div class="gp-hog-empty">No points given or taken yet. They show up here as soon as a professor awards or deducts them in the story.</div>'}`;
    } else if (ui.houseTab === 'tournaments') {
        const evs = [...s.events.values()].sort((a, b) => b.index - a.index);
        body = evs.length ? evs.map((e) => {
            const scores = Object.entries(e.scores).sort((a, b) => b[1] - a[1]);
            return `<div class="gp-hog-card">
                <div class="gp-hog-card-title">${ic(/quidditch/i.test(e.kind + e.name) ? 'fa-broom' : /duel/i.test(e.kind + e.name) ? 'fa-wand-sparkles' : 'fa-trophy')} ${esc(e.name)}
                    <span class="gp-hog-pill ${e.status === 'finished' ? '' : 'gp-hog-live'}">${e.status === 'finished' ? 'Final' : 'Live'}</span></div>
                ${scores.length ? scores.map(([who, n]) => `<div class="gp-hog-score${HOUSE_STYLE[who] ? '' : ' gp-hog-team'}"${HOUSE_STYLE[who] ? ` style="--hc:${HOUSE_STYLE[who].color};--ha:${HOUSE_STYLE[who].accent}"` : ''}>${HOUSE_STYLE[who] ? crest(who, 'xs') : ic('fa-people-group')}<span>${esc(who)}${e.winner === who ? ` ${ic('fa-crown')}` : ''}</span><b>${n}</b></div>`).join('') : '<div class="gp-hog-muted">No score yet</div>'}
                ${e.notes.length ? `<ul class="gp-hog-notes">${e.notes.slice(-4).map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
            </div>`;
        }).join('') : '<div class="gp-hog-empty">No tournaments or matches yet. Quidditch scores, duels and contests from the story appear here.</div>';
    } else if (ui.houseTab === 'chat') {
        const me = (() => { try { return SillyTavern.getContext().name1 || 'You'; } catch { return 'You'; } })();
        body = `<div class="gp-hog-chat">${s.chat.length ? s.chat.slice(-120).map((c) => `<div class="gp-hog-msg${c.mine ? ' gp-hog-msg-mine' : ''}">
            ${c.mine ? '' : `<small>${esc(c.from)}</small>`}<span>${esc(c.text)}</span></div>`).join('') : `<div class="gp-hog-empty">The ${esc(house)} group chat is quiet. Say hi to your housemates!</div>`}
            ${ui.sending ? '<div class="gp-hog-msg gp-hog-typing"><span>…</span></div>' : ''}</div>`;
        void me;
    } else if (ui.houseTab === 'gossip') {
        const list = gossipList(s);
        body = `<div class="gp-hog-card gp-hog-gossip-head">${ic('fa-comment-dots')}<span class="gp-hog-row-main"><b>Common room whispers</b><small>What ${esc(house)} is saying. Not all of it is true.</small></span>
            <button type="button" class="gp-hog-accept" data-hog-gossip ${ui.gossiping ? 'disabled' : ''}>${ui.gossiping ? ic('fa-spinner fa-spin') : ic('fa-ear-listen')} Listen in</button></div>
            ${list.length ? list.slice(0, 40).map((g) => `<div class="gp-hog-gossip gp-hog-heat-${g.heat}">
                <div class="gp-hog-gossip-top"><span class="gp-hog-heat" title="How juicy">${'🔥'.repeat(g.heat)}</span>${g.about ? `<b>${esc(g.about)}</b>` : ''}${g.story ? '<span class="gp-hog-pill">Overheard</span>' : ''}</div>
                <p>“${esc(g.text)}”</p>
                <small>${g.source && !/^anon/i.test(g.source) ? 'heard from ' + esc(g.source) : 'source unknown'}</small>
                ${g.story ? '' : `<button type="button" class="gp-hog-gossip-x" data-hog-gossip-del="${esc(g.id)}" aria-label="Forget this rumour">${ic('fa-xmark')}</button>`}
            </div>`).join('') : '<div class="gp-hog-empty">No gossip yet. Tap “Listen in” to hear what your housemates are whispering about, or wait for rumours to start in the story.</div>'}`;
    } else {
        const members = houseMembers(s);
        const hs = houseStats(s);
        const lg = (() => { try { return league(s).find((r) => r.team === house); } catch { return null; } })();
        const stat = (n, label) => `<div><b>${n}</b><small>${label}</small></div>`;
        body = `<div class="gp-hog-card gp-hog-info" style="--hc:${st.color};--ha:${st.accent}">
            ${crest(house, 'lg')}<h3>${esc(house)}</h3><p>${esc(st.motto)}</p>
        </div>
        <div class="gp-hog-section">${ic('fa-chart-simple')} House stats</div>
        <div class="gp-hog-card gp-hog-statgrid">
            ${stat(hs.rank ? ['1st', '2nd', '3rd', '4th'][hs.rank - 1] : '–', 'in the House Cup')}
            ${stat(hs.total, 'house points')}
            ${stat(hs.rank === 1 ? (hs.gap > 0 ? '+' + hs.gap : '–') : '−' + hs.gap, hs.rank === 1 ? 'lead over 2nd' : 'behind 1st')}
            ${stat('+' + hs.gained, 'points won')}
            ${stat('−' + hs.lost, 'points lost')}
            ${stat((hs.mine > 0 ? '+' : '') + hs.mine, 'won by you')}
            ${stat(`${hs.wins}/${hs.played}`, 'contests won')}
            ${stat(lg ? `${lg.won}–${lg.lost}` : '0–0', 'Quidditch record')}
            ${stat(hs.housemates, 'housemates')}
        </div>
        ${hs.best ? `<div class="gp-hog-row"><span class="gp-hog-amount gp-hog-up">+${hs.best.amount}</span><span class="gp-hog-row-main"><b>Best moment</b><small>${esc(hs.best.reason || 'points awarded')}${hs.best.student ? ' · ' + esc(hs.best.student) : ''}</small></span></div>` : ''}
        ${hs.worst ? `<div class="gp-hog-row"><span class="gp-hog-amount gp-hog-down">${hs.worst.amount}</span><span class="gp-hog-row-main"><b>Worst moment</b><small>${esc(hs.worst.reason || 'points taken')}${hs.worst.student ? ' · ' + esc(hs.worst.student) : ''}</small></span></div>` : ''}
        ${hs.earners.length ? `<div class="gp-hog-section">${ic('fa-medal')} Top point winners</div>${hs.earners.map(([who, n], i) => `<div class="gp-hog-row"><span class="gp-hog-rank">${i + 1}</span><span class="gp-hog-row-main"><b>${esc(who)}</b></span><b>${n > 0 ? '+' : ''}${n}</b></div>`).join('')}` : ''}
        <div class="gp-hog-section">Housemates you've talked to</div>
        ${members.length ? `<div class="gp-hog-chips">${members.map((m) => `<span>${esc(m)}</span>`).join('')}</div>` : '<div class="gp-hog-muted">Nobody yet.</div>'}
        <div class="gp-hog-section">Change house</div>
        <div class="gp-hog-chips">${HOUSES.map((h) => `<button type="button" data-hog-house="${h}" aria-pressed="${h === house}">${h}</button>`).join('')}</div>`;
    }
    const composer = house && ui.houseTab === 'chat' ? `<form class="gp-hog-composer" data-hog-send>
        <input id="gp-hog-chat-input" type="text" placeholder="Message ${esc(house)}…" autocomplete="off" maxlength="600" ${ui.sending ? 'disabled' : ''}>
        <button type="submit" class="gp-iconbtn" aria-label="Send" ${ui.sending ? 'disabled' : ''}>${ic('fa-paper-plane')}</button></form>` : '';
    const el = keepScroll(screen, `<div class="gp-hog gp-hog-house"${st ? ` style="--hc:${st.color};--ha:${st.accent}"` : ''}>
        ${header(house ? `${crest(house, 'xs')} ${esc(house)}` : 'House')}
        ${house ? tabs([['points', 'Points'], ['tournaments', 'Matches', live || ''], ['chat', 'Chat'], ['gossip', 'Gossip'], ['info', 'Stats']], ui.houseTab, 'hog-tab') : ''}
        <div class="gp-hog-scroll">${body}</div>${composer}
    </div>`);
    if (ui.houseTab === 'chat' && el) el.scrollTop = el.scrollHeight;
    screen.querySelectorAll('[data-hog-tab]').forEach((b) => b.onclick = () => { ui.houseTab = b.dataset.hogTab; api.render(); });
    screen.querySelectorAll('[data-hog-house]').forEach((b) => b.onclick = () => { setHouse(b.dataset.hogHouse); ui.houseTab = 'points'; api.changed(); api.toast(`Welcome to ${b.dataset.hogHouse}!`, 'fa-hat-wizard'); });
    screen.querySelector('[data-hog-gossip]')?.addEventListener('click', async () => {
        if (ui.gossiping) return;
        ui.gossiping = true; api.render();
        try { const n = await generateGossip(); api.toast(`${n} new rumour${n === 1 ? '' : 's'}`, 'fa-comment-dots'); } catch (err) { api.toast(err.message || 'Could not listen in', 'fa-circle-exclamation'); }
        ui.gossiping = false; api.changed();
    });
    screen.querySelectorAll('[data-hog-gossip-del]').forEach((b) => b.onclick = () => { deleteGossip(b.dataset.hogGossipDel); api.render(); });
    const form = screen.querySelector('[data-hog-send]');
    if (form) form.onsubmit = async (e) => {
        e.preventDefault();
        const input = form.querySelector('input');
        const text = input.value.trim();
        if (!text || ui.sending) return;
        input.value = '';
        ui.sending = true;
        api.render();
        try { await sendHouseChat(text); } catch (err) { api.toast(err.message || 'Message failed', 'fa-circle-exclamation'); }
        ui.sending = false;
        api.changed();
    };
}

// ---------- Spellbook ----------
const STATUS_ICON = { 'heard of': 'fa-ear-listen', learning: 'fa-book-open', learned: 'fa-wand-magic-sparkles', mastered: 'fa-star' };
function renderSpells(screen, api) {
    const s = hogState();
    const all = spellList(s);
    const open = ui.spellOpen && all.find((x) => x.name === ui.spellOpen);
    if (open) {
        keepScroll(screen, `<div class="gp-hog gp-hog-parchment">
            ${header('Spellbook')}
            <div class="gp-hog-scroll"><article class="gp-hog-page">
                <div class="gp-hog-page-kicker">${esc(open.type || 'Spell')}</div>
                <h2>${esc(open.name)}</h2>
                ${open.incantation && open.incantation.toLowerCase() !== open.name.toLowerCase() ? `<div class="gp-hog-incant">“${esc(open.incantation)}”</div>` : ''}
                <div class="gp-hog-status gp-hog-st-${open.status.replace(' ', '-')}">${ic(STATUS_ICON[open.status])} ${cap(open.status)}${open.casts ? ` · cast ${open.casts}×` : ''}</div>
                ${open.effect ? `<h4>Effect</h4><p>${esc(open.effect)}</p>` : ''}
                ${open.movement ? `<h4>Wand movement</h4><p>${esc(open.movement)}</p>` : ''}
                ${open.teacher ? `<h4>Learned from</h4><p>${esc(open.teacher)}</p>` : ''}
                ${open.lastResult ? `<h4>Last attempt</h4><p>${esc(cap(open.lastResult))}</p>` : ''}
                ${open.notes.length ? `<h4>Notes</h4><ul>${open.notes.slice(-8).map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
            </article></div>
        </div>`);
        screen.querySelector('[data-hog-home]').onclick = (e) => { e.stopImmediatePropagation(); ui.spellOpen = null; api.render(); };
        return;
    }
    const q = ui.spellFilter.toLowerCase();
    const shown = q ? all.filter((x) => [x.name, x.incantation, x.effect, x.type].join(' ').toLowerCase().includes(q)) : all;
    const groups = ['mastered', 'learned', 'learning', 'heard of'].map((st) => [st, shown.filter((x) => x.status === st)]).filter(([, l]) => l.length);
    keepScroll(screen, `<div class="gp-hog gp-hog-parchment">
        ${header('Spellbook', `<span class="gp-hog-count">${all.length}</span>`)}
        ${all.length > 5 ? `<label class="gp-hog-search">${ic('fa-magnifying-glass')}<input id="gp-hog-spell-search" type="search" placeholder="Search spells" value="${esc(ui.spellFilter)}"></label>` : ''}
        <div class="gp-hog-scroll">
        ${groups.length ? groups.map(([st, list]) => `<div class="gp-hog-section">${ic(STATUS_ICON[st])} ${cap(st)}</div>
            ${list.map((x) => `<button type="button" class="gp-hog-row gp-hog-spell" data-hog-spell="${esc(x.name)}">
                <span class="gp-hog-sigil">${ic(STATUS_ICON[x.status])}</span>
                <span class="gp-hog-row-main"><b>${esc(x.name)}</b><small>${esc(x.effect || x.type || '')}</small></span>
                ${x.casts ? `<span class="gp-hog-casts">${x.casts}×</span>` : ''}${ic('fa-chevron-right')}
            </button>`).join('')}`).join('')
            : `<div class="gp-hog-empty">${q ? 'No spells match.' : 'Your spellbook is empty. Spells appear here the moment your character learns, hears about or casts one in the story.'}</div>`}
        </div>
    </div>`);
    screen.querySelectorAll('[data-hog-spell]').forEach((b) => b.onclick = () => { ui.spellOpen = b.dataset.hogSpell; api.render(); });
    const search = screen.querySelector('#gp-hog-spell-search');
    if (search) search.oninput = () => {
        ui.spellFilter = search.value;
        const pos = search.selectionStart;
        api.render();
        const again = screen.querySelector('#gp-hog-spell-search');
        if (again) { again.focus(); again.setSelectionRange(pos, pos); }
    };
}

// ---------- Potions Journal ----------
const RESULT_ICON = { success: 'fa-circle-check', perfect: 'fa-star', good: 'fa-circle-check', passable: 'fa-circle-half-stroke', brewed: 'fa-flask', poor: 'fa-circle-exclamation', failed: 'fa-circle-xmark', disaster: 'fa-skull', exploded: 'fa-explosion' };
const resultClass = (r) => (['failed', 'disaster', 'exploded', 'poor'].includes(r) ? 'gp-hog-down' : 'gp-hog-up');
function renderPotions(screen, api) {
    const s = hogState();
    const pots = potionList(s);
    const open = ui.potionOpen && pots.find((x) => x.name === ui.potionOpen);
    if (open) {
        const have = (ing) => [...s.ingredients.values()].find((x) => x.name.toLowerCase() === ing.toLowerCase());
        keepScroll(screen, `<div class="gp-hog gp-hog-parchment gp-hog-potion">
            ${header('Potions')}
            <div class="gp-hog-scroll"><article class="gp-hog-page">
                <div class="gp-hog-page-kicker">${esc(open.difficulty ? cap(open.difficulty) + ' potion' : 'Potion')}</div>
                <h2>${esc(open.name)}</h2>
                ${open.effect ? `<p>${esc(open.effect)}</p>` : ''}
                ${open.ingredients.length ? `<h4>Ingredients</h4><ul class="gp-hog-ings">${open.ingredients.map((i) => { const h = have(i); return `<li class="${h && h.qty > 0 ? 'gp-hog-have' : ''}">${esc(i)}${h ? ` <small>×${h.qty} in stock</small>` : ''}</li>`; }).join('')}</ul>` : ''}
                ${open.steps ? `<h4>Method</h4><p>${esc(open.steps)}</p>` : ''}
                ${open.teacher ? `<h4>Taught by</h4><p>${esc(open.teacher)}</p>` : ''}
                ${open.brews ? `<h4>Brewed ${open.brews}×</h4>` : ''}
                ${open.last ? `<p class="${resultClass(open.last.result)}">${ic(RESULT_ICON[open.last.result] || 'fa-flask')} Last brew: ${esc(cap(open.last.result))}${open.last.quality ? ` · ${esc(open.last.quality)}` : ''}</p>` : ''}
                ${open.notes.length ? `<h4>Notes</h4><ul>${open.notes.slice(-8).map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
            </article></div>
        </div>`);
        screen.querySelector('[data-hog-home]').onclick = (e) => { e.stopImmediatePropagation(); ui.potionOpen = null; api.render(); };
        return;
    }
    const ings = [...s.ingredients.values()].sort((a, b) => a.name.localeCompare(b.name));
    let body;
    if (ui.potionTab === 'recipes') {
        body = pots.length ? pots.map((p) => `<button type="button" class="gp-hog-row" data-hog-potion="${esc(p.name)}">
            <span class="gp-hog-sigil">${ic('fa-flask')}</span>
            <span class="gp-hog-row-main"><b>${esc(p.name)}</b><small>${esc(p.effect || (p.ingredients.length ? p.ingredients.length + ' ingredients' : ''))}</small></span>
            ${p.brews ? `<span class="gp-hog-casts">${p.brews}×</span>` : ''}${ic('fa-chevron-right')}</button>`).join('')
            : '<div class="gp-hog-empty">No recipes yet. When your character is taught a potion or finds a recipe in the story, it is written down here.</div>';
    } else if (ui.potionTab === 'stores') {
        body = ings.length ? `<div class="gp-hog-card">${ings.map((i) => `<div class="gp-hog-ing${i.qty ? '' : ' gp-hog-out'}"><span>${ic('fa-leaf')} ${esc(i.name)}${i.note ? `<small>${esc(i.note)}</small>` : ''}</span><b>×${i.qty}</b></div>`).join('')}</div>`
            : '<div class="gp-hog-empty">Your ingredient cupboard is empty. Ingredients you buy, find, are given or use up in the story are counted here.</div>';
    } else {
        body = s.brews.length ? s.brews.slice().reverse().map((b) => `<div class="gp-hog-row">
            <span class="gp-hog-sigil ${resultClass(b.result)}">${ic(RESULT_ICON[b.result] || 'fa-flask')}</span>
            <span class="gp-hog-row-main"><b>${esc(b.potion)}</b> · ${esc(cap(b.result))}<small>${esc([b.quality, b.note].filter(Boolean).join(' · '))}</small></span></div>`).join('')
            : '<div class="gp-hog-empty">Nothing brewed yet. Every attempt in the story, good or explosive, goes in this log.</div>';
    }
    keepScroll(screen, `<div class="gp-hog gp-hog-parchment gp-hog-potion">
        ${header('Potions Journal')}
        ${tabs([['recipes', 'Recipes', pots.length || ''], ['stores', 'Ingredients', ings.filter((i) => i.qty > 0).length || ''], ['log', 'Brewing log', s.brews.length || '']], ui.potionTab, 'hog-ptab')}
        <div class="gp-hog-scroll">${body}</div>
    </div>`);
    screen.querySelectorAll('[data-hog-ptab]').forEach((b) => b.onclick = () => { ui.potionTab = b.dataset.hogPtab; api.render(); });
    screen.querySelectorAll('[data-hog-potion]').forEach((b) => b.onclick = () => { ui.potionOpen = b.dataset.hogPotion; api.render(); });
}

// ---------- Invitations ----------
function renderInvites(screen, api) {
    const s = hogState();
    const all = inviteList(s);
    const pending = all.filter((i) => i.status === 'pending');
    const answered = all.filter((i) => i.status !== 'pending');
    const list = ui.inviteTab === 'pending' ? pending : answered;
    const card = (i) => `<div class="gp-hog-invite gp-hog-${i.status}">
        <div class="gp-hog-seal">${ic('fa-envelope-open-text')}</div>
        <div class="gp-hog-invite-from">${esc(i.from)} invites you to</div>
        <h3>${esc(i.event)}</h3>
        ${[i.when && `${ic('fa-clock')} ${esc(i.when)}`, i.where && `${ic('fa-location-dot')} ${esc(i.where)}`, i.dress && `${ic('fa-shirt')} ${esc(i.dress)}`].filter(Boolean).map((x) => `<div class="gp-hog-invite-meta">${x}</div>`).join('')}
        ${i.text ? `<blockquote>${esc(i.text)}</blockquote>` : ''}
        ${i.status === 'pending' ? (ui.answering && ui.answering.id === i.id ? `<form class="gp-hog-answer" data-hog-answer="${i.id}">
                <div class="gp-hog-answer-title">${ui.answering.status === 'accepted' ? 'Accept' : 'Decline'} with a note (optional)</div>
                <textarea id="gp-hog-note-${i.id}" rows="2" maxlength="300" placeholder="${ui.answering.status === 'accepted' ? 'I’d love to!' : 'Sorry, I can’t…'}"></textarea>
                <div class="gp-hog-actions"><button type="button" data-hog-cancel>Back</button><button type="submit" class="gp-hog-${ui.answering.status === 'accepted' ? 'accept' : 'decline'}">Send ${ui.answering.status === 'accepted' ? 'acceptance' : 'regrets'}</button></div>
            </form>` : `<div class="gp-hog-actions"><button type="button" class="gp-hog-decline" data-hog-reply="declined" data-id="${i.id}">${ic('fa-xmark')} Decline</button><button type="button" class="gp-hog-accept" data-hog-reply="accepted" data-id="${i.id}">${ic('fa-check')} Accept</button></div>`)
        : `<div class="gp-hog-answered">${ic(i.status === 'accepted' ? 'fa-circle-check' : 'fa-circle-xmark')} You ${i.status}${i.note ? `: “${esc(i.note)}”` : ''}
            <button type="button" data-hog-undo="${i.id}">Change answer</button></div>`}
    </div>`;
    keepScroll(screen, `<div class="gp-hog gp-hog-invites">
        ${header('Invitations')}
        ${tabs([['pending', 'Waiting', pending.length || ''], ['answered', 'Answered']], ui.inviteTab, 'hog-itab')}
        <div class="gp-hog-scroll">${list.length ? list.map(card).join('') : `<div class="gp-hog-empty">${ui.inviteTab === 'pending' ? 'No invitations waiting. When someone invites you to a ball, a Hogsmeade trip, a party or a date in the story, it lands here for you to accept or decline.' : 'You haven’t answered any invitations yet.'}</div>`}</div>
    </div>`);
    screen.querySelectorAll('[data-hog-itab]').forEach((b) => b.onclick = () => { ui.inviteTab = b.dataset.hogItab; ui.answering = null; api.render(); });
    screen.querySelectorAll('[data-hog-reply]').forEach((b) => b.onclick = () => { ui.answering = { id: b.dataset.id, status: b.dataset.hogReply }; api.render(); screen.querySelector('textarea')?.focus(); });
    screen.querySelector('[data-hog-cancel]')?.addEventListener('click', () => { ui.answering = null; api.render(); });
    screen.querySelectorAll('[data-hog-undo]').forEach((b) => b.onclick = () => {
        const store = hogStore();
        delete store.answers[b.dataset.hogUndo];
        saveMeta();
        ui.inviteTab = 'pending';
        api.changed();
    });
    const form = screen.querySelector('[data-hog-answer]');
    if (form) form.onsubmit = (e) => {
        e.preventDefault();
        const inv = all.find((x) => x.id === form.dataset.hogAnswer);
        if (!inv || !ui.answering) return;
        const status = ui.answering.status;
        answerInvite(inv.id, status, form.querySelector('textarea').value);
        ui.answering = null;
        api.toast(status === 'accepted' ? `Accepted ${inv.from}’s invitation` : `Declined ${inv.from}’s invitation`, status === 'accepted' ? 'fa-circle-check' : 'fa-circle-xmark');
        api.changed();
    };
}
