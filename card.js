
async function poster(r,privacy=false){
 const {o,vals,decision,stamp}=r
 const can=document.createElement('canvas'),c=can.getContext('2d')
 can.width=1080;can.height=1440
 const accent=accents[o.s],ink='#322c2b',muted='#675d53',cream=['#ffeada','#fbe7ed','#e8e4fa','#e0f0e2','#e1efff','#f9ead9','#e4efe9','#e5edff','#f2e9ff'][o.s]
 await document.fonts.load('36px N').catch(()=>{})
 const line=(t,x,y,size,fill=ink,bold=false,align='left',max=952)=>{
 c.font=(bold?'bold ':'')+size+'px N';c.textAlign=align;c.fillStyle=fill;c.fillText(t,x,y,max)
 }
 function rule(x,y,w,color,width=2){c.fillStyle=color;c.fillRect(x,y,w,width)}
 function star(x,y,d,fill){c.fillStyle=fill;c.beginPath();for(let i=0;i<8;i++){let t=i*Math.PI/4,a=d*(i%2?.28:1);c.lineTo(x+Math.cos(t)*a,y+Math.sin(t)*a)}c.fill()}
 c.fillStyle=cream;c.fillRect(0,0,1080,1440)
 c.globalAlpha=.13
 for(let i=38;i<1080;i+=40)for(let j=180;j<580;j+=40){c.fillStyle=accent;c.beginPath();c.arc(i,j,2,0,7);c.fill()}
 c.globalAlpha=1;rule(0,0,1080,accent,15)
 line('豚 豚 日 记',64,102,48,accent,true)
 if(r.sample)line('样例',359,98,29,muted)
 if(!privacy)line(stamp.replaceAll('/',' . '),1014,99,39,accent,true,'right')
 rule(65,130,950,accent+'45')
 c.save()
 c.translate(544,356);c.scale(.83,.83);c.rotate([-.065,.05,-.04][o.i%3])
 c.fillStyle='#ffffff';c.shadowColor='#61390927';c.shadowBlur=25;c.shadowOffsetY=12;c.fillRect(-248,-244,496,498);c.shadowColor='transparent'
 c.fillStyle='#fff6e7';c.fillRect(-227,-224,454,452)
 if(o.vector){
 const im=new Image();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(vector(o.s,decision?0:2));await im.decode()
 c.drawImage(im,-224,-201,448,402)
 }else{
 await sheet.decode()
 drawSprite(c,o.s,-227,-224,454,452)
 }
 c.save();c.translate(0,-245);c.rotate(-.035);c.fillStyle=accent+'ba';c.fillRect(-96,-21,192,42)
 for(let i=-86;i<88;i+=18)rule(i,-20,5,'#ffffff4a',41)
 c.restore();c.restore()
 ;[[145,346,28],[216,260,11],[884,342,20],[916,278,11],[912,491,29],[200,468,13]].forEach(([x,y,r],i)=>star(x,y,r,i%2?accent:'#e6a641'))
 c.save();c.translate(173,475);c.rotate(-.16)
 c.fillStyle='#fffdfa';c.strokeStyle=accent;c.lineWidth=3;c.beginPath();c.arc(0,0,80,0,Math.PI*2);c.fill();c.stroke()
 c.beginPath();c.arc(0,0,70,0,Math.PI*2);c.stroke();line('江  城',0,-12,24,accent,true,'center');rule(-47,0,94,accent)
 line(types[o.i]+'型',0,36,25,accent,true,'center');c.restore()
 c.fillStyle='#fffdf8';c.beginPath();c.moveTo(0,584)
 for(let x=0;x<1080;x+=36)c.lineTo(x+18,573),c.lineTo(x+36,584)
 c.lineTo(1080,1440);c.lineTo(0,1440);c.fill()

 const title=privacy?'今天的小成就':shorten(vals[0],19)
 function fit(t,x,y,size,width,color=ink,bold=false,align='left'){
  c.font=(bold?'bold ':'')+size+'px N'
  while(c.measureText(t).width>width&&size>35)c.font=(bold?'bold ':'')+(--size)+'px N'
  line(t,x,y,size,color,bold,align,width)
 }
 function dot(x,y,radius,color){c.beginPath();c.arc(x,y,radius,0,2*Math.PI);c.fillStyle=color;c.fill()}
 function words(t,width,size=42){
  c.font=size+'px N'
  let rows=[],row=''
  for(const token of t.match(/\d\d:\d\d|\d+|./gu)||[]){
   if(row&&c.measureText(row+token).width>width&&!/^[，。？！、！；”]/.test(token)){rows.push(row);row=''}
   row+=token
  }
  if(row)rows.push(row)
  return rows
 }
 function caption(t,x,y,width,size=42,max=2){
  let rows=words(t,width,size)
  if(rows.length>max){rows=rows.slice(0,max);rows[max-1]=Array.from(rows[max-1]).slice(0,-1).join('')+'…'}
  rows.forEach((s,k)=>line(s,x,y+k*56,size,ink,false,'left',width))
 }
 if(privacy){
  line(title,540,824,74,accent,true,'center')
  const rows=words(r.safe,823,52)
  rows.forEach((s,k)=>line(s,540,970+k*82,52,ink,false,'center'))
  line('✓  已完成',540,1220,48,accent,true,'center')
 }else{
  fit(title,62,704,72,947,ink,true)
  const startWidth=r.start.length>5?330:182
  fit(r.start,64,793,54,startWidth,accent,true)
  fit(shorten(r.where,13)+'  ·  '+r.len+' 分钟',84+startWidth,792,40,920-startWidth,muted)
  rule(65,838,950,accent+'35',3)
  const rows=r.summary||r.events
  const h=rows.map((e,i)=>words(e.brief,i===rows.length-1?605:710,i===rows.length-1?40:42).length>1?56:0)
  const total=h.reduce((n,x)=>n+x,0)
  const gap=Math.min(155,(342-total)/(rows.length-1))
  let y=938+Math.max(0,(342-total-gap*(rows.length-1))/2)
  rows.forEach((e,i)=>{
   const end=i===rows.length-1
   const x=246
   if(!end)rule(x-2,y-15,4,accent+'55',gap+h[i])
   dot(x,y-15,end?17:12,accent)
   dot(x,y-15,end?6:7,'#fffdf8')
   if(e.date&&e.date!==rows[i-1]?.date)line(e.date,201,y-48,28,muted,false,'right')
   line(e.clock,201,y,47,accent,true,'right',147)
   if(end){
    line('完成',296,y,40,accent,true)
    caption(e.brief,403,y,605,40)
   }else caption(e.brief,296,y,710)
   y+=gap+h[i]
  })
 }
 c.setLineDash([8,9]);c.strokeStyle='#d0bfa6';c.lineWidth=2;c.beginPath();c.moveTo(64,1340);c.lineTo(1016,1340);c.stroke()
 line(privacy?'私密日记':o.n+(r.buddy?'  ×  '+r.buddy.n:'')+'  ·  '+types[o.i]+'型',65,1401,32,accent,true,'left',650)
 line(label(o),1016,1400,28,muted,false,'right',285)
 return can.toDataURL('image/png')
}

