'use strict'
const scenes={
 day:['本舰 · 白昼','LANDSHIP','landship',12,[[66.44,14.62],[92.04,36.88],[39.86,42.6]]],
 night:['本舰 · 夜航','LANDSHIP','night',12,[[66.44,14.62],[92.04,36.88],[39.86,42.6]]],
 bridge:['舰桥','BRIDGE','bridge',54,[[55,55.8,'amber'],[69.2,57.4,'cyan'],[81.6,58.7,'cyan']]],
 office:['博士办公室','OFFICE','office',62,[[95.5,31.6],[85.3,45.4,'amber']]],
 rain:['雨夜甲板','RAIN DECK','rain',45,[[58.3,23.7],[75.7,25.4],[37,27.2],[67.4,14.1]]]
}
const settings=el('settings'),field=el('preferences'),config=new URLSearchParams(location.search)
let request=0,displayed='',override=config.get('scene')
function imagePath(id){return 'assets/'+scenes[id][2]+'.png'}
for(const id of ['bridge','office','rain']){
 const btn=tag('button',''),img=tag('img','')
 img.src=imagePath(id);img.alt='';btn.dataset.mode=id
 btn.append(img,tag('span','',scenes[id][0]));el('scenes').append(btn)
}
async function applyScene(){
 const mode=override||prefs.scene||'auto',hour=new Date().getHours()
 const id=Object.hasOwn(scenes,mode)?mode:(hour>=6&&hour<18?'day':'night')
 const [name,english,file,top,lights]=scenes[id]
 el('atmos').checked=prefs.fx!==false;el('crew').checked=prefs.crew!==false
 root.classList.toggle('no-crew',!el('crew').checked);root.classList.toggle('calm',!el('atmos').checked)
 all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode?'true':'false'))
 el('sceneIcon').innerHTML=svg('globe')
 el('sceneLabel').textContent=({day:'白昼',night:'夜航',auto:'自动',office:'办公室',rain:'甲板',bridge:'舰桥'})[mode]||'自动'
 settings.title='场景 · '+name
 const token=++request
 if(displayed===id)return
 const plate=tag('div','plate'),img=tag('img','')
 img.alt='';img.src=imagePath(id);plate.append(img)
 lights.forEach(([x,y,color],j)=>{
   const dot=tag('i','beacon '+(color||''))
   dot.style.cssText='left:'+x+'%;top:'+y+'%;animation-delay:-'+j*1.35+'s';plate.append(dot)
 })
 try{await img.decode()}catch{notify('场景图读取失败 · '+name);return}
 if(token!==request)return
 const ratio=img.naturalWidth/img.naturalHeight
 plate.style.setProperty('--crop',top+'%')
 plate.style.setProperty('--ratio',ratio)
 plate.style.setProperty('--anchor',ratio>2?'77%':'62%')
 const old=el('backdrop').lastElementChild
 el('backdrop').append(plate)
 if(old){old.classList.add('leaving');setTimeout(()=>old.remove(),700)}
 displayed=id;root.dataset.time=id
 document.querySelector('.place').innerHTML='<i>'+svg('loc')+'</i> '+name+' <em>/</em> '+english
}
function showSettings(open){field.hidden=!open;settings.setAttribute('aria-expanded',String(open))}
settings.onclick=()=>showSettings(field.hidden)
document.addEventListener('click',e=>{if(!field.contains(e.target)&&!settings.contains(e.target))showSettings(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!field.hidden){showSettings(false);settings.focus()}})
all('[data-mode]').forEach(btn=>btn.onclick=()=>{override=null;setPrefs({...prefs,scene:btn.dataset.mode})})
el('atmos').onchange=()=>setPrefs({...prefs,fx:el('atmos').checked})
el('crew').onchange=()=>setPrefs({...prefs,crew:el('crew').checked})
setInterval(()=>{if(!prefs.scene||prefs.scene==='auto')applyScene()},30000)
for(let k=0;k<48;k++){
 const d=tag('i','')
 d.style.cssText='left:'+(k*47%101)+'%;animation-delay:-'+(k*3.377%4)+'s;animation-duration:'+(1.3+k%9*.14)+'s'
 document.querySelector('.rain').append(d)
 if(k%2)continue
 const dot=tag('i','')
 dot.style.cssText='left:'+(9+(k*61)%91)+'%;top:'+(36+(k*71)%52)+'%;animation-duration:'+(19+k%9)+'s;animation-delay:-'+(k*5.73%19).toFixed(1)+'s'
 document.querySelector('.dust').append(dot)
}
const hero=document.querySelector('.hero'),dock=document.querySelector('.dock'),room=document.querySelector('.room')
function position(){
 const available=Math.floor(dock.getBoundingClientRect().top-hero.getBoundingClientRect().bottom-8)
 root.style.setProperty('--kal-space',Math.max(60,available)+'px')
}
const observer=new ResizeObserver(position)
observer.observe(hero);observer.observe(document.querySelector('.stage'))
const fitRoom=()=>{const t=el('panel').textContent;room.classList.toggle('long',t.length>20);room.classList.toggle('longest',t.length>45);el('panel').title=t}
new MutationObserver(fitRoom).observe(el('panel'),{childList:true})
boot()
position()
if(config.get('view')==='library')library()
if(config.get('view')==='album')details(album)
if(config.get('view')==='focus')focusMode(true)
if(config.get('view')==='journal')Journal.show()
if(config.get('view')==='signal')openSheet(true)
