import { getSettings } from './state.js';
import { savedImagePrompt } from './image-prompt-cache.js';
import { openPhoneSheet, closePhoneSheet } from './phone-modal.js';
import { bankIcon } from './bank-icons.js';
import { lang } from './i18n.js';
const L = (ru, en) => lang() === 'en' ? en : ru;

export function chooseImageRepeat(post, cancelKey, host, view) {
    const preparedPrompt = savedImagePrompt(post, cancelKey);
    if (!getSettings().imageGenBlockKey || !preparedPrompt || !host) return Promise.resolve({});
    return new Promise((resolve, reject) => {
        let settled = false;
        const shade = openPhoneSheet(host, L('Regenerate', 'Regenerate'),
            '<div class="gp-image-repeat-actions">' +
            '<button type="button" data-image-repeat="image">' + bankIcon('RotateCw') + '<span><b>' + L('Image only', 'Image only') + '</b><small>' + L('Retry with the current prompt', 'Repeat using the current prompt') + '</small></span></button>' +
            '<button type="button" data-image-repeat="block">' + bankIcon('Sparkles') + '<span><b>' + L('Block + image', 'Block + image') + '</b><small>' + L('New prompt from the external block and a new image', 'New block prompt and a new image') + '</small></span></button></div>', view);
        shade.cleanup = () => {
            if (settled) return;
            settled = true;
            const error = new Error(L('Generation cancelled', 'Generation cancelled'));
            error.name = 'ImageGenCancelled';
            reject(error);
        };
        shade.querySelectorAll('[data-image-repeat]').forEach(button => button.onclick = () => {
            if (settled) return;
            settled = true;
            const regeneratePrompt = button.dataset.imageRepeat === 'block';
            closePhoneSheet(shade);
            resolve({ regeneratePrompt, ...(!regeneratePrompt ? { preparedPrompt } : {}) });
        });
    });
}
