'use strict';
const el=s=>document.getElementById(s),all=s=>[...document.querySelectorAll(s)];
const marks={
immerse:'M2 4h20v16H2zM6 8h12v8H6z',heart:'M12 21 3 12C-3 5 7-1 12 6c5-7 15-1 9 6Z',
lyrics:'M3 6h18M3 12h13M3 18h8M18 16v5m-2-2h4',journal:'M4 3h16v18H4zM2 7h4M2 12h4M2 17h4M10 8h6M10 12h6',
flow:'M2 12h4l3-8 5 16 3-8h5',source:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
out:'M2 16v-4a10 10 0 1 1 20 0v4M2 12h5v8H2ZM17 12h5v8h-5Z',globe:'M2 12a10 10 0 1 1 20 0 10 10 0 1 1-20 0M3 12h18M12 2q-9 10 0 20 9-10 0-20Z',
sound:'M2 10v4m4-9v14m4-11v8m4-13v18m4-14v10m4-7v4',
grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
queue:'M3 5h18M3 11h11M3 17h8M17 13l5 3.5-5 3.5Z',
search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l6 6',
screen:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
eq:'M3 10v4M7.5 4v16M12 7v10M16.5 2v20M21 10v4',
loc:'M5 10a7 7 0 1 1 14 0c0 5-7 12-7 12S5 15 5 10M14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
prev:'M4 4h2v16H4zM20 4L7 12l13 8Z',next:'M18 4h2v16h-2zM4 4l13 8-13 8Z',
play:'M6 3l14 9-14 9Z',pause:'M5 4h4v16H5zM15 4h4v16h-4z',
vol:'M3 9h4l5-5v16l-5-5H3zM16 8q3 4 0 8M19 5q6 7 0 14',
mute:'M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5',
left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',close:'M5 5l14 14M5 19L19 5'
};
function svg(name){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+marks[name]+'"/></svg>'}
all('[data-i]').forEach(i=>i.innerHTML=svg(i.dataset.i))
const pad=n=>String(n).padStart(2,'0');
const fmt=v=>pad(Math.floor(v/60))+':'+pad(Math.floor(v)%60)
const tag=(type,cn,txt)=>{const b=document.createElement(type);b.className=cn;if(txt!=null)b.textContent=txt;return b}
let album=0,track=0,page=0,offset=0,selected=null,historyView='home',toastTimer
const a=()=>collection[album],song=()=>a().songs[track],root=document.documentElement
const deck=makeDeck(collection,receive,notify)
let prefs={},lrcs={},saved=null,prevOnline,lastActive=false,seekLock=0,lastSave=0
let memoryWarning=false
function storeRecord(key,val){
 try {localStorage.setItem('ri.03.'+key,JSON.stringify(val));return true}
 catch{if(!memoryWarning){memoryWarning=true;notify('本机存储不足或不可用，请到聆听档案导出备份')}return false}
}
function loadRecord(key,def){try{return JSON.parse(localStorage.getItem('ri.03.'+key))??def}catch{return def}}
function remember(force=false){
 if(!force&&performance.now()-lastSave<2000)return
 lastSave=performance.now()
 saved={id:song().id,time:offset}
 storeRecord('resume',saved)
}
function restore(){
 const m=deck.byId.get(saved?.id)
 if(m){album=m.a;track=m.k;page=Math.floor(album/8);offset=Math.max(0,Math.min(+saved.time||0,song().dur-.2))}
}
function setPrefs(value){prefs=value;storeRecord('visual',prefs);window.applyScene?.()}
function restoreExtras(data){
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('无效设置')
 const {visual={},lyrics={},resume=null}=data
 if(!lyrics||Array.isArray(lyrics)||typeof lyrics!=='object'||!visual||typeof visual!=='object')throw Error('无效设置')
 const clean=Object.create(null)
 for(const [id,row] of Object.entries(lyrics)){
   if(!deck.byId.has(id))continue
   if(!row||typeof row.raw!=='string'||row.raw.length>350000||!Number.isInteger(row.ms)||Math.abs(row.ms)>600000)throw Error('歌词数据格式不正确')
   clean[id]={raw:row.raw,ms:row.ms}
 }
 if(!storeRecord('lrc',clean))throw Error('空间不足')
 const scene=typeof visual.scene==='string'&&Object.hasOwn(scenes,visual.scene)?visual.scene:'auto'
 const nextVisual={scene,fx:visual.fx!==false,crew:visual.crew!==false}
 const nextResume=resume&&deck.byId.has(resume.id)&&Number.isFinite(resume.time)?{id:resume.id,time:resume.time}:null
 if(!storeRecord('visual',nextVisual)||!storeRecord('resume',nextResume))throw Error('空间不足')
 lrcs=clean;override=null;prefs=nextVisual;saved=nextResume;applyScene()
 if(!deck.state.live){album=track=page=offset=0;restore()}
 sync()
}
function receive(s){
 const changed=prevOnline!==s.online
 if(prevOnline===true&&!s.online)notify('播放器连接中断 · 已停止计时')
 if(prevOnline===false&&s.online)notify('已重新连接 foobar2000')
 prevOnline=s.online
 const match=s.live&&s.ref
 if(match){
   const switched=match.a!==album||match.k!==track
   if(switched){album=match.a;track=match.k;page=Math.floor(album/8);seekLock=0}
   if(performance.now()>=seekLock)offset=s.position
   if(switched){sync();refreshList()}
   else if(s.playing||lastActive||changed||Math.abs(s.position-(+el('seek').value/10000*song().dur))>.05)paint()
   if(s.playing||lastActive)remember(!s.playing||switched)
 }else if(lastActive){
   if(s.online&&!s.live&&offset>=song().dur-.8){offset=0;paint()}
   remember(true)
 }
 if(immersed&&lastActive!==!!(s.playing&&match))setTimeout(wake,0)
 lastActive=!!(s.playing&&match)
 Journal.tick(album,track,offset,lastActive&&performance.now()>=seekLock)
 transport(s)
 if(el('sheet').open&&!el('chain').hidden)renderChain()
}
function transport(s=deck.state){
 el('full').hidden=!!s.online
 const b=el('toggle'),label=s.playing?'暂停':'播放'
 if(b.title!==label||!b.dataset.ready){
   b.firstElementChild.innerHTML=svg(s.playing?'pause':'play');b.title=label;b.setAttribute('aria-label',label);b.dataset.ready='1'
 }
 const status=s.demo?'DEMO':!s.online?'OFFLINE':s.live&&!s.ref?'EXTERNAL':s.playing?'NOW PLAYING':s.live||offset>0?'PAUSED':'STANDBY'
 if(el('transportLabel').textContent!==status)el('transportLabel').textContent=status
 el('transportLabel').parentElement.title=s.demo?'无声演示 · 虚构唱片与波形':!s.online?'请在 foobar2000 的 WebView 面板中载入本地页面':s.live&&!s.ref?'当前正在播放曲库外的文件，界面保留上次选曲':'foobar2000  ·  '+s.version
 el('seek').disabled=!!s.live&&(!s.canSeek||!s.ref)
 const v=el('volume'),mute=el('voice')
 v.disabled=mute.disabled=!s.online
 const value=!s.online||s.muted?0:Math.min(100,Math.max(1,Math.round(100*Math.pow(10,s.db/50))))
 if(v.valueAsNumber!==value)v.value=value
 v.style.setProperty('--v',value+'%')
 v.title=!s.online?'未连接':s.muted?'静音':s.db.toFixed(1)+' dB'
 const title=s.muted?'取消静音':'静音'
 if(mute.title!==title){mute.firstElementChild.innerHTML=svg(s.muted?'mute':'vol');mute.title=title;mute.setAttribute('aria-label',title)}
}
function select(id,k,start=true){
 if(deck.busy&&id===album&&k===track)return
 if(!deck.state.live){album=id;track=k;offset=0;page=Math.floor(id/8);sync();remember(true)}
 if(start&&!deck.state.demo)deck.start(id,k,0)
}
function toggle(){
 if(deck.busy)return
 if(deck.state.live)deck.pause()
 else deck.start(album,track,offset)
}
function step(by){
 if(deck.state.live)deck.step(by)
 else select(album,(track+by+a().songs.length)%a().songs.length,false)
}
el('previous').onclick=()=>step(-1)
el('next').onclick=()=>step(1)
el('toggle').onclick=toggle
function seekTo(time){
 offset=Math.max(0,Math.min(time,song().dur-.05))
 Journal.tick(album,track,offset,false)
 if(deck.state.live){seekLock=performance.now()+280;deck.seek(offset)}
 remember(true);paint()
}
el('seek').oninput=e=>seekTo(song().dur*e.target.valueAsNumber/10000)
el('volume').oninput=e=>deck.volume(e.target.valueAsNumber?50*Math.log10(e.target.valueAsNumber/100):-100)
el('voice').onclick=()=>deck.mute()
function refreshList(){
 if(!box.open||box.dataset.room==='library')return
 const pos=el('results').scrollTop
 if(box.dataset.room==='list')playlistPanel()
 else if(selected!==null)details(selected)
 el('results').scrollTop=pos
}
function playlistPanel(){
 const pl=deck.playlist()
 if(!pl||!pl.items.length){historyView='home';details(album);el('panel').textContent='待播唱片 · '+a().name;return}
 historyView='home';selected=null;panel(pl.name,'list')
 el('location').textContent='03   //   当前播放列表    ·    '+pl.items.length+' TRACKS'
 const list=tag('div','tracks')
 pl.items.forEach(({ref,path},k)=>{
   const t=ref?.song,btn=tag('button','track'+(t===song()?' active':''))
   btn.append(tag('span','',pad(k+1)),tag('b','',t?.title||path.split(/[\\/]/).pop()),tag('span','',t?.artist||'未收录'),tag('time','',t?fmt(Math.round(t.dur)):'—'))
   btn.disabled=!ref
   btn.onclick=()=>{box.close();deck.jump(pl.index,k,ref)}
   list.append(btn)
 })
 el('results').append(list)
 list.querySelector('.active')?.scrollIntoView({block:'nearest'})
}
function notify(s){el('toast').textContent=s;el('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el('toast').hidden=true,4200)}
function clock(){const now=new Date;el('clock').textContent=pad(now.getHours())+':'+pad(now.getMinutes())}
clock();setInterval(clock,15000)
const bars=Array.from({length:256},()=>tag('i',''))
el('samples').replaceChildren(...bars)
function paint(){
 const t=song(),fraction=Math.max(0,Math.min(1,offset/t.dur))
 el('elapsed').textContent=fmt(Math.min(offset,t.dur))
 el('seek').value=Math.round(10000*fraction)
 el('seek').setAttribute('aria-valuetext',fmt(offset)+' / '+fmt(Math.round(t.dur)))
 el('wavebox').style.setProperty('--x',fraction*100+'%')
 bars.forEach((bar,i)=>bar.classList.toggle('spent',i/256<fraction))
 const sample=2*Math.min(255,Math.floor(256*fraction))
 drawLyrics()
 if(t.lr) all('.monitor i').forEach((bar,i)=>bar.style.setProperty('--level',(100-t.lr[sample+i]*4)+'%'))
}
function sync(){
 const t=song()
 document.title='罗德岛 · 夜航 03 ｜ '+t.title+' — '+t.artist
 el('title').textContent=t.title
 const l=Array.from(t.title).reduce((sum,ch)=>sum+(ch.codePointAt(0)>256?1.75:1),0)
 el('title').className=l>40?'longer':l>17?'long':''
 el('artist').textContent=t.artist;el('artist').title=t.artist
 el('record').textContent=a().name;el('record').title=a().name+' · 查看曲目'
 el('year').textContent=a().year
 el('disc').textContent=pad(t.disc);el('number').textContent=pad(t.track)
 el('length').textContent=fmt(Math.round(t.dur))
 bars.forEach((b,i)=>b.style.height=Math.max(4,t.w[i])+'%')
 const f=t.format
 el('quality').replaceChildren(tag('span','','WAV'),document.createTextNode((f.rate/1000)+' kHz'),tag('u',''),document.createTextNode(f.bits+' bit'),tag('u',''),document.createTextNode(f.channels===2?'STEREO':f.channels+' CH'))
 el('coverLarge').src=a().cover;el('coverLarge').alt=a().name
 el('sleeveText').textContent='RI  /  '+pad(album+1)+'     ·     '+pad(a().discs)+' CD     /     '+a().songs.length+' TRACKS'
 syncLyrics();hearts();paint();shelf();fitTitle()
}
function card(d,i){
 const btn=tag('button','album'+(i===album?' active':''));btn.title=d.name+' · '+d.artist
 const art=tag('span','art'),image=tag('img',''),flag=tag('i','')
 image.src=d.cover;image.alt='';flag.innerHTML=svg('eq')
 art.append(image,flag);btn.append(art,tag('span','cap',d.name),tag('span','mini',d.artist))
 btn.onclick=()=>{historyView=el('drawer').open?'library':'home';details(i)}
 return btn
}
const pages=Math.ceil(collection.length/8)
function shelf(){
 const b=page*8
 el('covers').replaceChildren(...collection.slice(b,b+8).map((d,k)=>card(d,k+b)))
 el('page').textContent=pad(page+1);el('pages').textContent=pad(pages)
}
el('back').onclick=()=>{page=(page+pages-1)%pages;shelf()}
el('forth').onclick=()=>{page=(page+1)%pages;shelf()}
const box=el('drawer')
function panel(name,view){
 box.dataset.room=view
 el('location').textContent=view==='library'?'01   //   音像档案室    ·    ARCHIVE':'02   //   试听室    ·    LISTENING ROOM'
 el('panel').textContent=name;el('facets').hidden=view!=='library';el('return').hidden=historyView!=='library'||view==='library'
 if(!box.open)box.showModal()
 el('results').replaceChildren();el('results').scrollTop=0
}
function details(id){
 selected=id;const d=collection[id];panel(d.name,'detail')
 const layout=tag('div','detail'),side=tag('div','summary'),pic=tag('img','')
 pic.src=d.cover;pic.alt=d.name
 side.append(pic,tag('p','',d.artist),tag('p','',d.series+'　/　'+d.year),tag('p','',d.discs+' CD　·　'+d.songs.length+' 首'))
 const love=tag('button','discLove')
 love.dataset.a=id;love.onclick=()=>{Journal.toggleAlbum(id);hearts()};side.append(love)
 const list=tag('div','tracks')
 let prev=0,current
 d.songs.forEach((t,k)=>{
   if(prev!==t.disc){prev=t.disc;list.append(tag('div','disc','DISC '+pad(t.disc)+'　//　'+d.songs.filter(s=>s.disc===t.disc).length+' TRACKS'))}
   const picked=album===id&&track===k,btn=tag('button','track'+(picked?' active':''))
   if(picked)current=btn
   btn.append(tag('span','',pad(t.track)),tag('b','',t.title),tag('span','',t.artist),tag('time','',fmt(Math.round(t.dur))))
   btn.onclick=()=>{box.close();if(picked&&deck.state.live){if(!deck.state.playing)toggle()}else select(id,k)}
   btn.title='播放这首曲目'
   list.append(btn)
 })
 layout.append(side,list);el('results').append(layout)
 hearts();if(current)current.scrollIntoView({block:'nearest'})
}
function norm(s){return s.normalize('NFKC').toLowerCase()}
const terms=collection.map(d=>norm([d.name,d.series,d.artist,...d.songs.map(t=>t.title+' '+t.artist)].join(' ')))
function library(){
 selected=null;historyView='home';panel('唱片库','library');filter()
}
for(const [id,field] of [['series','series'],['musician','artist']]){
 for(const v of [...new Set(collection.map(d=>d[field]))].sort((a,b)=>a.localeCompare(b,'zh')))el(id).add(new Option(v,v))
 el(id).onchange=filter
}
function filter(){
 const series=el('series').value,artist=el('musician').value,term=norm(el('find').value.trim())
 const group=tag('div','grid')
 collection.forEach((d,i)=>{if((!series||series===d.series)&&(!artist||artist===d.artist)&&(!term||terms[i].includes(term)))group.append(card(d,i))})
 el('results').replaceChildren(group.childElementCount?group:tag('p','','没有符合条件的专辑'));el('results').scrollTop=0
}
el('find').oninput=filter
el('return').onclick=library;el('close').onclick=()=>box.close()
box.onclick=e=>{if(e.target===box){const r=box.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)box.close()}}
document.querySelector('.home').onclick=()=>{focusMode(false);page=Math.floor(album/8);shelf();window.scrollTo(0,0)}
document.querySelector('.library').onclick=library
document.querySelector('.search').onclick=()=>{el('find').value=el('series').value=el('musician').value='';library();el('find').focus()}

document.querySelector('.queue').onclick=playlistPanel
el('sleeve').onclick=el('record').onclick=()=>{historyView='home';details(album)}
function hearts(){
 const yes=Journal.hasTrack(album,track)
 el('fav').setAttribute('aria-pressed',String(yes));el('fav').title=yes?'取消喜爱':'喜爱曲目'
 all('.discLove').forEach(btn=>{
   const y=Journal.hasAlbum(Number(btn.dataset.a))
   btn.setAttribute('aria-pressed',String(y));btn.innerHTML=svg('heart')+(y?'已收藏唱片':'收藏唱片')
 })
}
el('fav').onclick=()=>{Journal.toggleTrack(album,track);hearts()}
all('.journalLink').forEach(btn=>btn.onclick=()=>{box.close();Journal.show()})
document.querySelector('.stats').textContent=collection.length+' ALBUMS　/　'+collection.reduce((n,d)=>n+d.discs,0)+' CD　/　'+collection.reduce((n,d)=>n+d.songs.length,0)+' TRACKS'
function boot(){
 prefs=loadRecord('visual',{});lrcs=loadRecord('lrc',{});saved=loadRecord('resume',null)
 Journal.init({collection,play:(a,k)=>select(a,k),album:i=>{historyView='home';details(i)},change:hearts,
 extras:{read:()=>({visual:prefs,lyrics:lrcs,resume:saved}),write:restoreExtras,reset:()=>restoreExtras({})}})
 restore();sync();applyScene();deck.connect()
 window.addEventListener('pagehide',()=>{if(deck.state.live&&deck.state.ref)remember(true)})
}
