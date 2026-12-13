import * as THREE from './vendor/three.module.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {RoomEnvironment} from './vendor/RoomEnvironment.js';
import {createGlitter,createRain,groundHeightSampler} from './effects.js?v=slow-rise-rainfall';
import {createGlobeOptics} from './optics.js?v=slow-rise-rainfall';

const view=document.getElementById('viewport');
const help=document.getElementById('model-help');
const motion=document.getElementById('motion');
const closeUp=document.getElementById('zoom');
const buttons=[...document.querySelectorAll('[data-turn],#zoom,#stamp,#motion')];
let weather={kind:'clear'};
let formation=weatherFormation(weather);
document.addEventListener('weather-scene',event=>{
  weather=event.detail;
  formation=weatherFormation(weather);
});
document.dispatchEvent(new Event('weather-request'));

function weatherFormation({kind,data}) {
  const {clamp}=THREE.MathUtils;
  const cloud=clamp((data?.cloud_cover??0)/100,0,1);
  const rain=data?(data.rain+data.showers):0;
  const snowfall=data?.snowfall??0;
  const isSnow=kind==='snow' || (snowfall>0 && rain===0);
  const isRain=!isSnow && (kind==='rain' || kind==='storm' || rain>0);
  // Wind direction describes where the wind comes from. Three.js north is -Z.
  const heading=(data?.wind_direction_10m??0)*Math.PI/180;
  const wind=clamp((data?.wind_speed_10m??0)/32,0,1.25);
  return {
    cloud,
    fog:kind==='fog'?.94:Math.max(0,cloud-.57)*.38,
    mode:isSnow?2:isRain?1:0,
    rain:isRain?clamp(Math.sqrt(rain/4),.10,1):0,
    snow:isSnow?clamp(Math.sqrt(snowfall/1.5),.12,1):0,
    flowX:-Math.sin(heading)*wind,
    flowZ:Math.cos(heading)*wind,
    wind
  };
}

function textureMaterial(material, surfaceWeather) {
  const name=material.name;
  if(name.includes('花岗岩')) {
    material.color.multiplyScalar(.71);
    material.roughness=.88;
  }
  const scale=name.includes('胡桃木')?[1.15,44,1.15]
    :name.includes('银杏树皮')?[17,2.2,17]
    :name.includes('花岗岩')?[31,31,31]
    :name.includes('湿青石')?[27,27,27]
    :name.includes('氧化层')?[12,12,12]
    :name.includes('湿土')?[22,22,22]:null;
  if(!scale) return;
  const exposed=/花岗岩|湿青石|湿土/.test(name);
  material.onBeforeCompile=shader=>{
    shader.uniforms.grainScale={value:new THREE.Vector3(...scale)};
    shader.uniforms.surfaceWeather=surfaceWeather;
    shader.vertexShader=shader.vertexShader.replace('#include <common>',
      '#include <common>\nvarying vec3 vGrain;').replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvGrain=position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vGrain;
      uniform vec3 grainScale;
      uniform vec2 surfaceWeather;
      float hashGrain(vec3 n){return fract(sin(dot(n,vec3(127.1,311.7,74.7)))*43758.5453);}
      float noiseGrain(vec3 p) {
        vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mix(hashGrain(i),hashGrain(i+vec3(1,0,0)),f.x),
          mix(hashGrain(i+vec3(0,1,0)),hashGrain(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(hashGrain(i+vec3(0,0,1)),hashGrain(i+vec3(1,0,1)),f.x),
          mix(hashGrain(i+vec3(0,1,1)),hashGrain(i+vec3(1,1,1)),f.x),f.y),f.z);
      }`).replace('#include <color_fragment>',`#include <color_fragment>
        vec3 pos=vGrain*grainScale;
        float grain=.58*noiseGrain(pos)+.28*noiseGrain(pos*2.12)+.14*noiseGrain(pos*5.61);
        diffuseColor.rgb*=mix(.37,1.21,smoothstep(.03,.94,grain));`);
    if(exposed){
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        diffuseColor.rgb*=mix(1.,.64,surfaceWeather.x);
        roughnessFactor=mix(roughnessFactor,.19,surfaceWeather.x*.85);`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          vec3 worldNormal=inverseTransformDirection(normal,viewMatrix);
          float snowPatch=noiseGrain(vGrain*vec3(8.,12.,8.));
          float dusting=smoothstep(.37,.85,worldNormal.y)*smoothstep(.29,.65,snowPatch+surfaceWeather.y*.39)*surfaceWeather.y;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.79,.82),dusting*.97);`);
    }
  };
  material.customProgramCacheKey=()=>name;
}

function makeParticles(scene) {
  const count=610, seeds=Float32Array.from({length:count*3},()=>Math.random());
  const positions=new Float32Array(count*3);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('variation',new THREE.BufferAttribute(seeds,3));
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{mode:{value:0},ratio:{value:1},time:{value:0}},
    vertexShader:`uniform float mode,ratio;
      attribute vec3 variation;
      varying vec3 individual;
      void main(){
        individual=variation;
        vec4 point=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*point;
        float distanceScale=12./max(4.,-point.z);
        gl_PointSize=(mode==2.?mix(2.3,6.8,variation.x):mix(2.,5.,variation.x))*ratio*distanceScale;
      }`,
    fragmentShader:`uniform float mode,time;
      varying vec3 individual;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float opacity;
        vec3 color;
        if(mode==2.){
          float angle=atan(p.y,p.x)+individual.y*6.28+time*.20;
          float flake=.31+.052*cos(angle*6.);
          opacity=(1.-smoothstep(flake*.35,flake,length(p)))*mix(.38,.86,individual.z);
          color=vec3(.91,.95,1.);
        }else{
          float angle=time*.95+individual.y*6.28;
          p=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p;
          p.x/=mix(.28,1.,abs(sin(time*1.7+individual.z*12.)));
          opacity=(1.-smoothstep(.18,.43,length(p*vec2(1.,1.17))))*.77;
          color=mix(vec3(.66,.30,.08),vec3(1.,.76,.34),individual.z);
        }
        gl_FragColor=vec4(color,opacity);
      }`
  });
  const points=new THREE.Points(geometry,material);
  points.frustumCulled=false;
  scene.add(points);
  return (time,gust,ratio)=>{
    const {mode,wind,flowX,flowZ,snow}=formation;
    material.uniforms.mode.value=mode;
    material.uniforms.ratio.value=ratio;
    material.uniforms.time.value=time;
    const visible=mode===1?0
      :mode===2?Math.round(58+snow*(count-58)):Math.round(Math.max(0,wind-.38)*28);
    geometry.setDrawRange(0,visible);
    if(!visible) return;
    for(let i=0;i<visible;i++){
      const ix=i*3;
      const fall=mode===2?.09+snow*.053:.031+wind*.019;
      const y=1.13+3.86*THREE.MathUtils.euclideanModulo(seeds[ix+1]-time*fall,1);
      const limit=Math.sqrt(Math.max(0,2.52**2-(y-3.04)**2));
      const radius=Math.sqrt(seeds[ix+2])*limit;
      const angle=seeds[ix]*6.283+Math.sin(time*.64+seeds[ix+2]*5.)*.20+gust*.9;
      const drift=(4.99-y)*(mode===2?.28:.21);
      const x=Math.cos(angle)*radius+flowX*drift;
      const z=Math.sin(angle)*radius+flowZ*drift;
      const bound=Math.min(1,limit/Math.max(.001,Math.hypot(x,z)));
      positions[ix]=x*bound;
      positions[ix+1]=y;
      positions[ix+2]=z*bound;
    }
    geometry.attributes.position.needsUpdate=true;
  };
}

function directional(scene,color,energy,x,y,z) {
  const light=new THREE.DirectionalLight(color,energy);
  light.position.set(x,y,z);
  scene.add(light);
  return light;
}

function woodTable(scene) {
  const viewportSize=new THREE.Vector2(1,1);
  const table=new THREE.Mesh(new THREE.PlaneGeometry(18,18),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{viewportSize:{value:viewportSize}},
    vertexShader:`varying vec2 point;void main(){point=position.xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 point;uniform vec2 viewportSize;void main(){
      float breadth=1.-smoothstep(3.2,8.1,length(point*vec2(.86,1.)));
      float grain=sin(point.y*55.+sin(point.x*1.9+point.y*6.)*.62)*.5+.5;
      grain=grain*.33+.21*sin(point.y*116.+sin(point.x*3.))*grain;
      vec2 fromLight=(point-vec2(-3.1,.45))*vec2(.29,.39);
      float pool=exp(-dot(fromLight,fromLight));
      float contact=1.-smoothstep(1.91,2.36,length(point));
      vec2 castPoint=point-vec2(.77,-.53);
      float castShadow=1.-smoothstep(1.60,3.17,length(castPoint*vec2(.78,1.14)));
      float shadow=1.-(1.-contact*.95)*(1.-castShadow*.70);
      vec3 color=mix(vec3(.073,.042,.027),vec3(.255,.138,.075),pool*.73+grain*.12);
      vec2 screen=gl_FragCoord.xy/viewportSize;
      float side=min(screen.x,1.-screen.x);
      float feather=smoothstep(.01,.20,side)*smoothstep(0.,.07,screen.y);
      gl_FragColor=vec4(mix(color,vec3(.022,.012,.009),shadow),breadth*.87*feather);
    }`
  }));
  table.position.y=-.009;
  table.rotation.x=-Math.PI/2;
  table.renderOrder=-2;
  scene.add(table);
  return viewportSize;
}

function lanternGlow(model) {
  const light=new THREE.PointLight(0xffa655,4,1.75,2);
  light.position.set(-.65,1.59,.71);
  model.add(light);
  const spill=new THREE.SpotLight(0xffaf5b,2.5,1.6,.57,.83,2);
  spill.position.set(-.51,1.56,.71);
  spill.target.position.set(-.20,1.12,.67);
  model.add(spill,spill.target);
  const halo=new THREE.Mesh(new THREE.PlaneGeometry(.72,.72),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{power:{value:1}},
    vertexShader:`varying vec2 point;void main(){
      point=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 point;uniform float power;void main(){
      float d=length(point);
      float alpha=exp(-d*d*27.)*(1.-smoothstep(.21,.5,d))*.37;
      gl_FragColor=vec4(1.,.53,.15,alpha*power);
    }`
  }));
  halo.position.copy(light.position);
  halo.renderOrder=3;
  model.add(halo);
  const towardCamera=new THREE.Vector3(), lampWorld=new THREE.Vector3();
  return (camera,time,amount)=>{
    const flicker=1.+.033*Math.sin(time*5.1)+.02*Math.sin(time*9.2+1.);
    light.intensity=amount*4.9*flicker;
    spill.intensity=amount*3.3*flicker;
    light.getWorldPosition(lampWorld);
    towardCamera.copy(camera.position).sub(lampWorld).normalize();
    lampWorld.addScaledVector(towardCamera,.20);
    halo.position.copy(model.worldToLocal(lampWorld));
    halo.lookAt(camera.position);
    halo.material.uniforms.power.value=amount*flicker;
  };
}

async function mount() {
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
  try {
    renderer.setClearColor(0,0);
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.03;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=true;
    const scene=new THREE.Scene();
    const camera=new THREE.PerspectiveCamera(32,1,.05,80);
    const target=new THREE.Vector3(0,2.76,0);
    const orbit=new THREE.Spherical(12.25,1.41,-.11);
    const pmrem=new THREE.PMREMGenerator(renderer);
    const room=new RoomEnvironment();
    const environment=pmrem.fromScene(room,.055);
    scene.environment=environment.texture;
    scene.environmentIntensity=.32;
    room.dispose();
    pmrem.dispose();
    scene.add(new THREE.HemisphereLight(0xf3dabc,0x392a28,.48));
    const key=directional(scene,0xffe1af,2.8,-4.2,6.8,3.4);
    key.target.position.set(0,1.5,0);
    scene.add(key.target);
    key.castShadow=true;
    key.shadow.camera.left=-3.45;
    key.shadow.camera.right=3.45;
    key.shadow.camera.top=4.05;
    key.shadow.camera.bottom=-3.7;
    key.shadow.camera.far=16;
    key.shadow.mapSize.set(1536,1536);
    key.shadow.bias=-.00055;
    key.shadow.normalBias=.024;
    const fill=directional(scene,0xd5def0,.33,4,3,5);
    directional(scene,0xffc38e,1.22,1,6,-6);

    const response=await fetch(new URL('./stone-globe.glb.gz',import.meta.url));
    if(!response.ok) throw new Error('Model request failed');
    const downloaded=await response.arrayBuffer();
    const signature=new Uint8Array(downloaded,0,2);
    const buffer=signature[0]===0x1f && signature[1]===0x8b
      ? await new Response(new Blob([downloaded]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      : downloaded;
    const gltf=await new GLTFLoader().parseAsync(buffer,'');
    const model=gltf.scene;
    const finishes=new Set();
    let shell;
    const surfaceWeather={value:new THREE.Vector2()};
    model.traverse(node=>{
      if(!node.isMesh) return;
      if(!Array.isArray(node.material)&&node.material.name.includes('光学玻璃')){
        shell=node;
        return;
      }
      node.receiveShadow=true;
      const ownName=node.parent?.name ? node.name+' '+node.parent.name : node.name;
      node.castShadow=/古银杏|扇形叶|连续雕塑体|象座|石灯/.test(ownName);
      const materials=Array.isArray(node.material)?node.material:[node.material];
      for(const material of materials){
        if(finishes.has(material)) continue;
        finishes.add(material);
        textureMaterial(material,surfaceWeather);
      }
    });
    if(!shell) throw new Error('The globe shell is missing');
    const optics=createGlobeOptics(renderer,shell,camera);
    scene.add(model);
    const tableViewport=woodTable(scene);
    const updateLamp=lanternGlow(model);
    const updateParticles=makeParticles(scene);
    const groundHeight=groundHeightSampler(model);
    const glitter=createGlitter(model,groundHeight);
    const updateRain=createRain(model,groundHeight);
    const homeDistance=orbit.radius;
    let phi=orbit.phi,theta=orbit.theta,distance=orbit.radius,shake=-10;
    let previous=0, elapsed=0, motionTime=0, pointer=null;
    let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastX=0,lastY=0,travel=0;
    let fullGesture=false;

    const motionLabel=()=>{
      motion.textContent=paused?'继续天气动画':'暂停天气动画';
      motion.setAttribute('aria-pressed',String(paused));
    };
    motion.addEventListener('click',()=>{paused=!paused;motionLabel();});
    motionLabel();
    function shakeGlobe(){
      shake=elapsed;
      if(!paused) glitter.disturb(1.35,1.45,orbit.theta);
    }
    document.getElementById('stamp').addEventListener('click',shakeGlobe);
    closeUp.addEventListener('click',()=>{
      distance=distance===homeDistance?10.55:homeDistance;
      closeUp.setAttribute('aria-pressed',String(distance!==homeDistance));
    });
    for(const button of document.querySelectorAll('[data-turn]')){
      button.addEventListener('click',()=>{
        const direction=Number(button.dataset.turn);
        theta+=direction*.36;
        if(!paused) glitter.disturb(-direction*.52,.17,orbit.theta);
      });
    }
    view.addEventListener('pointerdown',event=>{
      if(event.button!==0||pointer!==null) return;
      pointer=event.pointerId;
      lastX=event.clientX;
      lastY=event.clientY;
      travel=0;
      fullGesture=false;
      view.setPointerCapture(pointer);
    });
    view.addEventListener('pointermove',event=>{
      if(event.pointerId!==pointer) return;
      const dx=event.clientX-lastX,dy=event.clientY-lastY;
      travel+=Math.hypot(dx,dy);
      theta-=dx*.0105;
      phi=THREE.MathUtils.clamp(phi-dy*.008,.99,1.58);
      if(!paused && !fullGesture){
        if(travel>=Math.max(33,view.clientWidth*.10)){
          glitter.disturb(dx<0?-1.35:1.35,1.30,orbit.theta);
          fullGesture=true;
        }else{
          glitter.disturb(dx/235,dy/235,orbit.theta);
        }
      }
      lastX=event.clientX;
      lastY=event.clientY;
    });
    view.addEventListener('pointerup',event=>{
      if(event.pointerId!==pointer) return;
      if(travel<5) shakeGlobe();
      else if(!paused && !fullGesture && travel>=16) glitter.disturb(1.19,.55,orbit.theta);
    });
    view.addEventListener('lostpointercapture',()=>{pointer=null;});

    const resize=()=>{
      const size=view.clientWidth;
      if(!size) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));
      renderer.setSize(size,size,false);
      renderer.getDrawingBufferSize(tableViewport);
      optics.resize();
    };
    resize();
    new ResizeObserver(resize).observe(view);

    const tint=new THREE.Color(), warm=new THREE.Color(0xffd39a);
    let displayedCloud=formation.cloud, displayedFog=formation.fog;
    let shadowTilt=0;
    const draw=now=>{
      const delta=previous?Math.min(.046,(now-previous)/1000):0;
      previous=now;
      elapsed+=delta;
      if(!paused) motionTime+=delta;
      const gust=paused?0:Math.max(0,1-(elapsed-shake)/1.45);
      orbit.theta+=(theta-orbit.theta)*.17;
      orbit.phi+=(phi-orbit.phi)*.17;
      orbit.radius+=(distance-orbit.radius)*.17;
      camera.position.setFromSpherical(orbit).add(target);
      camera.lookAt(target);
      model.rotation.z=gust*Math.sin(elapsed*20)*.036;
      if(Math.abs(model.rotation.z-shadowTilt)>.002 || (shadowTilt!==0 && model.rotation.z===0)){
        renderer.shadowMap.needsUpdate=true;
        shadowTilt=model.rotation.z;
      }
      const temp=weather.data?.temperature_2m??17;
      const cloud=displayedCloud+= (formation.cloud-displayedCloud)*.075;
      displayedFog+=(formation.fog-displayedFog)*.075;
      const {rain,snow}=formation;
      surfaceWeather.value.x+=(rain-surfaceWeather.value.x)*.065;
      surfaceWeather.value.y+=(snow-surfaceWeather.value.y)*.065;
      const night=weather.data?.is_day===0;
      tint.set(0xc3d8ff).lerp(warm,THREE.MathUtils.clamp((temp+5)/36,0,1));
      key.color.copy(tint);
      key.intensity=(night?2.34:3.15)-cloud*.91;
      fill.intensity=.23+cloud*.27;
      updateLamp(camera,motionTime,(night?.97:.52)+cloud*.38);
      updateParticles(motionTime,gust,renderer.getPixelRatio());
      updateRain(motionTime,formation);
      glitter.update(paused?0:delta,motionTime,formation);
      optics.render(scene,model,{...formation,cloud,fog:displayedFog,rain:surfaceWeather.value.x},motionTime);
    };
    draw(0);
    view.append(renderer.domElement);
    document.getElementById('model-preview').hidden=true;
    view.classList.add('ready');
    help.textContent='拖动或轻点球体，让亮片扬起再落下';
    for(const button of buttons) button.disabled=false;
    renderer.setAnimationLoop(draw);
  } catch(error) {
    renderer.dispose();
    throw error;
  }
}

mount().catch(error=>{
  help.textContent='3D 未能加载，当前显示 Blender 渲染预览';
  console.warn(error);
});
