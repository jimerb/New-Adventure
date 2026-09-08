import * as THREE from 'three';
import { PLAYER } from './simulation.js';

const COLORS = {blue:0x536b82,yellow:0xc4a261,surface:0x787c75,boundary:0x777c76,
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
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(800,700),new THREE.MeshStandardMaterial({color:0x68745c,roughness:1}));
    ground.rotation.x=-Math.PI/2; ground.position.set(150,-0.35,200); ground.receiveShadow=true; this.scene.add(ground);
    this.scene.add(new THREE.HemisphereLight(0xc8dbed,0x4b3b29,0.48));
    const sun=new THREE.DirectionalLight(0xffe3ad,2.6); sun.position.set(180,110,160); sun.target.position.set(155,0,215);
    sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
    sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
    Object.assign(sun.shadow.camera,{left:-145,right:145,top:100,bottom:-100,near:1,far:350}); sun.shadow.normalBias=0.04; sun.shadow.bias=-0.0002;
    this.scene.add(sun,sun.target);
    // Coarse facade masses follow the enclosed yellow reference; all above the reachable roof.
    for(const x of [220,236]) {
      this.detailBox(x,4.55,225,4,3.4,5,'yellow');
      for(let i=0;i<3;i++) this.detailBox(x+i*1.35,7.95,228.7,0.8,0.9,1.3,'yellow');
    }
    this.detailBox(224,4.55,227,12,2.0,1,'yellow');
    // Raised gate bars leave 4.2m clearance; visible from the open approach.
    for(let x=228.2;x<233;x+=0.6) this.detailBox(x,4.2,227.6,0.1,2.2,0.13,'iron');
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
    this.light=new THREE.PointLight(0xffba62,22,12,1.5); this.light.position.set(0,0,-0.35);
    this.light.castShadow=true; this.light.shadow.mapSize.set(512,512); this.light.shadow.bias=-0.001;
    this.camera.add(this.light);
    for(const [x,z] of [[230,220],[226,198],[239,198]]) {
      const lamp=new THREE.PointLight(0xffbf75,14,12,1.6);lamp.position.set(x,2.9,z);this.scene.add(lamp);
      const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.08,8,6),glow);bulb.position.copy(lamp.position);this.scene.add(bulb);
    }
    // Black object visibility probe, not the real randomized black key or Magic Dot.
    this.detailBox(215.1,0.06,198.5,0.35,0.18,0.35,'iron');
    this.detailBox(215.0,0,198.4,0.55,0.06,0.55,'pedestal');
    this.width=0;this.height=0;this.eyeY=null;
  }
  detailBox(x,y,z,w,h,d,material) {
    const mesh=new THREE.Mesh(this.boxGeometry,this.materials[material]);mesh.position.set(x+w/2,y+h/2,z+d/2);mesh.scale.set(w,h,d);mesh.castShadow=true;mesh.receiveShadow=true;this.scene.add(mesh);
  }
  render(sim,settings,dt=1/60,snap=false,alpha=1) {
    const canvas=this.renderer.domElement,w=canvas.clientWidth,h=canvas.clientHeight;
    if(w!==this.width || h!==this.height) {this.width=w;this.height=h;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
    if(this.camera.fov!==settings.fov){this.camera.fov=settings.fov;this.camera.updateProjectionMatrix();}
    const current=sim.position,previous=sim.previous??current;
    const p=snap?current:{x:THREE.MathUtils.lerp(previous.x,current.x,alpha),y:THREE.MathUtils.lerp(previous.y,current.y,alpha),z:THREE.MathUtils.lerp(previous.z,current.z,alpha)},eye=p.y+PLAYER.eye;
    if(snap || this.eyeY===null || Math.abs(eye-this.eyeY)>1.5) this.eyeY=eye;
    // Only smooth the eye's stair rise, never the collision body or mouse rotation.
    this.eyeY+= (eye-this.eyeY)*(1-Math.exp(-20*dt));
    this.camera.position.set(p.x,this.eyeY,p.z);this.camera.rotation.set(sim.pitch,sim.yaw,0,'YXZ');
    this.light.visible=settings.lantern;this.flame.visible=settings.lantern;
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
