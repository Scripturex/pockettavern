// Screens for Hogsmeade Weekends, Yule Ball & Dances and Love Letters (data in hogwarts.js).
import {
    hogState, hogStore, HOGSMEADE_PLACES, tripList, savePlan, danceList, danceDate, askToDance, cancelAsk, saveOutfit,
    sendLetter, guessAdmirer,
} from './hogwarts.js';
import { esc, ic, header, tabs, keepScroll } from './hogwarts-ui.js';

export const LIFE_APPS = ['hogsmeade', 'dances', 'letters'];
const ui = { hsTab: 'trips', planDraft: null, danceOpen: null, asking: false, letterTab: 'inbox', letterOpen: null, draft: { to: '', text: '', anonymous: false, seal: 'red' } };

export function renderLifeApp(screen, id, api) {
    if (id === 'hogsmeade') renderHogsmeade(screen, api);
    else if (id === 'dances') renderDances(screen, api);
    else if (id === 'letters') renderLetters(screen, api);
}

// ---------- Hogsmeade Weekends ----------
function renderHogsmeade(screen, api) {
    const s = hogState();
    const store = hogStore();
    const trips = tripList(s);
    const next = trips[0];
    const plan = ui.planDraft || (ui.planDraft = { trip: store.plan?.trip || next?.name || '', places: [...(store.plan?.places || [])], with: store.plan?.with || '', note: store.plan?.note || '' });
    let body;
    if (ui.hsTab === 'trips') {
        const slip = s.permission === 'signed' ? `${ic('fa-circle-check')} Permission slip signed` : s.permission === 'missing' ? `${ic('fa-circle-xmark')} Permission slip not signed` : `${ic('fa-circle-question')} Permission slip: not mentioned yet`;
        body = `<div class="gp-hog-card gp-hog-slip gp-hog-slip-${s.permission || 'unknown'}">${slip}</div>
            ${trips.length ? trips.map((t, i) => `<div class="gp-hog-card gp-hog-trip${i === 0 ? ' gp-hog-trip-next' : ''}">
                <div class="gp-hog-card-title">${ic('fa-signs-post')} ${esc(t.name)}${i === 0 ? ' <span class="gp-hog-pill gp-hog-live">Next</span>' : ''}</div>
                ${t.when ? `<div class="gp-hog-invite-meta">${ic('fa-clock')} ${esc(t.when)}</div>` : ''}
                ${t.note ? `<p class="gp-hog-muted">${esc(t.note)}</p>` : ''}
                ${i === 0 ? `<button type="button" class="gp-hog-link" data-hog-plan-open>${ic('fa-map')} ${store.plan?.places?.length ? 'Edit my plan' : 'Plan my day'}</button>` : ''}
            </div>`).join('') : '<div class="gp-hog-empty">No Hogsmeade weekends announced yet. When one is posted in the story, it appears here. You can still plan your perfect day in the Plan tab.</div>'}`;
    } else if (ui.hsTab === 'plan') {
        body = `<form class="gp-hog-plan" data-hog-plan>
            <label class="gp-hog-field"><span>Trip</span><input name="trip" maxlength="80" placeholder="Next Hogsmeade weekend" value="${esc(plan.trip)}"></label>
            <div class="gp-hog-section">Where do you want to go?</div>
            <div class="gp-hog-places">${HOGSMEADE_PLACES.map((p) => `<button type="button" class="gp-hog-place" data-hog-place="${esc(p.name)}" aria-pressed="${plan.places.includes(p.name)}">
                <span class="gp-hog-sigil">${ic(p.icon)}</span><span class="gp-hog-row-main"><b>${esc(p.name)}</b><small>${esc(p.desc)}</small></span>${plan.places.includes(p.name) ? `<span class="gp-hog-order">${plan.places.indexOf(p.name) + 1}</span>` : ''}</button>`).join('')}</div>
            <label class="gp-hog-field"><span>Going with</span><input name="with" maxlength="80" placeholder="Friends, a date, or alone" value="${esc(plan.with)}"></label>
            <label class="gp-hog-field"><span>Anything else?</span><textarea name="note" rows="2" maxlength="300" placeholder="Buy Ron a birthday present, sneak a look at the Shack…">${esc(plan.note)}</textarea></label>
            <button type="submit" class="gp-hog-big">${ic('fa-check')} Save my plan</button>
            ${store.plan ? '<button type="button" class="gp-hog-link" data-hog-plan-clear>' + ic('fa-trash') + ' Clear plan</button>' : ''}
        </form>`;
    } else {
        body = s.visits.length ? s.visits.slice().reverse().map((v) => {
            const place = HOGSMEADE_PLACES.find((p) => p.name.toLowerCase().replace(/[’']/g, '') === v.place.toLowerCase().replace(/[’']/g, ''));
            return `<div class="gp-hog-row"><span class="gp-hog-sigil">${ic(place?.icon || 'fa-location-dot')}</span>
                <span class="gp-hog-row-main"><b>${esc(v.place)}</b>${v.with ? ` · with ${esc(v.with)}` : ''}<small>${esc(v.note)}</small></span></div>`;
        }).join('') : '<div class="gp-hog-empty">No memories yet. Every place you visit in Hogsmeade during the story is kept here.</div>';
    }
    keepScroll(screen, `<div class="gp-hog gp-hog-hogsmeade">
        ${header('Hogsmeade')}
        ${tabs([['trips', 'Weekends', trips.length || ''], ['plan', 'Plan', store.plan?.places?.length ? '✓' : ''], ['memories', 'Memories', s.visits.length || '']], ui.hsTab, 'hog-hstab')}
        <div class="gp-hog-scroll">${body}</div>
    </div>`);
    screen.querySelectorAll('[data-hog-hstab]').forEach((b) => b.onclick = () => { ui.hsTab = b.dataset.hogHstab; api.render(); });
    screen.querySelector('[data-hog-plan-open]')?.addEventListener('click', () => { ui.hsTab = 'plan'; api.render(); });
    const form = screen.querySelector('[data-hog-plan]');
    if (!form) return;
    const keep = () => { const f = form.elements; Object.assign(plan, { trip: f.trip.value, with: f.with.value, note: f.note.value }); };
    form.querySelectorAll('[data-hog-place]').forEach((b) => b.onclick = () => {
        keep();
        const name = b.dataset.hogPlace;
        plan.places = plan.places.includes(name) ? plan.places.filter((x) => x !== name) : [...plan.places, name];
        api.render();
    });
    form.onsubmit = (e) => {
        e.preventDefault();
        keep();
        if (!plan.places.length) { api.toast('Pick at least one place', 'fa-circle-exclamation'); return; }
        savePlan({ trip: plan.trip.trim(), places: plan.places, with: plan.with.trim(), note: plan.note.trim() });
        api.toast('Plan saved. Have fun in Hogsmeade!', 'fa-signs-post');
        ui.hsTab = 'trips';
        api.changed();
    };
    form.querySelector('[data-hog-plan-clear]')?.addEventListener('click', () => { savePlan(null); ui.planDraft = null; api.changed(); });
}

// ---------- Yule Ball & Dances ----------
const OUTFIT_COLORS = [['Crimson', '#9c1c22'], ['Gold', '#c9a050'], ['Emerald', '#1a5c38'], ['Sapphire', '#1d3b78'], ['Silver', '#a9b4ad'], ['Black', '#1a1a1a'], ['Blush', '#e8a0b4'], ['Lilac', '#9b84c9'], ['Ivory', '#efe6d2']];
function renderDances(screen, api) {
    const s = hogState();
    const store = hogStore();
    const all = danceList(s);
    const open = ui.danceOpen && all.find((d) => d.id === ui.danceOpen);
    if (open) {
        const date = danceDate(s, open);
        const ask = store.asks[open.id];
        const answered = ask && open.answer && open.answer.who.toLowerCase() === ask.who.toLowerCase();
        const outfit = store.outfits[open.id] || {};
        const dateBlock = date ? `<div class="gp-hog-date">${ic('fa-heart')} Going with <b>${esc(date)}</b></div>`
            : ask && !answered ? `<div class="gp-hog-date gp-hog-waiting">${ic('fa-dove')} You asked <b>${esc(ask.who)}</b>. Waiting for an answer…<button type="button" class="gp-hog-link" data-hog-ask-cancel>Take it back</button></div>`
            : `${open.answer && !open.answer.yes ? `<div class="gp-hog-date gp-hog-no">${ic('fa-heart-crack')} ${esc(open.answer.who)} said no${open.answer.text ? `: “${esc(open.answer.text)}”` : ''}</div>` : ''}
               ${ui.asking ? `<form class="gp-hog-plan" data-hog-ask>
                    <label class="gp-hog-field"><span>Who will you ask?</span><input name="who" maxlength="60" required placeholder="Their name"></label>
                    <label class="gp-hog-field"><span>Your note (optional)</span><textarea name="note" rows="2" maxlength="300" placeholder="Would you go to the ball with me?"></textarea></label>
                    <div class="gp-hog-actions"><button type="button" data-hog-ask-back>Back</button><button type="submit" class="gp-hog-accept">${ic('fa-dove')} Send by owl</button></div>
                </form>` : `<button type="button" class="gp-hog-big" data-hog-ask-open>${ic('fa-heart')} Ask someone</button>`}`;
        keepScroll(screen, `<div class="gp-hog gp-hog-dances">
            ${header('Dances')}
            <div class="gp-hog-scroll">
                <div class="gp-hog-invite gp-hog-ballcard">
                    <div class="gp-hog-seal">${ic('fa-champagne-glasses')}</div>
                    <h3>${esc(open.event)}</h3>
                    ${[open.when && `${ic('fa-clock')} ${esc(open.when)}`, open.where && `${ic('fa-location-dot')} ${esc(open.where)}`, open.dress && `${ic('fa-shirt')} ${esc(open.dress)}`, open.theme && `${ic('fa-star')} ${esc(open.theme)}`].filter(Boolean).map((x) => `<div class="gp-hog-invite-meta">${x}</div>`).join('')}
                </div>
                <div class="gp-hog-section">Your date</div>
                ${dateBlock}
                <div class="gp-hog-section">Your outfit</div>
                <form class="gp-hog-plan" data-hog-outfit>
                    <div class="gp-hog-swatches">${OUTFIT_COLORS.map(([n, c]) => `<button type="button" data-hog-color="${n}" aria-pressed="${outfit.color === n}" title="${n}" style="--sw:${c}"></button>`).join('')}</div>
                    <textarea name="text" rows="3" maxlength="400" placeholder="Describe what you’ll wear: robes, dress, shoes, hair…">${esc(outfit.text || '')}</textarea>
                    <button type="submit" class="gp-hog-link">${ic('fa-floppy-disk')} Save outfit</button>
                </form>
                ${open.card.length ? `<div class="gp-hog-section">Dance card</div><div class="gp-hog-card gp-hog-dancecard">${open.card.map((c, i) => `<div><span>${i + 1}.</span> ${esc(c.dance || 'Dance')} <b>${esc(c.partner)}</b>${c.note ? `<small>${esc(c.note)}</small>` : ''}</div>`).join('')}</div>` : ''}
                ${open.notes.length ? `<ul class="gp-hog-notes">${open.notes.slice(-5).map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
            </div>
        </div>`);
        screen.querySelector('[data-hog-home]').onclick = (e) => { e.stopImmediatePropagation(); ui.danceOpen = null; ui.asking = false; api.render(); };
        screen.querySelector('[data-hog-ask-open]')?.addEventListener('click', () => { ui.asking = true; api.render(); screen.querySelector('[data-hog-ask] input')?.focus(); });
        screen.querySelector('[data-hog-ask-back]')?.addEventListener('click', () => { ui.asking = false; api.render(); });
        screen.querySelector('[data-hog-ask-cancel]')?.addEventListener('click', () => { cancelAsk(open.id); api.changed(); });
        const askForm = screen.querySelector('[data-hog-ask]');
        if (askForm) askForm.onsubmit = (e) => {
            e.preventDefault();
            const who = askForm.elements.who.value.trim();
            if (!who) return;
            askToDance(open.id, who, askForm.elements.note.value);
            ui.asking = false;
            api.toast(`Your owl is on its way to ${who}`, 'fa-dove');
            api.changed();
        };
        const outfitForm = screen.querySelector('[data-hog-outfit]');
        let color = outfit.color || '';
        outfitForm.querySelectorAll('[data-hog-color]').forEach((b) => b.onclick = () => {
            color = color === b.dataset.hogColor ? '' : b.dataset.hogColor;
            outfitForm.querySelectorAll('[data-hog-color]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.hogColor === color)));
        });
        outfitForm.onsubmit = (e) => {
            e.preventDefault();
            const text = outfitForm.elements.text.value.trim();
            saveOutfit(open.id, color && text && !text.toLowerCase().includes(color.toLowerCase()) ? `${color}: ${text}` : text || color, color);
            api.toast('Outfit saved', 'fa-shirt');
            api.changed();
        };
        return;
    }
    keepScroll(screen, `<div class="gp-hog gp-hog-dances">
        ${header('Dances')}
        <div class="gp-hog-scroll">${all.length ? all.map((d) => {
            const date = danceDate(s, d);
            const ask = store.asks[d.id];
            return `<button type="button" class="gp-hog-row gp-hog-dance" data-hog-dance="${esc(d.id)}">
                <span class="gp-hog-sigil">${ic('fa-champagne-glasses')}</span>
                <span class="gp-hog-row-main"><b>${esc(d.event)}</b><small>${esc([d.when, date ? 'with ' + date : ask ? 'waiting on ' + ask.who : 'no date yet'].filter(Boolean).join(' · '))}</small></span>${ic('fa-chevron-right')}</button>`;
        }).join('') : '<div class="gp-hog-empty">No balls or dances announced yet. When the Yule Ball or any dance is announced in the story, it appears here: ask someone, plan your outfit and fill your dance card.</div>'}</div>
    </div>`);
    screen.querySelectorAll('[data-hog-dance]').forEach((b) => b.onclick = () => { ui.danceOpen = b.dataset.hogDance; api.render(); });
}

// ---------- Love Letters ----------
const SEALS = { red: '#a3201f', pink: '#d0607e', gold: '#b8860b', green: '#1a5c38', blue: '#1d3b78', black: '#222', purple: '#5a3d7a' };
const sealStyle = (seal) => `--seal:${SEALS[String(seal || '').toLowerCase()] || SEALS.red}`;
function renderLetters(screen, api) {
    const s = hogState();
    const store = hogStore();
    const inbox = s.letters.slice().reverse();
    const sent = store.sentLetters.slice().reverse();
    const open = ui.letterOpen && (inbox.find((l) => l.id === ui.letterOpen) || sent.find((l) => l.id === ui.letterOpen));
    if (open) {
        const incoming = !open.to;
        const guess = store.guesses[open.id] || '';
        keepScroll(screen, `<div class="gp-hog gp-hog-letters">
            ${header('Love Letters')}
            <div class="gp-hog-scroll"><article class="gp-hog-loveletter" style="${sealStyle(open.seal)}">
                <div class="gp-hog-wax">${ic('fa-heart')}</div>
                <div class="gp-hog-letter-head">${incoming ? (open.anonymous ? 'From a secret admirer' : `From ${esc(open.from)}`) : `To ${esc(open.to)}${open.anonymous ? ' · unsigned' : ''}`}</div>
                <div class="gp-hog-letter-body">${esc(open.text).replace(/\n/g, '<br>')}</div>
                ${open.scent ? `<div class="gp-hog-letter-scent">${ic('fa-wind')} smells of ${esc(open.scent)}</div>` : ''}
                ${incoming && open.anonymous ? `<form class="gp-hog-guess" data-hog-guess><span>${ic('fa-user-secret')} Who could it be?</span><input name="guess" maxlength="60" placeholder="Your guess" value="${esc(guess)}"><button type="submit">Save</button></form>` : ''}
            </article></div>
        </div>`);
        screen.querySelector('[data-hog-home]').onclick = (e) => { e.stopImmediatePropagation(); ui.letterOpen = null; api.render(); };
        const gf = screen.querySelector('[data-hog-guess]');
        if (gf) gf.onsubmit = (e) => { e.preventDefault(); guessAdmirer(open.id, gf.elements.guess.value); api.toast('Your guess is noted… secretly', 'fa-user-secret'); api.render(); };
        return;
    }
    const envelope = (l, incoming) => `<button type="button" class="gp-hog-envelope" data-hog-letter="${esc(l.id)}" style="${sealStyle(l.seal)}">
        <span class="gp-hog-wax">${ic('fa-heart')}</span>
        <span class="gp-hog-row-main"><b>${incoming ? (l.anonymous ? 'Secret admirer' : esc(l.from)) : 'To ' + esc(l.to)}${!incoming && l.anonymous ? ' <small class="gp-hog-inline">unsigned</small>' : ''}</b><small>${esc(l.text.slice(0, 90))}</small>
        ${incoming && l.anonymous && store.guesses[l.id] ? `<small>${ic('fa-user-secret')} You think: ${esc(store.guesses[l.id])}</small>` : ''}</span></button>`;
    let body;
    if (ui.letterTab === 'inbox') body = inbox.length ? inbox.map((l) => envelope(l, true)).join('') : '<div class="gp-hog-empty">No love letters… yet. When someone in the story sends you one (signed or not), it arrives here.</div>';
    else if (ui.letterTab === 'sent') body = sent.length ? sent.map((l) => envelope(l, false)).join('') : '<div class="gp-hog-empty">You haven’t sent any letters. Write one, and sign it… or don’t.</div>';
    else {
        const d = ui.draft;
        body = `<form class="gp-hog-plan gp-hog-write" data-hog-write>
            <label class="gp-hog-field"><span>To</span><input name="to" maxlength="60" required placeholder="Their name" value="${esc(d.to)}"></label>
            <label class="gp-hog-field"><span>Your letter</span><textarea name="text" rows="7" maxlength="2000" required placeholder="My dearest…">${esc(d.text)}</textarea></label>
            <div class="gp-hog-section">Wax seal</div>
            <div class="gp-hog-swatches">${Object.entries(SEALS).map(([n, c]) => `<button type="button" data-hog-seal="${n}" aria-pressed="${d.seal === n}" title="${n}" style="--sw:${c}"></button>`).join('')}</div>
            <label class="gp-hog-check"><input type="checkbox" name="anonymous" ${d.anonymous ? 'checked' : ''}> ${ic('fa-user-secret')} Don’t sign it (secret admirer)</label>
            <button type="submit" class="gp-hog-big">${ic('fa-dove')} Send by owl</button>
        </form>`;
    }
    keepScroll(screen, `<div class="gp-hog gp-hog-letters">
        ${header('Love Letters')}
        ${tabs([['inbox', 'Received', inbox.length || ''], ['sent', 'Sent', sent.length || ''], ['write', 'Write']], ui.letterTab, 'hog-ltab')}
        <div class="gp-hog-scroll">${body}</div>
    </div>`);
    screen.querySelectorAll('[data-hog-ltab]').forEach((b) => b.onclick = () => { keepDraft(screen); ui.letterTab = b.dataset.hogLtab; api.render(); });
    screen.querySelectorAll('[data-hog-letter]').forEach((b) => b.onclick = () => { ui.letterOpen = b.dataset.hogLetter; api.render(); });
    const form = screen.querySelector('[data-hog-write]');
    if (!form) return;
    form.querySelectorAll('[data-hog-seal]').forEach((b) => b.onclick = () => {
        ui.draft.seal = b.dataset.hogSeal;
        form.querySelectorAll('[data-hog-seal]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.hogSeal === ui.draft.seal)));
    });
    form.onsubmit = (e) => {
        e.preventDefault();
        keepDraft(screen);
        const d = ui.draft;
        if (!d.to.trim() || !d.text.trim()) return;
        sendLetter(d.to.trim(), d.text.trim(), d.anonymous, d.seal);
        api.toast(`Your owl takes the letter to ${d.to.trim()}`, 'fa-dove');
        ui.draft = { to: '', text: '', anonymous: false, seal: 'red' };
        ui.letterTab = 'sent';
        api.changed();
    };
}
function keepDraft(screen) {
    const f = screen.querySelector('[data-hog-write]');
    if (f) Object.assign(ui.draft, { to: f.elements.to.value, text: f.elements.text.value, anonymous: f.elements.anonymous.checked });
}
