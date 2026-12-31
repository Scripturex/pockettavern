// Custom picture icons.
// Put a PNG in the icons/ folder next to this file, named as below
// (for example icons/owl-post.png), and add its name to icons/list.json
// (for example ["owl-post"]). That app then shows the picture instead of its symbol.

// file name → home-screen icon class (gp-app-<class>)
export const CUSTOM_ICON_FILES = {
    // Wizarding apps
    'owl-post': 'msg', 'gringotts': 'bank', 'diagon-alley': 'shop', 'knockturn-alley': 'knockturn', 'daily-prophet': 'tw', 'wizardgram': 'ig',
    'ministry-career': 'career', 'auror-case-files': 'cases', 'st-mungos': 'mungos', 'floo-network': 'floo', 'wizarding-home': 'dwelling',
    'portkey-travel': 'portkey', 'witch-weekly': 'witchweekly', 'leaky-cauldron': 'leaky', 'quidditch': 'quidditch', 'duelling-circuit': 'duelling', 'closet': 'closet',
    'spellbook': 'spells', 'potions': 'potions', 'creatures': 'creatures',
    'patronus': 'patronus', 'greenhouse': 'greenhouse', 'divination': 'divination', 'frog-cards': 'frogcards', 'ministry': 'ministry',
    // Other phone apps
    'phone': 'phone', 'contacts': 'contacts', 'events': 'events', 'onlyfans': 'of', 'channels': 'chans',
    'casino': 'casino', 'browser': 'browser', 'maps': 'maps', 'discord': 'discord', 'twitch': 'twitch',
    'notes': 'notes', 'calendar': 'calendar', 'amortentia': 'tinder', 'app-store': 'appstore',
    'settings': 'settings', 'appearance': 'appearance',
};

function probe(url) {
    return new Promise(resolve => {
        const img = new Image();
        img.onload = () => resolve(img.naturalWidth > 0);
        img.onerror = () => resolve(false);
        img.src = url;
    });
}

export async function loadCustomIcons() {
    if (document.getElementById('glassphone-custom-icons')) return;
    const style = document.createElement('style');
    style.id = 'glassphone-custom-icons';
    document.head.appendChild(style);
    let listed = [];
    try {
        const res = await fetch(new URL('./icons/list.json', import.meta.url), { cache: 'no-cache' });
        if (res.ok) listed = await res.json();
    } catch { /* no list: keep the symbol icons */ }
    if (!Array.isArray(listed)) return;
    const rules = [];
    await Promise.all(listed.filter(file => CUSTOM_ICON_FILES[file]).map(async file => {
        const cls = CUSTOM_ICON_FILES[file];
        const url = new URL(`./icons/${file}.png`, import.meta.url).href;
        if (!(await probe(url))) return;
        const sel = `#gp-phone .gp-app-icon.gp-app-${cls}`;
        rules.push(
            `${sel} > i, ${sel} > svg, ${sel} > img { display: none !important; }`,
            `${sel}::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: url("${url}") center / cover no-repeat; pointer-events: none; }`,
            `${sel} > .gp-app-badge { z-index: 2; }`,
        );
    }));
    style.textContent = rules.join('\n');
}
