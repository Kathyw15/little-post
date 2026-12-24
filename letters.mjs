const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))

export function letter(type,{site,oid,gift,name,expires,token}){
 const date=new Date(expires).toUTCString()
 const login=type==='login'
 const url=site+'/'+(gift?'?status='+encodeURIComponent(gift):'')+'#access='+token
 const contact=site+'/contact.html'+(oid?'?order='+encodeURIComponent(oid):'')
 const child=name?.trim()||'your little one'
 const [subject,heading,button,picture,before,after=[]]={
  paid:['Let’s make something special together','Behind every little bit of magic is you.','Customize my gift',2,[
   'Thank you for letting us be a small part of your holiday tradition.',
   'You’ve put so much thought into each of your elf’s little adventures. Now let’s turn those moments into something your child can hold onto.',
   'Choose your elf, add your favorite photos, and we’ll take care of the rest.']],
  proof:['We have something special to show you','Look what we’ve made together.','Take a look',1,[
   'We’ve turned your elf’s little adventures into a coloring book, a goodbye video, and a special award for '+child+'.',
   'Take a moment to flip through the pages and watch the video. We hope you can already picture the smile on their face.',
   'When everything feels just right, give us your final approval.']],
  login:['Your ColorElves sign-in link','Welcome back.','View my orders',0,[
   'Here’s your private link to pick up where you left off and find all your little creations.'],[
   'This link expires in 15 minutes and can only be used once.',
   'If you didn’t request this email, you can simply ignore it.']],
  shipped:['A little something is on its way','Special delivery for '+child+'.','Track my package',2,[
   'Your little one’s book has been printed, packed, and is now on its way to your home.',
   'You might want to keep an eye on the mailbox before they do. After all, we have a little secret to keep.']],
  approved:['A little piece of this holiday to keep','For all the times they’ll miss their elf.','Download my gifts',3,[
   'One day, they might forget exactly where their elf hid or what mischief they got up to.',
   'But they’ll always have these pages to look back on.',
   'Your coloring book, goodbye video, and award certificate are ready to take home.'],[
   'Thank you for letting us help you keep the magic a little longer.']],
  reminder:['Have you saved your little keepsakes?','A gentle reminder.','Save my gifts',0,[
   'We know how busy the holidays can get, so we wanted to make sure you have everything saved.',
   'Your files will be available for three more days, until '+date+'.'],[
   'We hope these little keepsakes bring smiles for many holidays to come.']]
 }[type]
 const sign=login?'Warmly,':'With love,'
 const privacy=login?'':'Your private order link is available until '+date+'. Please keep this link to yourself.'
 const footer='© ColorElves · Made with care for the people who make the magic.'
 const text=[heading,...before,button+'\n'+url,...after,sign+'\nThe ColorElves Team',privacy,'Got a question? Contact us\n'+contact,footer].filter(Boolean).join('\n\n')
 const paragraphs=lines=>lines.map(s=>'<p style="margin:0 0 16px">'+escape(s)+'</p>').join('')
 const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(subject)}</title></head>
<body style="margin:0;background:#f4efe5"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:18px 8px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#fffaf0" style="max-width:540px;border-top:5px solid #16493e;border-radius:14px">
<tr><td align="center" style="padding:24px 20px 16px;color:#aa3024;font:bold italic 23px Georgia,serif"><img src="${site}/mail/elf.png" width="32" alt="" style="vertical-align:middle"> ColorElves</td></tr>
<tr><td align="center" style="padding:0 7% 24px;color:#253c48;font:16px/25px Arial,sans-serif">
<img src="${site}/mail/holiday-${picture}.png" width="72" height="72" alt="">
<h1 style="margin:12px 0 22px;font:normal 31px/36px Georgia,serif;color:#144b3f">${escape(heading)}</h1>
${paragraphs(before)}
<table role="presentation" cellspacing="0" cellpadding="0" align="center"><tr><td style="padding:6px 0 22px"><a href="${escape(url)}" style="display:inline-block;padding:14px 24px;background:#af3124;border-radius:32px;color:white;font:bold 16px/22px Arial,sans-serif;text-decoration:none">${escape(button)} &nbsp;→</a></td></tr></table>
${paragraphs(after)}<div style="font:italic 18px/25px Georgia,serif;color:#184e40">${sign}<br>The ColorElves Team</div></td></tr>
<tr><td align="center" style="padding:18px 7%;border-top:1px dashed #d8c6a7;color:#60665f;font:12px/19px Arial,sans-serif">${privacy?escape(privacy)+'<br><br>':''}Got a question? <a href="${escape(contact)}" style="color:#17493e">Contact us</a><br>${footer}</td></tr>
</table></td></tr></table></body></html>`
 return {subject,text,html}
}
