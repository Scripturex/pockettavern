// OnlyFans: edit your page's numbers, price and bio by hand.
import { saveMeta } from './state.js';
import { getSocial } from './social.js';
import { openPhoneSheet, closePhoneSheet } from './phone-modal.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (v) => { const x = Math.round(Number(String(v).replace(/[^0-9.\-]/g, ''))); return Number.isFinite(x) && x >= 0 ? x : null; };

export function ofExtrasHtml(s = getSocial()) {
    const bits = [s.ofPrice ? `$${s.ofPrice}/month` : '', s.ofBio ? esc(s.ofBio) : ''].filter(Boolean);
    return bits.length ? `<div class="gp-of-bio" style="padding:4px 16px 8px;font-size:13px;opacity:.85;text-align:center">${bits.join(' · ')}</div>` : '';
}

export function openOfEdit(host, done) {
    const s = getSocial();
    const shade = openPhoneSheet(host, 'Edit your page', `<form class="gp-group-composer" data-of-edit>
        <label class="gp-settings-field"><span>Subscribers</span><input class="text_pole" name="subs" inputmode="numeric" value="${esc(s.ofSubs ?? 0)}"></label>
        <label class="gp-settings-field"><span>Posts shown on your page (blank = count your posts)</span><input class="text_pole" name="posts" inputmode="numeric" value="${Number.isFinite(s.ofPostsShown) ? s.ofPostsShown : ''}"></label>
        <label class="gp-settings-field"><span>Earned so far ($)</span><input class="text_pole" name="earned" inputmode="numeric" value="${esc(s.ofEarned ?? 0)}"></label>
        <label class="gp-settings-field"><span>Subscription price ($ a month)</span><input class="text_pole" name="price" inputmode="numeric" value="${esc(s.ofPrice ?? '')}" placeholder="e.g. 9.99"></label>
        <label class="gp-settings-field"><span>Bio</span><textarea class="text_pole" name="bio" rows="3" maxlength="300">${esc(s.ofBio || '')}</textarea></label>
        <button type="submit" class="gp-save-preset gp-primary"><i class="fa-solid fa-check" aria-hidden="true"></i> Save</button>
    </form>`);
    shade.querySelector('[data-of-edit]').addEventListener('submit', (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const subs = n(f.get('subs')), earned = n(f.get('earned'));
        if (subs !== null) s.ofSubs = subs;
        if (earned !== null) s.ofEarned = earned;
        const posts = String(f.get('posts') || '').trim();
        if (posts === '') delete s.ofPostsShown; else if (n(posts) !== null) s.ofPostsShown = n(posts);
        const price = Number(String(f.get('price') || '').replace(/[^0-9.]/g, ''));
        if (Number.isFinite(price) && price > 0) s.ofPrice = Math.round(price * 100) / 100; else delete s.ofPrice;
        s.ofBio = String(f.get('bio') || '').trim().slice(0, 300);
        saveMeta();
        closePhoneSheet(shade);
        done?.();
    });
}
