// Invites: invitations people send you in the story (parties, dinners, dates, galas). Accept or decline and the story follows.
// The story sends them with <!--tel:invite:{"from":"","event":"","when":"","where":"","dress":"","text":""}-->.
import { store, save, log, str, userName, charName, ask, context, storyTime, has } from './more-apps.js';
import { kit } from './more-apps-ui.js';

const id8 = () => Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 6);
export function invites() { const s = store('invites'); s.items = Array.isArray(s.items) ? s.items.slice(0, 60) : []; s.seen = s.seen && typeof s.seen === 'object' ? s.seen : {}; return s; }
function add(s, j) {
    const event = str(j.event || j.what, 80); if (!event) return null;
    const it = { id: 'i' + id8(), from: str(j.from || charName() || 'Someone', 40), event, when: str(j.when, 60), where: str(j.where, 80), dress: str(j.dress, 80), text: str(j.text, 300), club: !!j.club, status: 'pending', at: storyTime().getTime() };
    s.items.unshift(it); return it;
}
/** Read new invitations from the story. */
export function invitesSync() {
    if (!has('invites')) return 0;
    const s = invites(); let chat = []; try { chat = SillyTavern.getContext().chat || []; } catch { return 0; }
    const re = /<!--\s*tel:invite:(\{[\s\S]*?\})\s*-->/gi; let n = 0;
    for (let i = Math.max(0, chat.length - 60); i < chat.length; i++) {
        const m = chat[i]; if (!m || m.is_user || !/tel:invite:/i.test(m.mes || '')) continue;
        re.lastIndex = 0; let hit;
        while ((hit = re.exec(m.mes)) !== null) {
            const key = `${i}:${hit.index}:${hit[1].length}`; if (s.seen[key]) continue; s.seen[key] = 1;
            try { if (add(s, JSON.parse(hit[1]))) n++; } catch { /* bad tag */ }
        }
    }
    if (n) save();
    return n;
}
export const invitesLine = () => `INVITES: when someone formally invites ${userName()} to something (a party, dinner, date, gala, trip), add <!--tel:invite:{"from":"Name","event":"what","when":"","where":"","dress":"dress code or empty","text":"their message"}--> at the end of the reply.`;
let tabNow = 'pending';
export function screen() {
    const { esc, ic, btn, busyBtn, empty, tabs, tab, toast, run } = kit;
    const s = invites(); invitesSync(); tabNow = tab('invites', 'pending');
    const act = {
        yes: (id) => { const it = s.items.find((x) => x.id === id); if (!it) return; it.status = 'accepted'; save(); log(`accepted ${it.from}'s invitation to ${it.event}${it.when ? ` (${it.when})` : ''}.`); toast('Accepted', 'fa-check'); },
        no: (id) => { const it = s.items.find((x) => x.id === id); if (!it) return; it.status = 'declined'; save(); log(`politely declined ${it.from}'s invitation to ${it.event}.`); toast('Declined', 'fa-xmark'); },
        maybe: (id) => { const it = s.items.find((x) => x.id === id); if (!it) return; it.status = 'maybe'; save(); log(`told ${it.from} "maybe" about ${it.event}.`); },
        rm: (id) => { s.items = s.items.filter((x) => x.id !== id); save(); },
        'form:send': (f) => { const who = str(f.who, 40), event = str(f.event, 80); if (!who || !event) return; s.items.unshift({ id: 'i' + id8(), from: userName(), to: who, event, when: str(f.when, 60), where: str(f.where, 80), dress: '', text: str(f.text, 300), status: 'sent', at: storyTime().getTime() }); save(); log(`invited ${who} to ${event}${f.when ? ` (${str(f.when, 60)})` : ''}${f.where ? ` at ${str(f.where, 80)}` : ''}.`); toast(`Invite sent to ${who}`, 'fa-paper-plane'); },
        fill: () => run('fill', async () => {
            const o = await ask(`${context('Invites', 12)}
List 3-5 invitations ${userName()} could plausibly have received, fitting the story (from people in it: parties, dinners, dates, events, trips). Return JSON only: {"items":[{"from":"","event":"","when":"","where":"","dress":"","text":"their short message"}]}`, 900);
            let n = 0; for (const x of Array.isArray(o?.items) ? o.items.slice(0, 5) : []) { if (!s.items.some((y) => y.event.toLowerCase() === str(x?.event || '').toLowerCase()) && add(s, x || {})) n++; }
            save(); toast(n ? `${n} invitations added` : 'Nothing new from the story', 'fa-envelope-open-text');
        }),
    };
    const counts = { pending: s.items.filter((x) => x.status === 'pending').length };
    const card = (it) => `<div class="gp-ma-card"><div class="gp-ma-row"><span class="gp-ma-dot">${ic(it.status === 'sent' ? 'fa-paper-plane' : it.club ? 'fa-mask' : 'fa-envelope-open-text')}</span><div class="gp-ma-grow"><div class="gp-ma-sm">${it.status === 'sent' ? `You invited ${esc(it.to)}` : `${esc(it.from)} invites you to`}</div><b>${esc(it.event)}</b>
        <div class="gp-ma-sm">${esc([it.when, it.where].filter(Boolean).join(' · '))}</div>${it.dress ? `<div class="gp-ma-sm">Dress: ${esc(it.dress)}</div>` : ''}</div>${btn('rm', '', 'fa-xmark', 'alt gp-ma-x', it.id)}</div>
        ${it.text ? `<p>“${esc(it.text)}”</p>` : ''}
        ${it.status === 'pending' || it.status === 'maybe' ? `<div class="gp-ma-btns">${btn('yes', 'Accept', 'fa-check', '', it.id)}${btn('maybe', 'Maybe', 'fa-question', 'alt', it.id)}${btn('no', 'Decline', 'fa-xmark', 'alt', it.id)}</div>` : it.status === 'sent' ? '' : `<div class="gp-ma-sm">${it.status === 'accepted' ? 'You’re going' : 'You declined'}</div>`}</div>`;
    const list = tabNow === 'pending' ? s.items.filter((x) => x.status === 'pending' || x.status === 'maybe') : tabNow === 'going' ? s.items.filter((x) => x.status === 'accepted') : tabNow === 'sent' ? s.items.filter((x) => x.status === 'sent') : s.items.filter((x) => x.status === 'declined');
    const body = tabNow === 'new' ? `<form class="gp-ma-form" data-form="send"><label>Invite who<input name="who" required maxlength="40" value="${esc(charName())}"></label><label>To what<input name="event" required maxlength="80" placeholder="Dinner, a party, a movie night…"></label><div class="gp-ma-two"><label>When<input name="when" maxlength="60"></label><label>Where<input name="where" maxlength="80"></label></div><label>Message<textarea name="text" maxlength="300" rows="3"></textarea></label><button class="gp-ma-btn" type="submit">${ic('fa-paper-plane')} Send invite</button></form>`
        : `${tabNow === 'pending' ? busyBtn('fill', 'fill', 'Fill with AI', 'fa-wand-magic-sparkles') : ''}${list.length ? list.map(card).join('') : empty('fa-envelope-open-text', tabNow === 'pending' ? 'No invitations waiting' : 'Nothing here yet', tabNow === 'pending' ? 'When someone invites you to something in the story, it shows up here.' : '')}`;
    return { title: 'Invites', tabs: tabs('invites', [['pending', `Waiting${counts.pending ? ` (${counts.pending})` : ''}`], ['going', 'Going'], ['sent', 'Sent'], ['declined', 'Declined'], ['new', 'Invite someone']]), act, body };
}
