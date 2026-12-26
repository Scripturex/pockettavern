import { getMeta, getSettings } from './state.js';
import { harvestBankTags } from './bank.js';
import { generateUserValues } from './social.js';
import { userValueSnapshot, parseUserValue, applyUserValues, EXTRA } from './user-values.js';
import { openPhoneSheet, closePhoneSheet } from './phone-modal.js';
import { lang } from './i18n.js';
const L=(ru,en)=>lang()==='en'?en:ru;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function openUserValues(host,api,{balanceOnly=false}={}) {
    harvestBankTags();const owner=getMeta(),baseline=userValueSnapshot(),version=getSettings().phoneActivityVersion;
    const fields=[['balance',L('User balance','User balance')+' · '+baseline.currency],...(!balanceOnly?[['twitter','X · followers'],['instagram','Instagram · followers'],['onlyfans','OnlyFans · subscribers'],...(baseline.telegram===null?[]:[['telegram','Channel · '+(owner.channels.mine.name||'')]]),...EXTRA.map(([key,title])=>[key,title])]:[])];
    const optional=new Set(EXTRA.map(e=>e[0]));
    const title=balanceOnly?L('User balance','User balance'):L('Balance and followers','Balance and followers');
    const intro=balanceOnly?L('Set the current balance manually or suggest it from the story.','Set the current balance or suggest it from the story.'):L('Set current values manually or let AI suggest them from the story. Each platform has its own follower count.','Set current values or ask AI for a story-based proposal. Each platform has its own audience.');
    const shade=openPhoneSheet(host,title,'<form class="gp-group-composer gp-values-form"><p>'+intro+'</p>'+fields.map(([key,title])=>'<label style="display:block;margin:12px 0">'+esc(title)+'<input style="display:block;width:100%;box-sizing:border-box" name="'+key+'" inputmode="'+(key==='balance'?'decimal':'numeric')+'" value="'+(baseline[key]??'')+'"'+(optional.has(key)?' placeholder="Automatic"':' required')+'></label>').join('')+(!balanceOnly&&baseline.telegram===null?'<p>'+L('Telegram: create your channel first.','Telegram: create your own channel first.')+'</p>':'')+'<p data-values-status role="status"></p><button type="button" class="gp-web-primary" data-values-generate>'+L('Suggest from the story','Suggest from story')+'</button><button type="submit" class="gp-web-primary" style="margin:12px 0">'+L('Save','Save')+'</button></form>',host.dataset.phoneView||'settings');
    const form=shade.querySelector('form'),status=shade.querySelector('[data-values-status]');let busy=false;
    const current=()=>getMeta()===owner&&shade.isConnected&&version===getSettings().phoneActivityVersion;
    form.onsubmit=e=>{e.preventDefault();if(!current()||busy)return;try{
        applyUserValues(Object.fromEntries(fields.map(([key])=>[key,form.elements[key].value])),baseline,owner);
        closePhoneSheet(shade);api.changed?.();api.render();api.toast(balanceOnly?L('Balance updated','Balance updated'):L('Balance and followers updated','Balance and followers updated'),'fa-check');
    }catch(error){status.textContent=error.message;}};
    shade.querySelector('[data-values-generate]').onclick=async()=>{
        if(busy||!current())return;busy=true;form.querySelectorAll('input,button').forEach(el=>el.disabled=true);status.textContent=L('Reading the story, character card, persona and lorebook…','Reading story, card, persona and lorebook…');
        try{const result=await generateUserValues(balanceOnly?{currency:baseline.currency,balance:baseline.balance}:baseline);if(!current())return;
            const proposal={};for(const [key]of fields)if(result.values[key]!=null)proposal[key]=parseUserValue(result.values[key],key);
            if(!Object.keys(proposal).length)throw new Error(L('No values found','No values found'));
            for(const [key,value]of Object.entries(proposal))form.elements[key].value=value;
            status.textContent=L('Suggestion ready. Review it and tap Save. ','Proposal ready. Review and save. ')+result.reason;
        }catch(error){if(current())status.textContent=error.message;}finally{busy=false;if(shade.isConnected)form.querySelectorAll('input,button').forEach(el=>el.disabled=false);}
    };
}
