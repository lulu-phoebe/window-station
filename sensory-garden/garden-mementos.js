export function makeGardenCollectibles(T) {
  const surface = (color, properties = {}) => new T.MeshStandardMaterial({color, roughness:.75, ...properties});
  const paper = surface(0xbca386);
  const fold = surface(0xd3b99b);
  const liner = surface(0x8f6353);
  const page = surface(0xead6ae);
  const graphite = surface(0x786450);
  const brass = surface(0xae8043,{metalness:.83,roughness:.31});
  const darkBrass = surface(0x785124,{metalness:.68,roughness:.58});
  const paleBrass = surface(0xe0bb76,{metalness:.76,roughness:.38});
  const ink = surface(0x432d23);
  const filmBase = surface(0x3b2926,{metalness:.18,roughness:.33});

  function add(parent, geometry, material, x=0,y=0,z=0) {
    const object = new T.Mesh(geometry,material);
    object.position.set(x,y,z);
    parent.add(object);
    return object;
  }

  function path(target, points) {
    points.forEach(([x,y],i)=>i?target.lineTo(x,y):target.moveTo(x,y));
    target.closePath();
    return target;
  }

  function plate(parent, shape, material, z, depth=.015, bevel=.006) {
    return add(parent,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,steps:1,curveSegments:24}),material,0,0,z);
  }

  function stroke(parent, points, radius, material) {
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    return add(parent,new T.TubeGeometry(curve,Math.max(12,points.length*6),radius,7,false),material);
  }

  const letter = new T.Group();
  letter.name = 'Half-open letter and pressed blossom';
  const envelope = path(new T.Shape(),[[-.58,-.32],[.58,-.32],[.58,.235],[.39,.29],[-.44,.28],[-.58,.22]]);
  plate(letter,envelope,paper,-.08,.03,.013);
  plate(letter,path(new T.Shape(),[[-.55,.21],[-.48,.34],[-.084,.52],[.11,.51],[.52,.29],[.55,.21],[0,.035]]),liner,-.059,.012,.008);
  const sheet = new T.Group();
  letter.add(sheet);
  sheet.rotation.z=-.115;
  sheet.position.set(.045,.125,0);
  plate(sheet,path(new T.Shape(),[[-.43,-.29],[.44,-.29],[.43,.354],[.37,.389],[.31,.379],[.26,.4],[.09,.388],[-.05,.41],[-.17,.391],[-.41,.4]]),page,-.031,.025,.005);
  for (let row=0;row<5;row++) {
    const y=.263-row*.055;
    stroke(sheet,[[-.3,y,.003],[-.245,y+.004,.003],[-.14,y-.002,.003],[-.038+(row%3)*.056,y+.004,.003]],.0024,graphite);
  }
  stroke(sheet,[[-.31,.324,.003],[-.23,.329,.003],[-.149,.325,.003]],.0036,graphite);
  plate(letter,path(new T.Shape(),[[-.56,.21],[-.032,-.085],[-.553,-.31]]),fold,.014,.024,.006);
  plate(letter,path(new T.Shape(),[[.56,.216],[.018,-.075],[.554,-.31]]),paper,.014,.024,.006);
  plate(letter,path(new T.Shape(),[[-.554,-.31],[-.25,-.076],[-.016,.018],[.225,-.078],[.56,-.31]]),fold,.042,.022,.007);
  stroke(letter,[[-.52,-.285,.076],[-.26,-.103,.076],[-.02,-.006,.076],[.23,-.108,.076],[.51,-.284,.076]],.003,graphite);
  const wax=surface(0x7e463e,{roughness:.47});
  const waxEdge=surface(0xa66b58,{roughness:.47});
  const seal=new T.Group();
  seal.position.set(-.27,-.14,.076);
  letter.add(seal);
  const disk=add(seal,new T.CylinderGeometry(.074,.08,.024,22),wax);
  disk.rotation.x=Math.PI/2;
  add(seal,new T.TorusGeometry(.048,.0038,7,32),waxEdge,0,0,.014);
  stroke(seal,[[-.025,-.01,.018],[0,-.025,.018],[.023,.014,.018],[.013,.023,.018],[0,.011,.018],[-.018,.023,.018],[-.025,-.01,.018]],.003,waxEdge);

  const stem=surface(0x6d7651);
  const petalColors=[surface(0x9f6572),surface(0xc58b94),surface(0xd6a3a1)];
  const flower = new T.Group();
  letter.add(flower);
  flower.position.set(.28,.275,.067);
  flower.rotation.z=-.33;
  stroke(flower,[[.06,-.39,.015],[.036,-.26,.015],[-.012,-.117,.022],[0,0,.032]],.006,stem);
  const blade=new T.SphereGeometry(1,14,8);
  for(const side of [-1,1]){
    const leaf=add(flower,blade,stem,side*.043,-.21+side*.046,.023);
    leaf.scale.set(.052,.014,.004);leaf.rotation.z=side*.64;
  }
  for(let layer=0;layer<2;layer++){
    const count=layer?6:8;
    for(let i=0;i<count;i++){
      const a=(i+(layer?.42:0))/count*Math.PI*2;
      const r=layer?.029:.06;
      const petal=add(flower,blade,petalColors[(i+layer)%3],Math.cos(a)*r,Math.sin(a)*r,.039+layer*.009);
      petal.scale.set(layer?.047:.063,layer?.021:.03,.008);
      petal.rotation.z=a+.21*Math.sin(i*2.6);
      petal.rotation.y=.11*Math.sin(i*4.5);
    }
  }
  add(flower,new T.SphereGeometry(.022,15,9),surface(0xc3a069),0,0,.056);
  letter.rotation.set(.05,-.12,-.12);

  const negative = new T.Group();
  negative.name = 'Torn film strip with garden exposures';
  const sprocket = (x,y) => path(new T.Path(),[[x-.019,y-.018],[x+.019,y-.018],[x+.023,y-.014],[x+.023,y+.014],[x+.019,y+.018],[x-.019,y+.018],[x-.023,y+.014],[x-.023,y-.014]]);
  const strip = path(new T.Shape(),[[-.446,-.29],[.446,-.29],[.446,.161],[.43,.207],[.396,.213],[.381,.264],[.327,.256],[.302,.29],[-.446,.29]]);
  for(const y of [-.238,.237]){
    for(let i=0;i<11;i++){
      const x=-.397+i*.078;
      if(y>0&&x>.28)continue;
      strip.holes.push(sprocket(x,y));
    }
  }
  const frameCenters=[-.284,0,.284];
  for(const x of frameCenters)strip.holes.push(path(new T.Path(),[[x-.124,-.168],[x+.124,-.168],[x+.124,.166],[x-.124,.166]]));
  plate(negative,strip,filmBase,-.024,.028,.004);
  const glass=colors=>new T.MeshPhysicalMaterial({color:colors[0],transmission:.35,opacity:.86,transparent:true,roughness:.48,ior:1.47,emissive:colors[1],emissiveIntensity:.25,side:T.DoubleSide});
  const photoColors=[
    [glass([0xdcc7a0,0x9d663a]),surface(0x5d4339),surface(0xa99270)],
    [glass([0xbbaeb7,0x68565b]),surface(0x584657),surface(0x94798a)],
    [glass([0xd1b390,0x927048]),surface(0x584635),surface(0xa68155)]
  ];
  frameCenters.forEach((x,i)=>{
    const frame=new T.Group();negative.add(frame);frame.position.x=x;
    const [base,shade,mist]=photoColors[i];
    add(frame,new T.PlaneGeometry(.249,.335),base,0,0,-.009);
    plate(frame,path(new T.Shape(),[[-.123,-.16],[-.123,-.016],[-.064,.035],[-.03,.006],[.02,.068],[.071,-.015],[.123,.029],[.123,-.16]]),mist,-.002,.001,0);
    add(frame,new T.CircleGeometry(.043,24),base,.046,.087,.004);
    if(i===1){
      for(const [dx,dy,w,h] of [[0,-.033,.115,.018],[0,-.004,.112,.017],[-.049,-.06,.01,.11],[.05,-.06,.01,.11],[.043,-.113,.013,.085],[-.041,-.113,.013,.085],[0,-.076,.122,.021]]){
        add(frame,new T.PlaneGeometry(w,h),shade,dx,dy,.009);
      }
    }else{
      for(const dx of [-.08,-.033,.075]){
        const y=-.048+(dx+.033)*.12;
        plate(frame,path(new T.Shape(),[[dx-.027,y-.027],[dx+.027,y-.027],[dx+.016,y+.012],[dx,y+.075],[dx-.016,y+.02]]),shade,.006,.001,0);
        add(frame,new T.PlaneGeometry(.009,.045),shade,dx,y-.042,.008);
      }
    }
    for(let mark=0;mark<=i;mark++)add(frame,new T.PlaneGeometry(.008,.019),paleBrass,-.038+mark*.016,-.194,.009);
  });
  negative.rotation.set(-.12,.2,.22);

  const key=new T.Group();
  key.name='Engraved brass keepsake key';
  const bow=new T.Shape();
  bow.moveTo(-.13,.055);bow.bezierCurveTo(-.28,.105,-.335,.29,-.23,.398);
  bow.bezierCurveTo(-.16,.48,-.075,.484,0,.438);
  bow.bezierCurveTo(.08,.486,.172,.466,.23,.398);
  bow.bezierCurveTo(.331,.281,.286,.11,.125,.055);
  bow.quadraticCurveTo(0,.012,-.13,.055);bow.closePath();
  for(const side of [-1,1]){
    const h=new T.Path();
    h.ellipse(side*.108,.27,.069,.102,0,Math.PI*2,true,side*.39);
    bow.holes.push(h);
  }
  plate(key,bow,brass,-.034,.068,.019);
  const shaft=add(key,new T.CylinderGeometry(.041,.04,.58,18),brass,0,-.222,0);
  shaft.rotation.z=.014;
  for(const y of [.032,-.01,-.452]){
    add(key,new T.CylinderGeometry(.06,.06,.034,20),darkBrass,0,y,0);
    const band=add(key,new T.TorusGeometry(.058,.007,8,25),paleBrass,0,y+.013,0);
    band.rotation.x=Math.PI/2;
  }
  const tooth=path(new T.Shape(),[[-.035,-.33],[.11,-.33],[.11,-.388],[.18,-.388],[.18,-.473],[.114,-.473],[.114,-.426],[.071,-.426],[.071,-.49],[-.035,-.49]]);
  plate(key,tooth,brass,-.024,.048,.011);
  for(const side of [-1,1]){
    stroke(key,[[side*.048,.381,.055],[side*.127,.424,.055],[side*.224,.377,.055],[side*.252,.286,.055],[side*.214,.178,.055],[side*.152,.131,.055]],.0038,paleBrass);
    stroke(key,[[side*.041,.167,.055],[side*.083,.133,.055],[side*.16,.15,.055]],.0038,darkBrass);
  }
  stroke(key,[[0,.169,.056],[-.025,.202,.056],[0,.24,.056],[.025,.202,.056],[0,.169,.056]],.004,ink);
  key.rotation.set(.12,-.14,-.26);
  return {letter,negative,key};
}
