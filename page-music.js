(() => {
  'use strict';
  const script=document.currentScript;
  const titles={
    desk:'落在桌面的光',note:'便签边的小调',tape:'磁带的底噪',photo:'显影池的微光',
    mirror:'长在水汽里的倒影',letter:'信封封口的夜晚',arcade:'像素开机',leaf:'叶子跑起来',
    garden:'庭园里的回声',bloom:'记忆开花的地方'
  };
  const track=script.dataset.track;
  const title=titles[track];
  if(!title||(track==='bloom'&&new URLSearchParams(location.search).has('introPreview')))return;
  const audio=new Audio(new URL(`assets/page-music/${track}.wav`,script.src).href);
  audio.preload='none';
  audio.loop=true;
  audio.volume=track==='tape'?.33:track==='arcade'?.56:.52;

  const preference='window-station:page-music';
  let enabled=false;
  try{enabled=sessionStorage.getItem(preference)==='on';}catch{}
  const button=document.createElement('button');
  button.type='button';
  button.className='page-music-toggle';
  button.textContent='♫';
  document.body.append(button);
  const transport=track==='tape'?document.querySelector('#play'):null;
  let leaving=false;

  function update(){
    button.setAttribute('aria-pressed',String(!audio.paused));
    button.setAttribute('aria-label',`${audio.paused?'播放':'暂停'}背景音乐《${title}》`);
    button.title=`${audio.paused?'播放':'暂停'} · ${title}`;
  }
  function refresh(){
    if(leaving||!enabled||document.hidden||transport?.textContent.trim()==='暂停'){
      audio.pause();
      update();
      return;
    }
    if(audio.paused)audio.play().catch(update);
  }
  button.addEventListener('click',()=>{
    enabled=transport?.textContent.trim()==='暂停'? !enabled : audio.paused;
    if(transport?.textContent.trim()==='暂停'&&enabled){
      button.title='磁带播放结束后继续背景音乐';
    }
    try{sessionStorage.setItem(preference,enabled?'on':'off');}catch{}
    refresh();
  });
  audio.addEventListener('play',refresh);
  audio.addEventListener('playing',update);
  audio.addEventListener('pause',update);
  audio.addEventListener('error',()=>{update();button.title='背景音乐载入失败 · '+title;});
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pagehide',()=>{leaving=true;audio.pause();});
  window.addEventListener('pageshow',()=>{leaving=false;refresh();});
  if(transport)new MutationObserver(refresh).observe(transport,{childList:true,characterData:true,subtree:true});
  if(track==='garden'){
    const effects=document.querySelector('#sound');
    effects?.setAttribute('title','庭园音效');
    effects?.setAttribute('aria-label','切换庭园音效');
  }
  // A browser may require a fresh gesture after navigating or switching frames.
  document.addEventListener('pointerdown',event=>{if(event.target!==button&&enabled&&audio.paused)refresh();},{passive:true});
  update();
  refresh();
})();
