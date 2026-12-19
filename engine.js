'use strict';
// All transport I/O is routed to this panel's own foobar2000 instance.
function makeDeck(library, receive, warn) {
 const demo=library[0]?.demo===true
 const previewHint='无声演示 · 可拖动波形查看歌词。播放本地音乐请按 README 安装面板。'
 const byPath=new Map(), byId=new Map()
 const pathKey=s=>String(s).replace(/^file:\/{2,3}/i,'').replaceAll('/','\\').toLowerCase()
 library.forEach((d,a)=>d.songs.forEach((song,k)=>{
   const ref={a,k,song}
   byId.set(song.id,ref)
   byPath.set(pathKey(song.cuePath)+'|'+song.track,ref)
   byPath.set(pathKey(song.wavPath)+'|0',ref)
 }))
 const lookup=(path,index)=>byPath.get(pathKey(path)+'|'+Number(index))
 let api, loading=false, pending, version='', error='', seq=0, lastState={}
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const get=()=>{
   const host=window.chrome?.webview?.hostObjects?.sync?.foo_uie_webview
   if(!host)throw Error('请从第三版便携播放器启动')
   version=host.componentVersionText
   if(!version)throw Error('WebView 尚未就绪')
   return host
 }
 const list=p=>JSON.parse(api.getPlaylistItems(p))
 const valid=p=>Number.isInteger(p)&&p>=0&&p<api.playlistCount
 const identify=i=>lookup(i.path,i.subsong)
 function disconnected(e){
   api=null;pending=null;error=e.message||'连接中断'
   receive(lastState={online:false,error})
 }
 function poll(){
   if(demo){receive(lastState={online:false,demo:true});return}
   let state
   try{
     if(!api)api=get()
     error=''
     const live=api.isPlaying, paused=live&&api.isPaused
     state={online:true,live,playing:live&&!paused,version,db:api.volume,muted:api.isMuted,position:0}
     if(live){
       const [path,sub,track,codec,decoder,title]=api.getFormattedText('%path%|%subsong%|%tracknumber%|%codec%|[$info(decoder)]|%title%').split('|')
       state.ref=lookup(path,sub)||lookup(path,track)
       state.position=Math.max(0,Number(api.position)||0)
       Object.assign(state,{path,sub,codec,decoder,title,duration:api.length||state.ref?.song.dur,canSeek:api.canSeek})
       if(pending&&state.ref?.song.id===pending.id&&state.canSeek){
         const t=pending.time
         pending=null
         if(t>0){api.seek(t);state.position=t}
       }
     }
     if(pending&&Date.now()>pending.deadline){pending=null;warn('未能确认起播，请检查 foobar2000 输出设备与文件路径')}
   }catch(e){disconnected(e);return}
   receive(lastState=state)
 }
 function run(fn){
   if(demo){warn(previewHint);return false}
   if(!api)poll()
   if(!api){warn('未连接到 foobar2000 · 请在 WebView 中加载 index.local.html');return false}
   try{fn(api);setTimeout(poll,65);return true}
   catch(e){warn('播放指令未完成 · '+e.message);return false}
 }
 // Keep user-edited playlists intact. Reuse only exactly matching album sequences.
 async function ensureAlbum(a){
   const d=library[a], name='夜航 · '+d.name+' 〔'+d.id.slice(-6)+'〕'
   let p,rows
   for(let n=1;n<100;n++){
     const label=name+(n>1?' '+n:'')
     p=api.findPlaylist(label)
     if(!valid(p)){
       p=api.createPlaylist(api.playlistCount,label)
       if(!valid(p))throw Error('无法创建播放列表')
       rows=[];break
     }
     rows=list(p)
     if(rows.length===d.songs.length&&rows.every((i,k)=>identify(i)?.song===d.songs[k]))return p
   }
   if(rows.length)throw Error('播放列表内容已变化')
   for(const t of d.songs.filter(t=>t.track===1)){
     const start=rows.length,target=start+d.songs.filter(x=>x.disc===t.disc).length
     api.addPath(p,start,t.cuePath,false)
     for(let n=0;n<100&&api.getPlaylistItemCount(p)<target;n++)await delay(75)
     rows=list(p)
     if(rows.length!==target||!rows.every((i,k)=>identify(i)?.song===d.songs[k]))
       throw Error('CUE 子轨校验未通过 · DISC '+t.disc)
   }
   return p
 }
 function execute(p,k,t,time){
   const entry=valid(p)&&list(p)[k]
   if(!entry||identify(entry)?.song!==t)throw Error('列表已变化，请重新选择')
   api.activePlaylist=p
   api.setFocusedPlaylistItem(p,k)
   pending={id:t.id,time,deadline:Date.now()+6500}
   api.executePlaylistDefaultAction(p,k)
   setTimeout(poll,100)
 }
 async function start(a,k,time=0){
   if(demo){warn(previewHint);return}
   if(!api)poll()
   if(!api){warn('未连接到 foobar2000 · 请在 WebView 中加载 index.local.html');return}
   const order=++seq
   while(loading&&order===seq)await delay(75)
   if(order!==seq)return
   loading=true
   try{
     const p=await ensureAlbum(a)
     if(order===seq)execute(p,k,library[a].songs[k],time)
   }catch(e){pending=null;warn('无法载入唱片 · '+e.message)}finally{loading=false}
 }
 function playlist(){
   if(!api)return null
   try{
     const p=api.isPlaying?api.playingPlaylist:api.activePlaylist
     if(!valid(p))return null
     return {index:p,name:api.getPlaylistName(p),items:list(p).map(i=>({ref:identify(i),path:i.path}))}
   }catch{return null}
 }
 function connect(){
   poll()
   if(demo)return
   let last=0
   setInterval(()=>{if(api||Date.now()-last>2200){last=Date.now();poll()}},300)
   for(const event of ['onPlaybackNewTrack','onPlaybackStop','onPlaybackSeek','onPlaybackPause','onVolumeChange','onPlaybackTime']){
     window[event]=()=>{setTimeout(poll,5)}
   }
 }
 return {connect,poll,start,playlist,byId,lookup,ensureAlbum,
   get state(){return lastState},get busy(){return loading||!!pending},
   jump:(p,k,ref)=>run(()=>execute(p,k,ref.song,0)),
   pause:()=>run(h=>h.togglePause()),
   step:n=>run(h=>n>0?h.next():h.previous()),
   seek:v=>run(h=>{if(!h.canSeek)throw Error('当前曲目不可跳转');h.seek(v)}),
   mute:()=>run(h=>h.toggleMute()),
   volume:v=>run(h=>{h.volume=Math.min(0,Math.max(-100,v))})
 }
}
