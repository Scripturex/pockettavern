// Stand-in for SillyTavern's public/scripts/world-info.js (see js/st-bridge.js).
import { getContext } from '../js/st-bridge.js';
export const getWorldInfoPrompt = (...args) => getContext().getWorldInfoPrompt(...args);
