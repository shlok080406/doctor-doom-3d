const fl=document.createElement('link');fl.rel='stylesheet';fl.href=['https://fonts','googleapis','com/css2?family=Cinzel:wght@700;900&display=swap'].join('.');document.head.appendChild(fl);
const loadScript=u=>new Promise((r,j)=>{const s=document.createElement('script');s.src=u;s.onload=r;s.onerror=j;document.head.appendChild(s)});

async function init(){
  const base=['https://cdn','jsdelivr','net/npm/three@0.128.0'].join('.');
  for(const p of['/build/three.min.js','/examples/js/controls/OrbitControls.js','/examples/js/loaders/GLTFLoader.js','/examples/js/math/MeshSurfaceSampler.js','/examples/js/postprocessing/EffectComposer.js','/examples/js/postprocessing/RenderPass.js','/examples/js/postprocessing/ShaderPass.js','/examples/js/shaders/CopyShader.js','/examples/js/shaders/LuminosityHighPassShader.js','/examples/js/postprocessing/UnrealBloomPass.js'])await loadScript(base+p);
  await document.fonts.ready;
  const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x020403,0.035);
  const camera=new THREE.PerspectiveCamera(40,innerWidth/innerHeight,0.05,100);camera.position.set(0,0.2,4.6);
  const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,2));document.body.appendChild(renderer.domElement);
  const controls=new THREE.OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.target.set(0,0.05,0);
  const composer=new THREE.EffectComposer(renderer);composer.addPass(new THREE.RenderPass(scene,camera));composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),0.5,0.38,0.72));

  const runeTex=window.DoomAudio.createRuneTexture();
  const runeMat=new THREE.MeshBasicMaterial({map:runeTex,color:0x22ff66,transparent:true,opacity:0.42,blending:THREE.AdditiveBlending,depthWrite:false});
  const runeFloor=new THREE.Mesh(new THREE.PlaneGeometry(5.6,5.6),runeMat);runeFloor.rotation.x=-Math.PI/2;runeFloor.position.y=-1.65;scene.add(runeFloor);

  const haloMat=new THREE.MeshBasicMaterial({map:runeTex,color:0x22ff66,transparent:true,opacity:0.24,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
  const halo1=new THREE.Mesh(new THREE.RingGeometry(1.45,1.88,64),haloMat);halo1.position.set(0,0.35,-0.85);halo1.rotation.x=0.25;scene.add(halo1);
  const halo2=new THREE.Mesh(new THREE.RingGeometry(1.95,2.15,64),haloMat);halo2.position.set(0,0.35,-1.05);halo2.rotation.y=-0.25;scene.add(halo2);

  const emberCnt=220,eGeo=new THREE.BufferGeometry(),ePos=new Float32Array(emberCnt*3);
  for(let i=0;i<emberCnt;i++){ePos[i*3]=(Math.random()-0.5)*7;ePos[i*3+1]=-1.6+Math.random()*4.2;ePos[i*3+2]=(Math.random()-0.5)*6}
  eGeo.setAttribute('position',new THREE.BufferAttribute(ePos,3));
  const emberMat=new THREE.PointsMaterial({color:0x4dff88,size:0.032,transparent:true,opacity:0.75,blending:THREE.AdditiveBlending,depthWrite:false});
  const embers=new THREE.Points(eGeo,emberMat);scene.add(embers);

  const TOTAL=35000;let pts=null,blastTime=-10;
  const target=new Float32Array(TOTAL*3),curr=new Float32Array(TOTAL*3),shades=new Float32Array(TOTAL),zones=new Uint8Array(TOTAL);
  const mouse=new THREE.Vector2(99,99),raycaster=new THREE.Raycaster(),hoverPlane=new THREE.Plane(new THREE.Vector3(0,0,1),-0.45),worldHit=new THREE.Vector3(99,99,99),localHit=new THREE.Vector3(99,99,99),blastOrigin=new THREE.Vector3();
  let isHovering=false,userInteracted=false;

  window.DoomAudio.initUI(renderer.domElement,(word)=>{if(pts){pts.material.uniforms.uMap.value=window.DoomAudio.buildAtlas(word);blastOrigin.set(0,0.1,0.45);blastTime=performance.now()*0.001;window.DoomAudio.playArcaneBoom()}});

  function applyTheme(key,shatter=false){
    if(!pts)return;
    const th=window.DOOM_THEMES[key],cHood=new THREE.Color(th.hood),cMask=new THREE.Color(th.mask),cEye=new THREE.Color(th.eye),colArr=pts.geometry.attributes.aColor.array;
    for(let i=0;i<TOTAL;i++){
      const z=zones[i],baseCol=z===2?cEye.clone().multiplyScalar(1.9):(z===1?cMask:cHood).clone().multiplyScalar(shades[i]);
      colArr[i*3]=Math.min(1.9,baseCol.r);colArr[i*3+1]=Math.min(1.9,baseCol.g);colArr[i*3+2]=Math.min(1.9,baseCol.b);
    }
    pts.geometry.attributes.aColor.needsUpdate=true;runeMat.color.setHex(th.rune);haloMat.color.setHex(th.rune);emberMat.color.setHex(th.eye);
    const cap=document.getElementById('caption');cap.textContent=th.cap;cap.style.color=th.glow;
    if(shatter){blastOrigin.set(0,0.1,0.45);blastTime=performance.now()*0.001;window.DoomAudio.playArcaneBoom()}
  }
  document.querySelectorAll('.theme-btn').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.theme-btn').forEach(x=>x.classList.remove('active'));b.classList.add('active');applyTheme(b.dataset.theme,true)}));
  addEventListener('pointermove',e=>{mouse.x=(e.clientX/innerWidth)*2-1;mouse.y=-(e.clientY/innerHeight)*2+1;isHovering=true});
  addEventListener('pointerleave',()=>isHovering=false);
  addEventListener('dblclick',()=>{if(pts&&isHovering){blastOrigin.copy(localHit);blastTime=performance.now()*0.001;window.DoomAudio.playArcaneBoom()}});
  controls.addEventListener('start',()=>userInteracted=true);

  new THREE.GLTFLoader().load('./doom.glb',gltf=>{
    const colors=new Float32Array(TOTAL*3),tiles=new Float32Array(TOTAL),seeds=new Float32Array(TOTAL),eyes=new Float32Array(TOTAL);
    window.DoomAudio.sampleGlb(gltf,TOTAL,target,curr,shades,zones,tiles,seeds,eyes);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(curr,3));geo.setAttribute('aColor',new THREE.BufferAttribute(colors,3));geo.setAttribute('aTile',new THREE.BufferAttribute(tiles,1));geo.setAttribute('aSeed',new THREE.BufferAttribute(seeds,1));geo.setAttribute('aEye',new THREE.BufferAttribute(eyes,1));
    pts=new THREE.Points(geo,new THREE.ShaderMaterial({
      uniforms:{uMap:{value:window.DoomAudio.buildAtlas()},uTime:{value:0},uProgress:{value:0},uBass:{value:0},uCursor:{value:new THREE.Vector3(99,99,99)},uPixelRatio:{value:Math.min(devicePixelRatio,2)}},
      vertexShader:'attribute vec3 aColor;attribute float aTile;attribute float aSeed;attribute float aEye;varying vec3 vColor;varying float vTile;varying float vAlpha;uniform float uTime;uniform float uProgress;uniform float uBass;uniform vec3 uCursor;uniform float uPixelRatio;void main(){float glint=smoothstep(1.1,0.0,distance(position,uCursor))*0.55;float p=aEye>0.5?(1.0+0.35*sin(uTime*4.0)+uBass*1.2):(1.0+uBass*0.35+glint);vColor=aColor*p;vTile=aTile;vec3 pos=position*(1.0+uBass*0.04);pos.x+=sin(uTime*1.5+pos.y*5.0+aSeed)*(0.002+uBass*0.015)*uProgress;vec4 mv=modelViewMatrix*vec4(pos,1.0);gl_Position=projectionMatrix*mv;float sb=aEye>0.5?(1.2+uBass*0.6):(1.0+glint*0.25);gl_PointSize=(72.0*sb*uPixelRatio)/-mv.z;vAlpha=smoothstep(0.0,0.2,uProgress);}',
      fragmentShader:'uniform sampler2D uMap;varying vec3 vColor;varying float vTile;varying float vAlpha;void main(){float col=mod(vTile,4.0);float row=floor(vTile/4.0);vec2 uv=vec2((col+gl_PointCoord.x)*0.25,(row+gl_PointCoord.y)*0.25);vec4 tc=texture2D(uMap,uv);if(tc.a*vAlpha<0.28)discard;gl_FragColor=vec4(vColor,1.0);}',
      depthTest:true,depthWrite:true
    }));scene.add(pts);applyTheme('classic',false);
  });

  const dEl=document.getElementById('decreeCount'),tEl=document.getElementById('titleCount'),cEl=document.getElementById('caption'),clock=new THREE.Clock();
  function animate(){
    requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),0.05),t=clock.elapsedTime,prog=Math.min(t/4,1),ease=1-Math.pow(1-prog,3),bass=window.DoomAudio.getBass(),hs=window.DoomAudio.handState;
    if(hs.blast){blastOrigin.set(0,0.1,0.45);blastTime=performance.now()*0.001;hs.blast=false;window.DoomAudio.playArcaneBoom()}
    const bAge=performance.now()*0.001-blastTime,bWave=bAge*3.2,damp=1-Math.exp(-8*dt);
    runeFloor.rotation.z=t*0.22;runeMat.opacity=0.35+bass*0.45;halo1.rotation.z=-t*0.18;halo2.rotation.z=t*0.14;halo1.scale.setScalar(1+bass*0.12);haloMat.opacity=0.18+bass*0.35;
    const ea=embers.geometry.attributes.position.array;for(let i=0;i<emberCnt;i++){ea[i*3+1]+=0.006+bass*0.02;if(ea[i*3+1]>2.6)ea[i*3+1]=-1.6}embers.geometry.attributes.position.needsUpdate=true;
    if(pts){
      pts.material.uniforms.uTime.value=t;pts.material.uniforms.uProgress.value=ease;pts.material.uniforms.uBass.value=bass;
      if(hs.active){hs.rotY+=(hs.targetRotY-hs.rotY)*damp;hs.rotX+=(hs.targetRotX-hs.rotX)*damp;hs.zoom+=(hs.targetZoom-hs.zoom)*damp;pts.rotation.y=hs.rotY;pts.rotation.x=hs.rotX;camera.position.z=hs.zoom;mouse.set(hs.ndcX,hs.ndcY)}
      else{pts.rotation.y+=(Math.sin(t*0.35)*0.22-pts.rotation.y)*damp;pts.rotation.x+=(0-pts.rotation.x)*damp}
      pts.updateMatrixWorld();const pointerActive=isHovering||hs.active;
      if(pointerActive){raycaster.setFromCamera(mouse,camera);if(raycaster.ray.intersectPlane(hoverPlane,worldHit)){localHit.copy(worldHit);pts.worldToLocal(localHit)}}else localHit.set(99,99,99);
      pts.material.uniforms.uCursor.value.copy(localHit);window.DoomAudio.stepParticles(pts,target,ease,TOTAL,pointerActive,localHit,bAge,bWave,blastOrigin);
      if(!userInteracted&&!hs.active&&t>5&&t<10){const z=Math.sin(((t-5)/5)*Math.PI);camera.position.z=4.6-z*2.5}
      dEl.textContent=Math.floor(ease*TOTAL).toLocaleString()+' / 35,000';tEl.textContent=Math.floor(ease*24)+' / 24';
      if(prog>=0.95)cEl.style.opacity='1';
    }
    controls.update();composer.render();
    if(window.DoomAudio.takeSnap){window.DoomAudio.takeSnap=false;const a=document.createElement('a');a.href=renderer.domElement.toDataURL('image/png');a.download='doctor-doom-3d.png';a.click()}
  }
  addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight)});
  animate();
}
init();
