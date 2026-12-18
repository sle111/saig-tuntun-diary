
const $=id=>document.getElementById(id),app=$('app'),types=TT.forms
const voice=['小鳍就位！今天咱们冲哪儿？','慢慢说，我在听呢。','今天的安排，我们逐项核对。']
const {hm,day,time}=TT,slot=0,token='',online=false
const key='saig-tuntun-diary.v3.'+(online?'seat'+slot:'local'),modes={invite:'约同学',solo:'自己记'}
let box=JSON.parse(localStorage.getItem(key)||'{}')
box={uid:Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join(''),prefs:{len:30,ttl:300},stars:{},notes:{},db:TT.create(),...box}
const save=()=>localStorage.setItem(key,JSON.stringify(box))
save()
const randomName=old=>{let list='桃酥 小满 乌龙 阿橘 星河 圆宝 麦麦 椰果 江江 吱吱 芝麻 云吞 果冻 团子 蓝莓 糖糕 小雨 栗子 皮皮 泡芙 荔枝 初七'.split(' ').filter(v=>v!==old);return list[Math.floor(Math.random()*list.length)]}
let pet=null,editing={s:slot,i:slot,n:randomName(),vector:false},m=0,page='',items=[],peers=[],offset=0,busy=false,timer,chosen='invite',task='',kind='学习',current,backTo='inbox',draft,privacy=false,change=null,filterDay='',needle='',onlyStar=false,tag='',month='',week=false,selectedDay='',linkOK=true
const now=()=>Date.now()+offset,today=()=>day(now()),tomorrow=(n=1,base=now())=>{let d=new Date(base);d.setDate(d.getDate()+n);return day(d)}
function note(v){clearTimeout(timer);$('error').textContent=v;timer=setTimeout(()=>$('error').textContent='',3100)}
const shorten=(s,n)=>[...s].length>n?[...s].slice(0,n-1).join('')+'…':s
const topics={
 学习:['约人一起自习','找口语搭子','复习高数','互改论文','组队做项目','练习答辩'],
 运动:['约羽毛球','操场夜跑','骑行东湖','一起健身','练八段锦','约乒乓球'],
 生活:['帮我带饭','帮忙取快递','借一把伞','拼车回校','一起买菜','借充电宝'],
 社交:['找饭搭子','去看展','约拍毕业照','社团排练','周末桌游','一起逛夜市'],
 其他:['交换闲书','帮忙搬宿舍','一起做志愿者','帮忙喂猫','找人测小程序','提醒我交材料']
}
const classify=t=>Object.keys(topics).find(k=>topics[k].some(x=>t.includes(x)))||(/自习|学习|作业|考试|图书馆|背书|论文/.test(t)?'学习':/球|健身|操场|运动|跑步/.test(t)?'运动':/吃饭|食堂|快递|带饭|借/.test(t)?'生活':/约拍|桌游|电影|排练/.test(t)?'社交':'其他')

function cnNumber(raw){
 const v=raw.replace(/两/g,'二').replace(/[零〇一二三四五六七八九]/g,c=>String(Math.max(0,'零一二三四五六七八九'.indexOf(c))))
 if(/^\d+$/.test(v))return Number(v)
 const [hundreds,rest]=v.includes('百')?v.split('百'):['0',v]
 const [tens,ones]=rest.split('十')
 return Number(hundreds||1)*100+(ones===undefined?Number(tens||0):Number(tens||1)*10+Number(ones||0))
}
function parse(t){
 const pref=box.prefs,ref=new Date(now()),def=new Date(Math.ceil((now()+1800000)/1800000)*1800000)
 let txt=t.normalize('NFKC').trim(),date='',at=pref.at||hm(def),len=pref.len||30,where='',wish='',problem=''
 const num='[零〇一二两三四五六七八九十百\\d]+'
 const rel=txt.match(/大后天|后天|明天|明早|明晚|今天|今晚|今早|今日|明日/)
 if(rel){
  const word=rel[0]
  date=tomorrow(word==='大后天'?3:word==='后天'?2:word.startsWith('明')?1:0)
  txt=txt.replace(word,word.endsWith('早')?'早上':word.endsWith('晚')?'晚上':'')
 }
 const weekday=txt.match(/(下下|下|这|本)?(?:周|星期|礼拜)([一二三四五六日天])/)
 if(weekday){
  let diff='一二三四五六日'.indexOf(weekday[2].replace('天','日'))-(ref.getDay()+6)%7
  if(weekday[1]?.startsWith('下'))diff+=7*weekday[1].length
  else if(!weekday[1]&&diff<0)diff+=7
  date=date||tomorrow(diff);txt=txt.replace(weekday[0],'')
 }
 txt=txt.replace(/([一二三四五六七八九十]{1,3})月([零〇一二三四五六七八九十]{1,3})(?:日|号)/g,(_,m,d)=>cnNumber(m)+'月'+cnNumber(d)+'日')
 const calendar=txt.match(/(?:(\d{4})[-年/])?(\d{1,2})[月/-](\d{1,2})(?:日|号)?/)
 if(calendar){
  const m=Number(calendar[2]),d=Number(calendar[3])
  const y=Number(calendar[1]||ref.getFullYear())+(!calendar[1]&&m===1&&ref.getMonth()===11?1:0)
  const dt=new Date(y,m-1,d,12)
  if(dt.getMonth()!==m-1||dt.getDate()!==d){problem='请核对日期';date=''}else date=day(dt)
  txt=txt.replace(calendar[0],'')
 }
 txt=txt.replace(/([一二三四五六七八九十两\d]+)个半钟头/g,'$1个半小时')
 const durationRE=new RegExp('(?:持续|时长|用时|大约|大概|共|约)?\\s*(?:('+num+')\\s*个?(半)?(?:小时|钟头)(?:半|(?:零)?('+num+')\\s*分(?:钟)?)?|半个?(?:小时|钟头)|('+num+')\\s*分钟|('+num+')刻钟)')
 // Parse clock tokens before durations so a time with minutes is not mistaken for a duration.
 const clockRE=new RegExp('(凌晨|早上|上午|中午|下午|晚上|傍晚|夜里|晚间|早|晚)?\\s*('+num+')\\s*(?::|点钟?|时(?!长|间))\\s*(半(?!个?小时)|一刻(?!钟)|三刻(?!钟)|'+num+'(?![\\d一二三四五六七八九十零〇两]|\\s*个?半?(?:小时|分钟|刻钟)))?(?:分(?!钟))?')
 const toMinutes=(match,period)=>{
  let hour=cnNumber(match[2])
  const min=({半:30,一刻:15,三刻:45})[match[3]]??cnNumber(match[3]||'0')
  if(hour<12&&(/下午|晚|夜/.test(period)||period==='中午'&&hour<6))hour+=12
  if(hour===12&&period==='凌晨')hour=0
  return hour>23||min>59?NaN:hour*60+min
 }
 const stamp=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
 const clock=txt.match(clockRE)
 const period=txt.match(/凌晨|早上|上午|中午|下午|晚上|傍晚|夜里/)
 if(clock){
  const ampm=clock[1]||period?.[0]||''
  const start=toMinutes(clock,ampm)
  at=Number.isFinite(start)?stamp(start):''
  if(!at)problem='请核对开始时间'
  const tail=txt.slice(clock.index+clock[0].length)
  const range=tail.match(new RegExp('^\\s*(?:到|至|[-~—])\\s*'+clockRE.source))
  if(range){
   let stop=toMinutes(range,range[1]||ampm)
   if(stop<=start&&/上午|早上/.test(ampm)&&stop<360)stop+=720
   len=stop>start?stop-start:stop+1440-start
  }
  txt=txt.slice(0,clock.index)+tail.slice(range?.[0].length||0)
  if(period&&!clock[1])txt=txt.replace(period[0],'')
 }else if(period){
  at=/早|上午/.test(period[0])?'09:00':/中午/.test(period[0])?'12:00':period[0]==='下午'?'15:00':'19:00'
  txt=txt.replace(period[0],'')
 }
 const dur=txt.match(durationRE)
 if(dur){
  len=dur[1]?cnNumber(dur[1])*60+(dur[2]||dur[0].endsWith('半')?30:cnNumber(dur[3]||'0')):dur[4]?cnNumber(dur[4]):dur[5]?cnNumber(dur[5])*15:30
  txt=txt.replace(dur[0],'')
 }
 if(!Number.isInteger(len)||len<5||len>480)problem='请核对时长，限 5 至 480 分钟'
 if(!date&&problem!=='请核对日期')date=+new Date(today()+'T'+at)<=now()?tomorrow():today()
 const flexible=/可以?调整|时间灵活|可改约|可商量|时间可调/.test(t)
 const fixed=!flexible&&(!!pref.fixed||/固定时间|不要改|不改时间|准时/.test(t))
 txt=txt.replace(/可以?调整|时间灵活|可改约|可商量|时间可调|固定时间|不要改时间|准时/g,'')
 txt=txt.replace(/[,。;、\s]+$/,'')
 const prefPart=txt.match(/(?:[,。;、\s]|^)((?:最好|希望|优先|尽量|不要|不放|少放|记得|偏好|靠窗|安静|别放|不吃|少糖|微辣)[^,。;]+|靠窗|少糖|微辣)$/)
 if(prefPart&&txt.slice(0,prefPart.index).trim()){wish=prefPart[1];txt=txt.slice(0,prefPart.index)}
 txt=txt.replace(/^(?:请|帮我|麻烦|想要|我想|想|让小豚|约个?同学|找个?同学|提醒我|自己记|记一下|记得|一起|[\s,。;、])+/,'').trim()
 const loc=txt.match(/(?:在|到|去|于)([^,。;、\s]{1,22}?)(?=一起|碰头|见面|集合|去|打(?:羽毛球|乒乓球|球|篮球|网球)|踢足球|自习|跑步|夜跑|散步|练习|锻炼|复习|读书|看书|吃饭|吃午饭|吃晚饭|吃早餐|开会|讨论|取快递|拿快递|写作业|背单词|做项目|上课|骑车|跳舞|拍照|排练|健身|见$|[,。;、\s]|$)/)
 const known=txt.match(/(?:东区|西区|南区|北区|学校|校园)?(?:图书馆|操场|体育馆|[一二三四五六\d]?食堂|篮球场|羽毛球馆|校门口|教学楼|自习室|咖啡厅|江边书屋|外语楼|东湖绿道|宿舍楼|[一二三四五六七八九\d]+号楼)(?:[东南西北]门口?|楼下|门口|[一二三四五六\d]+楼|旁边|[A-Z]?\d{2,4}室?)?/)
 const pos=known&&(!loc||loc[1].startsWith(known[0])&&loc[1].length>known[0].length+2)?known:loc
 if(pos&&!/^(?:自习|打球|开会|吃饭|运动|上课|打羽毛球|跑步|看电影)$/.test(pos[1]||pos[0])){
  where=pos[1]||pos[0];txt=txt.replace(pos[0],'').replace(/(?:在|去|到|于)\s*$/,'')
 }
 const clean=txt.replace(/^(?:[,\s、;。]|一起|帮我|想|约个?同学|找个?同学|和同学|去|在|到|记一下|提醒我|见面|碰头|集合)+/,'').replace(/[,。;、\s]+$/,'').trim()
 if(weekday&&!weekday[1]&&date===today()&&at&&+new Date(today()+'T'+at)<=now())date=tomorrow(7)
 if(clock&&!period&&!clock[1]&&cnNumber(clock[2])>=1&&cnNumber(clock[2])<=6)problem=problem||'未指明上午或下午，请核对时间'
 const kind=classify(t)
 return {raw:t,task:clean|| (where?'碰面':t),kind,mode:/自己记|提醒我|记一下/.test(t)?'solo':chosen,peer:'',date,at,where:where||pref.where||(/自习|看书|读书/.test(t)?'图书馆':/羽毛球/.test(t)?'体育馆':/带饭|吃饭/.test(t)?'食堂':'线上'),len,ttl:pref.ttl||300,fixed,wish:wish||pref.wish||'',share:false,problem}
}

function byName(r,k){return k===-1?'日程':r.pets[k].n}
function buddy(r){return r.pets[1-r.me]}
const titleOf=r=>(r.incoming?'模拟邀约':modes[r.mode==='solo'?'solo':'invite'])+(buddy(r)?' · '+buddy(r).n:'')
const badgeOf=r=>r.state==='wait'&&r.votes[r.me]?'等对方确认':r.state==='wait'&&r.prior?'改约待确认':TT.status[r.state]

function narrative(r){
 const o=r.pets[r.me],i=TT.tone(o.i),other=buddy(r),b=other?.n,first=r.log[0],last=r.log.at(-1)
 const incoming=r.me!==0||r.incoming
 const style=(r.sample?box.personal:box.byEntry?.[r.id+':'+r.created])||{}
 const address=interpret(style).address
 const moment=t=>day(t)===day(last.at)?hm(t):day(t).slice(0,4)===day(last.at).slice(0,4)?time(t):day(t)+' '+hm(t)
 const voice=(a,b,c)=>[a,b,c][i]
 const events=[]
 function point(at,title,copy,brief,kind){
  events.push({at,title,copy:o.soft?copy.replaceAll('！','。'):copy,brief:o.soft?brief.replaceAll('！','。'):brief,kind,clock:hm(at),date:day(at)===day(last.at)?'':day(at).slice(5).replace('-','/')})
 }
 let prev={when:r.original??first.when,where:first.where||r.where,len:first.len||r.len}
 const describe=s=>`${moment(s.when)}，${s.where}，${s.len} 分钟`
 const initial=describe(prev)
 const intro=other?incoming?voice(`${b}来约你啦！`,`我收到了${b}的邀请。`, `收到${b}的邀约。`):voice(`我跑去约${b}啦！`,`我轻声问了问${b}。`,`已向${b}发出邀约。`):voice('新任务，收到！','我替你留了一段时间。','已录入个人日程。')
 const wish=first.wish?`偏好是「${first.wish}」。`:''
 point(r.created,other?incoming?'收到邀约':'发起邀约':'记下日程',(address?address+'，':'')+intro+`「${r.task}」，${other?'原定 ':''}${initial}。`+wish,first.wish&&other?`约${b} · ${shorten(first.wish,10)}`:intro,'start')
 const revisions=[]
 for(const l of r.log.slice(1,-1)){
  const revision=l.event==='change'||(!other&&l.by===-1&&l.state==='yes')
  if(revision){
   const next={when:l.when,where:l.where,len:l.len},parts=[],short=[]
   const from=l.by===r.me||!other
   const who=from?'我':byName(r,l.by)
   if(prev.when!==next.when){
    const same=day(prev.when)===day(next.when)
    const span=(same?hm(prev.when):moment(prev.when))+' → '+(same?hm(next.when):moment(next.when))
    parts.push('时间 '+span);short.push('改时间  '+span)
   }
   if(prev.where!==next.where){
    parts.push(`地点从${prev.where}换到${next.where}`);short.push('换场地  '+shorten(prev.where,7)+' → '+shorten(next.where,7))
   }
   if(prev.len!==next.len){
    parts.push(`时长 ${prev.len} → ${next.len} 分钟`);short.push(`时长 ${prev.len} → ${next.len} 分钟`)
   }
   if(l.wish)parts.push(`偏好「${l.wish}」`)
   const title=!other?'修改日程':l.auto?'按习惯回提':from?'我方改约':'对方改约'
   const headline=other?voice(`${who}有个新主意！`,`${who}想再商量一下。`,`${who}提出调整。`):voice('改好啦！','我把旧安排轻轻划掉了。','已更新日程。')
   const note=parts.length?parts.join('，')+'。':'时间、地点和时长不变。'
   const care=other&&!from&&o.speech!==1?voice('先问过你，再拍板！','我怕你赶得太急，先等你点头。','原确认失效，需重新确认。'):''
   point(l.at,title,headline+note+care,short.length?short.join('，'):'重新核对安排','edit')
   revisions.push(l);prev=next
  }else if(other&&l.by===-1&&l.state==='yes'){
   point(l.at,'约定生效',voice('好耶，约上啦！我把这一格圈起来了。','等两边都点了头，我才把约定轻轻收进日历。','双方确认完成，安排生效。')+describe(l)+'。',voice('好耶！咱们就这么定啦！','这下，可以安心等见面了。','双方已确认，日程生效。'),'confirm')
  }else if(other&&l.event==='confirm'&&l.state==='wait'&&!r.log.some(x=>x.by===-1&&x.state==='yes'&&x.at===l.at)){
   point(l.at,l.by===r.me?'我方确认':'对方确认',l.text,'等待另一方确认','vote')
  }
 }
 const approved=events.findLast(e=>e.kind==='confirm'),count=revisions.length
 const who=last.by===r.me?'你':byName(r,last.by)+'的主人'
 const close=voice(count?'兜了个小圈，最后还是办成啦！这页要贴两颗星！':'任务拿下！这页要贴颗大星星！',count?'来回商量的时候，我有点担心你会赶。现在看见这个勾，我也松了一口气。':'看到这个小小的勾，我想把今天这一页好好珍藏。',`${other?'协商':'日程'}调整 ${count} 次，${count?'最终安排已核对，':''}本次记录已归档。`)
 const signature=voice('这一页，奖励一颗星！','今天的这一页，我想好好珍藏。','记录已归档。')
 const ending=say(o,`${who}标记完成。`+(o.speech===1?signature:close),style,true)
 point(last.at,'已完成',ending,say(o,signature,style,true),'done')
 const summary=[events[0]]
 if(count){
  const firstChange=events.find(e=>e.kind==='edit')
  const same=r.when===r.original&&r.where===first.where&&r.len===first.len
  const compact=count>1?`调整 ${count} 次 · ${same?'回到最初安排':'最终 '+moment(r.when)}`:firstChange.brief
  summary.push({...events.findLast(e=>e.kind==='edit'),brief:compact})
 }
 if(approved)summary.push(approved)
 summary.push(events.at(-1))
 const safe=voice('今天又收下一颗小星星！这件事已经打勾啦。','这件小事已经做完了。我想把它轻轻收好。','事项已完成，记录已归档。')
 return {o,buddy:other,sample:r.sample,stamp:day(last.at).replaceAll('-','/'),vals:[r.task],decision:true,story:events.map(e=>e.copy),outcome:badgeOf(r),safe,clock:time(last.at),events,summary,where:r.where,start:moment(r.when),len:r.len}
}

// Preview the selected pet's voice without adding events to the user's schedule.
let previewKey='',previews=[]
function diaryExamples(){
 if(!pet)return []
 const k=JSON.stringify([pet,box.personal])
 if(k===previewKey)return previews
 if(!box.sampleDay){box.sampleDay=tomorrow(-1);save()}
 const clock=at=>+new Date(box.sampleDay+'T'+at)
 const scenes=[
  {task:'图书馆自习',kind:'学习',where:'图书馆南门',time:'15:00',newTime:'15:20',len:60,at:'13:05',friend:'阿柚',s:3,i:2},
  {task:'羽毛球练习',kind:'运动',where:'东区体育馆',time:'18:30',newPlace:'西区球馆',len:45,at:'16:40',friend:'小禾',s:2,i:0}
 ]
 previews=scenes.map((scene,index)=>{
  const db=TT.create(),at=clock(scene.at)
  const peer={n:scene.friend===pet.n?'松饼':scene.friend,s:scene.s===pet.s?(scene.s+1)%9:scene.s,i:scene.i===pet.i?(scene.i+1)%3:scene.i,vector:pet.vector}
  TT.act(db,'me',{op:'profile',pet},at)
  TT.act(db,'peer',{op:'profile',pet:peer},at)
  const offer={op:'new',mode:'live',peer:'peer',task:scene.task,kind:scene.kind,where:scene.where,when:clock(scene.time),len:scene.len,ttl:900,approved:true}
  const r=TT.act(db,'me',offer,at,()=>true)
  TT.act(db,'peer',{...offer,op:'change',id:r.id,rev:r.rev,when:clock(scene.newTime||scene.time),where:scene.newPlace||scene.where},at+120000)
  const why=scene.newTime?['三点才下课，我得飞奔去南门啦！','三点才下课，我想多留一点走路的时间。','15:00 下课，步行到南门需要 20 分钟。']:['东区有校队训练，咱们换个场吧！','东区有训练，我怕你白跑一趟。','东区场地已被训练占用。']
  const counter=r.log.find(l=>l.event==='change')
  counter.text=why[peer.i]+counter.text
  TT.act(db,'me',{op:'confirm',id:r.id,rev:r.rev},at+240000)
  TT.act(db,'me',{op:'done',id:r.id,rev:r.rev},r.when+r.len*60000)
  return {...TT.view(db,'me').items[0],sample:true,id:-index-1}
 })
 previewKey=k
 return previews
}

const chip=(v,att,sel)=>`<button ${att} aria-pressed="${sel}" class="${sel?'sel':''}">${v}</button>`
const label=o=>o.vector?'矢量插画':'毛绒插画 · AI 生成'

let personalDraft={},personalOpen=false
const ways=['随性格','简洁','话痨','爱用表情','喜欢鼓励'],manners=['随性格','主动','慢热','谨慎','热情']
function interpret(d){
 const t=d.desc||''
 const speech=d.speech||(/简洁|简短|少说|短句|精简/.test(t)?1:/话痨|多聊|多说|多讲|健谈/.test(t)?2:/鼓励|打气|加油/.test(t)?4:/表情|可爱|emoji/i.test(t)?3:0)
 const social=d.social||(/主动|积极/.test(t)?1:/慢热|害羞|内向/.test(t)?2:/谨慎|小心|稳重/.test(t)?3:/热情|热心|外向/.test(t)?4:0)
 const noEmoji=/(?:不要|不用|不加|别用|少用|不要用|不带|不发|少发|不喜欢|不要加)(?:任何)?(?:表情|emoji)/i.test(t)
 return {speech:noEmoji&&speech===3?0:speech,social,soft:/少用感叹号|不用感叹号|不要感叹号|别用感叹号|语气平静/.test(t),address:d.address||t.match(/叫我[「“]?([\u4e00-\u9fa5a-zA-Z0-9]{1,8})/)?.[1]||'',ending:d.ending||t.match(/(?:句尾加|口头禅是)[「“"]([^」”"]{1,12})[」”"]/)?.[1]||''}
}
function say(o,line,d=box.personal||{},diary=false){
 const style=interpret(d),s=o.speech??style.speech
 if(!diary&&s===1)line=line.split(/(?<=[。！？])/)[0]
 if(s===2)line+=(diary?['下一页也要写得满满当当！','我还想再翻一遍这一页。','这条记录可以随时回查。']:['还有什么好玩的吗？','你的小事，我也想多听一点。','需要我核对下一项吗？'])[TT.tone(o.i)]
 if(s===4)line+=(diary?['今天的你也超棒！','今天也辛苦你了。','目标达成，保持这个节奏。']:['加油加油！','我会陪着你的。','一步一步来，进度可控。'])[TT.tone(o.i)]
 if(style.soft)line=line.replaceAll('！','。')
 return (style.address&&!diary?style.address+'，':'')+line+(style.ending?' '+style.ending:'')+(s===3?' 🐬':'')
}
function personalPanel(){
 const d=personalDraft
 const pick=(id,name,values)=>`<label>${name}<select id="${id}">${values.map((v,j)=>`<option value="${j}" ${d[id]===j?'selected':''}>${v}</option>`).join('')}</select></label>`
 return `<details class=personal id=personal ${personalOpen?'open':''}><summary>个性化设定</summary><div>
 ${pick('speech','说话习惯',ways)}${pick('social','社交风格',manners)}
 <label>怎么称呼你<input id=address maxlength=8 placeholder="小满" value="${esc(d.address||'')}"></label>
 <label>专属口头禅<input id=ending maxlength=12 placeholder="冒个泡呀！" value="${esc(d.ending||'')}"></label>
 <label>补充描述<textarea id=desc rows=2 maxlength=100 placeholder="例如：慢热，多鼓励我，少用感叹号">${esc(d.desc||'')}</textarea></label>
 </div></details>`
}
function personalizedPet(){
 const {speech,social,soft}=interpret(personalDraft)
 return {...editing,speech,social,soft}
}
function previewLine(){
 const o=personalizedPet()
 const greet=['','让我先来安排。','我先听听你的想法。','咱们先核对一下时间吧。','真高兴见到你！'][o.social]
 return say(o,o.speech===1&&greet?greet:voice[o.i]+greet,personalDraft)
}
function readPersonal(){
 personalOpen=$('personal').open
 personalDraft={speech:+get('speech'),social:+get('social'),address:get('address'),ending:get('ending'),desc:get('desc')}
 $('previewLine').textContent=previewLine()
}

function adopt(){
 const o=editing
 return `<div class="flex nav"><strong>豚豚日记</strong>${pet?'<button data-go=mine class=bare>取消</button>':''}</div>
 <div class="flex intro"><h1>${pet?'小豚设定':'领一只小江豚'}</h1><div class=switch>${chip('毛绒','data-art=0',!o.vector)}${chip('矢量','data-art=1',o.vector)}</div></div>
 <div class=pets>${pets.map((name,k)=>chip(`${portrait({...o,s:k})}`,'data-skin='+k,o.s===k)).join('')}</div>
 <div class="flex sub"><small>${label(o)}</small><small>0${o.s+1} / 09</small></div>
 <div class=nickname><label for=nickname>昵称</label><input id=nickname maxlength=8 value="${esc(o.n)}" placeholder="最多 8 个字"><button class=bare id=rename>随机取名</button></div>
 <div class=traitTitle>性格</div><div class=types role="group" aria-label="小豚性格">${types.map((v,k)=>chip(v+'<small>'+['爱行动','会倾听','重细节'][k]+'</small>','data-type='+k,o.i===k)).join('')}</div>
 ${personalPanel()}<p id=previewLine class=phrase>${esc(previewLine())}</p><button id=adopt class="hot full">${pet?'保存设定':'带它回家'}</button>`
}

let pats=0

const responses=[
 [['好痒呀，再来一下！','小鳍举高，击个掌！','哇！你摸出了一串彩虹泡泡！'],['暖暖的，我再靠近一点。','想把这个拥抱还给你。','不说话也好，我就这样陪你。'],['触摸已收到，心情加一分。','检测到第二次摸头。谢谢你。','今日互动达标，允许超额。']],
 [['哎呀，脸热热的！','我的耳朵是不是也红啦？','快看别处，我要藏起来了！'],['小声告诉你，我也喜欢你。','再靠近一点就好。','这点小秘密，就留给我们俩。'],['脸颊温度有点高。','原因已定位，是你在摸我。','心率偏快，暂时保密。']],
 [['抱一下，我马上满电！','低落小怪兽，接招吧！','准备好啦，重新出发！'],['可以再陪我一小会儿吗？','我想挨着你坐一坐。','谢谢你，我已经好些了。'],['状态偏低，正在恢复。','建议暂停五分钟。','陪伴有效，状态回升。']],
 [['灵感冒泡啦！','要不咱们先试一步？','我去找搭子，你来拍板！'],['我们一起慢慢想吧。','你最在意的是哪一件事呢？','不用急着选，我还在听。'],['先确定最重要的一项。','接着排除冲突时段。','最后核对地点和时长。']],
 [['呼……梦里也在游泳！','我还可以再扑腾一下！','好吧，明天再冲！'],['晚安呀，梦里见。','给你盖好小被子。','今天辛苦了，安心睡吧。'],['休息模式已开启。','建议减少屏幕使用。','睡眠计划优先，明天继续。']]
]
function patLine(){return responses[m][TT.tone(pet.i)][(pats-1)%3]}

function pat(){
 pats++
 $('petLine').textContent=say(pet,patLine())
 const host=$('touch')
 host.querySelectorAll('.bubbles').forEach(el=>el.remove())
 const group=document.createElement('span')
 group.className='bubbles';group.setAttribute('aria-hidden','true')
 group.innerHTML=[1,m,0].map(i=>emblem(i).replace('class=spark','class=bubble')).join('')
 host.append(group)
 setTimeout(()=>group.remove(),1250)
}

function greeting(){
 const near=upcoming()[0],i=pet.i
 if(pending().length)return ['有新提议，快来一起看！','有一份提议等你想一想。','请核对待确认的安排。'][i]
 if(near&&day(near.when)===today()){
 const t=hm(near.when)
 return [t+' 的事，咱们一起冲！',t+' 有安排，给自己留点路上的时间呀。','今日下一项，'+t+'，'+near.len+' 分钟。'][i]
 }
 const hour=new Date(now()).getHours()
 if(hour<7||hour>=22)return ['夜深啦，明天再冲！','夜深了，记得早点休息。','已进入夜间，建议优先安排明日事项。'][i]
 if(box.prefs.at)return ['今天也约在 '+box.prefs.at+' 吗？','你偏爱的 '+box.prefs.at+'，我记得呢。','常用时间 '+box.prefs.at+'，可随时调整。'][i]
 return voice[i]
}
function stage(){
 const lines=[greeting(),...responses.slice(1).map(row=>row[pet.i][0])]
 return `<button id=touch aria-label="摸摸${esc(pet.n)}">${portrait(pet,m,'large')}${emblem(m)}</button><b>${esc(pet.n)} <small>· ${types[pet.i]}型</small></b><p aria-live="polite" id=petLine>${esc(say(pet,pats?patLine():lines[m]||['','再摸一下吧！','今天想被抱抱。','让我想想。','晚安啦。'][m]))}</p><div class=moods>${mood.map((v,k)=>chip(v,'data-mood='+k,m===k)).join('')}</div>`
}

