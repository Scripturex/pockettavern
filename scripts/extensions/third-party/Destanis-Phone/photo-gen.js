// Destani's Phone: make a real picture from a description (Camera, Messages…).
// Uses the phone's own image connection when set up; in PocketTavern it falls back to the app's
// image generator (Settings → Extensions → Image generation).
import { isImageGenAvailable, generatePostImage, getUserName } from './social.js';
import { persistPhoto } from './photo-upload.js';

export async function canMakeImages() {
    try { if (await isImageGenAvailable()) return true; } catch { /* no image extension */ }
    return typeof SillyTavern.getContext()?.pocketTavernImage === 'function';
}
/** Returns a saved image URL. onStatus(text) gets progress lines. */
export async function makeImage(description, { aspect = '1:1', onStatus = () => {}, signal, phoneApp = 'camera', key = 'dp-photo-' + Date.now().toString(36) } = {}) {
    if (await isImageGenAvailable()) {
        return generatePostImage({ ak: 'user', author: getUserName(), kind: 'ig', imgDesc: description, aspect }, onStatus, key, { phoneApp, regeneratePrompt: true, descriptionOnly: true });
    }
    const pocket = SillyTavern.getContext()?.pocketTavernImage;
    if (typeof pocket !== 'function') throw new Error('Set up image generation first: in the phone go to Settings → Image generation.');
    onStatus('Writing the picture and drawing it…');
    const src = await pocket(description, { aspect, signal });
    return persistPhoto(src, 'camera');
}
