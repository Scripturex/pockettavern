// Closet screen for the wizard phones (data in closet.js).
import { SLOTS, slotText, setClosetStyle, closet, closetStore, addCloset, removeCloset, wearOutfit, styleMe, fillCloset, clearNew } from './closet.js';
import { esc, ic, header, keepScroll } from './hogwarts-ui.js';
import { saveMeta } from './state.js';

const ui = { sel: new Set(), busy: '', why: '', msg: '', open: new Set() };

export function renderClosetApp(screen, id, api) {
    const c = closetStore(), items = closet();
    if (!ui.sel.size && c.outfit?.items?.length) c.outfit.items.forEach((i) => ui.sel.add(i));
    if (items.some((x) => x.isNew)) setTimeout(clearNew, 6000);
    const body = `
        <div class="gp-cl-fillrow"><button type="button" class="gp-hog-big gp-cl-fill" data-cl-fill ${ui.busy ? 'disabled' : ''}>${ui.busy === 'fill' ? ic('fa-spinner fa-spin') + ` <span data-cl-msg>${esc(ui.msg || 'Filling your closet…')}</span>` : ic('fa-wand-magic-sparkles') + ' Fill closet from my persona & story'}</button>
            <label class="gp-cl-n"><span>Per section</span><select data-cl-n ${ui.busy ? 'disabled' : ''}>${[10, 25, 50].map((x) => `<option value="${x}" ${x === (c.fillPer || 50) ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
        ${c.outfit ? `<div class="gp-hog-row gp-cl-wearing"><span class="gp-hog-sigil">${ic('fa-shirt')}</span><span class="gp-hog-row-main"><small>Wearing today</small><b>${esc(c.outfit.text)}</b></span></div>` : ''}
        <form class="gp-hog-plan gp-cl-style" data-cl-style><label class="gp-hog-field"><span>Style me for…</span><input name="occ" maxlength="80" placeholder="the Yule Ball, a Hogsmeade date, work at the Ministry" autocomplete="off"></label>
            <button type="submit" class="gp-hog-big" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'style' ? ic('fa-spinner fa-spin') : ic('fa-wand-sparkles')} Style me</button></form>
        ${ui.why ? `<div class="gp-hog-row"><span class="gp-hog-sigil">${ic('fa-wand-sparkles')}</span><span class="gp-hog-row-main">${esc(ui.why)}</span></div>` : ''}
        ${!items.length ? `<div class="gp-hog-sort gp-ww-empty"><span class="gp-hog-crest gp-hog-crest-lg gp-hog-crest-none">${ic('fa-shirt')}</span><h3>Your closet is empty</h3><p>Tap Fill closet to stock it all, or fill one section at a time with the buttons below. Things you buy or are given in the story land here too.</p></div>` : ''}
        ${SLOTS.map(([slot, label0, , fill0]) => { const label = slotText(label0), fillLabel = slotText(fill0); const list = items.filter((x) => x.slot === slot); const fb = `<button type="button" class="gp-cl-slotfill" data-cl-slot="${slot}" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'fill:' + slot ? ic('fa-spinner fa-spin') + ' Filling…' : ic('fa-wand-magic-sparkles') + ' ' + fillLabel}</button>`; const open = ui.open.has(slot); return `<div class="gp-hog-section gp-cl-sec"><button type="button" class="gp-cl-toggle" data-cl-toggle="${slot}" aria-expanded="${open}">${ic(open ? 'fa-chevron-down' : 'fa-chevron-right')} ${label}${list.length ? ` · ${list.length}` : ''}</button>${fb}</div>` + (!open ? '' : `<label class="gp-hog-field gp-cl-stylebox"><span>${ic('fa-palette')} Style choices</span><input data-cl-stylein="${slot}" maxlength="300" value="${esc(c.style?.[slot] || '')}" placeholder="e.g. dark academia, cosy knits, Slytherin colours…" autocomplete="off"></label>`) + (!list.length || !open ? '' : `<div class="gp-cl-grid">${list.map((x) => `<button type="button" class="gp-cl-piece ${ui.sel.has(x.id) ? 'on' : ''}" data-cl-sel="${esc(x.id)}" aria-pressed="${ui.sel.has(x.id)}"><span class="gp-cl-swatch" style="background:${esc(x.color)}"></span><span class="gp-cl-name">${esc(x.name)}${x.isNew ? '<em class="gp-cl-new">NEW</em>' : ''}${x.from ? `<small>${esc(x.from)}</small>` : ''}</span><i class="gp-cl-x" data-cl-rm="${esc(x.id)}" role="button" aria-label="Remove ${esc(x.name)}">${ic('fa-xmark')}</i></button>`).join('')}</div>`); }).join('')}
        ${items.length ? `<button type="button" class="gp-hog-big gp-cl-wear" data-cl-wear>${ic('fa-check')} Wear this (${ui.sel.size})</button>` : ''}
        <div class="gp-hog-section">Add to closet</div>
        <form class="gp-hog-plan" data-cl-add><label class="gp-hog-field"><span>Piece</span><input name="name" maxlength="60" required placeholder="e.g. Slytherin knit scarf"></label>
            <label class="gp-hog-field"><span>Where it goes</span><select name="slot">${SLOTS.map(([id, n]) => `<option value="${id}">${esc(slotText(n))}</option>`).join('')}</select></label>
            <label class="gp-hog-field"><span>Colour</span><input name="color" type="color" value="#1f5f3a"></label>
            <button type="submit" class="gp-hog-big">${ic('fa-plus')} Add</button></form>`;
    keepScroll(screen, `<div class="gp-hog gp-ww gp-ww-closet">${header('Closet')}<div class="gp-hog-scroll">${body}</div></div>`);
    screen.querySelector('[data-hog-home]')?.addEventListener('click', () => api.home());
    const run = async (what, fn) => { if (ui.busy) return; ui.busy = what; api.render(); try { await fn(); } catch (e) { api.toast(e.message || 'Something went wrong', 'fa-circle-exclamation'); } finally { ui.busy = ''; api.changed(); } };
    screen.querySelectorAll('[data-cl-stylein]').forEach((inp) => { inp.onchange = inp.onblur = () => setClosetStyle(inp.dataset.clStylein, inp.value); });
    screen.querySelectorAll('[data-cl-toggle]').forEach((b) => b.onclick = () => { const k = b.dataset.clToggle; ui.open.has(k) ? ui.open.delete(k) : ui.open.add(k); api.render(); });
    screen.querySelectorAll('[data-cl-slot]').forEach((b) => b.onclick = () => { const slot = b.dataset.clSlot; ui.open.add(slot); run('fill:' + slot, async () => { const n = await fillCloset({ perSlot: c.fillPer || 50, only: slot }); api.toast(n ? `Added ${n} pieces` : 'That section is already full', 'fa-shirt'); }); });
    screen.querySelector('[data-cl-n]')?.addEventListener('change', (e) => { c.fillPer = Number(e.target.value); saveMeta(); });
    screen.querySelector('[data-cl-fill]')?.addEventListener('click', () => run('fill', async () => {
        ui.msg = '';
        const n = await fillCloset({ perSlot: c.fillPer || 50, onProgress: (m) => { ui.msg = m; const el = document.querySelector('#gp-phone [data-cl-msg]'); if (el) el.textContent = m; } });
        api.toast(n ? `Added ${n} pieces to your closet` : 'Nothing new to add', 'fa-shirt');
    }));
    screen.querySelectorAll('[data-cl-sel]').forEach((b) => b.onclick = (e) => {
        if (e.target.closest('[data-cl-rm]')) { const rm = e.target.closest('[data-cl-rm]').dataset.clRm; ui.sel.delete(rm); removeCloset(rm); api.render(); return; }
        const id = b.dataset.clSel; if (ui.sel.has(id)) ui.sel.delete(id); else { if (items.find((x) => x.id === id)?.slot === 'scent') for (const x of items) if (x.slot === 'scent') ui.sel.delete(x.id); ui.sel.add(id); } api.render();
    });
    screen.querySelector('[data-cl-wear]')?.addEventListener('click', () => { try { wearOutfit([...ui.sel]); api.toast('Outfit on. People will notice.', 'fa-shirt'); api.changed(); } catch (e) { api.toast(e.message, 'fa-circle-exclamation'); } });
    const style = screen.querySelector('[data-cl-style]'); if (style) style.onsubmit = (e) => { e.preventDefault(); const occ = style.elements.occ.value; run('style', async () => { const r = await styleMe(occ); ui.sel = new Set(r.ids); ui.why = r.why; }); };
    const add = screen.querySelector('[data-cl-add]'); if (add) add.onsubmit = (e) => { e.preventDefault(); try { addCloset(add.elements.name.value, add.elements.slot.value, add.elements.color.value); api.toast('Added', 'fa-plus'); api.changed(); } catch (err) { api.toast(err.message, 'fa-circle-exclamation'); } };
}
