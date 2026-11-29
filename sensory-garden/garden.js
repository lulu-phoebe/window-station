import * as T from './three.module.js';
import {makeGardenCollectibles} from './garden-mementos.mjs?v=1';
import {createMementoQuest} from './memento-quest.js?v=2';
import {GLTFLoader} from './vendor/GLTFLoader.js?v=texture-fix';
const scene=new T.Scene();scene.background=new T.Color('#aaa8a8');scene.fog=new T.FogExp2('#aaa8a8',.014);
const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;document.body.prepend(renderer.domElement);
const camera=new T.OrthographicCamera();let span=8.5;function resize(){const a=innerWidth/innerHeight;camera.left=-span*a/2;camera.right=span*a/2;camera.top=span/2;camera.bottom=-span/2;camera.near=.1;camera.far=130;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}resize();addEventListener('resize',resize);
scene.add(new T.HemisphereLight('#fff1d2','#737957',1.65));const sun=new T.DirectionalLight('#ffe3aa',2.1);sun.position.set(-12,25,8);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:1,far:80});sun.shadow.bias=-.001;sun.shadow.normalBias=.04;scene.add(sun);
const mats={};function mat(c){return mats[c]??=new T.MeshStandardMaterial({color:c,roughness:1,flatShading:true})}function mesh(g,c,x=0,y=0,z=0,parent=scene){const m=new T.Mesh(g,mat(c));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}function box(w,h,d,c,x,y,z,p){return mesh(new T.BoxGeometry(w,h,d),c,x,y,z,p)}
let seed=981;function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}function riverX(z){return .4+Math.sin(z*.14)*2.5+Math.sin(z*.31)*.55}function riverW(z){return 3.65+1.05*Math.exp(-Math.pow((z-8)/7,2))+.28*Math.sin(z*.27)+.12*Math.sin(z*.73)}
function makeTerrainBank(side){const rows=180,cols=26,pos=[],idx=[];for(let i=0;i<=rows;i++){const z=-42.5+i*85/rows,edge=riverX(z)+side*(riverW(z)+.06);for(let j=0;j<=cols;j++){const u=j/cols,x=side<0?-42.5+(edge+42.5)*u:edge+(42.5-edge)*u;pos.push(x,-.12,z);if(i<rows&&j<cols){const a=i*(cols+1)+j,b=a+1,c=a+cols+1,d=c+1;idx.push(a,c,b,b,c,d)}}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();const m=new T.Mesh(g,new T.MeshStandardMaterial({color:'#85865d',roughness:1,side:T.DoubleSide}));m.userData.noReflection=true;m.receiveShadow=true;scene.add(m)}makeTerrainBank(-1);makeTerrainBank(1);
// Broad painterly patches, with soft irregular edges.
for(let i=0;i<180;i++){let x=(rnd()-.5)*65,z=(rnd()-.5)*65;const radius=.75+rnd()*2.2;if(Math.abs(x-riverX(z))<riverW(z)+radius+4.0){i--;continue;}const patch=mesh(new T.CircleGeometry(radius,16),['#808457','#8d8b60','#968b63','#797f53'][i%4],x,-.105+rnd()*.005,z);patch.userData.noReflection=true;patch.rotation.x=-Math.PI/2;patch.scale.y=.45+rnd()*.55;}
const waterRows=520,waterCols=72,verts=[],uv=[],idx=[];for(let i=0;i<=waterRows;i++){const z=-43+i*86/waterRows,x=riverX(z),w=riverW(z);for(let j=0;j<=waterCols;j++){const u=j/waterCols;verts.push(x-w+2*w*u,-.62,z);uv.push(u,i/waterRows*18);if(i<waterRows&&j<waterCols){const a=i*(waterCols+1)+j,b=a+1,c=a+waterCols+1,d=c+1;idx.push(a,b,c,b,d,c)}}}const rg=new T.BufferGeometry();rg.setAttribute('position',new T.Float32BufferAttribute(verts,3));rg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));rg.setIndex(idx);rg.computeVertexNormals();const bedGeo=new T.BufferGeometry();const bedPos=[];for(let i=0;i<=waterRows;i++){const z=-43+i*86/waterRows,x=riverX(z),w=riverW(z)*.985;for(let j=0;j<=waterCols;j++){const u=j/waterCols;bedPos.push(x-w+2*w*u,-.94,z)}}bedGeo.setAttribute('position',new T.Float32BufferAttribute(bedPos,3));bedGeo.setIndex(idx);bedGeo.computeVertexNormals();const riverBed=new T.Mesh(bedGeo,new T.MeshStandardMaterial({color:'#244b68',roughness:.92,side:T.DoubleSide}));riverBed.receiveShadow=true;scene.add(riverBed);rg.userData.basePositions=new Float32Array(rg.attributes.position.array);function waterHeight(x,z,t){const warp=.22*Math.sin(z*.19+x*.16)+.15*Math.sin(z*.41-x*.23)+.08*Math.sin(x*.53+z*.37);const a=z*.72+x*.38+warp-t*.52,b=z*1.34-x*.67+warp*.72-t*.78,c=z*2.72+x*1.52+warp*.42-t*1.08,d=z*5.1-x*2.6+warp*.2-t*1.46,e=z*8.4+x*4.1+warp*.12-t*1.82;return Math.sin(a)*.13+Math.sin(b)*.09+Math.sin(c)*.055+Math.sin(d)*.026+Math.sin(e)*.01}const waterMat=new T.MeshPhongMaterial({color:'#2d4775',specular:'#e8f7ff',shininess:265,transparent:true,opacity:.94,depthWrite:false,side:T.DoubleSide});waterMat.reflectivity=.04;
waterMat.reflectivity=.08;waterMat.needsUpdate=true;const water=new T.Mesh(rg,waterMat);water.receiveShadow=true;scene.add(water);
const reflectionTarget=new T.WebGLRenderTarget(768,768,{depthBuffer:true,stencilBuffer:false}),reflectionSkyColor=new T.Color('#aaa8a8');reflectionTarget.texture.colorSpace=T.SRGBColorSpace;const mirrorCamera=camera.clone(),mirrorViewProjection=new T.Matrix4(),reflectionUniforms={texture:{value:reflectionTarget.texture},matrix:{value:mirrorViewProjection}};
water.material.onBeforeCompile=shader=>{shader.uniforms.uSceneReflection=reflectionUniforms.texture;shader.uniforms.uMirrorViewProjection=reflectionUniforms.matrix;shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 uMirrorViewProjection;\nvarying vec4 vMirrorCoord;').replace('#include <project_vertex>','#include <project_vertex>\nvMirrorCoord=uMirrorViewProjection*modelMatrix*vec4(transformed,1.0);');shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uSceneReflection;\nvarying vec4 vMirrorCoord;').replace('#include <opaque_fragment>','#include <opaque_fragment>\nvec2 mirrorUv=vMirrorCoord.xy/max(vMirrorCoord.w,0.0001)*0.5+0.5;\nmirrorUv+=normal.xy*0.012;\nvec3 sceneReflection=texture2D(uSceneReflection,mirrorUv).rgb;\nfloat reflectionFade=smoothstep(0.0,0.08,mirrorUv.x)*smoothstep(0.0,0.08,mirrorUv.y)*smoothstep(0.0,0.08,1.0-mirrorUv.x)*smoothstep(0.0,0.08,1.0-mirrorUv.y);\ngl_FragColor.rgb=mix(gl_FragColor.rgb,sceneReflection,0.36*reflectionFade);');};water.material.needsUpdate=true;

// Tiny four-point glints drift with the river and twinkle as the wave turns to the light.
const glintShape=new T.Shape();glintShape.moveTo(0,.5);glintShape.quadraticCurveTo(.07,.13,.5,0);glintShape.quadraticCurveTo(.12,-.07,0,-.5);glintShape.quadraticCurveTo(-.07,-.13,-.5,0);glintShape.quadraticCurveTo(-.12,.07,0,.5);glintShape.closePath();const glintGeo=new T.ShapeGeometry(glintShape,2);const glintMat=new T.MeshBasicMaterial({color:'#fff0bd',transparent:true,opacity:.82,depthWrite:false,side:T.DoubleSide,toneMapped:false});const glintCount=92,riverGlints=new T.InstancedMesh(glintGeo,glintMat,glintCount),glintData=[],glintDummy=new T.Object3D();
for(let i=0;i<glintCount;i++){const z=-42+rnd()*84,u=.18+rnd()*.64,size=.028+Math.pow(rnd(),2)*.105;glintData.push({z,u,size,phase:rnd()*Math.PI*2,speed:.24+rnd()*.62,turn:(rnd()-.5)*.8});const x=riverX(z)+(u-.5)*riverW(z)*1.7;glintDummy.position.set(x,-.62+waterHeight(x,z,0)+.028,z);glintDummy.rotation.set(-Math.PI/2,0,(rnd()-.5)*.7);glintDummy.scale.set(size,size,1);glintDummy.updateMatrix();riverGlints.setMatrixAt(i,glintDummy.matrix)}riverGlints.instanceMatrix.needsUpdate=true;riverGlints.renderOrder=3;scene.add(riverGlints);
// Small low-poly fish drift quietly below the reflective surface.
const fishSwimmers=[];function makeFish(z,lane,color,fin){const g=new T.Group(),body=new T.Mesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({color,transparent:true,opacity:.93,depthWrite:false}));body.scale.set(.15,.075,.36);body.renderOrder=2;body.userData.noReflection=true;g.add(body);const tail=new T.Mesh(new T.ConeGeometry(.125,.22,3),new T.MeshBasicMaterial({color:fin,transparent:true,opacity:.86,depthWrite:false}));tail.rotation.x=-Math.PI/2;tail.position.z=-.38;tail.renderOrder=2;tail.userData.noReflection=true;g.add(tail);const dorsal=new T.Mesh(new T.TetrahedronGeometry(.1,0),new T.MeshBasicMaterial({color:fin,transparent:true,opacity:.76,depthWrite:false}));dorsal.scale.set(.58,.6,1);dorsal.position.set(0,.075,-.015);dorsal.renderOrder=2;dorsal.userData.noReflection=true;g.add(dorsal);const eyeMat=new T.MeshBasicMaterial({color:'#233a42',transparent:true,opacity:.8,depthWrite:false});for(const side of [-1,1]){const eye=new T.Mesh(new T.SphereGeometry(.018,5,4),eyeMat);eye.position.set(side*.09,.025,.15);eye.renderOrder=2;eye.userData.noReflection=true;g.add(eye)}g.renderOrder=2;scene.add(g);const x=riverX(z)+lane*riverW(z)*.55;g.position.set(x,-.76,z);fishSwimmers.push({g,tail,z,lane,phase:rnd()*Math.PI*2,speed:.15+rnd()*.44})}[[0,-.62,'#d8b36e','#bb8550'],[4,.18,'#b8cdb8','#7b9d8b'],[7,.65,'#dfb86f','#bf8750'],[12,-.20,'#a9c4b4','#739991'],[18,.48,'#d3bd82','#ad9059'],[24,-.70,'#b9ccbb','#789989'],[31,.12,'#d7b777','#b38853']].forEach(([z,lane,color,fin])=>makeFish(z,lane,color,fin));
function riverTurf(side){const rows=260,cols=3,p=[],colors=[],ids=[];for(let i=0;i<=rows;i++){const z=-43+i*86/rows,edge=riverX(z)+side*(riverW(z)+.06);for(let j=0;j<=cols;j++){const u=j/cols,x=edge+side*.48*u,y=-.105+.004*Math.sin(z*1.4+side)+.003*Math.sin(z*.7+u*4);p.push(x,y,z);const pal=['#86a55a','#78974e','#94ad66','#6e8e49'],c=new T.Color(pal[(i*7+j*3+Math.floor((Math.sin(z*1.3+side)+1)*2))%pal.length]);colors.push(c.r,c.g,c.b);if(i<rows&&j<cols){const a=i*(cols+1)+j,b=a+1,cx=a+cols+1,d=cx+1;ids.push(a,cx,b,b,cx,d)}}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(ids);g.computeVertexNormals();const turf=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true,side:T.DoubleSide}));turf.userData.noReflection=true;turf.receiveShadow=true;scene.add(turf)}riverTurf(-1);riverTurf(1);
function riverBank(side){const rows=280,levels=2,p=[],colors=[],ids=[];for(let i=0;i<=rows;i++){const z=-43+i*86/rows,edge=riverX(z)+side*(riverW(z)+.06),rough=Math.sin(z*1.7+side)*.018+Math.sin(z*.61-side)*.018,topY=-.115+rough,bottomY=-.94+.012*Math.sin(z*.9+side),xs=[edge,edge-side*.11,edge-side*.22],ys=[topY,(topY+bottomY)*.5,bottomY],cs=['#c89a79','#ac795d','#805e49'];for(let k=0;k<3;k++){p.push(xs[k],ys[k],z);const c=new T.Color(cs[k]);const shade=.82+.18*(.5+.5*Math.sin(z*2.1+k*1.7));colors.push(c.r*shade,c.g*shade,c.b*shade);if(i<rows&&k<2){const a=i*3+k,b=a+1,cx=a+3,d=cx+1;if((i+k)%2)ids.push(a,cx,b,b,cx,d);else ids.push(a,cx,d,a,d,b)}}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(ids);g.computeVertexNormals();const wall=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true,side:T.DoubleSide}));wall.castShadow=true;wall.receiveShadow=true;scene.add(wall)}riverBank(-1);riverBank(1);
// Wood bridges stretch across the creek.
const bridgeDeckHeight=.38,bridgeRampLength=1.35,bridgeRailOffset=.86;
const bridges=[],bridgeSurfaces=[];
function bridgeHeight(bridge,x){
  const distance=Math.abs(x-bridge.x)-bridge.halfDeck;
  return bridgeDeckHeight*(1-T.MathUtils.clamp(distance/bridgeRampLength,0,1));
}
function bridge(z){
  const x=riverX(z),halfDeck=Math.max(riverW(z-.9),riverW(z),riverW(z+.9))+.35;
  const structure={x,z,halfDeck};
  bridges.push(structure);
  const group=new T.Group();
  group.position.set(x,0,z);scene.add(group);
  const deckWidth=1.99;
  const plankCount=Math.ceil(2*halfDeck/.30),step=2*halfDeck/plankCount;
  for(let i=0;i<plankCount;i++){
    const local=-halfDeck+(i+.5)*step;
    bridgeSurfaces.push(box(step-.012,.14,deckWidth,i%3?'#b99972':'#c6aa82',local,bridgeDeckHeight-.07,0,group));
  }
  for(const side of [-1,1]){
    const rampX=side*(halfDeck+bridgeRampLength*.5);
    const slope=side*-Math.atan2(bridgeDeckHeight,bridgeRampLength);
    const ramp=new T.Group();
    ramp.position.set(rampX,bridgeDeckHeight*.5,0);ramp.rotation.z=slope;group.add(ramp);
    const rampLength=Math.hypot(bridgeRampLength,bridgeDeckHeight);
    for(let j=0;j<5;j++){
      const interval=rampLength/5;
      bridgeSurfaces.push(box(interval-.012,.12,deckWidth,j%2?'#b59570':'#c3a47b',(j-2)*interval,-.06,0,ramp));
    }
    box(rampLength,.10,.11,'#62573f',0,-.17,.68,ramp);
    box(rampLength,.10,.11,'#62573f',0,-.17,-.68,ramp);
    box(.32,.20,1.92,'#847a60',side*(halfDeck+bridgeRampLength-.13),-.115,0,group);
  }
  for(const zz of [-bridgeRailOffset,bridgeRailOffset]){
    box(halfDeck*2,.18,.14,'#6e5e43',0,.17,zz,group);
    box(halfDeck*2+.1,.085,.11,'#a49b74',0,1.06,zz,group);
    for(const span of [-.83,-.41,0,.41,.83])
      box(.11,.75,.11,'#8d8662',halfDeck*span,.72,zz,group);
    for(const span of [-.70,.70])
      box(.19,1.31,.20,'#645941',halfDeck*span,-.39,zz,group);
  }
  for(const span of [-.70,.70])box(.20,.13,1.91,'#756449',halfDeck*span,-.06,0,group);
}
bridge(8.9);
bridge(-11.8);
const pts=[];
function connectBridgePaths(){
  const [south,north]=bridges;
  const roadSurface=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
  const dirt=new T.Color('#a88560'),warm=new T.Color('#bc986a');
  function mouth(bridge,side,extra=0){
    return new T.Vector3(bridge.x+side*(bridge.halfDeck+bridgeRampLength+extra),-.081,bridge.z);
  }
  for(const side of [-1,1]){
    const from=mouth(south,side,-.07),to=mouth(north,side,-.07);
    const entry=mouth(south,side,1.95),exit=mouth(north,side,1.95);
    const bends=side<0?[[-8.7,6],[-11.4,3],[-12.3,-1],[-11,-5],[-10.1,-9]]:[[11.4,5],[12.5,1],[11.1,-4],[8.6,-8.2]];
    const mid=new T.CatmullRomCurve3([mouth(south,side,.25),entry,...bends.map(([x,z])=>new T.Vector3(x,-.081,z)),exit,mouth(north,side,.25)]);
    const segments=bends.length+3;
    const middle=Array.from({length:121},(_,i)=>mid.getPoint((1+(segments-2)*i/120)/segments));
    const samples=[
      ...Array.from({length:9},(_,i)=>from.clone().lerp(entry,i/9)),
      ...middle,
      ...Array.from({length:9},(_,i)=>exit.clone().lerp(to,(i+1)/9))
    ];
    pts.push(...samples);
    const vertices=[],colors=[],triangles=[];
    for(let i=0;i<samples.length;i++){
      const p=samples[i],tangent=samples[Math.min(samples.length-1,i+1)].clone().sub(samples[Math.max(0,i-1)]).normalize();
      const edge=Math.min(i,samples.length-1-i);
      const blend=Math.min(1,edge/9);
      const width=.965+blend*(.078*Math.sin(i*.29)+.048*Math.sin(i*.91));
      for(const sideOffset of [-1,0,1]){
        vertices.push(p.x-tangent.z*sideOffset*width,p.y,p.z+tangent.x*sideOffset*width);
        const tone=.32+.11*Math.sin(i*.47+sideOffset)+.07*Math.cos(i*1.08+sideOffset*2)-.11*Math.abs(sideOffset);
        colors.push(...dirt.clone().lerp(warm,tone).toArray());
      }
      if(i>0){
        const row=(i-1)*3;
        for(let j=0;j<2;j++)triangles.push(row+j,row+j+1,row+j+3,row+j+1,row+j+4,row+j+3);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(triangles);
    geometry.computeVertexNormals();
    const trail=new T.Mesh(geometry,roadSurface);
    trail.receiveShadow=true;
    scene.add(trail);
  }
}
connectBridgePaths();

function surfaceHeight(x,z){
  const crossing=bridges.find(b=>Math.abs(z-b.z)<=.78&&Math.abs(x-b.x)<=b.halfDeck+bridgeRampLength);
  return crossing?bridgeHeight(crossing,x):0;
}

function bridgeBlocks(x,z){
  const edge=bridges.find(b=>Math.abs(x-b.x)<b.halfDeck+bridgeRampLength-.08&&Math.abs(z-b.z)<1.12);
  return edge&&Math.abs(z-edge.z)>.68;
}

const obstacles=[],leaves=[];const foliage=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({color:'#fff',roughness:1,flatShading:true}),1200);const foliageDummy=new T.Object3D(),foliageColor=new T.Color();let foliageCount=0;scene.add(foliage);
function moveOutsideBridgeApproach(x,z,radius){
  for(const bridge of bridges){
    const entranceReach=bridge.halfDeck+bridgeRampLength+1.1+radius;
    const sideClearance=1.12+radius;
    if(Math.abs(x-bridge.x)>=entranceReach||Math.abs(z-bridge.z)>=sideClearance)continue;
    const bank=x<bridge.x?-1:1;
    z=bridge.z+(z<bridge.z?-1:1)*(sideClearance+.45);
    const river=riverX(z), shoreline=riverW(z)+radius+.18;
    x=bank<0?Math.min(x,river-shoreline):Math.max(x,river+shoreline);
  }
  return [x,z];
}
function tree(x,z,s=1){
  [x,z]=moveOutsideBridgeApproach(x,z,s*1.15);
  const g=new T.Group();g.position.set(x,0,z);g.scale.setScalar(s);scene.add(g);mesh(new T.CylinderGeometry(.09,.2,2.9,7),'#79563c',0,1.45,0,g);for(let j=0;j<5;j++){const a=j*1.26,h=.95+j*.27;const branch=mesh(new T.CylinderGeometry(.025,.06,.9,5),'#876343',Math.cos(a)*.34,h,Math.sin(a)*.34,g);branch.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(Math.cos(a),.55,Math.sin(a)).normalize());}const colors=['#87914f','#a0a46a','#788447','#b3ae72','#8f9858','#c0b477'];for(let level=0;level<3;level++){const h=1.95+level*.4,ring=.60-level*.08,size=.78-level*.045;for(let j=0;j<6;j++){const a=j*Math.PI/3+level*.2;foliageDummy.position.set(x+Math.cos(a)*ring*s,h*s,z+Math.sin(a)*ring*s);foliageDummy.rotation.set((rnd()-.5)*.15,a*.3,(rnd()-.5)*.15);foliageDummy.scale.set(size*s,size*.9*s,size*s);foliageDummy.updateMatrix();foliage.setMatrixAt(foliageCount,foliageDummy.matrix);foliageColor.set(colors[Math.floor(rnd()*colors.length)]);foliage.setColorAt(foliageCount,foliageColor);foliageCount++;}foliageDummy.position.set(x,(h+.04)*s,z);foliageDummy.rotation.set(0,rnd()*6,0);foliageDummy.scale.set(size*.88*s,size*.94*s,size*.88*s);foliageDummy.updateMatrix();foliage.setMatrixAt(foliageCount,foliageDummy.matrix);foliageColor.set(colors[Math.floor(rnd()*colors.length)]);foliage.setColorAt(foliageCount,foliageColor);foliageCount++;}foliageDummy.position.set(x,3.2*s,z);foliageDummy.rotation.set(0,0,0);foliageDummy.scale.setScalar(.59*s);foliageDummy.updateMatrix();foliage.setMatrixAt(foliageCount,foliageDummy.matrix);foliageColor.set('#a0a46a');foliage.setColorAt(foliageCount,foliageColor);foliageCount++;obstacles.push({x,z,r:s*.95})}
tree(-3,9,.92);let treeSeed=681;function treeRnd(){treeSeed=(treeSeed*1664525+1013904223)>>>0;return treeSeed/4294967296}for(let i=0;i<38;){const x=(treeRnd()-.5)*55,z=(treeRnd()-.5)*55;if([[-12,0],[-3,-12],[10,2]].some(([a,b])=>Math.hypot(x-a,z-b)<2.3)||Math.abs(x-riverX(z))<riverW(z)+1.1||Math.hypot(x+15,z)<10||pts.some((p,k)=>k%5===0&&Math.hypot(x-p.x,z-p.z)<2.1))continue;tree(x,z,.8+treeRnd()*.6);i++}foliage.count=foliageCount;foliage.instanceMatrix.needsUpdate=true;if(foliage.instanceColor)foliage.instanceColor.needsUpdate=true;
// Instanced meadow blades and tiny wildflowers.
const bladeGeo=new T.ConeGeometry(.075,.32,3);bladeGeo.translate(0,.16,0);const grass=new T.InstancedMesh(bladeGeo,mat('#8e9660'),6500);const dummy=new T.Object3D();let n=0;for(let i=0;i<10000&&n<6500;i++){const x=(rnd()-.5)*60,z=(rnd()-.5)*60;if(Math.abs(x-riverX(z))<riverW(z)+.25||Math.hypot(x+15,z)<8.5||pts.some((p,k)=>k%3===0&&Math.hypot(x-p.x,z-p.z)<.88))continue;dummy.position.set(x,0,z);dummy.rotation.set(0,rnd()*6.28,(rnd()-.5)*.3);dummy.scale.setScalar(.25+rnd()*.55);dummy.updateMatrix();grass.setMatrixAt(n++,dummy.matrix)}grass.count=n;scene.add(grass);
// Small daisy patches make the path feel tended and hand-built.
const petalGeo=new T.SphereGeometry(1,7,5),petals=new T.InstancedMesh(petalGeo,new T.MeshStandardMaterial({color:'#fff4d8',roughness:.95,flatShading:true}),720),centers=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.MeshStandardMaterial({color:'#e8b84d',roughness:.95,flatShading:true}),90),stems=new T.InstancedMesh(new T.CylinderGeometry(.018,.025,.34,5),mat('#78834d'),90);let petalCount=0,flowerCount=0;const flowerOffsets=[[-13,8],[-12,12],[-6,11],[-6,6],[-9,4],[-13,4],[-4,9],[-5,13],[-14,11]];for(const [cx,cz] of flowerOffsets)for(let k=0;k<10;k++){const x=cx+(rnd()-.5)*.8,z=cz+(rnd()-.5)*.8;if(Math.abs(x-riverX(z))<riverW(z)+.3||Math.hypot(x+15,z)<9)continue;const h=.34+rnd()*.14;dummy.position.set(x,.17,z);dummy.rotation.set(0,rnd()*6,0);dummy.scale.setScalar(.8+rnd()*.45);dummy.updateMatrix();stems.setMatrixAt(flowerCount,dummy.matrix);dummy.position.set(x,h,z);dummy.scale.set(.055,.04,.055);dummy.updateMatrix();centers.setMatrixAt(flowerCount,dummy.matrix);for(let j=0;j<8;j++){const a=j*Math.PI/4;dummy.position.set(x+Math.cos(a)*.105,h,z+Math.sin(a)*.105);dummy.rotation.set(0,-a,0);dummy.scale.set(.09,.035,.052);dummy.updateMatrix();petals.setMatrixAt(petalCount++,dummy.matrix)}flowerCount++}petals.count=petalCount;centers.count=flowerCount;stems.count=flowerCount;petals.instanceMatrix.needsUpdate=true;centers.instanceMatrix.needsUpdate=true;stems.instanceMatrix.needsUpdate=true;scene.add(stems,petals,centers);
const shoreRocks=[];for(let i=0;i<28;i++){let z=(rnd()-.5)*50;const size=.24+rnd()*.42;let x=riverX(z)+(rnd()>.5?1:-1)*(riverW(z)+size+.18);[x,z]=moveOutsideBridgeApproach(x,z,size);const r=mesh(new T.IcosahedronGeometry(size,0),'#9b8c6e',x,.08,z);r.scale.y=.55;shoreRocks.push({x,z,r:size})}
function addBankShrub(side,z){const edge=riverX(z)+side*(riverW(z)+.08+.16*Math.sin(z*.61+side*1.7)+.06*Math.sin(z*1.48+side)),width=1.40+.20*Math.sin(z*.43+side*1.3)+.10*Math.sin(z*1.07-side),u=.68+rnd()*.2,x=edge+side*width*u,y=-.11;const g=new T.Group();g.position.set(x,y,z);scene.add(g);const palette=['#496f43','#5c8149','#729150','#879b59'];for(let j=0;j<4;j++){const radius=.34+rnd()*.14,angle=j*1.57+rnd()*.35;const b=mesh(new T.IcosahedronGeometry(1,1),palette[(j+Math.floor(rnd()*3))%palette.length],Math.cos(angle)*.2,.18+rnd()*.08,Math.sin(angle)*.2,g);b.scale.set(radius*1.25,radius*.86,radius)}obstacles.push({x,z,r:.58})}for(const side of [-1,1]){for(let z=-39+rnd()*2;z<40;z+=3.2+rnd()*2.1){if(Math.abs(z-8.9)<3.1||Math.abs(z+11.8)<3.1)continue;const edge=riverX(z)+side*(riverW(z)+.08+.16*Math.sin(z*.61+side*1.7)+.06*Math.sin(z*1.48+side)),x=edge+side*1.05;if(obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+.3)||shoreRocks.some(r=>Math.hypot(x-r.x,z-r.z)<r.r+.25)||flowerOffsets.some(([fx,fz])=>Math.hypot(x-fx,z-fz)<1.2))continue;addBankShrub(side,z)}}
// Flat, lobed autumn leaves gather in irregular drifts rather than a uniform carpet.
const leafShape=new T.Shape();leafShape.moveTo(0,-.32);leafShape.lineTo(-.025,-.13);leafShape.quadraticCurveTo(-.14,-.205,-.205,-.13);leafShape.quadraticCurveTo(-.26,-.07,-.16,-.015);leafShape.quadraticCurveTo(-.31,-.005,-.24,.075);leafShape.quadraticCurveTo(-.18,.13,-.095,.08);leafShape.quadraticCurveTo(-.12,.20,-.045,.245);leafShape.quadraticCurveTo(-.012,.265,0,.31);leafShape.quadraticCurveTo(.018,.235,.05,.20);leafShape.quadraticCurveTo(.12,.14,.095,.08);leafShape.quadraticCurveTo(.19,.13,.24,.075);leafShape.quadraticCurveTo(.31,-.005,.16,-.015);leafShape.quadraticCurveTo(.26,-.07,.205,-.13);leafShape.quadraticCurveTo(.14,-.205,.025,-.13);leafShape.lineTo(0,-.32);leafShape.closePath();const fallenGeo=new T.ShapeGeometry(leafShape),fallMat=new T.MeshBasicMaterial({color:'#f5ce6c',side:T.DoubleSide,toneMapped:false});const fallen=new T.InstancedMesh(fallenGeo,fallMat,2200),worldLeafData=[];let count=0;const leafD=new T.Object3D(),leafColor=new T.Color();for(let i=0;i<5000&&count<2200;i++){const x=(rnd()-.5)*51,z=(rnd()-.5)*51;if(Math.abs(x-riverX(z))<riverW(z)+.2||Math.hypot(x+15,z)<9)continue;const drift=.5+.5*Math.sin(x*.39+Math.sin(z*.24)*2);if(rnd()>drift*.8+.1)continue;const baseY=.018+rnd()*.012,baseRx=-Math.PI/2+(rnd()-.5)*.1,baseRz=rnd()*Math.PI*2,size=.6+rnd()*.85;leafD.position.set(x,baseY,z);leafD.rotation.set(baseRx,0,baseRz);leafD.scale.setScalar(size);leafD.updateMatrix();fallen.setMatrixAt(count,leafD.matrix);leafColor.set(['#dfa74b','#bd7540','#d1a65d','#e5c677'][Math.floor(rnd()*4)]);fallen.setColorAt(count,leafColor);worldLeafData.push({index:count,x,z,baseY,baseRx,baseRz,size,phase:rnd()*Math.PI*2,duration:1.35+rnd()*.8,airborne:false,life:0,kickX:0,kickZ:0});count++}fallen.count=count;fallen.castShadow=false;scene.add(fallen);

const chair=new T.Group();chair.position.set(-15,0,0);chair.rotation.y=.25;scene.add(chair);box(1.35,.15,1.25,'#c9a36d',0,1.05,0,chair);box(1.35,.7,.13,'#d2b780',0,1.88,-.53,chair);for(const x of [-.54,.54])for(const z of [-.47,.47])box(.09,1.05,.09,'#65533d',x,.52,z,chair);for(const x of [-.54,.54])box(.08,1,.08,'#65533d',x,1.55,-.52,chair);for(let i=0;i<5;i++)box(.025,.56,.045,'#b49a6c',-.43+i*.215,1.87,-.445,chair);
// An airy clearing framed by naturally scattered autumn leaves.
const clearingLeafPalette=['#d99b36','#e9b64a','#c77c37','#f0c761','#b97134'],clearingLeafClusters=[[-6,-3,1.55,1.05],[-.5,-7,1.65,1.15],[6.6,-2.1,1.5,1.2],[4.8,5.5,1.9,1.25],[-6.4,4.3,1.65,1.35],[-3.5,3.3,1.25,.9]],clearingLeaves=new T.InstancedMesh(fallenGeo,fallMat,460),clearingLeafDummy=new T.Object3D(),clearingLeafColor=new T.Color(),clearingLeafData=[];
function clearingGaussian(){return Math.sqrt(-2*Math.log(Math.max(rnd(),.00001)))*Math.cos(rnd()*Math.PI*2)}
for(let i=0;i<460;i++){const cluster=clearingLeafClusters[Math.floor(rnd()*clearingLeafClusters.length)];let x,z,tries=0;do{x=chair.position.x+cluster[0]+clearingGaussian()*cluster[2];z=chair.position.z+cluster[1]+clearingGaussian()*cluster[3];tries++}while(Math.hypot(x-chair.position.x,z-chair.position.z)<4.25&&tries<12);const baseY=.012+rnd()*.018,baseRx=-Math.PI/2+(rnd()-.5)*.18,baseRz=rnd()*Math.PI*2,size=.52+rnd()*.88;clearingLeafDummy.position.set(x,baseY,z);clearingLeafDummy.rotation.set(baseRx,0,baseRz);clearingLeafDummy.scale.setScalar(size);clearingLeafDummy.updateMatrix();clearingLeaves.setMatrixAt(i,clearingLeafDummy.matrix);clearingLeafColor.set(clearingLeafPalette[Math.floor(rnd()*clearingLeafPalette.length)]);clearingLeaves.setColorAt(i,clearingLeafColor);clearingLeafData.push({index:i,x,z,baseY,baseRx,baseRz,size,phase:rnd()*Math.PI*2,duration:.86+rnd()*.6,airborne:false,life:0,kickX:0,kickZ:0})}clearingLeaves.instanceMatrix.needsUpdate=true;if(clearingLeaves.instanceColor)clearingLeaves.instanceColor.needsUpdate=true;clearingLeaves.castShadow=false;scene.add(clearingLeaves);

const clearingDustClouds=[],clearingDustMaterials=[];for(const layer of [{count:26,size:2,opacity:.35},{count:28,size:2.7,opacity:.4},{count:20,size:3.3,opacity:.32}]){const positions=new Float32Array(layer.count*3),colors=new Float32Array(layer.count*3),motion=[];for(let i=0;i<layer.count;i++){let x,z,tries=0;do{if(i<Math.ceil(layer.count*.65)){x=-18+(rnd()-.5)*22;z=3+(rnd()-.5)*18}else{x=(rnd()-.5)*54;z=(rnd()-.5)*54}tries++}while((Math.hypot(x,z)>28||Math.abs(x-riverX(z))<riverW(z)+.8)&&tries<30);positions[i*3]=x;positions[i*3+1]=.35+rnd()*2.4;positions[i*3+2]=z;const brightness=.82+rnd()*.18;colors[i*3]=brightness;colors[i*3+1]=brightness;colors[i*3+2]=brightness;motion.push({phase:rnd()*6.28,phaseX:rnd()*6.28,speed:.09+rnd()*.16,amp:.045+rnd()*.11,brightness})}const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('color',new T.BufferAttribute(colors,3));const material=new T.PointsMaterial({color:'#fffdf8',vertexColors:true,size:layer.size,transparent:true,opacity:layer.opacity,depthWrite:false,toneMapped:false});const cloud=new T.Points(geometry,material);cloud.renderOrder=2;scene.add(cloud);clearingDustMaterials.push(material);clearingDustClouds.push({geometry,positions,motion})}const stepLeafParticles=[];let stepLeafDistance=0,stepLeafLastX=null,stepLeafLastZ=null;const groundLeafSamples=[...worldLeafData,...clearingLeafData];function hasGroundLitter(x,z){for(const leaf of groundLeafSamples){const dx=x-leaf.x,dz=z-leaf.z;if(dx*dx+dz*dz<1.32*1.32)return true}return false}
function spawnStepLeafBurst(x,z){if(!hasGroundLitter(x,z))return;const dirX=moveDirX||0,dirZ=moveDirZ||0,sideX=-dirZ,sideZ=dirX;for(let i=0;i<3;i++){const material=fallMat.clone();material.transparent=true;material.depthWrite=false;material.opacity=0;material.color.set(['#d99b36','#e9b64a','#c77c37','#f0c761'][Math.floor(rnd()*4)]);const mesh=new T.Mesh(fallenGeo,material),sideSign=rnd()<.5?-1:1,lateral=sideSign*(.22+rnd()*.58),back=.08+rnd()*.22;mesh.position.set(x-dirX*back+sideX*lateral,.028+rnd()*.018,z-dirZ*back+sideZ*lateral);mesh.rotation.set(-Math.PI/2+(rnd()-.5)*.18,0,rnd()*Math.PI*2);mesh.scale.setScalar(.001);mesh.renderOrder=3;scene.add(mesh);const forward=.62+rnd()*.42,sideDrift=(rnd()-.5)*.42,velocity=new T.Vector3(dirX*forward+sideX*sideDrift,.46+rnd()*.34,dirZ*forward+sideZ*sideDrift);stepLeafParticles.push({mesh,material,velocity,age:0,life:1.8+rnd()*.58,spin:(rnd()-.5)*3.2,phase:rnd()*Math.PI*2,landed:false,size:.72+rnd()*.36})}}
function animateStepLeafParticles(dt,walking){const px=player.position.x,pz=player.position.z;if(stepLeafLastX===null){stepLeafLastX=px;stepLeafLastZ=pz}else{const segX=px-stepLeafLastX,segZ=pz-stepLeafLastZ,segmentLength=Math.hypot(segX,segZ);if(walking&&segmentLength>.00001){let consumed=0;while(stepLeafDistance+segmentLength-consumed>=.5){consumed+=.5-stepLeafDistance;const t=Math.min(1,consumed/segmentLength);spawnStepLeafBurst(stepLeafLastX+segX*t,stepLeafLastZ+segZ*t);stepLeafDistance=0}stepLeafDistance+=segmentLength-consumed}stepLeafLastX=px;stepLeafLastZ=pz}for(let i=stepLeafParticles.length-1;i>=0;i--){const q=stepLeafParticles[i];q.age+=dt;if(q.age>=q.life){scene.remove(q.mesh);q.material.dispose();stepLeafParticles.splice(i,1);continue}const fadeIn=Math.min(1,q.age/.24),fadeOut=Math.min(1,(q.life-q.age)/.62);q.mesh.position.addScaledVector(q.velocity,dt);if(!q.landed){q.velocity.y-=.92*dt;q.velocity.x*=Math.exp(-.44*dt);q.velocity.z*=Math.exp(-.44*dt);if(q.mesh.position.y<.022){q.mesh.position.y=.022;q.velocity.y=0;q.velocity.x*=.28;q.velocity.z*=.28;q.landed=true}}else{q.velocity.y=0}q.mesh.rotation.z+=q.spin*dt;q.mesh.rotation.y+=Math.sin(q.age*8+q.phase)*dt*.38;q.mesh.scale.setScalar(q.size*(1-Math.pow(1-fadeIn,3)));q.material.opacity=.78*fadeOut}}const blooms=[];for(let i=0;i<12;i++){const a=i*.9,g=new T.Group();g.position.set(Math.sin(a)*.64,1.35+i*.07,Math.cos(a)*.55);chair.add(g);for(let j=0;j<6;j++){const petal=mesh(new T.SphereGeometry(.14,7,5),['#d75468','#e77987','#c94761'][j%3],Math.cos(j)*.09,Math.sin(j)*.08,0,g);petal.scale.set(1,.8,.45);petal.rotation.z=j}g.scale.setScalar(0);blooms.push(g)}
const player=new T.Group();player.position.set(-18,0,3);player.scale.setScalar(1.18);scene.add(player);const fallbackCharacter=new T.Group();player.add(fallbackCharacter);fallbackCharacter.visible=false;fallbackCharacter.traverse(function(o){o.visible=false});mesh(new T.ConeGeometry(.31,.9,7),'#e5441d',0,.57,0,fallbackCharacter);mesh(new T.SphereGeometry(.19,12,9),'#edc99a',0,1.17,0,fallbackCharacter);const hat=mesh(new T.SphereGeometry(.27,9,6),'#e3542a',0,1.34,0,fallbackCharacter);hat.scale.set(1,.6,1.08);const scarf=box(.13,.48,.06,'#f1bc3d',0,.79,.23,fallbackCharacter);for(let band=0;band<4;band++){const y=.24+band*.15,pts=[];for(let k=0;k<=9;k++){const a=-1.24+k*.31,yy=y+Math.sin(k*.72+band*.9)*.023,r=.31*(1-(yy-.12)/.9)+.018;pts.push(new T.Vector3(Math.sin(a)*r,yy,Math.cos(a)*r+.008))}const stitch=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),20,.016,4,false),new T.MeshBasicMaterial({color:'#fff3d8',toneMapped:false}));stitch.castShadow=false;fallbackCharacter.add(stitch)}
let walkingRig=null,gaitPhase=0,gaitBlend=0;
const characterLoader=new GLTFLoader();
const characterStatus = document.querySelector('#character-status');
async function loadCharacter() {
  const chunks = await Promise.all(Array.from({length:4}, async (_, index) => {
    const response = await fetch('./assets/player-character-' + index + '.bin');
    if (!response.ok) throw new Error('Character asset: ' + response.status);
    return new Uint8Array(await response.arrayBuffer());
  }));
  const model = new Uint8Array(59915632);
  let offset = 0;
  for (const chunk of chunks) {
    model.set(chunk, offset);
    offset += chunk.byteLength;
  }
  if (offset !== model.length) throw new Error('Incomplete character model');
  return characterLoader.parseAsync(model.buffer, './assets/');
}
loadCharacter().then(gltf => {
 characterStatus.hidden = true;
 const avatar=gltf.scene;avatar.updateMatrixWorld(true);
 const sourceMesh=avatar.getObjectByProperty('isMesh',true);if(!sourceMesh)return;
 const geometry=sourceMesh.geometry.clone();const localToAvatar=new T.Matrix4().copy(avatar.matrixWorld).invert().multiply(sourceMesh.matrixWorld);geometry.applyMatrix4(localToAvatar);geometry.computeBoundingBox();
  const bounds=geometry.boundingBox,size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3()),scale=1.48/Math.max(size.y,.001),position=geometry.attributes.position,uv=geometry.attributes.uv,count=position.count,indices=new Uint16Array(count*4),weights=new Float32Array(count*4);
  const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
  const band=(x,lo,a,b,hi)=>smooth(x,lo,a)*(1-smooth(x,b,hi));
  // Coordinates measured from the textured model in front, side and rear views.
  const baseMap=Array.isArray(sourceMesh.material)?sourceMesh.material[0]?.map:sourceMesh.material?.map;
  const atlasSize=1024;
  let atlasPixels=null;
  if(baseMap?.image&&uv){
    try{
      const canvas=document.createElement('canvas');
      canvas.width=atlasSize;canvas.height=atlasSize;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(baseMap.image,0,0,atlasSize,atlasSize);
      atlasPixels=ctx.getImageData(0,0,atlasSize,atlasSize).data;
    }catch(error){console.warn('Character texture sampling unavailable',error);}
  }
  for(let i=0;i<count;i++){
    const x=(position.getX(i)-center.x)/size.y;
    const h=(position.getY(i)-bounds.min.y)/size.y;
    const z=(position.getZ(i)-center.z)/size.y;
    const side=x<.075?0:1;
    const shoeCenter=side?.139:.01;
    const handCenter=side?.234:-.082;
    const legOffset=side*3, handIndex=side?10:8, armIndex=handIndex-1;
    let brown=1,flesh=1,gold=1,green=1;
    if(atlasPixels){
      const px=Math.round(T.MathUtils.clamp(uv.getX(i),0,1)*(atlasSize-1));
      const py=Math.round(T.MathUtils.clamp(uv.getY(i),0,1)*(atlasSize-1));
      const p=(py*atlasSize+px)*4;
      const r=atlasPixels[p],g=atlasPixels[p+1],b=atlasPixels[p+2];
      brown=smooth(r-g,9,25)*smooth(g-b,3,13);
      flesh=smooth(r-g,4,12)*smooth(g-b,9,21)*smooth(r,88,128);
      gold=smooth(r,115,170)*smooth(g,70,112)*smooth(g-b,34,74);
      green=smooth(g-r,12,48)*smooth(g-b,15,46);
    }
    const shoeWidth=side?band(x,.073,.081,.181,.204):band(x,-.064,-.041,.069,.076);
    const pantWidth=1-smooth(Math.abs(x-shoeCenter),.054,.077);
    const ankle=(1-smooth(h,.066,.091))*shoeWidth*band(z,-.075,-.047,.112,.135)*brown;
    const pant=band(h,.058,.084,.137,.222)*pantWidth*band(z,-.041,-.005,.096,.124);
    const handShape=(1-smooth(Math.abs(x-handCenter),.029,.05))*band(z,-.044,-.021,.074,.097);
    const palm=band(h,.14,.153,.223,.251)*handShape*flesh;
    const shoulderX=side?.18:-.044;
    const sleeveX=T.MathUtils.lerp(handCenter,shoulderX,smooth(h,.222,.343));
    const sleeveWidth=1-smooth(Math.abs(x-sleeveX),.025,.062);
    const sleeve=band(h,.194,.224,.279,.358)*sleeveWidth*band(z,-.061,-.025,.079,.109)*.86;
    const cuff=band(h,.201,.219,.233,.269)*handShape*.68;
    const hand=Math.max(palm,cuff);
    const leg=Math.max(ankle,pant);
    // The scarf is yellow above the shoulders. The cape occupies the rear green panel.
    // Leave the neckline pinned, and increase influence towards the free fabric.
    const scarfHeight=band(h,.307,.334,.457,.493);
    const scarfSide=(1-smooth(x,-.23,-.135))*scarfHeight*gold;
    const scarfBack=(1-smooth(z,-.176,-.093))*scarfHeight*gold;
    const capeDepth=1-smooth(z,-.092,-.043);
    const hemSide=Math.max(1-smooth(x,-.148,-.095),smooth(x,.235,.274));
    const capeHem=(1-smooth(h,.085,.173))*hemSide*(1-smooth(z,.014,.072));
    const cape=Math.max(capeDepth,capeHem)*(1-smooth(h,.16,.374))*green;
    const k=i*4;
    indices[k]=0;
    if(Math.max(hand,sleeve)>leg){
      const limb=Math.max(hand,sleeve);
      const wristShare=hand>0?Math.min(1,hand/limb)*(1-smooth(h,.209,.258)):0;
      indices[k+1]=handIndex;indices[k+2]=armIndex;
      weights[k]=1-limb;weights[k+1]=limb*wristShare;weights[k+2]=limb*(1-wristShare);
    }else if(leg>0){
      const shoeShare=ankle>=pant?1:1-smooth(h,.093,.127);
      const thighShare=smooth(h,.127,.205);
      indices[k+1]=3+legOffset;indices[k+2]=2+legOffset;indices[k+3]=1+legOffset;
      weights[k]=1-leg;
      weights[k+1]=leg*shoeShare;
      weights[k+2]=leg*(1-shoeShare)*(1-thighShare);
      weights[k+3]=leg*(1-shoeShare)*thighShare;
    }else{
      const scarf=Math.max(scarfSide,scarfBack);
      const fabric=Math.max(scarf,cape);
      const onScarf=scarf>=cape;
      const onSide=scarfSide>=scarfBack;
      const middle=onScarf?(onSide?11:12):13;
      const tip=onScarf?(onSide?14:15):16;
      const tipShare=onScarf?(onSide?1-smooth(x,-.27,-.19):1-smooth(z,-.24,-.14)):1-smooth(h,.06,.226);
      indices[k+1]=middle;
      indices[k+2]=tip;
      weights[k]=1-fabric;
      weights[k+1]=fabric*(1-tipShare);
      weights[k+2]=fabric*tipShare;
    }
  }
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
 const root=new T.Bone();root.name='body';const bones=[root];function addBone(name,parent,x,y,z){const b=new T.Bone();b.name=name;b.position.set(x,y,z);parent.add(b);bones.push(b);return b}
 const y=h=>bounds.min.y+size.y*h;
 const leftThigh=addBone('leftThigh',root,center.x+size.y*.01,y(.221),center.z+size.y*.043);
 const leftCalf=addBone('leftCalf',leftThigh,0,-size.y*.091,0);
 const leftFoot=addBone('leftFoot',leftCalf,0,-size.y*.065,0);
 const rightThigh=addBone('rightThigh',root,center.x+size.y*.139,y(.221),center.z+size.y*.043);
 const rightCalf=addBone('rightCalf',rightThigh,0,-size.y*.091,0);
 const rightFoot=addBone('rightFoot',rightCalf,0,-size.y*.065,0);
 const leftArm=addBone('leftArm',root,center.x-size.y*.044,y(.337),center.z+size.y*.02);
 const leftHand=addBone('leftHand',leftArm,-size.y*.036,-size.y*.09,size.y*.008);
 const rightArm=addBone('rightArm',root,center.x+size.y*.18,y(.337),center.z+size.y*.02);
 const rightHand=addBone('rightHand',rightArm,size.y*.05,-size.y*.09,size.y*.006);
 const scarfTail=addBone('scarfTail',root,center.x-size.y*.095,y(.395),center.z-size.y*.019);
 const scarfBack=addBone('scarfBack',root,center.x+size.y*.035,y(.399),center.z-size.y*.064);
 const cape=addBone('cape',root,center.x+size.y*.068,y(.373),center.z-size.y*.074);
 const scarfTip=addBone('scarfTip',scarfTail,-size.y*.109,-size.y*.02,-size.y*.039);
 const scarfBackTip=addBone('scarfBackTip',scarfBack,-size.y*.01,-size.y*.013,-size.y*.099);
 const capeHem=addBone('capeHem',cape,0,-size.y*.171,-size.y*.054);
  const avatarRoot=new T.Group();avatarRoot.scale.setScalar(scale);avatarRoot.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);avatarRoot.add(root);const skinned=new T.SkinnedMesh(geometry,sourceMesh.material);skinned.castShadow=true;skinned.receiveShadow=true;skinned.frustumCulled=false;avatarRoot.add(skinned);root.updateMatrixWorld(true);skinned.updateMatrixWorld(true);skinned.bind(new T.Skeleton(bones));player.add(avatarRoot);fallbackCharacter.visible=false;walkingRig={root,leftThigh,leftCalf,leftFoot,rightThigh,rightCalf,rightFoot,leftArm,leftHand,rightArm,rightHand,scarfTail,scarfBack,cape,scarfTip,scarfBackTip,capeHem,scale:scale*player.scale.x};
}).catch(error => {
 characterStatus.textContent = '角色暂时无法加载，仍可探索庭园';
 console.error('Unable to load replacement character model', error);
});
const quest=createMementoQuest(T,scene,makeGardenCollectibles,()=>player,()=>{setTimeout(()=>parent.postMessage({type:'garden-complete'},location.origin),1350);});
const ray=new T.Raycaster(),mouse=new T.Vector2(),floor=new T.Plane(new T.Vector3(0,1,0),0);let target=null,keys={},elapsed=0,gamePaused=false;const note=document.querySelector('#note');function setNote(s){note.textContent=s}const pauseButton=document.querySelector('#pauseToggle');pauseButton.onclick=()=>{gamePaused=!gamePaused;pauseButton.textContent=gamePaused?'▶':'Ⅱ';pauseButton.setAttribute('aria-label',gamePaused?'继续':'暂停')};function pick(e){mouse.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);ray.setFromCamera(mouse,camera);const p=new T.Vector3();if(ray.ray.intersectPlane(floor,p))target=p}renderer.domElement.addEventListener('pointerdown',pick);addEventListener('keydown',e=>{if(e.code==='Space'&&e.target?.closest?.('button,input,textarea,select,[contenteditable]'))return;keys[e.key.toLowerCase()]=true;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();if(e.key==='Escape')pauseButton.click()});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);addEventListener('blur',()=>keys={});document.querySelector('#home').onclick=()=>{target=new T.Vector3(-18,0,3);setNote('沿着光，回到出发的地方。')};
let audioCtx=null,soundOn=false;document.querySelector('#sound').onclick=async()=>{audioCtx??=new AudioContext();await audioCtx.resume();soundOn=!soundOn;document.querySelector('#sound').textContent='声音 · '+(soundOn?'开':'关');if(soundOn)chime(0)};function chime(i){if(!soundOn)return;for(let j=0;j<3;j++){const o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime+j*.17;o.type='sine';o.frequency.value=[261.63,329.63,392][(i+j)%3]*2;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.045,t+.03);g.gain.exponentialRampToValueAtTime(.001,t+1.2);o.connect(g).connect(audioCtx.destination);o.start(t);o.stop(t+1.3)}}
function allowed(x,z){if(Math.hypot(x,z)>29||bridgeBlocks(x,z))return false;const inRiver=Math.abs(x-riverX(z))<riverW(z)-.12;if(inRiver&&!bridges.some(b=>Math.abs(z-b.z)<=.68&&Math.abs(x-b.x)<=b.halfDeck))return false;return !obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+.18)}
// A soft radial color field keeps the opening and the roaming map in one continuous place.
const colorExceptions=new Set([fallMat,...clearingDustMaterials]);player.traverse(o=>{if(o.material)for(const m of(Array.isArray(o.material)?o.material:[o.material]))colorExceptions.add(m)});
const worldColorUniform={value:0};let worldColorStartedAt=null;
const radialColorMaterials=new Set();scene.traverse(o=>{const list=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];for(const m of list){if(!m.color||colorExceptions.has(m)||radialColorMaterials.has(m))continue;radialColorMaterials.add(m);const previousCompile=m.onBeforeCompile,previousKey=m.customProgramCacheKey?.bind(m);m.onBeforeCompile=(shader,renderer)=>{previousCompile?.(shader,renderer);shader.uniforms.uWorldSaturation=worldColorUniform;shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float uWorldSaturation;').replace('#include <colorspace_fragment>','#include <colorspace_fragment>\nfloat sceneLuminance=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));\ngl_FragColor.rgb=mix(vec3(sceneLuminance),gl_FragColor.rgb,uWorldSaturation);');};m.customProgramCacheKey=()=>`${previousKey?.()||''}|world-reveal-v2`;m.needsUpdate=true}});// A few warm pinpricks sit above the densest leaf drifts and breathe softly.
const leafGlowMat=new T.MeshBasicMaterial({color:'#ffd66e',transparent:true,opacity:.0,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,side:T.DoubleSide});
const leafGlow=new T.InstancedMesh(glintGeo,leafGlowMat,58),leafGlowData=[];
for(let i=0;i<58;i++){const x=chair.position.x+(rnd()-.5)*16,z=chair.position.z+(rnd()-.5)*14;if(Math.abs(x-riverX(z))<riverW(z)+.4||Math.hypot(x-chair.position.x,z-chair.position.z)<4.8){i--;continue}const size=.022+rnd()*.042;leafGlowData.push({x,z,size,phase:rnd()*Math.PI*2});glintDummy.position.set(x,.075,z);glintDummy.rotation.set(-Math.PI/2,0,rnd()*Math.PI);glintDummy.scale.set(size,size,1);glintDummy.updateMatrix();leafGlow.setMatrixAt(i,glintDummy.matrix)}leafGlow.instanceMatrix.needsUpdate=true;scene.add(leafGlow);function twinkleLeaves(){const t=performance.now()*.001;let energy=0;for(let i=0;i<leafGlowData.length;i++){const g=leafGlowData[i],pulse=Math.max(0,Math.sin(t*1.35+g.phase)),size=g.size*(.35+1.8*pulse);energy+=pulse;glintDummy.position.set(g.x,.075,g.z);glintDummy.rotation.set(-Math.PI/2,0,g.phase+t*.12);glintDummy.scale.set(size,size,1);glintDummy.updateMatrix();leafGlow.setMatrixAt(i,glintDummy.matrix)}leafGlow.instanceMatrix.needsUpdate=true;leafGlowMat.opacity=.035+energy/leafGlowData.length*.24;requestAnimationFrame(twinkleLeaves)}twinkleLeaves();
// Opening tableau: a quiet gray clearing framed by a broken ring of autumn leaves.
const openingStage=new T.Group();scene.add(openingStage);
const fieldCanvas=document.createElement('canvas');fieldCanvas.width=fieldCanvas.height=768;const fieldCtx=fieldCanvas.getContext('2d');fieldCtx.fillStyle='#b8b0b1';fieldCtx.fillRect(0,0,768,768);for(let i=0;i<1600;i++){const x=rnd()*768,y=rnd()*768,len=10+rnd()*85,dx=-len*.79,dy=len*.61+(rnd()-.5)*5;fieldCtx.beginPath();fieldCtx.moveTo(x,y);fieldCtx.quadraticCurveTo(x+dx*.48,y+dy*.48+(rnd()-.5)*3,x+dx,y+dy);fieldCtx.strokeStyle=rnd()>.42?`rgba(250,248,246,${.012+rnd()*.038})`:`rgba(83,79,81,${.008+rnd()*.025})`;fieldCtx.lineWidth=.4+rnd()*1.6;fieldCtx.stroke()}for(let i=0;i<230;i++){const x=rnd()*768,y=rnd()*768;for(let j=0;j<4;j++){const dx=(rnd()-.5)*11,dy=-(2+rnd()*9);fieldCtx.beginPath();fieldCtx.moveTo(x+dx,y);fieldCtx.quadraticCurveTo(x+dx+(rnd()-.5)*4,y+dy*.55,x+dx+(rnd()-.5)*7,y+dy);fieldCtx.strokeStyle=`rgba(250,249,247,${.11+rnd()*.2})`;fieldCtx.lineWidth=.7+rnd()*1.5;fieldCtx.stroke()}}const fieldTexture=new T.CanvasTexture(fieldCanvas);fieldTexture.colorSpace=T.SRGBColorSpace;fieldTexture.wrapS=fieldTexture.wrapT=T.RepeatWrapping;fieldTexture.repeat.set(8,8);
const openingGround=new T.Mesh(new T.PlaneGeometry(140,140),new T.MeshStandardMaterial({color:'#ffffff',map:fieldTexture,roughness:1,flatShading:true}));openingGround.rotation.x=-Math.PI/2;openingGround.position.y=-.13;openingGround.receiveShadow=true;openingStage.add(openingGround);
const openingLeafPalette=['#f7b600','#ffc524','#ffd23a','#f2b21a','#ffda62'],openingLeaves=new T.InstancedMesh(fallenGeo,fallMat,620),openingLeafData=[];function leafSpread(){return(Math.sqrt(-2*Math.log(Math.max(rnd(),.00001)))*Math.cos(rnd()*Math.PI*2))}for(let i=0;i<620;i++){const x=chair.position.x+leafSpread()*7.1,z=chair.position.z+leafSpread()*5.0;leafD.position.set(x,.012+rnd()*.018,z);leafD.rotation.set(-Math.PI/2+(rnd()-.5)*.18,0,rnd()*Math.PI*2);leafD.scale.setScalar(.48+rnd()*.82);leafD.updateMatrix();openingLeaves.setMatrixAt(i,leafD.matrix);leafColor.set(openingLeafPalette[Math.floor(rnd()*openingLeafPalette.length)]);openingLeaves.setColorAt(i,leafColor);openingLeafData.push({x,z})}openingLeaves.instanceMatrix.needsUpdate=true;if(openingLeaves.instanceColor)openingLeaves.instanceColor.needsUpdate=true;openingStage.add(openingLeaves);
const liftedLeaves=[];for(let i=0;i<10;i++){const x=chair.position.x+leafSpread()*6.4,z=chair.position.z+leafSpread()*4.5,g=new T.Group(),m=new T.Mesh(fallenGeo,new T.MeshStandardMaterial({color:openingLeafPalette[i%openingLeafPalette.length],emissive:'#d68b12',emissiveIntensity:.04,roughness:.88,flatShading:true,side:T.DoubleSide}));g.position.set(x,.12+rnd()*.25,z);g.rotation.set(-Math.PI/2,0,rnd()*6.28);m.scale.setScalar(.85+rnd()*.7);g.add(m);openingStage.add(g);liftedLeaves.push({g,m,x,z,baseY:g.position.y,phase:rnd()*Math.PI*2,lift:.12+rnd()*.26,spin:(rnd()-.5)*.42})}
const dustPositions=new Float32Array(120*3),dustMotion=[];for(let i=0;i<120;i++){const x=chair.position.x+(rnd()-.5)*20,z=chair.position.z+(rnd()-.5)*14;dustPositions[i*3]=x;dustPositions[i*3+1]=.25+rnd()*2.8;dustPositions[i*3+2]=z;dustMotion.push({phase:rnd()*Math.PI*2,speed:.12+rnd()*.3,amp:.08+rnd()*.22})}const dustGeometry=new T.BufferGeometry();dustGeometry.setAttribute('position',new T.BufferAttribute(dustPositions,3));const dustMaterial=new T.PointsMaterial({color:'#fffdf7',size:3.2,transparent:true,opacity:.68,depthWrite:false,sizeAttenuation:true,toneMapped:false});const openingDust=new T.Points(dustGeometry,dustMaterial);openingStage.add(openingDust);
const openingHidden=[];openingStage.visible=false;let openingIntro=false;function animateOpeningFx(){if(!openingIntro)return;if(gamePaused){requestAnimationFrame(animateOpeningFx);return}const t=performance.now()*.001;for(const leaf of liftedLeaves){const bob=.5+.5*Math.sin(t*1.15+leaf.phase);leaf.g.position.y=leaf.baseY+leaf.lift*bob;leaf.g.rotation.x=-Math.PI/2+.34*Math.sin(t*1.1+leaf.phase);leaf.g.rotation.z+=leaf.spin*.012;const pulse=.5+.5*Math.sin(t*2.1+leaf.phase);leaf.m.material.emissiveIntensity=.035+Math.pow(pulse,2)*.13}const p=dustGeometry.attributes.position;for(let i=0;i<dustMotion.length;i++){const d=dustMotion[i],phase=t*d.speed+d.phase;p.setY(i,(.25+(i%17)*.16)+Math.sin(phase)*d.amp);p.setX(i,dustPositions[i*3]+Math.sin(phase*.7)*.09)}p.needsUpdate=true;requestAnimationFrame(animateOpeningFx)}animateOpeningFx();
const reflectionGround=[];scene.traverse(o=>{if(o.userData.noReflection)reflectionGround.push(o)});const clock=new T.Clock(),look=new T.Vector3(-18,0,3);let cameraYaw=.28,cameraPitch=1.02;const cameraDistance=29.3,offset=new T.Vector3(),walkSpeed=1.3,fastSpeed=3.05;player.rotation.y=cameraYaw;let moveDirX=0,moveDirZ=0;let frame=0,reveal=0,hasStepped=false;function animate(){requestAnimationFrame(animate);if(gamePaused){renderer.render(scene,camera);return}const dt=Math.min(clock.getDelta(),.04);elapsed+=dt;let dx=0,dz=0;if(keys.w||keys.arrowup){dx-=.61;dz-=.79}if(keys.s||keys.arrowdown){dx+=.61;dz+=.79}if(keys.a||keys.arrowleft){dx-=.79;dz+=.61}if(keys.d||keys.arrowright){dx+=.79;dz-=.61}if(dx||dz)target=null;else if(target){dx=target.x-player.position.x;dz=target.z-player.position.z;if(Math.hypot(dx,dz)<.18){target=null;dx=dz=0}}
const startX=player.position.x,startZ=player.position.z;
const len=Math.hypot(dx,dz);
const speed=keys[' ']?fastSpeed:walkSpeed;
let movingThisFrame=false;
if(len>.01){
  const travel=target?Math.min(len,dt*speed):dt*speed;
  dx=dx/len*travel;dz=dz/len*travel;let moved=false;if(allowed(player.position.x+dx,player.position.z+dz)){player.position.x+=dx;player.position.z+=dz;moved=true}else{if(allowed(player.position.x+dx,player.position.z)){player.position.x+=dx;moved=true}if(allowed(player.position.x,player.position.z+dz)){player.position.z+=dz;moved=true}}if(moved){movingThisFrame=true;const segmentX=player.position.x-startX,segmentZ=player.position.z-startZ;
  const segmentLength=Math.hypot(segmentX,segmentZ)||1;
  moveDirX=segmentX/segmentLength;moveDirZ=segmentZ/segmentLength;hasStepped=true;if(openingIntro){openingIntro=false;openingStage.visible=false;openingHidden.forEach(o=>o.visible=true)}}}
player.position.y=surfaceHeight(player.position.x,player.position.z);
if(movingThisFrame){
  const heading=Math.atan2(moveDirX,moveDirZ);
  const turn=Math.atan2(Math.sin(heading-player.rotation.y),Math.cos(heading-player.rotation.y));
  player.rotation.y+=turn*(1-Math.exp(-dt*13));
}
if(walkingRig){
  const rig=walkingRig;
  gaitBlend=T.MathUtils.damp(gaitBlend,movingThisFrame?1:0,movingThisFrame?13:11,dt);
  const stride=.43;
  if(movingThisFrame)gaitPhase=(gaitPhase+Math.hypot(player.position.x-startX,player.position.z-startZ)/stride)%1;
  if(!movingThisFrame&&gaitBlend<.002)gaitPhase=0;
  const stance=.57, halfTravel=stride*stance*.5;
  const sway=Math.sin(gaitPhase*Math.PI*2);
  rig.root.position.y=(-.019+.006*sway*sway)*gaitBlend/rig.scale;
  function step(thigh,calf,foot,phase){
    const swing=Math.max(0,(phase-stance)/(1-stance));
    const forward=phase<stance?halfTravel*(1-2*phase/stance):halfTravel*(2*swing*swing*(3-2*swing)-1);
    const lift=.045*Math.sin(swing*Math.PI);
    const a=Math.abs(calf.position.y),b=Math.abs(foot.position.y);
    const z=forward*gaitBlend/rig.scale;
    const down=a+b+rig.root.position.y-lift*gaitBlend/rig.scale;
    const reach=T.MathUtils.clamp(Math.hypot(z,down),Math.abs(a-b)+1e-6,a+b);
    const knee=Math.acos(T.MathUtils.clamp((reach*reach-a*a-b*b)/(2*a*b),-1,1));
    const hip=Math.atan2(-z,down)-Math.atan2(b*Math.sin(knee),a+b*Math.cos(knee));
    thigh.rotation.x=hip;
    calf.rotation.x=knee;
    foot.rotation.x=-hip-knee+.12*Math.sin(swing*Math.PI*2)*gaitBlend;
  }
  step(rig.leftThigh,rig.leftCalf,rig.leftFoot,gaitPhase);
  step(rig.rightThigh,rig.rightCalf,rig.rightFoot,(gaitPhase+.5)%1);
  // Positive shoulder pitch moves the same-side hand back as its foot steps forward.
  const armSwing=Math.cos(gaitPhase*Math.PI*2)*gaitBlend;
  rig.leftArm.rotation.x=.27*armSwing;
  rig.rightArm.rotation.x=-.27*armSwing;
  rig.leftHand.rotation.x=.055*armSwing;
  rig.rightHand.rotation.x=-.055*armSwing;
  // The free ends follow the anchor wave with a phase delay.
  const windPhase=elapsed*2.55;
  const gust=Math.sin(windPhase);
  rig.scarfTail.rotation.z=-.19-.115*gust-gaitBlend*(.21+.065*Math.sin(elapsed*6.5));
  rig.scarfTail.rotation.y=.09*Math.sin(windPhase-.45)+gaitBlend*.065*sway;
  rig.scarfTip.rotation.z=-.095-.205*Math.sin(windPhase-.95)-gaitBlend*.13;
  rig.scarfTip.rotation.y=.14*Math.sin(windPhase-1.3)+gaitBlend*.09*Math.sin(elapsed*6.5-1);
  rig.scarfBack.rotation.x=.16+.095*Math.sin(windPhase-.26)+gaitBlend*.22;
  rig.scarfBackTip.rotation.x=.075+.17*Math.sin(windPhase-1.1)+gaitBlend*.14;
  rig.cape.rotation.x=.125+.085*Math.sin(windPhase-.52)+gaitBlend*(.19+.032*sway);
  rig.cape.rotation.z=.044*Math.sin(windPhase-.25)+gaitBlend*.034*sway;
  rig.capeHem.rotation.x=.09+.145*Math.sin(windPhase-1.45)+gaitBlend*.16;
  rig.capeHem.rotation.z=.073*Math.sin(windPhase-1.05)+gaitBlend*.04*Math.sin(elapsed*5.6);
}
if(worldColorStartedAt===null&&movingThisFrame)worldColorStartedAt=elapsed;if(worldColorStartedAt!==null){const progress=T.MathUtils.clamp((elapsed-worldColorStartedAt)/1.05,0,1),ease=progress*progress*(3-2*progress);worldColorUniform.value=ease;scene.background.set('#aaa8a8').lerp(new T.Color('#777994'),ease);scene.fog.color.copy(scene.background);reflectionSkyColor.set('#aaa8a8').lerp(new T.Color('#2d4068'),ease)}for(const cloud of clearingDustClouds){const dp=cloud.geometry.attributes.position,dc=cloud.geometry.attributes.color;for(let i=0;i<cloud.motion.length;i++){const q=cloud.motion[i],phaseY=elapsed*q.speed+q.phase,phaseX=elapsed*q.speed*.63+q.phaseX;dp.setY(i,cloud.positions[i*3+1]+Math.sin(phaseY)*q.amp);dp.setX(i,cloud.positions[i*3]+Math.sin(phaseX)*.09);dp.setZ(i,cloud.positions[i*3+2]+Math.cos(phaseX*.8)*.06);const shimmer=q.brightness*(.91+.09*Math.sin(elapsed*.7+q.phase));dc.setXYZ(i,shimmer,shimmer,shimmer)}dp.needsUpdate=true;dc.needsUpdate=true}animateStepLeafParticles(dt,movingThisFrame);const previousCollectibles=quest.collected;quest.update(dt,elapsed);const collected=quest.collected;if(collected!==previousCollectibles)chime(collected-1);
for(let i=0;i<blooms.length;i++){const goal=i<collected*4?.85:0;const s=T.MathUtils.damp(blooms[i].scale.x,goal,2,dt);blooms[i].scale.setScalar(s)}const wp=rg.attributes.position.array,baseWp=rg.userData.basePositions,waterUv=rg.attributes.uv.array;for(let vi=0;vi<wp.length;vi+=3){const u=waterUv[(vi/3)*2],edgeEase=Math.sin(Math.PI*u);wp[vi+1]=baseWp[vi+1]+waterHeight(baseWp[vi],baseWp[vi+2],elapsed)*edgeEase}rg.attributes.position.needsUpdate=true;rg.computeVertexNormals();for(let i=0;i<glintCount;i++){const q=glintData[i];q.z+=dt*q.speed;if(q.z>43)q.z=-43;const u=T.MathUtils.clamp(q.u+.035*Math.sin(elapsed*.42+q.phase),.08,.92),x=riverX(q.z)+(u-.5)*riverW(q.z)*1.7,pulse=Math.max(0,Math.sin(elapsed*2.8+q.phase)),scale=q.size*(.28+.94*pulse);glintDummy.position.set(x,-.62+waterHeight(x,q.z,elapsed)+.03,q.z);glintDummy.rotation.set(-Math.PI/2,0,q.turn+.18*Math.sin(elapsed+q.phase));glintDummy.scale.set(scale,scale*(.72+.24*pulse),1);glintDummy.updateMatrix();riverGlints.setMatrixAt(i,glintDummy.matrix)}riverGlints.instanceMatrix.needsUpdate=true;for(const f of fishSwimmers){f.z+=dt*f.speed;if(f.z>43)f.z=-43;const x=riverX(f.z)+((f.lane+.08*Math.sin(elapsed*.35+f.phase))*riverW(f.z)*.68)+.18*Math.sin(elapsed*.65+f.phase),slope=(riverX(f.z+.08)-riverX(f.z-.08))/.16+.13*Math.cos(elapsed*.65+f.phase);f.g.position.set(x,-.76+.025*Math.sin(elapsed*2+f.phase),f.z);f.g.rotation.y=Math.atan2(slope,1);f.tail.rotation.y=.38*Math.sin(elapsed*7+f.phase)}for(let i=0;i<leaves.length;i++)leaves[i].rotation.z=Math.sin(elapsed*.6+i)*.025;

const followTarget=new T.Vector3(player.position.x+.8,player.position.y*.55,player.position.z+1.4);look.lerp(followTarget,1-Math.exp(-dt*2));offset.set(Math.sin(cameraYaw)*Math.sin(cameraPitch)*cameraDistance,Math.cos(cameraPitch)*cameraDistance,Math.cos(cameraYaw)*Math.sin(cameraPitch)*cameraDistance);camera.position.copy(look).add(offset);camera.lookAt(look);const spotPoint=player.position.clone().add(new T.Vector3(0,1,0)).project(camera),spot=document.querySelector('#spotlight');spot.style.setProperty('--spot-x',`${(spotPoint.x*.5+.5)*innerWidth}px`);spot.style.setProperty('--spot-y',`${(-spotPoint.y*.5+.5)*innerHeight}px`);if(hasStepped)reveal=Math.min(1,reveal+dt*(.16+reveal*3.2));spot.style.opacity=(1-reveal).toFixed(3);spot.style.setProperty('--spot-radius',`${Math.max(270,Math.min(360,innerWidth*.30))+reveal*Math.max(innerWidth,innerHeight)*1.5}px`);const oldTarget=renderer.getRenderTarget(),oldBackground=scene.background;try{scene.background=reflectionSkyColor;mirrorCamera.position.set(camera.position.x,-1.24-camera.position.y,camera.position.z);mirrorCamera.up.set(0,-1,0);mirrorCamera.lookAt(look.x,-1.24-look.y,look.z);mirrorCamera.updateMatrixWorld();mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);mirrorCamera.projectionMatrixInverse.copy(mirrorCamera.projectionMatrix).invert();mirrorViewProjection.multiplyMatrices(mirrorCamera.projectionMatrix,mirrorCamera.matrixWorldInverse);water.visible=false;riverBed.visible=false;riverGlints.visible=false;reflectionGround.forEach(o=>o.visible=false);renderer.setRenderTarget(reflectionTarget);renderer.clear();renderer.render(scene,mirrorCamera)}catch(e){console.error('Reflection pass failed',e)}finally{renderer.setRenderTarget(oldTarget);scene.background=oldBackground;water.visible=true;riverBed.visible=true;riverGlints.visible=true;reflectionGround.forEach(o=>o.visible=true)}renderer.render(scene,camera);frame++;}animate();window.__garden={scene,player,quest,get collected(){return quest.collected},renderer};

// Grid routing lets point-and-click movement find bridges and go around trunks.
let route=[];const cell=.65,lim=44;function gridRoute(destination){const start={x:Math.round(player.position.x/cell),z:Math.round(player.position.z/cell)},end={x:Math.round(destination.x/cell),z:Math.round(destination.z/cell)};if(!allowed(end.x*cell,end.z*cell))return [];const key=p=>p.x+','+p.z,open=[{...start,g:0,f:0}],best=new Map([[key(start),0]]),parents=new Map(),closed=new Set();let goal=null;for(let tries=0;open.length&&tries<14000;tries++){open.sort((a,b)=>a.f-b.f);const p=open.shift(),pk=key(p);if(closed.has(pk))continue;closed.add(pk);if(p.x===end.x&&p.z===end.z){goal=p;break}for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const q={x:p.x+dx,z:p.z+dz};if(Math.abs(q.x)>lim||Math.abs(q.z)>lim||!allowed(q.x*cell,q.z*cell))continue;if(dx&&dz&&(!allowed(p.x*cell+dx*cell,p.z*cell)||!allowed(p.x*cell,p.z*cell+dz*cell)))continue;const qk=key(q),g=p.g+Math.hypot(dx,dz);if(g>=(best.get(qk)??Infinity))continue;best.set(qk,g);parents.set(qk,p);open.push({...q,g,f:g+Math.hypot(q.x-end.x,q.z-end.z)})}}if(!goal)return [];const result=[];for(let p=goal;key(p)!==key(start);p=parents.get(key(p)))result.push(new T.Vector3(p.x*cell,0,p.z*cell));return result.reverse()}
const gardenCanvas=renderer.domElement;
gardenCanvas.removeEventListener('pointerdown',pick);
gardenCanvas.style.cursor='grab';
gardenCanvas.style.touchAction='none';
let orbitPointer=null;
function moveOrbit(event){
  if(orbitPointer?.id!==event.pointerId)return;
  const drag=orbitPointer;
  if(!drag.active){
    if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<5)return;
    drag.active=true;
    gardenCanvas.style.cursor='grabbing';
  }
  cameraYaw-= (event.clientX-drag.x)*.007;
  cameraPitch=T.MathUtils.clamp(cameraPitch+(event.clientY-drag.y)*.006,.48,1.36);
  drag.x=event.clientX;
  drag.y=event.clientY;
}
function resetOrbit(event){
  if(orbitPointer?.id!==event.pointerId)return;
  orbitPointer=null;
  gardenCanvas.style.cursor='grab';
}
gardenCanvas.addEventListener('pointerdown',event=>{
  if(event.button!==0||orbitPointer)return;
  orbitPointer={id:event.pointerId,x:event.clientX,y:event.clientY,active:false};
  gardenCanvas.setPointerCapture(event.pointerId);
});
gardenCanvas.addEventListener('pointermove',moveOrbit);
gardenCanvas.addEventListener('pointercancel',resetOrbit);
gardenCanvas.addEventListener('lostpointercapture',resetOrbit);
gardenCanvas.addEventListener('pointerup',e=>{
  if(orbitPointer?.id!==e.pointerId)return;
  moveOrbit(e);
  const wasDrag=orbitPointer.active;
  resetOrbit(e);
  if(wasDrag)return;
mouse.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);ray.setFromCamera(mouse,camera);const p=new T.Vector3();
  const hit=ray.intersectObjects(bridgeSurfaces,false)[0];
  if(hit)p.copy(hit.point);
  if(hit||ray.ray.intersectPlane(floor,p)){const active=quest.active;const nearby=active&&Math.hypot(active.x-p.x,active.z-p.z)<2.2?active:null;if(nearby)p.set(nearby.x,0,nearby.z);route=gridRoute(p);target=route.shift()??null;if(!target)setNote('试着点在草地或桥面上。')}});renderer.domElement.addEventListener('wheel',e=>{e.preventDefault();span=T.MathUtils.clamp(span*Math.exp(e.deltaY*.001),6.5,24);resize()},{passive:false});document.querySelector('#home').onclick=()=>{route=gridRoute(new T.Vector3(-18,0,3));target=route.shift()??null;setNote('沿着光，回到出发的地方。')};addEventListener('keydown',event=>{if(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright'].includes(event.key.toLowerCase()))route=[];});setInterval(()=>{if(!target&&route.length)target=route.shift()},40);

document.querySelector('#home').hidden=true;






