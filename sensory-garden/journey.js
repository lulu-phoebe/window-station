const frame=document.querySelector('#world'),veil=document.querySelector('#veil'),caption=document.querySelector('#caption'),enter=document.querySelector('#enter'),status=document.querySelector('#status');let stage='map',busy=false;
async function change(next){if(busy||stage===next)return;busy=true;veil.classList.add('on');await new Promise(r=>setTimeout(r,matchMedia('(prefers-reduced-motion: reduce)').matches?0:780));stage=next;document.body.dataset.stage=stage;caption.style.opacity='0';caption.hidden=true;enter.hidden=true;status.hidden=next==='map';frame.src=next==='map'?'./map.html?v=mementos-16':'./opening/index.html?stage=bloom&score=1&story=4';if(next==='bloom')endingTimer=setTimeout(showEnding,11000);}
const exit=document.querySelector('#story-exit');
const deskReturn=document.querySelector('.desk-return');
const reveal=document.querySelector('#reveal-ending');
reveal.addEventListener('click',()=>{
  reveal.hidden=true;
  deskReturn.href=exit.href;
  try{sessionStorage.setItem('window-station:story-ending','1');}catch{}
  change('bloom');
});
let endingTimer=0;
function showEnding(){
  if(stage!=='bloom'||!busy)return;
  clearTimeout(endingTimer);
  veil.classList.remove('on');
  busy=false;
  caption.innerHTML='木盒里，一枝干玫瑰压着一行字：「怕雨把花打湿，就放在这里了。」原来那天，朋友来过，也记得约定。这一次，你找到了那枝玫瑰。<small>拖动观察 · 轻点让花瓣落下</small>';
  caption.hidden=false;
  caption.style.opacity='1';
  exit.hidden=false;
}
frame.addEventListener('load',()=>{if(stage==='map'){veil.classList.remove('on');busy=false;}});
addEventListener('message',event=>{
  if(event.origin===location.origin&&event.source===frame.contentWindow&&event.data?.type==='chair-ready'&&event.data.stage==='bloom')showEnding();
});
enter.onclick=()=>change('map');addEventListener('wheel',e=>{if(stage==='bare'&&e.deltaY>4){e.preventDefault();change('map')}},{passive:false});addEventListener('keydown',e=>{if(stage==='bare'&&['ArrowDown','PageDown',' '].includes(e.key)){e.preventDefault();change('map')}});addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==frame.contentWindow)return;if(e.data?.type==='enter-map'&&stage==='bare')change('map');if(e.data?.type==='garden-complete'&&stage==='map'){try{localStorage.setItem('desk-garden-leaf','1')}catch{}caption.textContent='木盒里藏着那天最后留下的东西。';caption.hidden=false;caption.style.opacity='1';deskReturn.href=exit.href;try{sessionStorage.setItem('window-station:story-ending','1');}catch{}reveal.hidden=false;reveal.focus()}});document.body.dataset.stage=stage;
