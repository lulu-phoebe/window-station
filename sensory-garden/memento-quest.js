export function createMementoQuest(T, scene, makeModels, getPlayer, onComplete) {
  const items = [
    { id:'letter', name:'压花旧信', x:-10, z:1, tint:0xffc887, hint:'沿着椅子东边的金色落叶，找一封压着干花的信。', found:'信里夹着一朵干花，背面有一句：「下雨的话，先把花收起来。」' },
    { id:'negative', name:'缺角底片', x:-6, z:-11.7, tint:0xffd9ac, hint:'沿着河岸往北走，在北边木桥的西侧找一条底片。', found:'把缺角底片对着光。椅子下面有一个木盒，开场那张照片里没看清。' },
    { id:'key', name:'黄铜钥匙', x:5.8, z:-11.7, tint:0xffce79, hint:'穿过眼前的木桥，找桥东侧的小钥匙。', found:'这把钥匙和照片里木盒上的锁纹一样。带它回椅子旁试试。' }
  ];
  const models = makeModels(T);
  const hud = document.querySelector('#fragmentHud');
  const clue = document.querySelector('#questClue');
  const discovery = document.querySelector('#questDiscovery');
  const open = document.querySelector('#questOpen');
  const gold = new T.MeshStandardMaterial({color:0xc9a66b,metalness:.6,roughness:.39,emissive:0x241704});
  const wood = new T.MeshStandardMaterial({color:0x503323,roughness:.81});
  const velvet = new T.MeshStandardMaterial({color:0x54343e,roughness:1});
  let found = 0;
  let complete = false;
  let messageTime = 0;

  function box(w,h,d,material,x,y,z,parent) {
    const mesh = new T.Mesh(new T.BoxGeometry(w,h,d),material);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }

  const chest=new T.Group();
  chest.position.set(-14,0,1.6);
  chest.rotation.y=.24;
  const lid=new T.Group();
  lid.position.set(0,.34,-.21);
  chest.add(lid);
  box(.74,.32,.47,wood,0,.17,0,chest);
  box(.69,.045,.41,velvet,0,.34,0,chest);
  box(.77,.10,.49,wood,0,.04,.21,lid);
  for(const x of [-.23,.23]){
    box(.065,.34,.015,gold,x,.175,.241,chest);
    box(.065,.016,.49,gold,x,.097,.21,lid);
  }
  box(.12,.12,.035,gold,0,.291,.244,chest);
  const lock=new T.Mesh(new T.CircleGeometry(.017,12),new T.MeshBasicMaterial({color:0x2e211b}));
  lock.position.set(0,.297,.264);
  chest.add(lock);
  scene.add(chest);

  for (const item of items) {
    item.group = new T.Group();
    item.group.position.set(item.x,0,item.z);
    item.pivot = new T.Group();
    item.pivot.position.y=1.04;
    item.model = models[item.id];
    item.model.scale.setScalar(.79);
    item.model.traverse(object=>{
      if(!object.isMesh)return;
      const material=object.material;
      material.emissive?.setHex(0x594127);
      material.emissiveIntensity=.21;
      if(material.isMeshPhysicalMaterial){
        material.transmission=.12;
        material.opacity=.96;
      }
    });
    item.pivot.add(item.model);
    item.group.add(item.pivot);
    item.glow = new T.PointLight(item.tint,4.3,3.4,2);
    item.glow.position.set(.25,1.4,.6);
    item.group.add(item.glow);
    const ring = new T.Mesh(new T.TorusGeometry(.42,.013,8,48),new T.MeshBasicMaterial({color:item.tint,transparent:true,opacity:.74,depthWrite:false}));
    ring.rotation.x=-Math.PI/2;
    ring.position.y=.57;
    item.group.add(ring);
    item.ring=ring;
    item.group.visible=false;
    scene.add(item.group);
  }

  function thumbnails(){
    let renderer;
    try {
      renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
      renderer.setSize(120,96);
      const preview=new T.Scene();
      preview.add(new T.HemisphereLight(0xfff2d8,0x867263,3.3));
      const light=new T.DirectionalLight(0xffe3bc,3);
      light.position.set(-1,3,4);
      preview.add(light);
      const camera=new T.OrthographicCamera(-.85,.85,.68,-.68,.1,10);
      camera.position.set(.1,.32,4);
      camera.lookAt(0,.02,0);
      for(const item of items){
        const copy=item.model.clone();
        copy.scale.setScalar(1);
        preview.add(copy);
        renderer.render(preview,camera);
        hud.querySelector(`[data-item="${item.id}"] img`).src=renderer.domElement.toDataURL();
        preview.remove(copy);
      }
    } catch (error) {
      console.warn('Garden memento thumbnails unavailable',error);
    } finally {
      renderer?.dispose();
      renderer?.forceContextLoss();
    }
  }

  function updateCard(){
    for(const [index,item] of items.entries()){
      const cell=hud.querySelector(`[data-item="${item.id}"]`);
      cell.classList.toggle('active',index===found);
      cell.classList.toggle('filled',index<found);
      item.group.visible=index===found;
      if(index===found)cell.setAttribute('aria-current','step');
      else cell.removeAttribute('aria-current');
    }
    clue.textContent=items[found]?.hint??'三件都找到了。回到椅子旁，打开小木盒。';
  }

  const nearChest=()=>{const p=getPlayer().position;return Math.hypot(p.x-chest.position.x,p.z-chest.position.z)<2.45;};
  open.addEventListener('click',event=>{
    event.stopPropagation();
    if(complete||found!==items.length||!nearChest())return;
    complete=true;
    open.hidden=true;
    clue.textContent='那些留在庭园的片刻，又回到你手里。';
    onComplete();
  });
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  updateCard();
  requestAnimationFrame(thumbnails);
  let dwell=0;

  return {
    get collected(){return found;},
    get active(){return items[found];},
    update(dt,elapsed){
      if(messageTime>0){
        messageTime-=dt;
        if(messageTime<=0)discovery.textContent='';
      }
      const item=items[found];
      if(!item){
        open.hidden=complete||!nearChest();
        if(complete)lid.rotation.x=reduced?-1.05:T.MathUtils.damp(lid.rotation.x,-1.05,6,dt);
        return;
      }
      if(!reduced){
        item.pivot.rotation.y=.35*Math.sin(elapsed*1.15);
        item.pivot.position.y=1.04+.07*Math.sin(elapsed*2);
      }
      const p=getPlayer().position;
      dwell=Math.hypot(p.x-item.x,p.z-item.z)<1.5?dwell+dt:0;
      item.ring.scale.setScalar(1+Math.min(dwell,.95)*.29);
      if(dwell<.95)return;
      found++;
      dwell=0;
      discovery.textContent=item.found;
      messageTime=4.1;
      updateCard();
    }
  };
}
