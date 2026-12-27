(async()=>{
const __QS_ATLAS={"tiles":{"apple":{"sx":0,"sy":0,"px":0,"py":1024},"orange":{"sx":512,"sy":0,"px":384,"py":1024},"berry":{"sx":1024,"sy":0,"px":768,"py":1024},"kiwi":{"sx":1536,"sy":0,"px":1152,"py":1024},"pine":{"sx":0,"sy":256,"px":0,"py":1408},"melon":{"sx":512,"sy":256,"px":384,"py":1408},"coco":{"sx":1024,"sy":256,"px":768,"py":1408},"gold":{"sx":1536,"sy":256,"px":1152,"py":1408},"banana":{"sx":0,"sy":512,"px":0,"py":1792},"frost":{"sx":512,"sy":512,"px":384,"py":1792},"gem":{"sx":1024,"sy":512,"px":768,"py":1792},"prism":{"sx":1536,"sy":512,"px":1152,"py":1792},"fire":{"sx":0,"sy":768,"px":0,"py":2176},"clock":{"sx":512,"sy":768,"px":384,"py":2176}}};
const CDN_BASES=['https://testingcf.jsdelivr.net/gh/wwsunshine/qieshuiguo@0d53cea/','https://gcore.jsdelivr.net/gh/wwsunshine/qieshuiguo@0d53cea/'];
const RAW='https://raw.githubusercontent.com/wwsunshine/qieshuiguo/0d53cea/';
function assetUrls(path){return CDN_BASES.map(b=>b+path).concat([path,RAW+path])}
function loadImageInto(img,path,onload){
 const urls=assetUrls(path);
 let i=0,timer=null,done=false;
 img.crossOrigin='anonymous';
 const cleanup=()=>{if(timer){clearTimeout(timer);timer=null}};
 const next=()=>{
  cleanup();if(done)return;
  if(i>=urls.length){img.onerror=null;return}
  img.src=urls[i];
  timer=setTimeout(()=>{i++;next()},7000);
 };
 img.onload=()=>{if(done)return;done=true;cleanup();onload&&onload()};
 img.onerror=()=>{cleanup();i++;next()};
 next();
}
function loadAssetImage(path){
 return new Promise((resolve,reject)=>{
  const img=new Image();img.decoding='async';
  const guard=setTimeout(()=>reject(Error('image '+path)),22000);
  loadImageInto(img,path,()=>{clearTimeout(guard);resolve(img)});
 });
}
const skinTiles={},pulpTiles={};
async function loadSkinTiles(){
 try{
  const img=await loadAssetImage('assets/skins.webp');
  for(const k in __QS_ATLAS.tiles){
   const t=__QS_ATLAS.tiles[k];
   const sc=document.createElement('canvas');sc.width=512;sc.height=256;sc.getContext('2d').drawImage(img,t.sx,t.sy,512,256,0,0,512,256);skinTiles[k]=sc;
   const pc=document.createElement('canvas');pc.width=384;pc.height=384;pc.getContext('2d').drawImage(img,t.px,t.py,384,384,0,0,384,384);pulpTiles[k]=pc;
  }
 }catch(e){console.warn('[qs] skin atlas unavailable',e)}
}
await loadSkinTiles();
// World units are CSS-independent. Positive Y is up, the glass is parallel to XY.
const $=id=>document.getElementById(id), TAU=Math.PI*2, clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), range=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.floor(Math.random()*a.length)];
let W=3200,H=900,unit=1, scaleDPR=1;
const catalog={
 apple:['苹果',10,77,'#ff6745','#fa1522'],orange:['甜橙',10,78,'#ff9510','#ff8b00'],berry:['草莓',15,63,'#ff2347','#ef0a21'],
 kiwi:['猕猴桃',15,69,'#a2ee33','#996033'],pine:['菠萝',20,73,'#ffda2d','#ed9c19'],melon:['西瓜',30,107,'#ff2440','#57a925'],
 coco:['椰子',50,84,'#e2faff','#945022'],gold:['黄金苹果',100,87,'#ffdb29','#ffb500','黄金 +100'],
 banana:['闪电香蕉',30,84,'#ffea40','#ffda00','水果雨'],frost:['冰冻西瓜',30,94,'#8feaff','#27d7ff','慢动作'],
 gem:['钻石果',30,78,'#c790ff','#ae55ff','积分 ×2'],prism:['彩虹果',30,82,'#ff59dd','#ff51ba','全屏爆汁'],
 fire:['火焰菠萝',30,79,'#ff682a','#ff5710','烈焰刀'],clock:['时间果',30,83,'#47ffd3','#20ddb4','时间 +5s']
};
const normTypes=['apple','orange','berry','kiwi','pine','melon','coco'], specialTypes=['banana','frost','gem','prism','fire','clock'];
function canvas(w,h=w){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
const V=T.Vector3, Quat=T.Quaternion;
const scene=new T.Scene(), camera=new T.OrthographicCamera(0,W,H,0,1,4500);
camera.position.z=2200;
let renderer=null;
try{
 const gl=$('world').getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'high-performance'});
 if(gl)renderer=new T.WebGLRenderer({canvas:$('world'),context:gl,alpha:true,antialias:true});
}catch(err){console.info('Canvas renderer',err)}
const library={}, colorTex=new Map();
function texture(picture){
 if(!colorTex.has(picture)){
  const tex=new T.CanvasTexture(picture);tex.wrapS=T.RepeatWrapping;tex.anisotropy=4;
  colorTex.set(picture,tex);
 }
 return colorTex.get(picture)
}
function disk(g,x,y,r,c,ry=r,angle=0){
 g.fillStyle=c;g.beginPath();g.ellipse(x,y,r,ry,angle,0,TAU);g.fill()
}
function gradient(g,x,y,r,...stops){
 const gr=g.createRadialGradient(x,y,0,x,y,r);
 for(let i=0;i<stops.length;i++){const s=stops[i];if(typeof s==='string')gr.addColorStop(i/(stops.length-1),s);else gr.addColorStop(...s)}
 return gr
}
function grain(g,v){
 const {width:w,height:h}=g.canvas,m=g.getImageData(0,0,w,h),d=m.data;
 for(let i=0;i<d.length;i+=4){let l=range(-v,v);d[i]+=l;d[i+1]+=l;d[i+2]+=l}
 g.putImageData(m,0,0);
}
function makeSkin(k){
 if(skinTiles[k])return skinTiles[k];
 const c=canvas(768,384),g=c.getContext('2d'),w=c.width,h=c.height;
 g.fillStyle=catalog[k][4];g.fillRect(0,0,w,h);
 if(k==='melon'||k==='frost'){
  const frost=k==='frost';
  for(let j=0;j<12;j++){
   for(let l=0;l<4;l++){
    g.fillStyle=frost?['#2469cf','#126cca','#99eeff','#c0ffff'][l]:['#549818','#3b750a','#1c5011','#10320c'][l];
    g.beginPath();
    for(let s of [-1,1])for(let t=0;t<=h;t+=2){
     let y=s===1?h-t:t;
     g.lineTo(j*64+32+Math.sin(y*.055+j)*4+Math.sin(y*.2+j)*2+range(-3,3)+s*(26-l*5+Math.sin(y*.09+j)*3),y);
    }g.fill()
   }
  }
  for(let i=0;i<8000;i++)disk(g,range(0,w),range(0,h),range(.2,2.8),pick(['#b7f05733','#04170322','#d9ff8138']),range(.5,3))
 }else if(k==='apple'||k==='gold'){
  let gr=g.createLinearGradient(0,0,0,h);
  const a=k==='gold'?['#ffc22d','#ffea58','#f59602','#ffd538']:['#ffbd4b','#ed131a','#c50815','#ff5422'];
  a.forEach((s,i)=>gr.addColorStop([0,.21,.76,1][i],s));g.fillStyle=gr;g.fillRect(0,0,w,h);
  for(let i=0;i<1000;i++)disk(g,range(0,w),range(0,h),range(.1,5),pick(['#fff37510','#6f000011']),range(5,110),range(-.07,.07));
  for(let i=0;i<1200;i++)disk(g,range(0,w),range(0,h),range(.3,1), '#ffff95a6');
 }else if(k==='berry'){
  for(let j=1;j<13;j++){
   let n=Math.ceil(19*Math.sin(j/13*Math.PI));
   for(let i=0;i<n;i++){
    const x=w*(i+j%2*.5)/n,y=j*29+range(-3,3);
    disk(g,x,y,12,gradient(g,x,y-1,13,'#680008','#97000d','#ff404225'),15);
    disk(g,x,y,3.6,'#ffd74d',6);disk(g,x-1,y-2,1.6,'#fff0b5',3)
   }
  }
 }else if(k==='pine'||k==='fire'){
  pineappleScales(g,k==='fire',w,h);
 }else if(k==='kiwi'||k==='coco'||k==='banana'){
  for(let i=0;i<4600;i++)disk(g,range(0,w),range(0,h),range(.3,1.6),pick(k==='banana'?['#c1630611','#ffe88755']:['#3117074a','#fff19840']),range(1,k==='kiwi'?8:35),range(-.23,.23));
  if(k==='coco')for(let [x,y] of [[320,96],[397,96],[358,139]]){disk(g,x,y,28,'#b67837',23);disk(g,x,y-3,23,'#281402',19)}
 }else if(k==='prism'){
  const a=g.createLinearGradient(0,0,w,0);
  for(let i=0;i<=8;i++)a.addColorStop(i/8,'hsl('+i*45+',95%,58%)');g.fillStyle=a;g.fillRect(0,0,w,h)
 }else if(k==='orange'){
  for(let i=0;i<16000;i++)disk(g,range(0,w),range(0,h),range(.3,2.4),pick(['#ffcb2ca3','#bc420065','#ffbb3499']));
 }
 grain(g,k==='kiwi'?34:k==='coco'?26:12);
 // Condensation beads on the rind.
 if(!['kiwi','coco','gem'].includes(k))for(let i=0;i<250;i++){
  let x=range(0,w),y=range(40,h-40),r=1+Math.random()**4*5;
  disk(g,x,y,r,gradient(g,x,y,r,'#ffffff00','#39150025','#4d150096'));
  disk(g,x-r*.25,y-r*.42,.27*r,'#ffffffed',.17*r,-.4);
  disk(g,x+r*.2,y+r*.56,.45*r,'#fffedf91',.15*r,-.32)
 }
 return c
}
function makePulp(k){
 if(pulpTiles[k])return pulpTiles[k];
 if(!['banana','gem','prism'].includes(k))return orchardPulp(k);
 const c=canvas(512),g=c.getContext('2d'),p=catalog[k];
 g.fillStyle=gradient(g,256,256,256,[0,'#fffcda'],[.74,p[3]],[.93,'#fff5b5'],[1,p[4]]);
 g.fillRect(0,0,512,512);
 for(let j=0;j<6;j++){
  const a=TAU*j/6;
  disk(g,256+42*Math.cos(a),256+42*Math.sin(a),6,'#97590aab',11,a)
 }
 return c
}
function surface(c,gloss=.5,facets=false,cut=false){
 const mat=new T.ShaderMaterial({
  uniforms:{skin:{value:texture(c)},gloss:{value:gloss},wet:{value:cut?1:0}},
  vertexShader:`varying vec3 n; varying vec2 st; varying vec3 v;
   void main(){n=normalMatrix*normal; st=uv;v=(modelViewMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*vec4(v,1.);}`,
  fragmentShader:`varying vec3 n; varying vec2 st; varying vec3 v; uniform sampler2D skin; uniform float gloss; uniform float wet;
   void main(){
    vec3 N=${facets?'normalize(cross(dFdx(v),dFdy(v)))':'normalize(n)'};
    if(!gl_FrontFacing) N=-N;
    vec2 uv=st;
    if(wet>.5){
     vec2 wiggle=sin(uv.yx*63.+sin(uv*29.)*2.)*.0016+sin(uv*28.4+uv.yx*7.)*.0037;
     uv+=wiggle*(1.-smoothstep(.38,.5,length(uv-.5)));
    }
    vec3 S=texture2D(skin,uv).rgb;
    vec3 lum=vec3(.27,.55,.18);
    float b=dot(S,lum);
    vec2 rough=clamp(vec2(dFdx(b),dFdy(b)),-.16,.16);
    float sheen=sin(uv.x*117.+uv.y*23.)*sin(uv.y*213.+uv.x*64.);
    N=normalize(N+vec3(rough*(wet>.5?1.78:.43),0.0));
    vec3 L=normalize(vec3(-.54,.8,.63)), R=normalize(vec3(.9,.6,-.26)), C=vec3(0.,0.,1.);
    float diffuse=dot(N,L);
    float rim=pow(1.-abs(N.z),2.6);
    float shiny=max(0.,dot(N,normalize(L+C)));
    float back=max(0.,dot(N,normalize(R+C)));
    float wrap=max(0.,.44+.56*diffuse);
    vec3 col=S*(.37+.54*wrap+.16*max(0.,N.z)+.32*max(0.,dot(N,R)));
    col+=vec3(1.,.985,.87)*gloss*(pow(shiny,42.)*.31+pow(shiny,216.)*.67+pow(back,133.)*.82)*(.31+b*.72);
    col+=vec3(.41,.68,1.)*rim*(.22+max(0.,dot(N,R))*.72)+vec3(.09,.03,.005)*max(0.,-N.y);
    if(wet>.5){
     float d=length(uv-.5);
     float filmy=pow(max(0.,dot(N,normalize(vec3(-.16,.28,1.)))),39.);
     float stipple=smoothstep(.021,.105,length(rough)+.012*sheen);
     float glossBand=pow(max(0.,1.-abs(uv.x*.77+uv.y*.55-.58+N.x*.26-N.y*.22)),12.);
     vec3 scatter=S*S*vec3(.24,.108,.046)*(.39+.61*wrap);
     col=S*(.70+.26*wrap+.055*N.z+.014*sheen)+scatter;
     col*=1.-.105*smoothstep(.32,.477,d);
     col+=vec3(1.,1.,.97)*(.031+.38*stipple)*(.21*glossBand+filmy)*(.75+.25*b);
     col+=vec3(1.,.94,.8)*(.18*pow(back,82.)+.108*rim);
     col=col/(1.+.63*max(col-vec3(.9),vec3(0.)));
    }
    gl_FragColor=vec4(col,1.);
   }`,
  side:T.DoubleSide
 });return mat
}
function solid(k){
 const gem=k==='gem',g=new T.SphereGeometry(1,gem?10:k==='melon'?64:36,gem?6:k==='melon'?44:24),p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=1, theta=Math.atan2(z,x);
  if(k==='apple'||k==='gold'){r=1+.14*y+.024*Math.cos(5*theta)*y*y;y=y*.99-.27*Math.pow(Math.max(0,y),13)+.15*Math.pow(Math.max(0,-y),15)}
  if(k==='orange')y*=.92;
  if(k==='berry'){r=.9+.35*y;y=y*1.16-.17*Math.pow(Math.max(0,y),7)}
  if(k==='melon'||k==='frost')y*=1.12;
  if(k==='pine'||k==='fire'){r=.97+.19*y*y+.026*Math.sin(14*theta+y*22)*Math.cos(y*24-7*theta);y=y*1.32}
  if(k==='kiwi'){y*=1.19;r=.94+.08*y}
  if(k==='banana'){r=.37+.05*Math.cos(5*theta);x+=1.87*y*y-.72;y*=1.43}
  if(gem){r=1.05+.28*y;y*=.98}
  p.setXYZ(i,x*r,y,z*r)
 }
 g.computeVertexNormals();
 return g
}
function sprout(k){
 const out=new T.Group(),apple=['apple','gold','orange','clock'].includes(k),pine=k==='pine'||k==='fire';
 if(apple||pine||k==='berry'){
  if(apple){
   let stem=new T.Mesh(new T.CylinderGeometry(.047,.065,.44,8),new T.MeshBasicMaterial({color:0x684326}));stem.position.y=.943;stem.rotation.z=-.25;out.add(stem)
  }
  const count=apple?1:pine?13:8;
  for(let i=0;i<count;i++){
   let angle=i*2.4,tilt=apple?1.22:pine?.22+i*.072:1.48+.3*Math.sin(i);
   let len=apple?.82:pine?1.31-.043*i:.77;
   const g=new T.PlaneGeometry(1,1,6,10),p=g.attributes.position;
   for(let j=0;j<p.count;j++){
    let t=p.getY(j)+.5,u=p.getX(j);
    let x=u*(pine?.34:apple?.47:.26)*Math.pow(Math.sin(t*Math.PI),.76);
    p.setXYZ(j,x,t*len,Math.abs(x)*.5-(pine?.49:.23)*t*t)
   }g.computeVertexNormals();
   let m=new T.Mesh(g,new T.MeshStandardMaterial({color:pick([0x92cd16,0x669d09,0x3e9504,0x57ac14]),side:T.DoubleSide,roughness:.64}));
   m.position.y=pine?1.01:apple?1.05:.92;m.rotation.order='YXZ';m.rotation.y=angle+1.2;m.rotation.x=tilt;out.add(m)
  }
 }
 return out
}
scene.add(new T.AmbientLight(0xfffbe2,1.26));const sun=new T.DirectionalLight(0xfffccf,3.4);sun.position.set(-4,7,3);scene.add(sun);
function model(k){
 if(library[k])return library[k];
 const skin=makeSkin(k),pulp=makePulp(k),rind=surface(skin,k==='kiwi'||k==='coco'?.22:k==='gold'||k==='gem'?1.65:.7,k==='gem'), flesh=surface(pulp,.43,false,true);
 return library[k]={skin,pulp,rind,flesh,geo:solid(k),top:sprout(k)}
}
// Clip all shell triangles against a plane in model space and close the resulting ring.
// The interpolated normals and UVs on the two pieces meet at the original cut line.
function bisect(geo,normal,offset){
 const {position,normal:ns,uv}=geo.attributes,indices=geo.index.array,
  side=[[],[]],ring=[],cache=new Array(position.count),d=new Float32Array(position.count);
 for(let i=0;i<position.count;i++)d[i]=position.getX(i)*normal.x+position.getY(i)*normal.y+position.getZ(i)*normal.z-offset;
 function vertex(i){return cache[i]||(cache[i]=[position.getX(i),position.getY(i),position.getZ(i),ns.getX(i),ns.getY(i),ns.getZ(i),uv.getX(i),uv.getY(i)])}
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i],b=indices[i+1],c=indices[i+2],s=d[a]>=0?1:0;
  if((d[b]>=0)===!!s&&(d[c]>=0)===!!s){side[s].push(vertex(a),vertex(b),vertex(c));continue}
  let poly=[[],[]];
  for(let j=0;j<3;j++){
   let l=indices[i+j],r=indices[i+(j+1)%3],p=vertex(l),q=vertex(r),up=d[l]>=0;
   poly[+up].push(p);
   if(up!==(d[r]>=0)){
    let t=d[l]/(d[l]-d[r]),v=p.map((x,h)=>x+(q[h]-x)*t);
    poly[0].push(v);poly[1].push(v);ring.push(new V(...v))
   }
  }
  poly.forEach((p,n)=>{for(let j=2;j<p.length;j++)side[n].push(p[0],p[j-1],p[j])})
 }
 const center=new V();ring.forEach(v=>center.add(v));center.divideScalar(ring.length||1);
 const x=new V().crossVectors(normal,Math.abs(normal.y)<.87?new V(0,1,0):new V(1,0,0)).normalize(),y=new V().crossVectors(normal,x);
 for(let p of ring){let q=p.clone().sub(center);p.angle=Math.atan2(q.dot(y),q.dot(x))}
 ring.sort((a,b)=>a.angle-b.angle);
 return side.map((verts,s)=>{
  let g=new T.BufferGeometry(),size=(verts.length+ring.length*3),pos=new Float32Array(size*3),norm=new Float32Array(size*3),uvs=new Float32Array(size*2);
  let j=0;
  for(let v of verts){
   let m=j*3;pos[m]=v[0];pos[m+1]=v[1];pos[m+2]=v[2];norm[m]=v[3];norm[m+1]=v[4];norm[m+2]=v[5];uvs[j*2]=v[6];uvs[j*2+1]=v[7];j++
  }
  const faceN=normal.clone().multiplyScalar(s?-1:1);
  function put(v){v.toArray(pos,3*j);faceN.toArray(norm,3*j);uvs[2*j]=v===center?.5:.5+.499*Math.cos(v.angle);uvs[2*j+1]=v===center?.5:.5+.499*Math.sin(v.angle);j++}
  for(let i=0;i<ring.length;i++){
   put(center);put(ring[(i+s)%ring.length]);put(ring[(i+1-s)%ring.length])
  }
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(norm,3));g.setAttribute('uv',new T.BufferAttribute(uvs,2));
  g.addGroup(0,verts.length,0);g.addGroup(verts.length,j-verts.length,1);return g
 })
}
function attach(f){
 let m=model(f.k);f.obj=new T.Mesh(m.geo,m.rind);f.obj.add(m.top.clone());
 f.obj.rotation.set(range(-.53,.53),range(-2,2),range(-.65,.65));
 f.obj.scale.setScalar(f.r);scene.add(f.obj)
}
function detach(f){
 scene.remove(f.obj);if(f.part)f.obj.geometry.dispose()
}
function separate(f,dx,dy,depth){
 const mass=fruitMass(f.k);
 let m=model(f.k),q=f.obj.quaternion.clone(),worldN=new V(-dy,dx,0),local=worldN.clone().applyQuaternion(q.clone().invert());
 let offset=clamp(depth/f.r,-.56,.56);
 if(f.k==='banana')offset=-.24*local.x;
 const geos=bisect(m.geo,local,offset);
 const topSide=Number(local.y*.96-offset>=0);
 for(let i=0;i<=1;i++){
  const side=2*i-1,obj=new T.Mesh(geos[i],[m.rind,m.flesh]);
  if(i===topSide)obj.add(m.top.clone());
  obj.quaternion.copy(q);obj.scale.setScalar(f.r);scene.add(obj);
  const speed=408*range(.9,1.13)*unit/Math.sqrt(mass);
  const part={obj,k:f.k,r:f.r,player:f.player,part:true,side,angle:Math.atan2(dy,dx),spinAxis:new V(dx,dy,0),
   x:f.x+worldN.x*side*3,y:f.y+worldN.y*side*3,z:f.z+side*3,
   mass,vx:f.vx*.42+worldN.x*side*speed+dx*156*unit/mass,vy:f.vy*.16+worldN.y*side*speed+(145+dy*128)*unit/mass,life:0,twist:range(-1.5,1.5)/mass,boss:f.boss,curve:range(1.04,1.46)};
  pieces.push(part)
 }
 joinFaces(f,pieces.slice(-2));detach(f)
}
function drawScene(){
 for(const list of [fruits,pieces])for(const f of list){
  const v=f.player.viewFX;
  f.obj.position.set(f.x+v.sx,f.y-v.sy,f.z);
  const kick=f.boss&&!f.part?clamp(1-(elapsed-f.lastChop)/.17,0,1):0;
  if(!f.part&&f.boss){
   const charge=steady?0:clamp((f.strikes-6)/3,0,1);
   f.obj.scale.setScalar(f.r*(1-.067*kick*Math.cos(kick*6.283)+charge*.022*Math.sin(f.life*35)));
   f.obj.position.x+=charge*unit*7*Math.sin(f.life*96);
   f.obj.position.y+=charge*unit*5*Math.cos(f.life*83)
  }
  if(f.part&&!f.wedge){
   const obj=f.obj,t=f.age||0;
   obj.matrixAutoUpdate=true;
   f.press=steady||t>.16?0:.17*Math.sin(40*t+.6)*Math.exp(-t*15);
   if(f.press&&renderer){
    // Deform in the cut basis before world translation, preserving the
    // real mesh intersection, the tumbling quaternion and the fruit's stem.
    obj.updateMatrix();obj.matrixAutoUpdate=false;
    const e=obj.matrix.elements,ax=f.spinAxis.x,ay=f.spinAxis.y;
    for(let i=0;i<12;i+=4){
     const x=e[i],y=e[i+1],a=ax*x+ay*y,b=ay*x-ax*y;
     e[i]+=f.press*(.5*a*ax-b*ay);e[i+1]+=f.press*(.5*a*ay+b*ax)
    }
   }
  }
 }
 if(renderer){renderSheets();renderer.render(scene,camera)}
 else drawFlat()
}
// A lightweight fallback for browsers without WebGL 2.
function drawFlat(){
 const g=$('world').getContext('2d');
 g.setTransform($('world').width/W,0,0,$('world').height/H,0,0);g.clearRect(0,0,W,H);
 for(const list of [fruits,pieces])for(let f of list){
  const {skin,pulp}=model(f.k),r=f.obj.scale.x;g.save();g.translate(f.obj.position.x,H-f.obj.position.y);
  if(f.wedge){
   g.rotate(-f.angle+f.life*f.twist);
   const arc=TAU/20;
   g.beginPath();g.moveTo(0,0);g.arc(0,0,r,-arc,arc);g.closePath();g.clip();
   g.drawImage(pulp,-r,-r,2*r,2*r);
   g.beginPath();g.arc(0,0,r*.92,-arc,arc);g.lineWidth=r*.029;g.strokeStyle='#e9f5ab';g.stroke();
   g.restore();continue
  }
  if(f.part){g.rotate(-f.angle+(f.side>0?0:Math.PI)+f.life*f.twist);g.scale(1+.5*f.press,1-f.press)}
  else g.rotate(-f.obj.rotation.z);
  g.save();g.beginPath();g.arc(0,0,r,f.part?Math.PI:0,TAU);g.clip();
  g.drawImage(skin,-r,-r,2*r,2*r);disk(g,0,0,r,gradient(g,-.24*r,-.29*r,r*1.4,'#ffffff50','#00000000','#00000099'));g.restore();
  if(f.part){const h=Math.min(.65,f.life*3.7)*r;g.drawImage(pulp,-r,-h,2*r,2*h)}
  g.restore()
 }
}

// Fruit interiors are built once in texture space. A local generator keeps the
// branching pattern of veins and seeds independent of throw order and scoring.
function fruitDetail(k){
 let seed=61519;
 for(const c of k)seed=(seed*301+c.charCodeAt(0))>>>0;
 return (lo=0,hi=1)=>lo+(hi-lo)*((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
function orchardPulp(k){
 const cold=k==='frost',melon=k==='melon'||cold,kiwi=k==='kiwi',apple=k==='apple'||k==='gold'||k==='clock';
 const pine=k==='pine'||k==='fire',berry=k==='berry',coco=k==='coco';
 const n=melon?1024:640,c=canvas(n),g=c.getContext('2d'),r=fruitDetail(k);
 g.translate(n/2,n/2);g.scale(n/512,n/512);
 const red=melon?cold?'#00788c':'#98031e':'#7b2b0a';
 const rind=catalog[k][4];
 let palette=melon?(cold?['#48f7ff','#20a8f4','#cafef9','#48bdeb','#0b698f']:['#bf091f','#f32134','#ff6966','#f3edb7','#76b23d']):
  apple?['#ffdf9f','#ffe8bd','#ffdf9a','#ffc180',rind]:
  kiwi?['#a2ac30','#a0ca3f','#85ad24','#7b9922','#8e531b']:
  coco?['#210f0e','#180f0c','#e4d9ca','#ffffea','#69361f']:
  pine?['#ffc629','#ffb405','#ffc715','#ffb41b','#84701a']:
  berry?['#ffede0','#ff5550','#ff1727','#db001e','#b52214']:
  ['#ed8a04','#ff9606','#f46200','#ffe8b1','#fa6900'];
 const p=palette;
 let stops=coco?[[0,'#1a0e0b'],[.44,'#2c130d'],[.525,'#6d351f'],[.57,'#150a06'],[.576,'#b89880'],[.645,'#f6e7cf'],[.88,'#fffae8'],[.91,'#c3aa87'],[.94,'#572e1b'],[1,'#311807']]:
   [[0,p[0]],[.31,p[1]],[.68,p[1]],[melon?.796:.826,p[2]],[melon?.901:.89,p[3]],[.946,melon?'#d6e68c':p[3]],[.965,p[4]],[1,melon?'#174511':p[4]]];
 g.fillStyle=gradient(g,0,0,256,...stops);g.fillRect(-256,-256,512,512);
 function arc(x,y,radius,a,b,color,w){
  g.beginPath();g.arc(x,y,radius,a,b);g.strokeStyle=color;g.lineWidth=w;g.stroke()
 }
 function seedAt(x,y,w,h,angle,light=false){
  g.save();g.translate(x,y);g.rotate(angle);
  disk(g,0,h*.06,w*1.6,light?'#fff8b947':'#5d1b1855',h*1.1);
  disk(g,-w*.15,-h*.15,w*1.21,'#ffefa888',h*.95);
  const ink=gradient(g,w*.33,h*.15,h,light?'#fff6d0':'#471e13',light?'#e8c686':'#130807',light?'#d67b43':'#210a0e');
  g.beginPath();g.moveTo(0,-h);g.bezierCurveTo(-w*.64,-h*.33,-w*1.5,h*.86,0,h);g.bezierCurveTo(w*1.49,h*.85,w*.86,-.09*h,0,-h);
  g.fillStyle=ink;g.fill();disk(g,-w*.37,h*.25,w*.14,'#fffada9c',.32*h,.18);
  g.restore()
 }
 // Rounded lobes and tapered radial fibers break up the flat disk.
 if(!coco){
  for(let i=0;i<(melon?1130:520);i++){
   const a=r(0,TAU),rad=r(9,226);
   g.save();g.rotate(a);
   disk(g,0,rad,r(.22,melon?1.5:1.18),i%2?'#fdf3bf25':red+'0f',r(2,melon?14:30),r(-.14,.14));g.restore()
  }
 }
 if(melon){
  for(let arm=0;arm<3;arm++){
   g.save();g.rotate(arm*TAU/3+.17+r(-.09,.09));
   for(let s of [-1,1]){
    g.save();g.scale(s,1);
    for(let j=0;j<23;j++){
     g.beginPath();g.moveTo(0,r(0,76));g.bezierCurveTo(0,159,55+r(-18,19),194,115+r(-12,12),115);
     g.bezierCurveTo(149,62,38,49,43,105+r(-9,11));g.strokeStyle= cold?'#fffcee08':j%3?'#ffe18e09':'#ab002511';g.lineWidth=r(1,8);g.stroke()
    }
    for(let i=0;i<5;i++){
     const a=.41+i*.59+r(-.085,.085),rad=r(27,56);
     seedAt(75+Math.cos(a)*rad,116+Math.sin(a)*rad,r(4.7,7.3),r(8.5,13),1.3-a+r(-.36,.36),i===4||r()<.13)
    }
    g.restore()
   }
   g.restore()
  }
  // A translucent irregular white layer at the rind.
  for(let i=0;i<1150;i++){
   const a=r(0,TAU),rad=r(191,242);
   disk(g,rad*Math.cos(a),rad*Math.sin(a),r(.61,2.28),'#fff5bf27',r(2,12),a-.5*Math.PI+r(-.2,.2))
  }
 }else if(k==='orange'){
  const count=10;
  for(let j=0;j<count;j++){
   const start=j*TAU/count,da=TAU/count;
   g.save();g.rotate(start);
   g.beginPath();g.moveTo(0,0);g.lineTo(221,0);g.arc(0,0,221,0,da);g.closePath();
   g.fillStyle=j%2?'#ff9b00':'#fd7804';g.fill();g.save();g.clip();
   for(let i=0;i<230;i++){
    const a=r(.007,da-.007),length=r(5,17),wide=r(1.6,4.2),dist=213*Math.sqrt(r());
    g.save();g.rotate(a);g.translate(dist,0);g.rotate(r(-.34,.34));
    disk(g,0,0,length,'#ba330068',wide*1.22);
    disk(g,-.22,-.3,length*.98,['#ffcc20','#ff9d00','#ffb912','#ff8615','#ffce35'][i%5],wide);
    disk(g,1,-.48*wide,length*.7,'#fff9b488',wide*.24);
    disk(g,length*.65,-.26*wide,1,'#fffaf2de',.54);g.restore()
   }
   g.restore();
   g.beginPath();g.moveTo(0,-5);g.quadraticCurveTo(103,-5,228,-1);
   g.quadraticCurveTo(111,1,0,8);g.fillStyle='#fff0bd';g.fill();
   arc(0,0,219,.008,da,'#fff0c7',r(6,12));g.restore()
  }
  disk(g,0,0,22,'#ffefb5',25);disk(g,1,-3,11,'#d47c08',12);
  for(let i=0;i<5;i++){g.rotate(TAU/5);disk(g,0,13,4,'#fff9c8',9)}
 }else if(apple){
  for(let i=0;i<5;i++){
   g.rotate(TAU/5);
   disk(g,0,34,21,'#d28a383d',47);
   disk(g,0,35,19,'#fff6dbbb',40);
   disk(g,0,43,12.1,'#b071398f',22);
   if(i!==1)seedAt(1,43,8.5,17,r(-.14,.19));
   g.beginPath();g.moveTo(-4,18);g.quadraticCurveTo(-43,70,-21,r(105,150));g.strokeStyle='#bd844e50';g.lineWidth=1.55;g.stroke()
  }
  disk(g,0,0,11,'#c18f4b77',10)
 }else if(kiwi){
  for(let i=0;i<69;i++){
   g.rotate(TAU/69);
   disk(g,0,126,3.3,'#ecfd8769',64,r(-.063,.063));
   if(i%4!==1)seedAt(0,r(74,122),4.1,8.5,r(-.17,.17))
  }
  disk(g,0,0,58,gradient(g,0,0,75,'#ffffe3','#f7f7b2','#fff4a900'),76)
 }else if(coco){
  arc(0,0,142,2.3,4.76,'#ffebd771',5);arc(0,0,135,2.7,4.46,'#f2d4a82b',12);
  for(let i=0;i<510;i++){
   const a=r(0,TAU),d=r(153,239);
   disk(g,d*Math.cos(a),d*Math.sin(a),r(.51,2),'#a4673739',r(2,11),a-1.57)
  }
 }else if(pine){
  for(let j=0;j<22;j++){
   g.rotate(TAU/22);disk(g,0,200,9,'#aa4e0038',18);disk(g,0,205,4,'#db740056',10);
   disk(g,0,127,6,'#ffe78f47',77)
  }
  disk(g,0,0,54,gradient(g,0,0,54,'#ffe47f','#ffda5a','#ffa108'),55);
 }else if(berry){
  for(let j=0;j<41;j++){g.rotate(TAU/41);disk(g,0,107,3.5,'#ffe6ac53',62)}
  disk(g,0,0,37,'#ffefd799',77)
 }
 // Broken glints, not a uniform clear coat.
 for(let i=0;i<(melon?5500:1670);i++){
  const a=r(0,TAU),d=Math.sqrt(r(coco?.33:0,1))*227;
  disk(g,Math.cos(a)*d,Math.sin(a)*d,r(.27,1.36),i%5?'#ffffff35':'#4d211521',r(.32,2.9),r(-1.8,2))
 }
 for(let j=0;j<80;j++){
  const a=r(0,TAU),rad=r(coco?152:8,206),x=rad*Math.cos(a),y=rad*Math.sin(a);
  for(let i=0;i<r(4,11);i++)disk(g,x+r(-6,6),y+r(-4,4),r(.28,1.62),'#fffef5b8',r(.2,1.01),r(-.65,.17))
 }
 return c
}
function pineappleScales(g,fire,w,h){
 const r=fruitDetail('bracts');
 for(let j=0;j<=16;j++)for(let i=0;i<=12;i++){
  const x=i*64+(j%2)*32-32,y=j*24;
  g.save();g.translate(x,y);g.rotate(.033*Math.sin(i*5.7+j*4));
  g.fillStyle=gradient(g,1,-8,35,fire?'#ffe553':'#ffe77a',fire?'#ff6502':'#e29a0b',fire?'#ae1805':'#667016','#394300');
  g.beginPath();g.moveTo(0,-25);g.quadraticCurveTo(20,-14,32,0);g.lineTo(8,20);g.quadraticCurveTo(0,27,-9,18);g.lineTo(-32,0);g.closePath();g.fill();
  for(let l=0;l<22;l++){
   g.beginPath();g.moveTo(r(-5,5),-3);g.lineTo(r(-22,22),r(-16,17));g.lineWidth=r(.5,1.75);
   g.strokeStyle=l%3?'#fff1a044':'#8c4c0b63';g.stroke()
  }
  g.beginPath();g.moveTo(-18,6);g.quadraticCurveTo(-8,-13,17,-1);g.lineTo(-1,14);g.closePath();
  g.fillStyle=gradient(g,-4,-5,19,'#aa4f04','#eaaa16','#654306');g.fill();
  disk(g,0,r(-2,3),r(3,8),'#592a13bf',r(3,5),-.44);
  g.beginPath();g.moveTo(-9,3);g.quadraticCurveTo(0,-4,7,0);g.lineTo(3,-15);g.closePath();g.fillStyle=fire?'#fff163':'#fff0aa';g.fill();g.restore()
 }
}

// Real fruit transients sit in front of the score accents. Separate lane buses
// keep a finishing hit or a dense swipe on one side from muting the other player.
const sound=(()=>{
 const bank={"apple":[[0.08,0.365],[0.525,0.365],[0.97,0.365]],"orange":[[1.415,0.47],[1.965,0.47],[2.515,0.47]],"berry":[[3.065,0.35],[3.495,0.35]],"kiwi":[[3.925,0.388],[4.393,0.388]],"pine":[[4.861,0.412],[5.353,0.412]],"coco":[[5.845,0.535],[6.46,0.535],[7.075,0.535]],"melon":[[7.69,0.635],[8.405,0.635],[9.12,0.635]],"chop":[[9.835,0.31],[10.225,0.31],[10.615,0.31],[11.005,0.31]],"swipe":[[11.395,0.205],[11.68,0.205]],"edge":[[11.965,0.31],[12.355,0.31]],"roar":[[12.745,0.425],[13.25,0.425]],"arc":[[13.755,0.65],[14.485,0.65]],"smash":[[15.215,1.37]]},fx={},lastTake={};
 let ac,bus,enabled=true,seed=9186,sfxLoading=null;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const lanes=[0,1].map(()=>({last:-1,slot:-1,wind:-1,quiet:-1}));
 const laneFor=pan=>lanes[mode==='duel'&&pan>0?1:0];
 function prefetch(){
  if(!sfxLoading){
   const urls=assetUrls('assets/sfx.mp3');let i=0;
   const next=()=>fetch(urls[i++]).then(r=>{if(!r.ok)throw Error('sfx '+r.status);return r.arrayBuffer()}).catch(err=>i<urls.length?next():Promise.reject(err));
   sfxLoading=next().catch(err=>{sfxLoading=null;throw err})
  }
  return sfxLoading
 }
 function decodeAudio(){
  if(!ac||!enabled)return;
  prefetch().then(buf=>new Promise((res,rej)=>ac.decodeAudioData(buf,res,rej))).then(buf=>{
   if(!ac||!enabled)return;
   for(const k in bank){
    fx[k]=bank[k].map(([at,dur])=>{
     const start=Math.max(0,Math.floor((at-.035)*buf.sampleRate)),end=Math.min(buf.length,Math.floor((at+dur+.02)*buf.sampleRate));
     const n=Math.max(1,end-start),b=ac.createBuffer(2,n,buf.sampleRate);
     for(let ch=0;ch<2;ch++)b.getChannelData(ch).set(buf.getChannelData(ch).subarray(start,start+n));
     return b
    })
   }
  }).catch(()=>{})
 }
 function init(){
  if(!enabled)return;
  try{
   if(!ac){
    ac=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
    bus=ac.createGain();
    const guard=ac.createWaveShaper(),curve=new Float32Array(4097);
    // Preserve the level differences between a clean single and the eighth
    // contact. Only round off the highest peaks, without compressor pumping.
    for(let j=0;j<curve.length;j++){
     const a=(j/2048-1)*2.6,x=Math.abs(a);
     curve[j]=Math.sign(a)*(x<.53?x:.53+.378*Math.tanh((x-.53)/.378))
    }
    guard.curve=curve;
    for(let l of lanes){l.channel=ac.createGain();l.channel.connect(bus)}
    bus.gain.value=1/2.6;bus.connect(guard);guard.connect(ac.destination);
    decodeAudio()
   }
   if(ac.state==='suspended')ac.resume().catch(()=>{})
  }catch{enabled=false}
 }
 function route(node,gain,pan){
  const dest=laneFor(pan).channel;
  node.connect(gain);
  if(pan&&ac.createStereoPanner){const s=ac.createStereoPanner();s.pan.value=clamp(pan,-1,1);gain.connect(s);s.connect(dest)}
  else gain.connect(dest)
 }
 function play(k,g,pan,pitch=1,delay=0){
  if(!enabled||!ac)return;
  const list=fx[k];if(!list||!list.length)return;
  const source=ac.createBufferSource(),gain=ac.createGain();
  const take=lastTake[k]===undefined?Math.floor(rand()*list.length):(lastTake[k]+1+Math.floor(rand()*(list.length-1)))%list.length;
  lastTake[k]=take;source.buffer=list[take];source.playbackRate.value=pitch*(.966+.068*rand());
  gain.gain.value=g;route(source,gain,pan);
  const t=ac.currentTime+delay;source.start(t);source.stop(t+source.buffer.duration/source.playbackRate.value+.01)
 }
 function note(f,delay=0,amp=.095,dur=.24,pan=0){
  if(!enabled||!ac)return;
  const at=ac.currentTime+delay;
  for(let i of [1,2.009]){
   const o=ac.createOscillator(),v=ac.createGain();
   o.frequency.setValueAtTime(f*i*1.012,at);o.frequency.exponentialRampToValueAtTime(f*i,at+.014);
   v.gain.setValueAtTime(0,at);v.gain.linearRampToValueAtTime(amp*(i===1?1:.22),at+.003);v.gain.exponentialRampToValueAtTime(.0001,at+dur);
   route(o,v,pan);o.start(at);o.stop(at+dur+.02)
  }
 }
 function hit(k,n,pan,power){
  if(!enabled||!ac)return;
  const now=ac.currentTime,l=laneFor(pan),gap=now-l.last;
  const key=({frost:'melon',fire:'pine',gold:'apple',banana:'kiwi',clock:'apple',prism:'orange',gem:'coco'})[k]||k;
  // Fan out simultaneous cracks within a very short window. The blade and
  // the leading fruit always respond on the current audio quantum.
  const dt=gap>.09||n===1?0:clamp(l.slot+.022-now,0,.071);
  l.slot=now+dt;l.last=now;
  const trim=gap<.012?.53:gap<.058?.72:1.29;
  const level=(.66+.12*power)*trim*(n>=5?1.12:1);
  play(key,level,pan,1+Math.min(n-1,7)*.021,dt);
  if(n===3||n===5||n===8){
   const rise=n===3?659:n===5?880:1318;
   play('edge',n===3?.27:.39,pan,n===3?1.12:.86,dt+.01);
   if(n>=5)play(n===8?'arc':'roar',n===8?.83:.64,pan*.67,n===8?.91:1.12,dt+.008);
   note(rise,dt+.056,n===8?.139:.086,.26,pan*.8);
   if(n===8){note(988,dt+.106,.102,.34,pan*.75);note(1976,dt+.158,.083,.33,pan*.72)}
  }else if(catalog[k][5])note(784,dt+.053,.079,.25,pan);
  else if(n>1&&n<8)note(392*2**([0,0,3,5,7,10,12,15][n]/12),dt+.024,.053,.14,pan)
 }
 function chop(n,pan){
  play('chop',.86+.015*n,pan,.86+.029*n);
  note(246*2**(n/6),.041,.063+.005*n,.166,pan);
  if(n>=7){play('edge',.15+(n-7)*.092,pan,.76+(n-7)*.19);play('roar',.27+(n-7)*.069,pan,1.05)}
 }
 function chord(seq=[392,523,784]){seq.forEach((f,i)=>note(f,i*.061,.092,.34))}
 function pierce(pan){
  if(!enabled||!ac)return;
  const t=ac.currentTime,l=laneFor(pan),v=l.channel.gain;
  l.quiet=t+.24;play('edge',.77,pan,1.41);
  v.cancelScheduledValues(t);v.setValueAtTime(1,t);v.setValueAtTime(1,t+.019);
  v.linearRampToValueAtTime(.028,t+.036);
  v.setValueAtTime(.028,t+.087);v.linearRampToValueAtTime(1,t+.101)
 }
 function finish(pan){
  play('smash',.98,pan);
  [330,494,659,988].forEach((f,i)=>note(f,.22+.075*i,.107,.51,pan))
 }
 function whoosh(speed,pan,fire){
  if(!enabled||!ac||speed<640)return;
  const t=ac.currentTime,l=laneFor(pan);
  if(t-l.wind<.145||t<l.quiet)return;
  l.wind=t;
  const v=clamp(speed/4400,.24,1);
  play('swipe',v*.47,pan,.8+.43*v);
  if(fire)play('roar',v*.24,pan,1.37)
 }
 function set(value){
  enabled=value;
  if(bus)bus.gain.setTargetAtTime(enabled?1/2.6:0,ac.currentTime,.008);
  if(enabled){init();note(740)}
 }
 return {init,hit,pierce,whoosh,chord,note,chop,finish,set,prefetch,get on(){return enabled}}
})();

const g=$('fx').getContext('2d'),dustCtx=$('dust').getContext('2d');
const drops=[],chips=[],scores=[],slashes=[],stains=[],banners=[],lights=[],sprites={};
function clearFX(){for(let arr of [threads,sheets,drops,chips,scores,slashes,stains,banners,lights])arr.length=0}
function bubble(color){
 if(sprites[color])return sprites[color];
 const c=canvas(48),x=c.getContext('2d');
 disk(x,24,24,23,color);
 disk(x,24,24,23,gradient(x,22,20,27,'#fff2','#11000011','#26010e99','#fff9'));
 disk(x,16,10,7,'#ffffffdf',3.2,-.46);disk(x,31,36,8,'#ffffff61',3,-.6);return sprites[color]=c
}
function halo(color){
 let key='h'+color;if(sprites[key])return sprites[key];
 const c=canvas(192),x=c.getContext('2d');disk(x,96,96,96,gradient(x,96,96,96,color+'e8',color+'49',color+'00'));return sprites[key]=c
}
function glow(color,x,y,r,a=1){
 g.globalAlpha=a;g.drawImage(halo(color),x-r,y-r,r*2,r*2);g.globalAlpha=1
}
function popup(x,y,msg,c,q){scores.push({x,y:H-y,c,q,msg,t:0,life:.63})}
function notice(p,msg,c){
 const l=lane(p.index);
 const last=banners.findIndex(b=>b.index===p.index&&!b.combo);
 if(last>=0)banners.splice(last,1);
 banners.push({index:p.index,x:l.mid,y:H*.194,msg,c,t:0,life:1.22})
}
function callCombo(p,n,points){
 let old=banners.findIndex(b=>b.index===p.index&&b.combo);
 if(old>=0)banners.splice(old,1);
 const l=lane(p.index),msg=n+' 连切  ×'+mult(n);
 banners.push({index:p.index,x:l.mid,y:H*.804,msg,c:n>=5?'#ffdc42':'#dbff4e',combo:true,n,points,t:0,life:.85})
}
function label(x,y,text,c,size,slant=-.12){
 g.save();g.translate(x,y);g.transform(1,0,slant,1,0,0);
 g.textAlign='center';g.textBaseline='middle';
 g.font='1000 '+size+'px "Arial Black","PingFang SC","Microsoft YaHei",sans-serif';
 g.lineJoin='round';g.strokeStyle='#050d15c9';g.lineWidth=size*.125;g.strokeText(text,0,size*.043);
 g.fillStyle=c;g.fillText(text,0,0);g.restore()
}
function splatter(f,dx,dy,power,depth=0,tap=false){
 const p=f.player,r=f.r,k=f.k,c=catalog[k][3],boss=f.boss&&!tap;
 let d=clamp(depth,-.65*r,.65*r);
 const x=f.x-dy*d,y=H-f.y-dx*d;
 const a=Math.atan2(-dy,dx),q=tap?.65:boss?2.45:k==='melon'||k==='frost'?1.32:k==='coco'?1.1:1;
 const factor=clamp(power,.86,1.45)*unit*(tap?.78:1);
 const hero=boss||(!tap&&(p.combo===5||p.combo===8));
 const level=tierFor(f.boss?f.strikes:p.combo),edge=edges[heat(p)?4:level];
 lights.push({p,x,y,level,edge,r:tap?r*.64:r,c,a,q,t:0,life:boss?.61:hero?.4:tap?.19:.29,boss,hero,tap});
 juice(f,x,H-y,a,power,tap);
 const sparse=drops.length>530;
 const amount=Math.floor((sparse?18:36)*q*(boss?1.39:1));
 for(let i=0;i<amount;i++){
  const angle=a+(i%3===1?Math.PI:0)+(i%4===3?range(-3.14,3.14):range(-1.03,1.03));
  const v=range(240,1370)*factor*q**.55,near=Math.random()>.89;
  const rad=range(.7,5.4)*unit*q**.44*(near?2:1),off=Math.random()*r*(tap?.18:.42);
  const seed=(k==='melon'||k==='kiwi')&&i%7===0;
  drops.push({p,near:near&&!seed,ox:x,oy:y,x:x+off*Math.cos(angle),y:y+off*Math.sin(angle),vx:Math.cos(angle)*v,vy:Math.sin(angle)*v-157*unit,
   t:0,life:range(.33,.82)*(boss?1.26:1),r:seed?7.8*unit:rad,c:seed?'#190805':i%11===2?'#ffe8b5':c,seed})
 }
 if(drops.length>780)drops.splice(0,drops.length-780);
 for(let i=0;i<Math.round((boss?14:4)*q);i++){
  let angle=range(0,TAU),v=range(320,880)*factor*q**.52;
  chips.push({p,ox:x,oy:y,near:!tap&&i===0&&k!=='coco',x,y,t:0,c,k,r:range(4,14)*unit*q**.67,vx:Math.cos(angle)*v,vy:Math.sin(angle)*v-110*unit,
   tilt:range(-16,16),phase:angle,life:range(.45,.74)*(boss?1.51:1)})
 }
 if(!steady&&!tap&&k!=='coco')for(let i=0;i<(boss?12:2);i++){
  let angle=range(0,TAU),d=range(1.84,4.07)*r;
  stains.push({p,wait:.098+.13*noiseAt(d),bend:Math.sin(angle*7)*12*unit,x:x+Math.cos(angle)*d,y:y+Math.sin(angle)*d,r:range(.115,.255)*Math.min(140*unit,r),c,t:0,life:range(1.12,1.86),h:range(58,188)*unit,a:range(.38,.66)})
 }
}
function updateFX(dt){
 if(stains.length>35)stains.splice(0,stains.length-35);
 updateSheets(dt);
 advanceTrails(dt);
 for(const arr of [threads,drops,chips,scores,stains,banners,lights]){
  for(let i=arr.length-1;i>=0;i--){
   const f=arr[i],fall=arr===drops||arr===chips;
   const step=dt*(fall&&f.p.slow>0?.48:1);f.t+=step;
   if(f.t>=f.life){arr.splice(i,1);continue}
   if(fall){
    const drag=arr===chips?1.24:2.44;
    f.x+=f.vx*step;f.y+=f.vy*step;f.vy+=step*(arr===chips?1590:1240)*unit;
    f.vx*=Math.exp(-drag*step);f.vy*=Math.exp(-.6*drag*step)
   }
  }
 }
}
function flashRay(x,y,len,width,angle,c){
 g.save();g.translate(x,y);g.rotate(angle);g.fillStyle=c;
 g.beginPath();g.moveTo(-len*.52,0);g.quadraticCurveTo(0,-width,len,0);g.quadraticCurveTo(0,width,-len*.52,0);g.fill();g.restore()
}
function flare(f){
 let t=f.t/f.life,a=1-t,r=f.r,p=f.p,sx=p.viewFX.sx,sy=p.viewFX.sy;
 const blade=f.boss?'#ffbc18':f.edge.rim;
 g.save();g.translate(f.x+sx,f.y+sy);g.rotate(f.a);
 const glowWidth=f.tap?1.24:f.hero?2.2:1.75;
 if(!steady){
  glow(f.c,0,0,r*(1.45+t*1.92),.46*a*a);
  let radius=r*(.21+2.19*(1-(1-t)**2.5));
  g.lineWidth=unit*(f.hero?6:3.6)*a;g.strokeStyle=f.hero?'#ffd888':f.c;
  g.globalAlpha=(f.boss?.42:f.tap?.27:0)*a*a;
  if(f.boss||f.tap)for(let sign of [1,-1]){
   g.beginPath();g.ellipse(0,0,radius,radius*.85,0,sign*1.57-.86,sign*1.57+.86);g.stroke()
  }
 }
 if(t<.62){
  const fade=(1-t/.62)**1.2;
  g.save();g.scale(1,.142);
  glow(blade,0,0,r*(glowWidth+1.4*t),fade*.78);g.restore();
  g.globalAlpha=fade;
  flashRay(-r*.23,0,r*(glowWidth+t*3.5),r*.15*fade,0,'#fffce1');
  flashRay(0,0,r*(.9+t)*fade,r*.065,1.02,'#fffbe4');
  flashRay(0,0,r*.63*fade,r*.066,-.91,'white');
 }
 if(!steady){
  const count=f.hero?17:7;
  for(let i=0;i<count;i++){
   let ang=i*2.39996+f.x*.11,dist=r*(.33+(1-a**2)*(.87+(i*139%17)/6));
   g.globalAlpha=a*(i%3?.77:.95);
   flashRay(Math.cos(ang)*dist,Math.sin(ang)*dist*.82,r*(.18+.027*(i%9))*a,(2.2+3*(i%3))*unit*a,ang,i%4===0?'#fff9d9':i%3?f.c:blade)
  }
 }
 if(!steady)impactFlash(f,t,blade);
 g.restore()
}
function shard(f){
 const t=f.t/f.life,s=f.r*Math.min(1,3*(1-t));
 g.save();g.translate(f.x,f.y);g.rotate(f.phase+f.t*f.tilt);g.scale(s,s*(.48+.33*Math.cos(f.tilt*f.t)));
 g.beginPath();g.moveTo(-1,.1);g.lineTo(-.26,-.91);g.lineTo(1,-.62);g.lineTo(.86,.4);g.lineTo(.09,.88);g.fillStyle=f.c;g.fill();
 g.beginPath();g.moveTo(-1,.1);g.lineTo(.86,.4);g.lineTo(.09,.88);g.fillStyle='#32000988';g.fill();
 g.beginPath();g.moveTo(-1,.1);g.lineTo(-.26,-.91);g.lineTo(.94,-.6);g.lineTo(-.1,-.36);g.fillStyle='#ffffdfaa';g.fill();g.restore()
}
function drawBadge(f){
 const t=f.t/f.life,fade=clamp((1-t)*4,0,1),large=f.n>=5;
 const color=f.combo&&f.n>=3?edges[tierFor(f.n)].shade:f.c;
 const l=lane(f.index),factor=Math.min(unit,l.width/635);
 const q=factor*(steady?1:1+.21*Math.sin(Math.PI*clamp(t*5.6)));
 g.save();g.translate(f.x,f.y-19*t);g.scale(q,q);g.rotate(-.044);
 g.globalAlpha=fade;
 if(!f.combo){label(0,0,f.msg,f.c,40);g.restore();return}
 const width=large?340:f.n===2?324:275;
 g.save();g.transform(1,0,-.19,1,0,0);
 g.fillStyle='#05090ee6';g.beginPath();g.moveTo(-width*.5,-38);g.lineTo(width*.49,-44);g.lineTo(width*.43,26);g.lineTo(-width*.45,33);g.fill();
 g.fillStyle=color;
 for(let s of [-1,1]){
  g.beginPath();g.moveTo(s*width*.45,-12);g.lineTo(s*width*.75,-18);g.lineTo(s*width*.47,-5);g.fill();
  g.beginPath();g.moveTo(s*width*.45,3);g.lineTo(s*width*.68,6);g.lineTo(s*width*.46,10);g.fill()
 }
 g.restore();
 label(-width*.27,-5,String(f.n),'#fff',large?79:67,-.19);
 label(f.n===2?-7:5,-4,'连切',color,large?49:44);
 label(width*(f.n===2?.278:.307),-2,'×'+mult(f.n),'#fff',large?51:f.n===2?37:42,-.16);
 if(f.n>=3)label(0,58,(f.n>=8?'一刀封神':f.n>=6?'无敌':large?'疯狂':f.n===4?'完美':'漂亮')+'   +'+stamp(f.points),color,31);
 g.restore()
}
function drawFX(){
 const w=g.canvas.width,h=g.canvas.height;
 g.setTransform(w/W,0,0,h/H,0,0);g.clearRect(0,0,W,H);
 const hot=players.some(p=>p.buff.rage>0);
 for(let i=0;i<98;i++){
  const x=(Math.sin(i*19.13)*.5+.5)*W,y=(Math.cos(i*7.64)*.47+.53)*H,size=(1+Math.cos(i*19.3))**2;
  g.globalAlpha=(.34+.18*Math.cos(i*1.71+elapsed*1.2))*(hot?1:.55);
  disk(g,x,(y+H*3-(elapsed*(hot?112:12)*(.65+.25*Math.cos(i)))%H)%H,.39+size*.71,hot?'#ffe878':'#b3ffe4')
 }
 g.globalAlpha=1;
 for(let p of players)pressure(p);
 if(!renderer)flatJuice();
 drawThreads();
 for(let f of stains)glassDrop(f);
 g.globalAlpha=1;
 for(let f of fruits){
  const {k,r}=f,x=f.obj.position.x,y=H-f.obj.position.y;
  if(f.boss){bossMarks(f,x,y);continue}
  if(!catalog[k][5])continue;
  const c=catalog[k][3];
  g.save();g.translate(x,y);g.rotate(elapsed*1.34);
  g.strokeStyle=c;g.lineWidth=3*unit;g.globalAlpha=.84;
  g.setLineDash([r*.78,r*.17,r*.1,r*.19]);g.beginPath();g.arc(0,0,r*1.29,0,TAU);g.stroke();
  g.globalCompositeOperation='lighter';
  for(let i=0;i<6;i++){g.rotate(TAU/6);glow(c,r*1.32,0,r*.47,.56);disk(g,r*1.32,0,3*unit,'white')}
  g.restore();label(x,y-r*(k==='fire'?1.85:1.45),catalog[k][5],c,29*unit)
 }
 for(let f of chips){if(f.near&&!steady)nearPass(f,f.t/f.life,f.r,true);else shard(f)}
 for(let f of drops){
  const t=f.t/f.life,z=1-t,r=f.r*clamp(z*2.6,0,1);
  if(r<.37)continue;
  if(r<2.1){g.fillStyle=f.c;g.fillRect(f.x,f.y,r*1.8,r*1.8);continue}
  if(f.near&&!steady){nearPass(f,t,r);continue}
  const stretch=f.seed?1.77:1+.00146*Math.hypot(f.vx,f.vy)*z;
  g.save();g.translate(f.x,f.y);g.rotate(Math.atan2(f.vy,f.vx)+(f.seed?f.t*14:0));g.drawImage(bubble(f.c),-r*stretch,-r,r*2*stretch,r*2);g.restore()
 }
 g.globalCompositeOperation='lighter';
 for(let f of lights)flare(f);
 for(let s of slashes)bladeRibbon(s);
 for(let p of players)showBreaker(p);
 g.globalCompositeOperation='source-over';
 for(let f of scores){
  const t=f.t/f.life;g.globalAlpha=clamp((1-t)*3.3,0,1);
  label(f.x,f.y-150*unit*(1-(1-t)**3),f.msg,f.c,42*f.q*unit*(1+.37*Math.sin(Math.min(1,t*5)*Math.PI)))
 }
 g.globalAlpha=1;
 for(let f of banners)drawBadge(f);
 if(state==='play'&&elapsed<3.4&&!players.some(p=>p.count)){
  g.globalAlpha=clamp(3.4-elapsed,0,1);
  for(let p of players){
   const l=lane(p.index);label(l.mid,H*.799,mode==='duel'?(p.index?'右侧滑动切开':'左侧滑动切开'):'划过水果，一刀多切得高分', '#e6efd9',30*unit,0)
  }g.globalAlpha=1
 }
}
// A compact star at the point of contact; heavy cuts send two waves outward.
function impactFlash(f,t,blade){
 const r=f.r;
 if(t<.47){
  const k=1-t/.47,b=r*(f.boss?1.95:f.hero?1.63:1.17);
  g.globalAlpha=k*.92;
  for(let i=0;i<4;i++){
   const l=b*[1.73,.34,1.14,.39][i]*(.51+.49*k),w=r*(i%2?.061:.118)*k;
   g.rotate(i?.7854:.04);
   g.beginPath();g.moveTo(-l,0);g.quadraticCurveTo(-w,-w,0,-w);
   g.quadraticCurveTo(w,-w,l,0);g.quadraticCurveTo(w,w,0,w);
   g.quadraticCurveTo(-w,w,-l,0);g.fillStyle=i%2?blade:'#fffef6';g.fill()
  }
 }
 if(!f.hero||!f.boss&&f.level<3)return;
 g.setTransform(g.canvas.width/W,0,0,g.canvas.height/H,0,0);
 g.translate(f.x+f.p.viewFX.sx,f.y+f.p.viewFX.sy);g.rotate(f.a*.17);g.scale(1,.46);
 const a=clamp(t*1.16,0,1);if(a>0&&a<1){
  const radius=r*(.36+(f.boss?4.14:3.41)*(1-(1-a)**2));
  for(let sign of [0,1]){
   const angle=sign*Math.PI+.13;
   g.globalAlpha=.67*(1-a)**2;
   g.beginPath();g.arc(0,0,radius,angle-.98,angle+.98);
   g.arc(0,0,Math.max(0,radius-13*(1-a)*unit),angle+.98,angle-.98,true);
   g.fillStyle=blade;g.fill();
   g.beginPath();g.arc(0,0,radius,angle-.75,angle+.75);
   g.lineWidth=2.5*unit;g.strokeStyle='#ffffff';g.stroke()
  }
 }
}

// Stretch liquid between actual cut faces and retract each end when it breaks.
const threads=[];
function joinFaces(f,parts){
 if(steady||['coco','gem','clock','gold'].includes(f.k))return;
 const u=noiseAt(f.x+f.y*3.04),v=noiseAt(f.y+f.x*7.9);
 const thick=['melon','orange','frost','berry'].includes(f.k);
 const geom=parts[0].obj.geometry,{start,count}=geom.groups[1];
 if(!count)return;
 const pos=geom.attributes.position,mid=new V().fromBufferAttribute(pos,start);
 const back=new V(0,0,-1).applyQuaternion(f.obj.quaternion.clone().invert());
 const side=parts[0].spinAxis.clone().applyQuaternion(f.obj.quaternion.clone().invert());
 for(let i=0;i<(thick?3:1);i++){
  const off=[.38+.29*u,-.41-.24*v,(v-.5)*.57][i];
  const direction=side.clone().multiplyScalar(off).addScaledVector(back,Math.sqrt(1-off*off));
  let best=-2;
  const anchor=new V(),candidate=new V();
  for(let j=start+1;j<start+count;j+=3){
   candidate.fromBufferAttribute(pos,j).sub(mid).normalize();
   const score=candidate.dot(direction);
   if(score>best){best=score;anchor.fromBufferAttribute(pos,j)}
  }
  anchor.lerp(mid,.085);
  const anchors=parts.map(h=>({h,anchor,pt:new V()}));
  threads.push({p:f.player,c:catalog[f.k][3],anchors,off,t:0,r:f.r*(.025+.034*u)*(i===2?.66:1),
   split:(thick?.223:.144)+.048*v+.027*i,bend:(.5-u)*f.r*.42,life:.445,drift:8+23*v})
 }
 if(threads.length>42)threads.splice(0,threads.length-42)
}
function drawThreads(){
 if(steady)return;
 for(let s of threads){
  const age=s.t,twist=clamp((age-s.split)/.087,0,1);
  if(twist>=1||age<.012)continue;
  const [a,b]=s.anchors;
  for(let v of s.anchors){
   if(renderer)v.pt.copy(v.anchor).applyMatrix4(v.h.obj.matrixWorld);
   else v.pt.copy(v.h.obj.position).addScaledVector(v.h.spinAxis,s.off*v.h.r);
  }
  const x=a.pt.x,y=H-a.pt.y,dx=b.pt.x-x,dy=H-b.pt.y-y,d=Math.hypot(dx,dy);
  if(dx*a.h.spinAxis.y+dy*a.h.spinAxis.x>=0||d<3*unit||d>5.5*a.h.r)continue;
  const nx=-dy/d,ny=dx/d;
  function point(t){const q=Math.sin(t*Math.PI);return [x+t*dx+nx*q*s.bend,y+t*dy+ny*q*s.bend+s.drift*q*(age/s.split)**2]}
  const width=s.r*(1-.52*clamp(age/s.split,0,1));
  g.save();g.globalAlpha=.82*(1-twist**3);g.lineCap='round';
  for(let end of [0,1]){
   let last=point(end);
   for(let j=1;j<=8;j++){
    const t=(j/16)*(1-twist*twist),now=point(end?1-t:t);
    const w=width*(.46+3.35*(1-t*2)**3);
    g.beginPath();g.moveTo(...last);g.lineTo(...now);g.lineWidth=w;g.strokeStyle=s.c;g.stroke();
    g.beginPath();g.moveTo(last[0]+nx*w*.22,last[1]+ny*w*.22);g.lineTo(now[0]+nx*w*.22,now[1]+ny*w*.22);
    g.lineWidth=w*.18;g.strokeStyle='#fff9d894';g.stroke();last=now
   }
   if(twist){
    const r=width*(.54+1.34*Math.sin(Math.PI*twist));
    g.drawImage(bubble(s.c),last[0]-r,last[1]-r,r*2,r*2)
   }
  }
  g.restore()
 }
}
// Depth sprites are blurred once into small offscreen canvases. No full-viewport blur.
function passingSprite(color,k,soft){
 const key='depth'+(k||color)+soft;
 if(sprites[key])return sprites[key];
 const c=canvas(104),ctx=c.getContext('2d');
 if(k){
  ctx.translate(52,52);
  ctx.beginPath();ctx.moveTo(-34,-7);ctx.quadraticCurveTo(-23,-30,4,-31);
  ctx.lineTo(37,-11);ctx.lineTo(17,30);ctx.lineTo(-23,22);ctx.closePath();ctx.clip();
  ctx.fillStyle=color;ctx.fillRect(-45,-45,90,90);
  ctx.drawImage(model(k).pulp,-73,-76,161,161);
  ctx.beginPath();ctx.moveTo(-34,-7);ctx.lineTo(37,-11);ctx.lineTo(17,30);ctx.lineTo(-23,22);ctx.fillStyle='#57070b62';ctx.fill();
  disk(ctx,-11,-17,13,'#fff9e581',3,-.23)
 }else ctx.drawImage(bubble(color),16,16,72,72);
 if(!soft)return sprites[key]=c;
 const result=canvas(104),g2=result.getContext('2d');
 if('filter' in g2){g2.filter='blur(6px)';g2.drawImage(c,0,0)}
 else{g2.globalAlpha=.16;for(let i=0;i<9;i++)g2.drawImage(c,7*Math.sin(i*2),7*Math.cos(i*2))}
 return sprites[key]=result
}
function nearPass(f,t,r,fragment=false){
 const depth=1/(1-.91*t),x=f.ox+(f.x-f.ox)*depth,y=f.oy+(f.y-f.oy)*depth;
 const radius=r*depth*(fragment?1.64:1.72),blur=clamp((depth-1.33)*.79,0,1);
 if(x<-radius||x>W+radius||y<-radius||y>H+radius)return;
 const alpha=(1-t**3)*(fragment?.86:.91),shape=fragment?f.k:null;
 g.save();g.translate(x,y);
 g.rotate(fragment?f.phase+f.t*f.tilt:Math.atan2(f.vy,f.vx));g.scale(fragment?1:1.31,1);
 for(let soft of [0,1]){
  const opacity=(soft?blur:1-blur)*alpha;if(opacity<.014)continue;
  g.globalAlpha=opacity;
  g.drawImage(passingSprite(f.c,shape,soft),-radius,-radius,radius*2,radius*2)
 }
 g.restore()
}
function glassDrop(f){
 const t=(f.t-f.wait)/(f.life-f.wait);
 if(t<=0||steady)return;
 const movement=clamp((t-.1)/.9,0,1),distance=f.h*movement**1.68;
 const h=f.r*clamp(t*15,0,1),r=h*(.93+.17*Math.exp(-t*11)*Math.sin(t*39));
 if(r<.25)return;
 const x=f.x+f.bend*Math.sin(movement*2.53),y=f.y+distance;
 const span=lane(f.p.index);
 if(x<span.left+r||x>span.right-r||y<.12*H||y>H+r)return;
 const a=f.a*Math.min(1,(1-t)*3.15);
 g.save();g.globalAlpha=a;
 if(distance>1){
  // A narrowing translucent track, left behind by the heavier drop.
  g.beginPath();g.moveTo(f.x-.33*r,f.y);
  g.quadraticCurveTo(f.x+f.bend-r*.15,f.y+distance*.56,x-r*.53,y);
  g.lineTo(x+r*.54,y);g.quadraticCurveTo(f.x+f.bend+r*.27,f.y+distance*.56,f.x+r*.33,f.y);g.fillStyle=f.c+'9f';g.fill();
  g.drawImage(bubble(f.c),f.x-.58*r,f.y-.58*r,1.16*r,1.16*r)
 }
 const b=bubble(f.c),tall=1+.22*movement;
 g.drawImage(b,x-r,y-r*tall,2*r,2*r*tall);
 g.drawImage(b,f.x+f.bend*3-r*.27,f.y+r*.41,r*.57,r*.57);
 disk(g,x-.31*r,y-.57*r,.26*r,'#fffdf7',r*.112,-.57);
 g.restore()
}

// Trails follow the actual pointer path. Render samples are spaced by distance so
// one long touch event, a slow mouse, and high-rate stylus input all have a tip.
const edges=[
 {body:'#498fc7',rim:'#99eaff',hot:'#f4fdff',shade:'#ccefff',width:24},
 {body:'#0686da',rim:'#00e8ff',hot:'#b9ffff',shade:'#5afaff',width:32},
 {body:'#e86604',rim:'#ffbe0a',hot:'#fff4af',shade:'#ffde54',width:38},
 {body:'#6609e1',rim:'#b44cff',hot:'#efc6ff',shade:'#e398ff',width:45},
 {body:'#de1606',rim:'#ff5305',hot:'#ffde30',shade:'#ff9e30',width:42}
];
const tierFor=n=>n>=8?3:n>=5?2:n>=3?1:0;
const heat=p=>p.buff.fire>0||p.buff.rage>0;
const noiseAt=n=>{let k=Math.sin(n*16.371+3.312)*29423.769;return k-Math.floor(k)};
const edgeTime=.237;
function streakFX(b,x,y,power){
 const p=b.p,dx=x-b.x,dy=b.y-y,d=Math.hypot(dx,dy),nx=dx/d,ny=dy/d;
 let s=b.line;
 // A reversal keeps the outgoing crescent intact and starts a fresh return edge.
 if(!s||s.t>.081||s.nx*nx+s.ny*ny<-.26||!slashes.includes(s)){
  s=b.line={pts:[{x:b.x,y:H-b.y,l:0,t:0}],p,id:b.x*.13+b.y*.33,
   nx,ny,power,length:0,side:Math.abs(nx)>.38?(nx<0?-1:1):(ny<0?1:-1)};
  slashes.push(s);
  if(slashes.length>26)slashes.shift()
 }
 s.t=0;s.level=tierFor(b.giant&&!b.giant.hit?b.giant.strikes:elapsed-b.last>.38?0:b.n);
 s.fire=heat(p);s.wide=p.buff.fire>0;
 s.power=.58*s.power+.42*power;s.nx=nx;s.ny=ny;
 s.length+=d;
 const pts=s.pts;
 if(pts.length>1&&d<4*unit&&pts.at(-1).l-pts.at(-2).l<5*unit)pts.pop();
 pts.push({x,y:H-y,l:s.length,t:0});
 if(b.dye){s.dye=b.dye;s.dyed=s.length;b.dye=null}
}
function advanceTrails(dt){
 for(let i=slashes.length-1;i>=0;i--){
  const s=slashes[i];s.t+=dt;
  if(s.t>=edgeTime){slashes.splice(i,1);continue}
  const a=s.pts;
  for(let v of a)v.t+=dt;
  let k=0;while(k<a.length-2&&a[k+1].t>edgeTime)k++;
  if(k)a.splice(0,k)
 }
}
function slashGeometry(s){
 const pts=s.pts,a=pts[0],b=pts[1],span=s.length-a.l;
 const t=clamp((a.t-edgeTime)/(a.t-b.t||1),0,1);
 const fade=clamp((s.t-.028)/(edgeTime-.028),0,1);
 const back=Math.max(a.l+(b.l-a.l)*t,s.length-2270*unit)+span*fade*fade*.46;
 const length=s.length-back;
 if(length<1)return;
 const e=edges[s.fire?4:s.level],count=clamp(Math.ceil(length/(14*unit)),18,150);
 const alpha=(1-fade)**1.17;
 const weight=(.46+s.power*.47)*unit*(.66+.34*alpha)*Math.min(1,Math.sqrt(length/(320*unit)));
 const breadth=weight*e.width*(s.wide?1.28:1)*(steady?.76:1);
 const arc=Math.min(length*.083,(s.level||s.fire?56:42)*weight);
 const nodes=[];
 for(let i=0,j=1;i<=count;i++){
  const u=i/count,l=back+length*u;
  while(j+1<pts.length&&pts[j].l<l)j++;
  const p=pts[j-1],q=pts[j],mix=clamp((l-p.l)/(q.l-p.l||1),0,1);
  nodes.push({x:p.x+mix*(q.x-p.x),y:p.y+mix*(q.y-p.y),u})
 }
 // Smooth the spine without moving the input endpoints. The arc bows on the
 // blunt side of the edge and always converges on the finger.
 for(let i=0;i<=count;i++){
  const p=nodes[i],l=nodes[Math.max(0,i-2)],r=nodes[Math.min(count,i+2)];
  const dx=r.x-l.x,dy=r.y-l.y,d=Math.hypot(dx,dy)||1;
  p.nx=-dy/d*s.side;p.ny=dx/d*s.side;
  if(i&&i<count){
   p.bx=(l.x+r.x-2*p.x)*.135;p.by=(l.y+r.y-2*p.y)*.135
  }
 }
 for(let i=0;i<=count;i++){
  const p=nodes[i],u=p.u,shape=Math.sin(Math.PI*u);
  const bow=arc*shape*(.32+u*.48);
  p.x+=(p.bx||0)+bow*p.nx;p.y+=(p.by||0)+bow*p.ny;
  p.w=breadth*shape**.79*(.22+1.26*u);

 }
 return {nodes,count,length,e,alpha,weight,breadth}
}
function bladeRibbon(s){
 const geo=slashGeometry(s);if(!geo)return;
 const {nodes:v,count:n,length:L,e,alpha:A,weight:w,breadth:B}=geo;
 const power=s.level,fire=s.fire,shock=power>=3;
 const left=lane(s.p.index),time=steady?0:elapsed;
 const tip=v[n],base=v[0];
 g.save();
 if(mode==='duel'){g.beginPath();g.rect(left.left,0,left.width,H);g.clip()}
 g.globalCompositeOperation='lighter';
 // All strips share the same curved normals. Tapered sub-ribbons are used for
 // the pressure wake and separate foil highlights on the blade.
 function band(lo,hi,c,a,from=0,to=1,bend=0){
  let start=Math.floor(from*n),stop=Math.ceil(to*n);
  if(stop<=start||a<=0)return;
  g.beginPath();
  for(let sign=0;sign<2;sign++){
   for(let j=start;j<=stop;j++){
    const i=sign?start+stop-j:j,p=v[i],u=(i-start)/(stop-start);
    const part=start>0||stop<n?Math.sin(Math.PI*u):1;
    const off=p.w*((lo+hi)*.5+(sign?1:-1)*part*(hi-lo)*.5+bend*Math.sin(u*Math.PI));
    g.lineTo(p.x+p.nx*off,p.y+p.ny*off)
   }
  }
  g.closePath();g.fillStyle=c;g.globalAlpha=a*A;g.fill()
 }
 const color=g.createLinearGradient(base.x,base.y,tip.x,tip.y);
 color.addColorStop(0,e.body+'00');color.addColorStop(.32,e.body+'c4');
 color.addColorStop(.75,e.rim);color.addColorStop(1,e.hot);
 band(-2.5,1.57,color,.061);band(-1.97,1.14,color,.095);
 band(-1.48,.56,color,.15);band(-1.05,.36,e.body,.38);
 // Back edge is saturated even over light fruit.
 g.globalCompositeOperation='source-over';
 band(-.96,.08,color,.84);band(-.85,-.27,e.body,.47);
 g.globalCompositeOperation='lighter';
 band(-.87,-.81,e.hot,.81,.13,.97,.32);
 band(-.66,-.21,e.rim,.46,0,1,.31);
 band(-.5,.17,e.rim,.5);band(-.22,.115,e.hot,.82);
 band(-.13,.053,'#ffffff',1);
 band(.157,.203,e.hot,.86,.05,.96,.17);
 band(-1.31,-1.266,e.rim,.87,.11,.92,.13);
 // Two curved air wakes separate from the edge as it dissipates.
 if(!steady){
  const drift=(1-A)*1.86;
  band(.46,.502,e.hot,.72,.27,.963,.43+drift);
  band(-.96,-.92,e.hot,.62,.21,.855,-.82-drift)
 }
 if(power>=1&&!fire){
  band(-1.12,-.86,color,.85,.005,.954,-.64);
  band(-1.12,-1.04,e.hot,.89,.034,.94,-.64);
  band(.17,.307,e.rim,.87,.018,.914,.46);
  band(.33,.37,e.hot,.95,.19,.886,.65)
 }
 if(fire&&!steady)flameEdge(v,n,s,time,A,L);
 if(shock&&!steady)volts(v,n,s,time,A);
 if(shock){
  g.globalCompositeOperation='source-over';
  band(.35,.48,'#ffac1b',.96,.16,.987,.28);
  band(-1.24,-1.16,'#ffbe26',.9,.07,.832,-.23);
  g.globalCompositeOperation='lighter'
 }
 if(power>=2&&!fire){
  band(.071,.23,'#ffb908',.95,.076,.96,.27);
  band(-.93,-.85,'#ffd362',.95,.36,.99,-.27)
 }
 // A thin line of the last cut's juice clings to the trailing side.
 if(s.dye&&s.length-s.dyed<680*unit){
  g.globalCompositeOperation='source-over';
  band(.17,.34,s.dye,.73,.04,.82,.15);
  g.globalCompositeOperation='lighter'
 }
 if(!steady){
  const sparkCount=Math.min(64,Math.ceil(L/(unit*(fire?21:power>1?28:52))));
  for(let i=0;i<sparkCount;i++){
   const t=(noiseAt(s.id+11*i)+time*(.57+.34*noiseAt(i)))%1,p=v[Math.floor(n*(1-t))];
   const sign=i%3?1:-1,amount=noiseAt(i*177+2);
   const offset=sign*p.w*(.92+t*amount*7),x=p.x+p.nx*offset,y=p.y+p.ny*offset;
   const size=(1.4+3.9*amount)*w,fade=Math.sin(t*Math.PI)**.65*A;
   const c=fire?(i%3?'#ff8b07':'#ffdc49'):power>=2?(i%4?'#ffd443':'#fffecd'):e.shade;
   g.globalAlpha=fade;
   flashRay(x,y,size*(1.8+amount*5),size*.83,Math.atan2(-p.nx,p.ny)+.11*sign,c);
   if((fire||power>=2)&&i%5===1){
    glow(c,x,y,size*4,.58*fade);g.globalAlpha=fade;
    flashRay(x,y,size*2.7,size*.83,1.31,'#fff7e0')
   }
  }
 }
 const neck=v[Math.floor(n*.833)];
 if(!steady){
  glow(e.rim,neck.x,neck.y,B*1.89,A*.31);
  glow(e.hot,tip.x,tip.y,B*1.12,A*.26)
 }
 // Glint along the bevel. Keep a sharp tip even when the user stops.
 const ang=Math.atan2(-tip.nx*s.side,tip.ny*s.side);
 g.globalAlpha=A;
 flashRay(tip.x-B*.31*Math.cos(ang),tip.y-B*.31*Math.sin(ang),B*.74,B*.076,ang,'#fbffff');
 g.restore()
}
function flameEdge(v,n,s,time,A,L){
 // Each tongue is swept backward along the local tangent. Its spine changes
 // phase as it cools, keeping short and long strokes continuous.
 const count=clamp(Math.ceil(L/(48*unit)),6,42);
 for(let i=0;i<count;i++){
  const phase=(noiseAt(s.id+i*51)+time*(1.61+.62*noiseAt(i)))%1;
  const attach=.985-(i+phase*.63)/count*.95;
  const p=v[Math.round(n*attach)],dir=i%4?1:-1;
  const r=p.w*(.66+.61*noiseAt(i*38))*(1-.44*phase),l=r*(2+noiseAt(i)*3.6);
  const up=-dir*r*(1.1+phase*2.92),bend=.76*r*Math.sin(phase*6.28+i*3);
  if(r<1)continue;
  g.save();g.translate(p.x,p.y);g.rotate(Math.atan2(-p.nx*s.side,p.ny*s.side));g.scale(1,s.side);
  for(let j=0;j<3;j++){
   const f=[1,.75,.41][j],b=r*f;
   g.fillStyle=['#f62800','#ff8100','#ffed63'][j];g.globalAlpha=A*[.77,.86,.82][j]*(1-phase**2);
   g.beginPath();g.moveTo(0,0);
   g.bezierCurveTo(-l*.15*f,up*f*.14-b,-l*.48*f,bend-b,-l*.64*f,up*f*.63);
   g.quadraticCurveTo(-l*.75*f,up*f*1.04,-l*f,up*f);
   g.bezierCurveTo(-l*.53*f,up*f*.82+b*.1,-l*.61*f,bend+b*.42,-l*.39*f,bend+b*.4);
   g.quadraticCurveTo(-l*.16*f,up*f*.13+b,0,0);g.fill()
  }
  g.restore()
 }
}
function volts(v,n,s,time,A){
 // Fractal forks lock to the moving blade, updating at 20 Hz.
 const clock=Math.floor(time*20),seed=s.id+clock*22;
 for(let k=0;k<3;k++){
  const side=k===0?1:-1,m=k===2?.44:1,points=new Path2D();
  for(let i=0;i<=n;i++){
   const p=v[i],h=noiseAt(i*37+k*117+seed);
   const off=side*p.w*m*(1.03+.45*Math.sin(i*.26+k+clock*.7)+1.02*(h-.42));
   const x=p.x+p.nx*off,y=p.y+p.ny*off;
   points.lineTo(x,y);
   if(h>.94&&i>5&&i<n-4){
    const q=v[i-4];
    points.lineTo(q.x+q.nx*off*1.38,q.y+q.ny*off*1.38);
    points.lineTo(q.x+q.nx*off*1.72-17*p.ny,q.y+q.ny*off*1.72+17*p.nx);
    points.moveTo(x,y)
   }
  }
  g.lineJoin='round';
  for(let [width,c,a] of [[14,'#7415ff',.21],[6,'#a02dff',.76],[2.1,k===2?'#ffdd58':'#ffe9ff',.98]]){
   g.lineWidth=width*unit;g.strokeStyle=c;g.globalAlpha=A*a;g.stroke(points)
  }
 }
}

// Local-space sheets of juice. The two atlases store lighting and coverage, tint follows fruit.
const liquidMaps=["assets/liquid-0.webp","assets/liquid-1.webp"].map(src=>{
 const i=new Image(),map=new T.Texture(i);
 map.minFilter=map.magFilter=T.LinearFilter;map.generateMipmaps=false;
 i.decoding='async';loadImageInto(i,src,()=>{map.needsUpdate=true;renderer?.initTexture(map)});return map
});
const sheets=[],maxSheets=72;
const sheetGeometry=new T.PlaneGeometry(1,1);
const rgbArray=new T.InstancedBufferAttribute(new Float32Array(4*maxSheets),4);
const paramArray=new T.InstancedBufferAttribute(new Float32Array(4*maxSheets),4);
sheetGeometry.setAttribute('dye',rgbArray);sheetGeometry.setAttribute('timing',paramArray);
const sheetMat=new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
 uniforms:{atlas0:{value:liquidMaps[0]},atlas1:{value:liquidMaps[1]}},
 vertexShader:`attribute vec4 dye;attribute vec4 timing;varying vec4 tint;varying vec4 clock;varying vec2 tex;
 void main(){tint=dye;clock=timing;tex=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D atlas0;uniform sampler2D atlas1;varying vec4 tint;varying vec4 clock;varying vec2 tex;
 vec4 coat(float frame,vec2 loc){
  vec2 p=(vec2(mod(frame,4.),3.-floor(frame/4.))+loc)*.25;
  return clock.y>.5?texture2D(atlas1,p):texture2D(atlas0,p);
 }
 void main(){
  vec2 p=tex;
  p.y+=(sin(p.x*10.+clock.w)*.028+clock.z*p.x*(1.-p.x)*.42);
  if(p.y<=0.||p.y>=1.)discard;
  float frame=clock.x*15.;
  vec4 a=coat(floor(frame),p),b=coat(min(15.,floor(frame)+1.),p);
  float fade=fract(frame),alpha=mix(a.a,b.a,fade);if(alpha<.025)discard;
  float s=mix(a.r*a.a,b.r*b.a,fade)/alpha;
  vec3 color=tint.rgb*(.31+s*1.58)+vec3(1.,.45,.17)*pow(s,4.)*.32;
  color=mix(color,vec3(1.,.99,.94),smoothstep(.73,1.,s)*.89);
  color+=vec3(.085,.069,.05)*smoothstep(.7,.999,s);
  float rip=smoothstep(.0,.125+clock.x*.13,p.x);
  gl_FragColor=vec4(color,alpha*tint.w*rip);
 }`
});
const liquidMesh=new T.InstancedMesh(sheetGeometry,sheetMat,maxSheets);
liquidMesh.frustumCulled=false;liquidMesh.renderOrder=-5;liquidMesh.count=0;scene.add(liquidMesh);
const stampObject=new T.Object3D();
function juice(f,x,y,angle,strength,tap=false){
 const color=catalog[f.k][3],rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255);
 const count=tap?2:f.boss?10:f.k==='melon'||f.k==='frost'?4:2;
 for(let n=0;n<count;n++){
  const sign=n%2?-1:1,burst=n<2,a=angle+(sign<0?Math.PI:0)+range(-.22,.22)+(n>>1)*1.17;
  sheets.push({p:f.player,x,y,angle:a,t:0,life:range(.48,.60)*(tap?.68:f.boss?1.53:1),rgb,skin:(n+f.player.count)%2,
   seed:range(0,6.28),curve:range(-1,1),flip:Math.random()<.5?-1:1,
   length:f.r*(tap?1.85:f.boss?4.55:burst?4.42:2.84)*range(.84,1.17)*(.67+.34*strength),
   spread:range(.67,1.08)*(tap?.8:1),spin:range(-.35,.35),maxA:burst?1:.73,z:tap?530+n:-570+n})
 }
 if(sheets.length>maxSheets)sheets.splice(0,sheets.length-maxSheets)
}
function updateSheets(dt){
 for(let i=sheets.length-1;i>=0;i--){
  let d=sheets[i];d.t+=dt*(d.p.slow>0?.51:1);
  if(d.t>=d.life)sheets.splice(i,1)
 }
}
function renderSheets(){
 for(let i=0;i<sheets.length;i++){
  const d=sheets[i],v=d.p.viewFX,t=clamp(d.t/d.life,0,1),angle=d.angle+d.spin*t;
  const len=d.length*(.13+.91*(1-(1-t)**3.1)),height=len*.735*d.spread*(.72+.48*t);
  const pos=len*(.446+t*.18),alpha=(1-t*t)*d.maxA;
  stampObject.position.set(d.x+Math.cos(angle)*pos+v.sx,d.y-Math.sin(angle)*pos-v.sy-89*t*t*unit,d.z);
  stampObject.rotation.z=-angle;stampObject.scale.set(len,height*d.flip,1);stampObject.updateMatrix();
  liquidMesh.setMatrixAt(i,stampObject.matrix);
  rgbArray.setXYZW(i,...d.rgb,alpha);paramArray.setXYZW(i,t,d.skin,d.curve,d.seed+t*3.4);
 }
 liquidMesh.count=sheets.length;liquidMesh.instanceMatrix.needsUpdate=paramArray.needsUpdate=rgbArray.needsUpdate=true
}
const flatCoat=renderer?null:canvas(272,200).getContext('2d');
function flatJuice(){
 for(let d of sheets){
  let t=d.t/d.life,frame=Math.floor(t*15),w=d.length*(1-(1-t)**3),h=w*d.spread*.7;
  const img=liquidMaps[d.skin].image;if(!img.naturalWidth)continue;
  flatCoat.globalCompositeOperation='copy';
  const fw=img.naturalWidth/4,fh=img.naturalHeight/4;flatCoat.drawImage(img,fw*(frame%4),fh*(frame>>2),fw,fh,0,0,272,200);
  flatCoat.globalCompositeOperation='source-atop';
  flatCoat.fillStyle='rgba('+d.rgb.map(v=>Math.round(v*255)).join(',')+',.69)';
  flatCoat.fillRect(0,0,272,200);
  g.save();g.translate(d.x+d.p.viewFX.sx,H-d.y+d.p.viewFX.sy+89*t*t);g.rotate(d.angle+d.spin*t);g.scale(1,d.flip);
  g.globalAlpha=d.maxA*(1-t*t);g.drawImage(flatCoat.canvas,0,-h/2,w,h);g.restore()
 }
}

const endWave=4.2,giantStart=3.86,breakAt=10;
const fruitMass=k=>({berry:.72,kiwi:.82,banana:.83,pine:1.19,fire:1.19,melon:1.31,frost:1.31,coco:1.48}[k]||1);
function impactState(){
 return {hold:0,slow:0,step:0,giantHits:0,giantScore:0,finisher:false,
  breaker:null,viewFX:{dim:0,sx:0,sy:0,x:0,y:0,nx:1,ny:0,t:1,amp:0,flare:0,hero:false,color:'#ffad45'}}
}
function kick(f,dx,dy,power,n,kind='normal'){
 const p=f.player,j=p.viewFX,tap=kind==='tap',fin=kind==='final',heavy=f.k==='coco'||f.k==='melon';
 const first=n===1||tap||fin;
 // Only the opening contact holds moving objects. The blade and particles run in real time.
 if(first)p.hold=fin?(p.breaker?0:.049):tap?.022:heavy?.039:.023*fruitMass(f.k);
 const q=fin?33:tap?12+f.strikes*.64:n>=8?17:heavy?14:8*fruitMass(f.k);
 const strength=q*(.67+.34*power);
 j.amp=Math.min(fin?37:21,strength+j.amp*Math.exp(-j.t*31)*.28);
 j.t=0;j.x=f.x;j.y=H-f.y;j.nx=dx;j.ny=-dy;j.hero=fin||(!tap&&(n===5||n>=8));
 j.flare=fin?1:tap?.51:j.hero?.66:heavy?.41:.23;
 j.color=fin?'#ff912e':tap?'#ff8c12':n>=3?edges[tierFor(n)].rim:catalog[f.k][3];
 j.dim=Math.max(j.dim,fin?.92:tap?.33:heavy||j.hero?.57:.08)
}
function updateImpact(p,dt){
 const cut=p.breaker;
 if(cut){
  cut.t+=dt;
  if(!cut.burst&&cut.t>=splitDelay){
   cut.burst=true;releaseGiant(cut.f,cut.dx,cut.dy)
  }
  if(cut.t>.64)p.breaker=null
 }
 let j=p.viewFX;j.t+=dt;j.dim*=Math.exp(-dt*8.3);
 const phase=j.t*(j.hero?53:72),amplitude=steady?0:j.amp*Math.exp(-j.t*(j.hero?13:20))*unit;
 const fwd=amplitude*Math.sin(phase),cross=-.7*amplitude*Math.cos(phase*1.37);
 j.sx=j.nx*fwd-j.ny*cross;j.sy=j.ny*fwd+j.nx*cross;
 p.step=Math.max(0,dt-p.hold)*(p.slow>0?.36:1);
 p.hold=Math.max(0,p.hold-dt);p.slow=Math.max(0,p.slow-dt)
}
function pressure(p){
 const j=p.viewFX,life=j.hero?.46:.21,t=j.t/life;
 if(t>=1||steady||!j.flare)return;
 const l=lane(p.index),alpha=j.flare*(1-t)**2;
 g.save();g.beginPath();g.rect(l.left,0,l.width,H);g.clip();
 g.globalCompositeOperation='lighter';g.globalAlpha=alpha*.72;
 const w=l.width,h=H;
 let colors=g.createRadialGradient(j.x,j.y,38*unit,j.x,j.y,Math.max(w*.58,h*.74));
 colors.addColorStop(0,j.color+'42');colors.addColorStop(.34,j.color+'05');colors.addColorStop(.81,j.color+'12');colors.addColorStop(1,j.color+'6e');
 g.fillStyle=colors;g.fillRect(l.left,0,w,h);
 if(j.hero||j.flare>.46){
  g.translate(j.x,j.y);g.scale(l.width/H,1);
  for(let i=0;i<38;i++){
   const a=i*2.399963,r=(.22+((17*i)%13)*.019+t*.32)*H;
   g.globalAlpha=alpha*(.14+.1*(i%4));g.fillStyle=i%3?j.color:'#ffffcb';
   const x=Math.cos(a),y=Math.sin(a),len=r*(1.3+.39*(i%4)),width=.6+3.2*(i%3);
   g.beginPath();g.moveTo(x*r,y*r);g.lineTo(x*len-y*width,y*len+x*width);g.lineTo(x*len+y*width,y*len-x*width);g.fill()
  }
 }
 g.restore()
}
// Segment the curved banana with projected spheres. Long fruit follow their local Y axis.
function touches(f,x,y,dx,dy,len,wide){
 const pad=(wide?60:7)*unit;
 function circle(cx,cy,r){
  const rx=cx-x,ry=cy-y,t=clamp(rx*dx+ry*dy,0,len);
  return (rx-dx*t)**2+(ry-dy*t)**2<(r+pad)**2?t:Infinity
 }
 const k=f.k;
 if(!renderer||!['banana','kiwi','pine','fire','berry','melon','frost'].includes(k))return circle(f.x,f.y,f.r*.984);
 let best=Infinity;
 const point=new V();
 function check(rx,ry,r){
  point.set(rx*f.r,ry*f.r,0).applyQuaternion(f.obj.quaternion);
  best=Math.min(best,circle(f.x+point.x,f.y+point.y,r*f.r))
 }
 if(k==='banana'){
  for(let i=-6;i<=6;i++){
   let y=i/6;
   check(.37*(1.87*y*y-.72),1.43*y,.14+.26*Math.sqrt(1-y*y))
  }
 }else if(k==='berry'){
  check(0,.22,.92);check(0,-.48,.64)
 }else{
  const dist=k==='pine'||k==='fire'?.39:k==='kiwi'?.25:.13;
  check(0,0,.99);check(0,dist,.94);check(0,-dist,.94)
 }
 return best
}
// Ten wedges with two fresh faces and a continuous curved, striped outer surface.
function wedgeGeometry(part,total){
 const pos=[],norm=[],uv=[],segments=22,slices=7;
 const lo=TAU*part/total,hi=lo+TAU/total;
 function outer(a,b){
  const x=Math.cos(a)*Math.sin(b),y=Math.cos(b),z=Math.sin(a)*Math.sin(b);
  pos.push(x,1.12*y,z);norm.push(x,y,z);uv.push(a/TAU,1-b/Math.PI)
 }
 for(let i=0;i<slices;i++)for(let j=0;j<segments;j++){
  const a=lo+(hi-lo)*i/slices,c=lo+(hi-lo)*(i+1)/slices,b=Math.PI*j/segments,d=Math.PI*(j+1)/segments;
  outer(a,b);outer(c,b);outer(a,d);outer(c,b);outer(c,d);outer(a,d)
 }
 const shell=pos.length/3;
 for(let a of [lo,hi]){
  const s=a===lo?-1:1;
  function cap(b,core=false){
   const y=core?0:Math.cos(b),r=core?0:Math.sin(b);
   pos.push(Math.cos(a)*r,1.12*y,Math.sin(a)*r);norm.push(-s*Math.sin(a),0,s*Math.cos(a));uv.push(.5+s*.498*r,.5+.498*y)
  }
  for(let i=0;i<segments;i++){
   cap(0,true);cap((i+(s<0?0:1))*Math.PI/segments);cap((i+(s<0?1:0))*Math.PI/segments)
  }
 }
 const g=new T.BufferGeometry();
 for(let [k,v,n] of [['position',pos,3],['normal',norm,3],['uv',uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(v,n));
 g.addGroup(0,shell,0);g.addGroup(shell,pos.length/3-shell,1);return g
}
function shatter(f){
 detach(f);
 const count=10,m=model('melon');
 for(let i=0;i<count;i++){
  const angle=(i+.5)*TAU/count,dx=Math.cos(angle),dy=Math.sin(angle),speed=range(740,1470)*unit;
  const obj=new T.Mesh(wedgeGeometry(i,count),[m.rind,m.flesh]);
  obj.rotation.x=-Math.PI/2;obj.scale.setScalar(f.r);scene.add(obj);
  pieces.push({obj,k:'melon',part:true,wedge:true,player:f.player,r:f.r,side:i%2?1:-1,angle,
    spinAxis:new V(dx,dy,0),x:f.x,y:f.y,z:f.z+range(-61,61),vx:dx*speed*1.38,vy:dy*speed*.82+174*unit,
    life:0,twist:range(-5.5,5.5),curve:range(.55,1.47)})
 }
}
function explode(f,dx,dy){
 if(f.hit||!f.strikes)return;
 f.hit=true;const p=f.player;
 fruits.splice(fruits.indexOf(f),1);
 p.count++;p.finisher=true;p.slow=.64;
 if(f.strikes===breakAt){p.score+=500;p.giantScore+=500}
 if(f.strikes===breakAt){
  p.hold=splitDelay;f.obj.position.set(f.x,f.y,f.z);f.obj.scale.setScalar(f.r);
  p.breaker={f,dx,dy,t:0,burst:false};
  sound.pierce(f.x/W*1.5-.75)
 }else releaseGiant(f,dx,dy);
 if(remaining()>1.57){
  for(let i=0;i<5;i++)enqueue(p,.43,'gold',(i-2)*.154,.52,.58,0,false,true)
 }
}
function chop(f,b,dx,dy,d,power,len){
 if(f.hit||f.life<.20)return;
 if(b.giant===f){
  b.back=Math.max(0,b.back-len*(dx*b.gx+dy*b.gy));
  if(b.back<f.r*.45)return
 }
 if(elapsed-f.lastChop<.084)return;
 f.lastChop=elapsed;b.dye='#ff2642';b.giant=f;b.gx=dx;b.gy=dy;b.back=0;
 const p=f.player;f.strikes++;p.giantHits=f.strikes;
 const points=(f.strikes===1?500:50)*boost(p);
 p.giantScore+=points;p.score+=points;p.pop=.2;
 f.scars.push({a:Math.atan2(-dy,dx),d:clamp(-d/f.r,-.74,.74),t:elapsed});
 f.lastDir=[dx,dy];
 if(f.strikes===breakAt||remaining()<=.17){explode(f,dx,dy);return}
 kick(f,dx,dy,power,f.strikes,'tap');
 splatter(f,dx,dy,power,d,true);sound.chop(f.strikes,f.x/W*1.65-.825)
}
function bossMarks(f,x,y,frozen=false){
 const l=lane(f.player.index),r=frozen?f.r:f.obj.scale.x,u=unit;
 const charge=clamp((f.strikes-6)/3,0,1);
 const pulse=steady?1:.87+.13*Math.sin(f.life*33);
 if(charge&&!steady){
  g.save();g.globalCompositeOperation='lighter';
  glow('#ff9500',x,y,r*(1.4+.32*charge),.26*charge*pulse);
  for(let i=0;i<24;i++){
   const a=i*2.39996,t=(f.life*2.4+noiseAt(i+7))%1,d=r*(1.03+.54*t);
   g.globalAlpha=charge*Math.sin(t*Math.PI);
   flashRay(x+d*Math.cos(a),y+d*Math.sin(a),r*(.03+t*.066),2.4*u,a,'#ffe74e')
  }
  g.restore()
 }
 g.save();g.translate(x,y);
 if(f.strikes){
  g.save();g.beginPath();g.arc(0,0,r*.982,0,TAU);g.clip();
  for(let m of f.scars){
   const glowT=clamp(1-(elapsed-m.t)/.45,0,1);
   g.save();g.rotate(m.a);g.translate(0,m.d*r);
   const len=Math.sqrt(1-m.d*m.d)*r,randAt=j=>Math.sin(m.t*76.343+j*564.1+m.a*32);
   const edge=(s,width,off)=>{for(let j=0;j<=38;j++){
    const i=s===1?j:38-j,t=i/38,k=Math.sin(t*Math.PI)**.52;
    const y=(off+k*(s*width*(.91+.17*randAt(i))+(.011*randAt(117+i)+.005*randAt(i*2+1))))*r;
    g.lineTo(len*(2*t-1),y)
   }};
   const wound=(width,off,color)=>{g.beginPath();edge(1,width,off);edge(-1,width,off);g.closePath();g.fillStyle=color;g.fill()};
   wound(.047,0,'#17370e');wound(.04,.004,'#e3f78b');wound(.033,.002,'#801018');wound(.019,.009,'#fb2a26');
   g.globalAlpha=.15+.84*glowT;wound(.009,.013,'#ffefa2');
   if(charge){
    g.globalCompositeOperation='lighter';g.globalAlpha=charge*pulse;
    wound(.061,.007,'#ff5e094b');wound(.034,.009,'#ffad005a');
    wound(.017,.01,'#ffdb34');wound(.006,.01,'#fff7d2');
    g.globalCompositeOperation='source-over'
   }
   for(let i=0;i<6;i++){
    let x=len*.89*randAt(i*27),y=randAt(i*51)*.099*r;
    g.beginPath();g.moveTo(x,0);g.lineTo(x+.048*r,y*.5);g.lineTo(x+r*.14,y);
    g.strokeStyle=charge?'#fff3a6':'#eaff9e';g.lineWidth=1.9*u;g.stroke()
   }
   g.restore()
  }
  g.restore()
 }
 if(frozen){g.restore();return}
 for(let i=0;i<breakAt;i++){
  const a=TAU*i/breakAt-1.57;
  g.beginPath();g.arc(0,0,r*1.18,a+.038,a+TAU/breakAt-.038);
  g.strokeStyle=i<f.strikes?'#ffdc40':'#ffe27840';g.lineWidth=(i<f.strikes?11:5)*u;g.stroke()
 }
 g.restore();
 if(f.life>.27){
  const s=Math.min(u,l.width/502);
  label(l.mid,H*.907,f.strikes?f.strikes+' / 10 刀   +'+stamp(f.player.giantScore):'来回滑动，连砍十刀','#ffeb67',43*s)
 }
}

// Commit the reward on contact. Hold the whole fruit for the blade flash,
// then release the visual burst and the bass transient on the same simulation tick.
const splitDelay=.105;
function releaseGiant(f,dx,dy){
 const p=f.player;
 shatter(f);kick(f,dx,dy,1.48,10,'final');splatter(f,dx,dy,1.51);
 sound.finish(f.x/W*1.5-.75);
 notice(p,f.strikes===breakAt?'十刀满斩':'终极爆汁','#ffe053');
 popup(f.x,f.y+f.r*.22,'+'+stamp(p.giantScore),'#ffe13a',1.96)
}
function showBreaker(p){
 const b=p.breaker;if(!b)return;
 const {f,dx,dy,t}=b,l=lane(p.index),r=f.r,v=p.viewFX;
 const x=f.x+v.sx,y=H-f.y+v.sy;
 g.save();g.beginPath();g.rect(l.left,0,l.width,H);g.clip();
 if(!b.burst){
  g.globalCompositeOperation='source-over';bossMarks(f,x,y,true);g.globalCompositeOperation='lighter'
 }
 if(steady){g.restore();return}
 const fade=clamp(1-(t-splitDelay)/.29,0,1)**2;
 if(fade>0){
  const u=clamp(t/splitDelay,0,1);
  g.save();g.translate(x,y);g.rotate(Math.atan2(-dy,dx));
  g.translate(0,f.scars.at(-1).d*r);
  const len=l.width*(.14+.79*(1-(1-u)**3));
  g.scale(1,.06);
  glow('#ff7e16',0,0,len*.74,fade*.85);
  g.scale(1,1/.06);
  g.globalAlpha=fade;
  for(const [w,c] of [[58,'#ff7b1033'],[22,'#ffaf14af'],[9,'#fff5a2'],[5,'#ffffff']]){
   g.beginPath();g.moveTo(-len,0);g.lineTo(0,w*unit*fade);g.lineTo(len,0);
   g.lineTo(0,-w*unit*fade);g.fillStyle=c;g.fill()
  }
  flashRay(0,0,r*(.53+u)*fade,16*unit*fade,1.53,'#fff5db');
  g.restore()
 }
 if(b.burst){
  const q=clamp((t-splitDelay)/.51,0,1),k=1-q;
  g.translate(x,y);
  for(let i=0;i<41;i++){
   const a=TAU*i/54+noiseAt(i)*.12,dist=r*(.4+(1-k*k)*(.77+noiseAt(i*3)*3.1));
   const c=i%3?'#ffb51e':'#fff7c7';
   g.globalAlpha=k*k;
   flashRay(Math.cos(a)*dist*1.73,Math.sin(a)*dist,.78*r*k*(.22+noiseAt(i+35)),unit*(2+noiseAt(i+43)*9)*k,a,c)
  }
 }
 g.restore()
}

const fruits=[],pieces=[],pointers=new Map(),queue=[],players=[];
const storeKey='jrush.splash.v1', modes={classic:'经典挑战',duel:'双人对战'};
let stats={total:0,bestCut:0,classic:[],duel:[]};
let storage=true;
try{
 const saved=JSON.parse(localStorage.getItem(storeKey));
 if(saved&&Array.isArray(saved.classic))Object.assign(stats,saved)
}catch(e){storage=false}
function save(){try{localStorage.setItem(storeKey,JSON.stringify(stats))}catch(e){storage=false}}
let state='home',mode='classic',elapsed=0,bonus=0,stage=0,wave=0,nextWave=0,nextRare=0,rares=[],bossSpawned=false,finishTime=0,lastTick=0,frameAvg=16,quality=1,qualityCooldown=0;
let rainSeed=0,nextLine=0,lastPattern='',lastFast=false;
let steady=!!matchMedia('(prefers-reduced-motion: reduce)').matches;
const remaining=()=>Math.max(0,90+bonus-elapsed);
const stamp=n=>n.toLocaleString('en-US');
const mult=n=>[0,1,1.5,2,3,4,5,5,8][Math.min(n,8)];
function createPlayer(index){
 return {...impactState(),index,lives:3,protect:0,heal:0,score:0,count:0,record:0,combo:0,streak:0,bestStreak:0,charge:0,frenzies:0,last:-10,nextRain:0,rainIndex:0,buff:{rage:0,gem:0,fire:0,banana:0,frost:0},pop:0}
}
function lane(index){
 const width=W/(mode==='duel'?2:1),mid=width*(index+.5);
 return {mid,width,left:mid-width/2,right:mid+width/2,span:Math.min(width*.82,H*(mode==='duel'?1.45:2.12))}
}
function clearBoard(){
 for(let p of players){if(p.breaker&&!p.breaker.burst)detach(p.breaker.f);p.breaker=null}
 for(let a of [fruits,pieces]){for(let f of a)detach(f);a.length=0}
 pointers.clear();queue.length=0;clearFX();
}
function start(which){
 $('arena').insertBefore($('world'),$('fx'));mode=which;clearBoard();players.length=0;players.push(createPlayer(0));
 if(mode==='duel')players.push(createPlayer(1));
 state='play';elapsed=bonus=wave=stage=finishTime=0;quality=1;frameAvg=16;qualityCooldown=2;
 if(mode==='duel')rainSeed=Math.floor(range(0,4294967296));
 nextRare=range(4.8,7.7);nextWave=0;bossSpawned=false;rares=[];
 nextLine=Math.floor(range(1,5));lastPattern='';lastFast=false;
 resize();showBoard();sound.init();sound.chord();lastTick=performance.now();advance(.001);paint()
}
function settle(){
 if(state==='done')return;
 pointers.clear();state='done';
 const score=Math.max(...players.map(p=>p.score)),record=(stats[mode][0]?.score||0)<score;
 stats.total+=players.reduce((t,p)=>t+p.count,0);
 stats.bestCut=Math.max(stats.bestCut,...players.map(p=>p.record));
 const row={score,points:players.map(p=>p.score),cut:Math.max(...players.filter(p=>p.score===score).map(p=>p.record)),n:players.reduce((t,p)=>t+p.count,0),date:Date.now(),seconds:Math.floor(elapsed)};
 if(score>0&&(mode!=="duel"||remaining()===0))stats[mode]=[row,...stats[mode]].sort((a,b)=>b.score-a.score).slice(0,10);
 save();sound.chord([330,392,523,659,784,1046]);showResults(record)
}
function hold(){
 if(state!=='play')return;
 pointers.clear();state='paused';showPause()
}
function resume(){
 if(state!=='paused')return;
 state='play';lastTick=performance.now();showBoard();sound.note(523)
}
function home(){
 clearBoard();state='home';showHome()
}
function spawn(k,player,u,high,duration,drift=0,boss=false,extra=false){
 const a=lane(player.index);
 let r=(boss?247:catalog[k][2]*1.075*(mode==='duel'?1:range(.98,1.12)))*unit;
 r=Math.min(r,a.width*(boss?.31:.127));
 const x=clamp(a.mid+(u-drift)*a.span,a.left+r*1.1,a.right-r*1.1);
 const goal=clamp(a.mid+u*a.span,a.left+r*1.12,a.right-r*1.12),y=-r*1.45;
 const g=2*(high*H-y)/(duration*duration);
 const f={k,player,extra:extra||player.buff.banana>0||player.buff.rage>0,x,y,z:range(-160,160),vx:(goal-x)/duration,vy:g*duration,g,r,spin:range(-2,2),tilt:range(-.86,.86),life:0,boss};
 if(boss)Object.assign(f,{strikes:0,scars:[],lastChop:-99,lastDir:[1,0]});
 attach(f);
 if(mode==='duel'){
  // Reflect both pose and trajectories. Local fruit shapes are symmetric across Z.
  const a=duration*129+high*177+catalog[k][2]*.042+Math.abs(u)*147,b=2*Math.sin(a*.63);
  f.obj.rotation.set(.48*Math.sin(a),player.index?Math.PI-b:b,.64*Math.sin(1.34*a));
  f.spin=Math.sin(a*1.17)*1.93;f.tilt=.82*Math.cos(a*1.7);f.z=149*Math.cos(a*.87)
 }
 fruits.push(f)
}
function enqueue(player,delay,k,u,...params){queue.push({time:elapsed+delay,args:[k,player,u,...params]})}
function nextPower(){
 if(!rares.length){
  rares=specialTypes.filter(k=>k!=='clock'||(mode==='classic'&&bonus<15&&remaining()>19));
  for(let i=rares.length-1;i>0;i--){let j=Math.floor(range(0,i+1));[rares[i],rares[j]]=[rares[j],rares[i]]}
 }
 let k=rares.pop();
 return k==='clock'&&(remaining()<19||bonus>=15)?'gold':k
}
function sendWave(){
 // Keep an occasional easy combo, but vary its position in the round.
 const line=wave===nextLine;
 if(line)nextLine+=Math.floor(range(3,8));
 const pattern=line?'line':pick(['scatter','fan','sweep','echo'].filter(x=>x!==lastPattern));
 const a=lane(0),opening=wave===0;
 const n=line?Math.min(8,Math.max(3,Math.floor(a.span/(unit*166)))):
  Math.min(6,Math.floor(range(2,4.4)+stage*.73));
 // Short volleys get breathing room afterwards. Never stack two fast launches.
 const fast=!line&&!lastFast&&Math.random()<.36;
 const pace=fast?range(.59,.83):lastFast||line?range(1.04,1.27):range(.83,1.23);
 const gap=[1.48,1.24,1.04,.87,.70][stage]*pace;
 const spread=Math.min(.88,(n-1)*range(.122,.196)*Math.max(1,H*2.12/a.span));
 const room=(.9-spread)/2;
 const center=range(-room,room),direction=Math.random()<.5?-1:1;
 const height=range(.51,.67),speed=range(.74,.9)-.03*stage;
 const drift=range(-.105,.105),fan=range(.76,1.5);
 const launchWindow=Math.min(gap*.6,remaining()-endWave,opening?.34:.55);
 const span=launchWindow*range(.68,1),split=Math.floor(range(1,n));
 const giftIndex=elapsed>=nextRare?Math.floor(range(0,n)):-1;
 if(giftIndex>=0)nextRare=elapsed+range(5.35,8.1);
 const pool=normTypes.slice();
 for(let i=0;i<n;i++){
  // Sample once, then mirror the entire throw for the second player.
  if(!pool.length)pool.push(...normTypes);
  const k=i===giftIndex?nextPower():!opening&&Math.random()<.036?'gold':
   pool.splice(Math.floor(range(0,pool.length)),1)[0];
  const t=i/(n-1),u=center+direction*(t-.5)*spread;
  let delay=0,dx=drift,y=height,duration=speed;
  if(!line){
   if(pattern==='sweep')delay=t*span;
   else if(pattern==='echo'&&i)delay=(i<split?0:span*.88)+range(0,span*.12);
   else if(i)delay=range(0,Math.min(launchWindow,pattern==='fan'?.075:.19));
   dx=pattern==='fan'?(u-center)*fan+drift:pattern==='sweep'?drift:range(-.155,.155);
   y+=range(-.09,.09);
   duration+=range(-.055,.055)
  }
  for(const p of players)enqueue(p,delay,k,p.index?-u:u,y,duration,p.index?-dx:dx)
 }
 lastFast=fast;lastPattern=pattern;nextWave=elapsed+gap;wave++
}
function powers(p,k,f){
 if(!catalog[k][5])return;
 const durations={banana:8,frost:5,fire:7,gem:10};
 if(durations[k])p.buff[k]=durations[k];
 if(k==='banana')for(const fruit of fruits)if(fruit.player===p)fruit.extra=true;
 if(k==='clock'&&mode==='classic')bonus=Math.min(15,bonus+5);
 if(k!=='gold')notice(p,catalog[k][5],catalog[k][3]);
 if(k==='prism'){
  let value=0;
  for(let other of [...fruits]){
   if(other.player!==p||other.boss||other===f||other.y+other.r<=0)continue;
   const angle=range(0,TAU);
   other.hit=true;fruits.splice(fruits.indexOf(other),1);
   separate(other,Math.cos(angle),Math.sin(angle),0);splatter(other,Math.cos(angle),Math.sin(angle),.8);
   value+=catalog[other.k][1];p.count++;heal(p)
  }
  value*=boost(p);p.score+=value;
  if(value)popup(f.x,f.y+112*unit,'+'+value,'#ffc9fe',1.2);
  p.slow=.23
 }
}
function boost(p){return (p.buff.gem>0?2:1)*(stage===4?2:1)}
function heal(p){
 if(mode==='classic'&&p.lives<3&&++p.heal>=12){p.heal=0;p.lives++;notice(p,'恢复 1 颗心','#ff98a1');sound.chord([659,784])}
}
function missed(f){
 const p=f.player;p.streak=0;
 if(state!=='play'||mode!=='classic'||f.extra||f.boss||catalog[f.k][5]||p.buff.banana||p.buff.rage||p.protect>elapsed||remaining()<giantStart)return;
 p.lives--;p.protect=elapsed+2;p.hurt=.36;
 notice(p,p.lives?'漏果  −1 ♥':'生命耗尽','#ff7680');sound.note(174,0,.165,.35);sound.note(116,.1,.18,.32);
 if(!p.lives){state='finish';finishTime=0;pointers.clear();queue.length=0}
}
function charge(p){
 if(p.buff.rage>0)return;
 p.charge+=4.6+Math.min(p.streak,12)*.23;
 if(p.charge>=100){
  p.charge=0;p.buff.rage=8;p.frenzies++;for(const fruit of fruits)if(fruit.player===p)fruit.extra=true;notice(p,'爆汁狂热','#ffca39');sound.chord([330,494,660,988])
 }
}
function hit(f,blade,dx,dy,depth,power,len){
 if(f.boss){chop(f,blade,dx,dy,depth,power,len);return}
 const p=f.player;blade.dye=catalog[f.k][3];
 if(elapsed-blade.last>.38||elapsed-blade.began>.95){blade.n=blade.base=blade.award=0;blade.began=elapsed}
 blade.last=p.last=elapsed;
 const n=++blade.n;p.combo=n;p.count++;p.streak++;p.record=Math.max(p.record,n);p.bestStreak=Math.max(p.bestStreak,p.streak);
 // Make multiplier retroactive for the complete stroke, with each fruit's own timed boosts.
 blade.base+=catalog[f.k][1]*boost(p);
 const total=Math.round(blade.base*mult(n)),points=total-blade.award;
 blade.award=total;p.score+=points;p.pop=.16;
 f.hit=true;fruits.splice(fruits.indexOf(f),1);
 separate(f,dx,dy,depth);kick(f,dx,dy,power,n);splatter(f,dx,dy,power,depth);
 sound.hit(f.k,n,f.x/W*1.7-.85,power);
 let color=catalog[f.k][5]?catalog[f.k][3]:n>=3?'#edff61':'#fff';
 popup(f.x,f.y+f.r*.7,'+'+points,color,1+Math.min(.3,n*.05));
 if(n>1)callCombo(p,n,total);
 heal(p);charge(p);powers(p,f.k,f);

}
function slice(blade,x,y,now){
 const a=lane(blade.p.index);
 x=clamp(x,a.left,a.right);
 const vx=x-blade.x,vy=y-blade.y,len=Math.hypot(vx,vy);if(len<1.4*unit)return;
 const dx=vx/len,dy=vy/len,dt=clamp(now-blade.time,.004,.07),speed=len/dt;
 const power=clamp(speed/2600,.52,1.5);
 if(!blade.live){
  blade.distance+=len;
  if(blade.distance<5.8*unit)return;
  blade.live=true
 }
 const hits=[];
 for(let f of fruits){
  if(f.player!==blade.p||f.y<-f.r*.18)continue;
  let rx=f.x-blade.x,ry=f.y-blade.y;
  const t=touches(f,blade.x,blade.y,dx,dy,len,blade.p.buff.fire),depth=rx*dy-ry*dx;
  if(Number.isFinite(t))hits.push({f,t,depth})
 }
 hits.sort((a,b)=>a.t-b.t);
 for(let {f,depth} of hits)if(!f.hit)hit(f,blade,dx,dy,depth,power,len);
 sound.whoosh(speed,x/W*1.6-.8,heat(blade.p));streakFX(blade,x,y,power);
 blade.x=x;blade.y=y;blade.time=now
}
function locate(e){return [e.clientX*W/innerWidth,(1-e.clientY/innerHeight)*H]}
const area=$('arena');
area.addEventListener('pointerdown',e=>{
 if(state!=='play'||e.button!==0)return;e.preventDefault();
 let [x,y]=locate(e),p=players[mode==='duel'&&x>=W/2?1:0];
 try{area.setPointerCapture(e.pointerId)}catch{}
 pointers.set(e.pointerId,{p,x,y,n:0,base:0,award:0,began:elapsed,last:elapsed,distance:0,time:e.timeStamp/1000})
});
function moveBlade(e){
 const b=pointers.get(e.pointerId);if(!b||state!=='play')return;
 const samples=e.getCoalescedEvents?.()||[];
 for(let s of samples)slice(b,...locate(s),s.timeStamp/1000);
 slice(b,...locate(e),e.timeStamp/1000)
}
area.addEventListener('pointermove',moveBlade);
area.addEventListener('pointerup',e=>{moveBlade(e);pointers.delete(e.pointerId)});
for(let evt of ['pointercancel','lostpointercapture'])area.addEventListener(evt,e=>pointers.delete(e.pointerId));
// In a duel both lanes receive the same ordered bonus throws, mirrored around the divider.
function rain(p){
 if(mode==='classic'){
  const u=range(-.46,.46);
  enqueue(p,0,pick(normTypes),u,range(.46,.725),range(.57,.77),u*.2,false,true);
  return range(.72,1.28)
 }
 let seed=(rainSeed+Math.imul(++p.rainIndex,0x632be5ab))>>>0;
 const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const u=(rnd()-.5)*.92*(p.index?-1:1);
 enqueue(p,0,normTypes[Math.floor(rnd()*normTypes.length)],u,.46+rnd()*.265,.57+rnd()*.2,u*.2,false,true)
 return .72+.56*rnd()
}
function advance(dt){
 const active=state==='play';
 if(active){
  elapsed+=dt;
  if(remaining()<=.17)for(let f of [...fruits])if(f.boss&&f.strikes)explode(f,...f.lastDir);
  if(remaining()<=.00001){
   elapsed=90+bonus;state='finish';finishTime=0;pointers.clear();queue.length=0;
   for(let p of players)if(p.buff.rage>0)p.buff.rage=0
  }else{
   const level=remaining()<=15?4:elapsed>=55?3:elapsed>=35?2:elapsed>=15?1:0;
   if(level!==stage){
    stage=level;
    if(stage===4){sound.chord([523,659,784,1046]);for(let p of players)notice(p,'最后 15 秒  ×2','#ffe340')}
   }
   for(let p of players){
    for(let key in p.buff)p.buff[key]=Math.max(0,p.buff[key]-dt);
    if(elapsed-p.last>1.72)p.streak=0;
    if(remaining()>endWave&&(p.buff.rage||p.buff.banana||stage===4)&&elapsed>=p.nextRain){
     const rush=p.buff.banana&&p.buff.rage;
     p.nextRain=elapsed+rain(p)*(rush?.126:p.buff.banana?.157:.236)
    }
   }
   if(remaining()>endWave&&elapsed>=nextWave)sendWave();
   if(remaining()<=giantStart&&!bossSpawned){
    bossSpawned=true;
    queue.length=0;banners.length=0;
    for(let f of fruits)detach(f);
    fruits.length=0;
    for(let p of players){spawn('melon',p,0,.495,.68,0,true);notice(p,'终场狂斩','#ffdf41')}
   }
   for(let i=queue.length-1;i>=0;i--)if(elapsed>=queue[i].time){spawn(...queue[i].args);queue.splice(i,1)}
  }
 }else if(state==='finish'){finishTime+=dt;if(finishTime>=(players.some(p=>p.finisher)?1.36:1.02)){settle();return}}
 for(let p of players)updateImpact(p,dt);
 for(let p of players){p.pop=Math.max(0,p.pop-dt);p.hurt=Math.max(0,(p.hurt||0)-dt)}
 for(let i=fruits.length-1;i>=0;i--){
  let f=fruits[i],p=f.player,a=lane(p.index);
  let t=(f.boss?dt:p.step*(p.buff.frost?.48:1));
  f.life+=t;
  if(f.boss&&f.life>.68&&state==='play'){
   f.vy=0;f.y=H*(.495+.024*Math.sin((f.life-.68)*3.2));
  }else{
   f.x+=f.vx*t;f.y+=f.vy*t-.5*f.g*t*t;f.vy-=f.g*t;
   if(f.x<a.left+f.r){f.x=a.left+f.r;f.vx=Math.abs(f.vx)*.86}
   if(f.x>a.right-f.r){f.x=a.right-f.r;f.vx=-Math.abs(f.vx)*.86}
  }
  if(!f.strikes){f.obj.rotation.z+=t*f.spin*(f.boss?.4:1);f.obj.rotation.x+=t*f.tilt;f.obj.rotation.y+=t*(p.index?-.47:.47)}
  if(f.vy<0&&f.y<-2.2*f.r){
   missed(f);detach(f);fruits.splice(i,1)
  }
 }
 for(let i=pieces.length-1;i>=0;i--){
  const f=pieces[i],t=f.player.step;
  const prev=f.life;f.life+=t;f.age=(f.age||0)+dt;
  const rot=u=>f.curve*(1-Math.exp(-u*(f.wedge?3.5:10/Math.sqrt(f.mass))))+u*(f.wedge?2.65:.52);
  f.obj.rotateOnWorldAxis(f.spinAxis,-f.side*(rot(f.life)-rot(prev)));
  f.obj.rotation.z+=t*f.twist*.6;
  f.x+=f.vx*t;f.y+=f.vy*t;f.vy-=(f.wedge?1380:1810)*t;
  if(!f.wedge){let drag=Math.exp(-1.27*t/f.mass);f.vx*=drag;f.vy*=Math.exp(-.67*t)}
  if(f.y< -f.r*2.5||f.life>1.8){detach(f);pieces.splice(i,1)}
 }
 updateFX(dt)
}
function resize(){
 const oldW=W,oldH=H,oldU=unit;
 H=900;W=H*innerWidth/innerHeight;unit=clamp(lane(0).width/1570,.48,1);
 for(const list of [fruits,pieces])for(let f of list){
  f.x*=W/oldW;f.y*=H/oldH;f.vx*=W/oldW;f.r*=unit/oldU;f.obj.scale.setScalar(f.r)
 }
 pointers.clear();camera.right=W;camera.top=H;camera.updateProjectionMatrix();
 scaleDPR=Math.min(devicePixelRatio||1,6144/innerWidth,1728/innerHeight);
 resolution();updateView()
}
function resolution(){
 const ww=Math.round(innerWidth*scaleDPR*quality),hh=Math.round(innerHeight*scaleDPR*quality);
 const world=$('world'),fx=$('fx');
 if(world.width!==ww||world.height!==hh){
  if(renderer)renderer.setSize(ww,hh,false);else{world.width=ww;world.height=hh}
 }
 if(fx.width!==ww||fx.height!==hh){fx.width=ww;fx.height=hh}
}
function paint(){
 drawScene();drawFX();showScore()
}
function tick(tickTime){
 let dt=Math.max(0,(tickTime-lastTick)*.001);lastTick=tickTime;
 if(state==='play'||state==='finish'){
  if(dt>1.25&&state==='play'){hold()}
  else{
   let budget=dt;
   while(budget>.000001&&(state==='play'||state==='finish')){let step=Math.min(budget,.025);advance(step);budget-=step}
   paint();
   if(dt>0&&dt<.3&&elapsed>1){
    frameAvg=.964*frameAvg+.036*dt*1000;qualityCooldown-=dt;
    if(qualityCooldown<0&&frameAvg>26&&quality>.61&&innerWidth*innerHeight*scaleDPR**2*quality**2>1900000){
     quality=Math.max(.6,quality-.13);resolution();qualityCooldown=3;frameAvg=17
    }
   }
  }
 }else if(state==='home')homeDust(tickTime);
 requestAnimationFrame(tick)
}

// The menu and game share the same 3D model, shader, peel and pulp.
let fruitCover;
function buildCover(){
 const m=model('melon'),scene=new T.Scene();
 const q=new Quat().setFromEuler(new T.Euler(.22,.1,.59)),normal=new V(0,1,0).applyQuaternion(q.clone().invert());
 const shells=bisect(m.geo,normal,.025).map(geo=>{
  let mesh=new T.Mesh(geo,[m.rind,m.flesh]);scene.add(mesh);return mesh
 });
 const decor=Array.from({length:67},(_,i)=>{
  const side=i%2===1?1:-1;
  const x=side*range(.8,2.32),y=range(-.72,.72)*Math.pow(Math.random(),1.13);
  return {x,y,r:range(.002,.016)*(i%8===1?2.45:1),c:i%7?'#fb3044':'#1c0e08',a:range(-.53,.53),v:range(0,TAU)}
 });
 return {scene,shells,decor,q,camera:new T.OrthographicCamera(0,1,1,0,1,5200)}
}
function showHomeDust(){
 if(!fruitCover)fruitCover=buildCover();
 $('hero').append($('world'));
 const w=Math.round(innerWidth*scaleDPR),h=Math.round(innerHeight*scaleDPR);
 if(renderer)renderer.setSize(w,h,false);
 else{$('world').width=w;$('world').height=h}
 $('dust').width=w;$('dust').height=h;
 homeDust.last=-1000;homeDust(performance.now())
}
function homeDust(ms){
 if(homeDust.last&&ms-homeDust.last<(steady?1100:32))return;
 homeDust.last=ms;
 const {scene,shells,decor,q,camera}=fruitCover;
 const t=steady?0:ms/1000,w=innerWidth,h=innerHeight,vertical=w/h<=1.2;
 const cx=vertical?w*.50:w*(w/h>2.7?.724:.753),cy=h*(vertical?.305:.505);
 const u=vertical?Math.min(.304*w,.142*h):Math.min(w*.149,h*.278);
 const angle=.383+.024*Math.sin(.8*t),breathe=Math.sin(1.74*t)*.021;
 const axisX=new V(1,0,0),axisY=new V(0,1,0),axisZ=new V(0,0,1);
 const forward=new Quat().setFromAxisAngle(axisZ,angle);
 camera.right=w;camera.top=h;camera.position.z=2400;camera.updateProjectionMatrix();
 const ctx=$('world');
 if(!renderer){const d=ctx.getContext('2d');d.setTransform(scaleDPR,0,0,scaleDPR,0,0);d.clearRect(0,0,w,h)}
 shells.forEach((m,i)=>{
  let sign=i*2-1;
  m.position.set(sign*(-.19*u),sign*u*(.435+breathe),0).applyQuaternion(forward);
  m.position.x+=cx;m.position.y+=h-cy+u*Math.sin(.95*t)*.028;
  m.quaternion.copy(forward).multiply(new Quat().setFromAxisAngle(axisX,i?-.113-breathe:.61+breathe))
   .multiply(new Quat().setFromAxisAngle(axisY,Math.sin(t*.38)*.21)).multiply(q);
  m.scale.setScalar(u);
  if(!renderer){
   const d=ctx.getContext('2d');d.save();d.translate(m.position.x,h-m.position.y);d.rotate(-angle);
   d.scale(u,sign*u);d.save();d.beginPath();d.arc(0,0,1,Math.PI,TAU);d.clip();d.drawImage(model('melon').skin,-1,-1,2,2);d.restore();
   let r=i?.12:.56;d.drawImage(model('melon').pulp,-1,-r,2,2*r);d.restore()
  }
 });
 if(renderer)renderer.render(scene,camera);
 const c=dustCtx;c.setTransform(scaleDPR,0,0,scaleDPR,0,0);c.clearRect(0,0,w,h);
 c.save();c.translate(cx,cy-Math.sin(.95*t)*u*.028);c.rotate(-angle);c.scale(u,u);
 for(let f of decor){
  const x=f.x+.068*Math.sin(t+f.v),y=f.y+.073*Math.cos(t*.8+f.v);
  c.save();c.translate(x,y);c.rotate(f.a);
  c.globalAlpha=clamp(1-(Math.abs(x)-1.59)*1.45,.12,1);
  let s=f.r;c.drawImage(bubble(f.c),-1.53*s,-s,3.06*s,2*s);c.restore()
 }
 // Asymmetrical blade passing between the two exposed faces.
 const len=Math.min(2.52,(vertical?w*.493:w*.24)/u),x=-len+.1;
 c.translate(0,-.154);
 const fade=c.createLinearGradient(x,0,len,0);
 fade.addColorStop(0,'#eaffaf00');fade.addColorStop(.24,'#d8ff5099');fade.addColorStop(.61,'#fffffe');fade.addColorStop(.84,'#d4ff48d5');fade.addColorStop(1,'#d0ff3000');
 c.fillStyle=fade;
 c.beginPath();c.moveTo(x,0);c.lineTo(.52,-.019);c.lineTo(len,-.039);c.lineTo(.5,.015);c.fill();
 c.beginPath();c.moveTo(x*.86,.07);c.lineTo(.45,.036);c.lineTo(-1.11,.05);c.fill();
 if(!steady){
  let v=(t%4.6)/1.28;
  if(v<1){c.globalCompositeOperation='lighter';c.scale(1,.23);c.drawImage(halo('#daff56'),v*len*2-len-.7,-.58,1.4,1.14)}
 }
 c.restore()
}

const icon=id=>'<svg class="ic"><use href="#i-'+id+'"/></svg>';
const title=text=>'<h1 id="title">'+text+'</h1>';
const numbers=(...values)=>'<div class="numbers">'+values.map(([l,v])=>'<div>'+l+'<b>'+v+'</b></div>').join('')+'</div>';
const btn=(id,text,prime=false)=>'<button id="'+id+'" class="'+(prime?'prime':'')+'">'+text+'</button>';
const timeString=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const toast=msg=>{$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,2500)};
const writes=(el,str)=>{if(el.textContent!==str)el.textContent=str};
function refreshPage(){
 const home=state==='home';document.body.dataset.mode=mode;document.body.dataset.state=state;
 $('home').hidden=!home;$('arena').hidden=home;$('modal').hidden=true;
 $('help').hidden=$('rank').hidden=!home;$('pause').hidden=home;
 $('bar').hidden=!home&&state!=='play';
}
function showHome(){refreshPage();showHomeDust()}
function showBoard(){
 refreshPage();
 $('hud').innerHTML=players.map((p,i)=>'<div class="readout" id="p'+i+'"><div class="value"><strong>0</strong><span>'+icon('cup')+(mode==='duel'?(i?'右侧':'左侧'):stamp(stats[mode][0]?.score||0))+'</span></div><div class="meter">'+icon('flame')+'<i><em></em></i><small></small></div><div class="lives"></div><div class="buff"></div></div>').join('');
 for(let p of players){
  let get=q=>$('p'+p.index).querySelector(q);
  p.view={score:get('strong'),bar:get('em'),text:get('small'),buff:get('.buff'),lives:get('.lives')}
 }
showScore()
}
function showScore(){
 $('arena').classList.toggle('hot',players.some(p=>p.buff.rage>0));
 for(let p of players){
  const b=p.buff,v=p.view;
  $('shade'+p.index).style.opacity=steady?0:Math.max(p.viewFX.dim,p.breaker&&!p.breaker.burst?.86:0);
  writes(v.score,stamp(p.score));
  v.score.style.transform='scale('+(1+p.pop*.42)+')';
  v.bar.style.transform='scaleX('+(b.rage?b.rage/8:p.charge/100)+')';
  writes(v.text,b.rage?'狂热 '+Math.ceil(b.rage)+'s':p.streak>1?p.streak+' 连击':'狂热');
  const buffs=['banana','gem','frost','fire'].filter(k=>b[k]>0).map(k=>'<span style="color:'+catalog[k][3]+'">'+catalog[k][5]+' '+Math.ceil(b[k])+'s</span>').join('');
  if(v.lastBuff!==buffs){v.buff.innerHTML=buffs;v.lastBuff=buffs}
  $('damage').style.opacity=mode==='classic'&&!steady?p.hurt||0:0;
  if(mode==='classic'){
   let status=p.lives+'-'+p.heal+'-'+(p.protect>elapsed);
   if(v.status!==status){
    v.lives.innerHTML=[0,1,2].map(i=>'<span class="'+(i<p.lives?'lit':'lost')+'">'+icon('heart')+'</span>').join('')+
      (p.lives<3?'<small>'+(p.protect>elapsed?'保护中':'回血 '+p.heal+'/12')+'</small>':'');
    v.status=status
   }
  }
 }
 writes($('timer'),timeString(Math.ceil(remaining())));
 $('timebox').classList.toggle('final',stage===4);
 $('progress').style.transform='scaleX('+remaining()/(90+bonus)+')'
}
function panel(html,allowClose=true){
 $('modal').hidden=false;$('close').hidden=!allowClose;$('content').innerHTML=html;$('panel').scrollTop=0;
 document.body.dataset.state=state;
 if(!allowClose)$('bar').hidden=true
}
function showPause(){
 panel(title('已暂停')+'<div class="sub">'+modes[mode]+'　'+timeString(Math.floor(elapsed))+'</div>'+
 '<div class="section"><div class="options">镜头震动'+btn('vibrate',steady?'关':'开')+'</div><div class="options">切割音效'+btn('audioOpt',sound.on?'开':'关')+'</div></div>'+
 '<div class="bottom">'+btn('leave','结算本局')+btn('resume',icon('play')+'继续切',true)+'</div><div class="bottom">'+btn('abandon','返回首页')+btn('restart','重新开始')+'</div>',false);
 $('vibrate').onclick=()=>{steady=!steady;showPause()};$('audioOpt').onclick=()=>{toggleSound();showPause()};
 $('resume').onclick=resume;$('leave').onclick=settle;$('abandon').onclick=home;$('restart').onclick=()=>start(mode)
}
function showResults(record){
 let [a,b]=players,duo=mode==='duel',s=a.score;
 let grade=s>=18000?'SSS':s>=12000?'SS':s>=7500?'S':s>=4000?'A':s>=1500?'B':'C';
 let how=a.lives===0?'生命耗尽':remaining()<=0?'时间到':'主动结算';
 const label=duo&&remaining()>0?'对战未完赛':duo?(s===b.score?'平局':s>b.score?'左侧获胜':'右侧获胜'):(record?'新纪录！':'本局得分');
 const score=duo?'<div class="pair">'+players.map((p,i)=>'<div><span>'+(i?'右侧':'左侧')+'</span><div class="bigScore" style="color:'+(i?'#5ce1ff':'var(--acid)')+'">'+stamp(p.score)+'</div></div>').join('')+'</div>':'<div class="bigScore">'+stamp(s)+'</div>';
 panel(title(label)+'<div class="sub">'+modes[mode]+'　'+how+'　'+timeString(Math.floor(elapsed))+(duo?'':'　评级 '+grade)+'</div>'+score+
  numbers(['切开水果',stamp(duo?a.count+b.count:a.count)],['最高连切',duo?a.record+' / '+b.record:a.record],['狂热次数',duo?a.frenzies+' / '+b.frenzies:a.frenzies])+
  ''+(players.some(p=>p.giantHits)?'<div class="fin">终场狂斩　'+players.map(p=>p.giantHits+' 刀').join(' / ')+'</div>':'')+'<div class="bottom">'+btn('back','返回首页')+btn('again',icon('restart')+'再来一局',true)+'</div>',false);
 $('back').onclick=home;$('again').onclick=()=>start(mode)
}
function rankings(which){
 const rows=stats[which].map((s,i)=>{
  let dt=new Date(s.date);
  return '<div class="rankRow"><b>'+(i+1)+'</b><b>'+stamp(s.score)+'</b><span>'+s.cut+' 连切</span><span>'+(dt.getMonth()+1)+' 月 '+dt.getDate()+' 日</span></div>'
 }).join('');
 panel(title('本机排行榜')+'<div class="tabs">'+Object.keys(modes).map(k=>'<button data-tab="'+k+'" class="'+(k===which?'on':'')+'">'+modes[k]+'</button>').join('')+'</div>'+
 (rows||'<div class="section"><p style="text-align:center">切开水果并结算，留下第一个成绩</p></div>')+
 numbers(['累计切开',stamp(stats.total)],['最高连切',stats.bestCut])+(storage?'':'<p>当前浏览器只能在本次打开时保留记录。</p>'));
 document.querySelectorAll('[data-tab]').forEach(el=>el.onclick=()=>rankings(el.dataset.tab))
}
function instructions(){
 panel(title('玩法与计分')+'<div class="rules">'+
 '<h2>一刀连切</h2><p>手指划过或按住鼠标拖动。一次划中 2 / 3 / 4 / 5 / 6～7 / 8 个及以上，整刀分别得 1.5 / 2 / 3 / 4 / 5 / 8 倍分。一刀切中 3 个亮起青色双刃，5 个迸出金色火花，8 个引来紫金闪电。连击可更快点燃 8 秒狂热，刀锋随之燃起火焰。</p>'+
 '<h2>经典挑战 · 90 秒</h2><p>3 颗心，漏掉普通水果扣 1 颗，随后保护 2 秒。缺心时每切 12 个回 1 颗。特殊果、狂热和水果雨期间免扣心。最后 15 秒积分翻倍。终场来回划动连砍巨瓜，第一刀 500 基础分，再砍每刀 50 基础分，十刀满斩另奖 500 分。</p>'+
 '<h2>双人对战 · 90 秒</h2><p>两人各切一侧，90 秒比总分，需要多点触控屏。没有时间果，不扣心。中途结算不判胜负、不进榜。</p>'+
 '<h2>基础分与特殊果</h2><p>苹果、甜橙 10 分，草莓、猕猴桃 15 分，菠萝 20 分，西瓜 30 分，椰子 50 分，黄金苹果 100 分。</p><p>发光特殊果 30 分。闪电香蕉引来 8 秒水果雨，冰冻西瓜减速 5 秒，钻石果双倍 10 秒，彩虹果清屏，火焰菠萝加宽刀锋 7 秒，时间果加 5 秒，每局最多加 15 秒。</p>'+
 '<h2>快捷键</h2><p>空格或 P 暂停，M 切换音效，F 全屏。车内请停车后体验。</p></div>')
}
function switchIcon(key,id,text){
 $(key).innerHTML=icon(id);$(key).title=text;$(key).setAttribute('aria-label',text)
}
function toggleSound(){
 sound.set(!sound.on);switchIcon('audio',sound.on?'audio':'mute',sound.on?'关闭音效':'打开音效')
}
async function fullscreen(){
 try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
  else if(document.documentElement.webkitRequestFullscreen){if(document.webkitFullscreenElement)document.webkitExitFullscreen();else document.documentElement.webkitRequestFullscreen()}
  else throw Error()
 }catch{toast('当前浏览器不支持全屏')}
}
function updateView(){
 if(state==='home')showHomeDust();
 if(state==='paused'||state==='done')paint()
}
for(let k in modes)$(k).onclick=()=>start(k);
$('pause').onclick=hold;$('wide').onclick=fullscreen;$('audio').onclick=toggleSound;
$('help').onclick=instructions;$('rank').onclick=()=>rankings(mode);
$('close').onclick=()=>{$('modal').hidden=true};
$('modal').onclick=e=>{if(e.target===$('modal')&&state==='home')$('modal').hidden=true};
function togglePause(){if(state==='paused')resume();else if(state==='play')hold()}
document.addEventListener('keydown',e=>{
 if(e.repeat)return;
 if(e.code==='KeyM')toggleSound();else if(e.code==='KeyF')fullscreen();
 else if(['Escape','KeyP','Space'].includes(e.code)){
  if(state==='home'&&e.code==='Escape')$('modal').hidden=true;
  if(state==='paused'||state==='play'){e.preventDefault();togglePause()}
 }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)hold()});
document.addEventListener('fullscreenchange',()=>switchIcon('wide',document.fullscreenElement?'normal':'wide',document.fullscreenElement?'退出全屏':'全屏'));
window.addEventListener('resize',resize);
window.addEventListener('contextmenu',e=>e.preventDefault());
resize();showHome();requestAnimationFrame(tick);
// Prepare the in-game shaders and texture uploads while the menu is on screen.
const warm=Object.keys(catalog);
function preload(){
 if(!warm.length)return;
 const key=warm.shift(),m=model(key);
 if(renderer&&state==='home'){
  renderer.initTexture(m.rind.uniforms.skin.value);
  renderer.initTexture(m.flesh.uniforms.skin.value);
  if(key==='apple'){
   const top=m.top.clone();
   scene.add(top);
   try{
    if(renderer.compileAsync)renderer.compileAsync(scene,camera).catch(()=>{});
    else renderer.compile(scene,camera)
   }finally{scene.remove(top)}
  }
 }
 setTimeout(preload,55)
}
setTimeout(preload,60);
setTimeout(()=>sound.prefetch().catch(()=>{}),400);


})();

