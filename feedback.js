// The public Formspree endpoint lives in the HTML form action, not a private email.
const form=document.getElementById('feedbackForm');
const button=document.getElementById('submitFeedback');
const status=document.getElementById('feedbackStatus');
function message(text,error=false){status.textContent=text;status.classList.toggle('error',error)}
form.addEventListener('submit', async e=>{
 e.preventDefault();
 if(button.disabled||!form.reportValidity())return;
 const data=new FormData(form);
 const text=String(data.get('message')||'').trim();
 if(!text){message('Please enter a feedback message.',true);return}
 data.set('message',text);
 if(!String(data.get('email')||'').trim())data.delete('email');
 button.disabled=true;button.textContent='Sending…';message('');
 try{
  const response=await fetch(form.action,{method:'POST',body:data,headers:{Accept:'application/json'}});
  if(!response.ok)throw new Error('Feedback not accepted');
  form.reset();message('Thanks! Your feedback has been submitted.');
 }catch(err){message('Feedback could not be sent. Please try again. Your message is still here.',true)}
 finally{button.disabled=false;button.textContent='Send feedback'}
});
