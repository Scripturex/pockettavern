// Screens for Wand, Patronus & Animagus, Greenhouse, Divination, Magical Creatures, Chocolate Frog Cards,
// Quidditch and Ministry Alerts (data in hogwarts-world.js).
import {
    WORLD_APPS, worldState, worldStore, WAND_CORES, saveWand, PATRONUS_STAGES, ANIMAGUS_STAGES, saveMemory,
    PLANT_STAGES, CARE_ACTIONS, careForPlant, DIVINATION_METHODS, readFortune, markFulfilled, DANGER, PET_ACTIONS, careForPet,
    FROG_CARDS, frogsLeft, openFrog, ownedCards, POSITIONS, saveTeam, league, markRead,
} from './hogwarts-world.js';
import { hogState, spellList, HOUSE_STYLE } from './hogwarts.js';
import { esc, ic, header, tabs, keepScroll, crest } from './hogwarts-ui.js';

export { WORLD_APPS };
const ui = { editWand: false, divTab: 'readings', reading: false, creatureTab: 'pets', frogResult: null, quidTab: 'league', editTeam: false, ministryOpen: null };
const cap = (t) => String(t || '').replace(/^./, (c) => c.toUpperCase());
const ago = (at) => { const m = Math.round((Date.now() - at) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };

export function renderWorldApp(screen, id, api) {
    const fn = { wand: renderWand, patronus: renderPatronus, greenhouse: renderGreenhouse, divination: renderDivination, creatures: renderCreatures, frogcards: renderFrogs, quidditch: renderQuidditch, ministry: renderMinistry }[id];
    fn?.(screen, api);
}

// ---------- Wand ----------
function renderWand(screen, api) {
    const w = worldState();
    const wd = w.wand;
    const s = hogState();
    const casts = spellList(s).reduce((n, x) => n + (x.casts || 0), 0);
    const known = wd.wood || wd.core;
    const lore = WAND_CORES.find(([re]) => re.test(wd.core || ''))?.[1];
    let body;
    if (ui.editWand || !known) {
        const v = worldStore().wand;
        body = `<form class="gp-hog-plan" data-hog-wand>
            ${!known && !ui.editWand ? '<div class="gp-hog-sort"><span class="gp-hog-crest gp-hog-crest-lg gp-hog-crest-none">' + ic('fa-wand-sparkles') + '</span><h3>No wand on record</h3><p>When your character gets their wand in the story, its details appear here. Or write them in yourself.</p></div>' : ''}
            ${[['wood', 'Wood', 'Holly, vine, willow…'], ['core', 'Core', 'Phoenix feather, dragon heartstring, unicorn hair…'], ['length', 'Length', '11 inches'], ['flexibility', 'Flexibility', 'Supple, rigid, swishy…'], ['maker', 'Wandmaker', 'Who made it']].map(([f, l, ph]) => `<label class="gp-hog-field"><span>${l}</span><input name="${f}" maxlength="80" placeholder="${ph}" value="${esc(v[f] || '')}"></label>`).join('')}
            <button type="submit" class="gp-hog-big">${ic('fa-check')} Save wand</button>
            ${ui.editWand ? '<button type="button" class="gp-hog-link" data-hog-wand-cancel>Cancel</button>' : ''}
        </form>`;
    } else {
        body = `<div class="gp-hog-wandcard${wd.broken ? ' gp-hog-broken' : ''}">
                <div class="gp-hog-wand-art" aria-hidden="true"><i></i></div>
                <h3>${esc([wd.wood, wd.core].filter(Boolean).join(' and '))}</h3>
                <p>${esc([wd.length, wd.flexibility].filter(Boolean).join(', '))}</p>
                ${wd.maker ? `<small>Made by ${esc(wd.maker)}</small>` : ''}
                ${wd.broken ? `<div class="gp-hog-pill gp-hog-live">${ic('fa-heart-crack')} Broken</div>` : ''}
            </div>
            ${lore ? `<div class="gp-hog-card"><div class="gp-hog-card-title">${ic('fa-book-open')} Wand lore</div><p class="gp-hog-muted">${esc(lore)}</p></div>` : ''}
            <div class="gp-hog-card gp-hog-wandstats"><div><b>${casts}</b><small>spells cast</small></div><div><b>${spellList(s).length}</b><small>spells known</small></div></div>
            ${wd.history.length ? `<div class="gp-hog-section">History</div>${wd.history.slice().reverse().map((h) => `<div class="gp-hog-row"><span class="gp-hog-sigil">${ic(h.event === 'broken' ? 'fa-heart-crack' : h.event === 'repaired' ? 'fa-screwdriver-wrench' : 'fa-wand-sparkles')}</span><span class="gp-hog-row-main"><b>${esc(cap(h.event))}</b><small>${esc(h.note)}</small></span></div>`).join('')}` : ''}
            <button type="button" class="gp-hog-link" data-hog-wand-edit>${ic('fa-pen')} Edit details</button>`;
    }
    keepScroll(screen, `<div class="gp-hog gp-hog-parchment gp-hog-wand">${header('Wand')}<div class="gp-hog-scroll">${body}</div></div>`);
    screen.querySelector('[data-hog-wand-edit]')?.addEventListener('click', () => { ui.editWand = true; api.render(); });
    screen.querySelector('[data-hog-wand-cancel]')?.addEventListener('click', () => { ui.editWand = false; api.render(); });
    const form = screen.querySelector('[data-hog-wand]');
    if (form) form.onsubmit = (e) => {
        e.preventDefault();
        saveWand(Object.fromEntries(['wood', 'core', 'length', 'flexibility', 'maker'].map((f) => [f, form.elements[f].value])));
        ui.editWand = false;
        api.toast('Wand saved', 'fa-wand-sparkles');
        api.changed();
    };
}

// ---------- Patronus & Animagus ----------
function steps(list, current) {
    const at = list.indexOf(current);
    return `<div class="gp-hog-steps">${list.map((x, i) => `<span class="${i <= at ? 'gp-hog-step-done' : ''}${i === at ? ' gp-hog-step-now' : ''}"><i></i><small>${esc(cap(x))}</small></span>`).join('')}</div>`;
}
function renderPatronus(screen, api) {
    const w = worldState();
    const st = worldStore();
    const p = w.patronus;
    const a = w.animagus;
    keepScroll(screen, `<div class="gp-hog gp-hog-patronus">
        ${header('Patronus')}
        <div class="gp-hog-scroll">
            <div class="gp-hog-patronus-glow gp-hog-pat-${p.status}">${ic('fa-paw')}<b>${p.form ? esc(cap(p.form)) : p.status === 'none' ? 'Not yet cast' : 'Form unknown'}</b><small>${esc(cap(p.status === 'none' ? 'no patronus yet' : p.status))}${p.attempts ? ` · ${p.attempts} attempt${p.attempts === 1 ? '' : 's'}` : ''}</small></div>
            ${steps(PATRONUS_STAGES.slice(1), p.status)}
            <form class="gp-hog-plan" data-hog-memory>
                <label class="gp-hog-field"><span>${ic('fa-sun')} Your happiest memory</span><textarea name="memory" rows="2" maxlength="300" placeholder="The memory you’ll reach for when you cast it">${esc(st.memory)}</textarea></label>
                <button type="submit" class="gp-hog-link">${ic('fa-floppy-disk')} Keep this memory</button>
            </form>
            ${p.memories.length ? `<div class="gp-hog-section">Memories tried</div><ul class="gp-hog-notes">${p.memories.slice(-5).map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
            <div class="gp-hog-section">${ic('fa-cat')} Animagus</div>
            ${a.stage ? `<div class="gp-hog-card"><b>${a.form ? esc(cap(a.form)) : 'Animal not yet known'}</b>${steps(ANIMAGUS_STAGES, a.stage)}${a.notes.length ? `<ul class="gp-hog-notes">${a.notes.slice(-4).map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}</div>`
            : '<div class="gp-hog-muted gp-hog-pad">Not training. Becoming an Animagus takes months: a mandrake leaf kept in the mouth for a month, a potion, and a lightning storm. If your character starts, it shows here.</div>'}
        </div>
    </div>`);
    const f = screen.querySelector('[data-hog-memory]');
    f.onsubmit = (e) => { e.preventDefault(); saveMemory(f.elements.memory.value); api.toast('Memory kept close', 'fa-sun'); api.changed(); };
}

// ---------- Herbology Greenhouse ----------
function renderGreenhouse(screen, api) {
    const w = worldState();
    const st = worldStore();
    const plants = [...w.plants.values()].sort((a, b) => Number(['harvested', 'dead'].includes(a.stage)) - Number(['harvested', 'dead'].includes(b.stage)) || b.index - a.index);
    const card = (p) => {
        const at = PLANT_STAGES.indexOf(p.stage);
        const care = st.care[p.id];
        return `<div class="gp-hog-card gp-hog-plant gp-hog-plant-${p.stage}">
            <div class="gp-hog-club-head"><span class="gp-hog-sigil">${ic(p.stage === 'dead' ? 'fa-skull' : p.stage === 'flowering' ? 'fa-spa' : p.stage === 'harvested' ? 'fa-basket-shopping' : 'fa-seedling')}</span>
                <span class="gp-hog-row-main"><b>${esc(p.name)}</b><small>${esc([cap(p.stage), p.where, p.danger && '⚠ ' + p.danger].filter(Boolean).join(' · '))}</small></span></div>
            ${at >= 0 ? `<div class="gp-hog-progress gp-hog-grow"><i style="width:${Math.round((at + 1) / PLANT_STAGES.length * 100)}%"></i></div>` : ''}
            ${p.care ? `<p>${ic('fa-hand-holding-droplet')} ${esc(p.care)}</p>` : ''}${p.note ? `<p class="gp-hog-muted">${esc(p.note)}</p>` : ''}
            ${!['harvested', 'dead'].includes(p.stage) ? `<div class="gp-hog-care">${CARE_ACTIONS.map(([a, icon, label]) => `<button type="button" data-hog-care="${esc(p.id)}" data-action="${a}" title="${label}">${ic(icon)}<small>${label}</small></button>`).join('')}</div>` : ''}
            ${care ? `<small class="gp-hog-muted">Last: ${esc(CARE_ACTIONS.find((x) => x[0] === care.action)?.[2] || care.action)} · ${ago(care.at)}</small>` : ''}
        </div>`;
    };
    keepScroll(screen, `<div class="gp-hog gp-hog-greenhouse">${header('Greenhouse')}<div class="gp-hog-scroll">
        ${plants.length ? plants.map(card).join('') : '<div class="gp-hog-empty">Your greenhouse is empty. Plants you pot, grow or look after in Herbology show up here, and you can water, feed, prune or sing to them.</div>'}
    </div></div>`);
    screen.querySelectorAll('[data-hog-care]').forEach((b) => b.onclick = () => {
        careForPlant(b.dataset.hogCare, b.dataset.action);
        const label = CARE_ACTIONS.find((x) => x[0] === b.dataset.action)?.[2] || 'Done';
        api.toast(`${label}: ${w.plants.get(b.dataset.hogCare)?.name || ''}`, 'fa-seedling');
        api.changed();
    });
}

// ---------- Divination ----------
function renderDivination(screen, api) {
    const w = worldState();
    const st = worldStore();
    const readings = st.readings.slice().reverse();
    const prophecies = w.prophecies.slice().reverse();
    const item = (x, mine) => `<div class="gp-hog-card gp-hog-reading${x.fulfilled ? ' gp-hog-fulfilled' : ''}">
        <div class="gp-hog-page-kicker">${ic(mine ? (DIVINATION_METHODS.find((m) => m[0] === x.method)?.[1] || 'fa-eye') : 'fa-eye')} ${esc(mine ? cap(x.method) : [x.by, x.kind].filter(Boolean).join(' · '))}${mine ? ' · ' + ago(x.at) : ''}</div>
        ${x.symbols?.length ? `<div class="gp-hog-chips gp-hog-symbols">${x.symbols.map((y) => `<span>${esc(y)}</span>`).join('')}</div>` : ''}
        <p>${esc(x.text)}</p>
        <button type="button" class="gp-hog-link" data-hog-fulfil="${esc(x.id)}" data-on="${x.fulfilled ? '' : '1'}">${x.fulfilled ? ic('fa-circle-check') + ' Came true' : ic('fa-hourglass-half') + ' Mark as come true'}</button>
    </div>`;
    let body;
    if (ui.divTab === 'readings') body = `<div class="gp-hog-section">Read your fortune</div>
        <div class="gp-hog-methods">${DIVINATION_METHODS.map(([m, icon, label]) => `<button type="button" data-hog-read="${m}" ${ui.reading ? 'disabled' : ''}>${ic(ui.reading === m ? 'fa-spinner fa-spin' : icon)}<small>${label}</small></button>`).join('')}</div>
        ${readings.length ? readings.map((x) => item(x, true)).join('') : '<div class="gp-hog-empty">Pick a method and the mists will show you something. Your readings are shared with the story, which may or may not let them come true.</div>'}`;
    else body = prophecies.length ? prophecies.map((x) => item(x, false)).join('') : '<div class="gp-hog-empty">No prophecies yet. Predictions made about you in class or by a seer in the story are written down here.</div>';
    keepScroll(screen, `<div class="gp-hog gp-hog-divination">
        ${header('Divination')}
        ${tabs([['readings', 'My readings', readings.length || ''], ['prophecies', 'Prophecies', prophecies.filter((p) => !p.fulfilled).length || '']], ui.divTab, 'hog-dtab')}
        <div class="gp-hog-scroll">${body}</div>
    </div>`);
    screen.querySelectorAll('[data-hog-dtab]').forEach((b) => b.onclick = () => { ui.divTab = b.dataset.hogDtab; api.render(); });
    screen.querySelectorAll('[data-hog-fulfil]').forEach((b) => b.onclick = () => { markFulfilled(b.dataset.hogFulfil, !!b.dataset.on); api.changed(); });
    screen.querySelectorAll('[data-hog-read]').forEach((b) => b.onclick = async () => {
        if (ui.reading) return;
        ui.reading = b.dataset.hogRead;
        api.render();
        try { await readFortune(ui.reading); } catch (e) { api.toast(e.message || 'The mists are cloudy', 'fa-circle-exclamation'); }
        ui.reading = false;
        api.changed();
    });
}

// ---------- Magical Creatures ----------
function renderCreatures(screen, api) {
    const w = worldState();
    const st = worldStore();
    const all = [...w.creatures.values()].sort((a, b) => a.name.localeCompare(b.name));
    const pets = all.filter((c) => c.pet);
    const danger = (d) => d ? `<span class="gp-hog-danger" title="${esc(DANGER[d] || '')}">${esc(d)}</span>` : '';
    let body;
    if (ui.creatureTab === 'pets') body = pets.length ? pets.map((c) => {
        const care = st.petCare[c.id];
        return `<div class="gp-hog-card gp-hog-pet">
            <div class="gp-hog-club-head"><span class="gp-hog-sigil">${ic('fa-paw')}</span><span class="gp-hog-row-main"><b>${esc(c.petName || c.name)}</b><small>${esc([c.petName && c.name, c.kind, c.bond && 'bond: ' + c.bond].filter(Boolean).join(' · '))}</small></span>${danger(c.danger)}</div>
            ${c.note ? `<p class="gp-hog-muted">${esc(c.note)}</p>` : ''}
            <div class="gp-hog-care">${PET_ACTIONS.map(([a, icon, label]) => `<button type="button" data-hog-pet="${esc(c.id)}" data-action="${a}">${ic(icon)}<small>${label}</small></button>`).join('')}</div>
            ${care ? `<small class="gp-hog-muted">Last: ${esc(PET_ACTIONS.find((x) => x[0] === care.action)?.[2] || care.action)} · ${ago(care.at)}</small>` : ''}
        </div>`;
    }).join('') : '<div class="gp-hog-empty">No pets yet. An owl, a cat, a toad, or something stranger: when your character gets a pet in the story it lives here.</div>';
    else body = all.length ? all.map((c) => `<div class="gp-hog-row gp-hog-beast"><span class="gp-hog-sigil">${ic(c.pet ? 'fa-paw' : 'fa-dragon')}</span>
            <span class="gp-hog-row-main"><b>${esc(c.name)}</b>${c.kind ? ` · ${esc(c.kind)}` : ''}<small>${esc([c.where, c.note].filter(Boolean).join(' · '))}</small></span>${danger(c.danger)}</div>`).join('')
        + `<div class="gp-hog-section">Danger ratings</div><div class="gp-hog-legend">${Object.entries(DANGER).map(([k, v]) => `<span>${danger(k)} ${esc(v)}</span>`).join('')}</div>`
        : '<div class="gp-hog-empty">Your bestiary is empty. Every creature you meet or study in the story is added here with its danger rating.</div>';
    keepScroll(screen, `<div class="gp-hog gp-hog-creatures">
        ${header('Creatures')}
        ${tabs([['pets', 'My pets', pets.length || ''], ['bestiary', 'Bestiary', all.length || '']], ui.creatureTab, 'hog-crtab')}
        <div class="gp-hog-scroll">${body}</div>
    </div>`);
    screen.querySelectorAll('[data-hog-crtab]').forEach((b) => b.onclick = () => { ui.creatureTab = b.dataset.hogCrtab; api.render(); });
    screen.querySelectorAll('[data-hog-pet]').forEach((b) => b.onclick = () => {
        careForPet(b.dataset.hogPet, b.dataset.action);
        const c = w.creatures.get(b.dataset.hogPet);
        api.toast(`${PET_ACTIONS.find((x) => x[0] === b.dataset.action)?.[2] || 'Done'}: ${c?.petName || c?.name || ''} ${b.dataset.action === 'feed' ? 'is happy' : '♥'}`, 'fa-paw');
        api.changed();
    });
}

// ---------- Chocolate Frog Cards ----------
function renderFrogs(screen, api) {
    const w = worldState();
    const owned = ownedCards(w);
    const left = frogsLeft(w);
    const r = ui.frogResult;
    const extra = Object.keys(owned).filter((n) => !FROG_CARDS.some((c) => c.name === n));
    const got = FROG_CARDS.filter((c) => owned[c.name]).length;
    const cardHtml = (c) => {
        const n = owned[c.name] || 0;
        return n ? `<div class="gp-hog-frogcard gp-hog-${c.rarity.toLowerCase()}"><div class="gp-hog-portrait">${ic(c.rarity === 'Legendary' ? 'fa-crown' : c.rarity === 'Rare' ? 'fa-star' : 'fa-hat-wizard')}</div><b>${esc(c.name)}</b><small>${esc(c.text)}</small>${n > 1 ? `<span class="gp-hog-dupes">×${n}</span>` : ''}</div>`
            : `<div class="gp-hog-frogcard gp-hog-missing"><div class="gp-hog-portrait">?</div><b>???</b><small>${esc(c.rarity)}</small></div>`;
    };
    keepScroll(screen, `<div class="gp-hog gp-hog-frogs">
        ${header('Frog Cards', `<span class="gp-hog-count">${got}/${FROG_CARDS.length}</span>`)}
        <div class="gp-hog-scroll">
            <div class="gp-hog-card gp-hog-frogbox">
                <div class="gp-hog-frog-pack" aria-hidden="true">${ic('fa-frog')}</div>
                <div class="gp-hog-row-main"><b>${left} Chocolate Frog${left === 1 ? '' : 's'}</b><small>${left ? 'Each has a famous witch or wizard card inside. Careful, they jump!' : 'Get more in the story (or at a sweet shop).'}</small></div>
                <button type="button" class="gp-hog-accept" data-hog-frog ${left ? '' : 'disabled'}>Open</button>
            </div>
            ${r ? (r.escaped ? `<div class="gp-hog-card gp-hog-frog-result">${ic('fa-frog')} The frog leapt out of the window before you could grab the card!</div>`
                : `<div class="gp-hog-card gp-hog-frog-result">${r.isNew ? '<b class="gp-hog-new">New card!</b>' : '<b>Another one…</b>'}${cardHtml(r.card)}</div>`) : ''}
            <div class="gp-hog-section">Collection</div>
            <div class="gp-hog-frog-grid">${FROG_CARDS.map(cardHtml).join('')}${extra.map((n) => `<div class="gp-hog-frogcard gp-hog-rare"><div class="gp-hog-portrait">${ic('fa-star')}</div><b>${esc(n)}</b><small>From the story</small></div>`).join('')}</div>
        </div>
    </div>`);
    screen.querySelector('[data-hog-frog]')?.addEventListener('click', () => {
        ui.frogResult = openFrog(w);
        if (ui.frogResult && !ui.frogResult.escaped) api.toast(`${ui.frogResult.card.name}${ui.frogResult.isNew ? ' (new!)' : ''}`, 'fa-frog');
        api.changed();
        screen.querySelector('.gp-hog-scroll')?.scrollTo({ top: 0 });
    });
    screen.querySelector('[data-hog-home]')?.addEventListener('click', () => { ui.frogResult = null; });
}

// ---------- Quidditch ----------
function renderQuidditch(screen, api) {
    const w = worldState();
    const s = hogState();
    const table = league(s);
    const fixtures = [...w.fixtures.values()].sort((a, b) => Number(a.status === 'played') - Number(b.status === 'played') || b.index - a.index);
    let body;
    if (ui.quidTab === 'league') body = table.length ? `<div class="gp-hog-card gp-hog-league"><div class="gp-hog-league-row gp-hog-league-head"><span></span><span>Team</span><span>P</span><span>W</span><span>Pts</span></div>
            ${table.map((r, i) => `<div class="gp-hog-league-row"${HOUSE_STYLE[r.team] ? ` style="--hc:${HOUSE_STYLE[r.team].color};--ha:${HOUSE_STYLE[r.team].accent}"` : ''}><span>${i + 1}</span><span>${HOUSE_STYLE[r.team] ? crest(r.team, 'xs') : ''} ${esc(r.team)}</span><span>${r.played}</span><span>${r.won}</span><b>${r.points}</b></div>`).join('')}</div>
            <p class="gp-hog-muted gp-hog-pad">Scores come from the matches in the House app.</p>`
        : '<div class="gp-hog-empty">No matches played yet. Quidditch scores from the story fill the league table.</div>';
    else if (ui.quidTab === 'fixtures') body = fixtures.length ? fixtures.map((f) => `<div class="gp-hog-row"><span class="gp-hog-sigil">${ic(f.status === 'played' ? 'fa-flag-checkered' : 'fa-calendar-day')}</span>
            <span class="gp-hog-row-main"><b>${esc(f.match)}</b><small>${esc([f.when, f.result || cap(f.status)].filter(Boolean).join(' · '))}</small></span></div>`).join('')
        : '<div class="gp-hog-empty">No fixtures announced. Upcoming matches from the story are listed here.</div>';
    else {
        const t = w.team;
        const stats = Object.entries(w.stats);
        body = ui.editTeam || !t.role ? `<form class="gp-hog-plan" data-hog-team>
                ${!t.role ? '<div class="gp-hog-sort"><span class="gp-hog-crest gp-hog-crest-lg gp-hog-crest-none">' + ic('fa-broom') + '</span><h3>Not on a team</h3><p>Join a team in the story, or sign yourself up here.</p></div>' : ''}
                <div class="gp-hog-section">Position</div>
                <div class="gp-hog-chips">${POSITIONS.map((p) => `<button type="button" data-hog-pos="${p}" aria-pressed="${(worldStore().team.role || t.role) === p}">${p}</button>`).join('')}</div>
                <label class="gp-hog-field"><span>Team</span><input name="team" maxlength="60" placeholder="Your house team" value="${esc(t.name || s.house || '')}"></label>
                <button type="submit" class="gp-hog-big">${ic('fa-check')} Sign me up</button>
            </form>`
            : `<div class="gp-hog-card gp-hog-teamcard">${crest(HOUSE_STYLE[t.name] ? t.name : s.house, 'sm')}<span class="gp-hog-row-main"><b>${esc(t.role)}</b><small>${esc([t.name, t.broom && 'flies a ' + t.broom, t.captain && 'captain: ' + t.captain].filter(Boolean).join(' · '))}</small></span></div>
            ${stats.length ? `<div class="gp-hog-card gp-hog-wandstats">${stats.map(([k, n]) => `<div><b>${n}</b><small>${esc(k === 'snitch' ? 'snitches caught' : k + (n === 1 ? '' : 's'))}</small></div>`).join('')}</div>` : '<p class="gp-hog-muted gp-hog-pad">No plays yet. Your goals, saves and Snitch catches from the story are counted here.</p>'}
            ${w.statLog.length ? w.statLog.slice(-8).reverse().map((x) => `<div class="gp-hog-row"><span class="gp-hog-sigil">${ic(x.stat === 'snitch' ? 'fa-circle' : x.stat === 'save' ? 'fa-hand' : 'fa-bullseye')}</span><span class="gp-hog-row-main"><b>${esc(cap(x.stat))}${x.n > 1 ? ' ×' + x.n : ''}</b>${x.match ? ` · ${esc(x.match)}` : ''}<small>${esc(x.note)}</small></span></div>`).join('') : ''}
            <button type="button" class="gp-hog-link" data-hog-team-edit>${ic('fa-pen')} Change position</button>`;
    }
    keepScroll(screen, `<div class="gp-hog gp-hog-quidditch">
        ${header('Quidditch')}
        ${tabs([['league', 'League'], ['fixtures', 'Fixtures', fixtures.filter((f) => f.status !== 'played').length || ''], ['team', 'My team']], ui.quidTab, 'hog-qtab')}
        <div class="gp-hog-scroll">${body}</div>
    </div>`);
    screen.querySelectorAll('[data-hog-qtab]').forEach((b) => b.onclick = () => { ui.quidTab = b.dataset.hogQtab; api.render(); });
    screen.querySelector('[data-hog-team-edit]')?.addEventListener('click', () => { ui.editTeam = true; api.render(); });
    const form = screen.querySelector('[data-hog-team]');
    if (!form) return;
    let pos = worldStore().team.role || w.team.role || '';
    form.querySelectorAll('[data-hog-pos]').forEach((b) => b.onclick = () => { pos = b.dataset.hogPos; form.querySelectorAll('[data-hog-pos]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.hogPos === pos))); });
    form.onsubmit = (e) => {
        e.preventDefault();
        if (!pos) { api.toast('Pick a position', 'fa-circle-exclamation'); return; }
        saveTeam(pos, form.elements.team.value);
        ui.editTeam = false;
        api.toast(`Signed up as ${pos}!`, 'fa-broom');
        api.changed();
    };
}

// ---------- Ministry Alerts ----------
const LEVEL_ICON = { info: 'fa-circle-info', warning: 'fa-triangle-exclamation', urgent: 'fa-bell' };
function renderMinistry(screen, api) {
    const w = worldState();
    const st = worldStore();
    const list = w.ministry.slice().reverse();
    const open = ui.ministryOpen && list.find((m) => m.id === ui.ministryOpen);
    if (open) {
        if (!st.read[open.id]) markRead(open.id);
        keepScroll(screen, `<div class="gp-hog gp-hog-ministry">${header('Ministry')}<div class="gp-hog-scroll">
            <article class="gp-hog-memo gp-hog-memo-${open.level}">
                <div class="gp-hog-memo-head">${ic('fa-landmark')} MINISTRY OF MAGIC</div>
                <div class="gp-hog-memo-from">${esc(open.from)}${open.ref ? ` · Ref. ${esc(open.ref)}` : ''}</div>
                <h3>${ic(LEVEL_ICON[open.level])} ${esc(open.title)}</h3>
                <p>${esc(open.text).replace(/\n/g, '<br>')}</p>
                <div class="gp-hog-memo-seal">${ic('fa-stamp')}</div>
            </article></div></div>`);
        screen.querySelector('[data-hog-home]').onclick = (e) => { e.stopImmediatePropagation(); ui.ministryOpen = null; api.changed(); };
        return;
    }
    keepScroll(screen, `<div class="gp-hog gp-hog-ministry">${header('Ministry')}<div class="gp-hog-scroll">
        ${list.length ? list.map((m) => `<button type="button" class="gp-hog-row gp-hog-alert gp-hog-alert-${m.level}${st.read[m.id] ? '' : ' gp-hog-unread'}" data-hog-memo="${esc(m.id)}">
            <span class="gp-hog-sigil">${ic(LEVEL_ICON[m.level])}</span>
            <span class="gp-hog-row-main"><b>${esc(m.title)}</b><small>${esc(m.from)} · ${esc(m.text.slice(0, 80))}</small></span>${ic('fa-chevron-right')}</button>`).join('')
        : '<div class="gp-hog-empty">No notices from the Ministry. Official letters, decrees and warnings (like for underage magic!) arrive here.</div>'}
    </div></div>`);
    screen.querySelectorAll('[data-hog-memo]').forEach((b) => b.onclick = () => { ui.ministryOpen = b.dataset.hogMemo; api.render(); });
}
