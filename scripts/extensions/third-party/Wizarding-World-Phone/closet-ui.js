// Closet screen for the wizard phones (data in closet.js).
import { SLOTS, slotText, setClosetStyle, savedOutfits, saveOutfit, removeOutfit, wearSaved, lookbooks, generateLookbook, wearLook, saveLook, removeLook, closet, closetStore, addCloset, removeCloset, wearOutfit, styleMe, fillCloset, clearNew, moveCloset, reorganizeCloset } from './closet.js';
import { esc, ic, header, keepScroll } from './hogwarts-ui.js';
import { saveMeta } from './state.js';

const ui = { sel: new Set(), busy: '', why: '', msg: '', open: new Set() };

export function renderClosetApp(screen, id, api) {
    const c = closetStore(), items = closet();
    if (!ui.sel.size && c.outfit?.items?.length) c.outfit.items.forEach((i) => ui.sel.add(i));
    if (items.some((x) => x.isNew)) setTimeout(clearNew, 6000);
    const body = `
        <div class="gp-cl-fillrow"><button type="button" class="gp-hog-big gp-cl-fill" data-cl-fill ${ui.busy ? 'disabled' : ''}>${ui.busy === 'fill' ? ic('fa-spinner fa-spin') + ` <span data-cl-msg>${esc(ui.msg || 'Filling your closet…')}</span>` : ic('fa-wand-magic-sparkles') + ' Fill my closet'}</button>
            <button type="button" class="gp-hog-big gp-cl-reorg" data-cl-reorg ${ui.busy ? 'disabled' : ''} title="The AI moves pieces in the wrong section and takes out anything that is not clothing">${ui.busy === 'reorg' ? ic('fa-spinner fa-spin') + ` <span data-cl-msg>${esc(ui.msg || 'Tidying…')}</span>` : ic('fa-arrows-rotate') + ' Reorganize'}</button>
            <label class="gp-cl-n"><span>Per section</span><select data-cl-n ${ui.busy ? 'disabled' : ''}>${[10, 25, 50].map((x) => `<option value="${x}" ${x === (c.fillPer || 50) ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
        ${c.outfit ? `<div class="gp-hog-row gp-cl-wearing"><span class="gp-hog-sigil">${ic('fa-shirt')}</span><span class="gp-hog-row-main"><small>Wearing today</small><b>${esc(c.outfit.text)}</b></span></div>` : ''}
        <label class="gp-hog-field gp-cl-stylebox gp-cl-style-all"><span>${ic('fa-palette')} Style choices for my whole wardrobe</span><input data-cl-stylein="_all" maxlength="300" value="${esc(c.style?._all || '')}" placeholder="e.g. dark academia, cosy knits, Slytherin colours…" autocomplete="off"></label>
        <form class="gp-hog-plan gp-cl-style" data-cl-style><label class="gp-hog-field"><span>Style me for…</span><input name="occ" maxlength="80" placeholder="the Yule Ball, a Hogsmeade date, work at the Ministry" autocomplete="off"></label>
            <button type="submit" class="gp-hog-big" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'style' ? ic('fa-spinner fa-spin') : ic('fa-wand-sparkles')} Style me</button></form>
        ${ui.why ? `<div class="gp-hog-row"><span class="gp-hog-sigil">${ic('fa-wand-sparkles')}</span><span class="gp-hog-row-main">${esc(ui.why)}<span class="gp-cl-btns"><button type="button" class="gp-cl-mini" data-cl-savestyled>${ic('fa-bookmark')} Save this look</button></span></span></div>` : ''}
        ${(() => {
            const saved = savedOutfits(), looks = lookbooks(), byId = Object.fromEntries(items.map((x) => [x.id, x]));
            const head = (key, label, n) => `<div class="gp-hog-section gp-cl-sec"><button type="button" class="gp-cl-toggle" data-cl-toggle="${key}" aria-expanded="${ui.open.has(key)}">${ic(ui.open.has(key) ? 'fa-chevron-down' : 'fa-chevron-right')} ${label}${n ? ` · ${n}` : ''}</button></div>`;
            const pieces = (arr) => `<div class="gp-cl-pieces">${arr.map((p) => `<span><i style="background:${esc(p.color || '#888')}"></i>${esc(p.name)}${p.isNew ? '<em class="gp-cl-new">NEW</em>' : ''}</span>`).join('')}</div>`;
            const card = (o, wear, save, rm, list) => `<div class="gp-hog-row gp-cl-of"><span class="gp-hog-row-main"><b>${esc(o.title || o.name)}</b>${o.vibe || o.note ? `<small>${esc(o.vibe || o.note)}</small>` : ''}${pieces(list)}<span class="gp-cl-btns"><button type="button" class="gp-cl-mini on" data-cl-act="${wear}" data-id="${esc(o.id)}">${ic('fa-shirt')} Wear</button>${save ? `<button type="button" class="gp-cl-mini" data-cl-act="${save}" data-id="${esc(o.id)}">${ic(save === 'picksaved' ? 'fa-pen' : 'fa-bookmark')} ${save === 'picksaved' ? 'Pick' : 'Save'}</button>` : ''}<button type="button" class="gp-cl-mini" data-cl-act="${rm}" data-id="${esc(o.id)}" aria-label="Delete">${ic('fa-trash')}</button></span></span></div>`;
            return head('_saved', `${ic('fa-bookmark')} Saved outfits`, saved.length) + (!ui.open.has('_saved') ? '' : `
                <form class="gp-hog-plan gp-cl-saveform" data-cl-saveform><label class="gp-hog-field"><span>Name the picked pieces (${ui.sel.size})</span><input name="name" maxlength="60" placeholder="e.g. Yule Ball" autocomplete="off"></label><button type="submit" class="gp-hog-big">${ic('fa-bookmark')} Save outfit</button></form>
                ${saved.length ? saved.map((o) => card(o, 'wearsaved', 'picksaved', 'rmsaved', o.items.map((id, i) => byId[id] ? { name: byId[id].name, color: byId[id].color } : { name: o.names[i] + ' (gone)', color: '#555' }))).join('') : '<p class="gp-cl-hint">No saved outfits yet. Pick pieces and tap Save, or save a styled look.</p>'}`)
            + head('_looks', `${ic('fa-book-open')} Look books`, looks.length) + (!ui.open.has('_looks') ? '' : `
                <form class="gp-hog-plan" data-cl-lookform><label class="gp-hog-field"><span>Theme (optional)</span><input name="theme" maxlength="120" placeholder="e.g. Hogsmeade weekend, Quidditch final, rainy day" autocomplete="off"></label><button type="submit" class="gp-hog-big" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'looks' ? ic('fa-spinner fa-spin') + ' Styling looks…' : ic('fa-wand-magic-sparkles') + ' New looks from my story'}</button></form>
                ${looks.length ? looks.map((l) => card(l, 'wearlook', 'savelook', 'rmlook', l.pieces)).join('') : '<p class="gp-cl-hint">Tap New looks and the AI styles outfits for what is happening in your story. NEW pieces join your closet when you wear or save a look.</p>'}`);
        })()}
        ${!items.length ? `<div class="gp-hog-sort gp-ww-empty"><span class="gp-hog-crest gp-hog-crest-lg gp-hog-crest-none">${ic('fa-shirt')}</span><h3>Your closet is empty</h3><p>Tap Fill closet to stock it all, or fill one section at a time with the buttons below. Things you buy or are given in the story land here too.</p></div>` : ''}
        ${SLOTS.map(([slot, label0, , fill0]) => { const label = slotText(label0), fillLabel = slotText(fill0); const list = items.filter((x) => x.slot === slot); const fb = `<button type="button" class="gp-cl-slotfill" data-cl-slot="${slot}" ${ui.busy ? 'disabled' : ''}>${ui.busy === 'fill:' + slot ? ic('fa-spinner fa-spin') + ' Filling…' : ic('fa-wand-magic-sparkles') + ' ' + fillLabel}</button>`; const open = ui.open.has(slot); return `<div class="gp-hog-section gp-cl-sec"><button type="button" class="gp-cl-toggle" data-cl-toggle="${slot}" aria-expanded="${open}">${ic(open ? 'fa-chevron-down' : 'fa-chevron-right')} ${label}${list.length ? ` · ${list.length}` : ''}</button>${fb}</div>` + (!open ? '' : `<label class="gp-hog-field gp-cl-stylebox"><span>${ic('fa-palette')} Style choices</span><input data-cl-stylein="${slot}" maxlength="300" value="${esc(c.style?.[slot] || '')}" placeholder="e.g. dark academia, cosy knits, Slytherin colours…" autocomplete="off"></label>`) + (!list.length || !open ? '' : `<div class="gp-cl-grid">${list.map((x) => `<div class="gp-cl-row"><button type="button" class="gp-cl-piece ${ui.sel.has(x.id) ? 'on' : ''}" data-cl-sel="${esc(x.id)}" aria-pressed="${ui.sel.has(x.id)}"><span class="gp-cl-swatch" style="background:${esc(x.color)}"></span><span class="gp-cl-name">${esc(x.name)}${x.isNew ? '<em class="gp-cl-new">NEW</em>' : ''}${x.from ? `<small>${esc(x.from)}</small>` : ''}</span><i class="gp-cl-x" data-cl-rm="${esc(x.id)}" role="button" aria-label="Remove ${esc(x.name)}">${ic('fa-xmark')}</i></button><select class="gp-cl-move" data-cl-move="${esc(x.id)}" aria-label="Move ${esc(x.name)} to another section"><option value="" selected disabled>Move</option>${SLOTS.filter((sl) => sl[0] !== slot).map((sl) => `<option value="${sl[0]}">${esc(slotText(sl[1]))}</option>`).join('')}</select></div>`).join('')}</div>`); }).join('')}
        ${items.length ? `<div class="gp-cl-wearbar"><button type="button" class="gp-hog-big gp-cl-wear" data-cl-wear>${ic('fa-check')} Wear this (${ui.sel.size})</button><button type="button" class="gp-hog-big gp-cl-savebtn" data-cl-savenow>${ic('fa-bookmark')} Save</button></div>` : ''}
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
    screen.querySelector('[data-cl-reorg]')?.addEventListener('click', () => run('reorg', async () => {
        ui.msg = '';
        const r = await reorganizeCloset((m) => { ui.msg = m; const el = document.querySelector('#gp-phone [data-cl-msg]'); if (el) el.textContent = m; });
        api.toast(r.moved || r.removed ? `Moved ${r.moved} piece${r.moved === 1 ? '' : 's'}${r.removed ? `, took out ${r.removed} that weren't clothes` : ''}` : 'Everything is already in the right place', 'fa-arrows-rotate');
    }));
    screen.querySelectorAll('[data-cl-move]').forEach((sel) => { sel.onchange = () => { if (moveCloset(sel.dataset.clMove, sel.value)) { ui.open.add(sel.value); api.toast(`Moved to ${slotText(SLOTS.find((x) => x[0] === sel.value)[1])}`, 'fa-arrow-right'); api.changed(); } }; });
    screen.querySelectorAll('[data-cl-sel]').forEach((b) => b.onclick = (e) => {
        if (e.target.closest('[data-cl-rm]')) { const rm = e.target.closest('[data-cl-rm]').dataset.clRm; ui.sel.delete(rm); removeCloset(rm); api.render(); return; }
        const id = b.dataset.clSel; if (ui.sel.has(id)) ui.sel.delete(id); else { if (items.find((x) => x.id === id)?.slot === 'scent') for (const x of items) if (x.slot === 'scent') ui.sel.delete(x.id); ui.sel.add(id); } api.render();
    });
    screen.querySelector('[data-cl-wear]')?.addEventListener('click', () => { try { wearOutfit([...ui.sel]); api.toast('Outfit on. People will notice.', 'fa-shirt'); api.changed(); } catch (e) { api.toast(e.message, 'fa-circle-exclamation'); } });
    const tryIt = (fn, ok, icon = 'fa-check') => { try { const r = fn(); if (ok) api.toast(ok, icon); api.changed(); return r; } catch (e) { api.toast(e.message || 'Something went wrong', 'fa-circle-exclamation'); } };
    screen.querySelector('[data-cl-savenow]')?.addEventListener('click', () => tryIt(() => saveOutfit('', [...ui.sel]), 'Outfit saved', 'fa-bookmark'));
    screen.querySelector('[data-cl-savestyled]')?.addEventListener('click', () => tryIt(() => { saveOutfit(ui.occ ? `Styled: ${ui.occ}` : 'Styled look', [...ui.sel], ui.why); ui.why = ''; ui.open.add('_saved'); }, 'Look saved', 'fa-bookmark'));
    const sf = screen.querySelector('[data-cl-saveform]'); if (sf) sf.onsubmit = (e) => { e.preventDefault(); tryIt(() => saveOutfit(sf.elements.name.value, [...ui.sel]), 'Outfit saved', 'fa-bookmark'); };
    const lf = screen.querySelector('[data-cl-lookform]'); if (lf) lf.onsubmit = (e) => { e.preventDefault(); const t = lf.elements.theme.value; run('looks', async () => { const n = await generateLookbook(t); api.toast(`${n} new looks`, 'fa-book-open'); }); };
    const ACTS = {
        wearsaved: (id) => tryIt(() => { ui.sel = new Set(wearSaved(id)); }, 'Outfit on. People will notice.', 'fa-shirt'),
        picksaved: (id) => { const o = savedOutfits().find((x) => x.id === id); if (o) { ui.sel = new Set(o.items); api.toast('Pieces picked. Change them, then Wear or Save.', 'fa-pen'); api.render(); } },
        rmsaved: (id) => tryIt(() => removeOutfit(id)),
        wearlook: (id) => tryIt(() => { ui.sel = new Set(wearLook(id)); }, 'Look on. New pieces were added to your closet.', 'fa-shirt'),
        savelook: (id) => tryIt(() => saveLook(id), 'Look saved to your outfits', 'fa-bookmark'),
        rmlook: (id) => tryIt(() => removeLook(id)),
    };
    screen.querySelectorAll('[data-cl-act]').forEach((b) => b.onclick = () => ACTS[b.dataset.clAct]?.(b.dataset.id));
    const style = screen.querySelector('[data-cl-style]'); if (style) style.onsubmit = (e) => { e.preventDefault(); const occ = style.elements.occ.value; ui.occ = occ.trim().slice(0, 40); run('style', async () => { const r = await styleMe(occ); ui.sel = new Set(r.ids); ui.why = r.why; }); };
    const add = screen.querySelector('[data-cl-add]'); if (add) add.onsubmit = (e) => { e.preventDefault(); try { addCloset(add.elements.name.value, add.elements.slot.value, add.elements.color.value); api.toast('Added', 'fa-plus'); api.changed(); } catch (err) { api.toast(err.message, 'fa-circle-exclamation'); } };
}
