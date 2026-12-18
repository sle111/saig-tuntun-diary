
let justDone=0
let daily={limit:null,used:0,full:false}
function updateLimit(){
 if(!$('dailyLimit'))return
 const raw=get('dailyLimit'),v=raw===''?null:Number(raw)
 $('dailyUsed').textContent='今日已收 '+daily.used+' 条'+(v===0?' · 暂停接收':v!==null&&daily.used>=v?' · 已达上限':'')
 $('dailyUsed').parentElement.parentElement.querySelector('[data-step="-1"]').disabled=v===0
}
let nextInvite=Date.now()+15000
let running=false,renderNo=0,ready=false,signature='',previous='',reminded=new Set()
const get=id=>$(id)?.value.trim()||''
function show(to,keep=false){
 if(!to)return
 if(to==='edit'&&page!==to){personalDraft={...box.personal};personalOpen=false;clearTimeout(timer);$('error').textContent=''}
 const y=scrollY
 if(to!==page&&['home','inbox'].includes(to))nextInvite=Date.now()+15000
 page=to
 if(to==='edit'&&pet&&!keep)editing={...pet}
 document.body.style.setProperty('--sea',accents[(page==='edit'?editing:current&&['detail','share','conversation'].includes(page)?current.pets[current.me]:pet||editing).s])
 app.innerHTML=views[to]()+(pet&&tabs[to]?nav():'')
 paintPets();tick();renderNo++
 if(page==='conversation'){
  const list=app.querySelector('.thread')
  list.onanimationend=e=>{if(e.target.matches('.pop'))list.scrollTo({top:e.target.offsetTop+e.target.offsetHeight-list.clientHeight+10,behavior:'smooth'})}
  if(!list.querySelector('.pop')||matchMedia('(prefers-reduced-motion: reduce)').matches)list.scrollTop=list.scrollHeight
 }
 if(page==='share')makeCard()
 window.scrollTo(0,keep?y:0)
}
async function makeCard(){
 let n=++renderNo
 $('download').disabled=$('sendImage').disabled=true
 $('paper').replaceChildren()
 let url
 try{url=await poster(narrative(current),privacy)}
 catch{if(n===renderNo)note('图片生成失败，请返回重试');return}
 if(n!==renderNo)return
 $('paper').innerHTML=`<img src="${url}" alt="日记分享图">`;$('download').disabled=$('sendImage').disabled=false
}
async function download(share){
 const url=$('paper').firstChild.src,name=privacy?'豚豚日记-私密版.png':'豚豚日记-'+finishedDay(current)+'-'+hm(finishedAt(current)).replace(':','')+'.png'
 if(share&&navigator.canShare&&navigator.share){
 const file=new File([Uint8Array.from(atob(url.split(',')[1]),x=>x.charCodeAt(0))],name,{type:'image/png'})
 if(navigator.canShare({files:[file]})){try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}}
 }
 if(share)note('暂不支持直接分享，已改为保存图片')
 const a=document.createElement('a');a.href=url;a.download=name;a.click()
}
function tick(){
 if(page==='agenda'&&Array.from(app.querySelectorAll('[data-start]')).some(x=>+x.dataset.start<=now()))return show('agenda',true)
 updateLimit()
 const n=pending().length
 if($('count'))$('count').textContent=n||''
 if($('net'))$('net').textContent=online&&!linkOK?'连接中断':''
 for(const el of document.querySelectorAll('[data-until]')){
 const s=Math.ceil((+el.dataset.until-now())/1000)
 el.textContent=s>0?`剩余 ${Math.floor(s/60)} 分 ${s%60} 秒 · ${time(+el.dataset.until)} 截止`:'已过期'
 if(s<=0)el.parentNode.querySelectorAll('[data-op],[data-habit]').forEach(b=>b.disabled=true)
 }
 const minutes=box.prefs.remind??10
 if(minutes)for(const r of upcoming()){
 const key=r.id+'-'+r.when
 if(!reminded.has(key)&&r.when>=now()&&r.when-now()<=minutes*60000){reminded.add(key);note(hm(r.when)+' '+r.task+' · '+r.where)}
 }
}
async function request(data){
 if(!online){
 if(data){let db=structuredClone(box.db);TT.act(db,'local',data);box.db=db;save()}
 else {
 const t=Date.now()
 let changed=TT.expire(box.db,t)
 if(ready&&pet&&['home','inbox'].includes(page)&&!document.hidden&&!busy&&t>=nextInvite&&
 box.prefs.scope!=='off'&&!document.activeElement.matches('input,textarea,select')&&(page==='inbox'||!task)){
 nextInvite=t+60000
 if(TT.invite(box.db,{...box.prefs,ignored:box.forgotten},t).item)changed=true
 }
 if(changed)save()
 }
 return TT.view(box.db,'local')
 }
 const res=await fetch(data?'/api/act':'/api/state',{method:data?'POST':'GET',headers:{'X-Role':token,'X-Notebook':box.uid,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(data?.op==='understand'?12000:6000)})
 const val=await res.json()
 if(!res.ok)throw Error(val.error||'请重新扫码')
 return val
}
let queue=Promise.resolve()
function sync(data){
 const job=queue.then(async()=>{
 const v=await request(data)
 linkOK=true
 offset=v.now-Date.now()
 const key=v.items.map(r=>r.id+'-'+r.rev).join(),pkey=JSON.stringify(v.peers)
 const changed=signature!==key||daily.full!==v.daily.full,newPeers=previous!==pkey
 signature=key;previous=pkey;daily=v.daily
 const updates=v.items.filter(r=>(r.mode==='live'||r.incoming)&&r.state==='wait'&&!r.votes[r.me]&&r.until>v.now&&!items.some(x=>x.id===r.id&&x.state==='wait'&&!x.votes[x.me]&&x.when===r.when&&x.where===r.where&&x.len===r.len&&x.until===r.until))
 if(box.personal){
  let wrote=false
  box.byEntry??={}
  for(const r of v.items){
   const entry=r.id+':'+r.created
   if(!(entry in box.byEntry)){box.byEntry[entry]=interpret(box.personal);wrote=true}
  }
  if(wrote)save()
 }
 const normalize=p=>p&&({...p,i:TT.tone(p.i)})
 items=v.items.map(r=>({...r,pets:r.pets.map(normalize)}))
 pet=normalize(v.pet);peers=(v.peers||[]).map(normalize)
 modelReady=online&&!!v.modelReady
 if(current)current=items.find(r=>r.id===current.id)||current
 if(!data&&newPeers&&$('peer')){
 draft.peer=$('peer').value;$('peers').innerHTML=peerOptions()
 }
 if(!data&&changed&&page){
 if(page==='home'&&document.activeElement===$('task'))tick();else if(['inbox','agenda','home','summary'].includes(page))show(page,true)
 else if(page==='book'){$('results').innerHTML=results();app.querySelector('.calendar').outerHTML=calendar();paintPets()}
 else if(page==='detail'&&!$('memo')?.matches(':focus'))show(page,true)
 else if(page==='conversation'&&current&&!current.sample)show(page,true)
 if(updates.length&&(!updates[0].incoming||page!=='inbox'&&!$('app').querySelector('.ping.inv'))){
 const r=updates[0]
 note(`${buddy(r).n}${r.prior?' 提议改约':' 邀请你'} · ${time(r.when)} · 去消息查看`)
 }
 }
 tick()
 })
 queue=job.catch(()=>{})
 return job
}
const tried=new Set()
async function suggest(){
 const d=box.prefs
 if(!online||!d.auto||busy||(!d.at&&!d.where))return
 const r=items.find(x=>x.me===1&&x.mode==='live'&&x.rev===2&&!x.fixed&&x.state==='wait'&&!tried.has(x.id))
 if(!r)return
 tried.add(r.id)
 const when=d.at?+new Date(day(r.when)+'T'+d.at):r.when,where=d.where||r.where
 if(when<=now()||when===r.when&&where===r.where)return
 try{await sync({op:'change',auto:true,id:r.id,rev:r.rev,when,where,len:r.len,ttl:r.ttl,fixed:true})
 if(['home','inbox','agenda','book','detail','conversation'].includes(page)&&!document.activeElement.matches('input,textarea'))show(page,true)
 note('已按习惯回提新安排，等双方确认')
 }catch(e){note(e.message)}
}
async function poll(){
 if(!ready||running||busy)return
 running=true
 try{await sync();await suggest()}catch(e){if(linkOK)note('连接中断，请检查网络或重新扫码');linkOK=false;tick()}finally{running=false}
}
function readDraft(){
 for(const k of ['date','at','where','wish','peer'])if($(k))draft[k]=get(k)
 if($('subject'))draft.task=get('subject')
 draft.len=+get('len');if($('ttl'))draft.ttl=+get('ttl');if($('fixed'))draft.fixed=$('fixed').checked;if($('share'))draft.share=$('share').checked
}
app.oninput=e=>{
 if(e.target.closest('#personal'))readPersonal()
 if(e.target.id==='dailyLimit')updateLimit()
 if(e.target.id==='task')task=get('task')
 if(e.target.id==='memo'){box.notes[current.id]=$('memo').value;save()}
 if(e.target.id==='query'){needle=get('query');$('results').innerHTML=results();paintPets()}
}
app.onchange=e=>{
 if(e.target.closest('#personal'))readPersonal()
 if(e.target.id==='privacy'){privacy=e.target.checked;box.hideDetails=privacy;save();makeCard()}
 if(e.target.id==='tag'){tag=get('tag');show('book',true)}
}
app.onclick=async e=>{
 const b=e.target.closest('button');if(!b||busy||b.disabled)return
 const a=b.dataset,id=b.id
 busy=true
 try{
 if(page==='edit'){editing.n=$('nickname').value;readPersonal()}
 if(page==='book'&&a.go==='summary')week=!filterDay
 if(a.go){if(a.go==='share'){if(current?.state!=='done')return;privacy=!!box.hideDetails}return show(a.go)}

 if(a.chat!==undefined){
  const key=+a.chat
  const r=(key<0?diaryExamples():items).find(x=>x.id===key)
  if(!r||!buddy(r))return note('这份安排没有协商记录')
  chatBack=page;current=r;chatRev=0
  return show('conversation')
 }
 if(id==='replay'){chatRev=0;return show('conversation')}
 if(id==='readEntry'){
  if(chatBack!=='detail')backTo=chatBack
  return show('detail')
 }
 if(a.forget){
  const k=a.forget
  if(!Object.hasOwn(memoryKeys,k))return
  const value=box.prefs[k]
  if(value){
   box.forgotten??=[]
   if(!box.forgotten.includes(k+':'+value))box.forgotten.push(k+':'+value)
   box.prefs[k]='';save()
  }
  $('mem-'+k).value=''
  return note('已忘记'+memoryKeys[k])
 }
 if(a.keep!==undefined||a.ignore!==undefined){
  const v=memorySuggestions()[+(a.keep??a.ignore)]
  if(!v)return note('建议有变化，请重新打开')
  if(a.keep!==undefined){$('mem-'+v.key).value=v.value;return note('已填入，保存后生效')}
  const fields=Object.fromEntries(Object.keys(memoryKeys).map(k=>[k,get('mem-'+k)]))
  box.forgotten??=[];box.forgotten.push(v.key+':'+v.value);save()
  show('memories',true);for(const [k,value] of Object.entries(fields))$('mem-'+k).value=value
  return
 }
 if(id==='saveMemory'){
  for(const k of Object.keys(memoryKeys))box.prefs[k]=get('mem-'+k)
  save();show('mine');return note('记忆已保存')
 }
 if(id==='understand'){
  b.disabled=true;b.textContent='正在理解…'
  try{
   const copy=draft
   const data=await request({op:'understand',text:copy.raw})
   if(copy!==draft||page!=='compose')return
   readDraft();Object.assign(draft,data.fields);draft.share=false;draft.problem=''
   show('compose',true);note('已识别，请核对后再发送')
  }catch{note('模型暂不可用，保留本地识别结果')}
  finally{b.disabled=false;b.textContent='仅将本次输入交给模型识别 ↗'}
  return
 }

 if(id==='rename')return $('nickname').value=editing.n=randomName(editing.n)
 if(a.skin!==undefined||a.type!==undefined||a.art!==undefined){
 if(a.skin!==undefined)editing.s=+a.skin
 if(a.type!==undefined)editing.i=+a.type
 if(a.art!==undefined)editing.vector=!!+a.art
 return show('edit',true)
 }
 if(id==='adopt'){
 editing.n=editing.n.trim();if(!editing.n)return note('给小豚起个名字吧')
 const editingPet=!!pet;await sync({op:'profile',pet:personalizedPet()})
 box.byEntry??={}
 for(const r of items)box.byEntry[r.id+':'+r.created]??={}
 box.personal={...personalDraft}
 save();pats=0;return show(editingPet?'mine':'home')
 }
 if(id==='touch')return pat()
 if(a.mood!==undefined){m=+a.mood;pats=0;$('stage').innerHTML=stage();paintPets();return}
 if(a.kind){kind=a.kind;$('choices').innerHTML=choices();return}
 if(a.idea!==undefined){$('task').value=task=topics[kind][a.idea];$('task').focus();return}
 if(id==='cycle'){
 chosen=chosen==='solo'?'invite':'solo'
 b.textContent=modes[chosen]+' ⌄';return
 }
 if(id==='ask'){
 task=get('task');if(!task)return $('task').focus(),note('请填写委托')
 change=null;draft=parse(task);return show('compose')
 }
 if(a.mode){readDraft();draft.mode=a.mode;return show('compose',true)}
 if(id==='send'){
 readDraft()
 if(!draft.date||!draft.at)return note('请核对日期和时间')
 if(draft.mode==='invite'&&online&&!draft.peer)return note(peers.length?'请选择同学':'等待同学加入')
 const {date,at,task:t,len,where,mode,peer,ttl,share,wish,fixed}=draft
 await sync({op:change?'change':'new',approved:mode!=='solo',id:change?.id,rev:change?.rev,when:new Date(date+'T'+at).getTime(),len,where,mode:mode==='invite'?(online?'live':'virtual'):mode,peer,ttl,task:t,kind:classify(t),preferredBuddy:online?undefined:box.prefs.buddy,wish:share?wish:'',fixed})
 if(!change)task=''
 const saved=change?items.find(x=>x.id===change.id):items[0]
 change=null
 if(saved&&mode!=='solo'&&!online){
  current=saved;chatBack=saved.state==='yes'?'agenda':'inbox';chatRev=Math.max(0,saved.log.length-5)
  return show('conversation')
 }
 return show(saved?.state==='yes'?'agenda':'inbox')
 }
 if(a.step){
 const input=$('dailyLimit'),raw=get('dailyLimit')
 const v=Number(raw)
 input.value=String(Math.max(0,(Number.isSafeInteger(v)?v:0)+Number(a.step)))
 return updateLimit()
 }
 if(a.interest){
 b.classList.toggle('sel')
 b.setAttribute('aria-pressed',String(b.classList.contains('sel')))
 $('rangeHint').textContent=app.querySelector('[data-interest].sel')?'可多选':'不限'
 return
 }
 if(id==='tryInvite'&&!online){
 const result=TT.invite(box.db,{...box.prefs,ignored:box.forgotten},Date.now())
 if(!result.item)return note(result.error)
 save();await sync();return show('inbox')
 }
 
 if(id==='savePref'){
 const len=+get('len')
 if(!Number.isInteger(len)||len<5||len>480)return note('时长需为 5 至 480 分钟')
 const raw=get('dailyLimit'),limit=raw===''?null:Number(raw)
 if(raw&&(!/^\d+$/.test(raw)||!Number.isSafeInteger(limit))){$('dailyLimit').focus();return note('请输入非负整数，留空不限')}
 if(limit!==daily.limit)await sync({op:'dailyLimit',limit})
 box.prefs={...box.prefs,at:get('at'),where:get('where'),len,wish:get('wish'),fixed:$('fixed').checked,auto:!!$('auto')?.checked,scope:get('scope')||'all',interests:Array.from(app.querySelectorAll('[data-interest].sel'),b=>b.dataset.interest),ttl:+get('ttl'),remind:+get('remind')};save();show('home');return note('已记住你的习惯')
 }
 if(a.id||a.habit){
 const idNum=Number(a.id||a.habit)
 const r=(idNum<0?diaryExamples():items).find(x=>x.id===idNum)
 if(!r)return note('记录已更新')
 if(a.op==='change'||a.habit){
 change=r;backTo=page==='conversation'?chatBack:page
 const pref=a.habit?box.prefs:{}
 draft={...r,date:day(r.when),at:pref.at||hm(r.when),where:pref.where||r.where,len:pref.len||r.len,wish:box.prefs.wish||'',fixed:!!box.prefs.fixed,share:false};return show('compose')
 }
 if(a.op){
 if(['cancel','decline'].includes(a.op)&&!confirm(a.op==='cancel'?'取消这项日程？':r.votes[r.me]?'取消这份邀请？':'拒绝这份提议？'))return
 await sync({op:a.op==='decline'&&r.votes[r.me]?'withdraw':a.op,rev:+a.rev,id:r.id})
 const updated=items.find(x=>x.id===r.id)
 if(page==='conversation')current=updated
 if(a.op==='confirm'&&updated.state==='yes')return show('agenda')
 if(a.op==='done'){justDone=r.id;return show('agenda')}
 if(page==='conversation'&&updated.state!=='wait')return show('inbox')
 show(page,true);return
 }
 current=r;backTo=page;return show('detail')
 }
 if(id==='star'&&!current.sample&&current.state==='done'){box.stars[current.id]=!box.stars[current.id];save();return show('detail',true)}
 if(id==='download'||id==='sendImage')return await download(id==='sendImage')
 if(a.week!==undefined){week=!!+a.week;return show('summary',true)}
 if(page==='book'){
 if(a.shift){let d=new Date(month+'-01T12:00');d.setMonth(d.getMonth()+ +a.shift);month=day(d).slice(0,7);filterDay=''}
 if(a.daypick)filterDay=filterDay===a.daypick?'':a.daypick
 if(id==='stars')onlyStar=!onlyStar
 if(id==='all'){needle=tag=filterDay='';onlyStar=false;month=today().slice(0,7)}
 show('book',true)
 }
 }catch(e){note(e.message||'操作失败，请重试')}finally{busy=false}
}
async function boot(){
 try{await sheet.decode();await sync();show(pet?'home':'edit');ready=true}
 catch(e){app.textContent='请刷新页面，并允许浏览器保存本地数据。'+e.message}
}
boot()
setInterval(tick,1000)
setInterval(poll,1400)
window.addEventListener('focus',poll)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()})

