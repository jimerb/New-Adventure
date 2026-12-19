import * as THREE from 'three';
import { PLAYER } from './simulation.js';
import { ITEM_DEFS } from './interactions.js';
import {quarry} from './stone.js';
import {decorate} from './scenery.js';
import {ceremonyFrame,sunRite} from './celebration.js';
import {relic,equipment} from './relics.js';
import {cast} from './creatures.js';
import {reachFor,STARS} from './starlight.js';
import { Breadcrumbs } from './breadcrumbs.js';
import {makeSigns} from './signposts.js';

const COLORS = {blue:0x48759d,yellow:0xe0aa56,surface:0x787c75,boundary:0x777c76,
  purple:0x876099,orange:0xb67e50,green:0x598b75,bluePassage:0x547f9c,
  black:0x51485f,white:0xc5c5dc,dark:0xa37c3f,secret:0x64445d,new:0x637572,
  floor:0x978979,hallFloor:0x8b8070,ceiling:0x69604f,iron:0x363d40,ledge:0xa39375,
  ladderWall:0x91715a,stair:0xb09a75,pedestal:0xd0b177};
export class GameRenderer {
  constructor(canvas,geometry,settings) {
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(1);
    if(import.meta.env?.DEV){const gl=this.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');canvas.dataset.graphics=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);}
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=THREE.PCFShadowMap;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.1;
    this.scene=new THREE.Scene(); this.scene.background=new THREE.Color(0xa5b9bd);
    this.scene.fog=new THREE.Fog(0xa5b9bd,65,230);
    this.camera=new THREE.PerspectiveCamera(settings.fov,1,0.06,400);
    this.trophyCamera=new THREE.PerspectiveCamera(46,1,.06,400);
    this.camera.rotation.order='YXZ'; this.scene.add(this.camera);
    const {stone,sky,texture,breeze}=quarry();
    this.breeze=breeze;
    this.materials=Object.fromEntries(Object.entries(COLORS).map(([key,color])=>[key,stone(color)]));
    this.sky=sky;this.texture=texture;this.scene.add(sky);
    this.time=0;this.kit=equipment();
    this.decorate=decorate(this.scene,geometry,this.materials,texture);
    this.rite=sunRite(this.scene);
    this.ready=cast(this.scene).then(update=>{this.creatures=update;});
    this.boxGeometry=new THREE.BoxGeometry(1,1,1);
    const batches=new Map();
    for(const b of geometry.boxes) {
      // The fitted altar in scenery.js keeps this box as its collider.
      if(b.dynamic||b.id==='home-pedestal')continue;
      const key=b.material; if(!batches.has(key)) batches.set(key,[]); batches.get(key).push(b);
    }
    const matrix=new THREE.Matrix4();
    for(const [key,boxes] of batches) {
      const mesh=new THREE.InstancedMesh(this.boxGeometry,this.materials[key],boxes.length);
      boxes.forEach((b,i)=>{
        matrix.compose(new THREE.Vector3(b.x+b.w/2,b.y+b.height/2,b.z+b.d/2),new THREE.Quaternion(),new THREE.Vector3(b.w,b.height,b.d));
        mesh.setMatrixAt(i,matrix);
      });
      mesh.castShadow=true; mesh.receiveShadow=true; mesh.computeBoundingSphere(); this.scene.add(mesh);
    }
    // Terrain stays below the lower floor, so it cannot cover stair openings.
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(1000,1000),new THREE.MeshStandardMaterial({color:0x68745c,roughness:1}));
    ground.rotation.x=-Math.PI/2; ground.position.set(200,-5.55,230); ground.receiveShadow=true; this.scene.add(ground);
    this.ambient=new THREE.HemisphereLight(0xc8dbed,0x4b3b29,0.48);this.scene.add(this.ambient);
    const sun=new THREE.DirectionalLight(0xffe3ad,2.6); sun.position.set(38,121,281); sun.target.position.set(145,0,210);
    sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
    sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
    Object.assign(sun.shadow.camera,{left:-127,right:127,top:90,bottom:-90,near:1,far:350}); sun.shadow.normalBias=0.04; sun.shadow.bias=-0.0002;
    this.scene.add(sun,sun.target);
    this.sun=sun;
    this.gateBoxes=new Map(geometry.boxes.filter(b=>b.dynamic).map(b=>[b.id,b]));
    this.gates=new Map();
    for(const [id,b] of this.gateBoxes) {
      const group=new THREE.Group();this.scene.add(group);this.gates.set(id,group);
      if(b.kind==='S')this.propBox(group,b.x+b.w/2,b.y+b.height/2,b.z+b.d/2,b.w,b.height,b.d,this.materials.secret);
      else {
        for(let x=b.x+.2;x<b.x+b.w;x+=.6)this.propBox(group,x,b.y+2.1,b.z+b.d/2,.12,4.2,.18,this.materials.iron);
        for(const y of [.6,2,3.7])this.propBox(group,b.x+b.w/2,b.y+y,b.z+b.d/2,b.w,.14,.18,this.materials.iron);
      }
    }
    this.itemMeshes=Object.fromEntries(Object.keys(ITEM_DEFS).map(id=>{const model=relic(id);this.scene.add(model);return[id,model];}));
    this.deployed=new THREE.Group();this.scene.add(this.deployed);
    this.ghost=new THREE.Group();this.scene.add(this.ghost);
    this.ghostMaterial=new THREE.MeshBasicMaterial({color:0x86e8ac,transparent:true,opacity:.4,depthWrite:false});
    this.lastLadder=null;this.lastPreview=null;
    this.light=new THREE.PointLight(0xffbe70,19,13,1.6);this.light.position.set(0,0,-.1);this.camera.add(this.light);
    this.glints={};
    this.batBeacon=new THREE.Group();
    this.scene.add(this.batBeacon);
    const bandMaterial=new THREE.MeshBasicMaterial({color:0xe7a4ff,transparent:true,opacity:.9,depthWrite:false,toneMapped:false});
    const ring=new THREE.Mesh(new THREE.RingGeometry(.41,.47,32),bandMaterial);
    ring.rotation.x=-Math.PI/2;
    this.batBeacon.add(ring);
    const jewel=new THREE.Mesh(new THREE.OctahedronGeometry(.116),bandMaterial);
    jewel.scale.y=1.64;this.batBeacon.add(jewel);
    for(const id of Object.keys(ITEM_DEFS)){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(Array.from({length:14},(_,i)=>[Math.sin(i*2.4)*.267,.097*i,Math.cos(i*2.4)*.25]).flat(),3));
      const pts=new THREE.Points(geo,new THREE.PointsMaterial({color:0xffd666,size:.041,transparent:true,opacity:.88,depthWrite:false}));
      this.glints[id]=pts;this.scene.add(pts);
    }
    this.width=0;this.height=0;this.eyeY=null;
    this.crumbMesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.108,.108,.015,8),new THREE.MeshStandardMaterial({color:0xffcf62,emissive:0xffaf31,roughness:.63}),2048);
    this.crumbMesh.count=0;this.crumbMesh.frustumCulled=false;this.crumbMesh.receiveShadow=true;this.scene.add(this.crumbMesh);
  }
  propBox(parent,x,y,z,w,h,d,material) {
    const mesh=new THREE.Mesh(this.boxGeometry,material);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  ladderModel(group,path,material) {
    group.clear();group.position.set(0,0,0);if(!path)return;
    group.position.copy(path[0]);
    const beam=(a,b,width)=>{
      const delta=new THREE.Vector3(b.x-a.x,b.y-a.y,b.z-a.z),mesh=this.propBox(group,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,width,delta.length(),width,material);
      mesh.position.sub(group.position);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    };
    for(let i=1;i<path.length;i++) {
      for(const side of [-.28,.28])beam({...path[i-1],z:path[i-1].z+side},{...path[i],z:path[i].z+side},.065);
      const a=path[i-1],b=path[i],n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)/.25);
      for(let j=0;j<=n;j++){const t=j/n;beam({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z-.28},{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+.28},.045);}
    }
  }
  updateGame(sim,dt,snap) {
    const game=sim.game;if(!game)return;
    const lost=game.items[game.run?.lastDrop];
    this.batBeacon.visible=lost?.state==='loose'&&Math.abs(lost.position.y-sim.position.y)<2;
    if(this.batBeacon.visible){
      const p=lost.position;
      this.batBeacon.position.set(p.x,p.y+.024,p.z);
      this.batBeacon.children[1].position.y=1.79+Math.sin(this.time*3.65)*.12;
      this.batBeacon.rotation.y=this.time*1.63;
      this.batBeacon.children[0].scale.setScalar(1+.11*Math.sin(this.time*4.5));
    }
    const signature=JSON.stringify(game.gates);
    if(signature!==this.lastGameSignature){this.sun.shadow.needsUpdate=true;this.lastGameSignature=signature;}
    for(const [id,mesh] of this.gates) {
      const b=this.gateBoxes.get(id);mesh.visible=b.kind!=='S'||!game.gates[id];
      const goal=game.gates[id]?4.35:0;
      const previous=mesh.position.y;
      mesh.position.y=snap||!goal?goal:Math.min(goal,previous+dt*12);
      if(mesh.position.y!==previous)this.sun.shadow.needsUpdate=true;
    }
    for(const [id,item] of Object.entries(game.items)) {
      const mesh=this.itemMeshes[id];mesh.visible=item.state!=='deployed'&&item.state!=='packed';mesh.scale.setScalar(1);mesh.rotation.set(0,0,0);
      const sparks=this.glints[id];sparks.visible=item.state==='loose'||item.state==='bat';
      if(item.state==='held') {
        if(mesh.parent!==this.kit.hand)this.kit.hand.add(mesh);
        mesh.position.set(0,0,0);
        mesh.visible=!game.climb;
      } else {
        if(mesh.parent!==this.scene)this.scene.add(mesh);
        const position=game.itemPosition(id);
        if(position){
          mesh.position.set(position.x,position.y+.05+.034*Math.sin(this.time*2.2),position.z);
          mesh.rotation.y=.59*Math.sin(this.time*.91);
          if(item.state==='bat'){
            const b=game.run.bat;
            const height=id==='sword'?1.29:id==='ladder' ? .92:id==='magnet' ? .51:.66;
            mesh.scale.setScalar(Math.min(1,.57/height));
            mesh.position.y=Math.max(b.start.y+.03,b.y-.125-height*mesh.scale.y);
            mesh.rotation.z=.12*Math.sin(10*this.time);
          }
          sparks.position.copy(mesh.position);sparks.rotation.y=this.time*1.9;
          const lostItem=item.state==='bat'||game.run?.lastDrop===id;
          sparks.material.color.setHex(lostItem?0xdd89ff:0xffdf68);
          sparks.material.size=lostItem ? .119:.041;
          sparks.material.toneMapped=false;
          sparks.visible=sparks.visible&&(id!=='magic-dot'||sim.position.x<19)&&Math.abs(sim.position.y-position.y)<3;
        }
        if(item.state==='returned')mesh.position.set(171.5,.87,196.5);
        if(item.state==='seated'){const b=this.gateBoxes.get(item.gateId);mesh.position.set(b.x+b.w-.15,b.y+1.1,b.z+b.d+.05);}
      }
    }
    const deployed=game.ladder.state==='deployed'?game.ladder.wallId:null;
    if(deployed!==this.lastLadder){
      if(deployed){
        this.ladderModel(this.deployed,game.ladderPath(deployed),this.materials.ladderWall);
        this.deployed.scale.y=snap?1:.04;
      }
      this.lastLadder=deployed;
    }
    this.deployed.scale.y=deployed?Math.min(1,this.deployed.scale.y+dt*4):Math.max(0,this.deployed.scale.y-dt*5);
    this.deployed.visible=this.deployed.scale.y>0&&!(!deployed&&snap);
    const preview=game.preview;
    if(preview?.wallId!==this.lastPreview){this.lastPreview=preview?.wallId;this.ladderModel(this.ghost,preview?.path,this.ghostMaterial);}
    // At the foot, the preview would wrap around the camera just after folding.
    // Leave the wall markers visible until the player steps away.
    const p=sim.position;
    this.ghost.visible=!!preview?.path&&preview.path.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>.55);
    this.ghostMaterial.color.setHex(preview?.valid?0x86e8ac:0xff6961);
  }
  render(sim,settings,dt=1/60,snap=false,alpha=1,celebrating=false,victoryTime=null) {
    const canvas=this.renderer.domElement,w=canvas.clientWidth,h=canvas.clientHeight;
    const resolution=settings.resolution??1;
    if(this.renderer.getPixelRatio()!==resolution)this.renderer.setPixelRatio(resolution);
    if(w!==this.width || h!==this.height) {this.width=w;this.height=h;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
    if(this.camera.fov!==settings.fov){this.camera.fov=settings.fov;this.camera.updateProjectionMatrix();}
    const current=sim.position,previous=sim.previous??current;
    const underground=Math.max(0,Math.min(1,-current.y/4));
    const carrying=Number(sim.game.has('chalice')&&!sim.game.won);
    this.homeLight=snap?carrying:THREE.MathUtils.lerp(this.homeLight??0,carrying,1-Math.exp(-2*dt));
    this.ambient.intensity=1.23*(1-underground)+.14*underground+this.homeLight*(.33-.21*underground);
    this.sun.intensity=(2.9+.43*this.homeLight)*(1-underground);
    this.scene.fog.color.setHex(underground>.5?0x111918:0xa5b9bd);
    this.scene.fog.near=underground>.5?8:65;this.scene.fog.far=underground>.5?26:230;
    const p=snap?current:{x:THREE.MathUtils.lerp(previous.x,current.x,alpha),y:THREE.MathUtils.lerp(previous.y,current.y,alpha),z:THREE.MathUtils.lerp(previous.z,current.z,alpha)},eye=p.y+PLAYER.eye;
    if(snap || this.eyeY===null || Math.abs(eye-this.eyeY)>1.5) this.eyeY=eye;
    // Only smooth the eye's stair rise, never the collision body or mouse rotation.
    this.eyeY+= (eye-this.eyeY)*(1-Math.exp(-20*dt));
    this.camera.position.set(p.x,this.eyeY,p.z);this.camera.rotation.set(sim.pitch,sim.yaw,0,'YXZ');
    this.time+=dt;
    this.sky.position.copy(this.camera.position);this.sky.visible=underground<.5;this.sky.material.uniforms.clock.value=this.time;
    const ceremony=celebrating&&victoryTime!=null?ceremonyFrame(victoryTime,settings.motion):null;
    this.breeze.value=settings.motion?this.time:0;
    this.decorate(p,this.time,sim.game,ceremony,settings,this.homeLight);
    this.rite(victoryTime,ceremony,settings.motion);
    if(settings.castleSigns&&!this.signs){
      this.signs=makeSigns(sim);
      this.scene.add(this.signs.group);
    }
    if(this.signs){
      this.signs.group.visible=settings.castleSigns;
      if(settings.castleSigns)this.signs.update(p);
    }
    // Keep the light count fixed so lantern toggles don't recompile shaders.
    const stars=sim.game.run?.stars??[],level=stars.length/3;
    if(this.lastRun===sim.game.run&&stars.length>this.starCount){
      this.tint=new THREE.Color(STARS.find(s=>s.room===stars.at(-1)).color);
      this.litAt=this.time;
    }
    if(this.lastRun!==sim.game.run)this.tint=null;
    this.lastRun=sim.game.run;this.starCount=stars.length;
    this.light.distance=reachFor(sim.game.run);
    this.light.decay=1.6-.27*level;
    this.light.color.setHex(0xffbe70);
    if(this.tint)this.light.color.lerp(this.tint,Math.max(0,1-(this.time-this.litAt)/1.7));
    const glow=this.homeLight*(settings.motion?5+.94*Math.sin(this.time*3):5);
    this.light.intensity=glow+(settings.lantern?(underground*(21+level*10)+3.6)*(1+.019*Math.sin(this.time*13)):0);
    this.creatures?.(sim.game.run,this.time,p,dt,snap,sim.game.won);
    this.updateGame(sim,dt,snap);
    this.crumbMesh.material.emissiveIntensity=underground>.65?(settings.lantern ? .21:0):.85;
    this.breadcrumbs??=new Breadcrumbs(sim);this.breadcrumbs.update(settings);
    const path=this.breadcrumbs.points;
    let first=0;
    if(settings.shortTrail&&path.length){
      let best=Infinity;
      for(let i=0;i<path.length;i++){
        const q=path[i],r=(q.x-p.x)**2+(q.z-p.z)**2+(q.y-p.y)**2;
        if(r<best){best=r;first=i;}
      }
    }
    const count=Math.min(settings.shortTrail?8:2048,path.length-first);
    if(this.crumbPoints!==path||this.firstPoint!==first||this.crumbMesh.count!==count){
      this.firstPoint=first;this.crumbPoints=path;this.crumbMesh.count=count;
      const matrix=new THREE.Matrix4();
      for(let i=0;i<count;i++){const q=path[first+i];matrix.makeTranslation(q.x,q.y,q.z);this.crumbMesh.setMatrixAt(i,matrix);}
      this.crumbMesh.instanceMatrix.needsUpdate=true;
    }
    this.kit.update(sim.game,settings,this.time,this.camera.aspect,dt,snap);
    const renderStart=performance.now();
    this.renderer.autoClear=true;
    this.crumbMesh.visible=!celebrating;
    if(celebrating){
      // A separate lens keeps the return scene in frame regardless of
      // where the player stood. Their own camera never changes.
      const camera=this.trophyCamera;
      this.renderer.toneMappingExposure=1.1-.31*(ceremony?.light??0);
      const {arc,distance,lift,turn,settle}=ceremony??{arc:-.235,distance:2.77,lift:0,turn:0,settle:1};
      const cup=this.itemMeshes.chalice;
      cup.position.y=.87+lift;cup.rotation.y=turn;
      const radius=distance*Math.max(1,Math.min(1.6,.96*h/w));
      camera.position.set(171.5+radius*Math.sin(arc),1.72+lift*.38,196.5+radius*Math.cos(arc));
      camera.lookAt(171.5,1.26+lift*.64,196.5);
      camera.setViewOffset(w,h,w>940?Math.min(w*.226,420)*settle:0,0,w,h);
      this.renderer.render(this.scene,camera);
      this.renderer.toneMappingExposure=1.1;
      return;
    }
    this.renderer.render(this.scene,this.camera);
    this.renderer.autoClear=false;this.renderer.clearDepth();this.renderer.render(this.kit.scene,this.kit.camera);
    if(import.meta.env?.DEV)canvas.dataset.renderSubmissionMs=(performance.now()-renderStart).toFixed(2);
  }
  direction() {return this.camera.getWorldDirection(new THREE.Vector3());}
  dispose() {
    const geometries=new Set(),materials=new Set();
    for(const scene of [this.scene,this.kit.scene])scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);if(o.shadow)o.shadow.dispose();});
    geometries.forEach(g=>g.dispose());materials.forEach(m=>{m.map?.dispose();m.dispose();});this.texture.dispose();this.renderer.dispose();
  }
}
