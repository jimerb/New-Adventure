// Project onto the original mesh in its own frame, so the detail follows
// each joint of the Blender exports. The animal needs no extra UV layer.
const varying = 'varying vec3 localPoint; varying vec3 localFace;\n';
const patterns = `
float seedAt(vec2 t) {
  vec3 n=fract(t.xyx*vec3(.1031,.11369,.13787));
  n+=dot(n,n.yzx+19.19);
  return fract((n.x+n.y)*n.z);
}
float hideGrain(vec2 p) {
  vec2 a=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(seedAt(a),seedAt(a+vec2(1.,0.)),f.x),
      mix(seedAt(a+vec2(0.,1.)),seedAt(a+vec2(1.)),f.x),f.y);
}
vec2 plates(vec2 uv){
  vec2 p=uv*vec2(14.,17.);
  p+=.23*vec2(hideGrain(p*.9),hideGrain(p*.7+.39));
  p.x+=.5*mod(floor(p.y),2.);
  vec2 f=fract(p)-.5;
  float v=seedAt(floor(p));
  // Rounded kite shapes, tipped towards the underbelly.
  float rim=.51-max(abs(f.y),abs(f.x)*(.93-.24*f.y)+f.y*f.y*1.21);
  float relief=smoothstep(-.025,.16,rim);
  return vec2(.49+.49*smoothstep(-.014,.065,rim)+.28*(v-.36)+.34*f.y,
              relief*(1.-f.y*.65)*(.7+.35*v));
}
`;
const color = `
vec3 p=localPoint;
vec3 a=pow(abs(normalize(localFace)),vec3(5.));
a/=max(.0001,a.x+a.y+a.z);
float fade=1.-smoothstep(5.,14.,length(vViewPosition));
vec2 uv=p.xy+vec2(.49,.77)*p.z;
float gr=hideGrain(uv*127.)-.5;
float fleck=hideGrain(uv*33.)-.5;
float heightField=.0011*gr+.0018*fleck;
float gloss;
#ifdef ARMOR
  vec2 pattern=plates(p.zy)*a.x+plates(p.xz)*a.y+plates(p.xy)*a.z;
  heightField+=.0048*pattern.y;
  gloss=pattern.x+.22*fleck+.18*gr;
  diffuseColor.rgb*=mix(vec3(1.),vec3(1.11,1.,.86),clamp(.6+fleck,0.,1.));
#elif defined(RIDGE)
  float layer=sin(113.*(p.y-.27*p.z)+fleck*2.7);
  gloss=1.+.32*fleck+.24*gr+.15*layer;
  heightField+=layer*.0011;
#else
  gloss=1.+.22*fleck+.26*gr;
#endif
diffuseColor.rgb*=mix(1.,clamp(gloss,.35,1.46),fade);
`;
const bump = `
vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
vec3 r1=cross(dy,normal),r2=cross(normal,dx);
float det=dot(dx,r1);
vec3 grad=sign(det)*(dFdx(heightField)*r1+dFdy(heightField)*r2);
normal=normalize(max(abs(det),1.e-12)*normal-fade*grad);
`;

export function hideDetail(material,kind){
  if(!['scale','belly','horn','spike','ear','leather','fur','down'].includes(kind))return;
  const style=kind==='scale'?'ARMOR':kind==='horn'||kind==='spike'?'RIDGE':'HIDE';
  material.customProgramCacheKey=()=>'creature-'+style;
  material.onBeforeCompile=shader=>{
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nlocalPoint=position;localFace=normal;');
    shader.fragmentShader=varying+'#define '+style+'\n'+patterns+shader.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+color)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+bump);
  };
}
