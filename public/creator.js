const form=document.querySelector('form'),message=document.querySelector('[role=status]')
const code=location.hash.slice(1)
if(!code){form.hidden=true;message.textContent='Open the full private link in your invitation.'}
form.onsubmit=async event=>{
 event.preventDefault()
 const button=form.querySelector('button')
 button.disabled=true
 try{
  const r=await fetch('/api/creator',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,...Object.fromEntries(new FormData(form))})})
  if(!r.ok)throw Error((await r.json()).error||'Please try again.')
  form.hidden=true
  message.textContent='Check your inbox for your private gift link. If it doesn’t arrive, use Find an existing gift below.'
  history.replaceState(null,'',location.pathname)
 }catch(error){message.textContent=error.message;button.disabled=false}
}
