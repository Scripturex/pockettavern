// Combined apps: one icon on the home screen, with a tab strip across the top to switch between the apps inside.
// No imports, so phone-apps.js can load it first. A combined app appears only when at least two of its apps exist on this phone.
// [id, name, icon, colour, description, member app ids]
export const HUB_DEFS = [
    ['shophub', 'Shop', 'fa-bag-shopping', '#e0569a', 'Amazon, DoorDash, Stores, Groceries and your Wishlist', ['shop', 'food', 'stores', 'pantry', 'wishlist', 'recurring']],
    ['vanity', 'Vanity', 'fa-gem', '#cf5aa9', 'Your closet, makeup and hair', ['closet', 'glam', 'dungeonwear']],
    ['crystal', 'Crystal Ball', 'fa-hat-wizard', '#6d28d9', 'Tarot, horoscope and dreams', ['tarot', 'horoscope', 'dreams']],
    ['bankhub', 'Bank', 'fa-wallet', '#70a2cd', 'Accounts and charity pledges', ['bank', 'pledges']],
    ['calhub', 'Calendar', 'fa-calendar-days', '#cc8293', 'Plans, their schedule and contract dates', ['calendar', 'schedule']],
    ['eventhub', 'Events', 'fa-wand-magic-sparkles', '#ae8acb', 'Story events and your nights together', ['events', 'nights']],
    ['theirhub', 'Their Phone', 'fa-mobile-screen-button', '#30343b', 'Peek at their phone and look anyone up', ['theirphone', 'snoop']],
];
// Tab labels inside a combined app.
export const HUB_LABELS = { pledges: 'Pledges', schedule: 'Their schedule', nights: 'Our nights', dungeonwear: 'Dungeon', bank: 'Bank', calendar: 'Calendar', events: 'Events', shop: 'Amazon', food: 'DoorDash', stores: 'Stores', pantry: 'Groceries', wishlist: 'Wishlist', recurring: 'Recurring', closet: 'Closet', glam: 'Glam', tarot: 'Tarot', horoscope: 'Horoscope', dreams: 'Dreams', theirphone: 'Their Phone', snoop: 'Snoop' };
/** Given the app ids on this phone, the combined apps that apply: [{id,name,icon,color,description,members}] */
export function activeHubs(ids) {
    const have = new Set(ids);
    return HUB_DEFS.map(([id, name, icon, color, description, members]) => ({ id, name, icon, color, description, members: members.filter((m) => have.has(m)) })).filter((h) => h.members.length >= 2);
}
function hubCss() {
    if (typeof document === 'undefined' || document.getElementById('gp-hub-css')) return;
    const st = document.createElement('style'); st.id = 'gp-hub-css';
    st.textContent = `.gp-hubtabs{display:flex;gap:6px;overflow-x:auto;padding:6px 10px;margin:0;background:rgba(0,0,0,.55);backdrop-filter:blur(8px);scrollbar-width:none;position:relative;z-index:6;flex:none}
.gp-hubtabs::-webkit-scrollbar{display:none}
.gp-hubtabs~.gp-ma{top:44px!important;bottom:0!important;height:auto!important}
.gp-hubtabs b{flex:none;align-self:center;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:rgba(255,255,255,.65);margin-right:2px}
.gp-hubtabs button{flex:none;min-height:32px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:#fff;font-family:inherit;font-size:12.5px;font-weight:600;line-height:1;cursor:pointer}
.gp-hubtabs button[aria-current=page]{background:var(--hub,#e0569a);border-color:transparent}
#gp-phone .gp-app-bankhub{background:linear-gradient(140deg,#a5c8e6,#3f73a3);color:#fff}#gp-phone .gp-app-calhub{background:linear-gradient(140deg,#f2b8c6,#b0566d);color:#fff}#gp-phone .gp-app-eventhub{background:linear-gradient(140deg,#d7c2ea,#7f57a8);color:#fff}
#gp-phone .gp-app-shophub{background:linear-gradient(140deg,#f9a8d4,#db2777);color:#fff}#gp-phone .gp-app-vanity{background:linear-gradient(140deg,#fbcfe8,#a21caf);color:#fff}#gp-phone .gp-app-crystal{background:radial-gradient(circle at 35% 30%,#c4b5fd,#4c1d95 70%);color:#fde68a}#gp-phone .gp-app-theirhub{background:linear-gradient(140deg,#4b5563,#111827);color:#fff}`;
    document.head.appendChild(st);
}
try { hubCss(); } catch { /* no document yet */ }
// Screens that belong to an app's own sub-pages (so the strip shows there too).
const SUB = { shopcat: 'shop', shoporders: 'shop', ordchat: 'shop', banktx: 'bank', bankloan: 'bank', bankmortgage: 'bank', bankrec: 'bank', socialhub: 'events', storyevent: 'events', storyresult: 'events', socialjournal: 'events' };
// Apps whose first screen has another name.
const GO = { events: 'socialhub' };
let last = {};
try { last = JSON.parse(localStorage.getItem('gp-hub-last') || '{}') || {}; } catch { last = {}; }
/** The member screen to open when a combined app's icon is tapped. */
export function hubTarget(hub) { const m = hub.members.includes(last[hub.id]) ? last[hub.id] : hub.members[0]; return GO[m] || m; }
/** After a screen renders: if it belongs to a combined app, add the tab strip at the top. */
export function decorateHub(screen, screenName, hubs, open) {
    const app = SUB[screenName] || screenName, hub = hubs.find((h) => h.members.includes(app));
    screen.querySelector('.gp-hubtabs')?.remove();
    if (!hub) return;
    last[hub.id] = app; try { localStorage.setItem('gp-hub-last', JSON.stringify(last)); } catch { /* optional */ }
    hubCss();
    const nav = document.createElement('nav');
    nav.className = 'gp-hubtabs'; nav.setAttribute('aria-label', hub.name); nav.style.setProperty('--hub', hub.color);
    nav.innerHTML = `<b>${hub.name}</b>` + hub.members.map((m) => `<button type="button" data-hub-go="${m}"${m === app ? ' aria-current="page"' : ''}>${(hub.labels && hub.labels[m]) || HUB_LABELS[m] || m}</button>`).join('');
    nav.addEventListener('click', (e) => { const b = e.target.closest('[data-hub-go]'); if (b && b.dataset.hubGo !== app) open(GO[b.dataset.hubGo] || b.dataset.hubGo); });
    screen.prepend(nav);
}
