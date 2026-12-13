import * as THREE from './vendor/three.module.js';

const innerRadius=2.55;
const globeCenterY=3.04;
const scatterRadius=1.52;
const defaultFloor=1.072;
const goldenAngle=Math.PI*(3-Math.sqrt(5));

export function groundHeightSampler(model) {
  const ground=[];
  model.traverse(mesh=>{
    if(mesh.isMesh && /球内苔地|错缝湿石板/.test(mesh.name)) ground.push(mesh);
  });
  if(!ground.length) return ()=>defaultFloor;

  model.updateMatrixWorld(true);
  const width=49, extent=1.70;
  const heights=new Float32Array(width*width);
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,1.4);
  const query=new THREE.Vector3();
  const hits=[];
  for(let row=0;row<width;row++){
    for(let column=0;column<width;column++){
      ray.ray.origin.set(-extent+2*extent*column/(width-1),2,-extent+2*extent*row/(width-1));
      hits.length=0;
      ray.intersectObjects(ground,false,hits);
      heights[row*width+column]=hits.length
        ? Math.max(defaultFloor,model.worldToLocal(query.copy(hits[0].point)).y+.006)
        : defaultFloor;
    }
  }

  return (x,z)=>{
    const column=THREE.MathUtils.clamp((x+extent)/(2*extent)*(width-1),0,width-1);
    const row=THREE.MathUtils.clamp((z+extent)/(2*extent)*(width-1),0,width-1);
    const left=Math.floor(column), top=Math.floor(row);
    const right=Math.min(width-1,left+1), bottom=Math.min(width-1,top+1);
    const h0=THREE.MathUtils.lerp(heights[top*width+left],heights[top*width+right],column-left);
    const h1=THREE.MathUtils.lerp(heights[bottom*width+left],heights[bottom*width+right],column-left);
    return THREE.MathUtils.lerp(h0,h1,row-top);
  };
}

export function createGlitter(model,groundHeight=groundHeightSampler(model)) {
  const count=6400;
  const centers=new Float32Array(count*3);
  const velocities=new Float32Array(count*3);
  const restingSites=new Float32Array(count*2);
  const tumble=new Float32Array(count);
  const seeds=Float32Array.from({length:count*3},Math.random);
  const liftAge=new Float32Array(count).fill(-1);
  const liftDelay=new Float32Array(count);
  const liftDuration=new Float32Array(count);
  const liftArc=new Float32Array(count*2);
  const liftFrom=new Float32Array(count*3);
  const liftTo=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    const k=i*3;
    const angle=i*goldenAngle+seeds[k]*.08;
    const radius=Math.sqrt((i+.2+.75*seeds[k+1])/count)*scatterRadius;
    const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
    restingSites[i*2]=x;
    restingSites[i*2+1]=z;
    centers[k]=x;
    centers[k+1]=groundHeight(x,z)+seeds[k+2]*.004;
    centers[k+2]=z;
  }

  const geometry=new THREE.InstancedBufferGeometry();
  geometry.setIndex([0,1,2,0,2,3]);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([
    -.5,-.5,0, .5,-.5,0, .5,.5,0, -.5,.5,0
  ],3));
  geometry.setAttribute('center',new THREE.InstancedBufferAttribute(centers,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('tumble',new THREE.InstancedBufferAttribute(tumble,1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('variation',new THREE.InstancedBufferAttribute(seeds,3));
  geometry.instanceCount=count;

  const uniforms={time:{value:0}};
  const material=new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time;
      attribute vec3 center,variation;
      attribute float tumble;
      varying vec2 edge;
      varying vec3 seed;
      varying float glint;
      void main(){
        seed=variation;
        edge=position.xy;
        float phase=time*(1.7+seed.y*3.8)+seed.z*18.85;
        float yaw=seed.y*6.283+tumble*phase;
        float lean=mix(.04+seed.z*.12,sin(phase*1.28)*1.64,tumble);
        vec3 across=vec3(cos(yaw),0.,sin(yaw));
        vec3 along=vec3(-sin(yaw)*cos(lean),sin(lean),cos(yaw)*cos(lean));
        float size=mix(.039,.092,seed.x*seed.x);
        vec3 local=center+(across*position.x+along*position.y)*size;
        vec3 world=(modelMatrix*vec4(local,1.)).xyz;
        vec3 normal=normalize(mat3(modelMatrix)*cross(along,across));
        vec3 eye=normalize(cameraPosition-world);
        vec3 halfVector=normalize(eye+normalize(vec3(-.42,.74,.39)));
        glint=pow(abs(dot(normal,halfVector)),mix(7.,24.,seed.z));
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec2 edge;
      varying vec3 seed;
      varying float glint;
      void main(){
        vec2 shape=edge*vec2(1.,mix(1.,1.24,seed.z));
        float hex=max(abs(shape.x),abs(shape.x)*.5+abs(shape.y)*.866);
        float flake=1.-smoothstep(.34,.45,hex);
        vec3 gold=mix(vec3(.36,.17,.038),vec3(1.65,1.03,.32),min(1.,glint*.94+seed.z*.20));
        vec3 silver=mix(vec3(.36,.36,.31),vec3(1.38,1.42,1.45),min(1.,glint*.94+seed.z*.19));
        gl_FragColor=vec4(mix(gold,silver,step(.77,seed.y)),flake*(.62+glint*.31));
      }`
  });
  const glitter=new THREE.Mesh(geometry,material);
  glitter.frustumCulled=false;
  glitter.renderOrder=2;
  model.add(glitter);

  const impulse=new THREE.Vector2();
  let agitation=0;
  let turnImpulse=0;
  let moving=false;
  function disturb(turn,tilt,heading) {
    const strength=Math.hypot(turn,tilt);
    agitation=Math.min(1.75,agitation+strength);
    turnImpulse=THREE.MathUtils.clamp(turnImpulse+turn,-1.4,1.4);
    impulse.x+=Math.cos(heading)*turn*.56+Math.sin(heading)*tilt*.33;
    impulse.y-=Math.sin(heading)*turn*.56-Math.cos(heading)*tilt*.33;
    impulse.clampLength(0,1.10);
  }

  function update(delta,time,weather) {
    uniforms.time.value=time;
    if(delta<=0 || (!moving && agitation<=.025)) return;
    const kick=Math.sqrt(agitation);
    const releaseChance=Math.min(.98,agitation*.53+.055);
    const fullShake=agitation>=1.18;
    const direction=turnImpulse<0?-1:1;
    const winding=impulse.lengthSq()>0?impulse.clone().normalize():null;
    const waveX=winding?.x??1, waveZ=winding?.y??0;
    const airDrag=Math.exp(-delta*.92);
    const floorDrag=Math.exp(-delta*10.0);
    let stillMoving=false;
    for(let i=0;i<count;i++){
      const k=i*3;
      let x=centers[k],y=centers[k+1],z=centers[k+2];
      let vx=velocities[k],vy=velocities[k+1],vz=velocities[k+2];
      if(fullShake && liftAge[i]<0){
        liftFrom[k]=x; liftFrom[k+1]=y; liftFrom[k+2]=z;
        const height=1.62+seeds[k+1]*3.77;
        const elevation=height-globeCenterY;
        const section=Math.sqrt(innerRadius**2-elevation*elevation);
        const radius=section*Math.sqrt(Math.random())*.87;
        const homeAngle=Math.atan2(restingSites[i*2+1],restingSites[i*2]);
        const angle=homeAngle+direction*(.68+seeds[k+2]*1.1)+(Math.random()-.5)*1.65;
        liftTo[k]=Math.cos(angle)*radius;
        liftTo[k+1]=height;
        liftTo[k+2]=Math.sin(angle)*radius;
        // A wave crosses the floor first. Higher flakes take longer to get there.
        const wave=(restingSites[i*2]*waveX+restingSites[i*2+1]*waveZ)/scatterRadius;
        liftDelay[i]=.10+(wave+1)*.54+seeds[k+2]*.59;
        liftDuration[i]=1.32+Math.max(0,height-y)*.61+seeds[k]*.76;
        const arcAngle=homeAngle+direction*Math.PI/2;
        const bow=.29+seeds[k+1]*.55;
        liftArc[i*2]=Math.cos(arcAngle)*bow;
        liftArc[i*2+1]=Math.sin(arcAngle)*bow;
        liftAge[i]=0;
      }
      if(liftAge[i]>=0){
        liftAge[i]+=delta;
        const age=liftAge[i]-liftDelay[i];
        const riseTime=liftDuration[i];
        const hangTime=.54+seeds[k]*2.18;
        if(age<riseTime+hangTime){
          const sweep=THREE.MathUtils.smoothstep(age,0,riseTime);
          const bow=Math.sin(Math.PI*sweep);
          const hover=Math.max(0,age-riseTime);
          const drift=(1-Math.exp(-hover))*Math.sin(time*.96+seeds[k+2]*6.28)*.16;
          const phase=seeds[k+2]*Math.PI*2;
          // The lateral sweep leads the slower rise and eases into the drift.
          const up=THREE.MathUtils.smoothstep(age,riseTime*.09,riseTime);
          y=THREE.MathUtils.lerp(liftFrom[k+1],liftTo[k+1],up)+drift*.23;
          x=THREE.MathUtils.lerp(liftFrom[k],liftTo[k],sweep)+liftArc[i*2]*bow+Math.cos(phase)*drift;
          z=THREE.MathUtils.lerp(liftFrom[k+2],liftTo[k+2],sweep)+liftArc[i*2+1]*bow+Math.sin(phase)*drift;
          const limit=Math.sqrt(Math.max(0,(innerRadius-.036)**2-(y-globeCenterY)**2));
          const radius=Math.hypot(x,z);
          if(radius>limit){
            x*=limit/radius;
            z*=limit/radius;
          }
          const floor=groundHeight(x,z)+seeds[k+2]*.004;
          centers[k]=x;
          centers[k+1]=Math.max(floor,y);
          centers[k+2]=z;
          const airborne=THREE.MathUtils.clamp((y-floor)*4,0,1);
          tumble[i]+=(airborne-tumble[i])*Math.min(1,delta*5);
          stillMoving=true;
          continue;
        }
        liftAge[i]=-1;
        vx=liftArc[i*2]*.19; vy=0; vz=liftArc[i*2+1]*.19;
      }
      const homeX=restingSites[i*2],homeZ=restingSites[i*2+1];
      const height=groundHeight(x,z);
      let grounded=y<=height+.009 && vy<=.08;
      if(!fullShake && agitation>.025 && Math.random()<releaseChance){
        const angle=Math.random()*Math.PI*2;
        const spread=kick*(.29+Math.random()*.84);
        vx=vx*.45+Math.cos(angle)*spread+impulse.x+z*turnImpulse*.24;
        vz=vz*.45+Math.sin(angle)*spread+impulse.y-x*turnImpulse*.24;
        vy=Math.max(vy,kick*(1.18+seeds[k+2]*2.70+Math.random()*.57));
        grounded=false;
      }

      if(grounded){
        // Brief sliding on landing, then a small redistribution across the floor.
        vx=(vx+(homeX-x)*12*delta)*floorDrag;
        vz=(vz+(homeZ-z)*12*delta)*floorDrag;
        vy=0;
        if(Math.abs(homeX-x)<.003 && Math.abs(homeZ-z)<.003){
          x=homeX;z=homeZ;vx=0;vz=0;
        }
      }else{
        const driftPhase=time*.73+seeds[k+1]*Math.PI*2;
        vx=(vx+((homeX-x)*.44+weather.flowX*.12+Math.cos(driftPhase)*.16)*delta)*airDrag;
        vz=(vz+((homeZ-z)*.44+weather.flowZ*.12+Math.sin(driftPhase)*.16)*delta)*airDrag;
        // The liquid arrests the fall quickly, with a different terminal speed per flake.
        const descentLimit=.17+seeds[k]*.23+Math.max(0,y-2.9)*.035;
        vy=Math.max(-descentLimit,(vy-(vy>0?3.55:.47)*delta)*airDrag);
      }

      x+=vx*delta;
      y+=vy*delta;
      z+=vz*delta;
      const offset=y-globeCenterY;
      const radius=Math.hypot(x,offset,z);
      const wall=innerRadius-.045*seeds[k+1];
      if(radius>wall){
        const nx=x/radius,ny=offset/radius,nz=z/radius;
        const outward=Math.max(0,vx*nx+vy*ny+vz*nz)*1.45;
        vx-=outward*nx;
        vy-=outward*ny;
        vz-=outward*nz;
        x=nx*(wall-.014);
        y=globeCenterY+ny*(wall-.014);
        z=nz*(wall-.014);
      }

      const floor=groundHeight(x,z)+seeds[k+2]*.004;
      if(y<=floor || grounded){
        if(vy<-.37){
          vy=-vy*(.12+seeds[k]*.13);
          vx*=.57;
          vz*=.57;
        }else{
          vy=0;
        }
        y=floor;
      }
      const airborne=Math.min(1,Math.max(0,(y-floor)*6.5)+Math.abs(vy)*.12);
      tumble[i]+=(airborne-tumble[i])*Math.min(1,delta*9.);
      if(tumble[i]<.003 && airborne===0) tumble[i]=0;
      if(tumble[i]>0 || Math.abs(homeX-x)>.003 || Math.abs(homeZ-z)>.003) stillMoving=true;
      centers[k]=x;centers[k+1]=y;centers[k+2]=z;
      velocities[k]=vx;velocities[k+1]=vy;velocities[k+2]=vz;
    }
    agitation=0;
    turnImpulse=0;
    impulse.set(0,0);
    moving=stillMoving;
    geometry.attributes.center.needsUpdate=true;
    geometry.attributes.tumble.needsUpdate=true;
  }
  return {disturb,update};
}

export function createRain(model,groundHeight=groundHeightSampler(model)) {
  const capacity=360;
  const rippleCapacity=capacity/4;
  const profile=[
    [0,-.56],[.36,-.50],[.51,-.30],[.54,-.02],
    [.48,.24],[.30,.46],[0,.59]
  ].map(([radius,height])=>new THREE.Vector2(radius,height));
  const water=new THREE.InstancedMesh(new THREE.LatheGeometry(profile,8),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 waterNormal,worldPoint;
      void main(){
        mat4 world=modelMatrix*instanceMatrix;
        vec4 point=world*vec4(position,1.);
        worldPoint=point.xyz;
        waterNormal=normalize(mat3(world)*normal);
        gl_Position=projectionMatrix*viewMatrix*point;
      }`,
    fragmentShader:`
      varying vec3 waterNormal,worldPoint;
      void main(){
        vec3 normal=normalize(waterNormal);
        vec3 view=normalize(cameraPosition-worldPoint);
        float edge=pow(1.-max(dot(normal,view),0.),2.6);
        float glint=pow(max(dot(reflect(-view,normal),normalize(vec3(-.5,.74,.4))),0.),18.);
        gl_FragColor=vec4(mix(vec3(.47,.64,.78),vec3(1.,.96,.85),glint),.13+edge*.32+glint*.38);
      }`
  }),capacity);
  water.frustumCulled=false;
  water.renderOrder=1;
  model.add(water);

  const streakGeometry=new THREE.InstancedBufferGeometry();
  streakGeometry.setIndex([0,1,2,0,2,3]);
  streakGeometry.setAttribute('position',new THREE.Float32BufferAttribute([
    -.5,0,0, .5,0,0, .5,1,0, -.5,1,0
  ],3));
  const dropCenters=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(THREE.DynamicDrawUsage);
  const dropTrails=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(THREE.DynamicDrawUsage);
  const dropStyle=new THREE.InstancedBufferAttribute(new Float32Array(capacity*2),2).setUsage(THREE.DynamicDrawUsage);
  streakGeometry.setAttribute('dropCenter',dropCenters);
  streakGeometry.setAttribute('dropTrail',dropTrails);
  streakGeometry.setAttribute('dropStyle',dropStyle);
  const streaks=new THREE.Mesh(streakGeometry,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      attribute vec3 dropCenter,dropTrail;
      attribute vec2 dropStyle;
      varying vec2 streak;
      varying float density;
      void main(){
        vec4 center=modelViewMatrix*vec4(dropCenter,1.);
        vec3 trail=mat3(modelViewMatrix)*dropTrail;
        vec2 side=normalize(vec2(-trail.y,trail.x)+vec2(.0001,0.));
        vec3 point=center.xyz+trail*position.y+vec3(side*position.x*dropStyle.x,0.);
        streak=position.xy;
        density=dropStyle.y*mix(.45,1.,smoothstep(-20.,-13.,center.z));
        gl_Position=projectionMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      varying vec2 streak;
      varying float density;
      void main(){
        float width=mix(.47,.17,streak.y);
        float feather=1.-smoothstep(width*.11,width,abs(streak.x));
        float fade=smoothstep(0.,.13,streak.y)*pow(1.-streak.y,1.25);
        gl_FragColor=vec4(.67,.77,.86,feather*fade*density);
      }`
  }));
  streaks.frustumCulled=false;
  streaks.renderOrder=1;
  model.add(streaks);

  const rippleGeometry=new THREE.PlaneGeometry(.40,.40);
  rippleGeometry.rotateX(-Math.PI/2);
  const impactData=new THREE.InstancedBufferAttribute(new Float32Array(rippleCapacity),1)
    .setUsage(THREE.DynamicDrawUsage);
  rippleGeometry.setAttribute('impactAge',impactData);
  const ripples=new THREE.InstancedMesh(rippleGeometry,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute float impactAge;
      varying vec2 center;
      varying float age;
      void main(){
        center=uv-.5;
        age=impactAge;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 center;
      varying float age;
      void main(){
        float distanceFromImpact=length(center);
        float outerRadius=.034+age*.42;
        float mainRing=1.-smoothstep(.008,.026,abs(distanceFromImpact-outerRadius));
        float alpha=pow(1.-age,1.4)*mainRing*.43;
        gl_FragColor=vec4(.57,.69,.77,alpha);
      }`
  }),rippleCapacity);
  ripples.frustumCulled=false;
  ripples.renderOrder=1;
  model.add(ripples);

  const drops=Array.from({length:capacity},()=>({
    phase:Math.random(),radius:Math.random(),size:.010+Math.random()*.023,
    period:.70+Math.random()*.69,release:3.57+Math.random()*1.13,
    fall:.44+Math.random()*.25,exposure:.011+Math.random()*.019,
    brightness:.39+Math.random()*.43
  }));
  const pose=new THREE.Object3D();
  return (time,{rain,flowX,flowZ})=>{
    water.visible=streaks.visible=ripples.visible=rain>.01;
    if(!water.visible) return;
    const activeCount=Math.round(28+rain*(capacity-28));
    const windX=flowX*.88,windZ=flowZ*.88;
    const windSpeed=Math.hypot(windX,windZ);
    let visibleDrops=0;
    let impacts=0;
    for(let i=0;i<activeCount;i++){
      const drop=drops[i];
      const cycle=time/drop.period+drop.phase;
      const lap=Math.floor(cycle);
      const age=(cycle-lap)*drop.period;
      const angle=i*goldenAngle+lap*1.25;
      const cloudWidth=Math.sqrt((innerRadius-.10)**2-(drop.release-globeCenterY)**2);
      const fallArea=Math.min(1.64,cloudWidth-windSpeed*drop.fall);
      const radius=fallArea*Math.sqrt((drop.radius+lap*.61803398875)%1);
      const x=Math.cos(angle)*radius;
      const z=Math.sin(angle)*radius;
      const ground=groundHeight(x,z);
      if(age<drop.fall){
        const progress=age/drop.fall;
        const dropDistance=drop.release-ground;
        const y=drop.release-dropDistance*progress*(.81+.19*progress);
        const speed=dropDistance*(.81+.38*progress)/drop.fall;
        const remaining=drop.fall-age;
        const fallX=x-windX*remaining;
        const fallZ=z-windZ*remaining;
        const size=drop.size*THREE.MathUtils.smoothstep(progress,0,.13);
        pose.position.set(fallX,y,fallZ);
        pose.rotation.set(-windZ/speed,0,windX/speed);
        pose.scale.set(size,size*1.18,size);
        pose.updateMatrix();
        water.setMatrixAt(visibleDrops,pose.matrix);
        const tailLength=Math.min(age,drop.exposure);
        dropCenters.setXYZ(visibleDrops,fallX,y,fallZ);
        dropTrails.setXYZ(visibleDrops,-windX*tailLength,speed*tailLength,-windZ*tailLength);
        dropStyle.setXY(visibleDrops,size*1.19,drop.brightness*Math.min(1,progress*9));
        visibleDrops++;
      }else if(i%4===0 && age-drop.fall<.46){
        const rippleSize=.26+drop.size*8;
        pose.position.set(x,ground+.012,z);
        pose.rotation.set(0,0,0);
        pose.scale.set(rippleSize,1,rippleSize);
        pose.updateMatrix();
        ripples.setMatrixAt(impacts,pose.matrix);
        impactData.setX(impacts,(age-drop.fall)/.46);
        impacts++;
      }
    }
    water.count=streakGeometry.instanceCount=visibleDrops;
    ripples.count=impacts;
    water.instanceMatrix.needsUpdate=true;
    ripples.instanceMatrix.needsUpdate=true;
    dropCenters.needsUpdate=dropTrails.needsUpdate=dropStyle.needsUpdate=impactData.needsUpdate=true;
  };
}
