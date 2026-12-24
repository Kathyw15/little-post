// Render once at build time in a browser canvas. Coordinates in hundredths of an inch.
function activity(i,right){
 const themes=[
 ['A hat for my elf','I lost my hat in a snowdrift.','Give my new one a pattern so bright','I can spot it from the moon.','My winter hat','Add stripes, stars or a fluffy trim.'],
 ['The cookie crew','Two cookies escaped from the tin.','Draw their funniest faces and dress','them up for a holiday party.','Gingerbread friends','Decorate each cookie with icing.'],
 ['Snow day','I rolled three snowballs before breakfast.','What should we call our new friend?','Draw a snowy place for us to play.','My snow friend','Add a face, buttons and a name.'],
 ['Lights out','The tree went dark just as I sneezed.','Can you light it up with your colors?','Save a branch for my tiny bell.','Trim the tree','Draw ornaments and a string of lights.'],
 ['Parcel patrol','I wrapped a present for someone kind.','Imagine what might fit inside.','Draw a clue on the wrapping paper.','A secret surprise','Design the paper and write a gift tag.'],
 ['Mittens for two','One mitten got lost on the sled.','Make a matching pair for me.','Try using just three colors.','Match my mittens','Copy your pattern onto the other mitten.'],
 ['A snowy street','I followed a trail of tiny footprints.','They led me to a sweet little cottage.','Who do you think lives inside?','A cozy cottage','Add windows, a door and footprints.'],
 ['Star collector','I caught a handful of falling stars.','Make a wish for someone you love.','Draw that wish inside the biggest star.','A sky of wishes','Connect the stars to make a picture.'],
 ['Cocoa break','My mug is bigger than my bathtub!','What would you put on top?','I vote for a mountain of marshmallows.','My cocoa recipe','Draw the toppings and decorate the cup.'],
 ['Stocking hunt','I found a hiding spot by the fire.','Draw me peeking out of the top.','Can you hide a candy cane, too?','Peekaboo!','Fill the stocking with little surprises.'],
 ['The ornament shop','We need three new decorations.','Make one for you, one for me','and one for a friend.','Our decorations','Give each ornament a different design.'],
 ['Until next time','I’m tucking our adventures into my bag.','Which one made you laugh the most?','Draw it here so I can take it home.','My favorite memory','Draw our best day together.']
 ]
 const [title,...lines]=themes[i]
 const c=document.createElement('canvas');c.width=2550;c.height=3300
 const g=c.getContext('2d');g.scale(3,3);g.lineJoin='round';g.lineCap='round'
 const green='#104834',red='#ac302b',gold='#c8943c',ink='#151515',accent=i%2?red:green
 const text=(s,y,font,color)=>{g.font=font;g.fillStyle=color;g.textAlign='center';g.fillText(s,425,y,640)}
 function line(d){g.stroke(new Path2D(d))}
 function circle(x,y,r){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke()}
 function star(x,y,r){
  g.beginPath()
  for(let j=0;j<10;j++){let a=j*Math.PI/5,b=j%2?r*.47:r;g.lineTo(x+Math.sin(a)*b,y-Math.cos(a)*b)}
  g.closePath();g.stroke()
 }
 function art(){
  switch(i){
   case 0:line('M195 772 Q425 817 655 772 L655 668 Q425 709 195 668 Z M210 668 Q235 230 514 390 Q654 446 676 545 Q563 465 515 514 L639 668');circle(677,598,52);break
   case 1:for(const x of [278,572]){g.save();g.translate(x,555);g.rotate(x<400?-.16:.16);line('M-43 -66 A85 85 0 1 1 43 -66 L113 -40 Q163 28 81 38 L58 27 L102 167 Q60 240 12 178 L0 128 L-12 178 Q-60 240 -102 167 L-58 27 L-81 38 Q-163 28 -113 -40 Z');g.restore()}break
   case 2:circle(425,433,98);line('M360 507 C260 546 282 643 318 675 C160 898 690 898 532 675 C568 643 590 546 490 507 M318 675 Q425 700 532 675 M291 583 L180 500 L178 451 M180 500 L137 503 M559 583 L670 500 L672 451 M670 500 L713 503');break
   case 3:star(425,337,61);line('M425 396 L260 553 H328 L207 686 H285 L148 832 H702 L565 686 H643 L522 553 H590 Z M392 832 V895 H458 V832');break
   case 4:line('M192 521 H658 V598 H192 Z M214 598 V860 H636 V598 M385 521 V860 M465 521 V860 M425 521 C100 490 352 212 425 521 C750 490 498 212 425 521');break
   case 5:for(const k of [1,-1]){g.save();g.translate(425,0);g.scale(k,1);line('M60 701 L60 625 Q-44 438 99 521 L99 425 C99 284 264 312 264 441 V701 Z M60 701 V785 H264 V701');g.restore()}break
   case 6:line('M145 584 L425 321 L705 584 H145 M191 584 V825 H659 V584 M541 430 V344 H620 V504');break
   case 7:star(425,611,221);star(214,369,67);star(650,390,56);star(196,809,44);star(635,860,51);break
   case 8:line('M198 485 H560 V731 Q560 835 379 835 Q198 835 198 731 Z M560 533 C766 465 766 790 560 740 M560 583 C694 530 694 732 560 690');break
   case 9:line('M335 355 H667 V478 H335 Z M361 478 V658 H263 C80 658 116 866 264 866 H526 Q641 866 641 746 V478 M242 660 Q334 748 242 864 M641 740 Q514 743 515 865');break
   case 10:for(const [x,y] of [[278,510],[572,510],[425,787]]){circle(x,y,123);line('M'+(x-23)+' '+(y-122)+'v-32h46v32m-23 -32V266')}break
   case 11:g.strokeRect(148,322,554,548);break
  }
 }
 g.fillStyle=right?'white':'#fff9e9';g.fillRect(0,0,850,1100)
 g.strokeStyle=right?ink:accent;g.lineWidth=3;g.strokeRect(70,70,710,960)
 text(right?'✦   M Y   S K E T C H B O O K   ✦':'✦   E L F   P O S T   ✦',154,'bold 19px Arial',right?ink:accent)
 if(right){
  text(lines[3],237,'bold 52px Georgia',ink);g.lineWidth=6;art()
  text(lines[4],958,'italic 26px Georgia',ink)
 }else{
  text(title,296,'bold 62px Georgia',accent)
  g.save();g.translate(425,462);g.scale(.37,.37);g.translate(-425,-580);g.lineWidth=11;art();g.restore()
  g.lineWidth=3;g.strokeStyle=gold;star(218,449,24);star(636,490,18)
  lines.slice(0,3).forEach((s,j)=>text(s,663+47*j,'32px Georgia',green))
  text(i===11?'With love, your elf':'Your turn  →',909,'italic 35px Georgia',red)
 }
 return c.toDataURL('image/jpeg',.91).split(',')[1]
}
