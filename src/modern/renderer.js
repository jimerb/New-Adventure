import * as THREE from 'three';
import { PLAYER } from './simulation.js';
import { ITEM_DEFS } from './interactions.js';
import { layoutX } from './layout.js';
import { Breadcrumbs } from './breadcrumbs.js';

const COLORS = {blue:0x536b82,yellow:0xc4a261,surface:0x787c75,boundary:0x777c76,
  purple:0x876099,orange:0xb67e50,green:0x598b75,bluePassage:0x547f9c,
  black:0x51485f,white:0xb3aaba,dark:0x465451,secret:0x78596c,new:0x637572,
  floor:0x777568,hallFloor:0x8b8070,ceiling:0x69604f,iron:0x363d40,ledge:0xa39375,
  ladderWall:0x91715a,stair:0xb09a75,pedestal:0xd0b177};
function masonry(color,floor=false) {
  const m=new THREE.MeshStandardMaterial({color,roughness:0.94});
  // Simple metre-scaled joints make speed/scale readable; no production textures.
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vStonePosition;')
      .replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
        vec4 stoneWorld=vec4(transformed,1.0);
        #ifdef USE_INSTANCING
        stoneWorld=instanceMatrix*stoneWorld;
        #endif
        vStonePosition=(modelMatrix*stoneWorld).xyz;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vStonePosition;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 p=vStonePosition;
        ${floor ? `vec2 q=p.xz;` : `vec3 n=abs(normalize(cross(dFdx(p),dFdy(p))));
        vec2 q=n.y>0.6?p.xz:vec2(n.x>n.z?p.z:p.x,p.y*1.8);
        q.x+=mod(floor(q.y),2.0)*0.5;`}
        vec2 edge=min(fract(q),1.0-fract(q));
        float joint=1.0-smoothstep(0.008,0.028,min(edge.x,edge.y));
        float grain=fract(sin(dot(floor(q),vec2(127.1,311.7)))*43758.5453);
        diffuseColor.rgb*=mix(0.88,1.06,grain)*(1.0-joint*0.22);`);
  };
  m.customProgramCacheKey=()=>floor?'stone-floor-v1':'stone-wall-v1'; return m;
}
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
    this.camera.rotation.order='YXZ'; this.scene.add(this.camera);
    this.materials=Object.fromEntries(Object.entries(COLORS).map(([key,color])=>[key,masonry(color,['floor','hallFloor','ceiling'].includes(key))]));
    this.boxGeometry=new THREE.BoxGeometry(1,1,1);
    const batches=new Map();
    for(const b of geometry.boxes) {
      if(b.dynamic)continue;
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
    const sun=new THREE.DirectionalLight(0xffe3ad,2.6); sun.position.set(180,110,160); sun.target.position.set(155,0,215);
    sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
    sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
    Object.assign(sun.shadow.camera,{left:-145,right:145,top:100,bottom:-100,near:1,far:350}); sun.shadow.normalBias=0.04; sun.shadow.bias=-0.0002;
    this.scene.add(sun,sun.target);
    this.sun=sun;
    // Coarse facade masses follow the enclosed yellow reference; all above the reachable roof.
    for(const x of [220,236]) {
      this.detailBox(x,4.55,225,4,3.4,5,'yellow');
      for(let i=0;i<3;i++) this.detailBox(x+i*1.35,7.95,228.7,0.8,0.9,1.3,'yellow');
    }
    this.detailBox(224,4.55,227,12,2.0,1,'yellow');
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
    this.itemMeshes=Object.fromEntries(Object.keys(ITEM_DEFS).map(id=>{const model=this.itemModel(id);this.scene.add(model);return[id,model];}));
    this.deployed=new THREE.Group();this.scene.add(this.deployed);
    this.ghost=new THREE.Group();this.scene.add(this.ghost);
    this.ghostMaterial=new THREE.MeshBasicMaterial({color:0x86e8ac,transparent:true,opacity:.4,depthWrite:false});
    this.lastLadder=null;this.lastPreview=null;
    this.lantern=new THREE.Group(); this.lantern.position.set(-0.30,-0.35,-0.5);
    const brass=new THREE.MeshStandardMaterial({color:0x6b4e2e,metalness:0.65,roughness:0.38});
    const glow=new THREE.MeshBasicMaterial({color:0xffce7a});
    const addProp=(geometry,material,x,y,z)=>{const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);this.lantern.add(m);return m;};
    addProp(new THREE.CylinderGeometry(0.065,0.09,0.04,8),brass,0,-0.11,0);
    addProp(new THREE.CylinderGeometry(0.09,0.065,0.04,8),brass,0,0.10,0);
    this.flame=addProp(new THREE.CylinderGeometry(0.028,0.04,0.15,8),glow,0,0,0);
    for(const x of [-0.058,0.058]) for(const z of [-0.045,0.045]) addProp(new THREE.BoxGeometry(0.012,0.21,0.012),brass,x,0,z);
    addProp(new THREE.TorusGeometry(0.045,0.008,6,16),brass,0,0.165,0);
    this.camera.add(this.lantern);
    // Keep the light inside the collision capsule, even when looking at a wall.
    this.light=new THREE.PointLight(0xffba62,22,12,1.5); this.light.position.set(0,0,-0.1);
    this.light.castShadow=true; this.light.shadow.mapSize.set(512,512); this.light.shadow.bias=-0.001;
    this.camera.add(this.light);
    for(const [x,z] of [[230,220],[226,198],[239,198]]) {
      const lamp=new THREE.PointLight(0xffbf75,14,12,1.6);lamp.position.set(layoutX(x),2.9,z);this.scene.add(lamp);
      const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.08,8,6),glow);bulb.position.copy(lamp.position);this.scene.add(bulb);
    }
    // Black object visibility probe, not the real randomized black key or Magic Dot.
    this.detailBox(215.1,0.06,198.5,0.35,0.18,0.35,'iron');
    this.detailBox(215.0,0,198.4,0.55,0.06,0.55,'pedestal');
    this.width=0;this.height=0;this.eyeY=null;
    this.crumbMesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.075,.075,.008,8),new THREE.MeshStandardMaterial({color:0xbdb08b,roughness:1}),2048);
    this.crumbMesh.count=0;this.crumbMesh.frustumCulled=false;this.crumbMesh.receiveShadow=true;this.scene.add(this.crumbMesh);
  }
  detailBox(x,y,z,w,h,d,material) {
    x=layoutX(x);
    const mesh=new THREE.Mesh(this.boxGeometry,this.materials[material]);mesh.position.set(x+w/2,y+h/2,z+d/2);mesh.scale.set(w,h,d);mesh.castShadow=true;mesh.receiveShadow=true;this.scene.add(mesh);
  }
  propBox(parent,x,y,z,w,h,d,material) {
    const mesh=new THREE.Mesh(this.boxGeometry,material);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  itemModel(id) {
    const group=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:ITEM_DEFS[id].color,metalness:id==='ladder'?.1:.7,roughness:.4});
    const box=(x,y,z,w,h,d)=>this.propBox(group,x,y,z,w,h,d,mat);
    const mesh=(geo,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;group.add(m);return m;};
    if(id==='ladder') {
      for(const x of [-.18,.18])box(x,.45,0,.07,.9,.13);
      for(let y=.12;y<.9;y+=.18)box(0,y,0,.4,.05,.09);
      box(0,.45,.1,.43,.09,.08);
    } else if(id.endsWith('key')) {
      mesh(new THREE.TorusGeometry(.11,.035,8,16),0,.32,0);box(0,.13,0,.055,.3,.065);
      box(.065,.04,0,.16,.055,.07);box(.12,.085,0,.05,.12,.07);
    } else if(id==='sword') {
      box(0,.55,0,.09,.72,.025);box(0,.16,0,.055,.19,.06);box(0,.28,0,.3,.05,.065);
      mesh(new THREE.SphereGeometry(.05,8,6),0,.03,0);
    } else if(id==='magic-dot') {
      mesh(new THREE.SphereGeometry(.1,12,8),0,.15,0);
    } else if(id==='magnet') {
      box(-.14,.2,0,.1,.4,.12);box(.14,.2,0,.1,.4,.12);box(0,.05,0,.35,.1,.12);
    } else {
      mesh(new THREE.CylinderGeometry(.16,.08,.22,12,1,true),0,.37,0);
      mesh(new THREE.CylinderGeometry(.035,.035,.22,8),0,.17,0);
      mesh(new THREE.CylinderGeometry(.14,.14,.04,12),0,.04,0);
      mesh(new THREE.SphereGeometry(.08,12,6),0,.29,0);
    }
    return group;
  }
  ladderModel(group,path,material) {
    group.clear();if(!path)return;
    const beam=(a,b,width)=>{
      const delta=new THREE.Vector3(b.x-a.x,b.y-a.y,b.z-a.z),mesh=this.propBox(group,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,width,delta.length(),width,material);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    };
    for(let i=1;i<path.length;i++) {
      for(const side of [-.28,.28])beam({...path[i-1],z:path[i-1].z+side},{...path[i],z:path[i].z+side},.065);
      const a=path[i-1],b=path[i],n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)/.25);
      for(let j=0;j<=n;j++){const t=j/n;beam({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z-.28},{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+.28},.045);}
    }
  }
  updateGame(sim) {
    const game=sim.game;if(!game)return;
    const signature=JSON.stringify(game.snapshot());
    if(signature!==this.lastGameSignature){this.sun.shadow.needsUpdate=true;this.lastGameSignature=signature;}
    if(game.magnet.flight)this.sun.shadow.needsUpdate=true;
    for(const [id,mesh] of this.gates) {
      const b=this.gateBoxes.get(id);mesh.visible=b.kind!=='S'||!game.gates[id];
      mesh.position.y=game.gates[id]?4.35:0;
    }
    for(const [id,item] of Object.entries(game.items)) {
      const mesh=this.itemMeshes[id];mesh.visible=item.state!=='deployed';mesh.scale.setScalar(1);mesh.rotation.set(0,0,0);
      if(item.state==='held') {
        if(mesh.parent!==this.camera)this.camera.add(mesh);
        mesh.position.set(.34,-.5,-.7);mesh.scale.setScalar(id==='ladder'?.65:.8);mesh.rotation.z=-.15;
        mesh.visible=!game.climb;
      } else {
        if(mesh.parent!==this.scene)this.scene.add(mesh);
        const position=game.itemPosition(id);
        if(position)mesh.position.set(position.x,position.y+.03,position.z);
        if(item.state==='returned')mesh.position.set(layoutX(230.5),.87,196.5);
        if(item.state==='seated'){const b=this.gateBoxes.get(item.gateId);mesh.position.set(b.x+b.w-.15,b.y+1.1,b.z+b.d+.05);}
      }
    }
    const deployed=game.ladder.state==='deployed'?game.ladder.wallId:null;
    if(deployed!==this.lastLadder){this.lastLadder=deployed;this.ladderModel(this.deployed,deployed?game.ladderPath(deployed):null,this.materials.ladderWall);}
    const preview=game.preview;
    if(preview?.wallId!==this.lastPreview){this.lastPreview=preview?.wallId;this.ladderModel(this.ghost,preview?.path,this.ghostMaterial);}
    this.ghostMaterial.color.setHex(preview?.valid?0x86e8ac:0xff6961);
  }
  render(sim,settings,dt=1/60,snap=false,alpha=1) {
    const canvas=this.renderer.domElement,w=canvas.clientWidth,h=canvas.clientHeight;
    if(w!==this.width || h!==this.height) {this.width=w;this.height=h;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
    if(this.camera.fov!==settings.fov){this.camera.fov=settings.fov;this.camera.updateProjectionMatrix();}
    const current=sim.position,previous=sim.previous??current;
    const underground=Math.max(0,Math.min(1,-current.y/4));
    this.ambient.intensity=.48*(1-underground)+.035*underground;
    this.sun.intensity=2.6*(1-underground);
    this.scene.fog.color.setHex(underground>.5?0x111918:0xa5b9bd);
    this.scene.fog.near=underground>.5?8:65;this.scene.fog.far=underground>.5?26:230;
    const p=snap?current:{x:THREE.MathUtils.lerp(previous.x,current.x,alpha),y:THREE.MathUtils.lerp(previous.y,current.y,alpha),z:THREE.MathUtils.lerp(previous.z,current.z,alpha)},eye=p.y+PLAYER.eye;
    if(snap || this.eyeY===null || Math.abs(eye-this.eyeY)>1.5) this.eyeY=eye;
    // Only smooth the eye's stair rise, never the collision body or mouse rotation.
    this.eyeY+= (eye-this.eyeY)*(1-Math.exp(-20*dt));
    this.camera.position.set(p.x,this.eyeY,p.z);this.camera.rotation.set(sim.pitch,sim.yaw,0,'YXZ');
    this.light.visible=settings.lantern;this.flame.visible=settings.lantern;
    this.updateGame(sim);
    this.breadcrumbs??=new Breadcrumbs(sim);this.breadcrumbs.update(settings);
    if(this.crumbPoints!==this.breadcrumbs.points){
      this.crumbPoints=this.breadcrumbs.points;this.crumbMesh.count=Math.min(2048,this.crumbPoints.length);
      const matrix=new THREE.Matrix4();
      for(let i=0;i<this.crumbMesh.count;i++){const p=this.crumbPoints[i];matrix.makeTranslation(p.x,p.y,p.z);this.crumbMesh.setMatrixAt(i,matrix);}
      this.crumbMesh.instanceMatrix.needsUpdate=true;
    }
    const renderStart=performance.now();this.renderer.render(this.scene,this.camera);
    if(import.meta.env?.DEV)canvas.dataset.renderSubmissionMs=(performance.now()-renderStart).toFixed(2);
  }
  direction() {return this.camera.getWorldDirection(new THREE.Vector3());}
  dispose() {
    const geometries=new Set(),materials=new Set();
    this.scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);if(o.shadow)o.shadow.dispose();});
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());this.renderer.dispose();
  }
}
