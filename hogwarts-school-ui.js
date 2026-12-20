// Screens for the school apps: Class Timetable, Report Card, Sorting Quiz, Clubs & Societies (data in hogwarts.js).
import {
    HOUSES, HOUSE_STYLE, DAYS, GRADES, SORTING_QUIZ, hogState, hogStore, setHouse, timetable, generateTimetable,
    homeworkList, setHomeworkDone, reportCard, gradeInfo, clubList, setClubJoined, scoreSorting, saveSortingResult,
} from './hogwarts.js';
import { esc, ic, header, tabs, crest, keepScroll } from './hogwarts-ui.js';
import { getRpDateTime } from './state.js';

export const SCHOOL_APPS = ['timetable', 'report', 'sorting', 'clubs'];

const ui = { ttTab: 'week', day: '', generating: false, year: 0, reportOpen: null, quiz: null, clubTab: 'mine' };

export function renderSchoolApp(screen, id, api) {
    if (id === 'timetable') renderTimetable(screen, api);
    else if (id === 'report') renderReport(screen, api);
    else if (id === 'sorting') renderSorting(screen, api);
    else if (id === 'clubs') renderClubs(screen, api);
}

const SUBJECT_ICONS = [
    [/potion/i, 'fa-flask'], [/charm/i, 'fa-wand-magic-sparkles'], [/transfig/i, 'fa-shuffle'], [/defen[cs]e|dark arts/i, 'fa-shield-halved'],
    [/herbolog/i, 'fa-seedling'], [/astronom/i, 'fa-moon'], [/history/i, 'fa-landmark'], [/creature/i, 'fa-paw'],
    [/divination/i, 'fa-eye'], [/arithman/i, 'fa-square-root-variable'], [/rune/i, 'fa-language'], [/muggle/i, 'fa-plug'],
    [/flying|quidditch/i, 'fa-broom'], [/alchem/i, 'fa-fire-flame-curved'], [/apparat/i, 'fa-person-running'],
];
const subjectIcon = (name) => (SUBJECT_ICONS.find(([re]) => re.test(name || '')) || [0, 'fa-book'])[1];
const minutes = (t) => { const m = /(\d{1,2})[:.](\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };

/** Weekday and minute of the story's clock, or the real one. */
function storyNow() {
    const rp = getRpDateTime?.();
    const d = rp ? new Date(rp.year, rp.month - 1, rp.day, rp.hours ?? 9, rp.minutes ?? 0) : new Date();
    return { day: DAYS[(d.getDay() + 6) % 7], minute: d.getHours() * 60 + d.getMinutes() };
}

// ---------- Class Timetable ----------
function renderTimetable(screen, api) {
    const s = hogState();
    const store = hogStore();
    const week = timetable(s);
    const hw = homeworkList(s);
    const todo = hw.filter((x) => !x.done).length;
    const now = storyNow();
    const days = DAYS.filter((d, i) => i < 5 || week.some((x) => x.day === d));
    if (!days.includes(ui.day)) ui.day = days.includes(now.day) ? now.day : days[0];
    const year = ui.year || store.year || 1;
    let body;
    if (ui.ttTab === 'homework') {
        body = hw.length ? hw.map((x) => `<label class="gp-hog-row gp-hog-hw${x.done ? ' gp-hog-done' : ''}">
                <input type="checkbox" data-hog-hw="${esc(x.id)}" ${x.done ? 'checked' : ''}>
                <span class="gp-hog-sigil">${ic(subjectIcon(x.subject))}</span>
                <span class="gp-hog-row-main"><b>${esc(x.subject)}</b> · ${esc(x.task)}<small>${esc([x.due && 'due ' + x.due, x.from && 'set by ' + x.from].filter(Boolean).join(' · '))}</small></span>
            </label>`).join('')
            : '<div class="gp-hog-empty">No homework. When a teacher sets an essay, some reading or practice in the story, it lands here to tick off.</div>';
    } else if (!week.length) {
        body = `<div class="gp-hog-sort">
            <span class="gp-hog-crest gp-hog-crest-lg gp-hog-crest-none">${ic('fa-calendar-week')}</span>
            <h3>No timetable yet</h3>
            <p>Lessons from the story are added as they happen. Or have the phone draw up a full week that fits your story.</p>
            <div class="gp-hog-section">Which year are you in?</div>
            <div class="gp-hog-chips">${[1, 2, 3, 4, 5, 6, 7].map((y) => `<button type="button" data-hog-year="${y}" aria-pressed="${y === year}">Year ${y}</button>`).join('')}</div>
            <button type="button" class="gp-hog-big" data-hog-gen ${ui.generating ? 'disabled' : ''}>${ui.generating ? ic('fa-spinner fa-spin') + ' Writing your timetable…' : ic('fa-wand-magic-sparkles') + ' Draw up my timetable'}</button>
        </div>`;
    } else {
        const list = week.filter((x) => x.day === ui.day);
        const isToday = ui.day === now.day;
        const nextIdx = isToday ? list.findIndex((x) => (minutes(x.end) ?? (minutes(x.time) ?? 0) + 60) > now.minute) : -1;
        body = `<div class="gp-hog-days" role="tablist">${days.map((d) => `<button type="button" role="tab" aria-selected="${d === ui.day}" data-hog-day="${d}">${d.slice(0, 3)}${d === now.day ? '<i></i>' : ''}</button>`).join('')}</div>
            ${list.length ? list.map((x, i) => `<div class="gp-hog-lesson${i === nextIdx ? ' gp-hog-next' : ''}">
                <div class="gp-hog-lesson-time"><b>${esc(x.time || '—')}</b>${x.end ? `<small>${esc(x.end)}</small>` : ''}</div>
                <div class="gp-hog-lesson-main">
                    <b>${ic(subjectIcon(x.subject))} ${esc(x.subject)}${i === nextIdx ? ` <span class="gp-hog-pill gp-hog-live">${minutes(x.time) !== null && minutes(x.time) <= now.minute ? 'Now' : 'Next'}</span>` : ''}</b>
                    <small>${esc([x.room, x.teacher, x.with && 'with ' + x.with].filter(Boolean).join(' · '))}</small>
                </div></div>`).join('') : `<div class="gp-hog-empty">No lessons on ${esc(ui.day)}. ${ui.day === 'Saturday' || ui.day === 'Sunday' ? 'Enjoy the weekend!' : 'A free day!'}</div>`}
            <div class="gp-hog-section">School year</div>
            <div class="gp-hog-chips">${[1, 2, 3, 4, 5, 6, 7].map((y) => `<button type="button" data-hog-year="${y}" aria-pressed="${y === year}">Year ${y}</button>`).join('')}</div>
            <button type="button" class="gp-hog-link" data-hog-regen ${ui.generating ? 'disabled' : ''}>${ui.generating ? ic('fa-spinner fa-spin') + ' Rewriting…' : ic('fa-rotate') + ' New timetable for Year ' + year}</button>`;
    }
    keepScroll(screen, `<div class="gp-hog gp-hog-parchment gp-hog-timetable">
        ${header('Timetable', week.length ? `<span class="gp-hog-count">Y${esc(year)}</span>` : '')}
        ${tabs([['week', 'Week'], ['homework', 'Homework', todo || '']], ui.ttTab, 'hog-tt')}
        <div class="gp-hog-scroll">${body}</div>
    </div>`);
    screen.querySelectorAll('[data-hog-tt]').forEach((b) => b.onclick = () => { ui.ttTab = b.dataset.hogTt; api.render(); });
    screen.querySelectorAll('[data-hog-day]').forEach((b) => b.onclick = () => { ui.day = b.dataset.hogDay; api.render(); });
    screen.querySelectorAll('[data-hog-year]').forEach((b) => b.onclick = () => { ui.year = +b.dataset.hogYear; api.render(); });
    screen.querySelectorAll('[data-hog-hw]').forEach((b) => b.onchange = () => {
        setHomeworkDone(b.dataset.hogHw, b.checked);
        if (b.checked) api.toast('Homework done!', 'fa-circle-check');
        api.changed();
    });
    const gen = async () => {
        if (ui.generating) return;
        ui.generating = true;
        api.render();
        try { const n = await generateTimetable(year); api.toast(`Timetable ready: ${n} lessons`, 'fa-calendar-week'); } catch (e) { api.toast(e.message || 'Could not make a timetable', 'fa-circle-exclamation'); }
        ui.generating = false;
        api.changed();
    };
    screen.querySelector('[data-hog-gen]')?.addEventListener('click', gen);
    screen.querySelector('[data-hog-regen]')?.addEventListener('click', gen);
}

// ---------- Report Card ----------
const gradeBadge = (g, big = false) => g ? `<span class="gp-hog-grade gp-hog-grade-${g}${big ? ' gp-hog-grade-big' : ''}" title="${esc(gradeInfo(g)?.name)}">${g}</span>` : '';
function renderReport(screen, api) {
    const s = hogState();
    const rc = reportCard(s);
    const open = ui.reportOpen && rc.subjects.find((x) => x.subject === ui.reportOpen);
    const me = (() => { try { return SillyTavern.getContext().name1 || 'You'; } catch { return 'You'; } })();
    if (open) {
        keepScroll(screen, `<div class="gp-hog gp-hog-parchment gp-hog-report">
            ${header('Report Card')}
            <div class="gp-hog-scroll"><article class="gp-hog-page">
                <div class="gp-hog-page-kicker">${ic(subjectIcon(open.subject))} ${esc(open.teacher || 'Subject')}</div>
                <h2>${esc(open.subject)} ${gradeBadge(open.grade)}</h2>
                <p>${esc(gradeInfo(open.grade).name)} on average, from ${open.grades.length} mark${open.grades.length === 1 ? '' : 's'}.</p>
                ${open.grades.slice().reverse().map((g) => `<div class="gp-hog-mark">${gradeBadge(g.grade)}<span><b>${esc(g.for || 'Marked work')}</b>${g.note ? `<small>“${esc(g.note)}”</small>` : ''}${g.by ? `<small>${esc(g.by)}</small>` : ''}</span></div>`).join('')}
            </article></div>
        </div>`);
        screen.querySelector('[data-hog-home]').onclick = (e) => { e.stopImmediatePropagation(); ui.reportOpen = null; api.render(); };
        return;
    }
    const st = HOUSE_STYLE[s.house];
    keepScroll(screen, `<div class="gp-hog gp-hog-parchment gp-hog-report">
        ${header('Report Card')}
        <div class="gp-hog-scroll">
            <div class="gp-hog-card gp-hog-report-top"${st ? ` style="--hc:${st.color};--ha:${st.accent}"` : ''}>
                ${crest(s.house, 'sm')}
                <span class="gp-hog-row-main"><b>${esc(me)}</b><small>${esc([s.house, hogStore().year && 'Year ' + hogStore().year].filter(Boolean).join(' · ') || 'Student')}</small></span>
                ${rc.overall ? `<span class="gp-hog-overall"><small>Overall</small>${gradeBadge(rc.overall, true)}</span>` : ''}
            </div>
            ${rc.subjects.length ? rc.subjects.map((x) => `<button type="button" class="gp-hog-row" data-hog-subject="${esc(x.subject)}">
                <span class="gp-hog-sigil">${ic(subjectIcon(x.subject))}</span>
                <span class="gp-hog-row-main"><b>${esc(x.subject)}</b><small>${esc([x.teacher, `${x.grades.length} mark${x.grades.length === 1 ? '' : 's'}`, x.latest.for && 'latest: ' + x.latest.for].filter(Boolean).join(' · '))}</small></span>
                ${gradeBadge(x.grade)}${ic('fa-chevron-right')}</button>`).join('')
            : '<div class="gp-hog-empty">No marks yet. Every essay, test and practical a teacher marks in the story shows up here.</div>'}
            <div class="gp-hog-section">Grades</div>
            <div class="gp-hog-legend">${GRADES.map((g) => `<span>${gradeBadge(g.g)} ${esc(g.name)}</span>`).join('')}</div>
        </div>
    </div>`);
    screen.querySelectorAll('[data-hog-subject]').forEach((b) => b.onclick = () => { ui.reportOpen = b.dataset.hogSubject; api.render(); });
}

// ---------- Sorting Quiz ----------
function shuffled(n) {
    const a = [...Array(n).keys()];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
}
function renderSorting(screen, api) {
    const s = hogState();
    const store = hogStore();
    const q = ui.quiz;
    let body;
    if (!q) {
        const last = store.quiz;
        body = `<div class="gp-hog-sort gp-hog-quiz-intro">
            <span class="gp-hog-crest gp-hog-crest-lg gp-hog-crest-none">${ic('fa-hat-wizard')}</span>
            <h3>The Sorting Quiz</h3>
            <p>Ten questions. Answer honestly: the hat can tell.</p>
            ${last ? `<div class="gp-hog-card gp-hog-last" style="--hc:${HOUSE_STYLE[last.house].color};--ha:${HOUSE_STYLE[last.house].accent}">${crest(last.house, 'xs')} Last time you got <b>${esc(last.house)}</b></div>` : ''}
            <button type="button" class="gp-hog-big" data-hog-quiz-start>${ic('fa-play')} ${last ? 'Take it again' : 'Begin'}</button>
        </div>`;
    } else if (q.step < SORTING_QUIZ.length) {
        const item = SORTING_QUIZ[q.step];
        body = `<div class="gp-hog-quiz">
            <div class="gp-hog-progress"><i style="width:${Math.round(q.step / SORTING_QUIZ.length * 100)}%"></i></div>
            <div class="gp-hog-page-kicker">Question ${q.step + 1} of ${SORTING_QUIZ.length}</div>
            <h3>${esc(item.q)}</h3>
            ${q.order[q.step].map((i) => `<button type="button" class="gp-hog-option" data-hog-answer-house="${item.a[i][1]}">${esc(item.a[i][0])}</button>`).join('')}
            ${q.step ? `<button type="button" class="gp-hog-link" data-hog-quiz-back>${ic('fa-arrow-left')} Previous question</button>` : ''}
        </div>`;
    } else {
        const r = q.result;
        const st = HOUSE_STYLE[r.house];
        const max = Math.max(...Object.values(r.scores), 1);
        body = `<div class="gp-hog-sort gp-hog-quiz-result" style="--hc:${st.color};--ha:${st.accent}">
            ${crest(r.house, 'lg')}
            <div class="gp-hog-page-kicker">The hat has decided…</div>
            <h3>${esc(r.house)}!</h3>
            <p>${esc(st.motto)}</p>
            <div class="gp-hog-card">${HOUSES.map((h) => `<div class="gp-hog-standing" style="--hc:${HOUSE_STYLE[h].color};--ha:${HOUSE_STYLE[h].accent}">${crest(h, 'xs')}<span class="gp-hog-standing-name">${h}</span><span class="gp-hog-bar"><i style="width:${Math.max(4, Math.round(r.scores[h] / max * 100))}%"></i></span><b>${r.scores[h]}</b></div>`).join('')}</div>
            ${s.house === r.house ? `<p class="gp-hog-muted">That’s your house already. The hat agrees!</p>` : `<button type="button" class="gp-hog-big" data-hog-quiz-keep>${ic('fa-check')} Make ${esc(r.house)} my house</button>${s.house ? `<p class="gp-hog-muted">You’re in ${esc(s.house)} now.</p>` : ''}`}
            <button type="button" class="gp-hog-link" data-hog-quiz-start>${ic('fa-rotate')} Take it again</button>
        </div>`;
    }
    keepScroll(screen, `<div class="gp-hog gp-hog-sorting">
        ${header('Sorting Quiz')}
        <div class="gp-hog-scroll">${body}</div>
    </div>`);
    screen.querySelectorAll('[data-hog-quiz-start]').forEach((b) => b.onclick = () => { ui.quiz = { step: 0, answers: [], order: SORTING_QUIZ.map((x) => shuffled(x.a.length)) }; api.render(); });
    screen.querySelector('[data-hog-quiz-back]')?.addEventListener('click', () => { q.step -= 1; q.answers.pop(); api.render(); });
    screen.querySelectorAll('[data-hog-answer-house]').forEach((b) => b.onclick = () => {
        q.answers.push(b.dataset.hogAnswerHouse);
        q.step += 1;
        if (q.step >= SORTING_QUIZ.length) {
            q.result = scoreSorting(q.answers);
            saveSortingResult(q.result);
            api.changed();
        } else api.render();
    });
    screen.querySelector('[data-hog-quiz-keep]')?.addEventListener('click', () => {
        setHouse(q.result.house);
        api.toast(`Welcome to ${q.result.house}!`, 'fa-hat-wizard');
        api.changed();
    });
    // Leaving the result and coming back starts at the intro again.
    if (q && q.step >= SORTING_QUIZ.length) screen.querySelector('[data-hog-home]')?.addEventListener('click', () => { ui.quiz = null; });
}

// ---------- Clubs & Societies ----------
function renderClubs(screen, api) {
    const s = hogState();
    const all = clubList(s);
    const mine = all.filter((c) => c.joined);
    const card = (c) => `<div class="gp-hog-card gp-hog-club${c.joined ? ' gp-hog-joined' : ''}">
        <div class="gp-hog-club-head"><span class="gp-hog-sigil">${ic(c.icon || 'fa-people-group')}</span>
            <span class="gp-hog-row-main"><b>${esc(c.name)}</b><small>${esc([c.meets, c.leader && 'run by ' + c.leader].filter(Boolean).join(' · '))}</small></span>
            <button type="button" class="${c.joined ? 'gp-hog-decline' : 'gp-hog-accept'}" data-hog-club="${esc(c.id)}" data-join="${c.joined ? '' : '1'}">${c.joined ? 'Leave' : 'Join'}</button></div>
        ${c.desc ? `<p>${esc(c.desc)}</p>` : ''}
        ${c.news.length ? `<ul class="gp-hog-notes">${c.news.slice(-2).map((n) => `<li>${esc(n.text || (n.event === 'meeting' ? 'Meeting' : cap(n.event)))}${n.when ? ` · ${esc(n.when)}` : ''}${n.where ? ` · ${esc(n.where)}` : ''}</li>`).join('')}</ul>` : ''}
    </div>`;
    let body;
    if (ui.clubTab === 'mine') body = mine.length ? mine.map(card).join('') : '<div class="gp-hog-empty">You haven’t joined any clubs yet. Browse them all and sign up, or join one in the story.</div>';
    else if (ui.clubTab === 'all') body = all.map(card).join('');
    else body = s.clubNews.length ? s.clubNews.slice().reverse().map((n) => `<div class="gp-hog-row"><span class="gp-hog-sigil">${ic(n.event === 'meeting' ? 'fa-calendar-day' : n.event === 'joined' ? 'fa-user-plus' : n.event === 'left' ? 'fa-user-minus' : 'fa-bullhorn')}</span>
            <span class="gp-hog-row-main"><b>${esc(n.club)}</b>${n.text ? ` · ${esc(n.text)}` : ''}<small>${esc([n.when, n.where].filter(Boolean).join(' · '))}</small></span></div>`).join('')
        : '<div class="gp-hog-empty">No club news yet. Meetings and announcements from the story appear here.</div>';
    keepScroll(screen, `<div class="gp-hog gp-hog-clubs">
        ${header('Clubs & Societies')}
        ${tabs([['mine', 'My clubs', mine.length || ''], ['all', 'All clubs'], ['news', 'News']], ui.clubTab, 'hog-ctab')}
        <div class="gp-hog-scroll">${body}</div>
    </div>`);
    screen.querySelectorAll('[data-hog-ctab]').forEach((b) => b.onclick = () => { ui.clubTab = b.dataset.hogCtab; api.render(); });
    screen.querySelectorAll('[data-hog-club]').forEach((b) => b.onclick = () => {
        const club = all.find((c) => c.id === b.dataset.hogClub);
        const join = !!b.dataset.join;
        setClubJoined(b.dataset.hogClub, join);
        api.toast(join ? `You joined ${club?.name}` : `You left ${club?.name}`, join ? 'fa-user-plus' : 'fa-user-minus');
        api.changed();
    });
}
const cap = (t) => String(t || '').replace(/^./, (c) => c.toUpperCase());
