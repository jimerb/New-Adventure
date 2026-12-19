import * as T from 'three';
import {dice} from './quests.js';

// A repeating field of stone made in world units. Every face uses the same
// projection even where two floor slabs or wall sections meet.
function noiseMap(){
  const rng=dice('quarry'),n=512,rgba=new Uint8Array(n*n*4);
  const field=new Float32Array(n*n);
  for(let size=4;size<=512;size*=2){
    const grid=Float32Array.from({length:size*size},()=>rng()-.5);
    const at=(x,y)=>grid[(y%size)*size+x%size];
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x*size/n,v=y*size/n,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
      field[y*n+x]+=((at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b)*Math.pow(4/size,.34);
    }
  }
  for(let i=0;i<n*n;i++){
    rgba[i*4]=T.MathUtils.clamp(128+field[i]*138,0,255);
    rgba[i*4+1]=rng()*255;rgba[i*4+2]=rng()*255;rgba[i*4+3]=255;
  }
  const texture=new T.DataTexture(rgba,n,n);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}
const declarations=`
varying vec3 vRock;
uniform sampler2D rockNoise;
uniform float breeze;
float hash21(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
`;
const surface=`
vec3 axisFace=abs(normalize(cross(dFdx(vRock),dFdy(vRock))));
bool top=axisFace.y>.6;
vec2 uv=top?vRock.xz:vec2(axisFace.x>.6?vRock.z:vRock.x,vRock.y);
vec3 chalk=texture2D(rockNoise,uv*.21).rgb;
float rust=texture2D(rockNoise,uv*.067).r;
float chips=texture2D(rockNoise,uv*1.19).r;
vec2 bricks=uv*(top?vec2(1.52,1.94):vec2(1.16,2.42));
bricks+=.072*(chalk.r-.5)+.045*(chips-.5);
bricks.x+=hash21(vec2(floor(bricks.y),.76))*6.;
float dye=hash21(floor(bricks));
vec2 edge=abs(fract(bricks)-.5);
float radius=.042+.059*dye;
vec2 boxEdge=edge-.5+radius;
float rim=radius-length(max(boxEdge,0.))-min(max(boxEdge.x,boxEdge.y),0.);
float seam=smoothstep(.001,.038,rim);
float bevel=smoothstep(.008,.080,rim);
float grit=chalk.g-.5;
float worn=clamp(.45+chalk.r*.55+chips*.33+grit*.15,.35,1.35);
float foot=mod(vRock.y+.06,5.2);
float moss=top?smoothstep(.60,1.,rust+.32*chalk.r-.17*chips):smoothstep(.45,.85,rust+.33*chalk.r+chips*.22-foot*.59);
vec3 tint=mix(vec3(.72,.75,.79),vec3(1.22,1.13,.99),dye);
tint=mix(tint,vec3(.30,.47,.21),moss*.86);
float heightField=.014*bevel+.009*seam+.023*chips+.036*chalk.r+.0014*grit;
float distFade=smoothstep(10.,38.,length(vViewPosition));
float groove=mix(.30+.46*seam+.24*bevel,.88,distFade);
diffuseColor.rgb*=tint*worn*groove;
if(!top)diffuseColor.rgb*=mix(.58,1.,smoothstep(.0,.58,foot));
if(vRock.y>-.05 && vRock.z>148. && vRock.z<260.){
  vec2 drift=.021*vec2(sin(breeze),cos(breeze*.77));
  float gaps=texture2D(rockNoise,vRock.xz*.11+drift+vRock.y*.037).r;
  diffuseColor.rgb*=mix(vec3(.78,.84,.88),vec3(1.15,1.09,.97),smoothstep(.3,.66,gaps+.2*chalk.r));
}else if(vRock.y<-.5 && vRock.z>270.){
  float damp=(1.-smoothstep(-5.2,-3.75,vRock.y))*smoothstep(.3,.85,rust+.3*chalk.r);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.47,.63,.73),damp);
}
`;
const relief=`
vec3 dpdx=dFdx(-vViewPosition),dpdy=dFdy(-vViewPosition);
vec3 ax=cross(dpdy,normal),ay=cross(normal,dpdx);
float det=dot(dpdx,ax);
vec3 slope=sign(det)*(dFdx(heightField)*ax+dFdy(heightField)*ay);
normal=normalize(abs(det)*normal-slope*(1.-distFade)*.72);
`;
export function quarry(){
  const texture=noiseMap(),breeze={value:0};
  function stone(color){
    const m=new T.MeshStandardMaterial({color,roughness:.89});
    m.onBeforeCompile=s=>{
      s.uniforms.rockNoise={value:texture};
      s.uniforms.breeze=breeze;
      s.vertexShader='varying vec3 vRock;\n'+s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
        vec4 wp=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp=instanceMatrix*wp;
        #endif
        vRock=(modelMatrix*wp).xyz;`);
      s.fragmentShader=declarations+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+surface)
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+relief);
    };
    return m;
  }
  const sky=new T.Mesh(new T.SphereGeometry(270,32,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{cloud:{value:texture},clock:{value:0}},
    vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;uniform sampler2D cloud;uniform float clock;
    void main(){
      vec3 d=normalize(v),sun=normalize(vec3(-.62,.63,.45));
      float y=clamp(d.y,0.,1.);
      vec3 c=mix(vec3(.89,.78,.51),vec3(.15,.46,.83),smoothstep(.0,.42,y));
      c=mix(c,vec3(.035,.152,.42),smoothstep(.35,1.,y));
      vec2 p=d.xz/(.24+y)*.47+clock*.002;
      float f=texture2D(cloud,p).r*.78+texture2D(cloud,p*2.3).r*.22;
      c=mix(c,vec3(1.32,1.32,1.18),smoothstep(.53,.74,f)*smoothstep(.0,.22,y)*.89);
      float a=max(dot(d,sun),0.);
      c+=vec3(1.,.8,.53)*(pow(a,12.)*.65+pow(a,480.)*1.8+smoothstep(.99935,.9996,a)*7.);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  sky.renderOrder=100;
  return {stone,sky,texture,breeze};
}
