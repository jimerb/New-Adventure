"""Rebuild the two low-poly articulated creatures from the supplied design sheets.
blender --background --factory-startup --python tools/forge-creatures.py
Coordinates here are right, forward, up. Export faces Three.js positive Z.
"""
import bpy, bmesh, math, random
from pathlib import Path
from mathutils import Vector
from math import sin, cos, pi
root=Path(__file__).resolve().parents[1]
out=root/'public'/'models'
out.mkdir(exist_ok=True,parents=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version=0
random.seed(410)
palette={
 'scale':(0xffffff,.63),'belly':(0xffd893,.73),'spike':(0x4e3528,.47),
 'horn':(0xe2bc80,.53),'tooth':(0xffefc1,.4),'mouth':(0x571528,.6),
 'tongue':(0xdd6872,.53),'coal':(0x1c101a,.35),'amber':(0xffa322,.27),
 'light':(0xfff7da,.4),'fur':(0x544559,.85),'down':(0x998694,.8),
 'leather':(0x6b394c,.74),'ear':(0xc07979,.72)
}
mats={}
for name,(rgb,rough) in palette.items():
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    tree=m.node_tree
    p=tree.nodes.get('Principled BSDF')
    color=[(((rgb>>n)&255)/255)**2.2 for n in (16,8,0)]+[1]
    p.inputs['Base Color'].default_value=color
    p.inputs['Roughness'].default_value=rough
    if name in ['amber','light']:
        p.inputs['Emission Color'].default_value=color
        p.inputs['Emission Strength'].default_value=1.4
    if name=='scale':
        attr=tree.nodes.new('ShaderNodeVertexColor')
        attr.layer_name='Patina'
        tree.links.new(attr.outputs['Color'],p.inputs['Base Color'])
    mats[name]=m
def axis(v):
    return Vector((v[0],-v[1],v[2]))
def part(name,pivot=(0,0,0),parent=None):
    global verts,faces,slots,shades,obj,offset
    verts=[];faces=[];slots=[];shades=[]
    mesh=bpy.data.meshes.new(name)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    offset=axis(pivot)
    if parent:
        obj.parent=parent
        obj.location=offset-Vector(parent['origin'])
    else:obj.location=offset
    obj['origin']=list(offset)
    return obj
def finish():
    mesh=obj.data
    mesh.from_pydata(verts,[],faces)
    bm=bmesh.new();bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh);bm.free()
    used=list(dict.fromkeys(slots))
    for name in used:mesh.materials.append(mats[name])
    for k,f in enumerate(mesh.polygons):
        f.material_index=used.index(slots[k]);f.use_smooth=True
    if 'scale' in used:
        c=mesh.color_attributes.new(name='Patina',type='BYTE_COLOR',domain='POINT')
        for i,d in enumerate(shades):c.data[i].color=(d,d,d,1)
    mesh.update()
def shape(rows,mat,shade=1,cap=True):
    base=len(verts);n=len(rows[0])
    for row in rows:
        for v in row:
            verts.append(axis(v)-offset);shades.append(shade)
    for i in range(len(rows)-1):
        for k in range(n):
            a,b=base+n*i+k,base+n*i+(k+1)%n
            faces.append((a,b,b+n,a+n));slots.append(mat)
    if cap:
        faces.extend([tuple(reversed(range(base,base+n))),tuple(range(len(verts)-n,len(verts)))])
        slots.extend([mat,mat])
def ball(p,size,mat='scale',shade=1,n=12,rings=7,tilt=0):
    rows=[]
    for j in range(rings+1):
        a=pi*((j+.015)/(rings+.03)-.5)
        row=[]
        for k in range(n):
            x=size[0]*cos(a)*cos(k*2*pi/n);z=size[2]*sin(a)
            row.append((p[0]+x*cos(tilt)-z*sin(tilt),p[1]+size[1]*cos(a)*sin(k*2*pi/n),p[2]+x*sin(tilt)+z*cos(tilt)))
        rows.append(row)
    shape(rows,mat,shade)
def tube(profile,mat='scale',shade=1,n=10):
    rows=[]
    for i,q in enumerate(profile):
        a=Vector(profile[max(0,i-1)][:3]);b=Vector(profile[min(len(profile)-1,i+1)][:3])
        direction=(b-a).normalized()
        u=direction.cross(Vector((1,0,0)) if abs(direction.x)<.9 else Vector((0,1,0))).normalized()
        v=u.cross(direction)
        rows.append([Vector(q[:3])+q[3]*(u*cos(2*pi*k/n)+v*sin(2*pi*k/n)) for k in range(n)])
    shape(rows,mat,shade)
def loft(profile,mat='scale',shade=1,n=20):
    shape([[(rx*cos(2*pi*k/n),f,h+rz*sin(2*pi*k/n)) for k in range(n)] for f,h,rx,rz in profile],mat,shade)
def crest(f,h,r):
    tube([(0,f,h,r*.32),(0,f-.05,h+r*.49,r*.24),(0,f-r*.64,h+r,.005)],'spike',n=8)
def export(name,parent):
    bpy.ops.object.select_all(action='DESELECT')
    for p in [parent,*parent.children_recursive]:p.select_set(True)
    bpy.context.view_layer.objects.active=parent
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),use_selection=True,export_format='GLB',
        export_texcoords=False,export_normals=True,export_animations=False,export_yup=True,export_vertex_color='MATERIAL')
body=part('Thorax')
loft([(-1.36,1.03,.26,.22),(-1.12,1.04,.52,.43),(-.77,1.03,.71,.58),(-.22,1.02,.68,.62),
      (.25,1.08,.62,.58),(.58,1.17,.55,.51),(.9,1.32,.4,.39),(1.09,1.52,.31,.29)])
tube([(0,.51,1.26,.48),(0,.77,1.49,.39),(0,.91,1.76,.31),(0,1,1.95,.34)],n=16)
for j in range(10):
    t=j/9
    ball((0,-.9+t*1.67,.65-.07*sin(t*pi)+t**5*.28),(.48-.13*t,.155,.208),'belly')
for j in range(6):
    ball((0,.96+j*.07,1.05+j*.136),(.31-j*.016,.16,.145),'belly')
for j in range(10):
    crest(-1.2+.195*j,1.36+min(.24,j*.07)+max(0,j-7)*.11,.26+j*.019)
for k in [-1,1]:
    for j in range(68):
        f=random.uniform(-.99,.57);a=random.uniform(-.34,1.11)
        rad=.688-.15*(f+.38)**2
        ball((k*rad*cos(a),f,1.05+.62*sin(a)),(.048,.084,.067),'scale',random.uniform(.38,.87),7,4,k*a)
finish()
part('Tail',(0,-.91,1.04),body)
tube([(0,-.86,1.03,.43),(0,-1.21,1.03,.36),(.02,-1.57,.95,.29),(.1,-2,.74,.23),(.3,-2.4,.53,.16),
      (.51,-2.82,.45,.1),(.64,-3.18,.5,.055),(.6,-3.56,.69,.005)],n=16)
for j in range(5):crest(-1.35-j*.15,1.31-j*.093,.26-j*.025)
finish()
for k,side in [(-1,'L'),(1,'R')]:
    for front,f in [(True,.54),(False,-.85)]:
        x=k*(.49 if front else .55)
        part(('Fore' if front else 'Hind')+side,(x,f,1.15),body)
        ball((x,f,1),(.25 if front else .36,.36 if front else .48,.51),shade=.86)
        tube([(x,f,1.07,.25),(k*.7,f+(-.25 if front else .29),.68,.205 if front else .265),
              (k*.74,f-.14,.34,.142),(k*.75,f,.17,.128)],shade=.79,n=14)
        ball((k*.75,f+.12,.147),(.215,.335,.14),shade=.78)
        for t in [-1,0,1]:
            a=k*.75+t*.142
            ball((a,f+.3,.119),(.105,.21,.104),shade=.91,n=8)
            tube([(a,f+.4,.135,.072),(a,f+.52,.113,.046),(a+t*.022,f+.61,.034,.002)],'spike',n=7)
        finish()
head=part('Crown',(0,.91,1.7),body)
loft([(.62,1.87,.17,.18),(.79,1.95,.406,.364),(1.03,1.98,.51,.435),(1.28,1.96,.47,.385),
      (1.48,1.89,.348,.246),(1.72,1.876,.347,.179),(1.91,1.898,.389,.218),(2.062,1.9,.29,.156),(2.11,1.93,.15,.104)])
ball((0,1.6,1.706),(.335,.455,.052),'mouth')
for k in [-1,1]:
    tube([(k*.31,.994,2.19,.182),(k*.42,.81,2.39,.15),(k*.55,.55,2.52,.1),(k*.58,.33,2.64,.052),(k*.56,.15,2.82,.002)],'horn',n=14)
    for j in range(4):
        ball((k*(.33+j*.059),.965-j*.09,2.229+j*.068),(.18-j*.021,.15-j*.016,.15-j*.015),'spike' if j==0 else 'horn')
    for j in range(3):
        z=1.78+j*.17
        tube([(k*.38,1,z,.154),(k*.55,.84,z+.04,.085),(k*(.57+j*.054),.53,z+.1+j*.036,.002)],'scale',.67)
    ball((k*.342,1.363,2.079),(.145,.139,.144),'coal')
    ball((k*.365,1.408,2.079),(.12,.123,.119),'amber')
    ball((k*.39,1.502,2.073),(.033,.042,.101),'coal')
    ball((k*.367,1.537,2.115),(.019,.018,.022),'light',n=7)
    tube([(k*.48,1.049,2.13,.138),(k*.432,1.28,2.227,.122),(k*.302,1.449,2.189,.087),(k*.199,1.539,2.125,.025)],'scale',.74)
    ball((k*.212,1.972,2.022),(.093,.093,.065),'scale',.6)
    ball((k*.218,2.021,2.047),(.055,.053,.039),'coal')
    for i in range(6):
        f=1.325+i*.126;x=k*(.3-.004*i)
        tube([(x,f,1.76,.059),(x,f-.01,1.674,.046),(x*.92,f-.036,1.603-(i%3==2)*.091,.002)],'tooth',n=8)
    for i in range(15):
        ball((k*random.uniform(.05,.31),random.uniform(.99,1.3),2.351),(.065,.091,.04),'scale',random.uniform(.45,.8),7,4)
finish()
part('Jaw',(0,1.1,1.724),head)
loft([(1,1.595,.28,.123),(1.39,1.554,.372,.14),(1.83,1.546,.337,.111),(2,1.575,.267,.097),(2.056,1.61,.164,.035)],'belly')
ball((0,1.595,1.642),(.315,.42,.066),'mouth')
ball((0,1.642,1.68),(.205,.347,.041),'tongue')
for k in [-1,1]:
    for i in range(4):
        f=1.38+.149*i
        tube([(k*.309,f,1.624,.054),(k*.326,f,1.723,.004)],'tooth',n=7)
finish()
export('warden',body)
body.location.x=-2.5
bat=part('Bat')
ball((0,0,.02),(.189,.184,.304),'fur')
ball((0,.132,0),(.147,.083,.249),'down')
ball((0,.066,.264),(.238,.192,.213),'fur')
for k,side in [(-1,'L'),(1,'R')]:
    tube([(k*.122,.044,.35,.112),(k*.179,.016,.532,.088),(k*.257,.002,.711,.003)],'fur')
    tube([(k*.148,.107,.397,.071),(k*.179,.088,.532,.051),(k*.241,.043,.668,.002)],'ear')
    ball((k*.092,.21,.294),(.087,.056,.092),'coal')
    ball((k*.092,.241,.287),(.068,.048,.069),'amber')
    ball((k*.092,.267,.29),(.034,.031,.051),'coal')
    ball((k*.084,.294,.318),(.014,.014,.012),'light')
    ball((k*.048,.241,.213),(.069,.05,.045),'down')
    tube([(k*.08,.008,-.166,.069),(k*.11,.02,-.306,.032),(k*.092,.111,-.356,.03)],'fur')
    for dx in [-1,1]:tube([(k*.09+dx*.022,.092,-.325,.019),(k*.09+dx*.021,.119,-.371,.003)],'horn')
ball((0,.282,.244),(.052,.034,.03),'coal')
finish()
for k,side in [(-1,'L'),(1,'R')]:
    part('Wing'+side,(k*.123,0,.185),bat)
    joint=(k*.76,.133,.373)
    tube([(k*.105,0,.179,.062),(k*.434,-.083,.145,.045),(*joint,.043),(k*.79,.196,.484,.003)],'fur')
    ends=[(.105,-.093,-.158),(.444,-.224,-.213),(.84,-.245,-.193),(1.182,-.166,-.04),(1.48,.046,.155)]
    def finger(p,t):
        return Vector(joint).lerp(Vector((k*p[0],p[1],p[2])),t)+Vector((0,.043*sin(pi*t),.05*sin(pi*t)))
    for i,p in enumerate(ends):
        tube([(*finger(p,j/6),.028-j*.0034) for j in range(7)],'fur',n=7)
        if i==0:continue
        rows=[]
        for j in range(1,10):
            t=j/9;row=[]
            for n in range(9):
                f=n/8
                a=finger(ends[i-1],t).lerp(finger(p,t),f)
                row.append(a+Vector((0,-.036*sin(pi*f)*t,.107*t*t*sin(pi*f))))
            rows.append(row+[(x,y-.006,z-.006) for x,y,z in reversed(row)])
        shape(rows,'leather')
    finish()
export('nightwing',bat)
bat.location.x=1
bpy.ops.wm.save_as_mainfile(filepath=str(root/'tools'/'creatures.blend'),compress=True)
