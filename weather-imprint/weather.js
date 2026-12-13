'use strict';
(function () {
const $ = (id) => document.getElementById(id);
const endpoint = 'https://api.open-meteo.com/v1/forecast?latitude=32.06&longitude=118.85&current=temperature_2m,relative_humidity_2m,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m&timezone=Asia%2FShanghai';
let current, scene, lastRead, request;
let mode = 'live';
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const names = {clear:'晴',cloud:'云',rain:'雨',snow:'雪',fog:'雾',storm:'雷雨'};
const previews = {
  clear: {temperature_2m:27,cloud_cover:7,wind_speed_10m:6,wind_direction_10m:245,weather_code:0,rain:0,showers:0,snowfall:0},
  cloud: {temperature_2m:17,cloud_cover:92,wind_speed_10m:10,wind_direction_10m:275,weather_code:3,rain:0,showers:0,snowfall:0},
  rain: {temperature_2m:12,cloud_cover:96,wind_speed_10m:24,wind_direction_10m:295,weather_code:63,rain:2.2,showers:0,snowfall:0},
  snow: {temperature_2m:-3,cloud_cover:75,wind_speed_10m:9,wind_direction_10m:350,weather_code:73,rain:0,showers:0,snowfall:.8}
};
const amountSettings = {
  cloud:{field:'cloud_cover',name:'云量',min:15,max:100,step:1,unit:'%'},
  rain:{field:'rain',name:'降雨量',min:.1,max:5,step:.1,unit:' mm'},
  snow:{field:'snowfall',name:'降雪量',min:.05,max:1.5,step:.05,unit:' cm'}
};
const amountInput=$('preview-amount');
const windInput=$('preview-wind');
function weatherVerse(data) {
  const light=data.temperature_2m<10?'冷光':data.temperature_2m<24?'微光':'暖光';
  const sky=data.rain>0?'雨声落在石板上':data.cloud_cover>70?'云压低了天幕':data.cloud_cover>30?'薄雾沿石板路漂浮':'天空露出大片留白';
  const wind=data.wind_speed_10m>22?'被风卷进远处':data.wind_speed_10m>7?'沿风缓缓散开':'在银杏树下停了一会儿';
  return sky+'，'+light+wind+'。';
}

function kind(code) {
  if(code>=95) return 'storm';
  if((code>=71 && code<=77) || code===85 || code===86) return 'snow';
  if(code>=51) return 'rain';
  if(code===45 || code===48) return 'fog';
  if(code>=2) return 'cloud';
  return 'clear';
}

function setScene() {
  if(mode==='live'){
    scene=current;
  } else {
    scene={...previews[mode],is_day:1};
  }
  const sceneKind=scene?kind(scene.weather_code):'clear';
  const label=scene?names[sceneKind]:'';
  $('scene-label').textContent=mode==='live'?(scene?.rain>0?'南京实况 · 有降水':'南京实况'):'模拟天气 · '+label;
  $('poem').textContent=scene?weatherVerse(scene):'等待此刻的天气落入球中。';
  for(const button of modeButtons) button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
  document.dispatchEvent(new CustomEvent('weather-scene',{detail:{data:scene,kind:sceneKind}}));
}

function showPreviewControls() {
  $('weather-adjust').hidden=mode==='live';
  if(mode==='live') return;
  const amount=amountSettings[mode];
  $('amount-control').hidden=!amount;
  if(amount){
    amountInput.min=amount.min;
    amountInput.max=amount.max;
    amountInput.step=amount.step;
    amountInput.value=previews[mode][amount.field];
    $('amount-label').textContent=amount.name;
    $('amount-value').value=amountInput.value+amount.unit;
  }
  windInput.value=previews[mode].wind_speed_10m;
  $('wind-value').value=windInput.value+' km/h';
}

amountInput.addEventListener('input',()=>{
  const amount=amountSettings[mode];
  if(!amount) return;
  previews[mode][amount.field]=amountInput.valueAsNumber;
  $('amount-value').value=amountInput.value+amount.unit;
  setScene();
});
windInput.addEventListener('input',()=>{
  if(mode==='live') return;
  previews[mode].wind_speed_10m=windInput.valueAsNumber;
  $('wind-value').value=windInput.value+' km/h';
  setScene();
});

document.addEventListener('weather-request',setScene);

for(const button of modeButtons){
  button.addEventListener('click',()=>{
    mode=button.dataset.mode;
    showPreviewControls();
    setScene();
  });
}

function currentWeather({current: data}={}) {
  const required = ['temperature_2m','relative_humidity_2m','wind_speed_10m',
    'wind_direction_10m','weather_code','cloud_cover','precipitation'];
  if (!data || !required.every(key => Number.isFinite(data[key]))) {
    throw new Error('Incomplete weather data');
  }
  const timestamp = Date.parse(data.time + ':00+08:00');
  if (!Number.isFinite(timestamp)) throw new Error('Missing weather time');
  return {
    ...data,
    time: data.time.replace('T', ' '),
    timestamp,
    humidity: data.relative_humidity_2m,
    windSpeed: Math.round(data.wind_speed_10m / 3.6 * 10) / 10,
    direction: data.wind_speed_10m === 0 ? null : data.wind_direction_10m,
    pressure: data.surface_pressure
  };
}

function show(data) {
  current=data;
  $('weather').textContent='南京 · 明孝陵';
  $('temp').textContent=data.temperature_2m+' °C';
  $('speed').textContent=data.windSpeed+' m/s';
  $('direction').textContent=data.direction===null?'静风':data.direction+'°';
  $('humidity').textContent=data.humidity+'%';
  $('rain').textContent=data.precipitation+' mm';
  $('pressure').textContent=Number.isFinite(data.pressure) && data.pressure>0 && data.pressure<1200
    ? data.pressure+' hPa' : '—';
  $('timestamp').textContent='数据时间 · '+data.time+'（北京时间）';
  if(mode==='live') setScene();
}

async function readWeather() {
  request?.abort();
  const controller=new AbortController();
  request=controller;
  $('refresh').disabled=true;
  $('status').textContent='正在读取天气';
  const timeout=setTimeout(()=>controller.abort(),12000);
  try {
    const response=await fetch(endpoint,{cache:'no-store',signal:controller.signal});
    if(!response.ok) throw new Error('Weather request failed');
    const data=currentWeather(await response.json());
    if(request!==controller) return;
    show(data);
    lastRead=Date.now();
    $('status').textContent=lastRead-data.timestamp>90*60*1000?'已获取最近一条数据':'已获取南京当前天气';
  } catch {
    if(request!==controller) return;
    $('status').textContent=current?'更新失败 · 保留上次天气':'天气暂不可用';
    if(!current && mode==='live') $('poem').textContent='此刻的天气尚未抵达。';
  } finally {
    clearTimeout(timeout);
    if(request===controller) $('refresh').disabled=false;
  }
}

$('refresh').addEventListener('click',readWeather);

window.addEventListener('pageshow',(event)=>{if(event.persisted) readWeather();});
setInterval(()=>{if(!document.hidden) readWeather();},300000);
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden && !$('refresh').disabled && Date.now()-(lastRead||0)>=300000) readWeather();
});
readWeather();
})();
