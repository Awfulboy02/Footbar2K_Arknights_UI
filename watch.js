'use strict';
(()=>{
const root=document.documentElement;
const icons={
 day:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5"/>',
 night:'<path d="M21 14a9.1 9.1 0 0 1-11-11A9.2 9.2 0 1 0 21 14Z"/><path d="M17 3v5M14.5 5.5h5"/>'
}
const options=['auto','day','night'];
const field=el('preferences'),settings=el('settings')
let mode='auto'
function applyMode(m){
 mode=options.includes(m)?m:'auto'
 const hour=new Date().getHours()
 const scene=mode==='auto'?(hour>=6&&hour<18?'day':'night'):mode
 root.dataset.time=scene
 el('sceneIcon').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[scene]+'</svg>'
 el('sceneLabel').textContent={auto:'自动',day:'白昼',night:'夜航'}[mode]
 settings.title='场景设置 · '+el('sceneLabel').textContent
 all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)))
}
function show(open){field.hidden=!open;settings.setAttribute('aria-expanded',String(open))}
settings.onclick=()=>show(field.hidden)
document.addEventListener('click',e=>{if(!field.contains(e.target)&&!settings.contains(e.target))show(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!field.hidden){show(false);settings.focus()}})
all('[data-mode]').forEach(b=>b.onclick=()=>applyMode(b.dataset.mode))
el('atmos').onchange=()=>root.classList.toggle('calm',!el('atmos').checked)
el('crew').onchange=()=>root.classList.toggle('no-crew',!el('crew').checked)
const config=new URLSearchParams(location.search)
applyMode(config.get('scene'))
setInterval(()=>{if(mode==='auto')applyMode('auto')},30000)
for(let k=0;k<24;k++){
 const dot=document.createElement('i')
 dot.style.cssText='left:'+(9+(k*61)%91)+'%;top:'+(36+(k*71)%52)+'%;animation-duration:'+(19+k%9)+'s;animation-delay:-'+(k*5.73%19).toFixed(1)+'s'
 document.querySelector('.dust').append(dot)
}
const hero=document.querySelector('.hero'),dock=document.querySelector('.dock'),room=document.querySelector('.room')
function position(){
 const bounds=hero.getBoundingClientRect(),deck=dock.getBoundingClientRect()
 const available=Math.floor(deck.top-bounds.bottom-8)
 root.style.setProperty('--kal-space',Math.max(60,available)+'px')
}
const observer=new ResizeObserver(position)
observer.observe(hero);observer.observe(document.querySelector('.stage'))
window.addEventListener('resize',position)
position()
const fitRoom=()=>{const t=el('panel').textContent;room.classList.toggle('long',t.length>20);room.classList.toggle('longest',t.length>45);el('panel').title=t}
new MutationObserver(fitRoom).observe(el('panel'),{childList:true})
if(config.get('view')==='library')library()
if(config.get('view')==='album')details(album)
})()
