// Send the same public Formspree form via AJAX, using compact form steps.
const form=document.getElementById('feedbackForm'), button=document.getElementById('submitFeedback'),
 status=document.getElementById('feedbackStatus'),previous=document.getElementById('feedbackPrev'),
 next=document.getElementById('feedbackNext'),page=document.getElementById('feedbackPage'),
 steps=[...form.querySelectorAll('.feedback-step')],messageInput=document.getElementById('feedbackMessage'),
 email=document.getElementById('feedbackEmail');
let step=0;
function message(text,error=false){status.textContent=text;status.classList.toggle('error',error)}
function setStep(n){step=n;steps.forEach((el,i)=>el.hidden=i!==step);page.textContent=(step+1)+' / '+steps.length;previous.hidden=step===0;next.hidden=step===steps.length-1;button.hidden=!next.hidden}
function validMessage(){if(!messageInput.value.trim()){message('Please enter a feedback message.',true);messageInput.focus();return false}return messageInput.reportValidity()}
function advance(){if(step===1&&!validMessage())return;message('');setStep(Math.min(2,step+1))}
next.onclick=advance;previous.onclick=()=>{message('');setStep(Math.max(0,step-1))};
form.addEventListener('submit',async e=>{
 e.preventDefault();
 if(button.disabled)return;
 if(step!==2){advance();return}
 if(!messageInput.value.trim()||!messageInput.validity.valid){setStep(1);validMessage();return}
 if(!email.reportValidity())return;
 const data=new FormData(form);
 data.set('message',messageInput.value.trim());
 if(!email.value.trim())data.delete('email');
 button.disabled=previous.disabled=true;button.textContent='Sending…';message('');
 try{
  const response=await fetch(form.action,{method:'POST',body:data,headers:{Accept:'application/json'}});
  if(!response.ok)throw new Error('Feedback not accepted');
  form.reset();setStep(0);message('Thanks! Your feedback has been submitted.');
 }catch(err){message('Feedback could not be sent. Please try again. Your message is still here.',true)}
 finally{button.disabled=previous.disabled=false;button.textContent='Send feedback'}
});
setStep(0);
