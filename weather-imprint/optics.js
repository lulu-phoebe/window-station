import * as THREE from './vendor/three.module.js';

// The opaque scene is rendered once. The shell then refracts that rendered image.
export function createGlobeOptics(renderer, shell, camera) {
  const target=new THREE.WebGLRenderTarget(1,1,{
    type:THREE.HalfFloatType,
    depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType)
  });
  const size=new THREE.Vector2(1,1);
  const presentation=new THREE.Scene();
  const screenCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,2);
  screenCamera.position.z=1;
  const outputColor=`
    gl_FragColor=vec4(color,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb*=alpha;
  `;
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms:{picture:{value:target.texture}},
    depthTest:false,depthWrite:false,blending:THREE.NoBlending,
    vertexShader:`varying vec2 pixel;void main(){pixel=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D picture;
      varying vec2 pixel;
      void main(){
        vec4 sampleColor=texture2D(picture,pixel);
        float alpha=sampleColor.a;
        vec3 color=sampleColor.rgb/max(alpha,.0001);
        ${outputColor}
      }`
  }));
  presentation.add(quad);

  const surface=new THREE.Scene();
  const uniforms={
    picture:{value:target.texture},pictureDepth:{value:target.depthTexture},size:{value:size},
    globeCenter:{value:new THREE.Vector3(0,3.04,0)},
    wetness:{value:0},cloud:{value:0},fog:{value:0},time:{value:0},wind:{value:new THREE.Vector2()},
    nearZ:{value:camera.near},farZ:{value:camera.far}
  };
  const glass=new THREE.Mesh(shell.geometry,new THREE.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,blending:THREE.NoBlending,
    vertexShader:`
      varying vec3 worldPoint;
      void main(){
        worldPoint=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);
      }`,
    fragmentShader:`
      uniform sampler2D picture,pictureDepth;
      uniform vec2 size,wind;
      uniform vec3 globeCenter;
      uniform float wetness,cloud,fog,time,nearZ,farZ;
      varying vec3 worldPoint;

      float studioCard(vec3 ray,vec3 direction,vec2 extent,float softness){
        direction=normalize(direction);
        vec3 side=normalize(cross(vec3(0.,1.,0.),direction));
        vec3 up=cross(direction,side);
        float front=dot(ray,direction);
        vec2 spot=vec2(dot(ray,side),dot(ray,up))/max(.01,front);
        vec2 border=abs(spot)-extent;
        return (1.-smoothstep(-softness,softness,max(border.x,border.y)))*step(.0,front);
      }

      float hash(vec3 p){
        p=fract(p*.3183099+vec3(.1,.23,.57))*17.;
        return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
      }
      float noise(vec3 p){
        vec3 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
          mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
          mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }

      vec4 airVolume(vec3 start,vec3 ray,float travel){
        if((cloud<.11&&fog<.01)||travel<.025)return vec4(0.);
        vec3 lightCloud=mix(vec3(.27,.31,.35),vec3(.63,.58,.49),1.-wetness*.87);
        vec3 darkCloud=mix(vec3(.076,.093,.114),vec3(.19,.18,.16),1.-wetness);
        vec3 color=vec3(0.);
        float opacity=0.;
        float stepLength=travel/9.;
        vec3 shift=vec3(wind.x*.32,.01,wind.y*.32)*(sin(time*.19)*.7);
        for(int i=0;i<9;i++){
          vec3 p=start+ray*(float(i)+.50)*stepLength;
          vec3 q=p-shift;
          float density=0.;
          vec3 shade=lightCloud;
          if(q.y>3.17&&q.y<5.39&&cloud>.11){
            vec3 left=(q-vec3(-.67,4.50,-.40))/vec3(1.51,.58,1.13);
            vec3 right=(q-vec3(.88,4.16,-.59))/vec3(1.35,.63,1.20);
            vec3 low=(q-vec3(.25,3.78,-.70))/vec3(1.53,.49,1.02);
            float body=max(1.-dot(left,left),max(1.-dot(right,right),(1.-dot(low,low))*.69));
            vec3 turbulence=q*vec3(3.2,4.9,3.3);
            float detail=noise(turbulence)*.67+noise(turbulence*2.3)*.33-.50;
            float threshold=mix(.82,.12,cloud);
            density=smoothstep(threshold-.16,threshold+.30,body+detail*.92)*mix(.27,.90,cloud);
            shade=mix(darkCloud,lightCloud,clamp(smoothstep(4.02,4.94,q.y)+detail*.25,0.,1.));
          }
          float mist=fog*exp(-4.9*abs(q.y-1.47))*(.41+.59*noise(q*vec3(1.3,5.2,1.3)));
          float coverage=1.-exp(-stepLength*(density*1.24+mist*.76));
          color+=(1.-opacity)*coverage*mix(shade,vec3(.56,.55,.51),mist);
          opacity+=(1.-opacity)*coverage;
        }
        return vec4(color,opacity);
      }

      void main(){
        vec3 shellPoint=worldPoint-globeCenter;
        if(length(shellPoint)<2.615)discard;
        vec3 normal=normalize(shellPoint);
        vec3 eye=normalize(cameraPosition-worldPoint);
        float facing=dot(eye,normal);
        if(facing<0.)discard;
        vec2 uv=gl_FragCoord.xy/size;
        vec3 through=refract(-eye,normal,1./1.46);
        vec2 bend=(mat3(viewMatrix)*(through+eye)).xy;
        float rim=pow(1.-facing,4.3);
        float lipFade=smoothstep(-2.14,-1.84,shellPoint.y);
        vec2 drift=bend*(.060+rim*.040)*mix(.40,1.,lipFade)*mix(1.,.68,wetness);
        float streak=atan(normal.x,normal.z)*49.;
        float runoff=pow(.5+.5*sin(streak+sin(streak*1.37)*.30),31.)
          *pow(.5+.5*sin(shellPoint.y*2.70+streak*.31+time*2.2),4.)*wetness*.12;
        vec2 sampleUV=clamp(uv+drift+vec2(runoff*.0032,0.),.001,.999);
        vec4 refracted=texture2D(picture,sampleUV);
        float dispersion=.009+rim*.022;
        refracted.r=texture2D(picture,clamp(sampleUV+drift*dispersion,.001,.999)).r;
        refracted.b=texture2D(picture,clamp(sampleUV-drift*dispersion,.001,.999)).b;
        refracted.rgb*=vec3(.95,.98,1.);

        float depth=texture2D(pictureDepth,sampleUV).r;
        float viewDistance=nearZ*farZ/max(.0001,farZ-(farZ-nearZ)*depth);
        vec3 ray=-eye;
        float exitDistance=max(0.,2.*dot(eye,shellPoint));
        float opaqueDistance=viewDistance/max(.1,-(mat3(viewMatrix)*ray).z)-length(cameraPosition-worldPoint);
        vec4 air=airVolume(worldPoint,ray,clamp(opaqueDistance,0.,exitDistance));
        vec4 internal=air+refracted*(1.-air.a);

        vec3 reflected=reflect(-eye,normal);
        float window=studioCard(reflected,vec3(-.83,.61,.08),vec2(.17,.12),.018);
        float strip=studioCard(reflected,vec3(.43,.69,-.60),vec2(.057,.37),.028);
        float bounce=studioCard(reflected,vec3(.71,-.47,.40),vec2(.10,.19),.082)
          +studioCard(reflected,vec3(-.41,-.57,.71),vec2(.14,.24),.094)*.55;
        float innerRim=exp(-pow((facing-.21)*30.,2.));
        float specular=max(window*.54,strip*.73)+bounce*.10;
        float reflection=clamp(.008+rim*.42+innerRim*.079+specular*(1.-cloud*.27)+runoff*.16,0.,.88);
        vec3 reflectionTint=mix(vec3(.47,.43,.39),vec3(1.22,1.10,.91),smoothstep(0.,.45,specular+runoff*.40));
        float alpha=reflection+internal.a*(1.-reflection);
        vec3 color=(reflectionTint*reflection+internal.rgb*(1.-reflection))/max(alpha,.0001);
        ${outputColor}
      }`
  }));
  glass.matrixAutoUpdate=false;
  glass.frustumCulled=false;
  surface.add(glass);
  shell.visible=false;
  const center=new THREE.Vector3(0,3.04,0);

  function resize() {
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x,size.y);
  }

  function render(scene,model,weather,time) {
    model.updateMatrixWorld(true);
    glass.matrix.copy(shell.matrixWorld);
    glass.matrixWorldNeedsUpdate=true;
    uniforms.globeCenter.value.copy(center).applyMatrix4(model.matrixWorld);
    uniforms.wetness.value=weather.rain;
    uniforms.cloud.value=weather.cloud;
    uniforms.fog.value=weather.fog;
    uniforms.wind.value.set(weather.flowX,weather.flowZ);
    uniforms.time.value=time;
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    renderer.render(presentation,screenCamera);
    renderer.autoClear=false;
    renderer.render(surface,camera);
    renderer.autoClear=true;
  }
  return {resize,render};
}
