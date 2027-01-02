// Club pages that live inside other apps as a tab: Bank → Pledges, Calendar → Their schedule,
// Events → Our nights, Vanity → Dungeon. They share the Dom Dungeon's data (getMeta().more.dungeon).
import { log, money, str, userName, charName, ask, context } from './more-apps.js';
import { kit } from './more-apps-ui.js';
import { dd, ddKit } from './dungeon.js';

const ui = { sure: '', pf: {} };
const { dungeon, side, today, dateOf, id8, num, arr, activeContracts, myContract, subById, bg, calAdd, spend } = dd;
const sv = () => dd.save();
const MENTOR = ['Negotiation and limits', 'Protocol and etiquette', 'Rope safety', 'Aftercare', 'Reading your partner', 'Running a household dynamic'];

function needRole(title) {
    const s = dungeon(); if (s.me.role) return null;
    return { title, act: { go: () => kit.open('dungeon') }, body: `${kit.empty('fa-mask', 'Join the club first', 'These pages use your Dom Dungeon role.')}${kit.btn('go', 'Open Dom Dungeon', 'fa-mask', 'gp-ma-big')}` };
}
function aiAct(s, err) {
    return (k) => kit.run('ai:' + k, async () => { try { const n = await dd.aiFill(k); ui.pf = { ...dd.ui.pf }; dd.ui.pf = {}; kit.toast(n ? 'Filled with AI' : 'Nothing new from the story', 'fa-wand-magic-sparkles'); } catch (e) { err(e); } });
}

// ── Bank → Pledges ──
function pledges() {
    const stop = needRole('Pledges'); if (stop) return stop;
    const { esc, toast } = kit, { h, card, row, form, ai } = ddKit(ui), s = dungeon(), pf = ui.pf, err = (e) => toast(e.message, 'fa-circle-exclamation');
    const total = s.pledges.reduce((a, p) => a + (p.amount || 0), 0);
    const act = {
        ai: aiAct(s, err),
        'form:pledge': (d) => { const a = num(d.amount); ui.pf = {}; if (a <= 0) return; spend(a, `Gala pledge: ${str(d.cause, 30) || 'charity'}`, 'подарок'); s.pledges.unshift({ amount: a, cause: str(d.cause, 60), day: today() }); s.me.rep = Math.min(100, (s.me.rep ?? 50) + (a >= 1e6 ? 3 : 1)); log(`pledged ${money(a)} to ${str(d.cause, 60) || 'the gala charity'} at the Dom Dungeon gala.`); sv(); toast('Pledged from your Bank', 'fa-hand-holding-heart'); },
        rmpledge: (i) => { s.pledges.splice(+i, 1); sv(); },
    };
    const body = `${card(`<div class="gp-ma-sm">Charity pledges at the Dom Dungeon’s monthly gala</div><b style="font-size:22px">${esc(money(total))}</b><div class="gp-ma-sm">pledged so far · big pledges raise your club reputation</div>`)}
        ${h('Make a pledge')}${ai('pledge')}${form('pledge', `<div class="gp-ma-two"><label>Amount<input name="amount" inputmode="decimal" required placeholder="1000000" value="${esc(String(pf.pledge?.amount || ''))}"></label><label>Cause<input name="cause" maxlength="60" placeholder="Ocean conservation" value="${esc(pf.pledge?.cause || '')}"></label></div>`, 'Pledge', 'fa-hand-holding-heart')}
        ${h('History')}${s.pledges.map((p, i) => row('fa-hand-holding-heart', esc(money(p.amount)), `${esc(p.cause || 'The gala charity')} · ${esc(dateOf(p.day))}`, kit.btn('rmpledge', '', 'fa-xmark', 'alt', String(i)))).join('') || '<p class="gp-ma-sm">No pledges yet.</p>'}`;
    return { title: 'Pledges', act, body: `<div class="gp-dd">${body}</div>` };
}

// ── Calendar → Their schedule ──
function schedule() {
    const stop = needRole('Their schedule'); if (stop) return stop;
    const { esc, toast, run, btn, busyBtn } = kit, { h, card, row, form, sel } = ddKit(ui), s = dungeon(), L = s.life, err = (e) => toast(e.message, 'fa-circle-exclamation');
    L.schedule = arr(L.schedule, 40);
    const who = side(s) === 'dom' ? (activeContracts(s)[0]?.with || charName() || 'them') : (myContract(s)?.with || charName() || 'them');
    const act = {
        fill: () => run('sched', async () => { try {
            const o = await ask(`${context('Calendar')}\n${bg(s)}\nWrite ${who}'s schedule for the next 7 days, from the story and the character card: work, travel, club nights, time together. 5-8 entries.\nReturn JSON only: {"items":[{"inDays":0,"time":"19:00","text":""}]}`, 900);
            let n = 0; for (const x of arr(o.items, 10)) if (str(x?.text)) { L.schedule.push({ id: 's' + id8(), day: today() + Math.max(0, Math.min(14, Math.round(num(x.inDays)))), time: str(x.time, 5), text: str(x.text, 120) }); n++; }
            L.schedule.sort((a, b) => a.day - b.day || String(a.time).localeCompare(String(b.time))); sv(); toast(n ? `Added ${n}` : 'Nothing from the story', 'fa-wand-magic-sparkles');
        } catch (e) { err(e); } }),
        'form:sched': (d) => { if (!str(d.text)) return; L.schedule.push({ id: 's' + id8(), day: today() + Math.max(0, Math.round(num(d.inDays))), time: str(d.time, 5), text: str(d.text, 120) }); L.schedule.sort((a, b) => a.day - b.day); sv(); },
        tocal: async (id) => { const x = L.schedule.find((y) => y.id === id); if (!x) return; if (await calAdd('sched:' + x.id, `${who}: ${x.text}${x.time ? ` (${x.time})` : ''}`, x.day, 'char')) { x.inCal = true; sv(); toast('In your Calendar', 'fa-calendar-check'); } },
        allcal: async () => { let n = 0; for (const x of L.schedule.filter((y) => !y.inCal && y.day >= today())) if (await calAdd('sched:' + x.id, `${who}: ${x.text}${x.time ? ` (${x.time})` : ''}`, x.day, 'char')) { x.inCal = true; n++; } sv(); toast(n ? `Added ${n} to your Calendar` : 'Already there', 'fa-calendar-check'); },
        rm: (id) => { L.schedule = L.schedule.filter((x) => x.id !== id); sv(); },
        clearold: () => { L.schedule = L.schedule.filter((x) => x.day >= today()); sv(); },
    };
    const cons = s.contracts.filter((c) => c.status === 'active');
    const body = `${h(`${esc(who)}’s schedule`)}${busyBtn('sched', 'fill', 'Fill their week with AI', 'fa-wand-magic-sparkles', 'alt')}
        ${L.schedule.filter((x) => x.day >= today()).map((x) => row(x.inCal ? 'fa-calendar-check' : 'fa-clock', esc(x.text), `${x.day === today() ? 'Today' : esc(dateOf(x.day))}${x.time ? ` · ${esc(x.time)}` : ''}`, `${x.inCal ? '' : btn('tocal', '', 'fa-calendar-plus', 'alt', x.id)}${btn('rm', '', 'fa-xmark', 'alt', x.id)}`)).join('') || '<p class="gp-ma-sm">Nothing yet. Fill it from the story or add what you know.</p>'}
        ${L.schedule.some((x) => !x.inCal && x.day >= today()) ? btn('allcal', 'Add all to my Calendar', 'fa-calendar-plus', '') : ''}${L.schedule.some((x) => x.day < today()) ? btn('clearold', 'Clear past days', 'fa-broom', 'alt') : ''}
        ${form('sched', `<label>What<input name="text" maxlength="120" required placeholder="Board meeting in Singapore"></label><div class="gp-ma-two"><label>In how many days<input name="inDays" inputmode="numeric" value="0"></label><label>Time<input name="time" type="time"></label></div>`, 'Add', 'fa-plus', 'alt')}
        ${h('Contract anniversaries')}<p class="gp-ma-sm">They go in your Calendar by themselves once they’re a month away.</p>${cons.length ? cons.map((c) => row('fa-file-signature', esc(c.with), `Signed ${esc(dateOf(c.signedDay))} · anniversary ${esc(dateOf(c.endDay))} · decision due ${esc(dateOf(c.endDay - 30))}`)).join('') : '<p class="gp-ma-sm">No contracts yet.</p>'}`;
    return { title: 'Their schedule', act, body: `<div class="gp-dd">${body}</div>` };
}

// ── Events → Our nights ──
function nights() {
    const stop = needRole('Our nights'); if (stop) return stop;
    const { esc, toast, run, btn, busyBtn, ic } = kit, { h, card, row, form, sel, twice } = ddKit(ui), s = dungeon(), L = s.life, sd = side(s), pf = ui.pf, err = (e) => toast(e.message, 'fa-circle-exclamation');
    L.nights = arr(L.nights, 60);
    const who = sd === 'dom' ? (activeContracts(s)[0]?.with || charName() || 'them') : (myContract(s)?.with || charName() || 'them');
    const sunday = (() => { const d = today(); const wd = new Date(d * 864e5).getUTCDay(); return d + ((7 - wd) % 7 || 7); })();
    const chase = (() => { const d = today(); return d + (14 - (d % 14)); })();
    const book = (kind, title, day, where = '', line = '') => { L.nights.push({ id: 'o' + id8(), kind, title: str(title, 100), day, where: str(where, 60) }); L.nights.sort((a, b) => a.day - b.day); calAdd('night:' + id8(), title, day, 'both'); if (line) log(line); sv(); };
    const act = {
        ideas: () => run('ideas', async () => { try { const o = await ask(`${context('Our nights')}\n${bg(s)}\nSuggest one date night for ${userName()} and ${who}, fitting the story (billionaire island life is possible). Non-explicit.\nReturn JSON only: {"title":"","inDays":3,"where":""}`, 500); ui.pf.date = { title: str(o.title, 100), inDays: Math.max(0, Math.round(num(o.inDays))), where: str(o.where, 60) }; toast('Filled with AI', 'fa-wand-magic-sparkles'); } catch (e) { err(e); } }),
        'form:date': (d) => { ui.pf = {}; if (!str(d.title)) return; const day = today() + Math.max(0, Math.round(num(d.inDays))); book('date', `Date night: ${str(d.title, 90)}`, day, d.where, `planned a date night with ${who}: ${str(d.title, 100)}${str(d.where) ? ` at ${str(d.where, 60)}` : ''}, ${day === today() ? 'tonight' : `on ${dateOf(day)}`}.`); toast('Planned. It’s in your Calendar.', 'fa-heart'); },
        brunch: () => { book('brunch', sd === 'dom' ? 'Dominants’ circle brunch' : 'submissives’ circle brunch', sunday, 'The Lagoon Terrace', `RSVP'd to the ${sd === 'dom' ? 'Dominants’' : 'submissives’'} circle brunch at the Lagoon Terrace on ${dateOf(sunday)}.`); toast('See you Sunday', 'fa-mug-saucer'); },
        chase: (role) => { book('chase', `Primal chase night (${role})`, chase, 'The jungle trails', `signed up for the club's primal chase night as ${role === 'hunter' ? 'a hunter' : 'prey'}, on ${dateOf(chase)}. Every chase follows the club's consent rules and safewords.`); toast('Signed up', 'fa-paw'); },
        'form:mentor': (d) => { ui.pf = {}; const day = today() + 2; book('mentor', `Mentor lesson: ${str(d.topic, 60)}${str(d.mentor) ? ` with ${str(d.mentor, 40)}` : ''}`, day, 'The Library', `booked a mentor lesson on ${str(d.topic, 60).toLowerCase()}${str(d.mentor) ? ` with ${str(d.mentor, 40)}` : ''}.`); toast('Booked', 'fa-chalkboard-user'); },
        mentorai: () => run('mentor', async () => { try { const o = await ask(`${context('Our nights')}\n${bg(s)}\nSuggest an experienced club mentor (mask name) for ${userName()} and the topic they should learn next.\nReturn JSON only: {"mentor":"","topic":""}`, 400); ui.pf.mentor = { mentor: str(o.mentor, 40), topic: MENTOR.find((m) => m.toLowerCase() === str(o.topic).toLowerCase()) || MENTOR[0] }; toast('Filled with AI', 'fa-wand-magic-sparkles'); } catch (e) { err(e); } }),
        collar: (id) => twice('collar:' + id, () => { const b = subById(s, id); if (!b) return; b.collared = today(); L.milestones = arr(L.milestones, 80); L.milestones.unshift({ id: 'l' + id8(), text: `Collaring ceremony for ${b.mask}`, day: today() }); book('collar', `Collaring ceremony for ${b.mask}`, today(), 'Founders’ Hall', `held a collaring ceremony for ${b.mask} at the club.`); toast('A collaring ceremony', 'fa-ring'); }),
        askcollar: () => { log(`told ${who} they would love a collaring ceremony.`); toast('They know', 'fa-ring'); },
        rm: (id) => { L.nights = L.nights.filter((x) => x.id !== id); sv(); },
    };
    const up = L.nights.filter((x) => x.day >= today());
    const subsC = activeContracts(s).map((c) => subById(s, c.subId)).filter(Boolean);
    const d = pf.date || {}, m = pf.mentor || {};
    const body = `${h('Coming up')}${up.map((x) => row(x.kind === 'date' ? 'fa-heart' : x.kind === 'collar' ? 'fa-ring' : x.kind === 'chase' ? 'fa-paw' : x.kind === 'mentor' ? 'fa-chalkboard-user' : 'fa-mug-saucer', esc(x.title), `${x.day === today() ? 'Today' : esc(dateOf(x.day))}${x.where ? ` · ${esc(x.where)}` : ''}`, btn('rm', '', 'fa-xmark', 'alt', x.id))).join('') || '<p class="gp-ma-sm">Nothing planned. Everything you book here also goes in your Calendar.</p>'}
        ${h('Date nights')}${busyBtn('ideas', 'ideas', 'Suggest one with AI', 'fa-wand-magic-sparkles', 'alt')}${form('date', `<label>The date<input name="title" maxlength="100" required value="${esc(d.title || '')}" placeholder="Stargazing on the yacht deck"></label><div class="gp-ma-two"><label>In how many days<input name="inDays" inputmode="numeric" value="${esc(String(d.inDays ?? 2))}"></label><label>Where<input name="where" maxlength="60" value="${esc(d.where || '')}"></label></div>`, 'Plan it', 'fa-heart')}
        ${h('Collaring ceremony')}${sd === 'dom' ? (subsC.length ? subsC.map((b) => row('fa-ring', esc(b.mask), b.collared ? `Collared ${esc(dateOf(b.collared))}` : 'Not collared yet', b.collared ? '' : btn('collar', ui.sure === 'collar:' + b.id ? 'Tap again' : 'Hold it', 'fa-ring', 'alt', b.id))).join('') : '<p class="gp-ma-sm">Only with a submissive under contract.</p>')
            : (L.collar?.kind ? card(`<b>${ic('fa-ring')} ${esc(L.collar.kind)}</b><div class="gp-ma-sm">Since ${esc(dateOf(L.collar.since))}</div>`) : btn('askcollar', `Tell ${esc(who)} I’d love a ceremony`, 'fa-ring', 'alt'))}
        ${h(sd === 'dom' ? 'Dominants’ circle brunch' : 'submissives’ circle brunch')}${card(`<div class="gp-ma-sm">Every Sunday at the Lagoon Terrace. Next: ${esc(dateOf(sunday))}</div>${btn('brunch', 'I’ll be there', 'fa-mug-saucer', 'alt')}`)}
        ${h('Primal chase night')}${card(`<div class="gp-ma-sm">On the jungle trails, every other week. Consent rules and safewords apply. Next: ${esc(dateOf(chase))}</div><div class="gp-ma-two">${btn('chase', 'Join as hunter', 'fa-paw', 'alt', 'hunter')}${btn('chase', 'Join as prey', 'fa-person-running', 'alt', 'prey')}</div>`)}
        ${h('Mentor lessons')}${busyBtn('mentor', 'mentorai', 'Pick a mentor with AI', 'fa-wand-magic-sparkles', 'alt')}${form('mentor', `<label>Topic${sel('topic', MENTOR, m.topic || '')}</label><label>Mentor (mask name, optional)<input name="mentor" maxlength="40" value="${esc(m.mentor || '')}"></label>`, 'Book a lesson', 'fa-chalkboard-user', 'alt')}`;
    return { title: 'Our nights', act, body: `<div class="gp-dd">${body}</div>` };
}

// ── Vanity → Dungeon ──
function dungeonwear() {
    const stop = needRole('Dungeon'); if (stop) return stop;
    const { esc, toast, btn } = kit, { h, card, row, form, ai } = ddKit(ui), s = dungeon(), sd = side(s), err = (e) => toast(e.message, 'fa-circle-exclamation');
    const act = {
        ai: aiAct(s, err),
        'form:outfit': (d) => { s.galas.outfit = str(d.outfit, 160); log(`picked their outfit for the Dom Dungeon gala: ${s.galas.outfit}.`); sv(); toast('Outfit saved', 'fa-shirt'); },
        wear: (id) => { const w = s.wardrobe.find((x) => x.id === id); if (!w) return; s.galas.outfit = [String(s.galas.outfit || '').replace(/\s*[,+]?\s*with (a|an|the) [^,]*mask[^,]*$/i, ''), `with the ${w.item.toLowerCase()}`].filter(Boolean).join(', '); sv(); toast('Added to your gala look', 'fa-masks-theater'); },
        rmwear: (id) => { s.wardrobe = s.wardrobe.filter((x) => x.id !== id); sv(); },
        shop: () => { kit.ui.tab.dungeon = 'shop'; kit.open('dungeon'); },
    };
    const subsC = activeContracts(s).map((c) => subById(s, c.subId)).filter(Boolean);
    const body = `${h('Gala outfit')}${ai('outfit')}${s.galas.outfit ? card(`<div class="gp-ma-sm">Wearing to the gala</div><b>${esc(s.galas.outfit)}</b>`) : ''}${form('outfit', `<label>What I'm wearing<input name="outfit" maxlength="160" required value="${esc(s.galas.outfit || '')}" placeholder="Black silk gown, lace mask"></label>`, 'Save outfit', 'fa-shirt', 'alt')}
        ${h('Masks and dungeon wear')}${s.wardrobe.map((w) => row('fa-masks-theater', esc(w.item), `Bought ${esc(dateOf(w.day))}`, `${btn('wear', 'Wear it', 'fa-check', 'alt', w.id)}${btn('rmwear', '', 'fa-xmark', 'alt', w.id)}`)).join('') || '<p class="gp-ma-sm">Nothing yet.</p>'}${btn('shop', 'Go to the mask boutique', 'fa-bag-shopping', 'alt')}
        ${sd === 'dom' && subsC.length ? h('What my submissives wear') + subsC.map((b) => row('fa-user', esc(b.mask), esc(b.galaOutfit || 'Not chosen yet (Our Life → My submissives)'))).join('') : ''}`;
    return { title: 'Dungeon', act, body: `<div class="gp-dd">${body}</div>` };
}

export const screens = { pledges, schedule, nights, dungeonwear };
export const screen = pledges;
