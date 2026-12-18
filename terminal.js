'use strict';
const el=s=>document.getElementById(s),all=s=>[...document.querySelectorAll(s)],audio=el('audio');
const marks={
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
const demo=!collection[0].songs[0].path
let album=0,track=demo?14:0,page=0,offset=demo?127:0,selected=null,historyView='home',active=false,toastTimer
el('source').textContent=demo?'PREVIEW':'NOW PLAYING'
const discCount=collection.reduce((n,d)=>n+d.discs,0)
const trackCount=collection.reduce((n,d)=>n+d.songs.length,0)
document.querySelector('.stats').replaceChildren(collection.length+' ALBUMS ',tag('em','','//'),' '+discCount+' CD ',tag('em','','//'),' '+trackCount+' TRACKS')
const a=()=>collection[album],song=()=>a().songs[track];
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
 if(t.lr) all('.monitor i').forEach((bar,i)=>bar.style.setProperty('--level',(100-t.lr[sample+i]*4)+'%'))
}
function sync(){
 const t=song()
 document.title='罗德岛 · 夜航 02 ｜ '+t.title+' — '+t.artist
 el('title').textContent=t.title
 const l=Array.from(t.title).reduce((sum,ch)=>sum+(ch.codePointAt(0)>256?1.75:1),0)
 el('title').className=l>40?'longer':l>17?'long':''
 el('artist').textContent=t.artist;el('artist').title=t.artist
 el('record').textContent=a().name;el('record').title=a().name+' · 查看曲目'
 el('year').textContent=a().year
 el('disc').textContent=pad(t.disc);el('number').textContent=pad(t.track)
 el('length').textContent=fmt(Math.round(t.dur))
 bars.forEach((b,i)=>b.style.height=Math.max(4,t.w[i])+'%')
 paint();shelf()
}
function transport(){
 const playing=!audio.paused
 el('toggle').firstElementChild.innerHTML=svg(playing?'pause':'play')
 el('toggle').title=playing?'暂停':'播放'
 el('toggle').setAttribute('aria-label',el('toggle').title)
}
function select(id,k,start=false){
 audio.pause();active=false;audio.removeAttribute('src');audio.load()
 album=id;track=k;offset=0;page=Math.floor(id/8);sync()
 if(start)play()
}
function play(){
 if(!song().path){notify('演示唱片不含音频。请按 README 生成本地曲库后试听。');return}
 if(!active){audio.src=song().path;active=true;audio.currentTime=offset}
 audio.play().catch(e=>{if(e.name!=='AbortError'){notify(e.name==='NotAllowedError'?'请单击播放按钮开始试听。':'此浏览器无法读取本地 WAV，请在本机 Edge 中打开预览，并保留原文件路径。');transport()}})
}
function toggle(){if(audio.paused)play();else audio.pause()}
function step(by){
 const i=(track+by+a().songs.length)%a().songs.length
 select(album,i,!audio.paused)
 if(el('drawer').open&&selected===album)details(album)
}
el('previous').onclick=()=>step(-1)
el('next').onclick=()=>step(1)
el('toggle').onclick=toggle
audio.addEventListener('play',transport);audio.addEventListener('pause',transport)
audio.addEventListener('ended',()=>{if(track+1<a().songs.length){select(album,track+1,true);if(el('drawer').open&&selected===album)details(album)}else{offset=0;audio.currentTime=0;paint();transport()}})
audio.addEventListener('timeupdate',()=>{if(active&&Number.isFinite(audio.currentTime)){offset=audio.currentTime;paint()}})
el('seek').oninput=e=>{offset=song().dur*e.target.valueAsNumber/10000;if(active)audio.currentTime=offset;paint()}
function volume(){el('volume').style.setProperty('--v',audio.muted?'0%':audio.volume*100+'%');el('voice').firstElementChild.innerHTML=svg(audio.muted||!audio.volume?'mute':'vol');el('voice').title=audio.muted?'取消静音':'静音';el('voice').setAttribute('aria-label',el('voice').title)}
audio.volume=.32;volume()
el('volume').oninput=e=>{audio.volume=e.target.valueAsNumber/100;audio.muted=false;volume()}
el('voice').onclick=()=>{audio.muted=!audio.muted;volume()}
el('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('当前窗口无法切换全屏，可用 F11 切换。')}}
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
 const list=tag('div','tracks')
 let prev=0,current
 d.songs.forEach((t,k)=>{
   if(prev!==t.disc){prev=t.disc;list.append(tag('div','disc','DISC '+pad(t.disc)+'　//　'+d.songs.filter(s=>s.disc===t.disc).length+' TRACKS'))}
   const picked=album===id&&track===k,btn=tag('button','track'+(picked?' active':''))
   if(picked)current=btn
   btn.append(tag('span','',pad(t.track)),tag('b','',t.title),tag('span','',t.artist),tag('time','',fmt(Math.round(t.dur))))
   btn.onclick=()=>{box.close();if(!picked)select(id,k);else{page=Math.floor(id/8);shelf()}}
   btn.title='选择曲目并返回播放台'
   list.append(btn)
 })
 layout.append(side,list);el('results').append(layout)
 if(current)current.scrollIntoView({block:'nearest'})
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
document.querySelector('.home').onclick=()=>{page=Math.floor(album/8);shelf();window.scrollTo(0,0)}
document.querySelector('.library').onclick=library
document.querySelector('.search').onclick=()=>{el('find').value=el('series').value=el('musician').value='';library();el('find').focus()}
document.querySelector('.queue').onclick=el('record').onclick=()=>{historyView='home';details(album)}
document.addEventListener('keydown',e=>{if(e.code==='Space'&&!box.open&&e.target===document.body){e.preventDefault();toggle()}})
sync()
