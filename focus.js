'use strict'
const sheet=el('sheet')
let timeline=[],cursor=-9,lyricsMs=0,immersed=false,fadeTimer
function syncLyrics(){
 const t=song(),manual=lrcs[t.id]
 timeline=RILyrics.parse(manual?.raw||t.lrc||'')
 cursor=-9;lyricsMs=manual?.ms||0
 root.classList.toggle('hasLyrics',!!timeline.length)
 el('verses').hidden=!timeline.length
 el('lyricStatus').textContent=timeline.length?'歌词校准':'导入歌词'
 if(sheet.open&&!el('timing').hidden)timingUI()
 drawLyrics()
}
function drawLyrics(){
 if(!timeline.length){if(el('lines').childElementCount)el('lines').replaceChildren();return}
 const i=RILyrics.at(timeline,offset+lyricsMs/1000)
 if(i===cursor)return
 cursor=i
 if(sheet.open&&!el('timing').hidden)el('lyricPreview').textContent=timeline[i]?.lines.join('  /  ')||'等待第一句'
 const nodes=[]
 for(let n=i-2;n<=i+2;n++){
   const entry=timeline[n],btn=tag('button','verse')
   if(!entry)btn.disabled=true
   else{
     entry.lines.forEach((l,j)=>btn.append(tag(j?'small':'strong','',l)))
     btn.title=fmt(entry.time)+' · 点击跳转'
     btn.onclick=()=>seekTo(entry.time-lyricsMs/1000)
   }
   if(n===i)btn.classList.add('now')
   nodes.push(btn)
 }
 el('lines').replaceChildren(...nodes)
}
function timingUI(){
 const t=song()
 el('songLabel').textContent=t.title+'　 /　'+t.artist
 el('calibrate').hidden=!timeline.length
 el('shift').textContent=lyricsMs===0?'已对齐':(lyricsMs>0?'提前 ':'延后 ')+(Math.abs(lyricsMs)/1000).toFixed(1)+' s'
 el('lyricPreview').textContent=timeline.length?(timeline[cursor]?.lines.join('  /  ')||'等待第一句'):'这首曲目还没有同步歌词'
 el('lrcNote').textContent=(lrcs[t.id]?.raw?'手动导入 · 仅存本机':t.lrc?'已载入旁挂歌词':'支持 UTF-8、UTF-16 和 GB18030 编码')+'　 /　旁挂位置 '+t.lrcFile
 el('removeLrc').hidden=!lrcs[t.id]
}
function saveText(raw,ms){
 const id=song().id,next={...lrcs}
 if(raw||ms)next[id]={raw,ms}
 else delete next[id]
 if(!storeRecord('lrc',next)){el('lrcNote').textContent='本机存储空间不足，未保存改动。';return}
 lrcs=next;syncLyrics()
}
async function importLrc(file){
 const id=song().id
 try {
   if(!file||!file.name.toLowerCase().endsWith('.lrc')||file.size>350000)throw Error('请选择小于 350 KB 的 .lrc 文件')
   const raw=RILyrics.decode(await file.arrayBuffer())
   if(song().id!==id)throw Error('播放曲目已改变，请重新选择歌词')
   if(!RILyrics.parse(raw).length)throw Error('未找到时间标签，原歌词已保留')
   saveText(raw,0)
 }catch(e){el('lrcNote').textContent=e.message}
}
el('loadLrc').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)importLrc(file)}
el('drop').ondragover=e=>e.preventDefault()
el('drop').ondrop=e=>{e.preventDefault();importLrc(e.dataTransfer.files[0])}
for(const [id,n] of [['earlier',100],['later',-100],['resetTime',0]]){
 el(id).onclick=()=>saveText(lrcs[song().id]?.raw||'',n?Math.max(-600000,Math.min(600000,lyricsMs+n)):0)
}
el('removeLrc').onclick=()=>saveText('',0)
function openSheet(isAudio){
 el('sheetTitle').textContent=isAudio?'音频信息':'同步歌词'
 el('sheetCode').textContent=isAudio?'RI   /   AUDIO SIGNAL PATH    +    03':'RI   /   LYRIC SYNC    +    01'
 el('timing').hidden=isAudio;el('chain').hidden=!isAudio
 if(isAudio)renderChain();else timingUI()
 sheet.showModal()
}
let rendered=''
function renderChain(){
 const t=song(),f=t.format,s=deck.state
 const rows=[
  ['source',t.demo?'演示音源':'音源',t.demo?'01   /   DEMO':'01   /   WAV HEADER',[
    ['容器与编码','WAV · '+f.codec],['采样率',f.rate.toLocaleString('en-US')+' Hz'],['位深与声道',f.bits+' bit · '+f.channels+' ch'],['码率',f.bitrate+' kbps'],['碟号与轨号',pad(t.disc)+'   /   '+pad(t.track)]]],
  ['flow','播放器','02   /   WEBVIEW',[
    ['播放引擎',s.online?'foobar2000':'未连接'],['组件',s.online?'WebView '+s.version:'未读取'],['当前编码',s.ref?s.codec:'未读取'],['解码器',s.ref&&s.decoder&&s.decoder!=='?'?s.decoder:'未读取'],['DSP','未读取']]],
  ['out','输出端','03   /   OUTPUT',[
    ['播放器音量',s.online?(s.muted?'静音':s.db.toFixed(1)+' dB'):'未读取'],['输出设备','未读取'],['输出模式','未读取'],['DAC 接收格式','未读取'],['位完美','未验证']]]
 ]
 const key=t.id+JSON.stringify(rows)
 if(rendered===key)return
 rendered=key
 const group=tag('div','links')
 rows.forEach(([ico,title,sub,pairs])=>{
   const block=tag('section','link'),h=tag('h3','',title),i=tag('i','')
   i.innerHTML=svg(ico);h.prepend(i);block.append(tag('small','',sub),h)
   pairs.forEach(([k,v])=>{const p=tag('p','',k);p.append(tag('strong',v.startsWith('未')?'unknown':'',v));block.append(p)})
   group.append(block)
 })
 el('chain').replaceChildren(tag('div','chainSong',t.title+'　 /　'+a().name),group,
   tag('p','explain',t.demo?'演示数据 · 音频参数及波形均为示例，未载入真实录音。':'曲库文件　'+t.wavPath),tag('p','explain',t.demo?'本地曲库版可连接 foobar2000。':'波形与左右声道取自 WAV 的 256 段离线抽样。播放器音量和编码由面板读取。输出端请在 foobar2000 的首选项中核对。'))
}
el('inspect').onclick=el('signal').onclick=()=>openSheet(true)
el('lrcOpen').onclick=()=>openSheet(false)
el('sheetClose').onclick=()=>sheet.close()
sheet.onclick=e=>{if(e.target===sheet){const b=sheet.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)sheet.close()}}
function fitTitle(){
 const h=el('title'),hero=h.parentElement
 h.style.removeProperty('font-size')
 if(!immersed){
   const b=hero.getBoundingClientRect(),avail=el('signal').getBoundingClientRect().top-b.top-18
   if(b.height<=avail)return
   let size=parseFloat(getComputedStyle(h).fontSize)
   while(hero.offsetHeight>avail&&size>15){size-=1.5;h.style.fontSize=size+'px'}
 }
}
function wake(){
 root.classList.remove('quiet');clearTimeout(fadeTimer)
 if(immersed&&deck.state.playing)fadeTimer=setTimeout(()=>{
   if(immersed&&deck.state.playing&&!document.querySelector('dialog[open]')&&el('preferences').hidden&&!document.querySelector('.dock:hover,header:hover'))
     root.classList.add('quiet')
   else wake()
 },4300)
}
function focusMode(on){
 immersed=on;root.classList.toggle('immersed',on)
 el('immerse').setAttribute('aria-pressed',String(on))
 el('immerse').title=on?'返回播放台 · Esc':'沉浸播放 · I'
 el('immerse').setAttribute('aria-label',el('immerse').title)
 el('immerse').firstElementChild.innerHTML=svg(on?'close':'immerse')
 document.querySelector('.home').classList.toggle('selected',!on)
 window.scrollTo(0,0);fitTitle();wake()
}
el('immerse').onclick=()=>focusMode(!immersed)
el('full').onclick=async()=>{
 try{
   if(document.fullscreenElement)await document.exitFullscreen()
   else await root.requestFullscreen()
   if(deck.state.online)notify('网页全屏受宿主限制，建议最大化播放器并使用沉浸模式')
 }catch{notify('当前宿主不支持网页全屏，请最大化窗口并切换沉浸模式')}
}
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey)return
 wake()
 if(document.querySelector('dialog[open]')||!el('preferences').hidden||e.target.matches('input,select,textarea'))return
 if(e.key==='Escape'&&immersed)focusMode(false)
 if(e.code==='KeyI')focusMode(!immersed)
 if(e.code==='Space'&&e.target===document.body){e.preventDefault();toggle()}
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();seekTo(offset+(e.code==='ArrowRight'?5:-5))}
})
document.addEventListener('pointermove',wake)
document.addEventListener('pointerdown',wake)
document.addEventListener('focusin',wake)
window.addEventListener('resize',fitTitle)
