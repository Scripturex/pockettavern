// Screens for the school apps: Class Timetable, Report Card, Sorting Quiz, Clubs & Societies (data in hogwarts.js).
import {
    HOUSES, HOUSE_STYLE, DAYS, GRADES, SORTING_QUIZ, hogState, hogStore, setHouse, timetable, generateTimetable,
    homeworkList, setHomeworkDone, reportCard, gradeInfo, clubList, setClubJoined, scoreSorting, saveSortingResult,
    saveLesson, removeLesson, addMyClub, updateMyClub, removeMyClub, noteClubTrip, findStoryClubs,
} from './hogwarts.js';
import { logSocialToChat } from './social.js';

const me = () => { try { return SillyTavern.getContext().name1 || 'You'; } catch { return 'You'; } };
const tell = (t) => { try { logSocialToChat(`${me()} ${t}`, { marker: 'school' }); } catch { /* optional */ } };
import { esc, ic, header, tabs, crest, keepScroll } from './hogwarts-ui.js';
import { getRpDateTime } from './state.js';

export const SCHOOL_APPS = ['timetable', 'report', 'sorting', 'clubs'];

const ui = { ttTab: 'week', day: '', generating: false, year: 0, reportOpen: null, quiz: null, clubTab: 'mine', edit: null, finding: false, editClub: '' };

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
    const ed = ui.edit;
    const form = `<div class="gp-hog-section">${ed?.key ? 'Change lesson' : 'Add a lesson'}</div>
            <form class="gp-hog-plan" data-hog-lesson>
                <label class="gp-hog-field"><span>Subject</span><input name="subject" required maxlength="60" value="${esc(ed?.subject || '')}" placeholder="Potions"></label>
                <label class="gp-hog-field"><span>Day</span><select name="day">${DAYS.map((d) => `<option ${d === (ed?.day || ui.day) ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
                <label class="gp-hog-field"><span>Starts</span><input name="time" maxlength="20" value="${esc(ed?.time || '')}" placeholder="9:00"></label>
                <label class="gp-hog-field"><span>Ends</span><input name="end" maxlength="20" value="${esc(ed?.end || '')}" placeholder="10:30"></label>
                <label class="gp-hog-field"><span>Room</span><input name="room" maxlength="60" value="${esc(ed?.room || '')}" placeholder="Dungeons"></label>
                <label class="gp-hog-field"><span>Teacher</span><input name="teacher" maxlength="60" value="${esc(ed?.teacher || '')}"></label>
                <label class="gp-hog-field"><span>Shared with</span><input name="with" maxlength="60" value="${esc(ed?.with || '')}" placeholder="Slytherin"></label>
                <button type="submit" class="gp-hog-big">${ic(ed?.key ? 'fa-check' : 'fa-plus')} ${ed?.key ? 'Save lesson' : 'Add lesson'}</button>
                ${ed?.key ? `<button type="button" class="gp-hog-link" data-hog-unedit>Cancel</button><button type="button" class="gp-hog-decline" data-hog-rmlesson="${esc(ed.key)}">${ic('fa-trash')} Remove this lesson</button>` : ''}
            </form>`;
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
        </div>${form}`;
    } else {
        const list = week.filter((x) => x.day === ui.day);
        const isToday = ui.day === now.day;
        const nextIdx = isToday ? list.findIndex((x) => (minutes(x.end) ?? (minutes(x.time) ?? 0) + 60) > now.minute) : -1;
        const today = week.filter((x) => x.day === now.day);
        const ti = today.findIndex((x) => (minutes(x.end) ?? (minutes(x.time) ?? 0) + 60) > now.minute), cur = today[ti];
        const curNow = cur && minutes(cur.time) !== null && minutes(cur.time) <= now.minute;
        const todayCard = `<div class="gp-hog-card gp-hog-today"><div class="gp-hog-club-head"><span class="gp-hog-sigil">${ic(cur ? subjectIcon(cur.subject) : 'fa-mug-hot')}</span>
            <span class="gp-hog-row-main"><small>${cur ? (curNow ? 'Now' : 'Next') + ' · ' + esc(now.day) : esc(now.day)}</small><b>${cur ? esc(cur.subject) : today.length ? 'Lessons are over for today' : 'No lessons today'}</b>${cur ? `<small>${esc([cur.time + (cur.end ? '–' + cur.end : ''), cur.room, cur.teacher].filter(Boolean).join(' · '))}</small>` : ''}</span>
            ${cur ? `<button type="button" class="gp-hog-accept" data-hog-goclass="${today.indexOf(cur)}">${curNow ? 'I’m here' : 'Go to class'}</button>` : ''}</div>
            ${today[ti + 1] ? `<small>After that: ${esc(today[ti + 1].subject)} at ${esc(today[ti + 1].time)}${today[ti + 1].room ? ' · ' + esc(today[ti + 1].room) : ''}</small>` : ''}</div>`;
        body = todayCard + `<div class="gp-hog-days" role="tablist">${days.map((d) => `<button type="button" role="tab" aria-selected="${d === ui.day}" data-hog-day="${d}">${d.slice(0, 3)}${d === now.day ? '<i></i>' : ''}</button>`).join('')}</div>
            ${list.length ? list.map((x, i) => `<div class="gp-hog-lesson${i === nextIdx ? ' gp-hog-next' : ''}">
                <div class="gp-hog-lesson-time"><b>${esc(x.time || '—')}</b>${x.end ? `<small>${esc(x.end)}</small>` : ''}</div>
                <div class="gp-hog-lesson-main">
                    <b>${ic(subjectIcon(x.subject))} ${esc(x.subject)}${i === nextIdx ? ` <span class="gp-hog-pill gp-hog-live">${minutes(x.time) !== null && minutes(x.time) <= now.minute ? 'Now' : 'Next'}</span>` : ''}</b>
                    <small>${esc([x.room, x.teacher, x.with && 'with ' + x.with].filter(Boolean).join(' · '))}</small>
                </div><button type="button" class="gp-hog-link" data-hog-editlesson="${esc(x.day + '|' + x.time)}" aria-label="Change lesson">${ic('fa-pen')}</button></div>`).join('') : `<div class="gp-hog-empty">No lessons on ${esc(ui.day)}. ${ui.day === 'Saturday' || ui.day === 'Sunday' ? 'Enjoy the weekend!' : 'A free day!'}</div>`}
            <div class="gp-hog-section">School year</div>
            <div class="gp-hog-chips">${[1, 2, 3, 4, 5, 6, 7].map((y) => `<button type="button" data-hog-year="${y}" aria-pressed="${y === year}">Year ${y}</button>`).join('')}</div>
            <button type="button" class="gp-hog-link" data-hog-regen ${ui.generating ? 'disabled' : ''}>${ui.generating ? ic('fa-spinner fa-spin') + ' Rewriting…' : ic('fa-rotate') + ' New timetable for Year ' + year}</button>
            ${form}`;
    }
    keepScroll(screen, `<div class="gp-hog gp-hog-parchment gp-hog-timetable">
        ${header('Class Schedule', week.length ? `<span class="gp-hog-count">Y${esc(year)}</span>` : '')}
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
    screen.querySelectorAll('[data-hog-editlesson]').forEach((b) => b.onclick = () => { const k = b.dataset.hogEditlesson; const x = week.find((w) => `${w.day}|${w.time}` === k); ui.edit = x ? { ...x, key: k } : null; api.render(); setTimeout(() => screen.querySelector('[data-hog-lesson] input')?.focus(), 50); });
    screen.querySelector('[data-hog-unedit]')?.addEventListener('click', () => { ui.edit = null; api.render(); });
    screen.querySelector('[data-hog-rmlesson]')?.addEventListener('click', (e) => { removeLesson(e.currentTarget.dataset.hogRmlesson); ui.edit = null; api.toast('Lesson removed', 'fa-trash'); api.changed(); });
    screen.querySelector('[data-hog-lesson]')?.addEventListener('submit', (e) => {
        e.preventDefault();
        try { const x = saveLesson(Object.fromEntries(new FormData(e.target).entries()), ui.edit?.key || ''); ui.day = x.day; api.toast(ui.edit?.key ? 'Lesson saved' : `Added ${x.subject} on ${x.day}`, 'fa-calendar-week'); ui.edit = null; api.changed(); }
        catch (err) { api.toast(err.message, 'fa-circle-exclamation'); }
    });
    screen.querySelectorAll('[data-hog-goclass]').forEach((b) => b.onclick = () => {
        const x = week.filter((w) => w.day === now.day)[+b.dataset.hogGoclass]; if (!x) return;
        tell(`heads to ${x.subject}${x.room ? ' in ' + x.room : ''}${x.teacher ? ' with ' + x.teacher : ''} (${x.time}).`);
        api.toast(`Off to ${x.subject}`, 'fa-person-walking');
    });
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
    const trips = hogStore().clubTrips;
    const last = (id) => trips.filter((t) => t.id === id).length;
    const card = (c) => {
        const editing = ui.editClub === c.id;
        return `<div class="gp-hog-card gp-hog-club${c.joined ? ' gp-hog-joined' : ''}">
        <div class="gp-hog-club-head"><span class="gp-hog-sigil">${ic(c.icon || 'fa-people-group')}</span>
            <span class="gp-hog-row-main"><b>${esc(c.name)}</b><small>${esc([c.leader && 'run by ' + c.leader, c.founded && 'you started this', c.story && 'from the story'].filter(Boolean).join(' · '))}</small></span>
            <button type="button" class="${c.joined ? 'gp-hog-decline' : 'gp-hog-accept'}" data-hog-club="${esc(c.id)}" data-join="${c.joined ? '' : '1'}">${c.joined ? 'Leave' : 'Join'}</button></div>
        ${c.desc ? `<p>${esc(c.desc)}</p>` : ''}
        <div class="gp-hog-meet">${ic('fa-clock')} <span>${esc(c.meets || 'Meeting time not set')}</span></div>
        <div class="gp-hog-meet">${ic('fa-location-dot')} <span>${esc(c.where || (/,\s*(.+)$/.exec(c.meets || '') || [])[1] || 'Meeting point not set')}</span></div>
        ${c.news.length ? `<ul class="gp-hog-notes">${c.news.slice(-2).map((n) => `<li>${esc(n.text || (n.event === 'meeting' ? 'Meeting' : cap(n.event)))}${n.when ? ` · ${esc(n.when)}` : ''}${n.where ? ` · ${esc(n.where)}` : ''}</li>`).join('')}</ul>` : ''}
        ${c.joined || c.mine ? `<div class="gp-hog-btnrow">
            ${c.joined ? `<button type="button" class="gp-hog-accept" data-hog-meet="${esc(c.id)}">${ic('fa-person-walking')} Go to meeting${last(c.id) ? ` · ${last(c.id)}` : ''}</button>
            <button type="button" class="gp-hog-link" data-hog-callmeet="${esc(c.id)}">${ic('fa-bullhorn')} Call a meeting</button>` : ''}
            ${c.mine ? `<button type="button" class="gp-hog-link" data-hog-editclub="${esc(c.id)}">${ic('fa-pen')} ${editing ? 'Close' : 'Edit'}</button>` : ''}
        </div>` : ''}
        ${editing ? `<form class="gp-hog-plan" data-hog-clubedit="${esc(c.id)}">
            <label class="gp-hog-field"><span>When it meets</span><input name="meets" maxlength="80" value="${esc(c.meets || '')}" placeholder="Thursdays after dinner"></label>
            <label class="gp-hog-field"><span>Meeting point</span><input name="where" maxlength="60" value="${esc(c.where || '')}" placeholder="Empty classroom on the 3rd floor"></label>
            <label class="gp-hog-field"><span>About</span><input name="desc" maxlength="200" value="${esc(c.desc || '')}"></label>
            <button type="submit" class="gp-hog-big">${ic('fa-check')} Save</button>
            <button type="button" class="gp-hog-decline" data-hog-rmclub="${esc(c.id)}">${ic('fa-trash')} Delete club</button></form>` : ''}
    </div>`;
    };
    let body;
    if (ui.clubTab === 'mine') body = mine.length ? mine.map(card).join('') : '<div class="gp-hog-empty">You haven’t joined any clubs yet. Browse them all and sign up, start your own, or join one in the story.</div>';
    else if (ui.clubTab === 'all') body = `<button type="button" class="gp-hog-big" data-hog-findclubs ${ui.finding ? 'disabled' : ''}>${ui.finding ? ic('fa-spinner fa-spin') + ' Looking through your story…' : ic('fa-wand-magic-sparkles') + ' Find clubs from my story'}</button>` + all.map(card).join('');
    else if (ui.clubTab === 'start') body = `<div class="gp-hog-empty">Start your own club. You’ll be its leader, and the story is told so people can sign up.</div>
        <form class="gp-hog-plan" data-hog-newclub>
            <label class="gp-hog-field"><span>Club name</span><input name="name" required maxlength="60" placeholder="e.g. Midnight Astronomy Society"></label>
            <label class="gp-hog-field"><span>What it’s about</span><input name="desc" maxlength="200"></label>
            <label class="gp-hog-field"><span>When it meets</span><input name="meets" maxlength="80" placeholder="Fridays at 8 PM"></label>
            <label class="gp-hog-field"><span>Meeting point</span><input name="where" maxlength="60" placeholder="Room of Requirement"></label>
            <button type="submit" class="gp-hog-big">${ic('fa-flag')} Start the club</button></form>`;
    else body = s.clubNews.length ? s.clubNews.slice().reverse().map((n) => `<div class="gp-hog-row"><span class="gp-hog-sigil">${ic(n.event === 'meeting' ? 'fa-calendar-day' : n.event === 'joined' ? 'fa-user-plus' : n.event === 'left' ? 'fa-user-minus' : 'fa-bullhorn')}</span>
            <span class="gp-hog-row-main"><b>${esc(n.club)}</b>${n.text ? ` · ${esc(n.text)}` : ''}<small>${esc([n.when, n.where].filter(Boolean).join(' · '))}</small></span></div>`).join('')
        : '<div class="gp-hog-empty">No club news yet. Meetings and announcements from the story appear here.</div>';
    keepScroll(screen, `<div class="gp-hog gp-hog-clubs">
        ${header('Clubs & Societies')}
        ${tabs([['mine', 'My clubs', mine.length || ''], ['all', 'All clubs'], ['start', 'Start one'], ['news', 'News']], ui.clubTab, 'hog-ctab')}
        <div class="gp-hog-scroll">${body}</div>
    </div>`);
    const byId = (id) => all.find((c) => c.id === id);
    const where = (c) => c.where || (/,\s*(.+)$/.exec(c.meets || '') || [])[1] || '';
    screen.querySelectorAll('[data-hog-ctab]').forEach((b) => b.onclick = () => { ui.clubTab = b.dataset.hogCtab; api.render(); });
    screen.querySelectorAll('[data-hog-club]').forEach((b) => b.onclick = () => {
        const club = byId(b.dataset.hogClub);
        const join = !!b.dataset.join;
        setClubJoined(b.dataset.hogClub, join);
        api.toast(join ? `You joined ${club?.name}` : `You left ${club?.name}`, join ? 'fa-user-plus' : 'fa-user-minus');
        api.changed();
    });
    screen.querySelectorAll('[data-hog-meet]').forEach((b) => b.onclick = () => {
        const c = byId(b.dataset.hogMeet); if (!c) return;
        noteClubTrip(c.id);
        tell(`goes to the ${c.name} meeting${where(c) ? ' at ' + where(c) : ''}${c.leader ? ', run by ' + c.leader : ''}.`);
        api.toast(`Off to ${c.name}`, 'fa-person-walking'); api.changed();
    });
    screen.querySelectorAll('[data-hog-callmeet]').forEach((b) => b.onclick = () => {
        const c = byId(b.dataset.hogCallmeet); if (!c) return;
        tell(`calls a ${c.name} meeting${c.meets ? ' (' + c.meets + ')' : ''}${where(c) ? ' at ' + where(c) : ''} and lets the other members know.`);
        api.toast('Members told', 'fa-bullhorn');
    });
    screen.querySelectorAll('[data-hog-editclub]').forEach((b) => b.onclick = () => { ui.editClub = ui.editClub === b.dataset.hogEditclub ? '' : b.dataset.hogEditclub; api.render(); });
    screen.querySelectorAll('[data-hog-clubedit]').forEach((f) => f.onsubmit = (e) => {
        e.preventDefault(); const c = updateMyClub(f.dataset.hogClubedit, Object.fromEntries(new FormData(f).entries())); ui.editClub = '';
        if (c?.founded) tell(`updates the ${c.name}: it now meets ${c.meets || 'at a time to be set'}${c.where ? ' at ' + c.where : ''}.`);
        api.toast('Club saved', 'fa-check'); api.changed();
    });
    screen.querySelectorAll('[data-hog-rmclub]').forEach((b) => b.onclick = () => { removeMyClub(b.dataset.hogRmclub); ui.editClub = ''; api.toast('Club deleted', 'fa-trash'); api.changed(); });
    screen.querySelector('[data-hog-newclub]')?.addEventListener('submit', (e) => {
        e.preventDefault();
        try {
            const c = addMyClub(Object.fromEntries(new FormData(e.target).entries()), true);
            if (!c) { api.toast('A club with that name already exists', 'fa-circle-exclamation'); return; }
            tell(`starts a new club, the ${c.name}${c.desc ? ' (' + c.desc + ')' : ''}${c.meets ? ', meeting ' + c.meets : ''}${c.where ? ' at ' + c.where : ''}, and puts up a sign-up notice.`);
            ui.clubTab = 'mine'; api.toast(`You started ${c.name}`, 'fa-flag'); api.changed();
        } catch (err) { api.toast(err.message, 'fa-circle-exclamation'); }
    });
    screen.querySelector('[data-hog-findclubs]')?.addEventListener('click', async () => {
        if (ui.finding) return; ui.finding = true; api.render();
        try { const n = await findStoryClubs(); api.toast(n ? `Found ${n} clubs` : 'No new clubs found', 'fa-people-group'); }
        catch (e) { api.toast(e.message || 'Could not find clubs', 'fa-circle-exclamation'); }
        ui.finding = false; api.changed();
    });
}
const cap = (t) => String(t || '').replace(/^./, (c) => c.toUpperCase());
