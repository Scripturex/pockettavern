import { clearPhoneHistory } from './phone-cleanup.js';
import { clearPhoneCaches } from './state.js';
import { lang } from './i18n.js';
import { getSettings } from './state.js';
import { saveSettingsDebounced } from '../../../../script.js';
import { wizarding, applyWizardNames } from './wizarding.js';
import { updatePhoneInjection } from './prompts.js';
const L=(ru,en)=>lang()==='en'?en:ru;
const I=n=>'<i class="fa-solid '+n+'" aria-hidden="true"></i>';
let panel=null,settingsApi=null;
function mountDataTools(node){
    const host=node.querySelector('[data-settings-behavior] .gp-settings-group-body');if(!host||host.querySelector('.gp-phone-data-group'))return;
    const tools=document.createElement('div');tools.className='gp-phone-data-group';
    tools.innerHTML='<button type="button" class="gp-save-preset" data-phone-cache-clear>'+L('Обновить кэш телефона','Refresh phone cache')+'</button><button type="button" class="gp-save-preset gp-danger" data-phone-history-clear>'+L('Очистить историю телефона','Clear phone history')+'</button><small>'+L('СМС, ленты и сторис этого чата. Контакты, баланс, заметки, стикеры и текст РП сохранятся.','SMS, feeds and stories in this chat. Contacts, balance, notes, stickers and RP text are kept.')+'</small>';
    tools.querySelector('[data-phone-cache-clear]').onclick=()=>{clearPhoneCaches();settingsApi?.changed?.();};
    tools.querySelector('[data-phone-history-clear]').onclick=async event=>{if(!confirm(L('Очистить СМС, ленты, сторис и кэш телефона в этом чате? Текст РП, контакты, баланс, заметки и стикеры сохранятся.','Clear SMS, feeds, stories and phone cache in this chat? RP text, contacts, balance, notes and stickers will be kept.')))return;const button=event.currentTarget;button.disabled=true;try{await clearPhoneHistory();settingsApi?.home();}catch(error){button.disabled=false;alert(String(error.message||error));}};
    host.append(tools);
}

function storage(){
    let node=document.getElementById('gp-settings-storage');
    if(!node){node=document.createElement('div');node.id='gp-settings-storage';node.hidden=true;document.body.appendChild(node);}
    return node;
}
// Keep one set of bound controls alive between screens, including file pickers and drafts.
export function registerPhoneSettings(node){panel=node;mountDataTools(node);storage().appendChild(node);}
export function parkPhoneSettings(){
    if(!panel||panel.parentElement===storage())return;
    if(panel.contains(document.activeElement))document.activeElement.blur();
    storage().appendChild(panel);
}
export function renderPhoneSettings(screen,api){
    settingsApi=api;
    const mounted=screen.querySelector('.gp-phone-settings-mount');
    if(mounted){if(panel&&panel.parentElement!==mounted)mounted.appendChild(panel);return;}
    parkPhoneSettings();
    screen.innerHTML='<header class="gp-header"><button type="button" class="gp-iconbtn" id="gp-settings-back" aria-label="'+L('На главный экран','Home')+'">'+I('fa-chevron-left')+'</button><h2>'+L('Настройки','Settings')+'</h2><span class="gp-settings-header-space"></span></header>'+
        '<div class="gp-phone-settings"><div class="gp-phone-settings-links">'+
        [['appearance','fa-palette',L('Оформление телефона','Phone appearance'),L('Тема, иконки и главный экран','Theme, icons and home screen')],['lock','fa-lock',L('Экран блокировки','Lock screen'),L('Часы, дата и отдельные обои','Clock, date and wallpaper')],['chats','fa-comments',L('Оформление переписок','Chat appearance'),L('Общий стандарт обоев и пузырей','Default wallpaper and bubbles')]].map(([id,icon,title,subtitle])=>'<button type="button" data-settings-open="'+id+'"><i class="fa-solid '+icon+'" aria-hidden="true"></i><span><b>'+title+'</b><small>'+subtitle+'</small></span>'+I('fa-chevron-right')+'</button>').join('')+
        '</div><details class="gp-phone-extra-group"><summary>'+L('Сторис','Stories')+'</summary><label class="gp-story-questions-setting"><span class="gp-story-questions-copy"><b id="gp-story-questions-title">'+L('Анонимные вопросы','Anonymous questions')+'</b><small id="gp-story-questions-hint">'+L('В сторис со стикером. Сбор — вручную.','Stories with a sticker. Collected manually.')+'</small></span><span class="gp-story-questions-switch"><input type="checkbox" role="switch" aria-labelledby="gp-story-questions-title" aria-describedby="gp-story-questions-hint" data-story-questions-setting '+(getSettings().storyQuestionsEnabled!==false?'checked':'')+'><span class="gp-story-questions-track" aria-hidden="true"></span></span></label></details><div class="gp-phone-settings-mount"></div></div>';
    const wizGroup=document.createElement('details');wizGroup.className='gp-phone-extra-group';wizGroup.open=true;
    wizGroup.innerHTML='<summary>Wizarding world</summary><label class="gp-story-questions-setting"><span class="gp-story-questions-copy"><b id="gp-wizarding-title">Owl Post, Gringotts, Diagon Alley, Daily Prophet, Wizardgram</b><small id="gp-wizarding-hint">Messages, Bank, Shop, Twitter and Instagram with wizarding names, Galleons and magical shops. Off: the ordinary apps.</small></span><span class="gp-story-questions-switch"><input type="checkbox" role="switch" aria-labelledby="gp-wizarding-title" aria-describedby="gp-wizarding-hint" data-wizarding-setting '+(wizarding()?'checked':'')+'><span class="gp-story-questions-track" aria-hidden="true"></span></span></label>';
    screen.querySelector('.gp-phone-extra-group')?.before(wizGroup);
    wizGroup.querySelector('[data-wizarding-setting]').onchange=e=>{getSettings().wizarding=e.target.checked;applyWizardNames();saveSettingsDebounced();updatePhoneInjection();};
    screen.querySelector('[data-story-questions-setting]').onchange=e=>{getSettings().storyQuestionsEnabled=e.target.checked;saveSettingsDebounced();};
    screen.querySelector('#gp-settings-back').onclick=api.home;

    screen.querySelector('[data-settings-open="appearance"]').onclick=api.appearance;
    screen.querySelector('[data-settings-open="lock"]').onclick=api.lock;
    screen.querySelector('[data-settings-open="chats"]').onclick=api.chats;
    const values=document.createElement('button');values.type='button';values.dataset.settingsOpen='values';values.innerHTML=I('fa-sliders')+'<span><b>'+L('Balance and followers','Balance, followers & posts')+'</b><small>'+L('By hand or from the story: bank, Telegram, Instagram, Twitter and OnlyFans','Manual or story-based: bank, Telegram, Instagram, Twitter and OnlyFans')+'</small></span>'+I('fa-chevron-right');values.onclick=api.values;screen.querySelector('.gp-phone-settings-links').prepend(values);
    // Image proxy and Arrange apps sit right under the appearance links
    const extra=[['backup','fa-cloud-arrow-down','Backup','Download or restore all your phone settings'],['phoneSetup','fa-mobile-screen-button','Set up','Start with an empty phone or every app'],['personaPresets','fa-id-card','Persona presets','Save this phone for your persona so new chats start filled in'],['fillApps','fa-wand-magic-sparkles','Fill my apps','Fill every app from your persona, the character card and the story'],['imageProxy','fa-image','Image proxy','One image API for every app that makes pictures'],['refImages','fa-id-badge','Reference images','Base pictures for each character and persona'],['arrange','fa-table-cells','Arrange apps','Move apps around the home screen']];
    for(const [id,icon,title,sub] of extra.reverse()){if(!api[id])continue;const b=document.createElement('button');b.type='button';b.dataset.settingsOpen=id;b.innerHTML=I(icon)+'<span><b>'+title+'</b><small>'+sub+'</small></span>'+I('fa-chevron-right');b.onclick=api[id];screen.querySelector('.gp-phone-settings-links').prepend(b);}
    if(panel)screen.querySelector('.gp-phone-settings-mount').appendChild(panel);
}

