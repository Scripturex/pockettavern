import { webState, openWebPage } from './web.js';
import { getMeta, saveMeta, getThread, getThreadList, isSmsBlocked } from './state.js';
import { generatePhoneQuiz, generatePhoneQuizPartner, logSocialToChat, getUserName } from './social.js';
import { lang } from './i18n.js';
const L=(ru,en)=>lang()==='en'?en:ru;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cut=(v,n)=>String(v??'').trim().slice(0,n);
const generating=new WeakSet(),running=new WeakSet(),drafts=new WeakMap();
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function templates(){
    const result=(id,ru,en,textRu,textEn)=>({id,title:L(ru,en),text:L(textRu,textEn)});
    const q=(textRu,textEn,choices)=>({text:L(textRu,textEn),choices:choices.map((c,i)=>({id:String(i),text:L(c[0],c[1]),result:c[2]}))});
    const relax=[
        result('city','Thrill seeker','An explorer','You want new places and little discoveries. Even a familiar town can surprise you.','New places and small discoveries sound inviting. Even a familiar city can surprise you.'),
        result('nature','Lover of open space','An open-air soul','A walk, fresh air and nowhere to rush: that\'s your happy place.','Fresh air, a walk and no rush make a lovely day.'),
        result('cozy','Keeper of cozy','A cozy soul','Warmth, a good movie and your people nearby: the evening\'s already a win.','Warmth, a good film and your favorite people make a lovely evening.')
    ];
    const weekend=[
        q('Your day off starts. Where do you want to go?','A free day begins. Where do you want to go?', [['To an exhibit','An exhibition','city'],['To the park','A park','nature'],['Coffee, then home','Coffee, then home','cozy']]),
        q('What do you bring?','What will you bring?', [['A camera for finds','A camera for discoveries','city'],['Comfy shoes','Comfortable shoes','nature'],['Your favorite book','A favorite book','cozy']]),
        q('It starts raining. New plan?','It starts raining. New plan?', [['Find an unusual café','Find an unusual café','city'],['Walk under an umbrella','Take an umbrella walk','nature'],['Blanket and a movie','A blanket and a film','cozy']]),
        q('Perfect snack?','An ideal snack?', [['Try something new','Try something new','city'],['A picnic outside','An outdoor picnic','nature'],['Something homemade','Something homemade','cozy']]),
        q('What do you want to remember about the evening?','What do you want to remember?', [['An unexpected find','An unexpected discovery','city'],['A beautiful sunset','A beautiful sunset','nature'],['A warm conversation','A warm conversation','cozy']])
    ];
    const date=[
        q('The date starts with…','A date begins with…',[['A spontaneous route','A spontaneous route','city'],['An unhurried walk','An unhurried walk','nature'],['A quiet, cozy place','A quiet cozy place','cozy']]),
        q('How do you surprise each other?','How would you surprise each other?',[['Find something new to try','Find a new experience','city'],['Show a favorite view','Share a favorite view','nature'],['Cook something together','Cook something together','cozy']]),
        q('The evening didn\'t go to plan. What now?','The evening changes plans. What next?',[['Improvise','Improvise','city'],['Just keep walking','Keep walking','nature'],['Find somewhere calm','Find somewhere calm','cozy']]),
        q('Which moment is the best?','Which moment feels best?',[['Laughing at something unexpected','Laughing at a surprise','city'],['Being quiet together, looking around','Sharing a quiet view','nature'],['A real heart-to-heart','A heartfelt conversation','cozy']]),
        q('How do you end the date?','How will the date end?',[['Plan the next adventure','Plan the next adventure','city'],['Take the long way home','Take the long way home','nature'],['One more cup of tea','One more cup of tea','cozy']])
    ];
    const habits=[
        q('You\'ve got two free hours. What first?','You have two spare hours. What first?',[['See what\'s going on in town','See what is happening in town','city'],['Go out for some air','Go get some fresh air','nature'],['Finally get comfy','Finally get comfortable','cozy']]),
        q('What would you add to an ordinary day?','What would improve an ordinary day?',[['A little surprise','A small surprise','city'],['More light and air','More daylight and fresh air','nature'],['More calm','More calm','cozy']]),
        q('What\'s the nicest text to get?','What message would you enjoy?',[['Want to explore somewhere new?','Want to explore somewhere new?','city'],['Want to go for a walk?','Want to take a walk?','nature'],['I\'m here, tell me everything','I am here. Tell me.','cozy']]),
        q('What sticks with you in a new place?','What do you remember about a new place?',[['Unusual details','Unusual details','city'],['The view and the sense of space','The view and open space','nature'],['The vibe and the people','The atmosphere and people','cozy']]),
        q('A nice bedtime ritual?','A pleasant bedtime ritual?',[['Plan tomorrow','Dream up tomorrow’s plans','city'],['Look at the night sky','Look at the evening sky','nature'],['Tea and a talk','Tea and conversation','cozy']])
    ];
    return [
        {id:'weekend',title:L('Your perfect day off','Your ideal day off'),summary:L('Five small choices for one big free day.','Five small choices for a lovely free day.'),questions:weekend,results:relax,icon:'fa-sun'},
        {id:'date',title:L('What kind of date suits you?','What is your kind of date?'),summary:L('Pick your evening and see how much your wishes match.','Choose an evening and compare what you both enjoy.'),questions:date,results:relax,icon:'fa-heart'},
        {id:'habits',title:L('Little habits','Little habits'),summary:L('Find out which little things make the day nicer for each of you.','Find out which small things make your days better.'),questions:habits,results:relax,icon:'fa-mug-saucer'}
    ].map(t=>({...t,questions:t.questions.map((q,i)=>({...q,id:'q'+(i+1)}))}));
}
export function normalizePhoneQuiz(raw){
    const results=(Array.isArray(raw?.results)?raw.results:[]).slice(0,5).map((r,i)=>({id:cut(r.id||String(i),30),title:cut(r.title,90),text:cut(r.text,500)})).filter(r=>r.title);
    if(results.length<2||new Set(results.map(r=>r.id)).size!==results.length)throw new Error(L('Couldn\'t read the quiz results','Invalid quiz results'));
    const questions=(Array.isArray(raw?.questions)?raw.questions:[]).slice(0,8).map((q,i)=>{
        const choices=(Array.isArray(q.choices)?q.choices:[]).slice(0,4).map((c,j)=>({id:'c'+j,text:cut(c.text,180),result:results.some(r=>r.id===String(c.result))?String(c.result):results[j%results.length].id})).filter(c=>c.text);
        return {id:'q'+i,text:cut(q.text,260),choices};
    }).filter(q=>q.text&&q.choices.length>=2);
    if(questions.length<3)throw new Error(L('The quiz has too few questions','Too few quiz questions'));
    return {title:cut(raw.title,120)||L('New quiz','New quiz'),summary:cut(raw.summary,400),questions,results};
}
function pool(){const {w,session}=webState();return session.private?session.pages:w.pages;}
function runs(){const {w,session}=webState(),target=session.private?session:w;if(!target.quizRuns||typeof target.quizRuns!=='object')target.quizRuns={};return target.quizRuns;}
function save(){if(!webState().session.private)saveMeta();}
function addPage(quiz,key=''){
    const id=key||'quiz:'+uid(),pages=pool();let page=pages.find(p=>p.id===id);
    if(!page){page={id,kind:'quiz',url:'https://quizzes.test/'+id.replace(/:/g,'/'),title:quiz.title,summary:quiz.summary,paragraphs:[],quiz};pages.push(page);save();}
    openWebPage(page.id);return page;
}
export function quizHubHTML(){
    const saved=pool().filter(p=>p.kind==='quiz'&&!p.id.startsWith('quiz:built:'));
    return '<div class="gp-quiz-hub"><span class="gp-web-eyebrow">'+L('LITTLE DISCOVERIES','LITTLE DISCOVERIES')+'</span><h1>'+L('Which one<br>would you pick?','What would<br>you choose?')+'</h1><p>'+L('Take it alone or with a contact. The character\'s answers show up after you choose.','Play solo or with a contact. Their answers appear after your choice.')+'</p>'+
        '<div class="gp-quiz-catalog">'+templates().map(t=>'<button data-quiz-template="'+t.id+'"><i class="fa-solid '+t.icon+'"></i><span><b>'+esc(t.title)+'</b><small>'+esc(t.summary)+'</small></span><i class="fa-solid fa-chevron-right"></i></button>').join('')+'</div>'+
        '<form id="gp-web-quiz-create"><label>'+L('Make a quiz on any topic','Create a quiz on your topic')+'</label><div><input id="gp-web-quiz-topic" maxlength="160" value="'+esc(drafts.get(getMeta())||'')+'" placeholder="'+L('For example: which mythical creature are you','For example: which mythical creature are you?')+'"><button type="submit" '+(generating.has(getMeta())?'disabled':'')+'><i class="fa-solid '+(generating.has(getMeta())?'fa-spinner fa-spin':'fa-wand-magic-sparkles')+'"></i></button></div></form>'+
        (saved.length?'<h2>'+L('Your quizzes','Your quizzes')+'</h2>'+saved.map(p=>'<button class="gp-quiz-saved" data-open-page="'+esc(p.id)+'">'+esc(p.title)+'</button>').join(''):'')+'</div>';
}
function resultFor(quiz,answers){
    const counts=new Map(quiz.results.map(r=>[r.id,0]));
    for(const q of quiz.questions){const chosen=q.choices.find(c=>c.id===answers[q.id]);if(chosen)counts.set(chosen.result,(counts.get(chosen.result)||0)+1);}
    return [...quiz.results].sort((a,b)=>(counts.get(b.id)||0)-(counts.get(a.id)||0))[0];
}
export function quizShareText(page){
    const r=runs()[page.id];if(!r?.finished)return [page.title,page.summary,page.url].join('\n');
    const mine=resultFor(page.quiz,r.answers);
    const lines=[page.title,L('My result: ','My result: ')+mine.title,mine.text];
    if(r.partnerKey){const theirs=resultFor(page.quiz,r.partnerAnswers);lines.push(r.partnerLabel+': '+theirs.title,L('Matching answers: ','Matching choices: ')+page.quiz.questions.filter(q=>r.answers[q.id]===r.partnerAnswers[q.id]).length+'/'+page.quiz.questions.length);}
    lines.push(page.url);return lines.join('\n').slice(0,1600);
}
export function quizPageHTML(page){
    const quiz=page.quiz,r=runs()[page.id];
    const heading='<div class="gp-quiz-heading"><button class="gp-web-textbutton" data-web-action="quizzes">‹ '+L('All quizzes','All quizzes')+'</button><span class="gp-web-eyebrow">'+L('A QUIZ FOR THE MOOD','JUST FOR FUN')+'</span><h1>'+esc(page.title)+'</h1><p>'+esc(page.summary)+'</p></div>';
    if(!r)return heading+'<div class="gp-quiz-intro"><button class="gp-web-primary" data-quiz-start="">'+L('Take it alone','Play solo')+'</button><label>'+L('Or take it together','Or play together')+'<select id="gp-web-quiz-partner"><option value="">'+L('Pick a contact','Choose a contact')+'</option>'+getThreadList().filter(t=>!t.isGroup&&!isSmsBlocked(t.key)).map(t=>'<option value="'+esc(t.key)+'">'+esc(t.name)+'</option>').join('')+'</select></label><button class="gp-home-primary" data-quiz-together>'+L('Invite and start','Invite and start')+'</button><small>'+L(quiz.questions.length+' questions · progress is saved in this tab',quiz.questions.length+' questions · progress stays in this tab')+'</small></div>';
    if(running.has(r))return heading+'<div class="gp-quiz-wait"><i class="fa-solid fa-spinner fa-spin"></i><b>'+esc(r.partnerLabel)+L(' is picking answers…',' is choosing answers…')+'</b><p>'+L('We\'re not showing them your answers yet.','Your choices have not been shown yet.')+'</p></div>';
    if(r.error||r.pending||r.busy)return heading+'<div class="gp-web-error">'+esc(r.error||L('The character\'s answers aren\'t ready. Start again.','The character’s answers are not ready. Please restart.'))+'</div><div class="gp-quiz-intro"><button class="gp-web-primary" data-quiz-start="'+esc(r.partnerKey)+'">'+L('Try again','Try again')+'</button><button class="gp-home-primary" data-quiz-reset>'+L('Pick another mode','Choose another mode')+'</button></div>';
    if(r.finished){
        const mine=resultFor(quiz,r.answers),theirs=r.partnerKey?resultFor(quiz,r.partnerAnswers):null;
        const matches=quiz.questions.filter(q=>r.answers[q.id]===r.partnerAnswers[q.id]).length;
        return heading+'<div class="gp-quiz-results"><div class="gp-quiz-result"><span>'+L('YOUR RESULT','YOUR RESULT')+'</span><h2>'+esc(mine.title)+'</h2><p>'+esc(mine.text)+'</p></div>'+
            (theirs?'<div class="gp-quiz-result"><span>'+esc(r.partnerLabel)+'</span><h2>'+esc(theirs.title)+'</h2><p>'+esc(theirs.text)+'</p></div><div class="gp-quiz-match"><b>'+matches+' / '+quiz.questions.length+'</b><span>'+L('answers matched','matching choices')+'</span></div>':'')+
            '<div class="gp-quiz-review">'+quiz.questions.map(q=>'<details><summary>'+esc(q.text)+'</summary><p>'+L('Your choice: ','Your choice: ')+esc(q.choices.find(c=>c.id===r.answers[q.id])?.text||'')+'</p>'+(r.partnerKey?'<p>'+esc(r.partnerLabel)+': '+esc(q.choices.find(c=>c.id===r.partnerAnswers[q.id])?.text||'')+'</p><small>'+esc(r.partnerComments[q.id]||'')+'</small>':'')+'</details>').join('')+'</div>'+
            '<button class="gp-web-primary" data-web-action="share">'+L('Share result','Share results')+'</button><button class="gp-web-textbutton" data-quiz-reset>'+L('Take it again','Play again')+'</button></div>';
    }
    const index=Math.min(r.index||0,quiz.questions.length-1),q=quiz.questions[index],chosen=r.answers[q.id],partnerChosen=r.partnerAnswers[q.id];
    return heading+'<div class="gp-quiz-question"><div class="gp-quiz-progress"><span>'+L('Question ','Question ')+(index+1)+' / '+quiz.questions.length+'</span>'+(r.partnerKey?'<b>'+esc(r.partnerLabel)+'</b>':'')+'</div><div class="gp-quiz-progressbar"><span style="width:'+((index+1)/quiz.questions.length*100)+'%"></span></div><h2>'+esc(q.text)+'</h2><div class="gp-quiz-choices">'+q.choices.map(c=>'<button data-quiz-choice="'+esc(c.id)+'" class="'+(chosen===c.id?'gp-selected':'')+'" '+(chosen!==undefined?'disabled':'')+'>'+esc(c.text)+'</button>').join('')+'</div>'+
        (chosen!==undefined&&r.partnerKey?'<div class="gp-quiz-partner-answer"><b>'+esc(r.partnerLabel)+'</b><span>'+esc(q.choices.find(c=>c.id===partnerChosen)?.text||'')+'</span><p>'+esc(r.partnerComments[q.id]||'')+'</p></div>':'')+
        '<div class="gp-quiz-next">'+(chosen!==undefined?'<button class="gp-web-textbutton" data-quiz-change>'+L('Change answer','Change choice')+'</button><button class="gp-web-primary" data-quiz-next>'+L(index===quiz.questions.length-1?'Result':'Next',index===quiz.questions.length-1?'Results':'Next')+'</button>':'')+'</div></div>';
}
async function startQuiz(page,key,api){
    const {root,session}=webState(),privateMode=session.private,contact=key?getThread(key):null;
    if(key&&!contact)throw new Error(L('Pick an existing contact','Choose an existing contact'));
    const run={id:uid(),partnerKey:contact?.key||'',partnerLabel:contact?.name||'',partnerName:contact?.originalName||'',answers:{},partnerAnswers:{},partnerComments:{},index:0,pending:!!contact,finished:false};
    runs()[page.id]=run;if(contact)running.add(run);save();api.render();
    if(!contact)return;
    try{
        const answers=await generatePhoneQuizPartner(contact,page.quiz);
        if(getMeta()!==root||webState().session.private!==privateMode||runs()[page.id]!==run)return;
        for(const q of page.quiz.questions){
            const answer=answers.find(a=>a.questionId===q.id);
            if(!answer||!q.choices.some(c=>c.id===answer.choiceId))throw new Error(L('The character\'s answers didn\'t match the quiz options. Try again.','The character returned invalid choices. Please try again.'));
            run.partnerAnswers[q.id]=answer.choiceId;run.partnerComments[q.id]=cut(answer.text,350);
        }
        run.pending=false;
    }catch(e){if(getMeta()===root&&runs()[page.id]===run)run.error=String(e?.message||e).slice(0,250);}
    finally{running.delete(run);if(getMeta()===root&&webState().session.private===privateMode&&runs()[page.id]===run){save();api.render();}}
}
function record(page,run,api){
    if(run.recorded||webState().session.private)return;run.recorded=true;
    const lines=page.quiz.questions.map(q=>q.text+' | '+getUserName()+': '+(q.choices.find(c=>c.id===run.answers[q.id])?.text||'')+(run.partnerKey?' | '+run.partnerName+': '+(q.choices.find(c=>c.id===run.partnerAnswers[q.id])?.text||''):'')).join('\n');
    logSocialToChat(getUserName()+' takes the quiz “'+page.title+'»'+(run.partnerKey?' together with '+run.partnerName+' (in contacts: '+run.partnerLabel+')':'')+'. '+quizShareText(page)+'\n'+lines,{priv:true,marker:'quiz:'+run.id});api.changed();save();
}
export async function createBrowserQuiz(topic,api,v){
    const {root,session}=webState(),privateMode=session.private;topic=cut(topic,160);
    if(!topic)throw new Error(L('Write a quiz topic','Enter a quiz topic'));if(generating.has(root))return;
    generating.add(root);v.error='';api.render();
    try{
        const raw=await generatePhoneQuiz(topic);
        if(getMeta()!==root||webState().session.private!==privateMode)return;
        addPage(normalizePhoneQuiz(raw));v.panel='';
    }catch(e){if(getMeta()===root)v.error=String(e?.message||e).slice(0,250);}
    finally{generating.delete(root);if(getMeta()===root)api.render();}
}
export function bindBrowserQuizzes(screen,api,v,page){
    screen.querySelectorAll('[data-quiz-template]').forEach(b=>b.onclick=()=>{const t=templates().find(t=>t.id===b.dataset.quizTemplate);if(t){addPage(t,'quiz:built:'+t.id+':'+lang());v.panel='';api.render();}});
    const form=screen.querySelector('#gp-web-quiz-create');
    if(form){const input=form.querySelector('input');input.oninput=()=>drafts.set(getMeta(),input.value);form.onsubmit=e=>{e.preventDefault();createBrowserQuiz(input.value,api,v).catch(e=>api.toast(e.message));};}
    if(page?.kind!=='quiz')return;
    screen.querySelectorAll('[data-quiz-start]').forEach(b=>b.onclick=()=>startQuiz(page,b.dataset.quizStart,api).catch(e=>api.toast(e.message)));
    screen.querySelector('[data-quiz-together]')?.addEventListener('click',()=>{const key=screen.querySelector('#gp-web-quiz-partner').value;if(!key){api.toast(L('Pick a contact','Choose a contact'));return;}startQuiz(page,key,api).catch(e=>api.toast(e.message));});
    screen.querySelector('[data-quiz-reset]')?.addEventListener('click',()=>{delete runs()[page.id];save();api.render();});
    screen.querySelectorAll('[data-quiz-choice]').forEach(b=>b.onclick=()=>{
        const r=runs()[page.id],q=page.quiz.questions[r.index];if(running.has(r)||r.pending||r.answers[q.id]!==undefined)return;r.answers[q.id]=b.dataset.quizChoice;save();api.render();
    });
    screen.querySelector('[data-quiz-change]')?.addEventListener('click',()=>{const r=runs()[page.id];delete r.answers[page.quiz.questions[r.index].id];save();api.render();});
    screen.querySelector('[data-quiz-next]')?.addEventListener('click',()=>{const r=runs()[page.id];if(r.index>=page.quiz.questions.length-1){r.finished=true;record(page,r,api);}else r.index++;save();api.render();});
}

