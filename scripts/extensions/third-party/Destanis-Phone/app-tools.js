// A small ⋯ button on every app screen: Fill with AI (where the app has it) and Clear all.
// Clear all wipes what the phone saved for that app in this chat. Things the story itself
// established (texts, story news) come from the chat and stay.
import { getMeta, saveMeta } from './state.js';
import { PHONE, MORE_APPS } from './more-list.js';
import { openPhoneSheet, closePhoneSheet } from './phone-modal.js';
import { appFill } from './app-fills.js';

// Paths into the chat's phone record. "a.b" empties a.b ([] stays [], {} stays {}, else null);
// "a.b=value" sets it (JSON). Missing parents are skipped.
const BANK = ['bank.transactions', 'bank.recurring', 'bank.loans', 'bank.accounts', 'bank.sharedBills', 'bank.syncQueue', 'bank.txKeys', 'bank.balance=0'];
const SHARED = {
    tw: ['social.tweets'], ig: ['social.igPosts', 'social.stories'], of: ['social.ofPosts'], chans: ['channels.list', 'channels.mine=null'],
    discord: ['discord.servers'], twitch: ['twitch'], tinder: ['tinder'], bank: BANK, shop: ['shop.orders', 'shop.cats', 'shop.favStores', 'shop.searchQueries'],
    casino: ['casino'], notes: ['notes'], calendar: ['plans'], phone: ['calls.history'], contacts: ['contacts'],
};
const D = {
    music: ['destani.playlists', 'destani.playing=null'], obgyn: ['destani.ob'], snap: ['destani.snap'], door: ['destani.door'], tarot: ['destani.tarot'],
    couple: ['destani.couple'], wedding: ['destani.wed'], netflix: ['destani.nf'], findmy: ['destani.located', 'destani.sharing'], camera: ['destani.photos'],
    weather: ['destani.weather=null'], health: ['destani.moods'], cash: ['destani.cashTx'], stocks: ['destani.holdings'], bets: ['destani.bets'],
    gigs: ['destani.gigList', 'destani.gig=null', 'destani.gigDone'], burner: ['destani.burner'], snoop: ['destani.dossiers'], horoscope: ['destani.sign=""', 'destani.readings'],
    tod: ['destani.tod'], pet: ['destani.pet=null'], cryptids: ['destani.sightings'], dreams: ['destani.dreams'], exfiles: ['destani.exes'], scratch: ['destani.tickets'],
    closet: ['destani.closet', 'destani.outfits', 'destani.looks', 'destani.outfit=null', 'destani.closetSeeded=true'],
    food: [(m) => byMode(m, true)], stores: [(m) => byMode(m, false)],
};
const WIZ = {
    closet: ['wizcloset.items', 'wizcloset.saved', 'wizcloset.looks', 'wizcloset.outfit=null'], house: ['hogwarts.chat', 'hogwarts.gossip'], invites: ['hogwarts.answers'], timetable: ['hogwarts.timetable', 'hogwarts.homeworkDone'],
    sorting: ['hogwarts.quiz=null'], clubs: ['hogwarts.clubs', 'hogwarts.myClubs', 'hogwarts.clubTrips'], hogsmeade: ['hogwarts.plan=null'], dances: ['hogwarts.asks', 'hogwarts.outfits'],
    letters: ['hogwarts.sentLetters', 'hogwarts.guesses'], patronus: ['hogwarts.world.memory=""'], greenhouse: ['hogwarts.world.care', 'hogwarts.world.garden'],
    divination: ['hogwarts.world.readings', 'hogwarts.world.fulfilled'], creatures: ['hogwarts.world.petCare'], frogcards: ['hogwarts.world.cards', 'hogwarts.world.opened=0', 'hogwarts.world.sold', 'hogwarts.world.trades'],
    quidditch: ['hogwarts.world.team', 'wizworld.bets'], ministry: ['hogwarts.world.read'], wand: ['hogwarts.world.wand'],
    career: ['wizworld.job', 'wizworld.taskDone', 'wizworld.requests'], cases: ['wizworld.caseNotes', 'wizworld.accused'], mungos: ['wizworld.appointments', 'wizworld.treated'],
    floo: ['wizworld.flooBook', 'wizworld.floos'], dwelling: ['wizworld.home', 'wizworld.rooms', 'wizworld.wards', 'wizworld.chores'], portkey: ['wizworld.trips'],
    knockturn: [(m) => { if (Array.isArray(m.shop?.orders)) m.shop.orders = m.shop.orders.filter((o) => o.cat !== 'da_knockturn'); }],
    witchweekly: ['wizworld.issue=null', 'wizworld.advice', 'wizworld.quiz'], leaky: ['wizworld.orders', 'wizworld.room=null', 'wizworld.board=null'], duelling: ['wizworld.challenges'],
};
const SKIP = new Set(['home', 'settings', 'appstore', 'appearance', 'lock', 'list', 'thread', 'events', 'browser', 'maps', 'voicemail']);
function byMode(m, food) {
    const g = m.destani; if (!g) return;
    for (const k of ['searches', 'cart', 'orders', 'favStores']) if (Array.isArray(g[k])) g[k] = g[k].filter((x) => (x.mode === 'food') !== food);
}
export function clearSpec(id) {
    if (MORE_APPS.includes(id)) return [`more.${id}`];
    return (PHONE === 'D' ? D[id] : WIZ[id]) || SHARED[id] || null;
}
export function clearApp(id) {
    const spec = clearSpec(id); if (!spec) return false;
    const m = getMeta();
    for (const p of spec) {
        if (typeof p === 'function') { p(m); continue; }
        const [path, raw] = p.split('=');
        const keys = path.split('.'); const last = keys.pop();
        let o = m; for (const k of keys) { o = o?.[k]; if (!o || typeof o !== 'object') break; }
        if (!o || typeof o !== 'object') continue;
        if (raw !== undefined) o[last] = JSON.parse(raw);
        else if (Array.isArray(o[last])) o[last] = [];
        else if (o[last] && typeof o[last] === 'object') o[last] = {};
        else if (last in o) o[last] = null;
    }
    saveMeta();
    return true;
}

export function addAppTools(screen, id, api) {
    if (!screen || SKIP.has(id)) return;
    const fill = appFill(id), clear = clearSpec(id);
    if (!fill && !clear) return;
    screen.querySelector('.gp-app-tools')?.remove();
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'gp-app-tools'; b.setAttribute('aria-label', 'App options');
    b.innerHTML = '<i class="fa-solid fa-ellipsis" aria-hidden="true"></i>';
    b.style.cssText = 'position:absolute;right:10px;bottom:26px;z-index:40;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(20,16,30,.55);color:#fff;font-size:16px;display:grid;place-items:center;backdrop-filter:blur(6px);opacity:.8;cursor:pointer';
    if (getComputedStyle(screen).position === 'static') screen.style.position = 'relative';
    screen.appendChild(b);
    b.onclick = () => {
        const shade = openPhoneSheet(screen, 'App options', `<div class="gp-group-composer gp-fillapps">
            ${fill ? `<button type="button" class="gp-save-preset gp-primary" data-tool="fill"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> Fill with AI: ${fill[1]}</button><p class="gp-fillapps-note">Adds to what’s there, from your persona, the character card and the story.</p>` : ''}
            ${clear ? `<button type="button" class="gp-save-preset" data-tool="clear"><i class="fa-solid fa-trash" aria-hidden="true"></i> Clear all</button><p class="gp-fillapps-note">Empties what the phone saved in this app for this chat. Things the story itself set up can come back from the chat.</p>` : ''}
            <p data-status role="status"></p></div>`);
        const status = () => shade.querySelector('[data-status]');
        shade.querySelector('[data-tool="fill"]')?.addEventListener('click', async (e) => {
            const btn = e.currentTarget; if (btn.disabled) return;
            btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Filling…';
            try { const msg = await fill[3](); closePhoneSheet(shade); api.toast?.(msg, fill[2]); api.changed?.(); }
            catch (err) { status().textContent = err.message || 'Something went wrong. Try again.'; btn.disabled = false; btn.textContent = 'Try again'; }
        });
        shade.querySelector('[data-tool="clear"]')?.addEventListener('click', (e) => {
            const btn = e.currentTarget;
            if (btn.dataset.sure !== '1') { btn.dataset.sure = '1'; btn.innerHTML = '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Tap again to clear everything'; return; }
            clearApp(id); closePhoneSheet(shade); api.toast?.('Cleared', 'fa-trash'); api.changed?.();
        });
    };
}
