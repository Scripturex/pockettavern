// Settings → Image proxy: one place for the image API that every picture-making app uses
// (Camera, photos in texts, Instagram, Snapchat, stores, stickers…). Saved in the phone settings.
import { getSettings } from './state.js';
import { saveSettingsDebounced } from '../../../../script.js';
import { resetImageExtCache, phoneImageCfg } from './social.js';
import { openPhoneSheet, closePhoneSheet } from './phone-modal.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TYPES = [
    ['google', 'Google AI Studio key', 'Your own Gemini key from Google (starts with AIza or AQ.). The URL fills itself in.'],
    ['openai', 'OpenAI-style images', 'Proxies with /v1/images/generations (gpt-image, DALL·E, Flux…)'],
    ['chat', 'Chat model that draws', 'OpenRouter and similar: /v1/chat/completions with an image model (Gemini image, GPT image…)'],
    ['gemini', 'Gemini (Google style)', 'Proxies with /v1beta/models/…:generateContent'],
];
export function imageProxySummary() {
    const p = getSettings().phoneImage;
    if (phoneImageCfg()) return `On · ${p.model}`;
    return p?.enabled ? 'On, but missing a URL, key or model' : 'Off · using your image extension';
}
export function openImageProxy(host, api) {
    const p = { enabled: false, apiType: 'openai', endpoint: '', apiKey: '', model: '', ...(getSettings().phoneImage || {}) };
    const shade = openPhoneSheet(host, 'Image proxy', `<form class="gp-group-composer gp-imgproxy-form">
        <p>Put your image proxy here and every app on the phone that makes pictures will use it. Leave it off to keep using your image extension.</p>
        <label class="gp-imgproxy-on"><input type="checkbox" name="enabled" ${p.enabled ? 'checked' : ''}> Use this proxy for all pictures</label>
        <label>Type<select name="apiType">${TYPES.map(([id, n]) => `<option value="${id}" ${p.apiType === id ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <small data-type-hint>${esc(TYPES.find((t) => t[0] === p.apiType)?.[2] || '')}</small>
        <label>Proxy URL<input name="endpoint" placeholder="https://openrouter.ai/api/v1" value="${esc(p.endpoint)}" autocomplete="off" spellcheck="false"></label>
        <label>API key<input name="apiKey" type="password" placeholder="sk-…" value="${esc(p.apiKey)}" autocomplete="off"></label>
        <fieldset class="gp-imgkeys"><legend>Saved keys</legend>
            <small>Keep several keys (like a few Gemini keys) and swap between them. The one in the API key box is the one in use.</small>
            <div class="gp-imgkeys-list"></div>
            <div class="gp-imgkeys-add"><input name="keyLabel" placeholder="Name for this key, e.g. Gemini 2" maxlength="30" autocomplete="off"><button type="button" class="gp-save-preset" data-key-add>Save key</button></div>
            <label class="gp-imgproxy-on"><input type="checkbox" name="autoRotate" ${p.autoRotate === false ? '' : 'checked'}> When a key runs out, switch to the next one</label>
        </fieldset>
        <label>Model<input name="model" placeholder="google/gemini-2.5-flash-image" value="${esc(p.model)}" autocomplete="off" spellcheck="false" list="gp-imgproxy-models"><datalist id="gp-imgproxy-models"></datalist></label>
        <div class="gp-imgproxy-row"><button type="button" class="gp-save-preset" data-check>Check connection</button><button class="gp-save-preset gp-primary">Save</button></div>
        <p data-status class="gp-imgproxy-status" role="status"></p></form>`);
    const form = shade.querySelector('form'), status = shade.querySelector('[data-status]');
    const keys = (Array.isArray(p.keys) ? p.keys : []).filter((k) => k?.key).map((k) => ({ ...k }));
    const tail = (k) => '…' + String(k).slice(-4);
    const drawKeys = () => {
        const cur = form.elements.apiKey.value.trim(), box = shade.querySelector('.gp-imgkeys-list');
        box.innerHTML = keys.map((k, i) => `<div class="gp-imgkey ${k.key === cur ? 'on' : ''}"><button type="button" data-key-use="${i}" aria-pressed="${k.key === cur}"><i class="fa-solid ${k.key === cur ? 'fa-circle-check' : 'fa-circle'}" aria-hidden="true"></i><b>${esc(k.label)}</b><small>${esc(tail(k.key))}</small></button><button type="button" class="gp-imgkey-del" data-key-del="${i}" aria-label="Delete ${esc(k.label)}">×</button></div>`).join('') || '<small>No saved keys yet. Type a key in the API key box, name it below and tap Save key.</small>';
        box.querySelectorAll('[data-key-use]').forEach((b) => b.onclick = () => { form.elements.apiKey.value = keys[+b.dataset.keyUse].key; form.elements.apiKey.dispatchEvent(new Event('input')); drawKeys(); status.textContent = `Using “${keys[+b.dataset.keyUse].label}”. Tap Save to keep it.`; });
        box.querySelectorAll('[data-key-del]').forEach((b) => b.onclick = () => { keys.splice(+b.dataset.keyDel, 1); drawKeys(); });
    };
    shade.querySelector('[data-key-add]').onclick = () => {
        const key = form.elements.apiKey.value.trim(); if (!key) { status.textContent = 'Type the key in the API key box first.'; return; }
        const label = form.elements.keyLabel.value.trim() || `Key ${keys.length + 1}`;
        const same = keys.find((k) => k.key === key);
        if (same) same.label = label; else keys.push({ id: Date.now().toString(36), label, key });
        form.elements.keyLabel.value = ''; drawKeys(); status.textContent = `Saved “${label}”. Paste another key above to add more.`;
    };
    form.elements.apiKey.addEventListener('input', drawKeys);
    const GOOGLE_URL = 'https://generativelanguage.googleapis.com';
    const read = () => { const v = { enabled: form.elements.enabled.checked, apiType: form.elements.apiType.value, endpoint: form.elements.endpoint.value.trim(), apiKey: form.elements.apiKey.value.trim(), model: form.elements.model.value.trim() };
        if (v.apiType === 'google') { v.endpoint ||= GOOGLE_URL; v.model ||= 'gemini-2.5-flash-image'; }
        v.keys = keys; v.autoRotate = form.elements.autoRotate.checked;
        if (!v.apiKey && keys.length) v.apiKey = keys[0].key;
        return v; };
    const typeChanged = () => {
        const t = form.elements.apiType.value; shade.querySelector('[data-type-hint]').textContent = TYPES.find((x) => x[0] === t)?.[2] || '';
        if (t === 'google') { if (!form.elements.endpoint.value.trim()) form.elements.endpoint.value = GOOGLE_URL; if (!form.elements.model.value.trim()) form.elements.model.value = 'gemini-2.5-flash-image'; form.elements.apiKey.placeholder = 'AIza…'; }
        else if (form.elements.endpoint.value.trim() === GOOGLE_URL) form.elements.endpoint.value = '';
    };
    form.elements.apiType.onchange = typeChanged;
    drawKeys();
    // Pasting an AI Studio key picks the Google type for you
    form.elements.apiKey.addEventListener('input', () => { if (/^(AIza|AQ\.)/.test(form.elements.apiKey.value.trim()) && form.elements.apiType.value !== 'google') { form.elements.apiType.value = 'google'; typeChanged(); } });
    shade.querySelector('[data-check]').onclick = async () => {
        const v = read(); if (!v.endpoint || !v.apiKey) { status.textContent = 'Fill in the URL and key first.'; return; }
        status.textContent = 'Checking…';
        try {
            const base = v.endpoint.replace(/\/+$/, '').replace(/\/v1(?:beta)?$/i, '');
            const google = v.apiType === 'google' || /googleapis\.com/i.test(base) || /^(AIza|AQ\.)/.test(v.apiKey);
            const r = await fetch(google || v.apiType === 'gemini' ? `${base}/v1beta/models` : `${base}/v1/models`, { headers: google ? { 'x-goog-api-key': v.apiKey } : { Authorization: `Bearer ${v.apiKey}` } });
            if (!r.ok && google && /^AQ\./.test(v.apiKey)) { status.textContent = 'Google didn’t list models for this key. That can be normal for this newer kind of key (Vertex AI). Tap Save and try making a picture; the phone tries Vertex too.'; return; }
            if (!r.ok) throw new Error(r.status === 400 || r.status === 403 ? `Google said ${r.status}: the key looks wrong or has no access. Copy it again from AI Studio.` : `The proxy said ${r.status}. Check the URL and key.`);
            const j = await r.json().catch(() => ({}));
            const ids = (j.data || j.models || []).map((m) => String(m.id || m.name || '').replace(/^models\//, '')).filter(Boolean);
            const imgIds = ids.filter((id) => /image|dall|flux|sdxl|diffusion|imagen|banana|seedream|recraft/i.test(id));
            shade.querySelector('#gp-imgproxy-models').innerHTML = (imgIds.length ? imgIds : ids).slice(0, 200).map((id) => `<option value="${esc(id)}">`).join('');
            status.textContent = `Connected. ${ids.length} models found${imgIds.length ? `, ${imgIds.length} look like image models (tap the Model box to pick one)` : ''}.`;
        } catch (e) { status.textContent = e.message || 'Could not reach the proxy.'; }
    };
    form.onsubmit = (e) => {
        e.preventDefault(); const v = read();
        if (v.enabled && (!v.endpoint || !v.apiKey || !v.model)) { status.textContent = 'To turn it on, fill in the URL, key and model.'; return; }
        getSettings().phoneImage = v; saveSettingsDebounced(); resetImageExtCache();
        closePhoneSheet(shade); api.render?.(); api.toast?.(v.enabled ? 'Image proxy saved' : 'Image proxy off', 'fa-image');
    };
}
