// Screens for the grown-up wizarding apps (data in grownup.js).
import {
    GROWN_APPS, grownState, grownStore, fresh, taskList, caseList, healthList, JOB_RANKS, DEPARTMENTS, priceText,
    saveJob, setTaskDone, careerRequest, addCaseNote, accuse, WARDS, bookAppointment, cancelAppointment, takeRemedy,
    FLOO_PLACES, addFireplace, floo, WARD_OPTIONS, saveHome, addRoom, setWard, addChore, toggleChore, deleteChore,
    DESTINATIONS, CLASSES, bookTrip, cancelTrip, generateIssue, askAgonyAunt, MENU, ROOM_PRICE, orderItem, rentRoom, refreshBoard,
    PRO_TEAMS, parseFixture, proLeague, oddsFor, placeBet, settleBets, duelRecord, duelLadder, challenge,
} from './grownup.js';
import { worldState, worldStore, saveTeam, markRead, WAND_OPTIONS, WAND_CORES, saveWand } from './hogwarts-world.js';
import { hogState, spellList, storyName } from './hogwarts.js';
import { getBank, fmtMoney } from './bank.js';
import { esc, ic, header, tabs, keepScroll } from './hogwarts-ui.js';

export { GROWN_APPS };
const ui = { tab: {}, open: null, busy: false, editJob: false, editHome: false, editWand: false, quiz: null };
const norm = (v) => String(v || '').toLowerCase().trim();
const cap = (t) => String(t || '').replace(/^./, (c) => c.toUpperCase());
const tabOf = (app, def) => ui.tab[app] || def;
const empty = (icon, title, text) => `<div class="gp-hog-sort gp-ww-empty"><span class="gp-hog-crest gp-hog-crest-lg gp-hog-crest-none">${ic(icon)}</span><h3>${title}</h3><p>${text}</p></div>`;
const row = (icon, title, sub, extra = '', cls = '') => `<div class="gp-hog-row ${cls}"><span class="gp-hog-sigil">${ic(icon)}</span><span class="gp-hog-row-main"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${extra}</div>`;
const vaultChip = () => `<span class="gp-hog-vault">${ic('fa-building-columns')} ${esc(fmtMoney(getBank().balance))}</span>`;
const LEVEL_ICON = { info: 'fa-scroll', warning: 'fa-triangle-exclamation', urgent: 'fa-circle-exclamation' };

export function renderGrownApp(screen, id, api) {
    const fn = { career: renderCareer, cases: renderCases, mungos: renderMungos, floo: renderFloo, dwelling: renderHome, portkey: renderPortkey, witchweekly: renderWeekly, leaky: renderLeaky, quidditch: renderQuidditch, duelling: renderDuelling }[id];
    try { fn?.(screen, api); } catch (e) {
        console.error('[Wizarding World] render failed', e);
        screen.innerHTML = header('Wizarding World') + `<div class="gp-hog-empty">Something went wrong: ${esc(e.message)}</div>`;
    }
    screen.querySelector('[data-hog-home]')?.addEventListener('click', () => { ui.open = null; api.home(); });
    screen.querySelectorAll('[data-ww-tab]').forEach((b) => b.onclick = () => { ui.tab[id] = b.dataset.wwTab; ui.open = null; api.render(); });
}
function shell(screen, app, title, tabList, cur, body, extra = '') {
    keepScroll(screen, `<div class="gp-hog gp-ww gp-ww-${app}">${header(title, extra)}${tabList ? tabs(tabList, cur, 'ww-tab') : ''}<div class="gp-hog-scroll">${body}</div></div>`);
}
async function busy(api, fn, okText, icon) {
    if (ui.busy) return;
    ui.busy = true; api.render();
    try { await fn(); if (okText) api.toast(okText, icon); }
    catch (e) { api.toast(e.message || 'Something went wrong', 'fa-circle-exclamation'); }
    finally { ui.busy = false; api.changed(); }
}
function act(api, fn, okText, icon) {
    try { const r = fn(); if (okText) api.toast(typeof okText === 'function' ? okText(r) : okText, icon); api.changed(); }
    catch (e) { api.toast(e.message || 'Something went wrong', 'fa-circle-exclamation'); }
}
const fd = (form) => Object.fromEntries(new FormData(form).entries());
function onForm(screen, sel, handler) { const f = screen.querySelector(sel); if (f) f.onsubmit = (e) => { e.preventDefault(); handler(fd(f), f); }; }
function onClick(screen, attr, handler) { screen.querySelectorAll(`[data-${attr}]`).forEach((b) => b.onclick = () => handler(b.dataset[attr.replace(/-([a-z])/g, (_, c) => c.toUpperCase())], b)); }

// ---------- Ministry Career ----------
function renderCareer(screen, api) {
    const s = grownState();
    const g = grownStore();
    const w = worldState();
    const memos = w.ministry.slice().reverse();
    const unread = memos.filter((m) => !worldStore().read[m.id]).length;
    const tasks = taskList(s);
    const cur = tabOf('career', 'job');
    const jb = s.job;
    let body = '';
    if (cur === 'job') {
        if (ui.editJob || (!jb.title && !jb.department)) {
            body = `${!jb.title ? empty('fa-landmark', 'No post on record', 'Get a job at the Ministry in the story, or fill in your post yourself.') : ''}
            <form class="gp-hog-plan" data-ww-job>
                <label class="gp-hog-field"><span>Job title</span><input name="title" maxlength="60" placeholder="e.g. Junior Auror, Obliviator, Cursebreaker" value="${esc(g.job.title || jb.title)}"></label>
                <label class="gp-hog-field"><span>Department</span><select name="department"><option value="">Choose…</option>${DEPARTMENTS.concat(jb.department && !DEPARTMENTS.includes(jb.department) ? [jb.department] : []).map((d) => `<option${d === (g.job.department || jb.department) ? ' selected' : ''}>${esc(d)}</option>`).join('')}</select></label>
                <button type="submit" class="gp-hog-big">${ic('fa-check')} Save my post</button>
                ${ui.editJob ? '<button type="button" class="gp-hog-link" data-ww-job-cancel>Cancel</button>' : ''}
            </form>`;
        } else {
            const rank = JOB_RANKS[Math.min(JOB_RANKS.length - 1, jb.level)];
            const done = tasks.filter((t) => t.status === 'done').length;
            body = `<div class="gp-hog-card gp-ww-badge">
                <div class="gp-ww-badge-seal">${ic('fa-landmark')}</div>
                <div class="gp-ww-badge-kicker">MINISTRY OF MAGIC · STAFF PASS</div>
                <h3>${esc(storyName())}</h3>
                <p>${esc(jb.title || 'Ministry employee')}</p>
                <small>${esc(jb.department || '')}</small>
            </div>
            <div class="gp-hog-card gp-hog-statgrid"><div><b>${esc(rank)}</b><small>grade</small></div><div><b>${jb.salary ? esc(priceText(jb.salary)) : '—'}</b><small>a month</small></div><div><b>${done}</b><small>tasks done</small></div></div>
            ${jb.boss ? row('fa-user-tie', 'Reports to ' + esc(jb.boss), '') : ''}
            <div class="gp-hog-section">Ask your boss</div>
            <form class="gp-hog-plan" data-ww-request>
                <div class="gp-hog-chips">${['a raise', 'a promotion', 'a transfer', 'time off', 'a new case'].map((k, i) => `<label class="gp-ww-radio"><input type="radio" name="kind" value="${k}"${i === 0 ? ' checked' : ''}><span>${cap(k)}</span></label>`).join('')}</div>
                <label class="gp-hog-field"><span>Memo</span><input name="text" maxlength="300" placeholder="A few words to your boss (optional)"></label>
                <button type="submit" class="gp-hog-big">${ic('fa-paper-plane')} Send memo</button>
            </form>
            ${jb.history.length ? `<div class="gp-hog-section">Career history</div>${jb.history.slice().reverse().map((h) => row(h.event === 'promoted' ? 'fa-arrow-up' : h.event === 'demoted' || h.event === 'warning' ? 'fa-triangle-exclamation' : 'fa-briefcase', esc(cap(h.event)), esc(h.note))).join('')}` : ''}
            ${g.requests.length ? `<div class="gp-hog-section">Memos you sent</div>${g.requests.slice().reverse().slice(0, 5).map((r) => row('fa-paper-plane', 'Asked for ' + esc(r.kind), esc(r.text))).join('')}` : ''}
            <button type="button" class="gp-hog-link" data-ww-job-edit>${ic('fa-pen')} Change post</button>`;
        }
    } else if (cur === 'tasks') {
        body = tasks.length ? tasks.map((t) => `<div class="gp-hog-row${t.status !== 'assigned' ? ' gp-hog-done' : ''}">
            <button type="button" class="gp-hog-check" data-ww-task="${esc(t.id)}" aria-pressed="${t.status === 'done'}" aria-label="Done">${t.status === 'done' ? ic('fa-check') : ''}</button>
            <span class="gp-hog-row-main"><b>${esc(t.title)}</b><small>${esc([t.from && 'from ' + t.from, t.due && 'due ' + t.due, t.status !== 'assigned' && t.status !== 'done' ? t.status : '', t.note].filter(Boolean).join(' · '))}</small></span></div>`).join('')
            : '<div class="gp-hog-empty">No work tasks yet. Assignments from your boss in the story land here. Tick them off when they’re done.</div>';
    } else {
        const open = ui.open && memos.find((m) => m.id === ui.open);
        if (open) {
            if (!worldStore().read[open.id]) markRead(open.id);
            body = `<article class="gp-hog-memo gp-hog-memo-${open.level}">
                <div class="gp-hog-memo-head">${ic('fa-landmark')} MINISTRY OF MAGIC</div>
                <div class="gp-hog-memo-from">${esc(open.from)}${open.ref ? ` · Ref. ${esc(open.ref)}` : ''}</div>
                <h3>${ic(LEVEL_ICON[open.level])} ${esc(open.title)}</h3>
                <p>${esc(open.text).replace(/\n/g, '<br>')}</p>
                <div class="gp-hog-memo-seal">${ic('fa-stamp')}</div>
            </article><button type="button" class="gp-hog-link" data-ww-memo-back>${ic('fa-chevron-left')} All memos</button>`;
        } else body = memos.length ? memos.map((m) => `<button type="button" class="gp-hog-row gp-hog-alert gp-hog-alert-${m.level}${worldStore().read[m.id] ? '' : ' gp-hog-unread'}" data-ww-memo="${esc(m.id)}">
            <span class="gp-hog-sigil">${ic(LEVEL_ICON[m.level])}</span><span class="gp-hog-row-main"><b>${esc(m.title)}</b><small>${esc(m.from)} · ${esc(m.text.slice(0, 80))}</small></span>${ic('fa-chevron-right')}</button>`).join('')
            : '<div class="gp-hog-empty">No memos. Interdepartmental memos, decrees and summons arrive here as paper aeroplanes.</div>';
    }
    shell(screen, 'career', 'Ministry Career', [['job', 'My post'], ['tasks', 'Tasks', tasks.filter((t) => t.status === 'assigned').length || ''], ['memos', 'Memos', unread || '']], cur, body);
    onClick(screen, 'ww-job-edit', () => { ui.editJob = true; api.render(); });
    onClick(screen, 'ww-job-cancel', () => { ui.editJob = false; api.render(); });
    onForm(screen, '[data-ww-job]', (v) => { if (!v.title && !v.department) return; ui.editJob = false; act(api, () => saveJob(v.title, v.department), 'Post saved', 'fa-landmark'); });
    onForm(screen, '[data-ww-request]', (v) => act(api, () => careerRequest(v.kind || 'a raise', v.text), 'Memo sent. It folds into a paper aeroplane and flies off', 'fa-paper-plane'));
    onClick(screen, 'ww-task', (id, b) => act(api, () => setTaskDone(id, b.getAttribute('aria-pressed') !== 'true')));
    onClick(screen, 'ww-memo', (id) => { ui.open = id; api.changed(); });
    onClick(screen, 'ww-memo-back', () => { ui.open = null; api.render(); });
}

// ---------- Auror Case Files ----------
const SUSPECT_ICON = { suspect: 'fa-user', cleared: 'fa-user-check', arrested: 'fa-handcuffs', charged: 'fa-gavel', convicted: 'fa-dungeon', escaped: 'fa-person-running' };
function renderCases(screen, api) {
    const s = grownState();
    const g = grownStore();
    const list = caseList(s);
    const c = ui.open && s.cases.get(ui.open);
    if (c) {
        const notes = g.caseNotes[c.id] || [];
        const acc = g.accused[c.id];
        const body = `<div class="gp-hog-card gp-ww-casefile gp-ww-case-${c.status}">
                <div class="gp-ww-stamp">${esc(c.status.toUpperCase())}</div>
                <div class="gp-ww-badge-kicker">AUROR OFFICE · CASE FILE</div>
                <h3>${esc(c.title)}</h3>
                ${c.summary ? `<p>${esc(c.summary)}</p>` : ''}
                <small>${esc([c.lead && 'Lead: ' + c.lead, c.where].filter(Boolean).join(' · '))}</small>
            </div>
            <div class="gp-hog-section">Suspects</div>
            ${c.suspects.size ? [...c.suspects.values()].map((p) => row(SUSPECT_ICON[p.status] || 'fa-user', esc(p.name) + (acc && acc.name === p.name ? ' <span class="gp-hog-pill">your prime suspect</span>' : ''), esc([cap(p.status), p.note].filter(Boolean).join(' · ')), acc?.name === p.name ? '' : `<button type="button" class="gp-hog-accept" data-ww-accuse="${esc(p.name)}">${ic('fa-crosshairs')}</button>`)).join('') : '<p class="gp-hog-muted gp-hog-pad">No suspects yet.</p>'}
            <div class="gp-hog-section">Evidence</div>
            ${c.clues.length ? c.clues.map((k, i) => row(k.update ? 'fa-file-pen' : 'fa-magnifying-glass', `#${i + 1} ${esc(k.text)}`, esc(k.where))).join('') : '<p class="gp-hog-muted gp-hog-pad">No clues logged yet.</p>'}
            <div class="gp-hog-section">My notes</div>
            ${notes.map((n) => row('fa-feather-pointed', esc(n.text), '')).join('')}
            <form class="gp-hog-composer" data-ww-note><input name="text" maxlength="300" placeholder="Write a theory or note…"><button type="submit" aria-label="Add">${ic('fa-plus')}</button></form>
            <button type="button" class="gp-hog-link" data-ww-back>${ic('fa-chevron-left')} All cases</button>`;
        shell(screen, 'cases', 'Case Files', null, '', body);
        onClick(screen, 'ww-back', () => { ui.open = null; api.render(); });
        onClick(screen, 'ww-accuse', (name) => act(api, () => accuse(c.id, name), `${name} marked as your prime suspect`, 'fa-crosshairs'));
        onForm(screen, '[data-ww-note]', (v) => { if (v.text?.trim()) act(api, () => addCaseNote(c.id, v.text), 'Note added', 'fa-feather-pointed'); });
        return;
    }
    const cur = tabOf('cases', 'open');
    const shown = list.filter((x) => (cur === 'open') !== ['solved', 'closed'].includes(x.status));
    const body = shown.length ? shown.map((x) => `<button type="button" class="gp-hog-row gp-ww-case-${x.status}" data-ww-case="${esc(x.id)}"><span class="gp-hog-sigil">${ic(x.status === 'cold' ? 'fa-snowflake' : ['solved', 'closed'].includes(x.status) ? 'fa-folder-closed' : 'fa-folder-open')}</span>
        <span class="gp-hog-row-main"><b>${esc(x.title)}</b><small>${esc([cap(x.status), `${x.clues.length} clue${x.clues.length === 1 ? '' : 's'}`, `${x.suspects.size} suspect${x.suspects.size === 1 ? '' : 's'}`].join(' · '))}</small></span>${ic('fa-chevron-right')}</button>`).join('')
        : cur === 'open' ? empty('fa-user-secret', 'No open cases', 'When the story hands you an investigation, its file opens here with clues and suspects.') : '<div class="gp-hog-empty">No closed cases yet.</div>';
    shell(screen, 'cases', 'Case Files', [['open', 'Open', list.filter((x) => !['solved', 'closed'].includes(x.status)).length || ''], ['closed', 'Closed']], cur, body);
    onClick(screen, 'ww-case', (id) => { ui.open = id; api.render(); });
}

// ---------- St Mungo's ----------
const HEALTH_ICON = { injury: 'fa-bandage', curse: 'fa-skull-crossbones', illness: 'fa-virus', poisoning: 'fa-flask-vial', checkup: 'fa-stethoscope' };
function renderMungos(screen, api) {
    const s = grownState();
    const g = grownStore();
    const list = healthList(s);
    const cur = tabOf('mungos', 'chart');
    let body;
    if (cur === 'chart') {
        const ill = list.filter((h) => h.status !== 'healed');
        body = `<div class="gp-hog-card gp-ww-health ${ill.length ? 'gp-ww-unwell' : 'gp-ww-well'}">${ic(ill.length ? 'fa-heart-pulse' : 'fa-heart')}<span class="gp-hog-row-main"><b>${ill.length ? `${ill.length} thing${ill.length === 1 ? '' : 's'} being treated` : 'Clean bill of health'}</b><small>${ill.length ? 'Your Healers’ notes are below.' : 'Nothing on your chart right now.'}</small></span></div>
        ${list.map((h) => `<div class="gp-hog-card gp-ww-condition gp-ww-st-${h.status}">
            <div class="gp-hog-card-title">${ic(HEALTH_ICON[norm(h.kind)] || 'fa-notes-medical')} ${esc(h.name)} <span class="gp-hog-pill">${esc(cap(h.status))}</span></div>
            <p class="gp-hog-muted">${esc([h.kind && cap(h.kind), h.treatment && 'Treatment: ' + h.treatment, h.healer && (/^healer\b/i.test(h.healer) ? h.healer : 'Healer ' + h.healer)].filter(Boolean).join(' · '))}</p>
            ${h.notes.length ? `<p>${esc(h.notes[h.notes.length - 1])}</p>` : ''}
            ${h.status !== 'healed' && h.treatment ? `<button type="button" class="gp-hog-accept" data-ww-remedy="${esc(h.id)}" ${fresh(g.treated[h.id]) ? 'disabled' : ''}>${ic('fa-prescription-bottle-medical')} ${fresh(g.treated[h.id]) ? 'Taken' : 'Take remedy'}</button>` : ''}
        </div>`).join('')}`;
    } else {
        const appts = g.appointments.filter((a) => !a.cancelled).slice().reverse();
        body = `<form class="gp-hog-plan" data-ww-appt>
            <div class="gp-hog-section">Book with the Welcome Witch</div>
            <label class="gp-hog-field"><span>What’s wrong?</span><input name="reason" maxlength="200" placeholder="e.g. my ears keep sprouting feathers" required></label>
            <label class="gp-hog-field"><span>Ward</span><select name="ward">${WARDS.map((w) => `<option>${esc(w)}</option>`).join('')}</select></label>
            <label class="gp-hog-field"><span>When</span><input name="when" maxlength="40" placeholder="e.g. tomorrow morning"></label>
            <button type="submit" class="gp-hog-big">${ic('fa-calendar-check')} Book appointment</button>
        </form>
        ${appts.length ? `<div class="gp-hog-section">Your appointments</div>${appts.map((a) => row('fa-hospital', esc(a.ward), esc([a.reason, a.when].filter(Boolean).join(' · ')), `<button type="button" class="gp-hog-decline" data-ww-cancel-appt="${esc(a.id)}" aria-label="Cancel">${ic('fa-xmark')}</button>`)).join('')}` : ''}`;
    }
    shell(screen, 'mungos', 'St Mungo’s', [['chart', 'My chart', list.filter((h) => h.status !== 'healed').length || ''], ['book', 'Appointments']], cur, body);
    onClick(screen, 'ww-remedy', (id) => act(api, () => takeRemedy(id), 'Remedy taken. It tastes awful', 'fa-prescription-bottle-medical'));
    onForm(screen, '[data-ww-appt]', (v) => act(api, () => bookAppointment(v.reason, v.ward, v.when), 'Appointment booked', 'fa-calendar-check'));
    onClick(screen, 'ww-cancel-appt', (id) => act(api, () => cancelAppointment(id), 'Appointment cancelled', 'fa-xmark'));
}
// ---------- Floo Network ----------
function renderFloo(screen, api) {
    const s = grownState();
    const g = grownStore();
    const cur = tabOf('floo', 'book');
    const book = [...s.fireplaces.values()];
    for (const [n, a] of FLOO_PLACES) if (!book.some((f) => norm(f.name) === norm(n))) book.push({ id: 'pub-' + n, name: n, address: a, kind: 'place', pub: true });
    let body;
    if (cur === 'book') {
        const target = ui.open && book.find((f) => f.id === ui.open);
        body = `<div class="gp-ww-hearth" aria-hidden="true"><i></i><i></i><i></i></div>
        ${target ? `<div class="gp-hog-card"><div class="gp-hog-card-title">${ic('fa-fire')} ${esc(target.name)}</div><p class="gp-hog-muted">${esc(target.address)}</p>
            <form class="gp-hog-plan" data-ww-firecall><label class="gp-hog-field"><span>Say</span><input name="note" maxlength="200" placeholder="What you’ll say when your head appears (optional)"></label>
            <div class="gp-ww-two"><button type="submit" class="gp-hog-big">${ic('fa-comment')} Fire-call</button><button type="button" class="gp-hog-big gp-ww-green" data-ww-travel>${ic('fa-fire')} Travel there</button></div></form>
            <button type="button" class="gp-hog-link" data-ww-back>${ic('fa-chevron-left')} Back</button></div>` : ''}
        <div class="gp-hog-section">Fireplaces</div>
        ${book.map((f) => `<button type="button" class="gp-hog-row" data-ww-hearth="${esc(f.id)}"><span class="gp-hog-sigil">${ic(f.kind === 'contact' ? 'fa-user' : 'fa-fire-flame-simple')}</span><span class="gp-hog-row-main"><b>${esc(f.name)}</b><small>${esc(f.address || (f.kind === 'contact' ? 'private grate' : ''))}</small></span>${ic('fa-chevron-right')}</button>`).join('')}
        <form class="gp-hog-plan" data-ww-addfloo><div class="gp-hog-section">Add a fireplace</div>
            <label class="gp-hog-field"><span>Who or where</span><input name="who" maxlength="60" required></label>
            <label class="gp-hog-field"><span>Floo address</span><input name="address" maxlength="80" placeholder="e.g. The Burrow"></label>
            <button type="submit" class="gp-hog-big">${ic('fa-plus')} Add</button></form>`;
    } else {
        const log = g.floos.map((f) => ({ icon: f.kind === 'travel' ? 'fa-fire' : 'fa-comment', title: (f.kind === 'travel' ? 'Travelled to ' : 'Fire-called ') + f.to, sub: f.note, at: f.at }))
            .concat(s.flooLog.map((f) => ({ icon: f.event === 'blocked' ? 'fa-ban' : f.event === 'travel' ? 'fa-fire' : 'fa-comment', title: `${cap(f.event)}${f.name ? ': ' + f.name : ''}`, sub: f.note, at: 0, index: f.index })));
        body = log.length ? log.reverse().map((x) => row(x.icon, esc(x.title), esc(x.sub))).join('') : '<div class="gp-hog-empty">No fire-calls yet.</div>';
    }
    shell(screen, 'floo', 'Floo Network', [['book', 'Fireplaces'], ['log', 'Recent']], cur, body);
    onClick(screen, 'ww-hearth', (id) => { ui.open = id; api.render(); screen.querySelector('.gp-hog-scroll')?.scrollTo(0, 0); });
    onClick(screen, 'ww-back', () => { ui.open = null; api.render(); });
    const target = ui.open && book.find((f) => f.id === ui.open);
    onForm(screen, '[data-ww-firecall]', (v) => { ui.open = null; act(api, () => floo(target.name, 'call', v.note), `Your head pops into ${target.name}’s fireplace…`, 'fa-fire'); });
    onClick(screen, 'ww-travel', () => { ui.open = null; act(api, () => floo(target.name, 'travel'), `“${target.name}!” Green flames whoosh`, 'fa-fire'); });
    onForm(screen, '[data-ww-addfloo]', (v) => { if (v.who?.trim()) act(api, () => addFireplace(v.who, v.address), 'Fireplace added', 'fa-plus'); });
}

// ---------- Wizarding Home ----------
function renderHome(screen, api) {
    const s = grownState();
    const g = grownStore();
    const h = s.home;
    const cur = tabOf('dwelling', 'home');
    let body;
    if (cur === 'home') {
        if (ui.editHome || !(h.name || h.address || h.kind)) {
            body = `${!(h.name || h.address) ? empty('fa-house-chimney', 'Where do you live?', 'Move in somewhere in the story, or describe your home here.') : ''}
            <form class="gp-hog-plan" data-ww-home>
                <label class="gp-hog-field"><span>Home’s name</span><input name="name" maxlength="60" placeholder="e.g. Shell Cottage" value="${esc(g.home.name || h.name)}"></label>
                <label class="gp-hog-field"><span>Kind</span><select name="kind">${['', 'Cottage', 'Flat above a shop', 'Townhouse', 'Manor', 'Houseboat', 'Tower', 'Caravan (bigger inside)'].map((k) => `<option${k === (g.home.kind || h.kind) ? ' selected' : ''} value="${esc(k)}">${k || 'Choose…'}</option>`).join('')}</select></label>
                <label class="gp-hog-field"><span>Address</span><input name="address" maxlength="80" placeholder="e.g. Diagon Alley, above the apothecary" value="${esc(g.home.address || h.address)}"></label>
                <label class="gp-hog-field"><span>House-elf</span><input name="elf" maxlength="40" placeholder="Name, if you have one" value="${esc(g.home.elf || h.elf)}"></label>
                <button type="submit" class="gp-hog-big">${ic('fa-check')} Save home</button>
                ${ui.editHome ? '<button type="button" class="gp-hog-link" data-ww-home-cancel>Cancel</button>' : ''}
            </form>`;
        } else {
            body = `<div class="gp-hog-card gp-ww-homecard"><div class="gp-ww-house-art" aria-hidden="true">${ic('fa-house-chimney-window')}</div>
                <h3>${esc(h.name || 'Home')}</h3><p>${esc([h.kind, h.address].filter(Boolean).join(' · '))}</p>${h.elf ? `<small>${ic('fa-broom')} House-elf: ${esc(h.elf)}</small>` : ''}</div>
            <div class="gp-hog-section">Rooms</div>
            <div class="gp-hog-chips">${[...h.rooms].map((r) => `<span>${esc(r)}</span>`).join('') || '<span class="gp-hog-muted">No rooms listed</span>'}</div>
            <form class="gp-hog-composer" data-ww-room><input name="room" maxlength="40" placeholder="Add a room (e.g. potions cellar)"><button type="submit" aria-label="Add">${ic('fa-plus')}</button></form>
            ${s.home.log.length ? `<div class="gp-hog-section">Household news</div>${s.home.log.slice(-6).reverse().map((x) => row('fa-house-chimney', esc(cap(x.event)), esc(x.note))).join('')}` : ''}
            <button type="button" class="gp-hog-link" data-ww-home-edit>${ic('fa-pen')} Edit home</button>`;
        }
    } else if (cur === 'wards') {
        const storyWards = h.wards;
        body = `<p class="gp-hog-muted gp-hog-pad">Protective enchantments on your home. Raise or lower them any time.</p>
        ${[...new Set([...WARD_OPTIONS, ...storyWards])].map((w) => { const st = g.wards[w]; const onoff = st ? st.on : storyWards.has(w); return `<div class="gp-hog-row"><span class="gp-hog-sigil">${ic('fa-shield-halved')}</span><span class="gp-hog-row-main"><b>${esc(w)}</b><small>${onoff ? 'Active' : 'Down'}</small></span><button type="button" class="gp-ww-switch" role="switch" aria-checked="${onoff}" data-ww-ward="${esc(w)}"><i></i></button></div>`; }).join('')}`;
    } else {
        const chores = g.chores.slice().sort((a, b) => Number(a.done) - Number(b.done));
        body = `<form class="gp-hog-plan" data-ww-chore>
            <label class="gp-hog-field"><span>Chore</span><input name="text" maxlength="120" placeholder="e.g. de-gnome the garden" required></label>
            ${h.elf ? `<label class="gp-ww-check"><input type="checkbox" name="elf" value="1"> Ask ${esc(h.elf)} to do it</label>` : ''}
            <button type="submit" class="gp-hog-big">${ic('fa-plus')} Add chore</button></form>
        ${chores.map((c) => `<div class="gp-hog-row${c.done ? ' gp-hog-done' : ''}"><button type="button" class="gp-hog-check" data-ww-chore-toggle="${esc(c.id)}" aria-pressed="${c.done}">${c.done ? ic('fa-check') : ''}</button><span class="gp-hog-row-main"><b>${esc(c.text)}</b>${c.elf ? `<small>${esc(h.elf || 'house-elf')}</small>` : ''}</span><button type="button" class="gp-hog-decline" data-ww-chore-del="${esc(c.id)}" aria-label="Delete">${ic('fa-xmark')}</button></div>`).join('')}`;
    }
    shell(screen, 'dwelling', 'My Home', [['home', 'Home'], ['wards', 'Wards'], ['chores', 'Chores', g.chores.filter((c) => !c.done).length || '']], cur, body);
    onClick(screen, 'ww-home-edit', () => { ui.editHome = true; api.render(); });
    onClick(screen, 'ww-home-cancel', () => { ui.editHome = false; api.render(); });
    onForm(screen, '[data-ww-home]', (v) => { ui.editHome = false; act(api, () => saveHome(v), 'Home saved', 'fa-house-chimney'); });
    onForm(screen, '[data-ww-room]', (v) => { if (v.room?.trim()) act(api, () => addRoom(v.room)); });
    onClick(screen, 'ww-ward', (w, b) => { const next = b.getAttribute('aria-checked') !== 'true'; act(api, () => setWard(w, next), `${w} ${next ? 'raised' : 'lowered'}`, 'fa-shield-halved'); });
    onForm(screen, '[data-ww-chore]', (v) => act(api, () => addChore(v.text, !!v.elf)));
    onClick(screen, 'ww-chore-toggle', (id) => act(api, () => toggleChore(id)));
    onClick(screen, 'ww-chore-del', (id) => act(api, () => deleteChore(id)));
}

// ---------- Portkey Travel ----------
function renderPortkey(screen, api) {
    const s = grownState();
    const g = grownStore();
    const cur = tabOf('portkey', 'book');
    let body;
    if (cur === 'book') {
        body = `<div class="gp-hog-card gp-ww-ticket-head">${ic('fa-earth-europe')}<span class="gp-hog-row-main"><b>Department of Magical Transportation</b><small>Portkey Office · licensed departures</small></span>${vaultChip()}</div>
        <form class="gp-hog-plan" data-ww-trip>
            <label class="gp-hog-field"><span>Destination</span><select name="to">${DESTINATIONS.map(([d, c, , p]) => `<option value="${esc(d)}">${esc(d)}, ${esc(c)} · from ${esc(priceText(p))}</option>`).join('')}</select></label>
            <label class="gp-hog-field"><span>Class</span><select name="cls">${CLASSES.map(([id, l, m]) => `<option value="${id}">${esc(l)}${m > 1 ? ' ×' + m : ''}</option>`).join('')}</select></label>
            <label class="gp-hog-field"><span>Departure</span><input name="when" maxlength="40" placeholder="e.g. Saturday, 7:02 am"></label>
            <button type="submit" class="gp-hog-big">${ic('fa-ticket')} Book Portkey</button>
        </form>`;
    } else {
        const story = [...s.portkeys.values()];
        const mine = g.trips.slice().reverse();
        body = mine.length || story.length ? `${mine.map((t) => { const st = s.portkeys.get('pk-' + t.to.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')); const dest = DESTINATIONS.find((d) => d[0] === t.to); return `<div class="gp-ww-ticket${t.cancelled ? ' gp-ww-cancelled' : ''}">
            <div class="gp-ww-ticket-top"><span>PORTKEY</span><b>${esc(t.cancelled ? 'CANCELLED' : t.past ? 'TAKEN' : (st?.status || 'booked').toUpperCase())}</b></div>
            <h3>${esc(t.to)}</h3><p>${esc([dest?.[2], t.when].filter(Boolean).join(' · '))}</p>
            <small>${esc(CLASSES.find((c) => c[0] === t.cls)?.[1] || '')} · ${esc(fmtMoney(t.price))}${st?.object ? ' · Portkey: ' + esc(st.object) : ''}</small>
            ${t.cancelled || t.past ? '' : `<button type="button" class="gp-hog-link" data-ww-cancel-trip="${esc(t.id)}">Cancel (half refund)</button>`}</div>`; }).join('')}
        ${story.filter((p) => !mine.some((t) => t.to.toLowerCase() === p.to.toLowerCase())).map((p) => row('fa-earth-europe', esc(p.to), esc([cap(p.status), p.when, p.object].filter(Boolean).join(' · ')))).join('')}`
            : '<div class="gp-hog-empty">No trips booked yet.</div>';
    }
    shell(screen, 'portkey', 'Portkey Travel', [['book', 'Book'], ['trips', 'My trips', g.trips.filter((t) => !t.cancelled).length || '']], cur, body);
    onForm(screen, '[data-ww-trip]', (v) => { ui.tab.portkey = 'trips'; act(api, () => bookTrip(v.to, v.when, v.cls), (p) => `Portkey booked · ${fmtMoney(p)}`, 'fa-ticket'); });
    onClick(screen, 'ww-cancel-trip', (id) => act(api, () => cancelTrip(id), 'Trip cancelled, half refunded', 'fa-xmark'));
}

// ---------- Witch Weekly ----------
function renderWeekly(screen, api) {
    const s = grownState();
    const g = grownStore();
    const cur = tabOf('witchweekly', 'issue');
    const is = g.issue;
    let body;
    if (cur === 'issue') {
        body = is ? `<div class="gp-ww-mag-cover"><div class="gp-ww-mag-title">Witch Weekly</div><div class="gp-ww-mag-no">Issue ${is.no}</div><h3>${esc(is.cover)}</h3></div>
            ${is.articles.map((a) => `<article class="gp-hog-card gp-ww-article"><div class="gp-ww-section-tag">${esc(a.section)}</div><h4>${esc(a.title)}</h4><p>${esc(a.text)}</p></article>`).join('')}
            ${is.quiz ? `<div class="gp-hog-card gp-ww-quiz"><div class="gp-hog-card-title">${ic('fa-circle-question')} ${esc(is.quiz.title || 'Quiz')}</div><p>${esc(is.quiz.question)}</p>
                ${is.quiz.options.map((o, i) => `<button type="button" class="gp-hog-option" data-ww-quiz="${i}" aria-pressed="${g.quiz.answer === i}">${esc(o)}</button>`).join('')}
                ${Number.isInteger(g.quiz.answer) && is.quiz.results[g.quiz.answer] ? `<p class="gp-hog-quiz-result">${esc(is.quiz.results[g.quiz.answer])}</p>` : ''}</div>` : ''}
            ${is.horoscope ? `<div class="gp-hog-card"><div class="gp-hog-card-title">${ic('fa-moon')} Your stars</div><p>${esc(is.horoscope)}</p></div>` : ''}
            <button type="button" class="gp-hog-big" data-ww-issue ${ui.busy ? 'disabled' : ''}>${ic(ui.busy ? 'fa-spinner fa-spin' : 'fa-newspaper')} ${ui.busy ? 'Printing…' : 'Next issue'}</button>`
            : `${empty('fa-book-open-reader', 'Witch Weekly', 'Gossip, robes, home charms, quizzes and your stars, fresh from the press.')}<button type="button" class="gp-hog-big" data-ww-issue ${ui.busy ? 'disabled' : ''}>${ic(ui.busy ? 'fa-spinner fa-spin' : 'fa-newspaper')} ${ui.busy ? 'Printing…' : 'Get this week’s issue'}</button>`;
        if (s.features.length) body = `<div class="gp-hog-section">You’re in the magazine!</div>${s.features.slice().reverse().map((f) => `<article class="gp-hog-card gp-ww-article gp-ww-feature"><div class="gp-ww-section-tag">Featured${f.by ? ' · ' + esc(f.by) : ''}</div><h4>${esc(f.headline)}</h4>${f.text ? `<p>${esc(f.text)}</p>` : ''}</article>`).join('')}` + body;
    } else {
        body = `<form class="gp-hog-plan" data-ww-advice><div class="gp-hog-section">Dear Witch Weekly…</div>
            <label class="gp-hog-field"><span>Your letter (anonymous)</span><textarea name="q" rows="3" maxlength="600" required placeholder="My husband turned the cat into a teapot and won’t turn it back…"></textarea></label>
            <button type="submit" class="gp-hog-big" ${ui.busy ? 'disabled' : ''}>${ic(ui.busy ? 'fa-spinner fa-spin' : 'fa-feather-pointed')} ${ui.busy ? 'Waiting for the post…' : 'Send letter'}</button></form>
        ${g.advice.map((a) => `<div class="gp-hog-card gp-ww-advice"><p class="gp-hog-muted">“${esc(a.q)}”</p><p>${esc(a.a)}</p></div>`).join('')}`;
    }
    shell(screen, 'witchweekly', 'Witch Weekly', [['issue', 'This week'], ['advice', 'Agony aunt']], cur, body);
    onClick(screen, 'ww-issue', () => busy(api, generateIssue, 'New issue out!', 'fa-book-open-reader'));
    onClick(screen, 'ww-quiz', (i) => { grownStore().quiz.answer = Number(i); act(api, () => {}); });
    onForm(screen, '[data-ww-advice]', (v) => busy(api, () => askAgonyAunt(v.q), 'The agony aunt replied', 'fa-feather-pointed'));
}

// ---------- Leaky Cauldron ----------
function renderLeaky(screen, api) {
    const s = grownState();
    const g = grownStore();
    const cur = tabOf('leaky', 'bar');
    let body;
    if (cur === 'bar') {
        body = `<div class="gp-hog-card gp-ww-pubsign">${ic('fa-beer-mug-empty')}<span class="gp-hog-row-main"><b>The Leaky Cauldron</b><small>Charing Cross Road · est. 1500</small></span>${vaultChip()}</div>
        ${MENU.map(([n, i, p]) => row(i, esc(n), esc(priceText(p)), `<button type="button" class="gp-hog-accept" data-ww-order="${esc(n)}">Order</button>`)).join('')}
        ${g.orders.length ? `<div class="gp-hog-section">Your tab</div>${g.orders.slice(-5).reverse().map((o) => row('fa-receipt', esc(o.item), esc(fmtMoney(o.price)))).join('')}` : ''}`;
    } else if (cur === 'rooms') {
        body = `${g.room ? `<div class="gp-hog-card gp-ww-roomkey">${ic('fa-key')}<span class="gp-hog-row-main"><b>Room ${g.room.room}</b><small>${g.room.nights} night${g.room.nights === 1 ? '' : 's'} · ${esc(fmtMoney(g.room.price))}</small></span></div>` : ''}
        <form class="gp-hog-plan" data-ww-room-rent><label class="gp-hog-field"><span>Nights</span><input name="nights" type="number" min="1" max="14" value="1"></label>
            <p class="gp-hog-muted gp-hog-pad">${esc(priceText(ROOM_PRICE))} a night, breakfast included. Mind the stairs.</p>
            <button type="submit" class="gp-hog-big">${ic('fa-bed')} Rent a room</button></form>`;
    } else {
        const b = g.board;
        body = `${s.notices.length ? s.notices.slice(-4).reverse().map((n) => `<div class="gp-ww-notice">${esc(n.text)}${n.from ? `<small>— ${esc(n.from)}</small>` : ''}</div>`).join('') : ''}
        ${b ? b.notices.map((n) => `<div class="gp-ww-notice">${esc(n.text)}${n.from ? `<small>— ${esc(n.from)}</small>` : ''}</div>`).join('') + (b.patrons.length ? `<div class="gp-hog-section">At the bar right now</div>${b.patrons.map((p) => row('fa-user', esc(p.name), esc(p.doing))).join('')}` : '') : (!s.notices.length ? '<div class="gp-hog-empty">Take a look at what’s pinned up today.</div>' : '')}
        <button type="button" class="gp-hog-big" data-ww-board ${ui.busy ? 'disabled' : ''}>${ic(ui.busy ? 'fa-spinner fa-spin' : 'fa-thumbtack')} ${ui.busy ? 'Looking…' : 'Check the board'}</button>`;
    }
    shell(screen, 'leaky', 'Leaky Cauldron', [['bar', 'Bar'], ['rooms', 'Rooms'], ['board', 'Notice board']], cur, body);
    onClick(screen, 'ww-order', (n) => act(api, () => orderItem(n), (p) => `${n} ordered · ${fmtMoney(p)}`, 'fa-beer-mug-empty'));
    onForm(screen, '[data-ww-room-rent]', (v) => act(api, () => rentRoom(v.nights), (p) => `Room rented · ${fmtMoney(p)}`, 'fa-key'));
    onClick(screen, 'ww-board', () => busy(api, refreshBoard, '', ''));
}

// ---------- Pro Quidditch ----------
const POSITIONS = ['Fan', 'Seeker', 'Keeper', 'Chaser', 'Beater', 'Captain', 'Reserve', 'Coach'];
function renderQuidditch(screen, api) {
    const w = worldState();
    const g = grownStore();
    settleBets(w);
    const table = proLeague(w);
    const fixtures = [...w.fixtures.values()].sort((a, b) => Number(a.status === 'played') - Number(b.status === 'played') || b.index - a.index);
    const cur = tabOf('quidditch', 'league');
    let body;
    if (cur === 'league') {
        body = table.length ? `<div class="gp-hog-card gp-hog-league gp-ww-league"><div class="gp-hog-league-row gp-hog-league-head"><span></span><span>Team</span><span>P</span><span>W</span><span>Pts</span></div>
            ${table.map((r, i) => `<div class="gp-hog-league-row${norm(r.team) === norm(w.team.name) ? ' gp-hog-mine' : ''}"><span>${i + 1}</span><span>${esc(r.team)}</span><span>${r.played}</span><span>${r.won}</span><b>${r.points}</b></div>`).join('')}</div>
            <p class="gp-hog-muted gp-hog-pad">3 points for a win. Results come from the story.</p>`
            : `${empty('fa-broom', 'League table', 'Match results from the story fill the British and Irish Quidditch League table.')}<div class="gp-hog-chips">${PRO_TEAMS.map((t) => `<span>${esc(t)}</span>`).join('')}</div>`;
    } else if (cur === 'fixtures') {
        body = fixtures.length ? fixtures.map((f) => {
            const p = parseFixture(f);
            const open = f.status !== 'played' && !f.result && p;
            const myBet = g.bets.find((b) => norm(b.match) === norm(f.match) && !b.settled);
            return `<div class="gp-hog-card gp-ww-fixture"><div class="gp-hog-card-title">${ic(f.status === 'played' || f.result ? 'fa-flag-checkered' : 'fa-calendar-day')} ${esc(f.match)}</div>
                <p class="gp-hog-muted">${esc([f.when, f.result || cap(f.status)].filter(Boolean).join(' · '))}</p>
                ${myBet ? `<p>${ic('fa-coins')} Your bet: ${esc(myBet.pick)} · ${esc(fmtMoney(myBet.paid))} at ${myBet.odds}×</p>` : open ? `<form class="gp-ww-bet" data-ww-bet="${esc(f.match)}"><select name="pick">${[p.home, p.away].map((t) => `<option value="${esc(t)}">${esc(t)} (${oddsFor(t, w)}×)</option>`).join('')}</select><input name="stake" type="number" min="1" max="1000" value="5" aria-label="Galleons"><button type="submit" class="gp-hog-accept">Bet</button></form>` : ''}
            </div>`;
        }).join('') : '<div class="gp-hog-empty">No fixtures announced. Upcoming matches from the story appear here, and you can bet on them.</div>';
    } else if (cur === 'bets') {
        const won = g.bets.filter((b) => b.won).reduce((n, b) => n + (b.payout || 0), 0);
        const spent = g.bets.reduce((n, b) => n + (b.paid || 0), 0);
        body = `<div class="gp-hog-card gp-hog-statgrid"><div><b>${g.bets.length}</b><small>bets</small></div><div><b>${g.bets.filter((b) => b.won).length}</b><small>won</small></div><div><b class="${won - spent >= 0 ? 'gp-hog-up' : 'gp-hog-down'}">${esc(fmtMoney(won - spent))}</b><small>profit</small></div></div>
        ${g.bets.slice().reverse().map((b) => row(b.settled ? (b.won ? 'fa-trophy' : 'fa-xmark') : 'fa-hourglass-half', `${esc(b.pick)} · ${esc(fmtMoney(b.paid))}`, esc(`${b.match} · ${b.settled ? (b.won ? 'won ' + fmtMoney(b.payout) : 'lost') : 'at ' + b.odds + '×, waiting for the result'}`))).join('') || '<p class="gp-hog-muted gp-hog-pad">Bet on upcoming matches in Fixtures. Payouts land in Gringotts.</p>'}`;
    } else {
        const t = w.team;
        const stats = Object.entries(w.stats);
        body = ui.editTeam || !t.role ? `<form class="gp-hog-plan" data-ww-team>
                ${!t.role ? empty('fa-broom', 'Your team', 'Support a club, or play for one if the story makes you a pro.') : ''}
                <label class="gp-hog-field"><span>Role</span><select name="role">${POSITIONS.map((p) => `<option${p === (worldStore().team.role || t.role) ? ' selected' : ''}>${p}</option>`).join('')}</select></label>
                <label class="gp-hog-field"><span>Club</span><select name="team">${PRO_TEAMS.concat(t.name && !PRO_TEAMS.includes(t.name) ? [t.name] : []).map((x) => `<option${x === t.name ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
                <button type="submit" class="gp-hog-big">${ic('fa-check')} Save</button>
            </form>`
            : `<div class="gp-hog-card gp-hog-teamcard"><span class="gp-hog-crest gp-hog-crest-sm gp-hog-crest-none">${ic('fa-broom')}</span><span class="gp-hog-row-main"><b>${esc(t.role === 'Fan' ? 'Supporter' : t.role)}</b><small>${esc([t.name, t.broom && 'flies a ' + t.broom].filter(Boolean).join(' · '))}</small></span></div>
            ${stats.length ? `<div class="gp-hog-card gp-hog-wandstats">${stats.map(([k, n]) => `<div><b>${n}</b><small>${esc(k === 'snitch' ? 'snitches caught' : k + (n === 1 ? '' : 's'))}</small></div>`).join('')}</div>` : ''}
            <button type="button" class="gp-hog-link" data-ww-team-edit>${ic('fa-pen')} Change</button>`;
    }
    shell(screen, 'quidditch', 'Pro Quidditch', [['league', 'League'], ['fixtures', 'Fixtures', fixtures.filter((f) => f.status !== 'played' && !f.result).length || ''], ['bets', 'Bets', g.bets.filter((b) => !b.settled).length || ''], ['team', 'My team']], cur, body);
    screen.querySelectorAll('[data-ww-bet]').forEach((f) => f.onsubmit = (e) => { e.preventDefault(); const v = fd(f); act(api, () => placeBet(f.dataset.wwBet, v.pick, v.stake), (p) => `Bet placed · ${fmtMoney(p)} on ${v.pick}`, 'fa-coins'); });
    onClick(screen, 'ww-team-edit', () => { ui.editTeam = true; api.render(); });
    onForm(screen, '[data-ww-team]', (v) => { ui.editTeam = false; act(api, () => saveTeam(v.role, v.team), 'Saved', 'fa-broom'); });
}

// ---------- Duelling Circuit ----------
function renderDuelling(screen, api) {
    const s = grownState();
    const g = grownStore();
    const rec = duelRecord(s);
    const cur = tabOf('duelling', 'record');
    let body;
    if (cur === 'record') {
        body = `<div class="gp-hog-card gp-ww-duelcard"><div class="gp-ww-badge-kicker">DUELLING CIRCUIT</div><h3>${esc(rec.tier)}</h3><p>Rating ${rec.rating}${rec.streak > 1 ? ` · ${rec.streak} wins in a row` : ''}</p>
            ${rec.next ? `<small>${rec.next.need} more win${rec.next.need === 1 ? '' : 's'} to ${esc(rec.next.name)}</small>` : '<small>Top of the circuit</small>'}</div>
        <div class="gp-hog-card gp-hog-statgrid"><div><b>${rec.won}</b><small>won</small></div><div><b>${rec.lost}</b><small>lost</small></div><div><b>${rec.draw}</b><small>drawn</small></div></div>
        ${s.duels.length ? `<div class="gp-hog-section">Duels</div>${s.duels.slice().reverse().map((d) => row(d.result === 'won' ? 'fa-trophy' : d.result === 'lost' ? 'fa-heart-crack' : 'fa-equals', `${cap(d.result)} vs ${esc(d.opponent)}`, esc([d.venue, d.spells, d.note].filter(Boolean).join(' · ')), '', 'gp-ww-duel-' + d.result)).join('')}` : '<p class="gp-hog-muted gp-hog-pad">Duels you fight in the story are recorded here.</p>'}`;
    } else if (cur === 'ladder') {
        const ladder = duelLadder(s);
        body = `<div class="gp-hog-card gp-hog-league gp-ww-ladder">${ladder.map((r, i) => `<div class="gp-hog-league-row gp-ww-ladder-row${r.me ? ' gp-hog-mine' : ''}"><span>${i + 1}</span><span>${esc(r.name)}${r.me ? ' (you)' : ''}</span><b>${r.rating}</b></div>`).join('')}</div>
        <div class="gp-hog-section">Send a challenge</div>
        <form class="gp-hog-plan" data-ww-challenge>
            <label class="gp-hog-field"><span>Challenge</span><input name="who" maxlength="60" required placeholder="Who are you calling out?"></label>
            <label class="gp-hog-field"><span>Where</span><input name="venue" maxlength="60" placeholder="e.g. the Ministry duelling hall"></label>
            <label class="gp-hog-field"><span>Stakes</span><input name="stakes" maxlength="80" placeholder="e.g. 10 Galleons, or bragging rights"></label>
            <button type="submit" class="gp-hog-big">${ic('fa-bolt')} Send challenge</button></form>
        ${g.challenges.length ? g.challenges.slice().reverse().slice(0, 5).map((c) => row('fa-scroll', 'Challenged ' + esc(c.who), esc([c.venue, c.stakes].filter(Boolean).join(' · ')))).join('') : ''}`;
    } else {
        const wd = worldState().wand;
        const known = wd.wood || wd.core;
        const lore = WAND_CORES.find(([re]) => re.test(wd.core || ''))?.[1];
        const v = worldStore().wand;
        const casts = spellList(hogState()).reduce((n, x) => n + (x.casts || 0), 0);
        body = ui.editWand || !known ? `<form class="gp-hog-plan" data-ww-wand>
                ${!known ? empty('fa-wand-sparkles', 'No wand on record', 'Pick your wand’s details, or let the story fill them in.') : ''}
                ${[['wood', 'Wood'], ['core', 'Core'], ['length', 'Length'], ['flexibility', 'Flexibility'], ['maker', 'Wandmaker']].map(([f, l]) => { const c = v[f] || wd[f] || ''; const opts = WAND_OPTIONS[f].includes(c) || !c ? WAND_OPTIONS[f] : [c, ...WAND_OPTIONS[f]]; return `<label class="gp-hog-field"><span>${l}</span><select name="${f}"><option value="">Choose…</option>${opts.map((o) => `<option${o === c ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`; }).join('')}
                <button type="submit" class="gp-hog-big">${ic('fa-check')} Save wand</button>
                ${ui.editWand ? '<button type="button" class="gp-hog-link" data-ww-wand-cancel>Cancel</button>' : ''}</form>`
            : `<div class="gp-hog-wandcard${wd.broken ? ' gp-hog-broken' : ''}"><div class="gp-hog-wand-art" aria-hidden="true"><i></i></div>
                <h3>${esc([wd.wood, wd.core].filter(Boolean).join(' and '))}</h3><p>${esc([wd.length, wd.flexibility].filter(Boolean).join(', '))}</p>${wd.maker ? `<small>Made by ${esc(wd.maker)}</small>` : ''}</div>
            ${lore ? `<div class="gp-hog-card"><div class="gp-hog-card-title">${ic('fa-book-open')} Wand lore</div><p class="gp-hog-muted">${esc(lore)}</p></div>` : ''}
            <div class="gp-hog-card gp-hog-wandstats"><div><b>${casts}</b><small>spells cast</small></div><div><b>${rec.won}</b><small>duels won</small></div></div>
            <button type="button" class="gp-hog-link" data-ww-wand-edit>${ic('fa-pen')} Edit wand</button>`;
    }
    shell(screen, 'duelling', 'Duelling Circuit', [['record', 'Record'], ['ladder', 'Rankings'], ['wand', 'My wand']], cur, body);
    onForm(screen, '[data-ww-challenge]', (v) => act(api, () => challenge(v.who, v.stakes, v.venue), `Challenge sent to ${v.who}`, 'fa-bolt'));
    onClick(screen, 'ww-wand-edit', () => { ui.editWand = true; api.render(); });
    onClick(screen, 'ww-wand-cancel', () => { ui.editWand = false; api.render(); });
    onForm(screen, '[data-ww-wand]', (v) => { ui.editWand = false; act(api, () => saveWand(v), 'Wand saved', 'fa-wand-sparkles'); });
}
