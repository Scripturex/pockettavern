// Stand-in for SillyTavern's public/script.js, so ST extensions can import from it.
// The real work happens in js/st-bridge.js.
export {
  eventSource, event_types, saveSettingsDebounced, saveSettings, saveChatConditional, saveChatDebounced,
  chat_metadata, user_avatar, generateRaw, generateRawData, generateQuietPrompt, getThumbnailUrl,
  sendMessageAsUser, setExtensionPrompt, extension_prompt_types, extension_prompt_roles, extensionPrompts as extension_prompts,
} from './js/st-bridge.js';
