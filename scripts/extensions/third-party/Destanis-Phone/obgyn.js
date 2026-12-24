// Destani's Phone: OBGYN. Cycle, fertility and pregnancy tracking, birth control, a patient portal
// (doctor and nurse messages, appointments, results, prescriptions), home pregnancy tests and baby extras.
// Everyone involved is an adult. Saved with the chat in getMeta().destani.ob.
//
// The story can write (all optional):
//   <!--tel:ob:{"type":"period","status":"started|ended"}-->
//   <!--tel:ob:{"type":"pregnant","weeks":6}-->                    pregnancy confirmed (starts the tracker)
//   <!--tel:ob:{"type":"msg","from":"Dr. Reyes","text":""}-->       portal message from the office
//   <!--tel:ob:{"type":"result","test":"Bloodwork","result":"","note":""}-->
//   <!--tel:ob:{"type":"visit","note":"after-visit summary"}-->
//   <!--tel:ob:{"type":"ultrasound","week":12,"caption":""}-->
//   <!--tel:ob:{"type":"rx","name":"Prenatal vitamins","status":"ready"}-->
//   <!--tel:ob:{"type":"name","from":"Liam","name":"Juniper"}-->
import { saveMeta, getRpNow } from './state.js';
import { addPlan } from './plans.js';
import { dpStore, logAction, str, norm, hash32, seeded, chatLen, stamp, fresh, people, recentStory, storyName, parseJsonObject, spend, money, id8 } from './destani.js';
import { generateRaw } from '../../../../script.js';

const ADULT = 'Everyone involved is an adult. Anyone under 18 is never part of sexual content.';
const num = (v, d = 0) => { if (v === undefined || v === null || v === '') return d; const n = Number(String(v).replace(/[^0-9.+-]/g, '')); return Number.isFinite(n) ? n : d; };
async function ask(prompt, length = 900) {
    const obj = parseJsonObject(await generateRaw({ prompt, responseLength: length }));
    if (!obj) throw new Error('Nothing came back. Try again.');
    return obj;
}
const storyBlock = () => `RECENT STORY:\n${recentStory(8)}`;

// ---------- days (story calendar) ----------
export const today = () => { const d = getRpNow(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
export const dayToIso = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
export const isoToDay = (iso) => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5) : null; };
export const fmtDay = (n) => new Date(n * 864e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
export const fmtLong = (n) => new Date(n * 864e5).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

// ---------- storage ----------
export function ob() {
    const g = dpStore();
    if (!g.ob || typeof g.ob !== 'object' || Array.isArray(g.ob)) g.ob = {};
    const o = g.ob;
    for (const k of ['periods', 'msgs', 'appts', 'tests', 'ultrasounds', 'rx', 'hpt', 'names', 'bumps', 'contractions']) if (!Array.isArray(o[k])) o[k] = [];
    for (const k of ['symptoms', 'checks', 'partner', 'seen', 'applied']) if (!o[k] || typeof o[k] !== 'object' || Array.isArray(o[k])) o[k] = {};
    if (!o.bc || typeof o.bc !== 'object') o.bc = { method: '', time: '21:00', start: null, taken: {} };
    if (!o.bc.taken || typeof o.bc.taken !== 'object') o.bc.taken = {};
    if (o.pregnancy !== null && typeof o.pregnancy !== 'object') o.pregnancy = null;
    if (!o.kicks || typeof o.kicks !== 'object') o.kicks = { start: 0, count: 0, best: 0 };
    if (!o.custom || typeof o.custom !== 'object' || Array.isArray(o.custom)) o.custom = { cycleLen: 0, periodLen: 0, luteal: 0 };
    if (!o.doctor) { const r = seeded('ob' + storyName()); const last = ['Reyes', 'Okafor', 'Lindqvist', 'Moreau', 'Castellano', 'Hart', 'Nakamura', 'Whitfield'][Math.floor(r() * 8)]; const first = ['Elena', 'Grace', 'Naomi', 'Priya', 'Simone', 'Claire', 'Imani', 'Rosa'][Math.floor(r() * 8)]; o.doctor = { name: `Dr. ${first} ${last}`, nurse: ['Nurse Kim', 'Nurse Dana', 'Nurse Alexis', 'Nurse Joy'][Math.floor(r() * 4)], office: `${last} Women's Health` }; }
    return o;
}

// ---------- cycle ----------
export function cycleInfo() {
    const o = ob(); const t = today();
    const starts = o.periods.map((p) => p.start).sort((a, b) => a - b);
    if (!starts.length) return { known: false };
    const gaps = []; for (let i = 1; i < starts.length; i++) { const g = starts[i] - starts[i - 1]; if (g >= 18 && g <= 50) gaps.push(g); }
    const cu = o.custom;
    const len = cu.cycleLen || (gaps.length ? Math.round(gaps.slice(-3).reduce((a, b) => a + b, 0) / gaps.slice(-3).length) : 28);
    const last = o.periods.reduce((a, b) => (b.start > a.start ? b : a));
    const plen = cu.periodLen || Math.max(2, Math.min(9, last.end ? last.end - last.start + 1 : 5));
    const onPeriod = t >= last.start && (last.end ? t <= last.end : t - last.start < (cu.periodLen || 8));
    const next = last.start + len;
    const luteal = cu.luteal || 14;
    const ov = next - luteal;
    return { known: true, len, plen, luteal, custom: !!(cu.cycleLen || cu.periodLen || cu.luteal), last, onPeriod, periodDay: t - last.start + 1, cycleDay: t - last.start + 1, next, ov, fertileFrom: ov - 5, fertileTo: ov + 1,
        dueIn: next - t, late: !o.pregnancy && !onPeriod && t > next + 1 ? t - next : 0, fertile: t >= ov - 5 && t <= ov + 1 };
}
/** What a calendar day is: 'period' | 'predicted' | 'ovulation' | 'fertile' | ''. */
export function dayKind(d) {
    const o = ob(); const c = cycleInfo();
    if (o.periods.some((p) => d >= p.start && d <= (p.end ?? (p.start + (o.custom.periodLen || 5) - 1)))) return 'period';
    if (!c.known || o.pregnancy) return '';
    for (let k = 0; k < 3; k++) {
        const s = c.next + k * c.len; const ov = s - c.luteal;
        if (d >= s && d < s + c.plen && d > today()) return 'predicted';
        if (d === ov) return 'ovulation';
        if (d >= ov - 5 && d <= ov + 1) return 'fertile';
    }
    return '';
}
export function startPeriod(day = today()) {
    const o = ob(); const c = cycleInfo();
    if (c.known && !c.last.end && day - c.last.start < 10) throw new Error('Your period is already logged as started.');
    o.periods.push({ start: day, end: null }); o.periods = o.periods.sort((a, b) => a.start - b.start).slice(-24);
    saveMeta(); logAction('obgyn', `logged that their period started${day !== today() ? ` (${fmtDay(day)})` : ' today'}.`);
}
export function endPeriod(day = today()) {
    const c = cycleInfo(); if (!c.known || c.last.end) throw new Error('No period in progress.');
    c.last.end = Math.max(c.last.start, day); saveMeta();
}
export function removePeriod(start) { const o = ob(); o.periods = o.periods.filter((p) => p.start !== start); saveMeta(); }
export const SYMPTOMS = ['Cramps', 'Bloating', 'Cravings', 'Headache', 'Tender breasts', 'Acne', 'Back pain', 'Nausea', 'Tired', 'Moody', 'Anxious', 'Happy', 'High libido', 'Spotting', 'Insomnia'];
export const FLOWS = ['', 'Spotting', 'Light', 'Medium', 'Heavy'];
export function logSymptoms(day, list, flow, note) {
    const o = ob(); o.symptoms[day] = { list: (list || []).filter((x) => SYMPTOMS.includes(x)), flow: FLOWS.includes(flow) ? flow : '', note: str(note, 200) };
    saveMeta();
    if (day === today() && (list?.length || flow)) logAction('obgyn', `logged how they feel today: ${[flow ? `${flow.toLowerCase()} flow` : '', ...(list || []).map((x) => x.toLowerCase())].filter(Boolean).join(', ')}. The story may reflect it naturally.`);
}

// ---------- daily check-offs ----------
export function check(day, patch) { const o = ob(); o.checks[day] = { ...(o.checks[day] || {}), ...patch }; saveMeta(); }
export function vitaminStreak() { const o = ob(); let n = 0; for (let d = today(); o.checks[d]?.vit; d--) n++; return n; }

// ---------- birth control ----------
export const BC = [['', 'None'], ['pill', 'The pill'], ['shot', 'The shot (every 3 months)'], ['patch', 'The patch (weekly)'], ['ring', 'The ring (3 weeks in)'], ['iud', 'IUD'], ['implant', 'Implant'], ['condoms', 'Condoms']];
export function setBirthControl(method, time) {
    const o = ob(); o.bc = { ...o.bc, method: BC.some(([id]) => id === method) ? method : '', time: /^\d{1,2}:\d{2}$/.test(time) ? time : o.bc.time || '21:00', start: today(), taken: o.bc.method === method ? o.bc.taken : {} };
    saveMeta();
}
export function takePill(day = today()) { const o = ob(); o.bc.taken[day] = true; o.bc.lastDose = day; saveMeta(); }
export function bcStatus() {
    const o = ob(); const b = o.bc; const t = today();
    if (!b.method) return null;
    if (b.method === 'pill') {
        let missed = 0; for (let d = t - 1; d >= Math.max(b.start ?? t, t - 7); d--) { if (b.taken[d]) break; missed++; }
        return { kind: 'pill', takenToday: !!b.taken[t], missed, due: !b.taken[t] };
    }
    const every = { shot: 90, patch: 7, ring: 28 }[b.method];
    if (!every) return { kind: b.method };
    const last = b.lastDose ?? b.start ?? t; const dueIn = last + every - t;
    return { kind: b.method, dueIn, due: dueIn <= 0, last };
}

// ---------- pregnancy ----------
export const FRUITS = { 4: 'a poppy seed', 5: 'a sesame seed', 6: 'a lentil', 7: 'a blueberry', 8: 'a raspberry', 9: 'a cherry', 10: 'a strawberry', 11: 'a fig', 12: 'a lime', 13: 'a lemon', 14: 'a peach', 15: 'an apple', 16: 'an avocado',
    17: 'a pear', 18: 'a bell pepper', 19: 'a mango', 20: 'a banana', 21: 'a carrot', 22: 'a papaya', 23: 'a grapefruit', 24: 'an ear of corn', 25: 'a cauliflower', 26: 'a head of lettuce', 27: 'a cabbage', 28: 'an eggplant',
    29: 'a butternut squash', 30: 'a cucumber', 31: 'a coconut', 32: 'a jicama', 33: 'a pineapple', 34: 'a cantaloupe', 35: 'a honeydew', 36: 'a romaine head', 37: 'a swiss chard bunch', 38: 'a leek', 39: 'a mini watermelon', 40: 'a small pumpkin' };
export function pregnancy() {
    const p = ob().pregnancy; if (!p) return null;
    const days = today() - p.lmp; const week = Math.max(0, Math.floor(days / 7)); const day = days % 7;
    const due = p.lmp + 280;
    const babies = Math.max(1, Math.min(3, Number(p.babies) || 1));
    const who = p.babyName ? p.babyName : babies === 2 ? 'Each twin' : babies === 3 ? 'Each baby' : 'Baby';
    return { ...p, babies, who, week, day: Math.max(0, day), due, dueIn: due - today(), trimester: week < 14 ? 1 : week < 28 ? 2 : 3, fruit: FRUITS[Math.min(40, Math.max(4, week))], pct: Math.max(0, Math.min(100, days / 280 * 100)) };
}
export function startPregnancy(weeks = null, source = 'you') {
    const o = ob(); const c = cycleInfo();
    const lmp = weeks !== null ? today() - Math.round(weeks * 7) : c.known ? c.last.start : today() - 28;
    o.pregnancy = { lmp, source, at: Date.now() };
    saveMeta();
    return pregnancy();
}
// ---------- your own settings (Customize) ----------
const clampN = (v, lo, hi) => { const n = Math.round(num(v, 0)); return n ? Math.max(lo, Math.min(hi, n)) : 0; };
export function saveCycleSettings({ cycleLen, periodLen, luteal, lastStart, lastEnd } = {}) {
    const o = ob();
    o.custom = { ...o.custom, cycleLen: clampN(cycleLen, 18, 60), periodLen: clampN(periodLen, 1, 12), luteal: clampN(luteal, 8, 18) };
    const start = isoToDay(lastStart);
    if (start !== null) {
        if (start > today()) throw new Error('The last period can’t start in the future.');
        const end = isoToDay(lastEnd);
        if (end !== null && end < start) throw new Error('The period can’t end before it starts.');
        const latest = o.periods.length ? o.periods.reduce((a, b) => (b.start > a.start ? b : a)) : null;
        if (latest && Math.abs(latest.start - start) < 12) { latest.start = start; latest.end = end; }
        else o.periods.push({ start, end });
        o.periods = o.periods.sort((a, b) => a.start - b.start).slice(-24);
    }
    saveMeta();
}
export function addPastPeriod(startIso, endIso) {
    const start = isoToDay(startIso); if (start === null) throw new Error('Pick the day it started.');
    if (start > today()) throw new Error('That day hasn’t happened yet.');
    const end = isoToDay(endIso); if (end !== null && end < start) throw new Error('The period can’t end before it starts.');
    const o = ob(); if (o.periods.some((p) => Math.abs(p.start - start) < 10)) throw new Error('There’s already a period logged around then.');
    o.periods.push({ start, end: end ?? start + (o.custom.periodLen || 5) - 1 }); o.periods = o.periods.sort((a, b) => a.start - b.start).slice(-24); saveMeta();
}
export const SEXES = [['', 'Don’t know yet'], ['surprise', 'Keeping it a surprise'], ['girl', 'Girl'], ['boy', 'Boy'], ['girls', 'Girls'], ['boys', 'Boys'], ['mixed', 'Girl and boy']];
/** mode: 'weeks' (weeks + days along), 'due' (due date), 'lmp' (first day of last period), 'conceived' (conception date). */
export function savePregnancySettings({ pregnant, mode, weeks, days, date, babies, sex, babyName, nickname, parent } = {}) {
    const o = ob();
    if (!pregnant) { o.pregnancy = null; saveMeta(); return null; }
    let lmp = o.pregnancy?.lmp ?? null;
    if (mode === 'weeks' && (weeks !== '' || days !== '')) lmp = today() - (Math.max(0, Math.min(42, num(weeks))) * 7 + Math.max(0, Math.min(6, num(days))));
    else if (mode === 'due') { const d = isoToDay(date); if (d === null) throw new Error('Pick the due date.'); lmp = d - 280; }
    else if (mode === 'lmp') { const d = isoToDay(date); if (d === null) throw new Error('Pick the first day of your last period.'); lmp = d; }
    else if (mode === 'conceived') { const d = isoToDay(date); if (d === null) throw new Error('Pick the conception date.'); lmp = d - 14; }
    if (lmp === null) { const c = cycleInfo(); lmp = c.known ? c.last.start : today() - 28; }
    if (today() - lmp > 44 * 7) throw new Error('That would be more than 44 weeks along. Check the date.');
    if (lmp > today()) throw new Error('That date makes the pregnancy start in the future.');
    const was = !o.pregnancy;
    o.pregnancy = { ...(o.pregnancy || { source: 'you', at: Date.now() }), lmp, babies: Math.max(1, Math.min(3, Math.round(num(babies, 1)))), sex: SEXES.some(([k]) => k === sex) ? sex : '',
        babyName: str(babyName, 40), nickname: str(nickname, 40), parent: str(parent, 60) };
    saveMeta();
    const p = pregnancy();
    if (was) logAction('obgyn', `set up their pregnancy tracker: ${p.week} weeks${p.babies > 1 ? ` with ${p.babies === 2 ? 'twins' : 'triplets'}` : ''}.`);
    return p;
}
export function saveDoctor({ name, nurse, office } = {}) {
    const o = ob();
    o.doctor = { ...o.doctor, name: str(name, 60) || o.doctor.name, nurse: str(nurse, 60) || o.doctor.nurse, office: str(office, 80) || o.doctor.office };
    saveMeta();
}
export function resetCycleSettings() { ob().custom = { cycleLen: 0, periodLen: 0, luteal: 0 }; saveMeta(); }

export function endPregnancy() { ob().pregnancy = null; saveMeta(); }
export function kick() { const k = ob().kicks; if (!k.start || Date.now() - k.start > 2 * 3600e3) { k.start = Date.now(); k.count = 0; } k.count++; if (k.count === 10) k.best = Math.round((Date.now() - k.start) / 60000); saveMeta(); return k; }
export function resetKicks() { ob().kicks = { ...ob().kicks, start: 0, count: 0 }; saveMeta(); }
export function contraction() {
    const o = ob(); const last = o.contractions[0];
    if (last && !last.end) last.end = Date.now(); else o.contractions.unshift({ start: Date.now(), end: 0 });
    o.contractions = o.contractions.slice(0, 30); saveMeta();
}
export function contractionStats() {
    const list = ob().contractions.filter((c) => c.end).slice(0, 6);
    if (list.length < 2) return null;
    const dur = Math.round(list.reduce((a, c) => a + (c.end - c.start), 0) / list.length / 1000);
    const gaps = []; for (let i = 0; i < list.length - 1; i++) gaps.push(list[i].start - list[i + 1].start);
    const gap = Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length / 60000 * 10) / 10;
    return { dur, gap, fiveOneOne: gap <= 5 && dur >= 60 && list.length >= 6 };
}
export function clearContractions() { ob().contractions = []; saveMeta(); }
export function bumpPhoto(caption) {
    const p = pregnancy(); if (!p) throw new Error('Start the pregnancy tracker first.');
    const o = ob(); o.bumps = [{ week: p.week, caption: str(caption, 120), at: Date.now() }, ...o.bumps.filter((b) => b.week !== p.week)].slice(0, 42); saveMeta();
}
export function addName(name, from = '') { name = str(name, 30); if (!name) throw new Error('Type a name.'); const o = ob(); if (o.names.some((n) => norm(n.name) === norm(name))) return; o.names.unshift({ id: 'n' + id8(), name, from: str(from, 40), fav: false }); saveMeta(); }
export function removeName(id) { const o = ob(); o.names = o.names.filter((n) => n.id !== id); saveMeta(); }
export function favName(id) { const n = ob().names.find((x) => x.id === id); if (n) { n.fav = !n.fav; saveMeta(); } }
export async function askNames(who) {
    who = str(who, 60); if (!who) throw new Error('Pick who to ask.');
    const obj = await ask(`${storyName()} asks ${who} for baby name ideas on their phone. Answer as ${who} would, in character, based on the story.
${storyBlock()}
Return JSON only: {"names":["","",""],"line":"what ${who} says, one short text"}`, 400);
    const names = (Array.isArray(obj.names) ? obj.names : []).map((x) => str(x, 30)).filter(Boolean).slice(0, 5);
    for (const n of names) addName(n, who);
    return { names, line: str(obj.line, 200) };
}

// ---------- patient portal ----------
export function unreadMsgs() { return ob().msgs.filter((m) => m.from !== 'me' && !m.read).length; }
export function markRead() { let c = false; for (const m of ob().msgs) if (!m.read) { m.read = true; c = true; } if (c) saveMeta(); }
export async function sendPortal(text, line = 'doctor') {
    text = str(text, 600); if (!text) throw new Error('Type your message.');
    const o = ob(); const who = line === 'nurse' ? o.doctor.nurse : o.doctor.name;
    o.msgs.push({ id: 'm' + id8(), from: 'me', to: who, line, text, read: true, ...stamp() });
    saveMeta();
    const p = pregnancy(); const c = cycleInfo();
    const facts = [p ? `${storyName()} is ${p.week} weeks pregnant.` : '', c.known ? `Cycle day ${c.cycleDay}${c.late ? `, ${c.late} days late` : ''}.` : '', o.bc.method ? `Birth control: ${o.bc.method}.` : ''].filter(Boolean).join(' ');
    const obj = await ask(`You are ${who} at ${o.doctor.office}, replying in a patient portal to ${storyName()}, an adult patient, inside an ongoing roleplay.
${line === 'nurse' ? 'You are the nurse line: quick, warm, practical.' : 'You are their OBGYN: kind, professional, a little personal.'} Answer like a real office would: helpful, general, and when something sounds urgent tell them to come in or call. Keep it consistent with the story. ${ADULT}
What we know: ${facts || 'nothing special'}.
Earlier messages: ${o.msgs.slice(-6, -1).map((m) => `${m.from === 'me' ? storyName() : m.from}: ${m.text}`).join(' | ') || 'none'}
${storyBlock()}
${storyName()} wrote: "${text}"
Return JSON only: {"reply":"2-4 sentences"}`, 500);
    o.msgs.push({ id: 'm' + id8(), from: who, line, text: str(obj.reply, 800), read: true, ...stamp() });
    o.msgs = o.msgs.slice(-80); saveMeta();
}

// ---------- appointments ----------
export const APPTS = [['Annual exam', 40], ['Pregnancy confirmation', 40], ['Ultrasound', 75], ['Prenatal checkup', 30], ['Birth control consult', 25], ['STI testing', 20], ['Follow-up', 25]];
export function book(type, iso, time) {
    const a = APPTS.find(([t]) => t === type); if (!a) throw new Error('Pick a visit type.');
    const day = isoToDay(iso); if (day === null) throw new Error('Pick a date.'); if (day < today()) throw new Error('Pick a day that hasn\'t passed yet.');
    const o = ob();
    spend(a[1], `${o.doctor.office}: ${type} copay`, 'здоровье');
    const appt = { id: 'a' + id8(), type, day, time: /^\d{1,2}:\d{2}$/.test(time) ? time : '10:00', cost: a[1], status: 'booked', notes: '', ...stamp() };
    o.appts.push(appt); o.appts.sort((x, y) => x.day - y.day); saveMeta();
    try { addPlan({ text: `${type} with ${o.doctor.name}`, date: dayToIso(day), time: appt.time, who: 'user', source: 'obgyn' }); } catch { /* calendar optional */ }
    logAction('obgyn', `booked a ${type.toLowerCase()} with ${o.doctor.name} (${o.doctor.office}) for ${fmtLong(day)} at ${appt.time}. Paid a ${money(a[1])} copay. When the visit happens in the story, play it out; afterwards the office can post a summary: <!--tel:ob:{"type":"visit","note":""}-->${type === 'Ultrasound' ? ' and an ultrasound photo: <!--tel:ob:{"type":"ultrasound","week":0,"caption":""}-->' : ''}.`);
    return appt;
}
export function cancelAppt(id) { const o = ob(); const a = o.appts.find((x) => x.id === id); if (!a) return; a.status = 'cancelled'; saveMeta(); }
export async function visitNotes(id) {
    const o = ob(); const a = o.appts.find((x) => x.id === id); if (!a) throw new Error('That visit is gone.');
    const p = pregnancy();
    const obj = await ask(`Write the after-visit summary ${o.doctor.name} posts in the patient portal after ${storyName()}'s ${a.type.toLowerCase()} on ${fmtLong(a.day)}. Base it on what happened in the story if the visit was played out; otherwise keep it plausible and routine. ${p ? `They are ${p.week} weeks pregnant.` : ''} ${ADULT}
${storyBlock()}
Return JSON only: {"summary":"3-5 short sentences, like a real portal note","next":"next step, one line"}`, 600);
    a.notes = str(obj.summary, 900); a.next = str(obj.next, 200); a.status = 'done'; saveMeta();
}

// ---------- results ----------
export const TESTS = ['Pregnancy blood test (hCG)', 'Bloodwork panel', 'STI panel', 'Pap smear', 'Glucose test', 'Iron levels'];
export function orderTest(test) {
    if (!TESTS.includes(test)) throw new Error('Pick a test.');
    const o = ob(); o.tests.unshift({ id: 't' + id8(), test, status: 'pending', result: '', note: '', ...stamp() }); o.tests = o.tests.slice(0, 30); saveMeta();
    logAction('obgyn', `had a ${test} done at ${o.doctor.office}; the result is pending. When it fits the story, the result can arrive: <!--tel:ob:{"type":"result","test":"${test}","result":"","note":""}-->.`);
}
export const testReady = (t) => t.status === 'pending' && chatLen() - t.chatLength >= 3;
export async function checkResult(id) {
    const o = ob(); const t = o.tests.find((x) => x.id === id); if (!t || t.status !== 'pending') return;
    const p = pregnancy(); const c = cycleInfo();
    const obj = await ask(`The result of ${storyName()}'s ${t.test} just came into the patient portal. Decide it so it fits the story so far and what is known (${p ? `pregnant, ${p.week} weeks` : c.late ? `period ${c.late} days late` : 'nothing special'}). Usually results are normal; only make it dramatic if the story points that way. ${ADULT}
${storyBlock()}
Return JSON only: {"result":"short result, e.g. Positive / Negative / Normal","note":"one or two sentences from the office"}`, 400);
    t.result = str(obj.result, 60) || 'Normal'; t.note = str(obj.note, 300); t.status = 'ready'; t.readyAt = chatLen(); saveMeta();
    if (/hcg|pregnan/i.test(t.test) && /positive/i.test(t.result) && !o.pregnancy) startPregnancy(null, 'blood test');
    logAction('obgyn', `got their ${t.test} result in the patient portal: ${t.result}. ${t.note}`);
}

// ---------- prescriptions ----------
export function rxList() {
    const o = ob(); const out = [...o.rx];
    if (o.bc.method === 'pill' && !out.some((r) => /pill|birth control/i.test(r.name))) out.push({ id: 'rx-bc', name: 'Birth control pills', status: 'active' });
    if (o.pregnancy && !out.some((r) => /prenatal/i.test(r.name))) out.push({ id: 'rx-pn', name: 'Prenatal vitamins', status: 'active' });
    return out;
}
export function requestRefill(id, name) {
    const o = ob(); let r = o.rx.find((x) => x.id === id);
    if (!r) { r = { id: 'r' + id8(), name: str(name, 50) }; o.rx.push(r); }
    Object.assign(r, { status: 'requested', ...stamp() }); saveMeta();
}
export const rxReady = (r) => r.status === 'ready' || (r.status === 'requested' && chatLen() - r.chatLength >= 3);
export function pickUp(id) {
    const r = ob().rx.find((x) => x.id === id); if (!r) return;
    spend(10, `Pharmacy: ${r.name}`, 'здоровье'); r.status = 'active'; saveMeta();
    logAction('obgyn', `picked up their ${r.name} refill at the pharmacy.`);
}

// ---------- home pregnancy test ----------
export async function hptResult(mode) {
    const o = ob(); let result; let line = '';
    if (mode === 'positive' || mode === 'negative') result = mode;
    else {
        const c = cycleInfo(); const p = pregnancy();
        const obj = await ask(`${storyName()} just took a home pregnancy test in the story. Decide the result so it fits everything that has happened (intimacy, protection, missed pills, late period). Don't make it positive unless the story makes it possible. ${ADULT}
Known: ${p ? `already tracking a pregnancy, ${p.week} weeks` : c.late ? `period is ${c.late} days late` : c.known ? `cycle day ${c.cycleDay}` : 'no cycle logged'}${bcStatus()?.missed ? `, missed ${bcStatus().missed} pills` : ''}.
${storyBlock()}
Return JSON only: {"result":"positive|negative","line":"what the test shows, e.g. 'Two lines. The second one is faint but there.'"}`, 300);
        result = /pos/i.test(str(obj.result)) ? 'positive' : 'negative'; line = str(obj.line, 160);
    }
    o.hpt.unshift({ id: 'h' + id8(), result, line, mode, ...stamp() }); o.hpt = o.hpt.slice(0, 20); saveMeta();
    logAction('obgyn', `took a home pregnancy test: ${result.toUpperCase()}${line ? ` (${line})` : ''}. The story reacts to it.`);
    return { result, line };
}

// ---------- sharing ----------
export function shareNews(who, what) {
    who = str(who, 60); if (!who) throw new Error('Pick who to send it to.');
    logAction('obgyn', `texted ${who} ${what}. ${who} sees it and reacts in the story, in character.`);
}
export function setPartner(name, on) { const o = ob(); if (on) o.partner[norm(name)] = name; else delete o.partner[norm(name)]; saveMeta(); }
export const partners = () => Object.values(ob().partner).filter((x) => typeof x === 'string');

// ---------- story tags ----------
export function absorbObTags(list) {
    const o = ob(); let changed = false;
    for (const t of list) {
        if (o.applied[t.key]) continue;
        o.applied[t.key] = true; changed = true;
        const j = t.j; const type = norm(j.type);
        if (type === 'period') { try { if (/end|stop|over/.test(norm(j.status))) endPeriod(); else startPeriod(); } catch { /* already logged */ } }
        else if (type === 'pregnant' || type === 'pregnancy') { if (/end/.test(norm(j.status))) endPregnancy(); else if (!o.pregnancy) startPregnancy(j.weeks != null ? num(j.weeks, 4) : null, 'story'); }
        else if (type === 'msg' || type === 'message') { const text = str(j.text, 800); if (text) o.msgs.push({ id: 'm' + id8(), from: str(j.from, 50) || o.doctor.name, text, read: false, ...stamp() }); }
        else if (type === 'result') { const test = str(j.test, 60) || 'Test'; const pend = o.tests.find((x) => x.status === 'pending' && norm(x.test).includes(norm(test).split(' ')[0])); const row = pend || { id: 't' + id8(), test, ...stamp() }; Object.assign(row, { status: 'ready', result: str(j.result, 60), note: str(j.note, 300), readyAt: chatLen() }); if (!pend) o.tests.unshift(row); if (/hcg|pregnan/i.test(test) && /positive/i.test(row.result) && !o.pregnancy) startPregnancy(null, 'blood test'); }
        else if (type === 'visit') { const a = [...o.appts].reverse().find((x) => x.status === 'booked' && x.day <= today() + 1) || [...o.appts].reverse().find((x) => x.status === 'booked'); if (a) { a.notes = str(j.note, 900); a.status = 'done'; } else o.appts.push({ id: 'a' + id8(), type: 'Visit', day: today(), time: '', status: 'done', notes: str(j.note, 900), ...stamp() }); }
        else if (type === 'ultrasound') o.ultrasounds.unshift({ id: 'u' + id8(), week: num(j.week, pregnancy()?.week || 8), caption: str(j.caption, 160), ...stamp() });
        else if (type === 'rx') { const name = str(j.name, 50); if (name) { let r = o.rx.find((x) => norm(x.name) === norm(name)); if (!r) { r = { id: 'r' + id8(), name }; o.rx.push(r); } Object.assign(r, { status: /ready/.test(norm(j.status)) || !j.status ? 'ready' : 'active', ...stamp() }); } }
        else if (type === 'name') { try { addName(j.name, j.from); } catch { /* empty */ } }
    }
    if (changed) saveMeta();
}

// ---------- notifications ----------
export function obAlerts() {
    const o = ob(); const out = []; const t = today(); const c = cycleInfo(); const b = bcStatus(); const hour = getRpNow().getHours();
    if (c.known && !o.pregnancy) {
        if (c.late) out.push({ key: `late:${c.next}`, icon: 'fa-triangle-exclamation', text: `You're ${c.late} day${c.late > 1 ? 's' : ''} late` });
        else if (c.dueIn >= 0 && c.dueIn <= 2 && !c.onPeriod) out.push({ key: `due:${c.next}`, icon: 'fa-droplet', text: c.dueIn === 0 ? 'Your period is due today' : `Your period is due in ${c.dueIn} day${c.dueIn > 1 ? 's' : ''}` });
    }
    if (b?.kind === 'pill' && b.due && hour >= num(String(o.bc.time).split(':')[0], 21)) out.push({ key: `pill:${t}`, icon: 'fa-pills', text: 'Time to take your pill' });
    if (b && b.kind !== 'pill' && b.due) out.push({ key: `bc:${b.kind}:${b.last}`, icon: 'fa-calendar-check', text: `Your ${b.kind} is due` });
    for (const a of o.appts) if (a.status === 'booked' && (a.day === t + 1 || a.day === t)) out.push({ key: `appt:${a.id}:${a.day - t}`, icon: 'fa-calendar-day', text: `${a.type} ${a.day === t ? 'today' : 'tomorrow'} at ${a.time}` });
    for (const r of rxList()) if (rxReady(r) && r.status !== 'active') out.push({ key: `rx:${r.id}:${r.chatLength}`, icon: 'fa-prescription-bottle-medical', text: `Your ${r.name} is ready at the pharmacy` });
    for (const x of o.tests) if (x.status === 'ready') out.push({ key: `res:${x.id}`, icon: 'fa-file-medical', text: `New result: ${x.test}` });
    for (const m of o.msgs) if (m.from !== 'me' && !m.read) out.push({ key: `msg:${m.id}`, icon: 'fa-envelope', text: `New message from ${m.from}` });
    return out;
}
export function newObToasts(silent) {
    const o = ob(); const out = [];
    for (const a of obAlerts()) { if (o.seen[a.key]) continue; o.seen[a.key] = true; if (!silent) out.push({ app: 'obgyn', icon: a.icon, text: a.text }); }
    if (Object.keys(o.seen).length > 300) o.seen = Object.fromEntries(Object.entries(o.seen).slice(-200));
    if (out.length || silent) saveMeta();
    return out;
}

// ---------- what the model is told ----------
export function obInjectState() {
    const o = ob(); const s = []; const c = cycleInfo(); const p = pregnancy(); const b = bcStatus();
    if (p) {
        const sexTxt = { girl: 'a girl', boy: 'a boy', girls: 'girls', boys: 'boys', mixed: 'a girl and a boy', surprise: 'keeping the sex a surprise' }[p.sex] || '';
        s.push(`{{user}} is ${p.week} weeks pregnant (trimester ${p.trimester}, due ${fmtDay(p.due)})${p.babies > 1 ? ` with ${p.babies === 2 ? 'twins' : 'triplets'}` : ''}.${sexTxt ? ` ${p.sex === 'surprise' ? 'They are' : 'It’s'} ${sexTxt}.` : ''}${p.babyName ? ` Baby name: ${p.babyName}.` : ''}${p.nickname ? ` They call the ${p.babies > 1 ? 'babies' : 'baby'} “${p.nickname}”.` : ''}${p.parent ? ` The other parent is ${p.parent}.` : ''}`);
    }
    else if (c.known) {
        if (c.onPeriod) s.push(`{{user}} is on their period (day ${c.periodDay}).`);
        else if (c.late) s.push(`{{user}}'s period is ${c.late} days late.`);
        else if (c.dueIn <= 3) s.push(`{{user}}'s period is due in ${c.dueIn} days (PMS likely).`);
        else if (c.fertile) s.push(`{{user}} is in their fertile window.`);
    }
    if (b?.kind === 'pill' && b.missed) s.push(`{{user}} has missed ${b.missed} birth control pill${b.missed > 1 ? 's' : ''}.`);
    const sym = o.symptoms[today()]; if (sym?.list?.length) s.push(`Today {{user}} has: ${sym.list.join(', ').toLowerCase()}.`);
    const next = o.appts.find((a) => a.status === 'booked' && a.day >= today()); if (next) s.push(`Upcoming: ${next.type} with ${o.doctor.name} on ${fmtLong(next.day)} at ${next.time}.`);
    const pend = o.tests.filter((x) => x.status === 'pending'); if (pend.length) s.push(`Pending results: ${pend.map((x) => x.test).join(', ')}.`);
    const ps = partners(); if (ps.length) s.push(`${ps.join(' and ')} can see {{user}}'s ${p ? 'pregnancy' : 'cycle'} updates in a shared app and may bring them up.`);
    return s.length ? `OBGYN: ${s.join(' ')} ${ADULT}` : '';
}
