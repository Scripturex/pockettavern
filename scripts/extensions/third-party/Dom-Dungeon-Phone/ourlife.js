// Our Life: the everyday side of the relationship, apart from the club. Both sides in one app, like Dom Dungeon:
// the Dominant side looks after their submissives; the submissive side keeps their rules, tasks and care.
// Shares its data with Dom Dungeon (getMeta().more.dungeon, under .life), so roles, contracts and submissives are the same.
// Every character is an adult. Role names such as Little, Baby Girl, Baby Boy or Caregiver describe a dynamic between adults only.
import { log, money, str, userName, charName, ask, context } from './more-apps.js';
import { kit } from './more-apps-ui.js';
import { dd, ddKit } from './dungeon.js';

const ui = { sub: '', sure: '', pf: {} };
const { dungeon, side, note, today, dateOf, id8, list, num, arr, activeContracts, myContract, subById, roleName, bg, spend, GIFTS, SUB_STATUSES } = dd;
const sv = () => dd.save();
const PERKS = [['A spa day', 2500], ['A shopping trip', 10000], ['Choosing dinner', 0], ['A lie-in', 0], ['Phone time without check-ins', 0], ['A new outfit', 3000], ['A weekend away', 20000], ['Picking the movie', 0], ['Staying up late', 0], ['A day off from tasks', 0]];
const REWARDS = [['Pick the restaurant', 30], ['Breakfast in bed', 40], ['A day off from one rule', 60], ['Extra cuddle time', 20], ['Choose our next date', 50], ['A small gift', 80], ['A spa afternoon', 120]];
const MOODS = [['great', 'Great'], ['good', 'Good'], ['okay', 'Okay'], ['low', 'Low'], ['need', 'I need you']];
// Role extras, shown when you, they or one of your submissives has a matching status.
const EXTRAS = [
    ['rope', 'Rigger rope log', 'fa-link', ['Rigger', 'Rope Bunny'], 'Every rope session: the tie, how it went, anything to remember.'],
    ['brat', 'Brat points', 'fa-face-grin-tongue', ['Brat', 'Brat Tamer'], 'Cheek earns points. Taming them takes points away.'],
    ['comfort', 'Little comfort kit', 'fa-cloud-moon', ['Little', 'Baby Girl', 'Baby Boy', 'Caregiver Dom', 'Daddy Dom', 'Mommy Dom', 'Caregiver-seeking Sub'], 'What helps on a small day: a blanket, a film, a colouring book. Adults only.'],
    ['service', 'Service list', 'fa-bell-concierge', ['Service Sub', 'Slave', 'Worshipper'], 'The ways they serve, ticked off each day.'],
    ['caregiver', 'Caregiver care list', 'fa-hand-holding-heart', ['Daddy Dom', 'Mommy Dom', 'Caregiver Dom', 'Little', 'Baby Girl', 'Baby Boy', 'Caregiver-seeking Sub'], 'Daily care: water, meals, bedtime, meds. Adults only.'],
    ['pet', 'Pet profile', 'fa-paw', ['Handler', 'Owner', 'Pet', 'Kitten', 'Puppy'], 'Pet name, what kind of pet, favourite treats and tricks.'],
];

function life(s = dungeon()) {
    const L = s.life;
    for (const k of ['agreement', 'checkins', 'milestones', 'affirm', 'goals', 'perms', 'praise', 'notes', 'care', 'protect', 'rope', 'comfort', 'service', 'spoil', 'caregiver']) L[k] = arr(L[k], 80);
    for (const k of ['titles', 'jealousy', 'priv', 'collar', 'streak', 'brat', 'pet']) L[k] = L[k] && typeof L[k] === 'object' ? L[k] : {};
    L.brat.log = arr(L.brat.log, 40); if (typeof L.brat.points !== 'number') L.brat.points = 0;
    return L;
}
const LISTS = {
    agreement: ['Our agreement', 'fa-handshake-simple', 'What you’ve both agreed to, in your own words.', 'We check in every night before bed', 'Write 3 points of the agreement between USER and their partner (how they live their dynamic day to day, not club contract terms).'],
    affirm: ['Affirmations', 'fa-sun', 'Kind words to come back to. One is picked for each day.', 'You are cherished, exactly as you are', 'Write 3 short affirmations for USER, in their partner’s voice.'],
    care: ['Care reminders', 'fa-bell', 'Little ways to look after them, ticked off each day.', 'Make sure they drink water', 'Write 3 daily care reminders a caring Dominant keeps for their submissive.'],
    spoil: ['Spoil list', 'fa-crown', 'Things to spoil them with, big and small.', 'Fresh flowers on a Friday', 'Write 3 ideas for spoiling USER’s partner, fitting the story and their tastes.'],
    comfort: ['Little comfort kit', 'fa-cloud-moon', 'What helps on a small day. Adults only: every character stays an adult.', 'Soft blanket and a Disney film', 'Write 3 comfort-kit items for an adult in a Little / Caregiver dynamic (soft blanket, cartoons, colouring). Adults only; nothing sexual.'],
    service: ['Service list', 'fa-bell-concierge', 'The ways they serve, ticked off each day.', 'Coffee made just right every morning', 'Write 3 acts of service a Service submissive does for their Dominant.'],
    caregiver: ['Caregiver care list', 'fa-hand-holding-heart', 'Daily care. Adults only: every character stays an adult.', 'Bedtime by eleven', 'Write 3 daily care items a Caregiver Dominant keeps for their adult Little (meals, water, bedtime, meds). Adults only; nothing sexual.'],
    rope: ['Rigger rope log', 'fa-link', 'Each rope session and what to remember.', 'Chest harness, 20 minutes, felt secure', 'Log 2 rope sessions from the story: the tie, how long, how it felt. Non-explicit.'],
    protect: ['Protect your submissive', 'fa-shield-halved', 'What you’ve done to keep poachers and trouble away.', 'Told the law team about the note', 'List 2 things USER has done in the story to protect their submissive from poachers or trouble.'],
    milestones: ['Milestones', 'fa-flag', 'The moments that matter.', 'First gala together', 'List 3 relationship milestones between USER and their partner from the story, each with how many days ago.'],
    goals: ['Goals they set me', 'fa-bullseye', 'Goals from your Dominant, with progress.', 'Read a book a week', 'Write 2 personal goals USER’s Dominant has set for them (growth, health, habits).'],
    notes: ['Notes from my Dominant', 'fa-feather', 'Little notes they’ve left you.', 'Proud of you today', 'Write 2 short notes USER’s Dominant left for them.'],
    praise: ['Praise jar', 'fa-jar', 'Every bit of praise goes in the jar.', 'Good job keeping your promise', 'Write 3 pieces of praise USER received from their partner in the story.'],
};

export function screen() {
    const { esc, ic, btn, busyBtn, empty, tabs, tab, toast, run } = kit;
    const { h, card, row, sel, form, meter, ai, twice } = ddKit(ui);
    const s = dungeon(), u = userName(), c = charName() || 'them';
    if (!s.me.role) return { title: 'Our Life', act: { go: () => kit.open('dungeon') }, body: `${empty('fa-heart', 'Pick your role first', 'Our Life uses your role from the Dom Dungeon app: Dominant, submissive or Switch.')}${btn('go', 'Open Dom Dungeon', 'fa-mask', 'gp-ma-big')}` };
    const L = life(s), sd = side(s), err = (e) => toast(e.message, 'fa-circle-exclamation');
    const who = sd === 'dom' ? (activeContracts(s)[0]?.with || c) : (myContract(s)?.with || c);
    const addList = (k, text, extra = {}) => { L[k].unshift({ id: 'l' + id8(), text: str(text, 160), day: today(), ...extra }); };
    const fillList = async (k) => {
        const spec = LISTS[k]; const o = await ask(`${context('Our Life')}\n${bg(s)}\n${spec[4].replace(/USER/g, u)} Already: ${JSON.stringify(L[k].slice(0, 10).map((x) => x.text))}\nReturn JSON only: {"items":[{"text":"","daysAgo":0}]}`, 700);
        let n = 0; for (const x of arr(o.items, 4)) { const t = str(typeof x === 'string' ? x : x?.text, 160); if (t && !L[k].some((y) => y.text === t)) { addList(k, t, k === 'goals' ? { pct: 0 } : { day: today() - Math.max(0, Math.round(num(x?.daysAgo))) }); n++; } }
        if (k === 'milestones') L.milestones.sort((a, b) => b.day - a.day); sv(); return n;
    };
    const aiJson = async (prompt, shape) => ask(`${context('Our Life')}\n${bg(s)}\n${prompt}\nReturn JSON only: ${shape}`, 700);

    const act = {
        ai: (k) => run('ai:' + k, async () => { try { const n = await dd.aiFill(k, ui.sub); toast(n ? 'Filled with AI' : 'Nothing new from the story', 'fa-wand-magic-sparkles'); ui.pf = { ...dd.ui.pf }; dd.ui.pf = {}; } catch (e) { err(e); } }),
        lai: (k) => run('lai:' + k, async () => { try { const n = await fillList(k); toast(n ? `Added ${n}` : 'Nothing new from the story', 'fa-wand-magic-sparkles'); } catch (e) { err(e); } }),
        'form:list': (d) => { if (!LISTS[d.k] || !str(d.text)) return; addList(d.k, d.text, d.k === 'goals' ? { pct: 0 } : {}); if (d.k === 'milestones') L.milestones.sort((a, b) => b.day - a.day); sv(); },
        rmlist: (a) => { const [k, id] = a.split(':'); if (L[k]) { L[k] = L[k].filter((x) => x.id !== id); sv(); } },
        tick: (a) => { const [k, id] = a.split(':'); const x = L[k]?.find((y) => y.id === id); if (x) { x.doneDay = x.doneDay === today() ? 0 : today(); sv(); } },
        sharelist: (k) => { const l = L[k]; if (!l.length) return; log(`${k === 'agreement' ? `went over their agreement with ${who}` : k === 'spoil' ? `is planning to spoil ${who}` : `shared their ${LISTS[k][0].toLowerCase()} with ${who}`}: ${l.slice(0, 6).map((x) => x.text).join('; ')}.`); toast('Shared with the story', 'fa-share'); },
        flip: () => { s.me.side = sd === 'dom' ? 'sub' : 'dom'; kit.ui.tab.ourlife = ''; ui.sub = ''; sv(); toast(`Now on the ${s.me.side === 'dom' ? 'Dominant' : 'submissive'} side`, 'fa-arrows-rotate'); },
        // titles, collar, check-in, jealousy
        'form:titles': (d) => { L.titles = { mine: str(d.mine, 40), theirs: str(d.theirs, 40) }; sv(); toast('Saved', 'fa-signature'); },
        aititles: () => run('titles', async () => { try { const o = await aiJson(`What does ${who} call ${u} (title or pet name), and what does ${u} call ${who}?`, '{"mine":"","theirs":""}'); L.titles = { mine: str(o.mine, 40) || L.titles.mine, theirs: str(o.theirs, 40) || L.titles.theirs }; sv(); toast('Filled with AI', 'fa-wand-magic-sparkles'); } catch (e) { err(e); } }),
        'form:collar': (d) => { const first = !L.collar.kind; L.collar = { kind: str(d.kind, 80), since: today() - Math.max(0, Math.round(num(d.ago))), from: str(d.from, 40) || who }; if (first && L.collar.kind) { log(`wears ${L.collar.from}'s collar: ${L.collar.kind}.`); addList('milestones', `Collared by ${L.collar.from}`, { day: L.collar.since }); } sv(); toast('Saved', 'fa-ring'); },
        aicollar: () => run('collar', async () => { try { const o = await aiJson(`Does ${u} wear a collar from ${who} in the story? If so, describe it (day collar, formal collar, necklace) and how many days ago.`, '{"kind":"","daysAgo":0}'); if (str(o.kind)) { L.collar = { kind: str(o.kind, 80), since: today() - Math.max(0, Math.round(num(o.daysAgo))), from: who }; sv(); } toast(str(o.kind) ? 'Filled with AI' : 'No collar in the story yet', 'fa-wand-magic-sparkles'); } catch (e) { err(e); } }),
        'form:checkin': (d) => { L.checkins.unshift({ id: 'h' + id8(), mood: d.mood, text: str(d.text, 160), day: today(), by: sd }); if (sd === 'sub' && d.mood === 'need') log(`checked in and told ${who} they need them today${str(d.text) ? `: ${str(d.text, 160)}` : ''}.`); else if (sd === 'dom') log(`checked in on ${who}${str(d.text) ? `: ${str(d.text, 160)}` : ''}.`); sv(); toast('Checked in', 'fa-clipboard-check'); },
        aicheckin: () => run('checkin', async () => { try { const o = await aiJson(`How is ${sd === 'dom' ? who : u} feeling today, from the story?`, '{"mood":"great|good|okay|low|need","text":""}'); L.checkins.unshift({ id: 'h' + id8(), mood: MOODS.some((m) => m[0] === o.mood) ? o.mood : 'good', text: str(o.text, 160), day: today(), by: sd }); sv(); toast('Filled with AI', 'fa-wand-magic-sparkles'); } catch (e) { err(e); } }),
        rmcheckin: (id) => { L.checkins = L.checkins.filter((x) => x.id !== id); sv(); },
        'form:jealous': (d) => { const lv = Math.max(0, Math.min(100, Math.round(num(d.level)))); const was = L.jealousy.level || 0; L.jealousy = { level: lv, note: str(d.note, 160), day: today() }; if (lv >= 60 && was < 60) log(`is feeling jealous${str(d.note) ? `: ${str(d.note, 160)}` : ''}.`); sv(); toast('Saved', 'fa-heart-crack'); },
        aijealous: () => run('jealous', async () => { try { const o = await aiJson(`How jealous is ${u} feeling right now in the story (0-100), and why?`, '{"level":20,"note":""}'); L.jealousy = { level: Math.max(0, Math.min(100, Math.round(num(o.level)))), note: str(o.note, 160), day: today() }; sv(); toast('Filled with AI', 'fa-wand-magic-sparkles'); } catch (e) { err(e); } }),
        sendaffirm: (id) => { const x = L.affirm.find((y) => y.id === id); if (x) { log(`${sd === 'dom' ? `told ${who}` : 'reminded themselves'}: "${x.text}"`); toast('Sent', 'fa-sun'); } },
        // submissives (Dom side)
        opensub: (id) => { ui.sub = id; ui.pf = {}; },
        subback: () => { ui.sub = ''; },
        'form:addsub': (d) => { if (!str(d.mask)) return; s.subs.push({ id: 'b' + id8(), mask: str(d.mask, 40), statuses: [], hard: [], soft: [], safeword: 'Red', likes: '', mood: '', aftercare: [], training: [] }); sv(); },
        'form:subprofile': (d) => { const b = subById(s, ui.sub); if (!b) return; Object.assign(b, { mask: str(d.mask, 40) || b.mask, statuses: list(d.statuses, 8), hard: list(d.hard), soft: list(d.soft), safeword: str(d.safeword, 30), mood: str(d.mood, 60) }); s.contracts.forEach((k) => { if (k.subId === b.id) k.with = b.mask; }); sv(); toast('Profile saved', 'fa-check'); },
        rmsub: (id) => twice('rmsub:' + id, () => { s.subs = s.subs.filter((x) => x.id !== id); ui.sub = ''; sv(); }),
        perk: (i) => { const p = PERKS[+i], b = subById(s, ui.sub); if (!p || !b) return; if (p[1]) spend(p[1], `Perk for ${b.mask}: ${p[0]}`, 'подарок'); (L.priv[b.id] ||= []).unshift({ id: 'v' + id8(), text: p[0], on: true }); log(`granted ${b.mask} a perk: ${p[0].toLowerCase()}.`); sv(); toast('Granted', 'fa-star'); },
        'form:priv': (d) => { const b = subById(s, ui.sub); if (!b || !str(d.text)) return; (L.priv[b.id] ||= []).unshift({ id: 'v' + id8(), text: str(d.text, 100), on: true }); log(`gave ${b.mask} a new privilege: ${str(d.text, 100)}.`); sv(); },
        privtoggle: (id) => { const b = subById(s, ui.sub); const p = (L.priv[b?.id] || []).find((x) => x.id === id); if (!p) return; p.on = !p.on; log(`${p.on ? 'gave back' : 'took away'} ${b.mask}'s privilege: ${p.text}.`); sv(); },
        rmpriv: (id) => { const b = subById(s, ui.sub); if (b) { L.priv[b.id] = (L.priv[b.id] || []).filter((x) => x.id !== id); sv(); } },
        'form:rule': (d) => { if (!str(d.text)) return; s.rules.push({ id: 'r' + id8(), text: str(d.text, 120), subId: ui.sub || '' }); if (ui.sub) log(`set a new house rule for ${subById(s, ui.sub)?.mask}: ${str(d.text, 120)}`); sv(); },
        rulecheck: (id) => { const r = s.rules.find((x) => x.id === id); if (r) { r.doneDay = r.doneDay === today() ? 0 : today(); sv(); } },
        rmrule: (id) => { s.rules = s.rules.filter((x) => x.id !== id); sv(); },
        'form:task': (d) => { if (!str(d.text)) return; s.tasks.push({ id: 't' + id8(), text: str(d.text, 120), points: Math.max(1, num(d.points) || 10), subId: ui.sub || '' }); if (ui.sub) log(`gave ${subById(s, ui.sub)?.mask} a task: ${str(d.text, 120)}`); sv(); },
        taskdone: (id) => { const t = s.tasks.find((x) => x.id === id); if (!t || t.done) return; t.done = true; s.points += t.points; note(`Task done: ${t.text} (+${t.points})`); if (sd === 'sub') log(`finished the task "${t.text}".`); sv(); },
        rmtask: (id) => { s.tasks = s.tasks.filter((x) => x.id !== id); sv(); },
        'form:reward': (d) => { const p = Math.max(1, num(d.points)); if (p > s.points) { toast('Not enough points', 'fa-circle-exclamation'); return; } s.points -= p; log(`${sd === 'dom' ? `granted ${subById(s, ui.sub)?.mask || 'their submissive'}` : 'claimed'} a reward for ${p} points: ${str(d.text, 100)}.`); sv(); toast('Reward given', 'fa-star'); },
        buyreward: (i) => { const r = REWARDS[+i]; if (!r) return; if (r[1] > s.points) { toast(`You need ${r[1]} points`, 'fa-circle-exclamation'); return; } s.points -= r[1]; log(`spent ${r[1]} points in the reward shop on: ${r[0].toLowerCase()}.`); sv(); toast('Reward claimed', 'fa-gift'); },
        'form:train': (d) => { const b = subById(s, ui.sub); if (b && str(d.goal)) b.training.push({ id: 'n' + id8(), goal: str(d.goal, 80), pct: 0 }); sv(); },
        trainup: (id) => { const b = subById(s, ui.sub); const t = b?.training.find((x) => x.id === id); if (t) { t.pct = Math.min(100, t.pct + 10); if (t.pct === 100) note(`${b.mask} mastered: ${t.goal}`); sv(); } },
        rmtrain: (id) => { const b = subById(s, ui.sub); if (b) b.training = b.training.filter((x) => x.id !== id); sv(); },
        'form:subafter': (d) => { const b = subById(s, ui.sub); if (b && str(d.text)) b.aftercare.push(str(d.text, 80)); sv(); },
        rmsubafter: (i) => { const b = subById(s, ui.sub); b?.aftercare.splice(+i, 1); sv(); },
        'form:dress': (d) => { const b = subById(s, ui.sub); if (!b || !str(d.outfit)) return; b.galaOutfit = str(d.outfit, 120); log(`chose what ${b.mask} will wear, with their OK: ${b.galaOutfit}.`); sv(); toast('Outfit chosen', 'fa-shirt'); },
        'form:praise': (d) => { if (!str(d.text)) return; const to = subById(s, ui.sub)?.mask || who; L.praise.unshift({ id: 'z' + id8(), text: str(d.text, 160), day: today(), to }); log(`praised ${to}: "${str(d.text, 160)}"`); sv(); toast('Praise given', 'fa-jar'); },
        warnoff: (id) => { const x = s.poachers.find((y) => y.id === id); if (!x) return; x.threat = Math.max(0, (x.threat ?? 50) - 25); addList('protect', `Warned ${x.mask} off`); log(`warned ${x.mask} to stay away from ${x.target || 'their submissive'}.`); sv(); toast('Warned off', 'fa-shield-halved'); },
        // submissive side
        'form:goal': (d) => { if (str(d.text)) { addList('goals', d.text, { pct: 0 }); sv(); } },
        goalup: (id) => { const g = L.goals.find((x) => x.id === id); if (g) { g.pct = Math.min(100, (g.pct || 0) + 10); if (g.pct === 100) log(`reached a goal their Dominant set: ${g.text}.`); sv(); } },
        goodday: () => { const st = L.streak; if (st.last === today()) { toast('Already counted today', 'fa-circle-info'); return; } st.count = st.last === today() - 1 ? (st.count || 0) + 1 : 1; st.last = today(); st.best = Math.max(st.best || 0, st.count); if (st.count % 7 === 0) log(`kept every rule for ${st.count} days in a row.`); sv(); toast(`${st.count} day${st.count === 1 ? '' : 's'} in a row`, 'fa-fire'); },
        'form:perm': (d) => { if (!str(d.text)) return; L.perms.unshift({ id: 'k' + id8(), text: str(d.text, 160), status: 'asked', day: today() }); log(`asked ${who} for permission: ${str(d.text, 160)}`); sv(); toast('Asked', 'fa-hand'); },
        permset: (a) => { const [id, v] = a.split(':'); const p = L.perms.find((x) => x.id === id); if (p) { p.status = v; sv(); } },
        rmperm: (id) => { L.perms = L.perms.filter((x) => x.id !== id); sv(); },
        'form:aftercare': (d) => { if (str(d.text)) s.aftercare.push(str(d.text, 80)); sv(); },
        rmafter: (i) => { s.aftercare.splice(+i, 1); sv(); },
        shareafter: () => { log(`told ${who} what they need for aftercare: ${s.aftercare.join(', ')}.`); toast('Shared with the story', 'fa-share'); },
        // gifts
        gift: (i) => { const g = GIFTS[+i]; const to = ui.giftTo || activeContracts(s)[0]?.with || who; if (!g) return; spend(g[1], `Gift: ${g[0]}`, 'подарок'); s.gifts.unshift({ id: 'g' + id8(), item: g[0], to, from: u, price: g[1], day: today() }); log(`sent ${to} a gift: ${g[0]}.`); sv(); toast(`Sent to ${to}`, 'fa-gift'); },
        giftto: (n) => { ui.giftTo = n; },
        'form:gotgift': (d) => { if (str(d.item)) s.gifts.unshift({ id: 'g' + id8(), item: str(d.item, 80), from: str(d.from, 40) || who, to: u, day: today() }); sv(); },
        // role extras
        extrasall: () => { L.showAllExtras = !L.showAllExtras; sv(); },
        'form:brat': (d) => { const p = Math.round(num(d.points)) || 0; if (!p) return; L.brat.points += p; L.brat.log.unshift({ text: str(d.why, 120) || (p > 0 ? 'Cheek' : 'Tamed'), pts: p, day: today() }); log(p > 0 ? `earned ${p} brat points${str(d.why) ? ` for ${str(d.why, 120)}` : ''}.` : `lost ${-p} brat points${str(d.why) ? `: ${str(d.why, 120)}` : ''}.`); sv(); },
        'form:pet': (d) => { L.pet = { name: str(d.name, 40), kind: str(d.kind, 40), treats: str(d.treats, 120), tricks: str(d.tricks, 160) }; sv(); toast('Saved', 'fa-paw'); },
        aipet: () => run('pet', async () => { try { const o = await aiJson(`Fill the pet-play profile for the Pet in ${u}'s dynamic (an adult): pet name, what kind of pet, favourite treats, tricks. Non-explicit.`, '{"name":"","kind":"kitten|puppy|bunny|fox","treats":"","tricks":""}'); L.pet = { name: str(o.name, 40), kind: str(o.kind, 40), treats: str(o.treats, 120), tricks: str(o.tricks, 160) }; sv(); toast('Filled with AI', 'fa-wand-magic-sparkles'); } catch (e) { err(e); } }),
    };
    for (const k of Object.keys(act)) if (k.startsWith('form:')) { const f = act[k]; act[k] = (...a) => { const r = f(...a); ui.pf = {}; return r; }; }
    const pf = ui.pf;
    const lai = (k, label = 'Fill with AI') => busyBtn('lai:' + k, 'lai', label, 'fa-wand-magic-sparkles', 'alt', k);
    // A list section: title, blurb, AI, items, add form. opts.check = tick each day; opts.share = share button label.
    const listBlock = (k, opts = {}) => {
        const [title, icon, blurb, ph] = LISTS[k]; const items = L[k];
        return `${h(opts.title || title)}<p class="gp-ma-sm">${esc(blurb)}</p>${lai(k)}
            ${items.map((x) => opts.check ? `<div class="gp-ma-card gp-ma-row ${x.doneDay === today() ? 'on' : ''}"><label class="gp-ma-chk gp-ma-grow"><input type="checkbox" data-do="tick" data-arg="${k}:${x.id}" ${x.doneDay === today() ? 'checked' : ''}><span><b>${esc(x.text)}</b><div class="gp-ma-sm">${x.doneDay === today() ? 'Done today' : 'Daily'}</div></span></label>${btn('rmlist', '', 'fa-xmark', 'alt', `${k}:${x.id}`)}</div>`
                : row(icon, esc(x.text), opts.dates ? esc(dateOf(x.day)) : '', btn('rmlist', '', 'fa-xmark', 'alt', `${k}:${x.id}`))).join('') || `<p class="gp-ma-sm">${opts.none || 'Nothing here yet.'}</p>`}
            ${form('list', `<input type="hidden" name="k" value="${k}"><label>Add<input name="text" maxlength="160" required placeholder="${esc(ph)}"></label>`, 'Add', 'fa-plus', 'alt')}${opts.share && items.length ? btn('sharelist', opts.share, 'fa-share', 'alt', k) : ''}`;
    };
    const rulesList = (rules) => rules.map((r) => `<div class="gp-ma-card gp-ma-row ${r.doneDay === today() ? 'on' : ''}"><label class="gp-ma-chk gp-ma-grow"><input type="checkbox" data-do="rulecheck" data-arg="${r.id}" ${r.doneDay === today() ? 'checked' : ''}><span><b>${esc(r.text)}</b><div class="gp-ma-sm">${r.doneDay === today() ? 'Done today' : 'Daily'}</div></span></label>${btn('rmrule', '', 'fa-xmark', 'alt', r.id)}</div>`).join('');
    const tasksList = (tasks) => tasks.map((x) => row(x.done ? 'fa-circle-check' : 'fa-list-check', esc(x.text), `${x.points} points${x.done ? ' · done' : ''}`, `${x.done ? '' : btn('taskdone', 'Done', 'fa-check', 'alt', x.id)}${btn('rmtask', '', 'fa-xmark', 'alt', x.id)}`)).join('');
    const statuses = new Set([...s.me.statuses, ...s.char.statuses, ...s.subs.flatMap((b) => b.statuses)]);
    const extras = EXTRAS.filter((x) => L.showAllExtras || x[3].some((y) => statuses.has(y)));

    const tabList = sd === 'dom'
        ? [['us', 'Us'], ['subs', 'My submissives'], ['care', 'Care'], ['gifts', 'Gifts'], ['extras', 'Role extras']]
        : [['us', 'Us'], ['rules', 'Rules & tasks'], ['care', 'Care'], ['gifts', 'Gifts'], ['extras', 'Role extras']];
    let t = tab('ourlife', 'us'); if (!tabList.some((x) => x[0] === t)) { t = 'us'; kit.ui.tab.ourlife = t; }
    const affirmToday = L.affirm.length ? L.affirm[today() % L.affirm.length] : null;
    let body = '';
    if (t === 'us') {
        const auto = [...s.contracts.filter((k) => k.status === 'active').map((k) => ({ text: `Signed our contract with ${k.with}`, day: k.signedDay })), ...s.subs.filter((b) => b.collared).map((b) => ({ text: `Collared ${b.mask}`, day: b.collared }))];
        const jl = L.jealousy.level || 0;
        body = `${card(`<div class="gp-ma-sm">${sd === 'dom' ? 'Dominant side' : 'submissive side'}${myContract(s) || activeContracts(s).length ? ` · with ${esc(who)}` : ''}</div><b style="font-size:18px">${esc(L.titles.mine || s.me.mask || u)}</b>${affirmToday ? `<div class="gp-ma-sm">${ic('fa-sun')} ${esc(affirmToday.text)}</div>` : ''}`)}
            ${s.me.role === 'switch' ? `${h('Switch mode')}${card(`<div class="gp-ma-sm">You’re on the ${sd === 'dom' ? 'Dominant' : 'submissive'} side right now. Flipping changes both apps.</div>${btn('flip', `Switch to the ${sd === 'dom' ? 'submissive' : 'Dominant'} side`, 'fa-arrows-rotate', 'gp-ma-big')}`)}` : ''}
            ${h('Titles and pet names')}${busyBtn('titles', 'aititles', 'Fill with AI', 'fa-wand-magic-sparkles', 'alt')}${form('titles', `<div class="gp-ma-two"><label>What ${esc(who)} calls me<input name="mine" maxlength="40" value="${esc(L.titles.mine || '')}" placeholder="${sd === 'dom' ? 'Sir, Miss' : 'Princess, pet'}"></label><label>What I call ${esc(who)}<input name="theirs" maxlength="40" value="${esc(L.titles.theirs || '')}" placeholder="${sd === 'dom' ? 'Good girl, darling' : 'Sir, Daddy, Miss'}"></label></div>`, 'Save', 'fa-signature', 'alt')}
            ${listBlock('agreement', { share: 'Go over it together' })}
            ${sd === 'sub' ? `${h('My collar')}${L.collar.kind ? card(`<b>${ic('fa-ring')} ${esc(L.collar.kind)}</b><div class="gp-ma-sm">From ${esc(L.collar.from || who)} · since ${esc(dateOf(L.collar.since))}</div>`) : '<p class="gp-ma-sm">No collar yet. The collaring ceremony is in Events → Our nights.</p>'}
                ${busyBtn('collar', 'aicollar', 'Fill from the story with AI', 'fa-wand-magic-sparkles', 'alt')}<details><summary class="gp-ma-sm">Edit</summary>${form('collar', `<label>The collar<input name="kind" maxlength="80" value="${esc(L.collar.kind || '')}" placeholder="White-gold day collar with a tiny lock"></label><div class="gp-ma-two"><label>From<input name="from" maxlength="40" value="${esc(L.collar.from || who)}"></label><label>Days ago<input name="ago" inputmode="numeric" value="${L.collar.since ? today() - L.collar.since : 0}"></label></div>`, 'Save', 'fa-ring', 'alt')}</details>` : ''}
            ${h('Daily check-in')}${busyBtn('checkin', 'aicheckin', 'Check in from the story with AI', 'fa-wand-magic-sparkles', 'alt')}${form('checkin', `<label>${sd === 'dom' ? `How is ${esc(who)} today?` : 'How am I today?'}${sel('mood', MOODS, 'good')}</label><label>Note<input name="text" maxlength="160"></label>`, 'Check in', 'fa-clipboard-check', 'alt')}
            ${L.checkins.slice(0, 6).map((x) => row('fa-circle-dot', esc((MOODS.find((m) => m[0] === x.mood) || MOODS[1])[1]), `${esc(dateOf(x.day))}${x.text ? ` · ${esc(x.text)}` : ''}`, btn('rmcheckin', '', 'fa-xmark', 'alt', x.id))).join('')}
            ${h('Jealousy meter')}${card(`<b>${jl}/100</b>${meter(jl, jl >= 60 ? '#ef4444' : jl >= 30 ? '#f59e0b' : '#3fd0c0')}${L.jealousy.note ? `<div class="gp-ma-sm">${esc(L.jealousy.note)}</div>` : ''}`)}${busyBtn('jealous', 'aijealous', 'Read it from the story with AI', 'fa-wand-magic-sparkles', 'alt')}
            ${form('jealous', `<label>How jealous am I? (0-100)<input name="level" type="range" min="0" max="100" step="5" value="${jl}"></label><label>Why<input name="note" maxlength="160" value="${esc(L.jealousy.note || '')}"></label>`, 'Save', 'fa-heart-crack', 'alt')}
            ${h('Milestones')}${auto.map((x) => row('fa-flag-checkered', esc(x.text), esc(dateOf(x.day)))).join('')}${listBlock('milestones', { dates: true, none: 'Add your own, or fill them from the story.' }).replace(/^<div class="gp-ma-h">[^<]*<\/div>/, '')}
            ${listBlock('affirm')}${affirmToday ? btn('sendaffirm', sd === 'dom' ? 'Send today’s to them' : 'Say today’s to myself', 'fa-paper-plane', 'alt', affirmToday.id) : ''}`;
    } else if (t === 'subs') {
        const b = subById(s, ui.sub);
        if (b) {
            const con = activeContracts(s).find((k) => k.subId === b.id), rules = s.rules.filter((r) => r.subId === b.id), tasks = s.tasks.filter((x) => x.subId === b.id), priv = L.priv[b.id] || [];
            body = `${btn('subback', 'All submissives', 'fa-arrow-left', 'alt')}
                ${card(`<b style="font-size:18px">${esc(b.mask)}</b><div class="gp-ma-sm">${esc(b.statuses.join(', ') || 'submissive')}${con ? ` · contract: ${con.endDay - today()} days left` : ' · no contract yet'}${b.mood ? ` · mood: ${esc(b.mood)}` : ''}</div>${b.hard.length ? `<div class="gp-ma-sm" style="color:#ef4444">Hard limits: ${esc(b.hard.join(', '))}</div>` : ''}${b.soft.length ? `<div class="gp-ma-sm" style="color:#f59e0b">Soft limits: ${esc(b.soft.join(', '))}</div>` : ''}<div class="gp-ma-sm">Safeword: ${esc(b.safeword || 'Red')}</div>`)}
                ${h('Submissive profile')}${ai('subprofile')}${form('subprofile', `<div class="gp-ma-two"><label>Mask name<input name="mask" maxlength="40" value="${esc(b.mask)}"></label><label>Safeword<input name="safeword" maxlength="30" value="${esc(b.safeword || '')}"></label></div>
                    <label>Statuses<input name="statuses" value="${esc(b.statuses.join(', '))}" placeholder="${esc(SUB_STATUSES.slice(5, 9).join(', '))}"></label><label>Hard limits<input name="hard" value="${esc(b.hard.join(', '))}" placeholder="comma separated"></label><label>Soft limits<input name="soft" value="${esc(b.soft.join(', '))}"></label><label>Mood<input name="mood" maxlength="60" value="${esc(b.mood || '')}"></label>`, 'Save profile', 'fa-check', 'alt')}
                ${h('Privileges')}${priv.map((p) => row(p.on ? 'fa-unlock' : 'fa-lock', esc(p.text), p.on ? 'Granted' : 'Taken away', `${btn('privtoggle', p.on ? 'Take away' : 'Give back', '', 'alt', p.id)}${btn('rmpriv', '', 'fa-xmark', 'alt', p.id)}`)).join('') || '<p class="gp-ma-sm">No privileges yet.</p>'}${form('priv', '<label>New privilege<input name="text" maxlength="100" required placeholder="Can stay up past midnight on Fridays"></label>', 'Grant', 'fa-plus', 'alt')}
                ${h('Perks catalogue')}${PERKS.map(([n, p], i) => row('fa-star', esc(n), p ? esc(money(p)) : 'Free', btn('perk', 'Grant', 'fa-gift', 'alt', String(i)))).join('')}
                ${h('House rules')}${ai('rules')}${rulesList(rules)}${form('rule', '<label>New rule or ritual<input name="text" maxlength="120" required placeholder="Good-morning text before 9"></label>', 'Add rule', 'fa-plus', 'alt')}
                ${h(`Tasks and rewards · ${s.points} points`)}${ai('tasks')}${tasksList(tasks)}${form('task', '<div class="gp-ma-two"><label>Task<input name="text" maxlength="120" required></label><label>Points<input name="points" inputmode="numeric" value="10"></label></div>', 'Give task', 'fa-plus', 'alt')}
                ${s.points ? ai('reward', 'Suggest a reward with AI') + form('reward', `<div class="gp-ma-two"><label>Reward<input name="text" maxlength="100" required placeholder="A day at the Spa" value="${esc(pf.reward?.text || '')}"></label><label>Points<input name="points" inputmode="numeric" value="${esc(String(pf.reward?.points || 50))}"></label></div>`, 'Grant reward', 'fa-star', 'alt') : ''}
                ${h('Training progress')}${ai('training')}${b.training.map((x) => `<div class="gp-ma-card"><div class="gp-ma-row"><b class="gp-ma-grow">${esc(x.goal)}</b>${btn('trainup', '+10%', 'fa-arrow-up', 'alt', x.id, x.pct >= 100)}${btn('rmtrain', '', 'fa-xmark', 'alt', x.id)}</div>${meter(x.pct)}</div>`).join('')}${form('train', '<label>Working on<input name="goal" maxlength="80" required placeholder="Posture, protocol, patience"></label>', 'Add goal', 'fa-plus', 'alt')}
                ${h('Aftercare plan')}${ai('subafter')}${b.aftercare.map((x, i) => row('fa-heart', esc(x), '', btn('rmsubafter', '', 'fa-xmark', 'alt', String(i)))).join('')}${form('subafter', '<label>What they need after a scene<input name="text" maxlength="80" required placeholder="Water, a blanket, quiet praise"></label>', 'Add', 'fa-plus', 'alt')}
                ${h('Dress your submissive')}${ai('dress')}${b.galaOutfit ? `<div class="gp-ma-sm">Chosen: ${esc(b.galaOutfit)}</div>` : ''}${form('dress', `<label>What they'll wear (with their OK)<input name="outfit" maxlength="120" required placeholder="Emerald silk gown, silver mask" value="${esc(pf.dress || '')}"></label>`, 'Choose outfit', 'fa-shirt', 'alt')}
                ${h('Praise')}${form('praise', '<label>Tell them<input name="text" maxlength="160" required placeholder="You were perfect tonight"></label>', 'Give praise', 'fa-jar', 'alt')}
                ${h('Remove')}${btn('rmsub', ui.sure === 'rmsub:' + b.id ? 'Tap again to remove' : 'Remove from my list', 'fa-trash', 'alt', b.id)}`;
        } else {
            body = `${h('My submissives')}${ai('subs', 'Fill my submissives with AI')}${s.subs.length ? s.subs.map((x) => { const k = activeContracts(s).find((y) => y.subId === x.id); return row('fa-user', esc(x.mask), `${esc(x.statuses.join(', ') || 'submissive')} · ${k ? `${k.endDay - today()} days left` : 'no contract'}${x.mood ? ` · ${esc(x.mood)}` : ''}`, btn('opensub', 'Open', 'fa-chevron-right', 'alt', x.id)); }).join('') : empty('fa-user', 'No submissives yet', 'Sign a contract in Dom Dungeon, or add someone here.')}
                ${form('addsub', '<label>Add a submissive (mask name)<input name="mask" maxlength="40" required></label>', 'Add', 'fa-plus', 'alt')}`;
        }
    } else if (t === 'rules') {
        const rules = s.rules.filter((r) => !r.subId), tasks = s.tasks.filter((x) => !x.subId), st = L.streak, allDone = rules.length && rules.every((r) => r.doneDay === today());
        body = `${h('Rules and rituals')}${ai('rules')}${rulesList(rules) || '<p class="gp-ma-sm">No rules yet. Rules your Dominant sets in the story appear here.</p>'}${form('rule', '<label>Add a rule<input name="text" maxlength="120" required></label>', 'Add', 'fa-plus', 'alt')}
            ${h('Good-sub streak')}${card(`<div style="text-align:center"><b style="font-size:28px;color:#f59e0b">${ic('fa-fire')} ${st.last >= today() - 1 ? st.count || 0 : 0}</b><div class="gp-ma-sm">days in a row · best ${st.best || 0}</div></div>${btn('goodday', st.last === today() ? 'Counted today' : allDone ? 'Every rule done: count today' : 'I was good today', 'fa-check', st.last === today() ? 'alt' : '', '', st.last === today())}`)}
            ${h(`Tasks and rewards · ${s.points} points`)}${ai('tasks')}${tasksList(tasks) || '<p class="gp-ma-sm">No tasks right now.</p>'}${form('task', '<div class="gp-ma-two"><label>Task<input name="text" maxlength="120" required></label><label>Points<input name="points" inputmode="numeric" value="10"></label></div>', 'Add', 'fa-plus', 'alt')}
            ${h('Reward shop')}<p class="gp-ma-sm">Spend the points you’ve earned.</p>${REWARDS.map(([n, p], i) => row('fa-gift', esc(n), `${p} points`, btn('buyreward', 'Claim', 'fa-star', p > s.points ? 'alt' : '', String(i), p > s.points))).join('')}
            ${s.points ? ai('reward', 'Suggest a reward with AI') + form('reward', `<div class="gp-ma-two"><label>Ask for a reward<input name="text" maxlength="100" required placeholder="Pick the restaurant" value="${esc(pf.reward?.text || '')}"></label><label>Points<input name="points" inputmode="numeric" value="${esc(String(pf.reward?.points || 30))}"></label></div>`, 'Claim reward', 'fa-star', 'alt') : ''}
            ${h('Goals they set me')}${lai('goals')}${L.goals.map((g) => `<div class="gp-ma-card"><div class="gp-ma-row"><b class="gp-ma-grow">${esc(g.text)}</b>${btn('goalup', '+10%', 'fa-arrow-up', 'alt', g.id, (g.pct || 0) >= 100)}${btn('rmlist', '', 'fa-xmark', 'alt', 'goals:' + g.id)}</div>${meter(g.pct || 0)}</div>`).join('') || '<p class="gp-ma-sm">No goals yet.</p>'}${form('goal', '<label>New goal<input name="text" maxlength="160" required placeholder="Walk every morning"></label>', 'Add', 'fa-plus', 'alt')}
            ${h('Permission requests')}${form('perm', `<label>Ask ${esc(who)}<input name="text" maxlength="160" required placeholder="May I go out with my friends on Saturday?"></label>`, 'Ask', 'fa-hand', 'alt')}
            ${L.perms.map((p) => row(p.status === 'granted' ? 'fa-circle-check' : p.status === 'denied' ? 'fa-circle-xmark' : 'fa-hourglass-half', esc(p.text), `${esc(dateOf(p.day))} · ${p.status === 'asked' ? 'waiting' : p.status}`, `${p.status === 'asked' ? btn('permset', '', 'fa-check', 'alt', p.id + ':granted') + btn('permset', '', 'fa-ban', 'alt', p.id + ':denied') : ''}${btn('rmperm', '', 'fa-xmark', 'alt', p.id)}`)).join('')}
            ${listBlock('notes', { dates: true, none: 'Notes from the story show up here.' })}`;
    } else if (t === 'care') {
        body = sd === 'dom'
            ? `${listBlock('care', { check: true })}
                ${h('Protect your submissive')}${s.poachers.length ? s.poachers.map((x) => row('fa-user-secret', esc(x.mask), `${x.target ? `After ${esc(x.target)} · ` : ''}threat ${x.threat ?? 50}`, btn('warnoff', 'Warn off', 'fa-shield-halved', 'alt', x.id))).join('') : '<p class="gp-ma-sm">No poachers on your watchlist (Dom Dungeon → Market).</p>'}
                ${listBlock('protect', { dates: true }).replace(/^<div class="gp-ma-h">[^<]*<\/div>/, '')}
                ${h('Praise given')}${L.praise.filter((p) => p.to).slice(0, 8).map((p) => row('fa-jar', esc(p.text), `To ${esc(p.to)} · ${esc(dateOf(p.day))}`)).join('') || '<p class="gp-ma-sm">Give praise from a submissive’s page.</p>'}${form('praise', `<label>Praise ${esc(who)}<input name="text" maxlength="160" required></label>`, 'Give praise', 'fa-jar', 'alt')}`
            : `${h('Aftercare requests')}${ai('aftercare')}${s.aftercare.map((x, i) => row('fa-heart', esc(x), '', btn('rmafter', '', 'fa-xmark', 'alt', String(i)))).join('')}
                ${form('aftercare', '<label>What I need after a scene<input name="text" maxlength="80" required placeholder="A blanket, water, to be held"></label>', 'Add', 'fa-plus', 'alt')}${s.aftercare.length ? btn('shareafter', 'Tell my Dominant', 'fa-share', 'alt') : ''}
                ${card(`<div style="text-align:center"><div style="font-size:30px">${ic('fa-jar')}</div><b>${L.praise.filter((p) => !p.to).length} in the jar</b></div>`)}${listBlock('praise', { dates: true })}`;
    } else if (t === 'gifts') {
        const recips = activeContracts(s);
        body = sd === 'dom'
            ? `${h('Gift shop')}${recips.length > 1 ? `<div class="gp-ma-btns">${recips.map((k) => btn('giftto', esc(k.with), 'fa-user', (ui.giftTo || recips[0].with) === k.with ? '' : 'alt', k.with)).join('')}</div>` : ''}${GIFTS.map(([n, p], i) => row('fa-gem', esc(n), esc(money(p)), btn('gift', 'Send', 'fa-gift', 'alt', String(i)))).join('')}
                ${h('Gifts given')}${s.gifts.filter((g) => g.from === u).slice(0, 10).map((g) => row('fa-gift', esc(g.item), `To ${esc(g.to)} · ${esc(dateOf(g.day))}`)).join('') || '<p class="gp-ma-sm">Nothing yet.</p>'}
                ${listBlock('spoil', { share: 'Plan a spoiling' })}`
            : `${h('Gifts received')}${ai('gifts', 'Fill from the story with AI')}${s.gifts.filter((g) => g.to === u).map((g) => row('fa-gift', esc(g.item), `From ${esc(g.from)} · ${esc(dateOf(g.day))}`)).join('') || '<p class="gp-ma-sm">Gifts from the story appear here.</p>'}
                ${form('gotgift', '<div class="gp-ma-two"><label>Gift<input name="item" maxlength="80" required></label><label>From<input name="from" maxlength="40"></label></div>', 'Add gift', 'fa-plus', 'alt')}
                ${listBlock('spoil', { title: 'Spoil list', share: 'Drop a hint' })}`;
    } else {
        const on = new Set(extras.map((x) => x[0]));
        body = `${card(`<div class="gp-ma-sm">${ic('fa-circle-info')} These show up for the statuses you, ${esc(c)} or your submissives have (set them in Dom Dungeon). Every character is an adult.</div><label class="gp-ma-chk"><input type="checkbox" data-do="extrasall" ${L.showAllExtras ? 'checked' : ''}><span>Show every role extra</span></label>`)}
            ${!extras.length ? empty('fa-masks-theater', 'No role extras yet', `Statuses like ${EXTRAS.map((x) => x[3][0]).join(', ')} bring their own pages here.`) : ''}
            ${on.has('rope') ? listBlock('rope', { dates: true }) : ''}
            ${on.has('brat') ? `${h('Brat points')}${card(`<div style="text-align:center"><b style="font-size:28px;color:#e0569a">${L.brat.points}</b><div class="gp-ma-sm">brat points</div></div>`)}${form('brat', '<div class="gp-ma-two"><label>Points (+ or -)<input name="points" inputmode="numeric" value="5"></label><label>For<input name="why" maxlength="120" placeholder="Rolled their eyes"></label></div>', 'Log it', 'fa-face-grin-tongue', 'alt')}${L.brat.log.slice(0, 6).map((x) => `<div class="gp-ma-sm">• ${x.pts > 0 ? '+' : ''}${x.pts} · ${esc(x.text)} · ${esc(dateOf(x.day))}</div>`).join('')}` : ''}
            ${on.has('comfort') ? listBlock('comfort', { share: 'Ask for it' }) : ''}
            ${on.has('service') ? listBlock('service', { check: true }) : ''}
            ${on.has('caregiver') ? listBlock('caregiver', { check: true }) : ''}
            ${on.has('pet') ? `${h('Pet profile')}${busyBtn('pet', 'aipet', 'Fill with AI', 'fa-wand-magic-sparkles', 'alt')}${form('pet', `<div class="gp-ma-two"><label>Pet name<input name="name" maxlength="40" value="${esc(L.pet.name || '')}"></label><label>Kind of pet<input name="kind" maxlength="40" value="${esc(L.pet.kind || '')}" placeholder="Kitten"></label></div><label>Favourite treats<input name="treats" maxlength="120" value="${esc(L.pet.treats || '')}"></label><label>Tricks<input name="tricks" maxlength="160" value="${esc(L.pet.tricks || '')}"></label>`, 'Save', 'fa-paw', 'alt')}` : ''}`;
    }
    return { title: 'Our Life', tabs: tabs('ourlife', tabList), act, body: `<div class="gp-dd">${body}</div>` };
}
