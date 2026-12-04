// BOĞAZ CITY - Aşama 2+ : Modüler açık dünya (map / vehicle / character)
(function(){
var Map = window.MapSys || {};
var Veh = window.VehicleSys || {};
var CH = Map.CH || 240, BL = Map.BL || 60, CMIN = Map.CMIN || -7, CMAX = Map.CMAX || 6;
var ZN = Map.ZN || {sea:'DENİZ',beach:'PLAJ',wild:'DAĞLIK ORMAN',downtown:'ŞEHİR MERKEZİ',mid:'İŞ MERKEZİ',port:'LİMAN',suburb:'MAHALLE'};
var hash = Map.hash || function(x,z){var n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n)};
var coastZ = Map.coastZ || function(x){return 950+120*Math.sin(x/420)+60*Math.sin(x/130+1)};
var mount = Map.mount || function(){return 0};
var H = Map.H || function(){return 0};
var zoneAt = Map.zoneAt || function(){return 'suburb'};
var INS = false;
function setINS(v){ INS=!!v; if(Map.setInside) Map.setInside(v); }
window.__mapFns={zoneAt:zoneAt,H:H};

window.startWorld=function(renderer,S,facade,saveData){
  var doc=document,msg=doc.getElementById('msg');
  doc.body.classList.add('ingame');
  msg.firstElementChild.textContent='HARİTA YÜKLENİYOR';msg.lastElementChild.textContent='Los Santos tarzı açık dünya hazırlanıyor...';msg.style.display='flex';
  var R=[2,3,4][S.quality]||3;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.08;
  if(THREE.SRGBColorSpace)renderer.outputColorSpace=THREE.SRGBColorSpace;
  else renderer.outputEncoding=THREE.sRGBEncoding;
  var scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x3a243b,0.00135);
  var cam=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.5,2400);cam.rotation.order='YXZ';
  var composer=null,bloomP=null;
  if(S.quality>1&&THREE.EffectComposer&&THREE.RenderPass&&THREE.UnrealBloomPass){
    try{var rt=THREE.WebGLMultisampleRenderTarget?new THREE.WebGLMultisampleRenderTarget(innerWidth*renderer.getPixelRatio(),innerHeight*renderer.getPixelRatio()):undefined;
      composer=new THREE.EffectComposer(renderer,rt);composer.addPass(new THREE.RenderPass(scene,cam));
      bloomP=new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth/2,innerHeight/2),.22,.4,.93);composer.addPass(bloomP)}catch(e){composer=null}}
  var sunDir=new THREE.Vector3(-1,.14,.35).normalize();
  var sky=new THREE.Mesh(new THREE.SphereGeometry(2000,24,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{sun:{value:sunDir}},
    vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 v;uniform vec3 sun;float h=clamp(v.y,0.,1.);vec3 c=mix(vec3(.97,.54,.34),vec3(.9,.3,.5),smoothstep(0.,.2,h));c=mix(c,vec3(.12,.09,.32),smoothstep(.15,.7,h));float d=max(dot(v,sun),0.);c+=vec3(1.,.75,.4)*pow(d,6.)*.5+vec3(1.,.85,.5)*pow(d,40.)*.6+vec3(1.,.95,.75)*smoothstep(.9988,.9993,d)*3.;gl_FragColor=vec4(c,1.);}'}));
  scene.add(sky);
  var hemi=new THREE.HemisphereLight(0xffb586,0x1d162c,1.02);scene.add(hemi);
  var sl=new THREE.DirectionalLight(0xffb266,1.85);var SH=S.quality>0;sl.position.set(-120,75,45);sl.castShadow=SH;scene.add(sl);scene.add(sl.target);
  var fillL=new THREE.DirectionalLight(0x6d98ff,0.45);fillL.position.set(110,45,-65);scene.add(fillL);
  if(SH){renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;facade.needsUpdate=true;var shc=sl.shadow.camera;shc.left=shc.bottom=-100;shc.right=shc.top=100;shc.near=1;shc.far=400;
    sl.shadow.mapSize.set(S.quality>1?2048:1024,S.quality>1?2048:1024);sl.shadow.bias=-.0007;sl.shadow.normalBias=.4}
  var water=new THREE.Mesh(new THREE.PlaneGeometry(5000,5000),new THREE.MeshPhongMaterial({color:0x1b598a,specular:0xffc080,shininess:85}));
  water.rotation.x=-Math.PI/2;scene.add(water);

  // === Ücretsiz hazır modeller (vinish.dev CC BY) ===
  var ASSETS={}, assetsReady=false, assetsGroup=new THREE.Group();
  scene.add(assetsGroup);
  function placeAsset(key,x,y,z,rotY,scale){
    if(!ASSETS[key])return null;
    var m=ASSETS[key].clone(true);
    m.position.set(x,y||0,z);
    if(rotY)m.rotation.y=rotY;
    if(scale)m.scale.setScalar(scale);
    m.traverse(function(o){if(o.isMesh){o.castShadow=SH;o.receiveShadow=SH}});
    assetsGroup.add(m);
    var box=new THREE.Box3().setFromObject(m);
    var c=box.getCenter(new THREE.Vector3()), s=box.getSize(new THREE.Vector3());
    assetCols.push([c.x,c.z,Math.max(s.x,1)/2,Math.max(s.z,1)/2,Math.max(s.y,1)]);
    return m;
  }
  function loadFreeMap(done){
    if(typeof THREE.GLTFLoader!=='function'){
      console.warn('GLTFLoader yok');
      if(msg&&msg.lastElementChild)msg.lastElementChild.textContent='GLTFLoader yok — sadece prosedürel harita';
      done();return;
    }
    var loader=new THREE.GLTFLoader();
    var list=[
      ['tower','models/office-tower.glb'],
      ['apt','models/apartment.glb'],
      ['shop','models/corner-shop.glb'],
      ['fuel','models/fuel.glb'],
      ['tree','models/tree.glb'],
      ['lamp','models/lamp.glb'],
      ['sedan','models/sedan.glb'],
      ['bench','models/bench.glb'],
      ['hawaii','models/hawaii.glb']
    ];
    var left=list.length, ok=0;
    function fin(){
      if(ok>0){assetsReady=true;seedReadyDistrict()}
      else if(msg&&msg.lastElementChild){
        msg.lastElementChild.textContent='Modeller yüklenemedi! file:// yerine yerel sunucu kullan (aşağıya bak)';
        console.error('[GTA TÜRK] models/ klasörü index.html yanında mı? Yerel sunucu şart.');
      }
      done();
    }
    list.forEach(function(item){
      loader.load(item[1],function(gltf){
        ASSETS[item[0]]=gltf.scene;ok++;
        if(--left<=0)fin();
      },undefined,function(err){
        console.warn('model yüklenemedi',item[1],err);
        if(--left<=0)fin();
      });
    });
  }
  // Hazır modeller — spawn yakını + sahil kasabası
  function seedReadyDistrict(){
    var n=0;
    // SPAWN ÇEVRESİ (oyuncu hemen görsün) — x~60 z~-540
    if(ASSETS.tower){
      [[40,-500],[100,-500],[70,-460],[-20,-520],[140,-560]].forEach(function(p,i){
        placeAsset('tower',p[0],0,p[1],i*.5,1);n++;
      });
    }
    if(ASSETS.apt){
      [[-40,-480],[160,-480],[20,-580],[120,-600],[-60,-560]].forEach(function(p,i){
        placeAsset('apt',p[0],0,p[1],(i%2)*Math.PI/2,1);n++;
      });
    }
    if(ASSETS.shop){
      [[50,-530],[90,-530],[30,-550]].forEach(function(p,i){
        placeAsset('shop',p[0],0,p[1],i*1.1,1.15);n++;
      });
    }
    if(ASSETS.fuel){placeAsset('fuel',180,-540,0,0,1);n++}
    if(ASSETS.tree){
      for(var i=0;i<8;i++)placeAsset('tree',20+i*18,-510+(i%3)*12,0,0,1.2+Math.random()*.3);
    }
    // HAWAII BEACH TOWN — sahil (F ile uçarak / T teleport)
    if(ASSETS.hawaii){
      var h=ASSETS.hawaii.clone(true);
      h.position.set(-80,0,780);
      h.scale.setScalar(1.2);
      h.traverse(function(o){if(o.isMesh){o.castShadow=SH;o.receiveShadow=SH}});
      assetsGroup.add(h);
      var box=new THREE.Box3().setFromObject(h);
      var c=box.getCenter(new THREE.Vector3()), s=box.getSize(new THREE.Vector3());
      assetCols.push([c.x,c.z,s.x/2,s.z/2,Math.min(s.y,20)]);
      n++;
      // İşaret: büyük sarı kutu + yön
      var marker=new THREE.Mesh(new THREE.BoxGeometry(8,40,8),new THREE.MeshBasicMaterial({color:0xffcc00}));
      marker.position.set(-80,25,780);assetsGroup.add(marker);
    }
    console.log('[GTA TÜRK] Hazır harita yüklendi, model sayısı yaklaşık',n);
    if(msg&&msg.lastElementChild)msg.lastElementChild.textContent='Hazır harita OK — spawn çevresinde kuleler var. Sahil kasabası: T tuşu';
    // T = teleport sahil kasabası
    window.__teleportBeach=function(){
      if(typeof pl==='undefined')return;
      pl.x=-60;pl.z=740;pl.y=H(pl.x,pl.z)+1;pl.vx=pl.vz=0;
    };
  }

  // Dokular
  function roadTex(base,extra){var c=doc.createElement('canvas');c.width=c.height=512;var g=c.getContext('2d');
    g.fillStyle='#1b1824';g.fillRect(0,0,512,512);
    for(var n=0;n<2400;n++){var gx=(Math.random()*512)|0,gy=(Math.random()*512)|0;g.fillStyle=n%2?'rgba(255,255,255,.04)':'rgba(0,0,0,.07)';g.fillRect(gx,gy,2,2)}
    g.fillStyle='#756f87';g.fillRect(52,52,408,408);g.fillStyle=base;g.fillRect(68,68,376,376);
    g.fillStyle='#f0c43c';for(var k=0;k<512;k+=64){g.fillRect(k,0,32,6);g.fillRect(k,506,32,6);g.fillRect(0,k,6,32);g.fillRect(506,k,6,32)}
    g.fillStyle='rgba(255,255,255,.86)';
    for(var q=0;q<5;q++){g.fillRect(72,6+q*10,32,6);g.fillRect(408,6+q*10,32,6);g.fillRect(72,460+q*10,32,6);g.fillRect(408,460+q*10,32,6);
      g.fillRect(6+q*10,72,6,32);g.fillRect(6+q*10,408,6,32);g.fillRect(460+q*10,72,6,32);g.fillRect(460+q*10,408,6,32)}
    if(extra)extra(g);
    var t=new THREE.CanvasTexture(c);t.anisotropy=8;return t}
  var roadU=new THREE.MeshPhongMaterial({map:roadTex('#4d4663'),specular:0x554433,shininess:28}),roadS=new THREE.MeshLambertMaterial({map:roadTex('#527c3b')});
  var lotMat=new THREE.MeshPhongMaterial({map:roadTex('#32303c',function(g){var K=512/60,X=function(x){return (x+30)*K},Z=function(z){return (30-z)*K};
    g.fillStyle='#446e33';g.fillRect(X(-21),Z(3),X(21)-X(-21),Z(-3)-Z(3));
    g.fillStyle='rgba(255,255,255,.85)';
    [[-22,-16.5],[-10,-4.5],[4.5,10],[16.5,22]].forEach(function(r){for(var k=0;k<=14;k++)g.fillRect(X(-19.6+k*2.8)-1,Z(r[1]),2,Z(r[0])-Z(r[1]))})})});
  lotMat.specular.setHex(0x554433);lotMat.shininess=28;
  var vcMat=new THREE.MeshLambertMaterial({vertexColors:true});
  var carMat=new THREE.MeshPhongMaterial({vertexColors:true,shininess:95,specular:0xa89278});

  // Birleştirme (merge) yardımcıları
  var BOX=new THREE.BoxGeometry(1,1,1),CONE=new THREE.ConeGeometry(.5,1,5),PYR=new THREE.ConeGeometry(.7071,1,4);PYR.rotateY(Math.PI/4);
  var col=new THREE.Color();
  function mk(f){return{P:[],N:[],U:[],C:[],I:[],o:0,F:f}}
  function add(S,g,x,y,z,sx,sy,sz,hex,plain,rx){
    var p=g.attributes.position.array,n=g.attributes.normal.array,u=g.attributes.uv.array,ix=g.index.array,cnt=p.length/3;col.setHex(hex);
    for(var v=0;v<cnt;v++){
      var lx=p[v*3]*sx,ly=(p[v*3+1]+.5)*sy,lz=p[v*3+2]*sz,nx=n[v*3],ny=n[v*3+1],nz=n[v*3+2];
      if(rx){var cr=Math.cos(rx),sr=Math.sin(rx),tt=ly*cr-lz*sr;lz=ly*sr+lz*cr;ly=tt;tt=ny*cr-nz*sr;nz=ny*sr+nz*cr;ny=tt}
      S.P.push(lx+x,ly+y,lz+z);S.N.push(nx,ny,nz);S.C.push(col.r,col.g,col.b);
      if(S.F){var f=(v/4)|0,uu=.02,vv=.02;if(!plain&&f!==2&&f!==3){uu=u[v*2]*((f<2?sz:sx)/17.6);vv=u[v*2+1]*sy/28}S.U.push(uu,vv)}
    }
    for(var q=0;q<ix.length;q++)S.I.push(ix[q]+S.o);S.o+=cnt;
  }
  function quad(S,x,z){var o=S.o;
    S.P.push(x-30,.06,z-30,x-30,.06,z+30,x+30,.06,z+30,x+30,.06,z-30);
    for(var k=0;k<4;k++)S.N.push(0,1,0);S.U.push(0,0,0,1,1,1,1,0);S.I.push(o,o+1,o+3,o+1,o+2,o+3);S.o+=4}
  function fin(S,mat){if(!S.P.length)return null;var g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(S.P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(S.N,3));
    if(S.U.length)g.setAttribute('uv',new THREE.Float32BufferAttribute(S.U,2));
    if(S.C.length)g.setAttribute('color',new THREE.Float32BufferAttribute(S.C,3));
    g.setIndex(S.I);return new THREE.Mesh(g,mat)}

  var curCols=[],assetCols=[],carsAll=[],genSet={},curGen=false,shopsAll=[],pedsAll=[];
  var pedShirt=[0x2563eb,0xdc2626,0x16a34a,0xd97706,0x7c3aed,0xf8fafc,0x0d9488,0x1e293b,0xea580c,0x0891b2],
      pedPants=[0x1e293b,0x334155,0x27272a,0x1f2937,0x3f3f46,0x44403c],
      pedSkin=[0xc99a78,0xd4a574,0xb07850,0xe0b090,0x8d5524,0xf1c27d,0xc68642,0xffdbac],
      pedHair=[0x1a1a1a,0x2c1a0e,0x4a3728,0x6b4423,0xc4a35a,0x3b2f2f,0x111111,0x8b4513,0xd4d4d4,0x1c1917];
  // Prosedürel yüz dokusu (farklı cilt / saç / göz)
  var faceCache={};
  function makeFaceTex(skinHex,hairHex,seed){
    var key=skinHex+'_'+hairHex+'_'+(seed|0);
    if(faceCache[key])return faceCache[key];
    var c=doc.createElement('canvas');c.width=64;c.height=64;var g=c.getContext('2d');
    function hx(n){return '#'+('000000'+(n>>>0).toString(16)).slice(-6)}
    // Cilt
    g.fillStyle=hx(skinHex);g.fillRect(0,0,64,64);
    // Hafif yanak tonu
    g.fillStyle='rgba(200,80,80,.12)';g.beginPath();g.arc(18,38,10,0,7);g.fill();g.beginPath();g.arc(46,38,10,0,7);g.fill();
    // Saç üst şerit
    g.fillStyle=hx(hairHex);g.fillRect(0,0,64,14);
    // Saç yanlar
    g.fillRect(0,14,8,22);g.fillRect(56,14,8,22);
    // Kaş
    g.fillStyle=hx(hairHex);
    g.fillRect(14,24,12,3);g.fillRect(38,24,12,3);
    // Göz beyazı
    g.fillStyle='#fff';g.fillRect(15,30,10,7);g.fillRect(39,30,10,7);
    // İris
    var eyeC=['#2a1a0a','#1a3a5c','#3a5a2a','#4a2a1a'][(seed|0)%4];
    g.fillStyle=eyeC;g.fillRect(17,31,6,5);g.fillRect(41,31,6,5);
    // Göz bebeği
    g.fillStyle='#000';g.fillRect(19,32,3,3);g.fillRect(43,32,3,3);
    // Burun
    g.fillStyle='rgba(0,0,0,.15)';g.fillRect(30,36,4,8);
    g.fillStyle='rgba(0,0,0,.1)';g.fillRect(28,42,8,3);
    // Ağız
    g.fillStyle='#a05050';g.fillRect(24,50,16,4);
    g.fillStyle='rgba(255,255,255,.35)';g.fillRect(26,50,12,1.5);
    // Kulak gölgesi
    g.fillStyle='rgba(0,0,0,.08)';g.fillRect(0,28,6,14);g.fillRect(58,28,6,14);
    var t=new THREE.CanvasTexture(c);t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;
    faceCache[key]=t;return t;
  }
  function mkPedHead(sk,hr,seed){
    var mat=new THREE.MeshLambertMaterial({map:makeFaceTex(sk,hr,seed)});
    var side=new THREE.MeshLambertMaterial({color:sk});
    var top=new THREE.MeshLambertMaterial({color:hr});
    var geo=new THREE.BoxGeometry(.22,.24,.22);
    var m=new THREE.Mesh(geo,[side,side,top,side,mat,side]); // +x -x +y -y +z -z
    return m;
  }
  function spawnPed(x,z,rn){
    if(pedsAll.length>50)return;
    var y=H(x,z);if(y<-.3)return;
    var g=new THREE.Group();
    var sh=pedShirt[(rn()*pedShirt.length)|0],pa=pedPants[(rn()*pedPants.length)|0];
    var sk=pedSkin[(rn()*pedSkin.length)|0],hr=pedHair[(rn()*pedHair.length)|0];
    var seed=(rn()*1000)|0;
    // Bacaklar
    var l1=new THREE.Mesh(new THREE.BoxGeometry(.13,.72,.13),new THREE.MeshLambertMaterial({color:pa}));l1.position.set(-.09,.36,0);
    var l2=new THREE.Mesh(new THREE.BoxGeometry(.13,.72,.13),new THREE.MeshLambertMaterial({color:pa}));l2.position.set(.09,.36,0);
    // Ayakkabı
    var s1=new THREE.Mesh(new THREE.BoxGeometry(.14,.08,.2),new THREE.MeshLambertMaterial({color:0x1a1a1a}));s1.position.set(-.09,.04,.02);
    var s2=new THREE.Mesh(new THREE.BoxGeometry(.14,.08,.2),new THREE.MeshLambertMaterial({color:0x1a1a1a}));s2.position.set(.09,.04,.02);
    // Gövde
    var to=new THREE.Mesh(new THREE.BoxGeometry(.38,.52,.2),new THREE.MeshLambertMaterial({color:sh}));to.position.set(0,1.02,0);
    // Kollar
    var a1=new THREE.Mesh(new THREE.BoxGeometry(.1,.42,.1),new THREE.MeshLambertMaterial({color:sh}));a1.position.set(-.26,1.0,0);
    var a2=new THREE.Mesh(new THREE.BoxGeometry(.1,.42,.1),new THREE.MeshLambertMaterial({color:sh}));a2.position.set(.26,1.0,0);
    // Eller
    var h1=new THREE.Mesh(new THREE.BoxGeometry(.08,.08,.08),new THREE.MeshLambertMaterial({color:sk}));h1.position.set(-.26,.76,0);
    var h2=new THREE.Mesh(new THREE.BoxGeometry(.08,.08,.08),new THREE.MeshLambertMaterial({color:sk}));h2.position.set(.26,.76,0);
    // Boyun
    var nk=new THREE.Mesh(new THREE.BoxGeometry(.1,.08,.1),new THREE.MeshLambertMaterial({color:sk}));nk.position.set(0,1.32,0);
    // Kafa + yüz
    var hd=mkPedHead(sk,hr,seed);hd.position.set(0,1.50,0);
    // Saç parçası (üst)
    var hair=new THREE.Mesh(new THREE.BoxGeometry(.23,.08,.23),new THREE.MeshLambertMaterial({color:hr}));hair.position.set(0,1.64,0);
    g.add(l1,l2,s1,s2,to,a1,a2,h1,h2,nk,hd,hair);
    g.position.set(x,y,z);scene.add(g);
    pedsAll.push({g:g,l1:l1,l2:l2,a1:a1,a2:a2,x:x,z:z,h:rn()*Math.PI*2,ph:rn()*6,sp:1.4+rn()*.9,turnT:1+rn()*3});
  }
  var CT = {
    sedan:{L:4.6,W:1.85,bh:.5,ch:.56,cl:.5,cz:-.2,rf:.3,rr:.28,wb:1.45,vmax:44,pm:110,mu:1.05,y0:.2,brakeForce:14,drag:0.00085,roll:0.55,steerSpeed:9,steerReturn:12,maxSteer:0.58},
    suv:{L:4.8,W:1.98,bh:.7,ch:.74,cl:.56,cz:-.3,rf:.4,rr:.42,wb:1.5,vmax:40,pm:90,mu:.98,y0:.3,brakeForce:16,drag:0.0011,roll:0.7,steerSpeed:7.5,steerReturn:10,maxSteer:0.52},
    sport:{L:4.3,W:1.92,bh:.42,ch:.42,cl:.42,cz:-.1,rf:.22,rr:.22,wb:1.35,vmax:58,pm:210,mu:1.3,y0:.14,sp:1,brakeForce:18,drag:0.0007,roll:0.4,steerSpeed:11,steerReturn:14,maxSteer:0.62},
    hatch:{L:3.8,W:1.72,bh:.52,ch:.6,cl:.62,cz:-.4,rf:.36,rr:.46,wb:1.2,vmax:40,pm:85,mu:1.0,y0:.2,brakeForce:13,drag:0.0009,roll:0.6,steerSpeed:10,steerReturn:13,maxSteer:0.6},
    // Özel arabalar — fotoğraflara yakın
    lambo:{L:4.5,W:2.05,bh:.38,ch:.38,cl:.45,cz:-.05,rf:.18,rr:.2,wb:1.32,vmax:72,pm:320,mu:1.45,y0:.1,sp:1,brakeForce:22,drag:0.00055,roll:0.3,steerSpeed:12,steerReturn:15,maxSteer:0.58,special:1,color:0xff6a00},
    gwagon:{L:4.7,W:2.05,bh:.85,ch:.85,cl:.7,cz:-.15,rf:.45,rr:.45,wb:1.48,vmax:42,pm:160,mu:1.1,y0:.42,brakeForce:17,drag:0.0013,roll:0.85,steerSpeed:7,steerReturn:9,maxSteer:0.5,special:1,color:0x6b1a2a},
    bmw3:{L:4.7,W:1.88,bh:.48,ch:.52,cl:.52,cz:-.15,rf:.28,rr:.32,wb:1.42,vmax:52,pm:180,mu:1.2,y0:.18,brakeForce:16,drag:0.00075,roll:0.45,steerSpeed:10,steerReturn:13,maxSteer:0.55,special:1,color:0xf2f2f2}
  };
  // Veh.CT üzerine yaz
  if(Veh.CT){for(var k in CT)Veh.CT[k]=CT[k];CT=Veh.CT}
  var CC = (Veh.CC) || [0xc0392b,0x2c3e50,0xecf0f1,0x7f8c8d,0x1e8449,0xf1c40f,0x8e44ad,0x2980b9,0x151515,0x6e2c1f];
  var GR = (Veh.GR) || [0.18,0.32,0.48,0.65,0.80,0.95];
  // Özel renkler (ci index yerine fixed)
  var SPECIAL_COLORS={lambo:0xff6a00,gwagon:0x6b1a2a,bmw3:0xf5f5f5};
  var WHEEL=new THREE.CylinderGeometry(.5,.5,1,12);WHEEL.rotateZ(Math.PI/2);
  function extGeo(cmds,W,bev,zmin,zmax,ymin,ymax){
    var sh=new THREE.Shape();cmds.forEach(function(c){if(c[0]==='M')sh.moveTo(c[1],c[2]);else if(c[0]==='L')sh.lineTo(c[1],c[2]);else sh.quadraticCurveTo(c[1],c[2],c[3],c[4])});
    var g=new THREE.ExtrudeGeometry(sh,{depth:1,bevelEnabled:true,bevelThickness:bev,bevelSize:bev,bevelSegments:2,curveSegments:4}),p=g.attributes.position.array,i,mnx=1e9,mxx=-1e9,mny=1e9,mxy=-1e9,mnz=1e9,mxz=-1e9;
    for(i=0;i<p.length;i+=3){mnx=Math.min(mnx,p[i]);mxx=Math.max(mxx,p[i]);mny=Math.min(mny,p[i+1]);mxy=Math.max(mxy,p[i+1]);mnz=Math.min(mnz,p[i+2]);mxz=Math.max(mxz,p[i+2])}
    for(i=0;i<p.length;i+=3){var sx=p[i],sy=p[i+1],ez=p[i+2];p[i]=-((ez-(mnz+mxz)/2)/(mxz-mnz))*W;p[i+1]=ymin+(sy-mny)/(mxy-mny)*(ymax-ymin);p[i+2]=zmin+(sx-mnx)/(mxx-mnx)*(zmax-zmin)}
    g.computeVertexNormals();return g}
  function addExt(S,g,cf){var p=g.attributes.position.array,nm=g.attributes.normal.array,cnt=p.length/3,sm={},i,k,e,l;
    for(i=0;i<cnt;i++){k=Math.round(p[i*3]*500)+','+Math.round(p[i*3+1]*500)+','+Math.round(p[i*3+2]*500);e=sm[k]||(sm[k]=[0,0,0]);e[0]+=nm[i*3];e[1]+=nm[i*3+1];e[2]+=nm[i*3+2]}
    for(i=0;i<cnt;i++){k=Math.round(p[i*3]*500)+','+Math.round(p[i*3+1]*500)+','+Math.round(p[i*3+2]*500);e=sm[k];l=Math.hypot(e[0],e[1],e[2])||1;
      col.setHex(cf(p[i*3],p[i*3+1],p[i*3+2],nm[i*3],nm[i*3+1],nm[i*3+2]));
      S.P.push(p[i*3],p[i*3+1],p[i*3+2]);S.N.push(e[0]/l,e[1]/l,e[2]/l);S.C.push(col.r,col.g,col.b);S.I.push(S.o+i)}S.o+=cnt}

  // ========== ÖZEL ARABALAR (fotoğraf referanslı) ==========
  function carPartsLambo(S,T,c,gl,wh){
    // Huracán STO tarzı: çok alçak wedge, Y-far, hex yan, büyük arka kanat
    var y0=T.y0,W=T.W,L=T.L,hl=L/2,bh=T.bh,ch=T.ch,dk=0x0a0a0c,blk=0x111114,s,sx,sz;
    // Alt şasi
    add(S,BOX,0,y0+.04,0,W*.96,.08,L*.94,dk);
    // Ana gövde — önde ince, arkada biraz daha yüksek (wedge)
    add(S,BOX,0,y0+.18,hl*.15,W*.98,bh*.7,L*.7,c);
    add(S,BOX,0,y0+.22,-hl*.25,W*.96,bh*.85,L*.55,c);
    // Ön burun / kaput
    add(S,BOX,0,y0+bh*.55,hl*.55,W*.88,bh*.45,L*.35,c);
    add(S,BOX,0,y0+bh*.35,hl*.75,W*.75,bh*.25,L*.18,c);
    // Kabin camı (orta-arka)
    add(S,BOX,0,y0+bh+.18,-.05,W*.7,ch*.65,L*.38,gl);
    // Tavan şeridi
    add(S,BOX,0,y0+bh+ch*.55,-.05,W*.55,ch*.22,L*.28,c);
    // C-pillar / arka cam çerçevesi
    add(S,BOX,0,y0+bh+.2,-hl*.35,W*.72,ch*.4,L*.12,c);
    // Yan hex intake paneller (siyah)
    for(s=-1;s<=1;s+=2){
      add(S,BOX,s*(W/2+.01),y0+bh*.5,hl*.05,.06,.32,.7,blk);
      for(var i=0;i<5;i++)add(S,BOX,s*(W/2+.04),y0+bh*.28+i*.07,hl*.05-i*.04,.03,.04,.1,0x2a2a32);
      // Kapı çizgisi
      add(S,BOX,s*(W/2+.005),y0+bh*.45,-.1,.02,bh*.5,.015,0x0e0e12);
    }
    // Ön splitter (siyah agresif)
    add(S,BOX,0,y0+.05,hl+.08,W*1.05,.05,.22,blk);
    add(S,BOX,0,y0+.08,hl+.18,W*.55,.04,.1,0x0c0c10);
    for(s=-1;s<=1;s+=2)add(S,BOX,s*W*.42,y0+.1,hl+.12,.18,.08,.14,blk);
    // Y-şekilli LED farlar
    for(s=-1;s<=1;s+=2){
      add(S,BOX,s*W*.28,y0+bh*.5,hl+.02,.42,.14,.07,0x0c0c10);
      add(S,BOX,s*W*.28,y0+bh*.52,hl+.05,.32,.05,.03,0xfff0b0);
      add(S,BOX,s*W*.18,y0+bh*.42,hl+.04,.14,.04,.03,0xfff0b0);
      add(S,BOX,s*W*.35,y0+bh*.42,hl+.04,.1,.04,.03,0xfff0b0);
    }
    // Büyük arka kanat
    add(S,BOX,0,y0+bh+ch+.22,-hl+.2,W*1.0,.05,.28,blk);
    add(S,BOX,0,y0+bh+ch+.08,-hl+.32,W*.25,.28,.06,blk);
    for(s=-1;s<=1;s+=2){
      add(S,BOX,s*W*.42,y0+bh+ch*.4,-hl+.22,.06,.45,.1,blk);
      add(S,BOX,s*W*.42,y0+bh+ch*.7,-hl+.18,.06,.2,.16,blk);
    }
    // Arka stop şeridi
    for(s=-1;s<=1;s+=2)add(S,BOX,s*W*.32,y0+bh*.55,-hl-.02,.5,.1,.05,0xaa1515);
    // Difüzör + egzoz
    add(S,BOX,0,y0+.08,-hl-.06,W*.9,.12,.14,blk);
    for(s=-1;s<=1;s+=2){
      add(S,BOX,s*W*.22,y0+.1,-hl-.1,.1,.08,.12,0x1a1a1e);
      add(S,BOX,s*W*.22,y0+.12,-hl-.14,.07,.06,.04,0x333338);
    }
    // Yan etek
    for(s=-1;s<=1;s+=2)add(S,BOX,s*(W/2+.02),y0+.1,0,.05,.08,L*.65,blk);
    // Ayna
    for(s=-1;s<=1;s+=2)add(S,BOX,s*(W/2+.08),y0+bh+.15,hl*.15,.1,.06,.16,blk);
    // Jantlar (bronz)
    for(sx=-1;sx<=1;sx+=2)for(sz=-1;sz<=1;sz+=2){
      var wx=sx*(W/2-.06),wz=sz*T.wb;
      add(S,BOX,sx*(W/2-.015),y0+.02,wz,.06,.4,.9,0x0a0a0d);
      if(wh){add(S,WHEEL,wx,0,wz,.3,.82,.82,0x111111);add(S,WHEEL,wx+sx*.03,.13,wz,.31,.52,.52,0xb08040)}
    }
  }
  function carPartsGWagon(S,T,c,gl,wh){
    // G-Class: kutu, yüksek, dikey ızgara, yuvarlak far, siyah tavan
    var y0=T.y0,W=T.W,L=T.L,hl=L/2,bh=T.bh,ch=T.ch,dk=0x0c0c0e,blk=0x0a0a0a,s,sx,sz;
    // Alt / basamak altı
    add(S,BOX,0,y0+.05,0,W*.92,.18,L*.9,dk);
    // Ana kutu gövde — neredeyse dikdörtgen
    add(S,BOX,0,y0+bh*.5,0,W,bh,L*.98,c);
    // Siyah tavan
    add(S,BOX,0,y0+bh+ch*.2,0,W*1.0,ch*.35,L*.94,0x1a1a1a);
    // Dik cam bandı
    add(S,BOX,0,y0+bh*.9,0,W*.94,ch*.5,L*.78,gl);
    // Ön ızgara paneli (siyah)
    add(S,BOX,0,y0+bh*.55,hl+.01,W*.72,.5,.1,blk);
    // Dikey krom çubuklar (AMG tarzı)
    for(var i=-4;i<=4;i++)add(S,BOX,i*.065,y0+bh*.55,hl+.06,.03,.42,.05,0xd0d0d8);
    // Yuvarlak farlar (parlak halka)
    for(s=-1;s<=1;s+=2){
      add(S,BOX,s*W*.4,y0+bh*.55,hl+.05,.32,.32,.12,0x111111);
      add(S,BOX,s*W*.4,y0+bh*.55,hl+.1,.24,.24,.08,0xe8f4ff);
      add(S,BOX,s*W*.4,y0+bh*.55,hl+.13,.12,.12,.05,0xffffff);
    }
    // Ön siyah tampon + koruma
    add(S,BOX,0,y0+.18,hl+.08,W*1.05,.32,.24,blk);
    add(S,BOX,0,y0+.22,hl+.18,W*.55,.14,.12,0x151515);
    for(s=-1;s<=1;s+=2)add(S,BOX,s*W*.38,y0+.2,hl+.14,.22,.16,.14,blk);
    // Arka stop yatay
    add(S,BOX,0,y0+bh*.72,-hl-.02,W*.95,.14,.07,0x8a1515);
    for(s=-1;s<=1;s+=2)add(S,BOX,s*W*.42,y0+bh*.72,-hl-.03,.22,.16,.07,0xaa2020);
    // Yan basamaklar
    for(s=-1;s<=1;s+=2)add(S,BOX,s*(W/2+.05),y0+.14,0,.1,.1,L*.6,0x1a1a1a);
    // Kapı derzleri (2 kapı her yan)
    for(s=-1;s<=1;s+=2){
      add(S,BOX,s*(W/2+.008),y0+bh*.5,.4,.02,bh*.75,.02,0x0e0e12);
      add(S,BOX,s*(W/2+.008),y0+bh*.5,-.35,.02,bh*.75,.02,0x0e0e12);
    }
    // Aynalar (siyah büyük)
    for(s=-1;s<=1;s+=2)add(S,BOX,s*(W/2+.1),y0+bh+.05,.6,.14,.1,.2,blk);
    // Çatı rayı
    for(s=-1;s<=1;s+=2)add(S,BOX,s*W*.35,y0+bh+ch*.4,0,.06,.06,L*.7,0x222226);
    // Jantlar (büyük siyah)
    for(sx=-1;sx<=1;sx+=2)for(sz=-1;sz<=1;sz+=2){
      var wx=sx*(W/2-.04),wz=sz*T.wb;
      add(S,BOX,sx*(W/2-.015),y0+.08,wz,.07,.6,1.05,0x0a0a0d);
      if(wh){add(S,WHEEL,wx,0,wz,.34,.9,.9,0x111111);add(S,WHEEL,wx+sx*.035,.16,wz,.35,.58,.58,0x2a2a2e)}
    }
  }
  function carPartsBMW(S,T,c,gl,wh){
    // BMW 3 Series G20: zarif sedan, böbrek ızgara, ince far, krom çizgi
    var y0=T.y0,W=T.W,L=T.L,hl=L/2,bh=T.bh,ch=T.ch,dk=0x0e0e10,blk=0x111114,s,sx,sz;
    add(S,BOX,0,y0+.05,0,W*.95,.1,L*.95,dk);
    // Gövde
    add(S,BOX,0,y0+bh*.48,0,W,bh,L*.92,c);
    // Kaput
    add(S,BOX,0,y0+bh*.85,hl*.4,W*.9,.08,.55,c);
    // Kabin camı
    add(S,BOX,0,y0+bh+.12,-.1,W*.8,ch*.55,L*.5,gl);
    // Tavan
    add(S,BOX,0,y0+bh+ch*.48,-.1,W*.72,ch*.28,L*.42,c);
    // Böbrek ızgara (çift, belirgin)
    add(S,BOX,-.14,y0+bh*.52,hl+.01,.26,.32,.1,blk);
    add(S,BOX,.14,y0+bh*.52,hl+.01,.26,.32,.1,blk);
    for(var i=-3;i<=3;i++){
      add(S,BOX,-.14,y0+bh*.52+i*.035,hl+.06,.2,.02,.04,0x3a3a40);
      add(S,BOX,.14,y0+bh*.52+i*.035,hl+.06,.2,.02,.04,0x3a3a40);
    }
    // İnce LED farlar (uzun yatay)
    for(s=-1;s<=1;s+=2){
      add(S,BOX,s*W*.38,y0+bh*.55,hl+.03,.48,.1,.07,0x0c0c10);
      add(S,BOX,s*W*.38,y0+bh*.56,hl+.06,.4,.045,.03,0xe8f4ff);
      add(S,BOX,s*W*.3,y0+bh*.52,hl+.05,.12,.04,.03,0xffffff);
    }
    // Ön tampon + alt ızgara
    add(S,BOX,0,y0+.12,hl+.05,W*1.0,.2,.18,c);
    add(S,BOX,0,y0+.1,hl+.12,W*.42,.1,.1,0x1a1a1e);
    for(s=-1;s<=1;s+=2)add(S,BOX,s*W*.38,y0+.12,hl+.1,.28,.1,.12,blk);
    // Arka L-stop
    for(s=-1;s<=1;s+=2){
      add(S,BOX,s*W*.4,y0+bh*.62,-hl-.02,.36,.12,.06,0x8a1515);
      add(S,BOX,s*W*.5,y0+bh*.55,-hl-.02,.1,.24,.06,0xaa2020);
    }
    // Krom cam çizgisi
    add(S,BOX,0,y0+bh+.01,-.05,W*.86,.025,L*.52,0xc8c8d0);
    // Ayna (gövde renginde)
    for(s=-1;s<=1;s+=2)add(S,BOX,s*(W/2+.07),y0+bh+.12,.45,.11,.08,.18,c);
    // Kapı çizgisi
    for(s=-1;s<=1;s+=2){
      add(S,BOX,s*(W/2+.005),y0+bh*.5,.2,.015,bh*.6,.015,0x0e0e12);
      add(S,BOX,s*(W/2+.005),y0+bh*.5,-.35,.015,bh*.6,.015,0x0e0e12);
    }
    // Jantlar (gümüş)
    for(sx=-1;sx<=1;sx+=2)for(sz=-1;sz<=1;sz+=2){
      var wx=sx*(W/2-.07),wz=sz*T.wb;
      add(S,BOX,sx*(W/2-.015),y0+.02,wz,.05,.48,.92,0x0a0a0d);
      if(wh){add(S,WHEEL,wx,0,wz,.28,.78,.78,0x111111);add(S,WHEEL,wx+sx*.025,.13,wz,.29,.5,.5,0xc8c8d0)}
    }
  }
  function carParts(S,T,c,gl,wh){
    // Önce tip adıyla yönlendir (güvenilir)
    var tn=null;
    for(var k in CT){if(CT[k]===T){tn=k;break}}
    if(tn==='lambo'||(T&&T.special&&T.color===0xff6a00)){carPartsLambo(S,T,c,gl,wh);return}
    if(tn==='gwagon'||(T&&T.special&&T.y0>0.35)){carPartsGWagon(S,T,c,gl,wh);return}
    if(tn==='bmw3'||(T&&T.special&&T.vmax>48&&T.vmax<60&&!T.sp)){carPartsBMW(S,T,c,gl,wh);return}
    var y0=T.y0,W=T.W,L=T.L,bh=T.bh,ch=T.ch,cl=L*T.cl,cz=T.cz,dk=0x1a1b20,yb=y0+bh+.04,zf=cz+cl/2,zr=cz-cl/2,rzf=cz+cl*T.rf,rzr=cz-cl*T.rr,zb=zf+.1,zbr=zr-.1,hl=L/2,gb,gc,s,sx,sz;
    try{
      gb=extGeo([['M',-hl,.1],['L',-hl,yb-.2],['Q',-hl,yb,-hl+.35,yb],['L',hl-.55,yb],['Q',hl,yb,hl,yb-.22],['L',hl,.1],['L',-hl,.1]],W,.1,-hl,hl,y0,yb);
      gc=extGeo([['M',zbr,0],['L',rzr-.06,ch*.9],['Q',rzr,ch,rzr+.18,ch],['L',rzf-.18,ch],['Q',rzf,ch,rzf+.06,ch*.9],['L',zb,0],['L',zbr,0]],W*.84,.05,zbr,zb,yb-.03,yb+ch);
    }catch(e){carPartsBox(S,T,c,gl,wh);return}
    addExt(S,gb,function(){return c});addExt(S,gc,function(x,y,z,nx,ny){return ny>.82?c:gl});
    add(S,BOX,0,y0+.12,hl,W*.62,bh*.5,.05,0x0c0c10);add(S,BOX,0,y0,hl-.04,W*1.0,.2,.14,dk);add(S,BOX,0,y0,-hl+.04,W*1.0,.2,.14,dk);
    add(S,BOX,0,y0+.14,hl+.02,.5,.12,.02,0xf2f2f2);add(S,BOX,0,y0+.14,-hl-.02,.5,.12,.02,0xf2f2f2);
    for(s=-1;s<=1;s+=2){
      add(S,BOX,s*W*.33,y0+bh*.6,hl,.4,.14,.06,0xfff4cc);add(S,BOX,s*W*.33,y0+bh*.6,-hl,.42,.14,.06,0x8a1212);
      add(S,BOX,s*(W/2+.05),yb+.06,zf-.05,.12,.1,.2,c);
      add(S,BOX,s*(W/2+.003),y0+.12,cz+cl*.25,.012,bh*.6,.02,0x0e0e12);add(S,BOX,s*(W/2+.003),y0+.12,cz-cl*.25,.012,bh*.6,.02,0x0e0e12)}
    if(T.sp){add(S,BOX,0,yb+.2,-hl+.25,W*.9,.05,.28,0x101014);for(s=-1;s<=1;s+=2)add(S,BOX,s*W*.36,yb,-hl+.25,.05,.2,.2,0x101014)}
    for(sx=-1;sx<=1;sx+=2)for(sz=-1;sz<=1;sz+=2){var wx=sx*(W/2-.1),wz=sz*T.wb;
      add(S,BOX,sx*(W/2-.02),y0+.02,wz,.05,.48,.9,0x0a0a0d);
      if(wh){add(S,WHEEL,wx,0,wz,.26,.72,.72,0x131313);add(S,WHEEL,wx+sx*.02,.14,wz,.27,.44,.44,0xaab0b8)}}
  }
  function carPartsBox(S,T,c,gl,wh){
    var y0=T.y0,W=T.W,L=T.L,bh=T.bh,ch=T.ch,cl=L*T.cl,cz=T.cz,dk=0x1a1b20,zf=cz+cl/2,zr=cz-cl/2,yb=y0+bh+.04,s,sx,sz;
    add(S,BOX,0,y0,0,W*.97,.14,L*.97,dk);add(S,BOX,0,y0+.1,0,W,bh-.06,L,c);
    add(S,BOX,0,yb,cz,W*.905,ch*.55,cl,gl);
    var rzf=cz+cl*T.rf,rzr=cz-cl*T.rr;add(S,BOX,0,yb+ch*.55,(rzf+rzr)/2,W*.86,ch*.45,rzf-rzr,c);
    var zb=zf+.1,dz=zb-rzf;add(S,BOX,0,yb+ch/2,(zb+rzf)/2,W*.84,.04,Math.hypot(dz,ch),gl,false,Math.atan2(ch,dz));
    var zbr=zr-.1,dzr=rzr-zbr;add(S,BOX,0,yb+ch/2,(zbr+rzr)/2,W*.84,.04,Math.hypot(dzr,ch),gl,false,-Math.atan2(ch,dzr));
    add(S,BOX,0,y0+.12,L/2-.02,W*.62,bh*.5,.05,0x0c0c10);
    add(S,BOX,0,y0,L/2-.04,W*1.01,.22,.14,dk);add(S,BOX,0,y0,-L/2+.04,W*1.01,.22,.14,dk);
    add(S,BOX,0,y0+.14,L/2+.02,.5,.12,.02,0xf2f2f2);add(S,BOX,0,y0+.14,-L/2-.02,.5,.12,.02,0xf2f2f2);
    for(s=-1;s<=1;s+=2){
      add(S,BOX,s*W*.33,y0+bh*.6,L/2,.4,.14,.06,0xfff4cc);add(S,BOX,s*W*.33,y0+bh*.6,-L/2,.42,.14,.06,0x8a1212);
      add(S,BOX,s*(W/2+.06),yb+.08,zf-.05,.12,.1,.2,c);
      add(S,BOX,s*(W/2+.003),y0+.12,cz+cl*.25,.012,bh*.6,.02,0x0e0e12);add(S,BOX,s*(W/2+.003),y0+.12,cz-cl*.25,.012,bh*.6,.02,0x0e0e12)}
    if(T.sp){add(S,BOX,0,yb+.2,-L/2+.25,W*.9,.05,.28,0x101014);for(s=-1;s<=1;s+=2)add(S,BOX,s*W*.36,yb,-L/2+.25,.05,.2,.2,0x101014)}
    for(sx=-1;sx<=1;sx+=2)for(sz=-1;sz<=1;sz+=2){var wx=sx*(W/2-.1),wz=sz*T.wb;
      add(S,BOX,sx*(W/2-.02),y0+.02,wz,.05,.48,.9,0x0a0a0d);
      if(wh){add(S,WHEEL,wx,0,wz,.26,.72,.72,0x131313);add(S,WHEEL,wx+sx*.02,.14,wz,.27,.44,.44,0xaab0b8)}}
  }
  function addCar(x,z,h,rn){if(!curGen)return;
    var r=rn(),t;
    // Nadir özel arabalar
    if(r<.4)t='sedan';
    else if(r<.65)t='hatch';
    else if(r<.85)t='suv';
    else t='sport';
    var ci=(rn()*CC.length)|0;
    carsAll.push({id:carsAll.length,type:t,ci:ci,x:x,z:z,y:H(x,z),h:h,state:rn()<.8?'locked':'open',alarm:0,flash:0,broken:false,
      vx:0,vz:0,sp:0,steer:0,eng:false,hot:0,hotT:1,tp:0,tr:0,mesh:null,drv:false,rig:null,hz:null})}
  // Yapılar (İstanbul apartmanları: balkon, klima, pervaz)
  var TINTS=[0xffd9c8,0xc9c0ff,0xb8d4ff,0xffe8b0,0xe0b8d8,0xa8c8d8,0xf0c0a0,0xd8d8e8],GREENS=[0x3a7a3c,0x2f6a38,0x4a8a3c,0x2f5a3a],
      CONT=[0xc0392b,0x2980b9,0xe67e22,0x27ae60,0x7f8c8d,0xf1c40f],ROOF=[0xa0402f,0x7a4a3a,0x5a5a6a,0x8a3a3a];
  var curN=null;
  function balcony(N,x,y,z,w,d){
    add(N,BOX,x,y,z,w,.22,d,0x7c768a);
    add(N,BOX,x,y+.88,z,w,.08,d,0x2b2d38);
    add(N,BOX,x-w/2+.05,y+.22,z,.08,.7,d,0x2b2d38);
    add(N,BOX,x+w/2-.05,y+.22,z,.08,.7,d,0x2b2d38);
  }
  function acUnit(N,x,y,z){
    add(N,BOX,x,y,z,.75,.48,.35,0xdce1e8);
    add(N,BOX,x-.12,y,z+.18,.24,.24,.04,0x232730);
  }
  // Yol kontrolü: her 60 birimlik blokta merkez haç şeridi sürülebilir yol
  function onRoad(x,z,bx,bz){
    // Blok içi yol haçı: merkez ±14 (geniş tut, ağaç/lamba yola binmesin)
    var lx=((x%BL)+BL)%BL, lz=((z%BL)+BL)%BL;
    if(Math.abs(lx-30)<14||Math.abs(lz-30)<14)return true;
    if(bx!=null&&bz!=null){
      if(Math.abs(x-bx)<14||Math.abs(z-bz)<14)return true;
    }
    return false;
  }
  function nearRoadEdge(x,z,bx,bz,margin){
    margin=margin||16;
    if(onRoad(x,z,bx,bz))return true;
    if(bx==null)return false;
    return Math.abs(x-bx)<margin||Math.abs(z-bz)<margin;
  }
  function tree(N,x,y,z,s){
    if(onRoad(x,z))return;
    // Blok kenar yollarına da düşmesin (komşu blok haçı)
    var lx=((x%BL)+BL)%BL, lz=((z%BL)+BL)%BL;
    if(lx<4||lx>56||lz<4||lz>56)return;
    var g=GREENS[(hash(x,z)*4)|0];
    curCols.push([x,z,.55*s,.55*s,y+5*s]);
    add(N,BOX,x,y,z,.7*s,2.2*s,.7*s,0x5a3c28);
    add(N,CONE,x,y+1.6*s,z,5*s,6*s,5*s,g);
    add(N,CONE,x,y+4.2*s,z,3.6*s,5*s,3.6*s,g);
  }
  function forest(N,bx,bz,rn,n){
    for(var k=0;k<n;k++){
      // Sadece blok köşe bölgelerine (yol haçından uzak)
      var qx=(rn()<.5?-1:1)*(16+rn()*10);
      var qz=(rn()<.5?-1:1)*(16+rn()*10);
      var x=bx+qx,z=bz+qz;
      if(z>coastZ(x)-50)continue;
      if(onRoad(x,z,bx,bz))continue;
      var h=H(x,z);if(h>135)continue;
      tree(N,x,h,z,.8+rn()*1.1);
    }
  }
  function tower(F,x,z,w,h){curCols.push([x,z,w/2,w/2,h*.66]);var t=TINTS[(hash(x,z)*8)|0],h1=h*.66,w2=w*.72,h2=h*.22,w3=w*.42,h3=h*.12;
    add(F,BOX,x,0,z,w,h1,w,t);add(F,BOX,x,h1,z,w2,h2,w2,t);add(F,BOX,x,h1+h2,z,w3,h3,w3,t);
    add(F,BOX,x,h,z,.6,h*.16,.6,0x2a2a35,true);add(F,BOX,x-w*.2,h1+h2,z,3,2,3,0x555060,true)}
  function midb(F,x,z,w,d,h){curCols.push([x,z,w/2,d/2,h]);var t=TINTS[(hash(x,z)*8)|0];
    add(F,BOX,x,0,z,w,h,d,t);add(F,BOX,x,h,z,w*.92,.7,d*.92,0x5e4f63,true);add(F,BOX,x+w*.15,h+.7,z,2.4,1.8,2.4,0x4a4658,true);
    for(var by=3.4;by<h-2.5;by+=4.2){
      balcony(curN,x,by,z+d/2+.45,Math.min(4.2,w*.42),.95);
      if(hash(x+by,z)>.45)acUnit(curN,x+w*.28,by+1.5,z+d/2+.22);
    }
    add(curN,BOX,x,0,z+d/2+.08,1.5,2.3,.18,0x3a261d);}
  function house(F,N,x,z,rn,bz){var w=8+rn()*3,d=7+rn()*3,h=4.6+rn()*3;curCols.push([x,z,w/2,d/2,h]);
    add(F,BOX,x,0,z,w,h,d,TINTS[(rn()*8)|0]);add(N,PYR,x,h,z,w+.8,2.4,d+.8,ROOF[(rn()*4)|0]);
    balcony(N,x,h-2.1,z+d/2+.42,3.2,.85);
    acUnit(N,x+w*.25,h-1.2,z+d/2+.2);
    add(N,BOX,x-1.2,0,z+d/2+.08,1.25,2.1,.16,0x4b2e1e);
    // Ağaç evi arkasına / yanına, yoldan uzağa
    if(rn()<.5){
      var tx=x+(rn()-.5)*w*.6, tz=z+(z>bz+1?-1:1)*(d/2+3.2);
      if(!onRoad(tx,tz))tree(N,tx,0,tz,.7+rn()*.4);
    }}
  function harbor(N,bx,bz,rn){var dc=bz-coastZ(bx);
    if(dc>-60){var zc=coastZ(bx);add(N,BOX,bx+10,.1,zc+25,6,.5,60,0x8a6a4a);add(N,BOX,bx+16,-.5,zc+30,3,1,8,0xf2f2f2);add(N,BOX,bx+16,.5,zc+31,2.4,1.1,3,0xcfd8dc)}
    if(rn()<.25){curCols.push([bx,bz,22,20,13]);add(N,BOX,bx,0,bz,44,13,40,0x7b8798);add(N,BOX,bx,13,bz,46,.8,42,0x4a4f5c)}
    else{for(var r=0;r<8;r++)for(var c=0;c<3;c++){if(rn()<.25)continue;var k=1+((rn()*3)|0),x=bx-18+c*14,z=bz-21+r*6,col2=CONT[(rn()*6)|0];
      curCols.push([x,z,6,1.3,k*2.7]);
      for(var s=0;s<k;s++)add(N,BOX,x,s*2.7,z,12,2.6,2.6,col2)}}
    if(dc>-160&&rn()<.5){
      for(var a=-1;a<=1;a+=2)for(var b=-1;b<=1;b+=2){
        curCols.push([bx+a*10,bz+b*6,.7,.7,30]);
        add(N,BOX,bx+a*10,0,bz+b*6,1.2,30,1.2,0xd9442b);
      }
      add(N,BOX,bx,30,bz,3,2.5,50,0xd9442b);
    }}
  function palms(N,bx,bz,rn){for(var k=0;k<3;k++){
    var x=bx+(rn()-.5)*50,z=coastZ(x)-8-rn()*30;
    if(onRoad(x,z,bx,bz))continue;
    curCols.push([x,z,.4,.4,7]);
    add(N,BOX,x,0,z,.5,7,.5,0x7a5a3a);add(N,CONE,x,6.5,z,6,2,6,0x2f8a3a)}}
  function lounger(N,x,z,c){add(N,BOX,x,.3,z,.7,.1,1.3,c);add(N,BOX,x,.71,z-.4,.7,.08,.8,c,false,.9);add(N,BOX,x-.3,0,z+.5,.06,.3,.06,0x999999);add(N,BOX,x+.3,0,z+.5,.06,.3,.06,0x999999)}
  function umbrella(N,x,z,c){curCols.push([x,z,.25,.25,2.5]);add(N,BOX,x,0,z,.08,2.4,.08,0xdddddd);add(N,CONE,x,2.2,z,3.2,.7,3.2,c)}
  function lamps(N,bx,bz){
    // Kaldırım lambaları: bina köşesine yakın (±17), cadde ortası (±30) değil
    // Sokaklar blok sınırlarında; kaldırım bina ile yol arasında
    var offs=[
      [17,19],[-17,19],[17,-19],[-17,-19]
    ];
    for(var i=0;i<offs.length;i++){
      var x=bx+offs[i][0], z=bz+offs[i][1];
      curCols.push([x,z,.4,.4,6.5]);
      add(N,BOX,x,0,z,.22,6.5,.22,0x44444e);
      // Işık kolu yola bakmasın, hafif içe
      var sx=offs[i][0]>0?-0.45:0.45;
      add(N,BOX,x+sx,6.4,z,1.05,.16,.42,0xfff0b0);
    }
  }
  function lotCars(N,bx,bz,rn){
    // Ağaçlar SADECE orta yeşil şeritte
    for(var k=-1;k<=1;k++){
      var tx=bx+k*10;
      if(!onRoad(tx,bz,bx,bz))tree(N,tx,0,bz,.9+rn()*.25);
    }
    // Daha az araba (4 sıra yerine seyrek)
    [[-19.25,0],[-7.25,Math.PI],[7.25,0],[19.25,Math.PI]].forEach(function(r){
      for(var k=0;k<10;k++)if(rn()>.62)
        addCar(bx-14+k*3.0+(rn()-.5)*.3,bz+r[0]+(rn()-.5)*.4,r[1]+(rn()-.5)*.05,rn);
    });
  }
  function beachBlock(N,RL,bx,bz,rn){
    // Plaj: KUM — asfalt / otopark / yol YOK
    palms(N,bx,bz,rn);
    var UC=[0xe74c3c,0xf1c40f,0x3498db,0xffffff];
    for(var k=0;k<6;k++){
      var x=bx-26+k*10+rn()*4, z=coastZ(x)-10-rn()*18;
      if(z>coastZ(x)-3)z=coastZ(x)-8;
      lounger(N,x,z,0xf4f4f4);lounger(N,x+1.4,z+.2,0x5dade2);umbrella(N,x+.7,z+.2,UC[(rn()*4)|0]);
    }
    // Nadir plaj büfesi (kuma, yola değil)
    if(rn()<.2){
      var tx=bx+(rn()-.5)*28, tz=coastZ(tx)-22;
      for(var a=-1;a<=1;a+=2)for(var b=-1;b<=1;b+=2){curCols.push([tx+a,tz+b,.25,.25,2.6]);add(N,BOX,tx+a,0,tz+b,.2,2.6,.2,0xffffff)}
      add(N,BOX,tx,2.6,tz,2.6,1.6,2.6,0xffffff);add(N,PYR,tx,4.2,tz,3.4,1,3.4,0xd9442b);
    }
  }
  var SHT={market:{name:"MARKET",col:0x2e9e5b,col2:0xf4f4f4},manav:{name:"MANAV",col:0xe0782a,col2:0xfff3d0},silahci:{name:"SİLAHÇI",col:0x9c2323,col2:0x2a2a2a},kacakci:{name:"KAÇAKÇI",col:0x4a3470,col2:0x1c1c24},galeri:{name:"LÜKS GALERİ",col:0x1a8cff,col2:0xe8f4ff}};
  var galleryPlaced=false;
  function galleryBlock(F,N,bx,bz,rn){
    // Lüks galeri: solid duvarlar, sadece önde vitrin camı — iç boş görünmesin
    var cz=bz+2, dw=32, dd=24, dh=7.5;
    curCols.push([bx,cz,dw/2,dd/2,dh]);
    // Zemin + tavan (kapalı kutu)
    add(N,BOX,bx,0.05,cz,dw,.2,dd,0x2a2e38,true);
    add(N,BOX,bx,dh,cz,dw+.4,.35,dd+.4,0x1a1e28,true);
    // Arka duvar (solid, koyu)
    add(N,BOX,bx,dh/2,cz-dd/2,dw,dh,.5,0x1e2430,true);
    // Yan duvarlar (solid)
    add(N,BOX,bx-dw/2,dh/2,cz,.5,dh,dd,0x252b38,true);
    add(N,BOX,bx+dw/2,dh/2,cz,.5,dh,dd,0x252b38,true);
    // Ön duvar: kenar paneller solid, ortada vitrin
    add(N,BOX,bx-dw/2+4,dh/2,cz+dd/2,.1,dh,8,0x252b38,true);
    add(N,BOX,bx+dw/2-4,dh/2,cz+dd/2,.1,dh,8,0x252b38,true);
    // Üst bant (ön)
    add(N,BOX,bx,dh-0.6,cz+dd/2,dw,.9,.4,0x1a1e28,true);
    // Alt bant (ön)
    add(N,BOX,bx,0.4,cz+dd/2,dw,.8,.4,0x1a1e28,true);
    // Vitrin camları (sadece ön, arkada iç duvar var — iç boşluk görünmez)
    add(N,BOX,bx,dh/2,cz+dd/2+.08,dw-10,dh-2.2,.15,0x6ec4e8,true);
    // Camın arkasına koyu panel (iç mekan illüzyonu, dışarıdan dolu görünsün)
    add(N,BOX,bx,dh/2,cz+dd/2-1.2,dw-11,dh-2.4,.3,0x141820,true);
    // İç zemin ışığı bandı (vitrin arkasında hafif parıltı)
    add(N,BOX,bx,0.3,cz+dd/2-2,dw-12,.08,3,0x1a3a55,true);
    // Çelik köşe direkleri
    for(var a=-1;a<=1;a+=2)for(var b=-1;b<=1;b+=2){
      add(N,BOX,bx+a*(dw/2-.25),0,cz+b*(dd/2-.25),.45,dh,.45,0xb8c0c8,true);
    }
    // Giriş kapısı
    add(N,BOX,bx,0,cz+dd/2+.12,3.6,3.0,.2,0x0e1218,true);
    add(N,BOX,bx,3.15,cz+dd/2+.15,4.2,.25,.22,0x1a8cff,true);
    // Tabela
    add(N,BOX,bx,dh+0.5,cz+dd/2,11,.7,.35,0x0a0e18,true);
    if(curGen){galleryPlaced=true;shopsAll.push({id:shopsAll.length,type:'galeri',x:bx,z:cz+dd/2+1.5,sx:bx,sz:cz+dd/2,obj:null,isGallery:true})}
  }
  function shopBlock(F,N,bx,bz,rn,forceType){
    var type=forceType||'market',T=SHT[type],cz=bz+8,dz=bz+16;
    if(type==='galeri'){galleryBlock(F,N,bx,bz,rn);return}
    curCols.push([bx,cz,13,8,6]);
    add(F,BOX,bx,0,cz,26,5.2,16,TINTS[(rn()*8)|0]);add(N,BOX,bx,5.2,cz,26.6,.8,16.6,T.col);add(N,BOX,bx,3.5,dz+.15,9,1.5,.3,T.col);
    for(var k=0;k<6;k++)add(N,BOX,bx-3.3+k*1.32,2.85,dz+1.4,1.32,.12,2.6,k%2?T.col2:T.col);
    add(N,BOX,bx,0,dz+.05,2.2,2.7,.2,0x1a2230);add(N,BOX,bx-7.5,.9,dz+.05,5,2.2,.2,0x9fd0ee);add(N,BOX,bx+7.5,.9,dz+.05,5,2.2,.2,0x9fd0ee);
    add(N,BOX,bx,0,dz+2.2,3.2,.12,2.4,0x6a6a72);
    if(curGen)shopsAll.push({id:shopsAll.length,type:type,x:bx,z:bz+19.2,sx:bx,sz:dz,obj:null});
  }
  // Eşit dağılım: her tipten 4 adet, şehrin 4 yönüne
  // Blok merkezleri 30+n*60 hizasında
  var SHOP_PLAN=[
    // BATI
    {t:'market',bx:-390,bz:-210},{t:'manav',bx:-450,bz:-390},{t:'silahci',bx:-330,bz:-90},{t:'kacakci',bx:-390,bz:-570},{t:'galeri',bx:-450,bz:-270},
    // DOĞU
    {t:'market',bx:390,bz:-210},{t:'manav',bx:450,bz:-390},{t:'silahci',bx:330,bz:-90},{t:'kacakci',bx:390,bz:-570},{t:'galeri',bx:450,bz:-270},
    // GÜNEY
    {t:'market',bx:-90,bz:-690},{t:'manav',bx:90,bz:-750},{t:'silahci',bx:-210,bz:-690},{t:'kacakci',bx:210,bz:-750},{t:'galeri',bx:30,bz:-810},
    // KUZEY (sahilden içerde)
    {t:'market',bx:-150,bz:210},{t:'manav',bx:150,bz:270},{t:'silahci',bx:-270,bz:150},{t:'kacakci',bx:270,bz:90},{t:'galeri',bx:30,bz:330}
  ];
  function shopAtBlock(bx,bz){
    for(var i=0;i<SHOP_PLAN.length;i++){
      if(SHOP_PLAN[i].bx===bx&&SHOP_PLAN[i].bz===bz)return SHOP_PLAN[i].t;
    }
    return null;
  }
  function block(F,N,RU,RS,RL,bx,bz){
    var zn=zoneAt(bx,bz);if(zn==='sea')return;var q=0,rn=function(){q++;return hash(bx*.731+q*13.7,bz*.373+q*7.9)};
    if(zn==='wild'){forest(N,bx,bz,rn,S.quality?26:16);return}
    if(zn==='beach'){beachBlock(N,RL,bx,bz,rn);return}
    // Kuma yakın / yarım yol olmasın: sahilden ~100 birim içeride yol yok
    var dc=coastZ(bx)-bz, nearSand=dc<100;
    var planned=shopAtBlock(bx,bz);
    if(planned){
      if(!nearSand){quad(zn==='suburb'?RS:RU,bx,bz);lamps(N,bx,bz)}
      shopBlock(F,N,bx,bz,rn,planned);
      return;
    }
    // Otopark daha az (%13 → %5)
    var isLot=(zn==='downtown'||zn==='mid'||zn==='port')&&rn()<.05&&!nearSand;
    if(isLot){quad(RL,bx,bz);lotCars(N,bx,bz,rn);lamps(N,bx,bz);return}
    // Kuma yakın: yol + ev yok → plaj gibi bırak
    if(nearSand){
      if(zn==='suburb'||zn==='port'){
        // Sahil tamponu: sadece palm / kum, ev yok
        palms(N,bx,bz,rn);
        return;
      }
    }
    if(!nearSand){quad(zn==='suburb'?RS:RU,bx,bz);lamps(N,bx,bz)}
    var d=Math.hypot(bx,bz+150);
    if(zn==='downtown'){tower(F,bx,bz,26+rn()*12,70+rn()*130*(1-d/560)+(d<150?40:0))}
    else if(zn==='mid'){for(var a=-1;a<=1;a+=2)for(var b=-1;b<=1;b+=2)if(rn()>.25)midb(F,bx+a*13,bz+b*13,17+rn()*3,17+rn()*3,12+rn()*34)}
    else if(zn==='port')harbor(N,bx,bz,rn);
    else{for(var i=-1;i<=1;i++)for(var j=-1;j<=1;j++){
      var hx=bx+i*17,hz=bz+j*17;
      if(Math.abs(i*17)<10||Math.abs(j*17)<10)continue;
      if(rn()<.78){
        house(F,N,hx,hz,rn,bz);
        if(i<1&&rn()<.55)addCar(hx+8.7,hz+(rn()-.5)*1.5,(rn()<.5?0:Math.PI)+(rn()-.5)*.08,rn);
      }
      // Suburb'ta rastgele ağaç yok (sadece otopark ortası + orman/wild)
    }}
    if(curGen&&(zn==='suburb'||zn==='downtown'||zn==='mid')&&rn()<.45)spawnPed(bx+(rn()-.5)*24,bz+(rn()-.5)*24,rn);
  }
  function groundMesh(x0,z0){
    var seg=24,st=CH/seg,P=[],Cc=[],Ix=[],c=new THREE.Color();
    for(var i=0;i<=seg;i++)for(var j=0;j<=seg;j++){
      var x=x0+i*st,z=z0+j*st,h=H(x,z),dc=z-coastZ(x),m=mount(x,z);P.push(x,h,z);
      if(dc>-70)c.setHex(h<-3?0x8a7a55:0xd9c48f);
      else if(m>.06){c.setHex(h<28?0x4f7a3c:h<85?0x3f6633:h<130?0x7d746b:0xeeeef5)}
      else c.setHex(zoneAt(x,z)==='suburb'?0x5f8b46:0x56506a);
      c.offsetHSL(0,0,hash(x*.17,z*.13)*.08-.04);Cc.push(c.r,c.g,c.b);
    }
    for(i=0;i<seg;i++)for(j=0;j<seg;j++){var a=i*(seg+1)+j,cc=a+seg+1;Ix.push(a,a+1,cc,a+1,cc+1,cc)}
    var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));g.setIndex(Ix);g.computeVertexNormals();return new THREE.Mesh(g,vcMat)}
  function build(cx,cz){
    var x0=cx*CH,z0=cz*CH,F=mk(true),N=mk(false),RU=mk(true),RS=mk(true),RL=mk(true),g=new THREE.Group(),gk=cx+','+cz;curGen=!genSet[gk];genSet[gk]=true;
    curCols=[];curN=N;var gm=groundMesh(x0,z0);gm.receiveShadow=SH;g.add(gm);
    for(var i=0;i<4;i++)for(var j=0;j<4;j++)block(F,N,RU,RS,RL,x0+30+i*BL,z0+30+j*BL);
    [[F,facade,1],[N,vcMat,1],[RU,roadU,0],[RS,roadS,0],[RL,lotMat,0]].forEach(function(p){var m=fin(p[0],p[1]);if(m){m.receiveShadow=SH;m.castShadow=SH&&!!p[2];g.add(m)}});
    g.userData.cols=curCols;scene.add(g);return g}

  // Chunk yönetimi
  var chunks={},queue=[],loaded=0,ready=false;
  function update(){
    var ccx=Math.floor(cam.position.x/CH),ccz=Math.floor(cam.position.z/CH);
    for(var dx=-R;dx<=R;dx++)for(var dz=-R;dz<=R;dz++){var cx=ccx+dx,cz=ccz+dz,k=cx+','+cz;
      if(cx<CMIN||cx>CMAX||cz<CMIN||cz>CMAX||chunks[k]||queue.some(function(q){return q.k===k}))continue;queue.push({k:k,cx:cx,cz:cz})}
    queue.forEach(function(q){q.d=Math.abs(q.cx-ccx)+Math.abs(q.cz-ccz)});queue.sort(function(a,b){return a.d-b.d});
    for(var k2 in chunks){var c=chunks[k2];if(Math.max(Math.abs(c.cx-ccx),Math.abs(c.cz-ccz))>R+1){
      scene.remove(c.g);c.g.traverse(function(o){if(o.geometry)o.geometry.dispose()});delete chunks[k2];loaded--}}
  }
  function buildNext(){var q=queue.shift();if(!q||chunks[q.k])return;chunks[q.k]={cx:q.cx,cz:q.cz,g:build(q.cx,q.cz)};loaded++}

  // HUD + minimap
  var st=doc.createElement('style');st.textContent='.ingame .ui,.ingame .bar,.ingame #hint,.ingame #shint{display:none}'+
   '#hud{position:fixed;top:14px;right:16px;z-index:8;font:700 15px Rajdhani,sans-serif;letter-spacing:.15em;text-shadow:0 2px 4px #000;color:#fff;text-align:right}#hud small{display:block;opacity:.7;font-size:12px;margin-top:2px}'+
   '#mm{position:fixed;left:16px;bottom:16px;z-index:8;width:190px;height:190px;border:2px solid #fff8;border-radius:6px;overflow:hidden;transition:all .3s}#mm.big{width:min(80vh,80vw);height:min(80vh,80vw);left:50%;bottom:50%;transform:translate(-50%,50%)}'+
   '#mm canvas{position:static!important;inset:auto!important;width:100%!important;height:100%!important;display:block;image-rendering:pixelated}#mk{position:absolute;width:0;height:0;border:6px solid transparent;border-bottom:14px solid #ff4e7e;margin:-10px 0 0 -6px}'+
   '#ctl{position:fixed;bottom:14px;right:16px;z-index:8;font:600 13px Rajdhani,sans-serif;letter-spacing:.12em;opacity:.8;text-align:right;text-shadow:0 2px 4px #000;color:#fff}';
  doc.head.appendChild(st);
  var hud=doc.createElement('div');hud.id='hud';doc.body.appendChild(hud);
  var ctl=doc.createElement('div');ctl.id='ctl';ctl.innerHTML='TIKLA: FAREYİ YAKALA &nbsp;·&nbsp; WASD: YÜRÜ &nbsp;·&nbsp; SHIFT: KOŞ &nbsp;·&nbsp; SPACE: ZIPLA<br>V: 1./3. ŞAHIS &nbsp;·&nbsp; ALT: YAVAŞ &nbsp;·&nbsp; F: UÇUŞ &nbsp;·&nbsp; M: HARİTA &nbsp;·&nbsp; TAB: ENVANTER';doc.body.appendChild(ctl);


  // ---------- HUD ----------
  var st3=doc.createElement('style');st3.textContent='#prompt{position:fixed;left:50%;top:62%;transform:translateX(-50%);z-index:8;font:700 18px Rajdhani,sans-serif;letter-spacing:.14em;color:#fff;text-shadow:0 2px 6px #000;white-space:nowrap}'+
   '#note{position:fixed;left:50%;top:13vh;transform:translateX(-50%);z-index:9;font:700 20px Rajdhani,sans-serif;letter-spacing:.2em;color:#ffd9b0;text-shadow:0 2px 6px #000;opacity:0;transition:opacity .3s;white-space:nowrap}'+
   '#prog{position:fixed;left:50%;top:68%;transform:translateX(-50%);width:260px;z-index:8;text-align:center;font:700 14px Rajdhani,sans-serif;letter-spacing:.2em;color:#fff;display:none}#prog i{display:block;height:6px;background:#0008;border:1px solid #fff6;margin-top:4px}#prog b{display:block;height:100%;width:0;background:linear-gradient(90deg,#ff4e7e,#ffb347)}'+
   '#spd{position:fixed;right:26px;bottom:70px;z-index:8;text-align:right;font-family:Rajdhani,sans-serif;color:#fff;text-shadow:0 2px 6px #000;display:none}#spd em{font:400 64px Anton,Impact,sans-serif;font-style:normal;letter-spacing:.04em}#spd u{text-decoration:none;opacity:.7;margin-left:6px;letter-spacing:.2em}#spd s{text-decoration:none;display:block;font:700 22px Rajdhani,sans-serif;letter-spacing:.2em;color:#ffb347}#spd i{display:block;height:6px;width:200px;margin-left:auto;background:#0008;border:1px solid #fff6}#spd b{display:block;height:100%;width:0;background:linear-gradient(90deg,#4ade80,#facc15,#ef4444)}'+
   '#inv{position:fixed;top:14px;left:16px;z-index:8;font:700 14px Rajdhani,sans-serif;letter-spacing:.15em;color:#ffd9b0;text-shadow:0 2px 4px #000;text-align:left}'+
   '#sta{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);width:220px;height:6px;background:#0008;border:1px solid #fff6;z-index:8;border-radius:3px;overflow:hidden}#sta i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#ff4e7e,#ffb347)}#sta.low i{background:#ff3030}';
  doc.head.appendChild(st3);
  var ui=doc.createElement('div');ui.innerHTML='<div id="prompt"></div><div id="note"></div><div id="prog"><span></span><i><b></b></i></div><div id="spd"><em>0</em><u>KM/H</u><s>N</s><i><b></b></i></div><div id="inv"></div><div id="sta"><i></i></div>';doc.body.appendChild(ui);
  var pEl=doc.getElementById('prompt'),nEl=doc.getElementById('note'),prEl=doc.getElementById('prog'),spdBox=doc.getElementById('spd'),invEl=doc.getElementById('inv'),sta=doc.getElementById('sta');
  var noteT=0,cloners=2,money=2500,inv={},WN=['Tabanca','Pompalı','Otomatik Tüfek'],eqW=0,ammo=45,wanted=0,wantedT=0,job=null;
  if(saveData){
    money=typeof saveData.money==='number'?saveData.money:2500;
    cloners=typeof saveData.cloners==='number'?saveData.cloners:2;
    inv=saveData.inv||{};
    ammo=typeof saveData.ammo==='number'?saveData.ammo:45;
    eqW=saveData.eqW||0;
  }
  function saveGame(silent){
    if(inside)return;
    try{
      localStorage.setItem('bc_save',JSON.stringify({
        x:pl.x,z:pl.z,hd:pl.hd,money:money,cloners:cloners,inv:inv,ammo:ammo,eqW:eqW
      }));
      if(!silent)note('OYUN KAYDEDİLDİ',1500);
    }catch(e){}
  }
  var crossEl=doc.createElement('div');crossEl.style.cssText='position:fixed;left:50%;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border:2px solid rgba(255,255,255,.75);border-radius:50%;pointer-events:none;z-index:8;display:none';doc.body.appendChild(crossEl);
  function note(t,ms){nEl.textContent=t;nEl.style.opacity=1;clearTimeout(noteT);noteT=setTimeout(function(){nEl.style.opacity=0},ms||2500)}
  function progShow(l,v){prEl.style.display='block';prEl.firstChild.textContent=l;prEl.querySelector('b').style.width=Math.min(100,v*100)+'%'}
  function progHide(){prEl.style.display='none'}
  function addWanted(n){wanted=Math.min(5,wanted+n);wantedT=22;updInv()}
  function updInv(){
    var stars='';for(var i=0;i<5;i++)stars+='<span style="color:'+(i<wanted?'#ff4e7e':'#fff3')+'">★</span>';
    var wName=eqW?WN[eqW-1]+' ('+ammo+')':'YOK';
    var jobTxt=job?'<br><span style="color:#4ade80">GÖREV: '+job.label+' ('+Math.round(Math.hypot(job.x-pl.x,job.z-pl.z))+'m)</span>':'';
    invEl.innerHTML='<div style="font-size:22px;letter-spacing:.25em;margin-bottom:4px">'+stars+'</div>'+
      '<div style="font-size:18px;color:#7dff9b">$'+money.toLocaleString('tr-TR')+'</div>'+
      '<div style="opacity:.85;margin-top:2px">KLON ×'+cloners+'</div>'+
      '<div style="opacity:.85">SİLAH: '+wName+'</div>'+jobTxt;
    crossEl.style.display=(mode==='foot'&&eqW>0&&!inside&&!menuOpen)?'block':'none';
  }updInv();
  ctl.innerHTML='WASD: YÜRÜ/SÜR &nbsp;·&nbsp; SHIFT: KOŞ &nbsp;·&nbsp; SPACE: ZIPLA / EL FRENİ &nbsp;·&nbsp; E: BİN/İN<br>G: KLONLA &nbsp;·&nbsp; 1-3: SİLAH &nbsp;·&nbsp; SOL TIK: ATEŞ &nbsp;·&nbsp; J: GÖREV &nbsp;·&nbsp; H: SAHTE PLAKA &nbsp;·&nbsp; F5: KAYDET &nbsp;·&nbsp; T: SAHİL KASABASI &nbsp;·&nbsp; M: HARİTA';

  // ---------- Araba modelleri ----------
  var glowC=doc.createElement('canvas');glowC.width=64;glowC.height=128;var gg=glowC.getContext('2d'),gr=gg.createLinearGradient(0,0,0,128);
  gr.addColorStop(0,'rgba(255,225,160,.2)');gr.addColorStop(1,'rgba(255,225,160,0)');gg.fillStyle=gr;gg.fillRect(0,0,64,128);
  var glowM=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(glowC),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});
  var geoC={};
  function carGeo(c,mode){
    var key=c.type+c.ci+mode;if(geoC[key])return geoC[key];
    var St=mk(false);
    var col=(c.ci<0&&SPECIAL_COLORS[c.type]!=null)?SPECIAL_COLORS[c.type]:CC[c.ci>=0?c.ci:0];
    var gl=mode==='b'?0x07090c:0x1b2a3a;
    carParts(St,CT[c.type],col,gl,mode!=='f');
    return(geoC[key]=fin(St,vcMat).geometry);
  }
  function mkParked(c){var m=new THREE.Mesh(carGeo(c,c.broken?'b':'p'),carMat);m.position.set(c.x,c.y,c.z);m.rotation.y=c.h;m.castShadow=m.receiveShadow=SH;scene.add(m);c.mesh=m}
  function makeFull(c){
    var T=CT[c.type],root=new THREE.Group(),tilt=new THREE.Group();root.add(tilt);tilt.add(new THREE.Mesh(carGeo(c,'f'),carMat));
    var bm=new THREE.MeshBasicMaterial({color:0x5a0f0f}),hm=new THREE.MeshBasicMaterial({color:0xfff6d0}),ly=T.y0+T.bh*.6+.07;
    // Özel far stilleri
    if(c.type==='gwagon'){
      for(var s=-1;s<=1;s+=2){
        var tl=new THREE.Mesh(new THREE.BoxGeometry(.35,.14,.08),bm);tl.position.set(s*T.W*.4,ly,-T.L/2-.02);tilt.add(tl);
        var hl=new THREE.Mesh(new THREE.SphereGeometry(.14,10,8),hm);hl.position.set(s*T.W*.38,ly,T.L/2+.04);tilt.add(hl);
      }
    }else if(c.type==='lambo'){
      for(var s=-1;s<=1;s+=2){
        var tl=new THREE.Mesh(new THREE.BoxGeometry(.48,.1,.06),bm);tl.position.set(s*T.W*.3,ly,-T.L/2-.02);tilt.add(tl);
        var hl=new THREE.Mesh(new THREE.BoxGeometry(.42,.08,.05),hm);hl.position.set(s*T.W*.3,ly,T.L/2+.03);tilt.add(hl);
      }
    }else{
      for(var s=-1;s<=1;s+=2){var tl=new THREE.Mesh(new THREE.BoxGeometry(.4,.17,.07),bm);tl.position.set(s*T.W*.33,ly,-T.L/2-.02);tilt.add(tl);
        var hl=new THREE.Mesh(new THREE.BoxGeometry(.38,.16,.07),hm);hl.position.set(s*T.W*.33,ly,T.L/2+.02);tilt.add(hl)}
    }
    var tireM=new THREE.MeshLambertMaterial({color:0x131313});
    var rimCol=c.type==='lambo'?0xb08040:c.type==='bmw3'?0xc8c8d0:0x9aa0a8;
    var rimM=new THREE.MeshLambertMaterial({color:rimCol}),fw=[],sp=[];
    var wScale=c.type==='gwagon'?.32:c.type==='lambo'?.28:.26;
    var wY=c.type==='gwagon'?.42:c.type==='lambo'?.32:.36;
    for(var sx=-1;sx<=1;sx+=2)for(var sz=-1;sz<=1;sz+=2){
      var pv=new THREE.Group();pv.position.set(sx*(T.W/2-.1),wY,sz*T.wb);var spin=new THREE.Group();
      var tire=new THREE.Mesh(WHEEL,tireM);tire.scale.set(wScale,wScale*2.7,wScale*2.7);
      var rim=new THREE.Mesh(WHEEL,rimM);rim.scale.set(wScale*1.05,wScale*1.7,wScale*1.7);rim.position.x=sx*.02;
      spin.add(tire,rim);pv.add(spin);tilt.add(pv);sp.push(spin);if(sz>0)fw.push(pv)}
    var gl=new THREE.Mesh(new THREE.PlaneGeometry(3.6,6.5),glowM);gl.rotation.x=-Math.PI/2;gl.position.set(0,.14,T.L/2+3.2);root.add(gl);
    var dash=new THREE.Group(),dm=new THREE.MeshLambertMaterial({color:0x14141a}),seatM=new THREE.MeshLambertMaterial({color:0x23252e}),
        db=new THREE.Mesh(new THREE.BoxGeometry(T.W*.82,.24,.58),dm);db.position.set(0,.98,.55);
    var scr=new THREE.Mesh(new THREE.MeshBasicMaterial({color:0x38bdf8})),scrM=new THREE.Mesh(new THREE.BoxGeometry(.24,.14,.03),scr);scrM.position.set(0,1.04,.32);
    var swh=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,.03,16),dm);swh.position.set(.4,1.08,.38);swh.rotation.x=1.2;
    for(var stx=-1;stx<=1;stx+=2){
      var seat=new THREE.Mesh(new THREE.BoxGeometry(.46,.5,.46),seatM);seat.position.set(stx*.38,.78,-.15);
      var back=new THREE.Mesh(new THREE.BoxGeometry(.44,.58,.12),seatM);back.position.set(stx*.38,1.18,-.34);back.rotation.x=-.14;
      dash.add(seat,back);
    }
    dash.add(db,scrM,swh);dash.visible=false;tilt.add(dash);
    root.traverse(function(o){if(o.isMesh)o.castShadow=o.receiveShadow=SH});gl.castShadow=gl.receiveShadow=false;
    c.rig={root:root,tilt:tilt,fw:fw,sp:sp,bm:bm,dash:dash};scene.add(root);c.mesh=root}
  function rem(c){if(c.mesh)scene.remove(c.mesh);c.mesh=null;c.hz=null}
  var hazM=new THREE.MeshBasicMaterial({color:0xffa500});
  function makeHaz(c){var T=CT[c.type],g=new THREE.Group();for(var a=-1;a<=1;a+=2)for(var b=-1;b<=1;b+=2){var m=new THREE.Mesh(new THREE.BoxGeometry(.3,.16,.08),hazM);m.position.set(a*T.W*.42,.55,b*T.L/2);g.add(m)}return g}

  // Cam kırığı parçacıkları
  var shP=new Float32Array(90),shV=new Float32Array(90),shLife=0,shG=new THREE.BufferGeometry();shG.setAttribute('position',new THREE.BufferAttribute(shP,3));
  var shards=new THREE.Points(shG,new THREE.PointsMaterial({color:0xd8ecff,size:.18,transparent:true}));shards.visible=false;shards.frustumCulled=false;scene.add(shards);
  function burst(x,y,z){for(var i=0;i<30;i++){shP[i*3]=x+(Math.random()-.5)*.5;shP[i*3+1]=y+(Math.random()-.5)*.4;shP[i*3+2]=z+(Math.random()-.5)*.5;shV[i*3]=(Math.random()-.5)*4;shV[i*3+1]=Math.random()*3+1;shV[i*3+2]=(Math.random()-.5)*4}shLife=1.4;shards.visible=true;shG.attributes.position.needsUpdate=true}

  var SM=60,smP=new Float32Array(SM*3),smV=new Float32Array(SM*3),smL=new Float32Array(SM),smI=0,smG=new THREE.BufferGeometry();
  for(var si0=0;si0<SM;si0++)smP[si0*3+1]=-999;smG.setAttribute('position',new THREE.BufferAttribute(smP,3));
  var smC=doc.createElement('canvas');smC.width=smC.height=32;var smg=smC.getContext('2d'),smr=smg.createRadialGradient(16,16,2,16,16,16);smr.addColorStop(0,'rgba(255,255,255,.9)');smr.addColorStop(1,'rgba(255,255,255,0)');smg.fillStyle=smr;smg.fillRect(0,0,32,32);
  var smoke=new THREE.Points(smG,new THREE.PointsMaterial({map:new THREE.CanvasTexture(smC),size:2.6,transparent:true,opacity:.3,depthWrite:false,color:0xd0d0d0}));smoke.frustumCulled=false;scene.add(smoke);
  function puff(x,y,z){var i=smI*3;smP[i]=x;smP[i+1]=y;smP[i+2]=z;smV[i]=(Math.random()-.5)*1.2;smV[i+1]=.5+Math.random()*.6;smV[i+2]=(Math.random()-.5)*1.2;smL[smI]=1.1;smI=(smI+1)%SM}
  // ---------- Oyuncu ----------
  var keys={},pressed={},yaw=Math.PI,pitch=-.15,fp=false,fly=false,mode='foot',drv=null,stam=100,tired=false,camS=1,fov=65,camOff=0,lookIdle=0,carCamA=0,shake=0,prog=0,progT=null,
      pl={x:saveData?saveData.x:60,y:0,z:saveData?saveData.z:-540,vx:0,vy:0,vz:0,gr:true,hd:saveData?saveData.hd:Math.PI,ph:0};
  pl.y=H(pl.x,pl.z);
  cam.position.set(pl.x,pl.y+3,pl.z-5);
  var cv=renderer.domElement;
  cv.addEventListener('click',function(){if(cv.requestPointerLock)cv.requestPointerLock()});
  doc.addEventListener('mousemove',function(e){if(doc.pointerLockElement!==cv)return;
    if(mode==='car'){camOff=Math.max(-2.6,Math.min(2.6,camOff-e.movementX*.0022));lookIdle=0}else yaw-=e.movementX*.0022;
    pitch=Math.max(-1.45,Math.min(1.45,pitch-e.movementY*.0022))});
  var tracers=[],fireCd=0,cops=[];
  var copMat=new THREE.MeshLambertMaterial({color:0x1b263b}),copTopMat=new THREE.MeshBasicMaterial({color:0x3b82f6});
  function spawnCop(){
    if(cops.length>=Math.min(4,wanted))return;
    var a=Math.random()*Math.PI*2,dist=75+Math.random()*35,cx=pl.x+Math.cos(a)*dist,cz=pl.z+Math.sin(a)*dist;
    if(H(cx,cz)<-0.5)return;
    var g=new THREE.Group();
    var body=new THREE.Mesh(new THREE.BoxGeometry(1.9,0.75,4.4),copMat);body.position.y=0.55;g.add(body);
    var cab=new THREE.Mesh(new THREE.BoxGeometry(1.65,0.55,2.2),new THREE.MeshLambertMaterial({color:0xf8fafc}));cab.position.set(0,1.15,-0.1);g.add(cab);
    var bar=new THREE.Mesh(new THREE.BoxGeometry(1.1,0.16,0.28),copTopMat);bar.position.set(0,1.48,-0.1);g.add(bar);
    g.position.set(cx,H(cx,cz),cz);scene.add(g);
    cops.push({g:g,bar:bar,x:cx,z:cz,h:0,sp:0});
  }
  function clearCops(){while(cops.length){var cp=cops.pop();scene.remove(cp.g)}}
  function shoot(){
    if(mode!=='foot'||inside||menuOpen||!eqW||fireCd>0)return;
    if(ammo<=0){note('MERMİ BİTTİ! SİLAHÇIDAN AL',1600);fireCd=0.3;return}
    ammo--;fireCd=[0,0.28,0.75,0.11][eqW];shake=Math.max(shake,[0,0.08,0.22,0.06][eqW]);A0.recoil=1;
    var dir=new THREE.Vector3(0,0,-1).applyEuler(new THREE.Euler(pitch,yaw,0,'YXZ')).normalize();
    var orig=new THREE.Vector3(pl.x,pl.y+1.45,pl.z);
    var pellets=eqW===2?5:1;
    for(var p=0;p<pellets;p++){
      var d=dir.clone();
      if(pellets>1){d.x+=(Math.random()-.5)*.14;d.y+=(Math.random()-.5)*.1;d.z+=(Math.random()-.5)*.14;d.normalize()}
      var end=orig.clone().addScaledVector(d,95);
      for(var i=0;i<activeCars.length;i++){
        var c=activeCars[i],toC=new THREE.Vector3(c.x-orig.x,c.y+0.8-orig.y,c.z-orig.z),proj=toC.dot(d);
        if(proj>0&&proj<95){var perp=toC.clone().addScaledVector(d,-proj).length();if(perp<1.6){end=orig.clone().addScaledVector(d,proj);burst(end.x,end.y,end.z);c.broken=true;break}}
      }
      for(var j=cops.length-1;j>=0;j--){
        var cp=cops[j],toP=new THREE.Vector3(cp.x-orig.x,H(cp.x,cp.z)+0.8-orig.y,cp.z-orig.z),pr2=toP.dot(d);
        if(pr2>0&&pr2<95&&toP.clone().addScaledVector(d,-pr2).length()<1.7){burst(cp.x,H(cp.x,cp.z)+1,cp.z);scene.remove(cp.g);cops.splice(j,1);money+=150;note('POLİS ARACI DEVRE DIŞI +$150',1800);break}
      }
      var lg=new THREE.BufferGeometry().setFromPoints([orig.clone().addScaledVector(d,0.6),end]);
      var line=new THREE.Line(lg,new THREE.LineBasicMaterial({color:0xffe082,transparent:true,opacity:0.85}));
      scene.add(line);tracers.push({m:line,t:0.09});
    }
    if(Math.random()<0.45)addWanted(1);
    updInv();
  }
  function startJob(){
    if(inside)return;
    if(job){job=null;note('GÖREV İPTAL EDİLDİ',1500);updInv();return}
    var targets=shopsAll.filter(function(s){return Math.hypot(s.x-pl.x,s.z-pl.z)>220});
    var t=targets.length?targets[(Math.random()*targets.length)|0]:{x:pl.x+350,z:pl.z+250,type:'market'};
    var dist=Math.round(Math.hypot(t.x-pl.x,t.z-pl.z));
    var reward=Math.round(150+dist*0.6);
    job={x:t.x,z:t.z,reward:reward,label:(SHT[t.type]?SHT[t.type].name:'TESLİMAT')};
    note('TESLİMAT GÖREVİ: '+job.label+' ('+dist+'m · +$'+reward+')',3200);
    updInv();
  }
  cv.addEventListener('mousedown',function(e){if(e.button===0){keys.MouseLeft=true;if(doc.pointerLockElement===cv)shoot()}});addEventListener('mouseup',function(e){if(e.button===0)keys.MouseLeft=false});
  addEventListener('keydown',function(e){keys[e.code]=true;if(!e.repeat)pressed[e.code]=true;if(e.code==='Space')e.preventDefault();
    if(e.code==='F5'){e.preventDefault();saveGame(false)}
    if(e.code==='KeyT'&&window.__teleportBeach)window.__teleportBeach();
    if(e.code==='Digit1'&&inv['Tabanca']){eqW=eqW===1?0:1;updInv();note(eqW?'TABANCA KUŞANILDI':'SİLAH BIRAKILDI',1200)}
    if(e.code==='Digit2'&&inv['Pompalı']){eqW=eqW===2?0:2;updInv();note(eqW?'POMPALI KUŞANILDI':'SİLAH BIRAKILDI',1200)}
    if(e.code==='Digit3'&&inv['Otomatik Tüfek']){eqW=eqW===3?0:3;updInv();note(eqW?'OTOMATİK TÜFEK KUŞANILDI':'SİLAH BIRAKILDI',1200)}
    if(e.code==='KeyJ'&&!e.repeat)startJob();
    if(e.code==='KeyH'&&!e.repeat){
      if(wanted>0&&inv['Sahte Plaka']>0){inv['Sahte Plaka']--;if(inv['Sahte Plaka']<=0)delete inv['Sahte Plaka'];wanted=0;clearCops();updInv();note('SAHTE PLAKA TAKILDI — ARANMA SIFIRLANDI!',2400)}
      else if(wanted>0)note('SAHTE PLAKA YOK (KAÇAKÇIDAN AL)',1800);
    }
    if(e.code==='KeyM')toggleBig();
    if(e.code==='KeyV'&&!fly)fp=!fp;
    if(e.code==='KeyF'&&mode==='foot'&&!inside){fly=!fly;if(!fly){pl.x=cam.position.x;pl.z=cam.position.z;pl.y=H(pl.x,pl.z);pl.vx=pl.vy=pl.vz=0}}});
  addEventListener('keyup',function(e){keys[e.code]=false});
  addEventListener('resize',function(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);if(composer)composer.setSize(innerWidth,innerHeight)});

  function B(w,h,d,c,x,y,z){var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color:c}));m.position.set(x,y,z);return m}
  function RBgeo(w,h,d,t){var g=new THREE.BoxGeometry(w,h,d,6,6,6),a=g.attributes.position.array,hx=w/2,hy=h/2,hz=d/2;
    for(var i=0;i<a.length;i+=3){var nx=a[i]/hx,ny=a[i+1]/hy,nz=a[i+2]/hz,l=Math.hypot(nx,ny,nz)||1,k=1-t+t/l;a[i]*=k;a[i+1]*=k;a[i+2]*=k}
    if(g.computeVertexNormals)g.computeVertexNormals();return g}
  function HEADgeo(w,h,d){var g=new THREE.BoxGeometry(w,h,d,12,12,12),a=g.attributes.position.array,hx=w/2,hy=h/2,hz=d/2;
    for(var i=0;i<a.length;i+=3){var nx=a[i]/hx,ny=a[i+1]/hy,nz=a[i+2]/hz,l=Math.hypot(nx,ny,nz)||1,k=.08+.92/l;a[i]*=k;a[i+1]*=k;a[i+2]*=k;
      var u=a[i+1]/hy*.5+.5;a[i]*=.8+.2*u;a[i+2]*=.88+.12*u}
    if(g.computeVertexNormals)g.computeVertexNormals();return g}
  function RB(w,h,d,c,x,y,z,t){var m=new THREE.Mesh(RBgeo(w,h,d,t),new THREE.MeshLambertMaterial({color:c}));m.position.set(x,y,z);return m}
  function MM(g,c,x,y,z){var m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:c}));m.position.set(x,y,z);return m}
  function CY(rt,rb,h,c,x,y,z,sz){var m=MM(new THREE.CylinderGeometry(rt,rb,h,14),c,x,y,z);if(sz)m.scale.z=sz;return m}
  function SP(r,c,x,y,z){return MM(new THREE.SphereGeometry(r,12,9),c,x,y,z)}
  var CTX=window.CHAR_TEX||{};
  function ltex(src,flip){var t=new THREE.Texture(),im=new Image();im.onload=function(){t.image=im;t.needsUpdate=true};im.src=src||'';if(flip){t.wrapS=THREE.RepeatWrapping;t.repeat.x=-1;t.offset.x=1}return t}
  function hmat(src,flip){if(!src)return new THREE.MeshLambertMaterial({color:SKIN});return new THREE.MeshLambertMaterial({map:ltex(src,flip),color:0xd2d2d2,emissive:0x1a1a1a})}
  var SKIN=0xc99a78,JK=0x16161a,JK2=0x0e0e11,WH=0xf2f2f2;
  var flagM=(function(){var c=doc.createElement('canvas');c.width=60;c.height=40;var g=c.getContext('2d');g.fillStyle='#e30a17';g.fillRect(0,0,60,40);g.fillStyle='#fff';g.beginPath();g.arc(22,20,11,0,7);g.fill();
    g.fillStyle='#e30a17';g.beginPath();g.arc(25,20,9,0,7);g.fill();g.fillStyle='#fff';g.beginPath();for(var i=0;i<5;i++){var a=-Math.PI/2+i*4*Math.PI/5;g.lineTo(35+Math.cos(a)*5.5,20+Math.sin(a)*5.5)}g.closePath();g.fill();
    return new THREE.MeshLambertMaterial({map:new THREE.CanvasTexture(c),emissive:0x331111})})();
  function stripes(g,x,len,y){[-1,1].forEach(function(q){g.add(B(.008,len,.026,WH,x,y,q*.032))})}
  function mkLeg(s){var th=new THREE.Group();th.position.set(s*.105,0,0);
    th.add(CY(.1,.078,.46,JK,0,-.23,0),SP(.08,JK,0,-.46,0));stripes(th,s*.091,.42,-.23);
    var sh=new THREE.Group();sh.position.y=-.46;sh.add(CY(.076,.06,.38,JK,0,-.19,0),CY(.068,.068,.06,JK2,0,-.35,0));stripes(sh,s*.07,.32,-.18);
    sh.add(RB(.2,.1,.32,WH,0,-.41,.05,.7),B(.205,.03,.33,0xdcdcdc,0,-.455,.05));th.add(sh);th.sh=sh;
    if(s>0){var fl=new THREE.Mesh(new THREE.PlaneGeometry(.1,.067),flagM);fl.position.set(0,-.14,.103);th.add(fl)}return th}
  function mkArm(s){var u=new THREE.Group();u.position.set(s*.31,.6,0);u.add(SP(.085,JK,0,0,0),CY(.075,.062,.3,JK,0,-.15,0));stripes(u,s*.067,.26,-.15);
    var f=new THREE.Group();f.position.y=-.3;f.add(SP(.062,JK,0,0,0),CY(.06,.05,.22,JK,0,-.11,0),CY(.054,.054,.06,JK2,0,-.25,0));stripes(f,s*.056,.18,-.1);
    var hd=SP(.052,SKIN,0,-.33,.01);hd.scale.set(.9,1.2,.8);f.add(hd);u.add(f);u.fr=f;return u}
  var chr=new THREE.Group(),hips=new THREE.Group(),torso=new THREE.Group(),head=new THREE.Group();
  chr.add(hips);hips.add(torso);torso.add(head);head.position.y=.7;hips.position.y=.93;
  torso.add(CY(.22,.2,.15,JK2,0,.03,0,.6),CY(.27,.22,.56,JK,0,.39,0,.58),CY(.225,.225,.07,JK2,0,.15,0,.58),CY(.14,.15,.07,JK,0,.7,0,.9),CY(.055,.06,.12,SKIN,0,.66,0));
  var fr=new THREE.Group();fr.position.set(0,.41,.147);fr.rotation.x=.052;
  fr.add(new THREE.Mesh(new THREE.PlaneGeometry(.2,.5),new THREE.MeshLambertMaterial({color:0xe9e9e9})));
  [-1,1].forEach(function(q){var z=B(.007,.5,.006,0x8a8a92,q*.108,0,.002);fr.add(z)});torso.add(fr);
  var chain=new THREE.Mesh(new THREE.TorusGeometry(.09,.009,6,20),new THREE.MeshLambertMaterial({color:0xcfd3d8,emissive:0x222222}));chain.position.set(0,.6,.153);chain.rotation.x=-.2;chain.scale.set(1,1.5,1);torso.add(chain);
  var cfl=new THREE.Mesh(new THREE.PlaneGeometry(.1,.067),flagM);cfl.position.set(.16,.47,.119);cfl.rotation.y=.434;torso.add(cfl);
  head.add(new THREE.Mesh(HEADgeo(.24,.31,.26),[hmat(CTX.side,true),hmat(CTX.side,false),new THREE.MeshLambertMaterial({color:0x16110e}),new THREE.MeshLambertMaterial({color:SKIN}),hmat(CTX.front),CTX.back?hmat(CTX.back):new THREE.MeshLambertMaterial({color:0x16110e})]));
  head.children[0].position.y=.16;
  var hairCap=new THREE.Mesh(HEADgeo(.255,.15,.275),new THREE.MeshLambertMaterial({color:0x16110e}));hairCap.position.set(0,.25,-.012);head.add(hairCap);
  var brow=new THREE.Mesh(new THREE.BoxGeometry(.13,.016,.02),new THREE.MeshLambertMaterial({color:0x140f0c}));brow.position.set(0,.195,.126);head.add(brow);
  var nose=new THREE.Mesh(new THREE.BoxGeometry(.028,.045,.045),new THREE.MeshLambertMaterial({color:0xb88665}));nose.position.set(0,.155,.138);head.add(nose);
  var belt=new THREE.Mesh(new THREE.BoxGeometry(.34,.045,.21),new THREE.MeshLambertMaterial({color:0x221d1a}));belt.position.set(0,.02,0);torso.add(belt);
  var armL=mkArm(1),armR=mkArm(-1),legL=mkLeg(1),legR=mkLeg(-1);torso.add(armL,armR);hips.add(legL,legR);
  chr.scale.set(.94,.94,.94);chr.traverse(function(o){if(o.isMesh)o.castShadow=SH});scene.add(chr);
  var blob=new THREE.Mesh(new THREE.CircleGeometry(.55,16),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.35,depthWrite:false}));blob.rotation.x=-Math.PI/2;scene.add(blob);
  function lr(o,k,v){o.rotation.x+=(v-o.rotation.x)*k}
  // Çarpışma
  function nearCols(){var a=assetCols.slice(),cx=Math.floor(pl.x/CH),cz=Math.floor(pl.z/CH);
    for(var dx=-1;dx<=1;dx++)for(var dz=-1;dz<=1;dz++){var c=chunks[(cx+dx)+','+(cz+dz)];if(c&&c.g.userData.cols)a=a.concat(c.g.userData.cols)}return a}
  function pushAABB(o,cols,rad){var hit=null;for(var i=0;i<cols.length;i++){var c=cols[i];if(o.y>c[4]-.2)continue;
    var qx=Math.max(c[0]-c[2],Math.min(o.x,c[0]+c[2])),qz=Math.max(c[1]-c[3],Math.min(o.z,c[1]+c[3])),dx=o.x-qx,dz=o.z-qz,d2=dx*dx+dz*dz;
    if(d2<rad*rad){var nx,nz;if(d2>1e-8){var d=Math.sqrt(d2),k=(rad-d)/d;o.x+=dx*k;o.z+=dz*k;nx=dx/d;nz=dz/d}
      else{var ox=c[2]-Math.abs(o.x-c[0]),oz=c[3]-Math.abs(o.z-c[1]);if(ox<oz){var sx=o.x>c[0]?1:-1;o.x+=sx*(ox+rad);nx=sx;nz=0}else{var sz=o.z>c[1]?1:-1;o.z+=sz*(oz+rad);nx=0;nz=sz}}
      hit=[nx,nz]}}return hit}
  function clear(cols,x,y,z){if(y<H(x,z)+.3)return false;for(var i=0;i<cols.length;i++){var c=cols[i];if(y<c[4]&&Math.abs(x-c[0])<c[2]+.2&&Math.abs(z-c[1])<c[3]+.2)return false}return true}
  var activeCars=[],SC=[1,.85,.7,.55,.4,.25,.12];
  function actCars(){activeCars.length=0;
    for(var i=0;i<carsAll.length;i++){var c=carsAll[i],dx=c.x-pl.x,dz=c.z-pl.z,d2=dx*dx+dz*dz;
      if(c.drv){activeCars.push(c);continue}
      if(c.mesh){if(d2>16900)rem(c);else activeCars.push(c)}else if(d2<9025){mkParked(c);activeCars.push(c)}}}
  function footCars(){for(var i=0;i<activeCars.length;i++){var c=activeCars[i];if(c.drv)continue;
    for(var s=-1.3;s<=1.3;s+=2.6){var dx=pl.x-(c.x+Math.sin(c.h)*s),dz=pl.z-(c.z+Math.cos(c.h)*s),d=Math.hypot(dx,dz);if(d<1.4&&d>1e-4){var k=(1.4-d)/d;pl.x+=dx*k;pl.z+=dz*k}}}}
  var movers=[];
  function carWalls(c,cols){var hit=0,fx=Math.sin(c.h),fz=Math.cos(c.h);
    for(var s=-1;s<=1;s+=2){var px=fx*s*1.3,pz=fz*s*1.3,o={x:c.x+px,y:c.y,z:c.z+pz},b0x=o.x,b0z=o.z,r=pushAABB(o,cols,1.05);
      if(r){c.x+=o.x-b0x;c.z+=o.z-b0z;var vn=c.vx*r[0]+c.vz*r[1];if(vn<0){var J=-vn*1.35;c.vx+=r[0]*J;c.vz+=r[1]*J;c.w=Math.max(-3.5,Math.min(3.5,(c.w||0)+(pz*r[0]*J-px*r[1]*J)/9));hit=Math.max(hit,-vn)}}}return hit}
  function carCars(c){var hit=0,fx=Math.sin(c.h),fz=Math.cos(c.h);
    for(var i=0;i<activeCars.length;i++){var o=activeCars[i];if(o===c||o.drv)continue;var dx=o.x-c.x,dz=o.z-c.z;if(dx*dx+dz*dz>40)continue;var gx=Math.sin(o.h),gz=Math.cos(o.h);
      for(var a=-1;a<=1;a+=2)for(var b=-1;b<=1;b+=2){var ddx=o.x+gx*b*1.3-(c.x+fx*a*1.3),ddz=o.z+gz*b*1.3-(c.z+fz*a*1.3),d=Math.hypot(ddx,ddz);
        if(d<2&&d>1e-4){var ov=2-d,nx=ddx/d,nz=ddz/d;c.x-=nx*ov*.4;c.z-=nz*ov*.4;o.x+=nx*ov*.6;o.z+=nz*ov*.6;
          var vn=c.vx*nx+c.vz*nz-(o.vx||0)*nx-(o.vz||0)*nz;
          if(vn>0){var J=vn*.75;c.vx-=nx*J*.8;c.vz-=nz*J*.8;o.vx=(o.vx||0)+nx*J;o.vz=(o.vz||0)+nz*J;if(!o.mv){o.mv=true;movers.push(o)}
            c.w=Math.max(-3.5,Math.min(3.5,(c.w||0)+(fz*a*1.3*(-nx*J*.8)-fx*a*1.3*(-nz*J*.8))/9));hit=Math.max(hit,vn)}}}}return hit}
  // ---------- Araba etkileşimi ----------
  function findCar(){var best=null,bd=2.4;for(var i=0;i<activeCars.length;i++){var c=activeCars[i];if(c.drv)continue;
    for(var s=-1.3;s<=1.3;s+=1.3){var d=Math.hypot(pl.x-(c.x+Math.sin(c.h)*s),pl.z-(c.z+Math.cos(c.h)*s));if(d<bd){bd=d;best=c}}}return best}
  function enterCar(c){mode='car';drv=c;c.drv=true;chr.visible=false;blob.visible=false;
    var wb=c.state==='broken',wo=c.state==='open';c.hotT=wb?2.4:wo?.9:0;c.hot=c.hotT;c.eng=c.hot<=0;c.state='owned';c.vx=c.vz=0;c.sp=0;c.steer=0;c.tp=0;c.tr=0;c.w=0;c.vl=0;c.gear=1;c.shiftT=0;c.rpm=.2;
    if(c.mesh){scene.remove(c.mesh);c.mesh=null}makeFull(c);carCamA=c.h;camOff=0;spdBox.style.display='block';sta.style.display='none';progHide();pEl.textContent='';
    if(c.hot>0)note(wb?'KONTAK AÇILIYOR...':'MOTOR ÇALIŞTIRILIYOR...',c.hot*1000)}
  function exitCar(){var c=drv;mode='foot';c.drv=false;c.vx=c.vz=0;c.sp=0;scene.remove(c.mesh);c.rig=null;c.mesh=null;mkParked(c);
    pl.x=c.x+Math.cos(c.h)*2.3;pl.z=c.z-Math.sin(c.h)*2.3;pl.y=H(pl.x,pl.z);pl.vx=pl.vy=pl.vz=0;pl.hd=c.h;yaw=c.h+Math.PI;pitch=-.15;
    drv=null;chr.visible=!fp;spdBox.style.display='none';sta.style.display='block';updInv();saveGame(true)}
  function breakWin(c){c.state='broken';c.broken=true;if(c.mesh)c.mesh.geometry=carGeo(c,'b');
    burst(c.x+Math.cos(c.h)*.95,c.y+1.05,c.z-Math.sin(c.h)*.95);shake=.25;
    if(inv['Alarm Susturucu']>0){note('ALARM SUSTURUCU DEVREDE — SESSİZ GİRİŞ',2400)}
    else if(Math.random()<.6){c.alarm=performance.now()+14000;addWanted(1);note('ALARM ÇALIYOR! POLİS PEŞİNDE!',3000)}enterCar(c)}
  function cloneKey(c){cloners--;updInv();c.state='owned';c.flash=performance.now()+1600;note('ANAHTAR KLONLANDI — KİLİT AÇILDI',2500)}

  // ---------- Sürüş fiziği (js/vehicle.js) ----------
  function surf(x,z){
    var zn=zoneAt(x,z);
    if(zn==='sea')return .35;
    if(zn==='beach')return .7;
    if(zn==='wild')return .65;
    return 1;
  }
  function driveStep(c,dt,th,si,hb){
    if(Veh.driveStep) return Veh.driveStep(c,dt,th,si,hb,H,surf);
    // fallback eski
    var T=CT[c.type],a=T.wb*.95,b=T.wb*1.05,Ls=a+b,Nf=9.81*b/Ls,Nr=9.81*a/Ls,sf=surf(c.x,c.z),mu=T.mu*sf,br=false;
    c.steer+=(si*.55-c.steer)*Math.min(1,9*dt);
    var fx=Math.sin(c.h),fz=Math.cos(c.h),vF=c.vx*fx+c.vz*fz;
    if(c.eng&&th>0)c.vx+=fx*T.pm*dt*.02; if(c.eng&&th<0)c.vx-=fx*8*dt;
    c.sp=vF; c.x+=c.vx*dt; c.z+=c.vz*dt; return br;
  }
  function updRig(c,dt,br){
    if(Veh.updRig) return Veh.updRig(c,dt,br,H);
    if(!c.rig)return;
    var fx=Math.sin(c.h),fz=Math.cos(c.h);
    c.y=H(c.x,c.z);
    c.rig.root.position.set(c.x,c.y,c.z);
    c.rig.root.rotation.y=c.h;
  }

  // ---------- Karakter hareketi ----------
  var A0={ph:0,ss:0,landT:0,coy:0,jb:0,turn:0,prevHd:Math.PI,eye:1.68,recoil:0,aimBlend:0};
  function ang(o,v,k){o.rotation.x+=(v-o.rotation.x)*k}
  function footFrame(dt,now,f,r,len,sy,cy,cols){
    var want=len>0,wx=-sy*f+cy*r,wz=-cy*f-sy*r,crouch=!!keys.KeyC&&pl.gr;
    var sprint=(keys.ShiftLeft||keys.ShiftRight)&&want&&!tired&&f>0&&!crouch;
    if(sprint)stam-=20*dt;else stam=Math.min(100,stam+(want?8:16)*dt);
    if(stam<=0){tired=true;stam=0}if(tired&&stam>25)tired=false;
    var target=want?(sprint?8.2:crouch?2:(keys.AltLeft?1.8:4.6)):0;if(f<0)target*=.72;if(A0.landT>0)target*=.55;
    if(want){var sl0=(H(pl.x+wx*1.2,pl.z+wz*1.2)-H(pl.x,pl.z))/1.2;target*=Math.max(.55,Math.min(1.15,1-sl0*.7))}
    var acc=pl.gr?(want?10:15):2.6;pl.vx+=(wx*target-pl.vx)*Math.min(1,acc*dt);pl.vz+=(wz*target-pl.vz)*Math.min(1,acc*dt);
    A0.coy=pl.gr?.12:A0.coy-dt;A0.jb=pressed.Space?.14:A0.jb-dt;
    if(A0.jb>0&&A0.coy>0&&!crouch){pl.vy=6.9+(sprint?.9:0);pl.gr=false;A0.coy=A0.jb=0;A0.jt=0}
    if(!pl.gr){pl.vy-=22*dt;A0.jt=(A0.jt||0)+dt;if(!keys.Space&&pl.vy>2.5&&A0.jt>.1)pl.vy-=38*dt}
    var nx=pl.x+pl.vx*dt,nz=pl.z+pl.vz*dt;if(H(nx,pl.z)<-1.2)nx=pl.x;if(H(pl.x,nz)<-1.2)nz=pl.z;
    pl.x=Math.max(-1590,Math.min(1590,nx));pl.z=Math.max(-1590,Math.min(1590,nz));pl.y+=pl.vy*dt;
    pushAABB(pl,cols,.4);footCars();
    var gh=H(pl.x,pl.z),fv=pl.vy;
    if(pl.vy<=0&&pl.y<=gh+.35){if(!pl.gr&&fv<-5.5)A0.landT=Math.min(.35,-fv*.03);pl.y=gh;pl.vy=0;pl.gr=true}else pl.gr=false;
    A0.landT=Math.max(0,A0.landT-dt);
    var spd=Math.hypot(pl.vx,pl.vz);
    if(fp)pl.hd=Math.atan2(-sy,-cy);else if(spd>.5){var dd=Math.atan2(pl.vx,pl.vz)-pl.hd;dd=Math.atan2(Math.sin(dd),Math.cos(dd));pl.hd+=dd*Math.min(1,12*dt)}
    A0.ss+=(spd-A0.ss)*Math.min(1,12*dt);var ss=A0.ss,mv=Math.min(1,ss/1.1),run=Math.max(0,Math.min(1,(ss-3.4)/4.6)),k=1-Math.exp(-20*dt);
    if(ss>.2)A0.ph+=dt*(3.2+ss*.82)*(pl.gr?1:.4);
    var ph=A0.ph,A=(.34+.6*Math.min(1,Math.max(0,(ss-1.5)/6.7)))*mv,Kb=(.4+1.15*run)*mv,cr=Math.max(crouch?1:0,A0.landT/.35*.7),tL,tR,kL,kR,aL,aR,eL,eR;
    if(pl.gr){tL=-A*Math.sin(ph);tR=-A*Math.sin(ph+Math.PI);kL=Kb*Math.max(0,Math.cos(ph))+.06*mv;kR=Kb*Math.max(0,Math.cos(ph+Math.PI))+.06*mv;
      aL=A*.95*Math.sin(ph);aR=-aL;eL=eR=-(.22+1.25*run)*(mv*.8+.2)-.15}
    else{tL=-.85;kL=1.05;tR=.3;kR=.4;aL=-1;aR=-.6;eL=-.5;eR=-.3}
    tL=tL*(1-cr)-cr;tR=tR*(1-cr)-cr;kL=kL*(1-cr)+1.9*cr;kR=kR*(1-cr)+1.9*cr;
    // Silah tutma pozu (aim blend)
    A0.aimBlend+=((eqW>0?1:0)-A0.aimBlend)*Math.min(1,8*dt);
    var ab=A0.aimBlend;
    A0.recoil=Math.max(0,A0.recoil-dt*6);
    if(ab>0.05){
      aR=aR*(1-ab)+(-1.15-A0.recoil*.35)*ab;
      eR=eR*(1-ab)+(-.35-A0.recoil*.2)*ab;
      aL=aL*(1-ab*.7)+(-.55)*ab*.7;
      eL=eL*(1-ab*.5)+(-.4)*ab*.5;
      armR.rotation.z=(armR.rotation.z||0)*(1-k)+(-.25*ab)*k;
      armL.rotation.z=(armL.rotation.z||0)*(1-k)+(.12*ab)*k;
    }else{armR.rotation.z=(armR.rotation.z||0)*.9;armL.rotation.z=(armL.rotation.z||0)*.9}
    ang(legL,tL,k);ang(legR,tR,k);ang(legL.sh,kL,k);ang(legR.sh,kR,k);ang(armL,aL,k);ang(armR,aR,k);ang(armL.fr,eL,k);ang(armR.fr,eR,k);
    var dh=Math.atan2(Math.sin(pl.hd-A0.prevHd),Math.cos(pl.hd-A0.prevHd));A0.prevHd=pl.hd;A0.turn+=(dh/Math.max(dt,.001)-A0.turn)*Math.min(1,8*dt);
    ang(torso,.05*mv+.3*run+cr*.35+ab*.12,k);torso.rotation.z+=(-Math.max(-.25,Math.min(.25,A0.turn*.045))*run-torso.rotation.z)*k;torso.rotation.y+=(Math.sin(ph)*.14*mv-torso.rotation.y)*k;
    ang(head,-torso.rotation.x*.8+A0.recoil*.08+ab*.06,k);torso.scale.y=1+Math.sin(now*.002)*.01*(1-mv);
    var fL=.46*Math.cos(tL)+.47*Math.cos(tL+kL),fR=.46*Math.cos(tR)+.47*Math.cos(tR+kR);hips.position.y+=(Math.max(fL,fR)-hips.position.y)*Math.min(1,25*dt);
    chr.visible=!fp;chr.position.set(pl.x,pl.y,pl.z);chr.rotation.y=pl.hd;
    blob.visible=!SH;blob.position.set(pl.x,gh+.05,pl.z);blob.material.opacity=.35*Math.max(0,1-(pl.y-gh)/6);
    var tc=inside?null:findCar(),txt='';if(tc!==progT){prog=0;progT=tc;progHide()}
    if(tc){
      if(tc.state==='locked'){
        txt='[E] CAMI KIR (BASILI TUT)   ·   [G] ANAHTAR KLONLA ('+cloners+')';
        if(keys.KeyE){prog+=dt/.9;progShow('CAM KIRILIYOR',prog);if(prog>=1){prog=0;progHide();breakWin(tc);return}}
        else if(keys.KeyG){if(cloners>0){prog+=dt/2.4;progShow('ANAHTAR KLONLANIYOR',prog);if(prog>=1){prog=0;progHide();cloneKey(tc)}}
          else{if(pressed.KeyG)note('ANAHTAR KLONLAYICI YOK — KAÇAKÇIDAN ALINABİLİR (YAKINDA)',3200);progHide()}}
        else{prog=0;progHide()}
      }else{txt='[E] ARABAYA BİN';if(pressed.KeyE){enterCar(tc);return}}
    }else progHide();
    if(!tc){
      if(inside){var nearC=Math.abs(pl.x-IO.x)<3.2&&pl.z>IO.z-.6&&pl.z<IO.z+1.8,nearE=Math.hypot(pl.x-exitPt.x,pl.z-exitPt.z)<1.8;
        if(nearC){txt='[E] '+SHT[inside.type].name+' — ALIŞVERİŞ';if(pressed.KeyE)openMenu()}else if(nearE){txt='[E] ÇIK';if(pressed.KeyE)exitShop()}}
      else{var ns=nearShop();if(ns){txt='[E] '+SHT[ns.type].name+"'E GİR";if(pressed.KeyE){enterShop(ns);return}}}
    }
    pEl.textContent=txt;
    A0.eye+=((1.68-.5*cr)-A0.eye)*Math.min(1,10*dt);var bob=Math.sin(A0.ph*2)*.04*mv*(pl.gr?1:0)-A0.landT*.4;
    if(fp){cam.position.set(pl.x,pl.y+A0.eye+bob,pl.z);cam.rotation.set(pitch,yaw,-(r*.02*mv)+Math.sin(A0.ph)*.006*mv)}
    else{
      var pp=Math.max(-1.2,Math.min(.7,pitch)),cp2=Math.cos(pp),fx=-sy*cp2,fy=Math.sin(pp),fz=-cy*cp2,dist=4+run*.9,
          ox=pl.x,oy=pl.y+A0.eye*.9,oz=pl.z,tx=ox-fx*dist+cy*.55,ty=oy-fy*dist+.15,tz=oz-fz*dist-sy*.55,sT=SC[SC.length-1];
      for(var q=0;q<SC.length;q++){if(clear(cols,ox+(tx-ox)*SC[q],oy+(ty-oy)*SC[q],oz+(tz-oz)*SC[q])){sT=SC[q];break}}
      if(sT<camS)camS=sT;else camS+=(sT-camS)*Math.min(1,4*dt);
      cam.position.set(ox+(tx-ox)*camS,oy+(ty-oy)*camS+bob,oz+(tz-oz)*camS);cam.rotation.set(pp,yaw,0);
    }
    var fT=65+(sprint?9:0)+(fp?5:0);if(Math.abs(fov-fT)>.05){fov+=(fT-fov)*Math.min(1,6*dt);cam.fov=fov;cam.updateProjectionMatrix()}
    sta.firstChild.style.width=stam+'%';sta.className=tired?'low':'';
  }
  function carFrame(dt,now,cols){
    var c=drv,T=CT[c.type],th=(keys.KeyW?1:0)-(keys.KeyS?1:0),si=(keys.KeyA?1:0)-(keys.KeyD?1:0),hb=!!keys.Space;
    if(c.hot>0){c.hot-=dt;th=0;progShow('KONTAK',1-c.hot/c.hotT);if(c.hot<=0){c.eng=true;progHide();note('MOTOR ÇALIŞTI',1200)}}
    var br=driveStep(c,dt,th,si,hb),hit=Math.max(carWalls(c,cols),carCars(c));
    if(hit>2.5){shake=Math.min(.7,hit*.035);c.vx*=.94;c.vz*=.94}
    updRig(c,dt,br);
    var fx=Math.sin(c.h),fz=Math.cos(c.h),spd=Math.abs(c.sp);
    if(((c.spin&&spd<14)||(Math.abs(c.vl)>3.8&&spd>5)||(hb&&spd>6))&&(tick&1)===0){for(var sd=-1;sd<=1;sd+=2)puff(c.x-fx*T.wb+Math.cos(c.h)*sd*.9,c.y+.25,c.z-fz*T.wb-Math.sin(c.h)*sd*.9)}
    if(pressed.KeyE&&spd<4){exitCar();return}
    lookIdle+=dt;if(lookIdle>1.2)camOff*=Math.exp(-3*dt);
    if(fp){c.rig.dash.visible=true;cam.position.set(c.x+Math.cos(c.h)*.42+fx*.15,c.y+1.22,c.z-Math.sin(c.h)*.42+fz*.15);
      cam.rotation.set(Math.max(-.8,Math.min(.8,pitch+.1)),c.h+Math.PI+camOff,c.tr*.5)}
    else{
      c.rig.dash.visible=false;var dA=Math.atan2(Math.sin(c.h-carCamA),Math.cos(c.h-carCamA));carCamA+=dA*Math.min(1,3.2*dt);
      var ang0=carCamA+camOff,dist=6.4+spd*.07,hg=2.3+(-pitch-.15)*4,ox=c.x,oy=c.y+1.3,oz=c.z,tx=ox-Math.sin(ang0)*dist,tz=oz-Math.cos(ang0)*dist,ty=Math.max(c.y+hg,H(tx,tz)+.8),sT=SC[SC.length-1];
      for(var q=0;q<SC.length;q++){if(clear(cols,ox+(tx-ox)*SC[q],oy+(ty-oy)*SC[q],oz+(tz-oz)*SC[q])){sT=SC[q];break}}
      if(sT<camS)camS=sT;else camS+=(sT-camS)*Math.min(1,4*dt);
      var kk=Math.min(1,10*dt);cam.position.x+=(ox+(tx-ox)*camS-cam.position.x)*kk;cam.position.y+=(oy+(ty-oy)*camS-cam.position.y)*kk;cam.position.z+=(oz+(tz-oz)*camS-cam.position.z)*kk;
      cam.lookAt(c.x+fx*2.5,c.y+1.1,c.z+fz*2.5)}
    var fT=56+Math.min(1,spd/T.vmax)*16;fov+=(fT-fov)*Math.min(1,5*dt);cam.fov=fov;cam.updateProjectionMatrix();
    spdBox.firstChild.textContent=Math.round(spd*3.6);spdBox.querySelector('s').textContent=c.sp<-.5?'R':(spd<.5?'N':Math.max(1,c.gear|0));
    spdBox.querySelector('b').style.width=(c.eng?Math.min(100,c.rpm*100):0)+'%';
    pEl.textContent=spd<4?'[E] ARABADAN İN':'';
  }

  // =================== DÜKKÂNLAR ===================
  var inside=null,saved=null,menuOpen=false,menuSel=0,deal=null,IO={x:-1500,z:1450},RW=14,RD=10,RH=3.6,intCols=[],IN=new THREE.Group(),keeper=null,exitPt={x:0,z:0},fadeBusy=false,sunI=1.85;
  scene.add(IN);IN.visible=false;
  var BOXI=new THREE.BoxGeometry(1,1,1),matC={};
  function matf(c,basic){var k=c+(basic?'b':'l');return matC[k]||(matC[k]=basic?new THREE.MeshBasicMaterial({color:c,fog:false}):new THREE.MeshLambertMaterial({color:c,fog:false}))}
  function ib(w,h,d,c,x,y,z,basic){var m=new THREE.Mesh(BOXI,matf(c,basic));m.scale.set(w,h,d);m.position.set(IO.x+x,y,IO.z+z);IN.add(m);return m}
  function ibl(w,h,d,c,x,y,z){return ib(w,h,d,c,x,y,z,true)}
  function isp(r,c,x,y,z){var m=new THREE.Mesh(new THREE.SphereGeometry(r,10,8),matf(c));m.position.set(IO.x+x,y,IO.z+z);IN.add(m);return m}
  function icy(rt,rb,h,c,x,y,z){var m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,12),matf(c));m.position.set(IO.x+x,y,IO.z+z);IN.add(m);return m}
  var SHOP_ITEMS={
    market:[{n:'Ekmek',p:2,d:'Taze somun ekmek',k:'food'},{n:'Su',p:1,d:'0,5 L pet şişe',k:'bottle',c:0x7ec8ff},{n:'Cips',p:3,d:'Acılı patates cipsi',k:'food'},{n:'Süt',p:3,d:'1 litre',k:'bottle',c:0xf4f4f4},{n:'Enerji İçeceği',p:5,d:'Soğuk, gazlı',k:'bottle',c:0xd6ff3a}],
    manav:[{n:'Domates',p:3,d:'1 kg, yerli',k:'fruit',c:0xd8281f},{n:'Elma',p:4,d:'1 kg, Amasya',k:'fruit',c:0xcc3030},{n:'Muz',p:5,d:'1 kg',k:'fruit',c:0xf2d53c},{n:'Portakal',p:4,d:'1 kg',k:'fruit',c:0xf28c1e},{n:'Karpuz',p:8,d:'Küçük boy',k:'fruit',c:0x2f8a3a}],
    silahci:[{n:'Tabanca',p:850,d:'9mm yarı otomatik',k:'gun',w:1},{n:'Pompalı',p:1900,d:'12 kalibre',k:'gun',w:2},{n:'Otomatik Tüfek',p:3400,d:'30 mermilik şarjör',k:'gun',w:3},{n:'Mermi (30)',p:120,d:'9mm kutu',k:'ammo'}],
    kacakci:[{n:'Anahtar Klonlayıcı',p:400,d:'Kilitli araba anahtarını kopyalar',k:'device',fn:'cloner'},{n:'Sahte Plaka',p:650,d:'Çalıntı arabalar için',k:'device'},{n:'Alarm Susturucu',p:300,d:'Araba alarmlarını bastırır',k:'device'}],
    galeri:[
      {n:'Spor Jant Seti',p:1200,d:'Özel jant (görsel)',k:'device'},
      {n:'Performans Kiti',p:2500,d:'Motor yazılımı (yakında)',k:'device'},
      {n:'Lüks Koltuk',p:800,d:'Deri döşeme (yakında)',k:'device'}
    ]};

  var signMats={};
  function signTex(T){var c=doc.createElement('canvas');c.width=512;c.height=128;var g=c.getContext('2d');g.fillStyle='#'+('000000'+T.col.toString(16)).slice(-6);g.fillRect(0,0,512,128);
    g.fillStyle='rgba(255,255,255,.9)';g.fillRect(8,8,496,6);g.fillRect(8,114,496,6);g.fillStyle='#fff';g.font='700 78px Anton,Impact,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(T.name,256,66);return new THREE.CanvasTexture(c)}
  function shopObj(sh){var T=SHT[sh.type];if(!signMats[sh.type])signMats[sh.type]=new THREE.MeshBasicMaterial({map:signTex(T),color:0xb8b8b8});
    var g=new THREE.Group(),sg=new THREE.Mesh(new THREE.PlaneGeometry(8.6,1.4),signMats[sh.type]);sg.position.set(sh.sx,4.25,sh.sz+.32);g.add(sg);
    var mk=new THREE.Mesh(new THREE.OctahedronGeometry(.42),new THREE.MeshBasicMaterial({color:sh.type==='kacakci'?0x9a78d8:T.col}));mk.position.set(sh.sx,2.5,sh.sz+4);g.add(mk);g.mk=mk;scene.add(g);return g}
  function actShops(){for(var i=0;i<shopsAll.length;i++){var s=shopsAll[i],dx=s.x-pl.x,dz=s.z-pl.z,d2=dx*dx+dz*dz;
    if(!s.obj&&d2<190*190)s.obj=shopObj(s);else if(s.obj&&d2>260*260){scene.remove(s.obj);s.obj=null}}}
  function nearShop(){for(var i=0;i<shopsAll.length;i++){var s=shopsAll[i],rad=s.isGallery?5.5:3.4;if(Math.abs(pl.x-s.x)<rad&&Math.abs(pl.z-s.z)<rad)return s}return null}

  function nl(g,c,x,y,z,sc){var m=new THREE.Mesh(g,matf(c));m.position.set(x,y,z);if(sc)m.scale.set(sc[0],sc[1],sc[2]);return m}
  function mkNPC(shirt,pants,hair,extra){
    var g=new THREE.Group(),sk=pedSkin[(Math.random()*pedSkin.length)|0]||0xd8a47f;
    var hr=hair||pedHair[(Math.random()*pedHair.length)|0]||0x1a1a1a;
    var seed=(Math.random()*1000)|0;
    var torso=new THREE.Group(),head=new THREE.Group();
    // Bacaklar
    g.add(nl(new THREE.CylinderGeometry(.09,.075,.9,10),pants,-.1,.45,0),nl(new THREE.CylinderGeometry(.09,.075,.9,10),pants,.1,.45,0));
    // Ayakkabı
    g.add(nl(BOXI,0x1a1a1a,-.1,.06,.02,[.12,.08,.18]),nl(BOXI,0x1a1a1a,.1,.06,.02,[.12,.08,.18]));
    // Gövde
    torso.position.y=.95;
    torso.add(nl(new THREE.CylinderGeometry(.21,.18,.6,12),shirt,0,.3,0,[1,1,.62]));
    if(extra==='apron')torso.add(nl(BOXI,0x3a8f4a,0,.25,.13,[.3,.5,.02]));
    if(extra==='vest')torso.add(nl(BOXI,0x2a2a30,0,.32,.12,[.38,.5,.04]));
    // Kafa + yüz dokusu
    head.position.y=.64;
    var faceMat=new THREE.MeshLambertMaterial({map:makeFaceTex(sk,hr,seed)});
    var skinMat=new THREE.MeshLambertMaterial({color:sk});
    var hairMat=new THREE.MeshLambertMaterial({color:hr});
    // Kutu kafa (yüz önde)
    var headGeo=new THREE.BoxGeometry(.24,.26,.24);
    var headMesh=new THREE.Mesh(headGeo,[skinMat,skinMat,hairMat,skinMat,faceMat,skinMat]);
    headMesh.position.set(0,.14,0);head.add(headMesh);
    // Saç üst
    head.add(nl(BOXI,hr,0,.3,0,[.25,.08,.25]));
    // Kulaklar
    head.add(nl(BOXI,sk,-.13,.14,0,[.04,.08,.06]),nl(BOXI,sk,.13,.14,0,[.04,.08,.06]));
    if(extra==='hood')head.add(nl(new THREE.SphereGeometry(.17,10,8),0x24242a,0,.2,-.02,[1,1.05,1.1]));
    if(extra==='shades'){
      head.add(nl(BOXI,0x050505,0,.16,.13,[.22,.045,.03]));
      head.add(nl(BOXI,0x222222,-.06,.16,.14,[.07,.04,.01]),nl(BOXI,0x222222,.06,.16,.14,[.07,.04,.01]));
    }
    torso.add(head);
    var arms=[];
    [-1,1].forEach(function(s){
      var a=new THREE.Group();a.position.set(s*.27,.55,0);
      a.add(nl(new THREE.CylinderGeometry(.055,.05,.5,8),shirt,0,-.25,0));
      a.add(nl(new THREE.SphereGeometry(.05,8,6),sk,0,-.53,0));
      torso.add(a);arms.push(a);
    });
    g.add(torso);
    return{g:g,torso:torso,head:head,armL:arms[0],armR:arms[1]};
  }

  function gunBuild(w,b){
    if(w===1){b(.045,.05,.19,0x30343c,0,.045,0);b(.04,.034,.17,0x1a1a1e,0,0,-.005);b(.022,.022,.04,0x0d0d10,0,.045,.115);
      b(.04,.11,.055,0x1a1a1e,0,-.07,-.075,.22);b(.042,.012,.06,0x333840,0,-.13,-.085,.22);b(.02,.02,.05,0x15151a,0,-.033,.025);b(.008,.025,.01,0x888888,0,-.03,0);
      b(.01,.012,.01,0xd0d0d0,0,.075,.08);b(.012,.012,.01,0xd0d0d0,0,.075,-.07)}
    else if(w===2){b(.03,.03,.7,0x30343c,0,.05,.25);b(.028,.028,.55,0x3a3e46,0,.015,.2);b(.05,.07,.22,0x1e2026,0,.03,-.2);b(.052,.045,.16,0x6b4423,0,0,.12);
      b(.045,.1,.35,0x6b4423,0,-.01,-.48,-.1);b(.04,.11,.05,0x6b4423,0,-.07,-.28,.3);b(.012,.015,.012,0xd0d0d0,0,.072,.58)}
    else{b(.05,.08,.3,0x25282e,0,.03,-.1);b(.025,.025,.35,0x1a1a1e,0,.045,.28);b(.055,.06,.28,0x30343c,0,.035,.15);b(.04,.2,.07,0x15151a,0,-.12,-.05,-.15);
      b(.05,.1,.28,0x1a1a1e,0,0,-.42);b(.04,.1,.05,0x1a1a1e,0,-.07,-.2,.3);b(.02,.02,.2,0x3a3a40,0,.09,-.05);b(.035,.035,.05,0x0d0d10,0,.045,.47)}}
  function buildInterior(type){
    while(IN.children.length){var o=IN.children.pop();if(o.geometry&&o.geometry!==BOXI)o.geometry.dispose()}
    intCols=[];var P={market:{w:0xd2d9d2,f:0x98a298,c:0xc4cbd0,sh:0xb4bcc4},manav:{w:0xdfcda6,f:0x8a6c48,c:0xb8955a,sh:0x987548},silahci:{w:0x4c4c56,f:0x2a2a30,c:0x3c3c45,sh:0x585862},kacakci:{w:0x54486a,f:0x2e2a38,c:0x66557e,sh:0x7a6a94},galeri:{w:0xe8f0f8,f:0x2a3038,c:0x3a4050,sh:0xc0c8d0}}[type]||{w:0xd2d9d2,f:0x98a298,c:0xc4cbd0,sh:0xb4bcc4},i,j,k;
    ib(RW,.2,RD,P.f,0,-.1,0);ib(RW,.2,RD,P.w,0,RH+.1,0);
    ib(RW,RH,.3,P.w,0,RH/2,-RD/2-.15);ib(RW,RH,.3,P.w,0,RH/2,RD/2+.15);ib(.3,RH,RD,P.w,-RW/2-.15,RH/2,0);ib(.3,RH,RD,P.w,RW/2+.15,RH/2,0);
    intCols.push([IO.x,IO.z-RD/2-.15,RW/2+.3,.2,5],[IO.x,IO.z+RD/2+.15,RW/2+.3,.2,5],[IO.x-RW/2-.15,IO.z,.2,RD/2,5],[IO.x+RW/2+.15,IO.z,.2,RD/2,5]);
    var lc=type==='kacakci'?0xd0b0ff:0xfff6d8;ibl(8,.06,.35,lc,0,RH-.02,-1);ibl(8,.06,.35,lc,0,RH-.02,2.6);
    ib(2.2,2.7,.1,0x2a3340,0,1.35,RD/2-.05);ibl(1.2,.25,.05,0x39d98a,0,2.95,RD/2-.1);exitPt={x:IO.x,z:IO.z+RD/2-1};
    ib(6,1.1,1.1,P.c,0,.55,-1.4);ib(6.3,.08,1.35,type==='silahci'?0x8ec3d8:0xf0f0f0,0,1.14,-1.4);ib(.5,.3,.4,0x222222,1.8,1.33,-1.4);ibl(.3,.12,.02,0x56e39f,1.8,1.45,-1.2);
    intCols.push([IO.x,IO.z-1.4,3.15,.68,1.2]);
    var pc=[0xd8281f,0xf2d53c,0x3a7bd5,0x2f8a3a,0xf28c1e,0xffffff,0x8e44ad],ri=0,rr=function(){ri++;return hash(ri*3.7,ri*1.3)};
    if(type==='market'){
      for(k=-3;k<=3;k++){ib(1.8,2.3,.5,P.sh,k*1.9,1.15,-4.55);for(i=0;i<3;i++)for(j=0;j<3;j++)ib(.32,.4,.25,pc[(rr()*7)|0],k*1.9-.5+j*.5,.45+i*.6,-4.25)}
      intCols.push([IO.x,IO.z-4.55,7,.3,2.3]);
      [-3.6,3.6].forEach(function(x){ib(.6,1.5,3.6,P.sh,x,.75,.8);for(var i=0;i<3;i++)for(var j=0;j<5;j++){ib(.25,.3,.3,pc[(rr()*7)|0],x-.4,.4+i*.45,-.8+j*.65);ib(.25,.3,.3,pc[(rr()*7)|0],x+.4,.4+i*.45,-.8+j*.65)}intCols.push([IO.x+x,IO.z+.8,.7,1.9,1.5])});
      ib(1.2,2.2,.8,0xf4f8fb,-6.2,1.1,-2.2);ibl(1,1.8,.02,0xbfe6ff,-6.2,1.1,-1.78);intCols.push([IO.x-6.2,IO.z-2.2,.7,.5,2.2]);
    }else if(type==='manav'){
      for(k=0;k<5;k++){ib(1.8,.6,.9,0x8a6a3a,-5.4+k*2.7,.3,-4.4);var fc=[0xd8281f,0x2f8a3a,0xf2d53c,0xf28c1e,0xcc3030][k];
        for(i=0;i<4;i++)for(j=0;j<3;j++)isp(.14,fc,-5.4+k*2.7-.6+i*.4,.72,-4.4-.25+j*.25)}
      intCols.push([IO.x,IO.z-4.4,7,.5,.7]);
      ib(.5,.08,.5,0xcfcfcf,-2.2,1.22,-1.4);ib(.04,.25,.04,0x888888,-2.2,1.35,-1.4);
      for(k=0;k<3;k++){ib(1.4,.6,.8,0x8a6a3a,-6.2,.3,-1+k*1.8);isp(.15,[0xcc3030,0xf2d53c,0x2f8a3a][k],-6.2,.75,-1+k*1.8);isp(.15,[0xf28c1e,0xcc3030,0xd8281f][k],-6.2,.75,-.7+k*1.8)}intCols.push([IO.x-6.2,IO.z+.8,.8,2.2,.7]);
    }else if(type==='silahci'){
      ib(10,2.2,.1,0x5c5c66,0,1.8,-4.9);ibl(6,.1,.05,0xff2a2a,0,3.1,-4.85);
      function mount(w,x,y,sc,ry){var g=new THREE.Group(),bb=function(a,h,c2,col,x2,y2,z2,rx){var m=new THREE.Mesh(BOXI,matf(col));m.scale.set(a,h,c2);m.position.set(x2,y2,z2);if(rx)m.rotation.x=rx;g.add(m)};
        gunBuild(w,bb);g.scale.set(sc,sc,sc);g.rotation.y=Math.PI/2;g.position.set(IO.x+x,y,IO.z-4.78);IN.add(g)}
      [[-2.9,2.6],[2.4,2.6]].forEach(function(a){mount(3,a[0],a[1],1.5);ib(1.6,.04,.06,0x1a1a1e,a[0],a[1]-.13,-4.82);ib(.32,.1,.01,0xfff2c0,a[0],a[1]-.3,-4.84)});
      [[-2.4,2.15],[1.8,2.15]].forEach(function(a){mount(2,a[0],a[1],1.5);ib(1.6,.04,.06,0x1a1a1e,a[0],a[1]-.12,-4.82);ib(.32,.1,.01,0xfff2c0,a[0],a[1]-.3,-4.84)});
      for(k=0;k<6;k++){mount(1,-4+k*1.6,1.55,2.6);ib(.1,.1,.06,0x1a1a1e,-4+k*1.6,1.55,-4.84);ib(.3,.1,.01,0xfff2c0,-4+k*1.6,1.05,-4.84)}
      ibl(7,.06,.08,0xfff0d0,0,2.97,-4.75);ib(1,.1,.14,0xd8a02a,-2.4,1.22,-1.4);ib(1,.1,.14,0xd8a02a,-1.3,1.22,-1.4);ib(.2,.1,.14,0xd8a02a,-.6,1.22,-1.4);
      intCols.push([IO.x,IO.z-4.9,5.2,.2,3]);
      ib(1,.5,.6,0x6b5a3a,-5.6,.25,2.5);ib(1,.5,.6,0x6b5a3a,-5.6,.75,2.5);ib(.9,1.3,.05,0xf2f2f2,5.8,1.4,-3.2);ibl(.5,.5,.06,0xcc2222,5.8,1.5,-3.15);ibl(.2,.2,.07,0xf2f2f2,5.8,1.5,-3.1);
      intCols.push([IO.x-5.6,IO.z+2.5,.6,.4,1]);
    }else if(type==='galeri'){
      // Lüks cam showroom iç mekan
      // Parlak zemin çizgileri
      ibl(12,.02,.08,0x1a8cff,0,.02,-2);
      ibl(12,.02,.08,0x1a8cff,0,.02,1.5);
      // Sergi platformları + arabalar
      // Sergi platformları (genel)
      for(var di=-1;di<=1;di++){
        var dx=di*4.5, dz=-3.3;
        ib(5.0,.1,2.8,0x1a1e28,dx,.05,dz);
        ibl(4.6,.02,2.4,0x2a8cff,dx,.11,dz);
        ib(.08,1.0,.08,0xc0c0c8,dx+2.0,.5,dz+1.0);
        ib(.45,.2,.02,0xffffff,dx+2.0,1.05,dz+1.0);
      }
      // Yan cam vitrin efekti
      ibl(.05,3.2,8,0xa0d8f0,-RW/2+.2,1.6,0);
      ibl(.05,3.2,8,0xa0d8f0,RW/2-.2,1.6,0);
      // Logo duvar
      ib(6,.8,.1,0x0a0e18,0,2.8,-RD/2+.2);ibl(5.5,.5,.05,0x1a8cff,0,2.8,-RD/2+.25);
      intCols.push([IO.x,IO.z-3.3,8,2,1.5]);
    }else{
      ib(1,1,1,0x5a4a3a,-5,.5,-4);ib(1,1,1,0x4a3a2a,-5,1.5,-4);ib(1.2,.8,1,0x6a5a4a,-3.6,.4,-4.2);ib(1,1,1,0x5a4a3a,5,.5,-4);ib(1,1,1,0x4a3a2a,5.2,.5,-2.8);
      icy(.4,.4,1,0x335544,4.4,.5,-4.3);icy(.4,.4,1,0x553333,-2.2,.5,-4.4);ibl(2.4,.2,.05,0x39ff88,4.8,2.4,-4.85);ibl(10,.05,.1,0xb48cff,0,.05,-4.85);ibl(.6,.08,.6,0xffe0a0,0,RH-.02,-3.4);ibl(.6,.08,.6,0xffe0a0,-4,RH-.02,1);ibl(.6,.08,.6,0xffe0a0,4,RH-.02,1);ibl(1.4,.14,.05,0xb48cff,-4.8,2.2,-4.85);
      ib(.7,.15,.5,0x222222,-1.6,1.26,-1.4);ibl(.15,.03,.03,0xb48cff,-1.6,1.35,-1.18);intCols.push([IO.x,IO.z-4.1,6,.6,2],[IO.x-2.9,IO.z-4.3,.7,.4,.8]);
    }
    var cfg={market:[0x2e9e5b,0x2a2a30,0x2a1d14,'polo'],manav:[0xf3e4c2,0x4a3a2a,0x3a2a1a,'apron'],silahci:[0x3a3a42,0x1a1a1f,0x111111,'vest'],kacakci:[0x24242a,0x1a1a20,0x111111,'hood'],galeri:[0x1a1a2e,0xf0f0f0,0x1a1a1a,'polo']}[type]||[0x2a2a30,0x1a1a1a,0x1a1a1a,''];
    keeper=mkNPC(cfg[0],cfg[1],cfg[2],type==='manav'?'apron':type==='kacakci'?'hood':type==='silahci'?'shades':'');keeper.g.position.set(IO.x,0,IO.z-2.5);IN.add(keeper.g)}
  function fade(cb){if(fadeBusy)return;fadeBusy=true;fxEl.style.opacity=1;setTimeout(function(){cb();fxEl.style.opacity=0;fadeBusy=false},320)}
  var fxEl=doc.createElement('div');fxEl.style.cssText='position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:9;transition:opacity .3s';doc.body.appendChild(fxEl);
  var mmDiv=null;
  function enterShop(sh){fade(function(){saved={x:pl.x,z:pl.z,yaw:yaw};inside=sh;setINS(true);buildInterior(sh.type);IN.visible=true;
    // Tezgahın önünde başla (keeper IO.z-2.5, etkileşim zonu IO.z-0.6 .. IO.z+1.8)
    pl.x=IO.x;pl.z=IO.z+0.9;pl.y=0;pl.vx=pl.vz=pl.vy=0;yaw=0;pitch=-.08;pl.hd=Math.PI;camS=1;fp=false;
    var li={market:[0xfff4e4,.95],manav:[0xfff0d8,.9],silahci:[0xf2f5ff,1],kacakci:[0xdcc8ff,1.05],galeri:[0xe8f4ff,1.1]}[sh.type]||[0xfff4e4,.95];if(bloomP)bloomP.enabled=false;hemi.color.setHex(li[0]);hemi.groundColor.setHex(0x6a6258);hemi.intensity=li[1];sl.intensity=.12;progHide();if(mmDiv)mmDiv.style.display='none';note(SHT[sh.type].name+' — HOŞ GELDİN',1800)})}
  function exitShop(){fade(function(){setINS(false);inside=null;IN.visible=false;if(bloomP)bloomP.enabled=true;hemi.color.setHex(0xffb586);hemi.groundColor.setHex(0x1d162c);hemi.intensity=1.02;sl.intensity=sunI;
    pl.x=saved.x;pl.z=saved.z;pl.y=H(pl.x,pl.z);pl.vx=pl.vz=pl.vy=0;yaw=Math.PI;pitch=-.15;pl.hd=0;camS=1;closeMenu();if(mmDiv)mmDiv.style.display='block';updInv();saveGame(true)})}
  function insideTick(dt,now){if(!keeper)return;keeper.torso.scale.y=1+Math.sin(now*.002)*.012;
    if(!deal){var a=Math.atan2(pl.x-keeper.g.position.x,pl.z-keeper.g.position.z);keeper.head.rotation.y+=(Math.max(-1,Math.min(1,a))*.8-keeper.head.rotation.y)*Math.min(1,5*dt);keeper.g.rotation.y*=.9}}

  var shopUI=doc.createElement('div');shopUI.id='shopui';doc.body.appendChild(shopUI);
  var dealT=doc.createElement('div');dealT.id='dealt';dealT.innerHTML='<b></b><span></span>';doc.body.appendChild(dealT);
  function renderMenu(){var its=SHOP_ITEMS[inside.type];shopUI.innerHTML='<h2>'+SHT[inside.type].name+'</h2><div class="bal">BAKİYE  $'+money.toLocaleString('tr-TR')+'</div>';
    its.forEach(function(it,n){var r=doc.createElement('div');r.className='row'+(n===menuSel?' sel':'');r.innerHTML='<div>'+it.n+'<small>'+it.d+'</small></div><div class="p">$'+it.p+'</div>';
      r.onmouseenter=function(){menuSel=n;renderMenu()};r.onclick=function(){menuSel=n;buy(it)};shopUI.appendChild(r)});
    var h=doc.createElement('div');h.className='hint';h.textContent='↑↓ SEÇ · ENTER SATIN AL · ESC KAPAT';shopUI.appendChild(h)}
  function openMenu(){menuOpen=true;menuSel=0;renderMenu();shopUI.style.display='block';if(doc.exitPointerLock)doc.exitPointerLock();pEl.textContent=''}
  function closeMenu(){menuOpen=false;shopUI.style.display='none';try{if(cv.requestPointerLock)cv.requestPointerLock()}catch(e){}}
  function buy(it){
    if(money<it.p){note('YETERSİZ BAKİYE',1800);return}
    money-=it.p;updInv();
    if(it.k==='car'){
      // Arabayı galeri dışına spawn et, oyuncuyu bindir
      closeMenu();
      var outX=(saved?saved.x:pl.x), outZ=(saved?saved.z:pl.z)+6;
      var nc={id:carsAll.length,type:it.car,ci:-1,x:outX,z:outZ,y:H(outX,outZ),h:0,state:'owned',alarm:0,flash:0,broken:false,
        vx:0,vz:0,sp:0,steer:0,eng:true,hot:0,hotT:0,tp:0,tr:0,mesh:null,drv:false,rig:null,hz:null};
      carsAll.push(nc);
      note('SATIN ALDIN: '+it.n+' — DIŞARIDA HAZIR!',3200);
      // Çık ve arabaya bin
      setTimeout(function(){
        if(inside)exitShop();
        setTimeout(function(){
          nc.x=pl.x+Math.sin(pl.hd)*5;nc.z=pl.z+Math.cos(pl.hd)*5;nc.y=H(nc.x,nc.z);nc.h=pl.hd;
          mkParked(nc);enterCar(nc);
        },400);
      },600);
      return;
    }
    startDeal(it);
  }
  addEventListener('keydown',function(e){
    if(e.code==='Tab'){e.preventDefault();togInv();return}
    if(!menuOpen)return;e.preventDefault();var its=SHOP_ITEMS[inside.type];
    if(e.code==='ArrowDown'||e.code==='KeyS'){menuSel=(menuSel+1)%its.length;renderMenu()}
    else if(e.code==='ArrowUp'||e.code==='KeyW'){menuSel=(menuSel+its.length-1)%its.length;renderMenu()}
    else if(e.code==='Enter'||e.code==='Space'){buy(its[menuSel])}
    else if(e.code==='Escape'||e.code==='KeyE')closeMenu()});
  function idlePose(dt){var k=Math.min(1,10*dt);ang(legL,0,k);ang(legR,0,k);ang(legL.sh,0,k);ang(legR.sh,0,k);ang(armL,0,k);ang(torso,0,k);ang(head,0,k);ang(armL.fr,-.15,k);ang(armR.fr,-.15,k);
    hips.position.y+=(.93-hips.position.y)*k;torso.rotation.z*=.9;torso.rotation.y*=.9;chr.visible=true;chr.position.set(pl.x,0,pl.z);chr.rotation.y=pl.hd}
  function menuFrame(dt,now){idlePose(dt);ang(armR,0,Math.min(1,10*dt));pEl.textContent=''}

  function makeItem(it){var g=new THREE.Group(),L=it.w===3?.85:it.w===2?.75:.3;
    function bx(w,h,d,c,x,y,z,rx){var m=new THREE.Mesh(BOXI,matf(c));m.scale.set(w,h,d);m.position.set(x,y,z);if(rx)m.rotation.x=rx;g.add(m)}
    if(it.k==='gun'){gunBuild(it.w,bx)}
    else if(it.k==='fruit'){bx(.26,.3,.18,0xb08a5a,0,0,0);for(var j=0;j<3;j++){var s=new THREE.Mesh(new THREE.SphereGeometry(.07,8,6),matf(it.c));s.position.set(-.07+j*.07,.18,0);g.add(s)}}
    else if(it.k==='bottle'){var b=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.24,10),matf(it.c));g.add(b);bx(.06,.05,.06,0x222222,0,.14,0)}
    else if(it.k==='ammo'){bx(.2,.1,.14,0xd8a02a,0,0,0);bx(.2,.02,.14,0x333333,0,.06,0)}
    else if(it.k==='device'){bx(.2,.06,.12,0x1c1c24,0,0,0);var l=new THREE.Mesh(new THREE.SphereGeometry(.02,6,6),matf(0x39ff88,true));l.position.set(.06,.04,0);g.add(l)}
    else{bx(.22,.28,.14,0xc9a06a,0,0,0);bx(.22,.05,.14,0xb08a5a,0,.16,0)}
    IN.add(g);return g}
  function ease(u){u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)}
  function startDeal(it){menuOpen=false;shopUI.style.display='none';
    pl.x=IO.x-1;pl.z=IO.z-.1;pl.vx=pl.vz=0;pl.hd=Math.PI;yaw=0;
    deal={it:it,t:0,dur:it.k==='gun'?3.6:2.7,item:makeItem(it)};dealT.firstElementChild.textContent=it.k==='gun'?'YENİ SİLAH':'SATIN ALINDI';dealT.lastElementChild.textContent=it.n.toUpperCase()}
  function dealPos(d,p){var it=d.it,rk=it.k==='gun'?[IO.x+2.4,1.75,IO.z-4.6]:[IO.x+1.6,1.4,IO.z-4.3],ct=[IO.x+.1,1.4,IO.z-1.4],fr=[IO.x-.9,1.4,IO.z-.5],o,u;
    if(p<.25)o=rk;else if(p<.5){u=ease((p-.25)/.25);o=[rk[0]+(ct[0]-rk[0])*u,rk[1]+(ct[1]-rk[1])*u+Math.sin(u*Math.PI)*.35,rk[2]+(ct[2]-rk[2])*u]}
    else if(p<.8){u=ease((p-.5)/.3);o=[ct[0]+(fr[0]-ct[0])*u,ct[1]+(fr[1]-ct[1])*u+Math.sin(u*Math.PI)*.15,ct[2]+(fr[2]-ct[2])*u]}else o=fr;return o}
  function dealFrame(dt,now){var d=deal;d.t+=dt;var p=d.t/d.dur;idlePose(dt);
    var pos=dealPos(d,p);d.item.position.set(pos[0],pos[1],pos[2]);
    var gs=d.it.k==='gun'?[0,2.4,.95,1.1][d.it.w]:1,big=gs*(1+(d.it.k==='gun'?.4:0)*ease((p-.5)/.3));d.item.scale.set(big,big,big);d.item.rotation.y=p>.5?(p-.5)/.3*Math.PI*(d.it.k==='gun'?2:1):0;d.item.rotation.x=d.it.k==='gun'&&p>.8?Math.sin(now*.01)*.05:0;
    var ry=p<.25?Math.PI*ease(p/.2):p<.5?Math.PI*(1-ease((p-.25)/.25)):0;keeper.g.rotation.y=ry;
    keeper.armR.rotation.x=p<.25?-1.5*ease(p/.2):p<.5?-1.1:p<.8?-1.4:-1.4*(1-ease((p-.8)/.2));
    armR.rotation.x=p>.5?-1.05*ease((p-.5)/.3)*(p<.85?1:1-ease((p-.85)/.15)):0;
    dealT.style.opacity=p>.55&&p<.97?1:0;
    cam.position.x+=(IO.x+2.6-cam.position.x)*Math.min(1,4*dt);cam.position.y+=(1.8-cam.position.y)*Math.min(1,4*dt);cam.position.z+=(IO.z+1.6-cam.position.z)*Math.min(1,4*dt);
    cam.lookAt(IO.x-.2,1.25,IO.z-1.4);
    if(p>=1){var it=d.it;if(it.fn==='cloner')cloners++;else if(it.k==='ammo')ammo+=30;else{inv[it.n]=(inv[it.n]||0)+1;if(it.k==='gun'){eqW=it.w;ammo+=15}}updInv();note('SATIN ALDIN: '+it.n,2600);IN.remove(d.item);deal=null;dealT.style.opacity=0;keeper.armR.rotation.x=0;keeper.g.rotation.y=0}}

  var invp=doc.createElement('div');invp.id='invp';doc.body.appendChild(invp);
  function togInv(){if(invp.style.display==='block'){invp.style.display='none';return}
    var h='<h2>ENVANTER</h2><div>NAKİT <b>$'+money.toLocaleString('tr-TR')+'</b></div><div>ANAHTAR KLONLAYICI <b>×'+cloners+'</b></div>',ks=Object.keys(inv);
    if(!ks.length)h+='<div class="e">Başka eşya yok. Dükkânlardan alışveriş yap.</div>';ks.forEach(function(k){h+='<div>'+k.toUpperCase()+' <b>×'+inv[k]+'</b></div>'});invp.innerHTML=h;invp.style.display='block'}

  // =================== RADAR + HARİTA ===================
  var st4=doc.createElement('style');st4.textContent='#mm{width:200px!important;height:200px!important;border:3px solid #fff!important;border-radius:50%!important;box-shadow:0 0 0 3px #0009,0 6px 18px #000b;background:#000;overflow:hidden}#mm canvas{image-rendering:auto!important}'+
   '#bigmap{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:640px;height:640px;z-index:9;display:none;border:3px solid #fff;box-shadow:0 0 0 9999px #000b;background:#14171c}#bigmap canvas{width:100%;height:100%;display:block}'+
   '#shopui{position:fixed;right:5%;top:50%;transform:translateY(-50%);width:380px;z-index:9;background:rgba(10,12,18,.9);border:1px solid #fff4;border-radius:6px;padding:16px 18px;font-family:Rajdhani,sans-serif;color:#fff;display:none}'+
   '#shopui h2,#invp h2{font:400 34px Anton,Impact,sans-serif;letter-spacing:.08em;margin-bottom:4px}#shopui .bal{opacity:.8;letter-spacing:.15em;margin-bottom:10px}'+
   '#shopui .row{display:flex;justify-content:space-between;padding:8px 10px;cursor:pointer;border-left:4px solid transparent;opacity:.75}#shopui .row.sel{opacity:1;background:linear-gradient(90deg,rgba(255,78,126,.35),transparent);border-left-color:#ff4e7e}'+
   '#shopui .row small{display:block;opacity:.65;font-size:13px}#shopui .p{font-weight:700;color:#7dff9b}#shopui .hint{margin-top:10px;font-size:13px;opacity:.6;letter-spacing:.12em}'+
   '#dealt{position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:9;text-align:center;font-family:Anton,Impact,sans-serif;color:#fff;text-shadow:0 4px 18px #000;opacity:0;transition:opacity .4s;pointer-events:none}#dealt b{display:block;font-size:20px;letter-spacing:.4em;color:#ffb347;font-weight:400}#dealt span{font-size:54px;letter-spacing:.06em}'+
   '#invp{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9;background:rgba(10,12,18,.92);border:1px solid #fff4;border-radius:6px;padding:18px 26px;min-width:320px;font:600 18px Rajdhani,sans-serif;letter-spacing:.1em;color:#fff;display:none}#invp div{padding:4px 0}#invp b{color:#7dff9b;float:right;margin-left:30px}#invp .e{opacity:.6;font-size:14px}';
  doc.head.appendChild(st4);
  mmDiv=doc.createElement('div');mmDiv.id='mm';var rc=doc.createElement('canvas');rc.width=rc.height=200;mmDiv.appendChild(rc);doc.body.appendChild(mmDiv);var rg=rc.getContext('2d');
  var RSZ=1600,mapC=doc.createElement('canvas');mapC.width=mapC.height=RSZ;var mapG=mapC.getContext('2d'),mapIm=mapG.createImageData(RSZ,RSZ),mapRow=0,mapDone=false;
  function mapSlice(){var end=Math.min(RSZ,mapRow+25);
    for(;mapRow<end;mapRow++)for(var px=0;px<RSZ;px++){var x=-1600+px*2+1,z=-1600+mapRow*2+1,zn=zoneAt(x,z),r,g,b,o=(mapRow*RSZ+px)*4;
      if(zn==='sea'){r=46;g=86;b=128}else if(zn==='beach'){r=122;g=114;b=92}else if(zn==='wild'){var h=Math.min(1,H(x,z)/150);r=38+h*70;g=54+h*50;b=40+h*60}
      else{var dx=((x%60)+60)%60,dz=((z%60)+60)%60;if(Math.min(dx,60-dx)<5.5||Math.min(dz,60-dz)<5.5){r=118;g=124;b=136}else if(zn==='downtown'){r=56;g=54;b=70}else if(zn==='mid'){r=48;g=48;b=60}else if(zn==='port'){r=66;g=60;b=50}else{r=40;g=56;b=44}}
      mapIm.data[o]=r;mapIm.data[o+1]=g;mapIm.data[o+2]=b;mapIm.data[o+3]=255}
    if(mapRow>=RSZ){mapG.putImageData(mapIm,0,0);mapDone=true}}
  var BLC={market:'#3ddc84',manav:'#ffa24a',silahci:'#ff4a4a',kacakci:'#b48cff',galeri:'#1a8cff'},BLT={market:'M',manav:'V',silahci:'S',kacakci:'K',galeri:'G'};
  function radar(ax,az,yv){var g=rg,S2=.42,c=Math.cos(yv),sn=Math.sin(yv),i;g.clearRect(0,0,200,200);g.save();g.beginPath();g.arc(100,100,100,0,6.2832);g.clip();g.fillStyle='#1b1e24';g.fillRect(0,0,200,200);
    if(mapDone){g.save();g.translate(100,100);g.rotate(yv);g.scale(S2*2,S2*2);g.translate(-(ax+1600)/2,-(az+1600)/2);g.drawImage(mapC,0,0);g.restore()}
    g.font='700 10px Rajdhani,Arial';g.textAlign='center';g.textBaseline='middle';
    for(i=0;i<shopsAll.length;i++){var s=shopsAll[i],dx=s.x-ax,dz=s.z-az,dist=Math.hypot(dx,dz);if(dist>600)continue;var bx=(dx*c-dz*sn)*S2,by=(dx*sn+dz*c)*S2,m=Math.hypot(bx,by),rad=7;
      if(m>84){bx*=84/m;by*=84/m;rad=5}g.fillStyle='#000';g.beginPath();g.arc(100+bx,100+by,rad+1.5,0,6.2832);g.fill();g.fillStyle=BLC[s.type];g.beginPath();g.arc(100+bx,100+by,rad,0,6.2832);g.fill();
      if(rad>5){g.fillStyle='#000';g.fillText(BLT[s.type],100+bx,100+by+.5)}}
    g.fillStyle='#fff';g.strokeStyle='#000';g.lineWidth=2;g.beginPath();g.moveTo(100,89);g.lineTo(93,108);g.lineTo(100,103);g.lineTo(107,108);g.closePath();g.stroke();g.fill();
    var vg=g.createRadialGradient(100,100,70,100,100,100);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.55)');g.fillStyle=vg;g.fillRect(0,0,200,200);
    if(job){var jdx=job.x-ax,jdz=job.z-az,jbx=(jdx*c-jdz*sn)*S2,jby=(jdx*sn+jdz*c)*S2,jm=Math.hypot(jbx,jby);if(jm>84){jbx*=84/jm;jby*=84/jm}
      g.fillStyle='#4ade80';g.strokeStyle='#000';g.lineWidth=2;g.beginPath();g.arc(100+jbx,100+jby,6,0,6.2832);g.fill();g.stroke()}
    g.fillStyle='#fff';g.font='700 12px Rajdhani,Arial';g.fillText('N',100+88*sn,100-88*c);g.restore()}
  var bigOn=false,bigDiv=doc.createElement('div');bigDiv.id='bigmap';var bc=doc.createElement('canvas');bc.width=bc.height=640;bigDiv.appendChild(bc);doc.body.appendChild(bigDiv);
  function drawBig(ax,az,yv){var g=bc.getContext('2d');g.fillStyle='#14171c';g.fillRect(0,0,640,640);if(mapDone)g.drawImage(mapC,0,0,640,640);
    g.font='700 14px Rajdhani,Arial';g.textAlign='center';g.textBaseline='middle';
    for(var i=0;i<shopsAll.length;i++){var s=shopsAll[i],x=(s.x+1600)/5,y=(s.z+1600)/5;g.fillStyle='#000';g.beginPath();g.arc(x,y,8.5,0,6.2832);g.fill();g.fillStyle=BLC[s.type];g.beginPath();g.arc(x,y,7,0,6.2832);g.fill();g.fillStyle='#000';g.fillText(BLT[s.type],x,y+.5)}
    g.save();g.translate((ax+1600)/5,(az+1600)/5);g.rotate(-yv);g.fillStyle='#fff';g.strokeStyle='#000';g.lineWidth=2;g.beginPath();g.moveTo(0,-11);g.lineTo(-7,9);g.lineTo(0,4);g.lineTo(7,9);g.closePath();g.stroke();g.fill();g.restore();
    g.textAlign='left';g.font='700 15px Rajdhani,Arial';var lx=14;[['market','MARKET'],['manav','MANAV'],['silahci','SİLAHÇI'],['kacakci','KAÇAKÇI'],['galeri','GALERİ']].forEach(function(a){g.fillStyle=BLC[a[0]];g.beginPath();g.arc(lx,622,6,0,6.2832);g.fill();g.fillStyle='#fff';g.fillText(a[1],lx+12,622);lx+=110});g.fillText('M: KAPAT',560,622)}
  function toggleBig(){bigOn=!bigOn;bigDiv.style.display=bigOn?'block':'none';if(bigOn)drawBig(pl.x,pl.z,yaw)}

  var last=performance.now(),fr=0,ft=last,fps=0,tick=0;
  function frame(now){
    requestAnimationFrame(frame);var dt=Math.min((now-last)/1000,.05);last=now;
    var sy=Math.sin(yaw),cy=Math.cos(yaw),f=(keys.KeyW?1:0)-(keys.KeyS?1:0),r=(keys.KeyD?1:0)-(keys.KeyA?1:0),len=Math.hypot(f,r);
    if(len>1){f/=len;r/=len}
    if(mode==='car'){pl.x=drv.x;pl.z=drv.z;pl.y=drv.y}
    if(fly){
      var sp=keys.ShiftLeft?320:70,cp=Math.cos(pitch),u=(keys.Space?1:0)-(keys.KeyC?1:0),p=cam.position;
      p.x+=(-sy*cp*f+cy*r)*sp*dt;p.y+=(Math.sin(pitch)*f+u)*sp*dt;p.z+=(-cy*cp*f-sy*r)*sp*dt;
      p.x=Math.max(-1590,Math.min(1590,p.x));p.z=Math.max(-1590,Math.min(1590,p.z));p.y=Math.max(H(p.x,p.z)+2,Math.min(600,p.y));
      cam.rotation.set(pitch,yaw,0);chr.visible=false;blob.visible=false;pl.x=p.x;pl.z=p.z;
    }else{var cols=inside?intCols:nearCols();
      if(mode==='foot'){if(deal)dealFrame(dt,now);else if(menuOpen)menuFrame(dt,now);else footFrame(dt,now,f,r,len,sy,cy,cols)}else carFrame(dt,now,cols);
      if(inside)insideTick(dt,now)}
    if(shake>0){cam.position.x+=(Math.random()-.5)*shake;cam.position.y+=(Math.random()-.5)*shake;shake=Math.max(0,shake-dt*1.2)}
    if(shLife>0){shLife-=dt;for(var i=0;i<30;i++){shV[i*3+1]-=12*dt;shP[i*3]+=shV[i*3]*dt;shP[i*3+1]+=shV[i*3+1]*dt;shP[i*3+2]+=shV[i*3+2]*dt}
      shards.material.opacity=Math.min(1,shLife);shG.attributes.position.needsUpdate=true;if(shLife<=0)shards.visible=false}
    for(var mi=movers.length-1;mi>=0;mi--){var mo=movers[mi];mo.x+=mo.vx*dt;mo.z+=mo.vz*dt;var mk3=Math.exp(-2.5*dt);mo.vx*=mk3;mo.vz*=mk3;if(mo.mesh)mo.mesh.position.set(mo.x,mo.y,mo.z);
      if(mo.vx*mo.vx+mo.vz*mo.vz<.01){mo.vx=mo.vz=0;mo.mv=false;movers.splice(mi,1)}}
    for(var qi=0;qi<SM;qi++)if(smL[qi]>0){smL[qi]-=dt;smP[qi*3]+=smV[qi*3]*dt;smP[qi*3+1]+=smV[qi*3+1]*dt;smP[qi*3+2]+=smV[qi*3+2]*dt;if(smL[qi]<=0)smP[qi*3+1]=-999}
    smG.attributes.position.needsUpdate=true;
    if(SH){var gx=Math.round(pl.x/6)*6,gz=Math.round(pl.z/6)*6;sl.target.position.set(gx,pl.y,gz);sl.position.set(gx-120,pl.y+75,gz+45)}
    if(!inside){
      for(var pi=0;pi<pedsAll.length;pi++){
        var pd=pedsAll[pi];pd.turnT-=dt;if(pd.turnT<=0){pd.h+=(Math.random()-.5)*2.2;pd.turnT=1.5+Math.random()*3.5}
        var nx=pd.x+Math.sin(pd.h)*pd.sp*dt,nz=pd.z+Math.cos(pd.h)*pd.sp*dt,ny=H(nx,nz);
        if(ny>-0.2&&Math.abs(nx)<1560&&Math.abs(nz)<1560){pd.x=nx;pd.z=nz}else pd.h+=Math.PI*.7;
        pd.ph+=dt*pd.sp*4.2;
        var swing=Math.sin(pd.ph)*.55;
        pd.l1.rotation.x=swing;pd.l2.rotation.x=-swing;
        if(pd.a1){pd.a1.rotation.x=-swing*.85;pd.a2.rotation.x=swing*.85}
        pd.g.position.set(pd.x,H(pd.x,pd.z),pd.z);pd.g.rotation.y=pd.h;
      }
      if((tick&7)===0||!ready)update();if((tick&15)===0){actCars();actShops()}
    }tick++;if(!mapDone&&!INS)mapSlice();
    for(var si2=0;si2<shopsAll.length;si2++){var so=shopsAll[si2].obj;if(so){so.mk.rotation.y+=dt*1.6;so.mk.position.y=2.5+Math.sin(now*.003+si2)*.15}}
    var blink=(now%600)<300;for(var j=0;j<activeCars.length;j++){var ac=activeCars[j];
      if((ac.alarm>now||ac.flash>now)&&ac.mesh){if(!ac.hz||ac.hz.parent!==ac.mesh){ac.hz=makeHaz(ac);ac.mesh.add(ac.hz)}ac.hz.visible=blink}else if(ac.hz)ac.hz.visible=false}
    sky.position.copy(cam.position);water.position.set(cam.position.x,-.3,cam.position.z);
    if(!inside){var per=ready?(mode==='car'?2:1):4;while(per--&&queue.length)buildNext()}
    if(!ready&&loaded>=16){ready=true;msg.style.display='none';
var fd=doc.getElementById('fade');fd.classList.remove('dark');fd.classList.add('out')}
    if(composer)composer.render();else renderer.render(scene,cam);
    var ax=fly?cam.position.x:pl.x,az=fly?cam.position.z:pl.z,yv=mode==='car'&&drv?drv.h+Math.PI:yaw;
    fr++;if(now-ft>500){fps=Math.round(fr*1000/(now-ft));fr=0;ft=now;
      var znName=inside?SHT[inside.type].name+' · İÇ MEKAN':ZN[zoneAt(ax,az)];
      var modeStr=fly?'UÇUŞ':mode==='car'?'ARABA':fp?'1. ŞAHIS':'3. ŞAHIS';
      hud.innerHTML=znName+'<small>'+modeStr+' · '+fps+' FPS</small><small style="opacity:.55">X '+(ax|0)+'  Z '+(az|0)+'</small>'}
    if(fireCd>0)fireCd-=dt;
    if(eqW===3&&keys.MouseLeft)shoot();
    for(var ti=tracers.length-1;ti>=0;ti--){tracers[ti].t-=dt;if(tracers[ti].t<=0){scene.remove(tracers[ti].m);tracers[ti].m.geometry.dispose();tracers.splice(ti,1)}}
    if(wanted>0){
      if((tick&30)===0)spawnCop();
      var anyNear=false;
      for(var ci2=0;ci2<cops.length;ci2++){
        var cp=cops[ci2],dxp=pl.x-cp.x,dzp=pl.z-cp.z,dp=Math.hypot(dxp,dzp)||1;
        if(dp<85)anyNear=true;
        var thC=Math.atan2(dxp,dzp),dhC=Math.atan2(Math.sin(thC-cp.h),Math.cos(thC-cp.h));
        cp.h+=dhC*Math.min(1,3.5*dt);
        cp.sp+=(Math.min(34,18+wanted*3)-cp.sp)*Math.min(1,2*dt);
        cp.x+=Math.sin(cp.h)*cp.sp*dt;cp.z+=Math.cos(cp.h)*cp.sp*dt;
        cp.g.position.set(cp.x,H(cp.x,cp.z),cp.z);cp.g.rotation.y=cp.h;
        cp.bar.material.color.setHex(((now/160)|0)%2?0xef4444:0x3b82f6);
        if(dp<3.2&&!inside){
          if(mode==='car'&&Math.abs(drv.sp)>8){cp.sp*=-0.4;shake=0.3}
          else if((tick&31)===0){money=Math.max(0,money-250);wanted=0;clearCops();updInv();note('YAKALANDIN! CEZA -$250',3000);break}
        }
      }
      if(!anyNear){wantedT-=dt;if(wantedT<=0){wanted--;wantedT=18;if(wanted<=0)clearCops();updInv();if(wanted===0)note('POLİSTEN KURTULDUN!',2200)}}
      else wantedT=20;
    }
    if(job&&!inside){
      if((tick&15)===0)updInv();
      if(Math.hypot(job.x-pl.x,job.z-pl.z)<9){
        money+=job.reward;note('TESLİMAT TAMAMLANDI! +$'+job.reward,3200);job=null;updInv();saveGame(true);
      }
    }
    if(!inside)radar(ax,az,yv);if(bigOn&&(tick&15)===0)drawBig(ax,az,yv);
    pressed={};
  }
  msg.lastElementChild.textContent='Ücretsiz hazır harita yükleniyor (vinish.dev)...';
  loadFreeMap(function(){ msg.lastElementChild.textContent='Hazır'; });
  requestAnimationFrame(frame);
};
})();