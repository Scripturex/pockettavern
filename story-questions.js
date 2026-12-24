import { getMeta, getSettings, saveMeta } from './state.js';
import { generateStoryQuestions, addStory, getStories, logSocialToChat, getUserName } from './social.js';
import { openPhoneSheet, closePhoneSheet } from './phone-modal.js';
import { checkPostingTasks } from './posting-tasks.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function storyQuestionHtml(st,isMine) {
    return (st.questionAnswer?'<div class="gp-story-question-card"><small>Anonymous question</small><b>'+esc(st.questionAnswer.question)+'</b><p>'+esc(st.questionAnswer.answer)+'</p></div>':'')+
        (st.questionPrompt?'<button type="button" class="gp-story-question-card" data-story-questions><small>Anonymous questions'+(st.questionsEnabled?'':' · off')+'</small><b>'+esc(st.questionPrompt)+'</b>'+(isMine?'<span>Answer · '+(st.questions||[]).filter(q=>!q.answered).length+'</span>':'')+'</button>':'');
}
export function openStoryQuestions(host,st,api) {
    if(st.ak!=='user')return;
    const owner=getMeta(),version=getSettings().phoneActivityVersion;
    const shade=openPhoneSheet(host,'Anonymous questions','<div class="gp-group-composer" data-question-body></div>',host.dataset.phoneView||'igstory');
    let busy=false,message='';
    const current=()=>getMeta()===owner&&shade.isConnected&&getStories().includes(st);
    function paint(){
        if(!current())return;const body=shade.querySelector('[data-question-body]');
        body.innerHTML='<label><input type="checkbox" data-questions-enabled '+(st.questionsEnabled?'checked':'')+'> Take questions on this story</label><p>'+(getSettings().storyQuestionsEnabled===false?'Questions are disabled in phone settings.':'Questions are collected only when you tap the button. There are no automatic messages.')+'</p><button type="button" class="gp-web-primary" data-questions-fetch '+(!st.questionsEnabled||busy||getSettings().storyQuestionsEnabled===false?'disabled':'')+'>'+(busy?'Collecting…':'Collect questions')+'</button><p role="status">'+esc(message)+'</p>'+(st.questions||[]).map(q=>'<article class="gp-question-entry"><small>Anonymous question</small><p>'+esc(q.text)+'</p>'+(q.answered?'<small>Answer posted</small>':'<button type="button" class="gp-web-textbutton" data-answer="'+esc(q.id)+'">Answer in a story</button>')+'</article>').join('');
        body.querySelector('[data-questions-enabled]').onchange=e=>{st.questionsEnabled=e.target.checked;st.questionsRevision=(st.questionsRevision||0)+1;saveMeta();paint();api.changed();};
        body.querySelector('[data-questions-fetch]').onclick=async()=>{
            if(busy||!st.questionsEnabled||getSettings().storyQuestionsEnabled===false)return;busy=true;const revision=st.questionsRevision||0;message='';paint();
            try{const questions=await generateStoryQuestions(st);if(!current()||!st.questionsEnabled||getSettings().storyQuestionsEnabled===false||revision!==(st.questionsRevision||0)||version!==getSettings().phoneActivityVersion)return;
                st.questions||=[];const known=new Set(st.questions.map(q=>q.text.toLowerCase()));
                for(const text of questions)if(!known.has(text.toLowerCase())&&st.questions.length<50){known.add(text.toLowerCase());st.questions.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),text,answered:false});}
                saveMeta();message='Questions saved.';
            }catch(error){message=error.message;}finally{busy=false;paint();}
        };
        body.querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>{
            const q=st.questions.find(q=>q.id===b.dataset.answer);if(!q||q.answered)return;
            const answerShade=openPhoneSheet(host,'Reply in a story','<form class="gp-group-composer"><p>'+esc(q.text)+'</p><textarea name="answer" maxlength="1000" rows="5" placeholder="Your answer" required></textarea><button type="submit" class="gp-web-primary">Post answer</button></form>',host.dataset.phoneView||'igstory');
            answerShade.querySelector('form').onsubmit=e=>{e.preventDefault();const answer=e.target.elements.answer.value.trim();if(!answer||getMeta()!==owner||!getStories().includes(st)||q.answered)return;
                const story=addStory({image:st.image,imgDesc:st.imgDesc,caption:'',questionAnswer:{question:q.text,answer}});q.answered=true;q.answerStoryId=story.id;saveMeta();closePhoneSheet(answerShade);api.changed();api.render();
                checkPostingTasks().catch(error=>console.warn('[Phone] answer task check:',error));
                Promise.resolve(logSocialToChat(`${getUserName()} answers an anonymous question in an Instagram story: “${q.text}»: «${answer}”. Nobody knows who asked.`)).catch(()=>{});
            };
        });
    }
    paint();
}
